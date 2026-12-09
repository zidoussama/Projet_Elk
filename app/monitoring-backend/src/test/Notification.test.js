const { Notification } = require("../Models/Notification");

describe("notification model", () => {
    it("stores LogSight-user notifications with monitoring event details", async () => {
        const notification = new Notification({
            userId: "better-auth-user-123",
            title: "Log import completed",
            message: "The uploaded logs were indexed successfully.",
            type: "IMPORT_COMPLETED",
            severity: "success",
            metadata: {
                fileId: "file-123",
                indexedCount: 42
            }
        });

        await expect(notification.validate()).resolves.toBeUndefined();
        expect(notification.isRead).toBe(false);
        expect(notification.metadata.indexedCount).toBe(42);
        expect(Notification.schema.options.timestamps).toBe(true);
    });

    it("supports account security events and rejects unknown event types", async () => {
        const passwordChanged = new Notification({
            userId: "better-auth-user-123",
            title: "Password changed",
            message: "Your LogSight password was changed.",
            type: "PASSWORD_CHANGED",
            severity: "warning"
        });
        await expect(passwordChanged.validate()).resolves.toBeUndefined();

        const invalid = new Notification({
            userId: "better-auth-user-123",
            title: "Unsupported event",
            message: "This event type is not supported.",
            type: "ECOMMERCE_ORDER_CREATED",
            severity: "info"
        });
        const error = await invalid.validate().catch((validationError) => validationError);

        expect(error.errors.type).toBeDefined();
    });

    it("accepts distinct 2FA enable and disable event types", async () => {
        for (const type of ["TWO_FACTOR_ENABLED", "TWO_FACTOR_DISABLED"]) {
            const notification = new Notification({
                userId: "better-auth-user-123",
                title: "Two-factor authentication updated",
                message: "Your LogSight security settings changed.",
                type,
                severity: type === "TWO_FACTOR_ENABLED" ? "success" : "warning"
            });

            await expect(notification.validate()).resolves.toBeUndefined();
        }
    });

    it("requires a LogSight recipient and indexes notification feeds by recency", async () => {
        const notification = new Notification({
            title: "Critical log detected",
            message: "A critical log was detected.",
            type: "CRITICAL_LOG",
            severity: "error"
        });
        const error = await notification.validate().catch((validationError) => validationError);

        expect(error.errors.userId).toBeDefined();
        expect(Notification.schema.indexes()).toContainEqual([
            { userId: 1, createdAt: -1 },
            {}
        ]);
        expect(Notification.schema.indexes()).toContainEqual([
            { userId: 1, isRead: 1, createdAt: -1 },
            {}
        ]);
    });
});
