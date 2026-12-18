const { ensureTemporaryPasswordSchema } = require("../Auth/temporaryPasswordSchema");

describe("temporary password MongoDB schema migration", () => {
    it("creates the email uniqueness and audit indexes and backfills missing fields", async () => {
        const users = {
            createIndex: vi.fn().mockResolvedValue("user_email_uidx"),
            updateMany: vi.fn().mockResolvedValue({ modifiedCount: 0 })
        };
        const auditEvents = {
            createIndex: vi.fn().mockResolvedValue("auth_audit_created_at")
        };
        const database = {
            collection: vi.fn((name) => name === "user" ? users : auditEvents)
        };

        await ensureTemporaryPasswordSchema(database);

        expect(users.createIndex).toHaveBeenCalledWith(
            { email: 1 },
            { unique: true, name: "user_email_uidx" }
        );
        expect(users.updateMany).toHaveBeenNthCalledWith(
            1,
            { mustChangePassword: { $exists: false } },
            { $set: { mustChangePassword: false } }
        );
        expect(users.updateMany).toHaveBeenNthCalledWith(
            2,
            { temporaryPasswordExpiresAt: { $exists: false } },
            { $set: { temporaryPasswordExpiresAt: null } }
        );
        expect(users.updateMany).toHaveBeenNthCalledWith(
            3,
            { passwordChangedAt: { $exists: false } },
            { $set: { passwordChangedAt: null } }
        );
        expect(users.updateMany).toHaveBeenNthCalledWith(
            4,
            { provisionedBy: { $exists: false } },
            { $set: { provisionedBy: null } }
        );
        expect(users.updateMany).toHaveBeenNthCalledWith(
            5,
            { bootstrapEmailPending: { $exists: false } },
            { $set: { bootstrapEmailPending: false } }
        );
        expect(auditEvents.createIndex).toHaveBeenCalledWith(
            { createdAt: -1 },
            { name: "auth_audit_created_at" }
        );
    });
});
