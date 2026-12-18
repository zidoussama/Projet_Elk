const { APIError, createAuthMiddleware, isAPIError } = require("better-auth/api");
const { createNotification } = require("../services/notificationService");
const { recordAuthAuditEvent } = require("../services/authAudit");
const { isPasswordPolicyValid } = require("./temporaryPassword");
const { getAuthUserIdFilter } = require("../services/authUserIdentity");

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

async function clearTemporaryPasswordState(database, userId, eventType) {
    const result = await database.collection("user").updateOne(
        getAuthUserIdFilter(userId),
        {
            $set: {
                mustChangePassword: false,
                temporaryPasswordExpiresAt: null,
                passwordChangedAt: new Date(),
                bootstrapEmailPending: false
            }
        }
    );

    if (result.matchedCount !== 1) {
        throw new Error("Unable to update the authenticated account after its password changed");
    }

    await recordAuthAuditEvent(database, {
        eventType,
        actorUserId: userId,
        targetUserId: userId
    });
}

function createPasswordPolicyHook() {
    return createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password" && ctx.path !== "/reset-password") {
            return;
        }

        if (!isPasswordPolicyValid(ctx.body?.newPassword)) {
            throw new APIError("BAD_REQUEST", {
                code: "PASSWORD_POLICY_VIOLATION",
                message: "Use at least 12 characters with a letter, a number, and a special character."
            });
        }
    });
}

function createPasswordChangedHook(database) {
    return createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password") {
            return;
        }

        if (isAPIError(ctx.returned)) {
            return;
        }

        const userId = ctx.context.session?.user?.id;
        if (!database || typeof userId !== "string" || !userId) {
            throw new Error("Cannot persist password-change state without the account database and session");
        }

        await clearTemporaryPasswordState(database, userId, "password_change_completed");
        await notifyPasswordChanged(ctx.context);
    });
}

module.exports = {
    clearTemporaryPasswordState,
    createPasswordPolicyHook,
    createPasswordChangedHook,
    notifyPasswordChanged
};
