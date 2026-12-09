const { twoFactor } = require("better-auth/plugins");
const { createNotification } = require("../services/notificationService");

function createTwoFactorPlugin() {
    return twoFactor({
        issuer: "Monitoring Backend"
    });
}

async function notifyTwoFactorStateChanged(user, enabled) {
    if (typeof user?.id !== "string" || !user.id) {
        console.error("Cannot create 2FA notification without a valid user");
        return false;
    }

    try {
        await createNotification({
            userId: user.id,
            title: enabled
                ? "Two-factor authentication enabled"
                : "Two-factor authentication disabled",
            message: enabled
                ? "Two-factor authentication was enabled for your LogSight account."
                : "Two-factor authentication was disabled for your LogSight account.",
            type: enabled ? "TWO_FACTOR_ENABLED" : "TWO_FACTOR_DISABLED",
            severity: enabled ? "success" : "warning",
            metadata: {
                action: enabled ? "two_factor_enabled" : "two_factor_disabled"
            }
        });
        return true;
    } catch (error) {
        console.error("Failed to create 2FA notification:", error.message);
        return false;
    }
}

async function handleTwoFactorUserUpdate(user, context) {
    if (context?.path === "/two-factor/disable" && user.twoFactorEnabled === false) {
        return notifyTwoFactorStateChanged(user, false);
    }

    if (
        (context?.path === "/two-factor/verify-totp" || context?.path === "/two-factor/enable") &&
        user.twoFactorEnabled === true
    ) {
        return notifyTwoFactorStateChanged(user, true);
    }

    return false;
}

module.exports = {
    createTwoFactorPlugin,
    handleTwoFactorUserUpdate,
    notifyTwoFactorStateChanged
};
