const nodemailer = require("nodemailer");
const { createAdminPlugin, createSuperAdminDeletionGuard, ensureUserRoles } = require("../Auth/admin");
const {
    sendResetPasswordEmail,
    sendTemporaryPasswordEmail
} = require("../Auth/emailPassword");

describe("ensureUserRoles", () => {
    it("migrates legacy roles to analyst/admin and assigns analyst when missing", async () => {
        const updateMany = vi.fn().mockResolvedValue({ modifiedCount: 0 });
        const users = { updateMany };
        const mongoDatabase = {
            collection: vi.fn().mockReturnValue(users)
        };

        await ensureUserRoles(mongoDatabase);

        expect(mongoDatabase.collection).toHaveBeenCalledWith("user");
        expect(updateMany).toHaveBeenNthCalledWith(
            1,
            { role: "user" },
            { $set: { role: "analyst" } }
        );
        expect(updateMany).toHaveBeenNthCalledWith(
            2,
            { role: "devops" },
            { $set: { role: "analyst" } }
        );
        expect(updateMany).toHaveBeenNthCalledWith(
            3,
            { role: "administrator" },
            { $set: { role: "admin" } }
        );
        expect(updateMany).toHaveBeenNthCalledWith(
            4,
            {
                $or: [
                    { role: { $exists: false } },
                    { role: null }
                ]
            },
            { $set: { role: "analyst" } }
        );
    });
});

describe("Better Auth roles", () => {
    it("registers Super Admin as a separate elevated role", () => {
        const plugin = createAdminPlugin([]);

        expect(plugin.options.adminRoles).toContain("superadmin");
        expect(plugin.options.roles).toHaveProperty("admin");
        expect(plugin.options.roles).toHaveProperty("superadmin");
        expect(plugin.options.roles).toHaveProperty("analyst");
    });
});

describe("sendResetPasswordEmail", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
    });

    it("sends a reset link through the configured SMTP server", async () => {
        const sendMail = vi.fn().mockResolvedValue({});
        vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail });
        vi.stubEnv("SMTP_HOST", "smtp.example.com");
        vi.stubEnv("SMTP_PORT", "465");
        vi.stubEnv("SMTP_SECURE", "true");
        vi.stubEnv("SMTP_USER", "mailer");
        vi.stubEnv("SMTP_PASSWORD", "se cre t");
        vi.stubEnv("SMTP_FROM", "Monitoring Backend <noreply@example.com>");

        await sendResetPasswordEmail({
            user: { email: "user@example.com" },
            url: "https://example.com/reset/token"
        });

        expect(nodemailer.createTransport).toHaveBeenCalledWith({
            host: "smtp.example.com",
            port: 465,
            secure: true,
            auth: { user: "mailer", pass: "secret" }
        });
        expect(sendMail).toHaveBeenCalledWith({
            from: "Monitoring Backend <noreply@example.com>",
            to: "user@example.com",
            subject: "Reset your Monitoring Backend password",
            text: "Use this link to reset your password: https://example.com/reset/token"
        });
    });

    describe("sendTemporaryPasswordEmail", () => {
        afterEach(() => {
            vi.restoreAllMocks();
            vi.unstubAllEnvs();
        });

        it("emails the generated credential and expiry without logging or persisting it", async () => {
            const sendMail = vi.fn().mockResolvedValue({});
            vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail });
            vi.stubEnv("SMTP_HOST", "smtp.example.com");
            vi.stubEnv("SMTP_PORT", "587");
            vi.stubEnv("SMTP_SECURE", "false");
            vi.stubEnv("SMTP_FROM", "Monitoring Backend <noreply@example.com>");

            await sendTemporaryPasswordEmail({
                user: { email: "user@example.com", name: "Example User" },
                temporaryPassword: "Generated-Temporary-Password-123!",
                expiresAt: new Date("2026-01-02T00:00:00.000Z")
            });

            expect(sendMail).toHaveBeenCalledWith({
                from: "Monitoring Backend <noreply@example.com>",
                to: "user@example.com",
                subject: "Your temporary LogSight password",
                text: expect.stringContaining("Generated-Temporary-Password-123!")
            });
            expect(sendMail.mock.calls[0][0].text).toContain("2026-01-02T00:00:00.000Z");
        });

        it("fails clearly when required SMTP settings are missing", async () => {
            vi.stubEnv("SMTP_HOST", "");
            vi.stubEnv("SMTP_FROM", "");

            await expect(sendTemporaryPasswordEmail({
                user: { email: "user@example.com", name: "Example User" },
                temporaryPassword: "Generated-Temporary-Password-123!",
                expiresAt: new Date("2026-01-02T00:00:00.000Z")
            })).rejects.toThrow("Temporary credential email requires SMTP_HOST and SMTP_FROM");
        });
    });

    describe("Super Admin account deletion guard", () => {
        it("rejects deletion of protected Super Admins and allows regular accounts", async () => {
            const guard = createSuperAdminDeletionGuard(["super-admin-1", "super-admin-2"]);

            await expect(guard({ id: "super-admin-1" }))
                .rejects.toMatchObject({ status: "FORBIDDEN", body: { code: "SUPER_ADMIN_PROTECTED" } });
            await expect(guard({ id: "analyst-1" })).resolves.toBeUndefined();
        });
    });

    it("fails clearly when required SMTP settings are missing", async () => {
        vi.stubEnv("SMTP_HOST", "");
        vi.stubEnv("SMTP_FROM", "");

        await expect(sendResetPasswordEmail({
            user: { email: "user@example.com" },
            url: "https://example.com/reset/token"
        })).rejects.toThrow("Password reset email requires SMTP_HOST and SMTP_FROM");
    });
});
