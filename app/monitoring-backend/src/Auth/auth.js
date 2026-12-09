const { betterAuth } = require("better-auth");
const { mongodbAdapter } = require("@better-auth/mongo-adapter");
const { openAPI } = require("better-auth/plugins");
const { createAdminPlugin } = require("./admin");
const { getEmailPasswordOptions } = require("./emailPassword");
const { createPasswordChangedHook } = require("./passwordChange");
const { getAdditionalUserFields } = require("./profile");
const { createTwoFactorPlugin, handleTwoFactorUserUpdate } = require("./twoFactor");

function createAuth(mongoDatabase) {
    if (!mongoDatabase) {
        throw new Error("MongoDB database connection is required for Better Auth");
    }

    if (!process.env.BETTER_AUTH_SECRET) {
        throw new Error("Better Auth configuration failed: BETTER_AUTH_SECRET is not configured");
    }

    if (!process.env.BETTER_AUTH_URL) {
        throw new Error("Better Auth configuration failed: BETTER_AUTH_URL is not configured");
    }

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
                    after: handleTwoFactorUserUpdate
                }
            }
        },
        emailAndPassword: getEmailPasswordOptions(),
        hooks: {
            after: createPasswordChangedHook()
        },
        plugins: [
            createAdminPlugin(),
            createTwoFactorPlugin(),
            openAPI({
                path: "/reference",
                theme: "default"
            })
        ]
    });
}

module.exports = { createAuth };
