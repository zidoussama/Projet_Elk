require('dotenv').config();
const { getAuthUserIdFilter } = require("../services/authUserIdentity");

const authRouteExceptions = new Set([
    "GET /get-session",
    "POST /sign-in/email",
    "POST /change-password",
    "POST /sign-out",
    "POST /request-password-reset",
    "POST /reset-password"
]);

function getAccountRestriction(user) {
    if (!user.mustChangePassword) {
        return null;
    }

    if (user.temporaryPasswordExpiresAt) {
        const expiresAt = new Date(user.temporaryPasswordExpiresAt);
        if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
            return {
                code: "TEMPORARY_PASSWORD_EXPIRED",
                message: "The temporary password has expired. Use password recovery or contact an administrator."
            };
        }
    }

    return {
        code: "PASSWORD_CHANGE_REQUIRED",
        message: "Change your temporary password before using the application."
    };
}

function getAuthPath(req) {
    return req.path.replace(/^\/api\/auth/, "") || "/";
}

async function loadCurrentAccount(database, userId) {
    return database.collection("user").findOne(
        getAuthUserIdFilter(userId),
        { projection: { role: 1, mustChangePassword: 1, temporaryPasswordExpiresAt: 1 } }
    );
}

const authenticate = async (req, res, next) => {
    try {
        const { auth, fromNodeHeaders } = req.app.locals;
        if (!auth || !fromNodeHeaders) {
            console.error("Authentication services are not initialized");
            return res.status(500).json({
                code: "AUTHENTICATION_UNAVAILABLE",
                message: 'Authentication service unavailable'
            });
        }

        const session = await auth.api.getSession({
            headers: fromNodeHeaders(req.headers)
        });
        if (!session) {
            return res.status(401).json({
                code: "AUTHENTICATION_REQUIRED",
                message: 'Authentication required'
            });
        }

        const database = req.app.locals.mongoDatabase;
        if (!database) {
            console.error("Authentication database is not initialized");
            return res.status(500).json({
                code: "AUTHENTICATION_UNAVAILABLE",
                message: "Authentication service unavailable"
            });
        }

        const currentUser = await loadCurrentAccount(database, session.user.id);
        if (!currentUser) {
            return res.status(401).json({
                code: "AUTHENTICATION_REQUIRED",
                message: "Authentication required"
            });
        }

        req.user = {
            ...session.user,
            ...currentUser,
            id: session.user.id
        };
        req.authSession = session.session;

        const restriction = getAccountRestriction(currentUser);
        if (restriction) {
            return res.status(403).json(restriction);
        }

        return next();
    } catch (error) {
        console.error("Error validating authentication session:", error.name);
        return res.status(500).json({
            code: "AUTHENTICATION_UNAVAILABLE",
            message: 'Unable to validate authentication session'
        });
    }
};

async function guardBetterAuthRoute(req, res, next) {
    try {
        const path = getAuthPath(req);
        if (
            path === "/admin/create-user" ||
            path === "/admin/set-role" ||
            path === "/admin/set-user-password" ||
            path === "/admin/update-user"
        ) {
            return res.status(403).json({
                code: "ACCOUNT_MANAGEMENT_API_REQUIRED",
                message: "Use the application's protected account-management flow."
            });
        }

        const isPasswordRecoveryRequest =
            (req.method === "GET" && /^\/reset-password\/[^/]+$/.test(path)) ||
            (req.method === "POST" && (path === "/request-password-reset" || path === "/reset-password"));
        if (isPasswordRecoveryRequest) {
            return next();
        }

        const { auth, fromNodeHeaders, mongoDatabase } = req.app.locals;
        const session = await auth.api.getSession({
            headers: fromNodeHeaders(req.headers)
        });
        if (!session) {
            return next();
        }

        const currentUser = await loadCurrentAccount(mongoDatabase, session.user.id);
        if (!currentUser) {
            return res.status(401).json({
                code: "AUTHENTICATION_REQUIRED",
                message: "Authentication required"
            });
        }

        const restriction = getAccountRestriction(currentUser);
        if (!restriction) {
            return next();
        }

        const allowed = authRouteExceptions.has(`${req.method} ${path}`);
        if (!allowed) {
            return res.status(403).json(restriction);
        }

        if (restriction.code === "TEMPORARY_PASSWORD_EXPIRED" &&
            (req.method === "POST" && path === "/change-password")) {
            return res.status(403).json(restriction);
        }

        return next();
    } catch (error) {
        console.error("Error enforcing temporary-password access:", error.name);
        return res.status(500).json({
            code: "AUTHENTICATION_UNAVAILABLE",
            message: "Unable to validate authentication session"
        });
    }
}

module.exports = authenticate;
module.exports.getAccountRestriction = getAccountRestriction;
module.exports.guardBetterAuthRoute = guardBetterAuthRoute;