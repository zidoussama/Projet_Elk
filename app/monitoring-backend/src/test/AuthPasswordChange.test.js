const { APIError } = require("better-auth/api");
const notificationService = require("../services/notificationService");
const createNotificationMock = vi.spyOn(notificationService, "createNotification");
const {
    clearTemporaryPasswordState,
    notifyPasswordChanged
} = require("../Auth/passwordChange");
const { handleTwoFactorUserUpdate } = require("../Auth/twoFactor");

describe("password-change auth notifications", () => {
    beforeEach(() => {
        createNotificationMock.mockReset();
    });

    describe("two-factor auth notifications", () => {
        beforeEach(() => {
            createNotificationMock.mockReset();
        });

        it("notifies the LogSight user after TOTP setup is successfully verified", async () => {
            createNotificationMock.mockResolvedValue({ _id: "notification-2fa-enabled" });

            const notified = await handleTwoFactorUserUpdate(
                { id: "better-auth-user-123", twoFactorEnabled: true },
                { path: "/two-factor/verify-totp" }
            );

            expect(notified).toBe(true);
            expect(createNotificationMock).toHaveBeenCalledWith({
                userId: "better-auth-user-123",
                title: "Two-factor authentication enabled",
                message: "Two-factor authentication was enabled for your LogSight account.",
                type: "TWO_FACTOR_ENABLED",
                severity: "success",
                metadata: { action: "two_factor_enabled" }
            });
        });

        it("notifies after 2FA is disabled", async () => {
            createNotificationMock.mockResolvedValue({ _id: "notification-2fa-disabled" });

            const notified = await handleTwoFactorUserUpdate(
                { id: "better-auth-user-123", twoFactorEnabled: false },
                { path: "/two-factor/disable" }
            );

            expect(notified).toBe(true);
            expect(createNotificationMock).toHaveBeenCalledWith({
                userId: "better-auth-user-123",
                title: "Two-factor authentication disabled",
                message: "Two-factor authentication was disabled for your LogSight account.",
                type: "TWO_FACTOR_DISABLED",
                severity: "warning",
                metadata: { action: "two_factor_disabled" }
            });
        });

        it("does not notify for an unverified setup or unrelated profile update", async () => {
            const unverifiedSetup = await handleTwoFactorUserUpdate(
                { id: "better-auth-user-123", twoFactorEnabled: false },
                { path: "/two-factor/verify-totp" }
            );
            const unrelatedUpdate = await handleTwoFactorUserUpdate(
                { id: "better-auth-user-123", twoFactorEnabled: true },
                { path: "/update-user" }
            );

            expect(unverifiedSetup).toBe(false);
            expect(unrelatedUpdate).toBe(false);
            expect(createNotificationMock).not.toHaveBeenCalled();
        });
    });

    it("creates an in-app notification for the authenticated user after success", async () => {
        createNotificationMock.mockResolvedValue({ _id: "notification-1" });

        const notified = await notifyPasswordChanged({
            session: { user: { id: "better-auth-user-123" } },
            returned: { status: true }
        });

        expect(notified).toBe(true);
        expect(createNotificationMock).toHaveBeenCalledWith({
            userId: "better-auth-user-123",
            title: "Password changed successfully",
            message: "Your LogSight account password was changed successfully.",
            type: "PASSWORD_CHANGED",
            severity: "success",
            metadata: { action: "password_change" }
        });
    });

    it("does not create a notification when password change fails", async () => {
        const error = new APIError("BAD_REQUEST", { message: "Invalid password" });

        const notified = await notifyPasswordChanged({
            session: { user: { id: "better-auth-user-123" } },
            returned: error
        });

        expect(notified).toBe(false);
        expect(createNotificationMock).not.toHaveBeenCalled();
    });

    it("logs notification persistence failures without masking the completed password change", async () => {
        const error = new Error("MongoDB unavailable");
        createNotificationMock.mockRejectedValue(error);
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

        const notified = await notifyPasswordChanged({
            session: { user: { id: "better-auth-user-123" } },
            returned: { status: true }
        });

        expect(notified).toBe(false);
        expect(consoleError).toHaveBeenCalledWith(
            "Failed to create password-change notification:",
            error.message
        );
        consoleError.mockRestore();
    });

    it("clears the temporary-password state only after Better Auth confirms a password change", async () => {
        const updateOne = vi.fn().mockResolvedValue({ matchedCount: 1 });
        const insertOne = vi.fn().mockResolvedValue({ acknowledged: true });
        const database = {
            collection: vi.fn((name) => name === "user" ? { updateOne } : { insertOne })
        };

        const userId = "507f1f77bcf86cd799439011";
        await clearTemporaryPasswordState(database, userId, "password_change_completed");

        const [filter, update] = updateOne.mock.calls[0];
        expect(filter.$or).toEqual([
            { id: userId },
            { _id: userId },
            { _id: expect.objectContaining({ _bsontype: "ObjectId" }) }
        ]);
        expect(filter.$or[2]._id.toHexString()).toBe(userId);
        expect(update).toEqual({
            $set: {
                mustChangePassword: false,
                temporaryPasswordExpiresAt: null,
                passwordChangedAt: expect.any(Date),
                bootstrapEmailPending: false
            }
        });
        expect(insertOne).toHaveBeenCalledWith(expect.objectContaining({
            eventType: "password_change_completed",
            actorUserId: userId,
            targetUserId: userId
        }));
    });

    it("keeps the operation failed when the account state cannot be updated", async () => {
        const updateOne = vi.fn().mockResolvedValue({ matchedCount: 0 });
        const database = {
            collection: vi.fn().mockReturnValue({ updateOne })
        };

        await expect(clearTemporaryPasswordState(database, "missing-user", "password_change_completed"))
            .rejects.toThrow("Unable to update the authenticated account");
        expect(database.collection).toHaveBeenCalledTimes(1);
    });
});
