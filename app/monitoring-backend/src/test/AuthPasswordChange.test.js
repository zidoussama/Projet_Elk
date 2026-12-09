const { APIError } = require("better-auth/api");
const notificationService = require("../services/notificationService");
const createNotificationMock = vi.spyOn(notificationService, "createNotification");
const { notifyPasswordChanged } = require("../Auth/passwordChange");

describe("password-change auth notifications", () => {
    beforeEach(() => {
        createNotificationMock.mockReset();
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
});
