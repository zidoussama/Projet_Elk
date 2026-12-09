const { createAuthMiddleware, isAPIError } = require("better-auth/api");
const { createNotification } = require("../services/notificationService");

async function notifyPasswordChanged(context) {
    if (isAPIError(context.returned)) {
        return false;
    }

    const userId = context.session?.user?.id;
    if (typeof userId !== "string" || !userId) {
        console.error("Cannot create password-change notification without an authenticated user");
        return false;
    }

    try {
        await createNotification({
            userId,
            title: "Password changed successfully",
            message: "Your LogSight account password was changed successfully.",
            type: "PASSWORD_CHANGED",
            severity: "success",
            metadata: { action: "password_change" }
        });
        return true;
    } catch (error) {
        console.error("Failed to create password-change notification:", error.message);
        return false;
    }
}

function createPasswordChangedHook() {
    return createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password") {
            return;
        }

        await notifyPasswordChanged(ctx.context);
    });
}

module.exports = {
    createPasswordChangedHook,
    notifyPasswordChanged
};
