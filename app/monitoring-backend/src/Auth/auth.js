const { betterAuth } = require("better-auth");
const { mongodbAdapter } = require("@better-auth/mongo-adapter");
const { openAPI } = require("better-auth/plugins");
const { createAdminPlugin, createSuperAdminDeletionGuard } = require("./admin");
const { getEmailPasswordOptions } = require("./emailPassword");
const {
    clearTemporaryPasswordState,
    createPasswordChangedHook,
    createPasswordPolicyHook
} = require("./passwordChange");
const { getAdditionalUserFields } = require("./profile");
const { createTwoFactorPlugin, handleTwoFactorUserUpdate } = require("./twoFactor");
const { recordAuthAuditEvent } = require("../services/authAudit");
const { getTemporaryPasswordTtlHours } = require("./temporaryPassword");

function createAuth(mongoDatabase, { adminUserIds = [] } = {}) {
    if (!mongoDatabase) {
        throw new Error("MongoDB database connection is required for Better Auth");
    }

    if (!process.env.BETTER_AUTH_SECRET) {
        throw new Error("Better Auth configuration failed: BETTER_AUTH_SECRET is not configured");
    }

    if (!process.env.BETTER_AUTH_URL) {
        throw new Error("Better Auth configuration failed: BETTER_AUTH_URL is not configured");
    }

    getTemporaryPasswordTtlHours();

    const emailPasswordOptions = getEmailPasswordOptions();
    emailPasswordOptions.disableSignUp = true;
    emailPasswordOptions.revokeSessionsOnPasswordReset = true;
    emailPasswordOptions.onPasswordReset = async ({ user }) => {
        await clearTemporaryPasswordState(mongoDatabase, user.id, "password_reset_completed");
    };

    return betterAuth({
        appName: "Monitoring Backend",
        baseURL: process.env.BETTER_AUTH_URL,
        secret: process.env.BETTER_AUTH_SECRET,
        trustedOrigins: (process.env.FRONTEND_URL || process.env.BETTER_AUTH_URL)
            .split(",")
            .map(origin => origin.trim())
            .filter(Boolean),
        database: mongodbAdapter(mongoDatabase),
        user: {
            additionalFields: getAdditionalUserFields()
        },
        databaseHooks: {
            user: {
                update: {
                    after: async (user, context) => {
                        await handleTwoFactorUserUpdate(user, context);

                        if (context?.path === "/admin/set-role") {
                            await recordAuthAuditEvent(mongoDatabase, {
                                eventType: "role_assigned",
                                actorUserId: context?.context?.session?.user?.id,
                                targetUserId: user.id,
                                role: user.role
                            });
                        }
                    }
                }
            },
            delete: {
                before: createSuperAdminDeletionGuard(adminUserIds)
            }
        },
        emailAndPassword: emailPasswordOptions,
        rateLimit: {
            enabled: true,
            window: 60,
            max: 100,
            storage: "database",
            customRules: {
                "/sign-in/email": { window: 60, max: 5 },
                "/change-password": { window: 60, max: 5 },
                "/request-password-reset": { window: 60, max: 3 }
            }
        },
        hooks: {
            before: createPasswordPolicyHook(),
            after: createPasswordChangedHook(mongoDatabase)
        },
        plugins: [
            createAdminPlugin(adminUserIds),
            createTwoFactorPlugin(),
            openAPI({
                path: "/reference",
                theme: "default"
            })
        ]
    });
}

module.exports = { createAuth };
