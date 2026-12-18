const express = require("express");
const { z } = require("zod");
const authenticate = require("../middleware/AuthMiddleware");
const {
    provisionAccount,
    reissueTemporaryPassword
} = require("../services/accountProvisioning");

const router = express.Router();
const provisionRequest = z.object({
    email: z.email().trim().max(254),
    role: z.enum(["analyst", "admin"])
}).strict();
const reissueRequest = z.object({
    email: z.email().trim().max(254)
}).strict();

function isSuperAdmin(req) {
    return req.app.locals.superAdminIds?.has(req.user.id) === true;
}

function requireAdministrator(req, res, next) {
    if (req.user?.role !== "admin" && !isSuperAdmin(req)) {
        return res.status(403).json({
            code: "ADMIN_REQUIRED",
            message: "Administrator access is required."
        });
    }

    return next();
}

function requireTrustedOrigin(req, res, next) {
    const origin = req.get("origin");
    const trustedOrigins = (process.env.FRONTEND_URL || process.env.BETTER_AUTH_URL || "")
        .split(",")
        .map(value => value.trim())
        .filter(Boolean);

    if (!origin || !trustedOrigins.includes(origin)) {
        return res.status(403).json({
            code: "UNTRUSTED_ORIGIN",
            message: "This account action must come from the configured application origin."
        });
    }

    return next();
}

function getSafeProvisioningError(error) {
    if (error?.code === "ROLE_NOT_ALLOWED") {
        return {
            status: 403,
            body: { code: error.code, message: error.message }
        };
    }
    if (error?.code === "SELF_RESET_NOT_ALLOWED") {
        return {
            status: 400,
            body: { code: error.code, message: error.message }
        };
    }
    if (error?.code === "TEMPORARY_CREDENTIAL_DELIVERY_FAILED") {
        return {
            status: 502,
            body: { code: error.code, message: error.message }
        };
    }

    const betterAuthCode = error?.body?.code || error?.code;
    if (betterAuthCode === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" || error?.code === 11000) {
        return {
            status: 409,
            body: {
                code: "EMAIL_ALREADY_EXISTS",
                message: "An account with this email already exists."
            }
        };
    }

    if (betterAuthCode === "UNAUTHORIZED" || betterAuthCode === "FORBIDDEN") {
        return {
            status: betterAuthCode === "UNAUTHORIZED" ? 401 : 403,
            body: {
                code: betterAuthCode,
                message: "You are not authorized to perform this account action."
            }
        };
    }

    return {
        status: 500,
        body: {
            code: "ACCOUNT_PROVISIONING_FAILED",
            message: "The account action could not be completed."
        }
    };
}

router.get("/roles", authenticate, requireAdministrator, (req, res) => {
    return res.json({
        roles: isSuperAdmin(req) ? ["analyst", "admin"] : ["analyst"],
        canReissueTemporaryPassword: isSuperAdmin(req)
    });
});

router.post("/", requireTrustedOrigin, authenticate, requireAdministrator, async (req, res) => {
    const parsedRequest = provisionRequest.safeParse(req.body);
    if (!parsedRequest.success) {
        return res.status(400).json({
            code: "INVALID_INPUT",
            message: "Provide a valid email and assignable role."
        });
    }

    try {
        const { auth, fromNodeHeaders, mongoDatabase } = req.app.locals;
        const result = await provisionAccount({
            auth,
            database: mongoDatabase,
            headers: fromNodeHeaders(req.headers),
            ...parsedRequest.data,
            actorUserId: req.user.id,
            isSuperAdmin: isSuperAdmin(req),
            sendTemporaryPasswordEmail: req.app.locals.sendTemporaryPasswordEmail
        });

        return res.status(201).json(result);
    } catch (error) {
        const failure = getSafeProvisioningError(error);
        if (failure.status === 500) {
            console.error("Account provisioning failed:", error.name);
        }
        return res.status(failure.status).json(failure.body);
    }
});

router.post("/temporary-password", requireTrustedOrigin, authenticate, requireAdministrator, async (req, res) => {
    if (!isSuperAdmin(req)) {
        return res.status(403).json({
            code: "SUPER_ADMIN_REQUIRED",
            message: "Only a Super Admin can reissue temporary passwords."
        });
    }

    const parsedRequest = reissueRequest.safeParse(req.body);
    if (!parsedRequest.success) {
        return res.status(400).json({
            code: "INVALID_INPUT",
            message: "Provide a valid account email."
        });
    }

    try {
        const { auth, fromNodeHeaders, mongoDatabase } = req.app.locals;
        const result = await reissueTemporaryPassword({
            auth,
            database: mongoDatabase,
            headers: fromNodeHeaders(req.headers),
            email: parsedRequest.data.email,
            actorUserId: req.user.id,
            sendTemporaryPasswordEmail: req.app.locals.sendTemporaryPasswordEmail
        });
        if (!result) {
            return res.status(404).json({
                code: "ACCOUNT_NOT_FOUND",
                message: "No account was found for that email."
            });
        }

        return res.status(200).json(result);
    } catch (error) {
        const failure = getSafeProvisioningError(error);
        if (failure.status === 500) {
            console.error("Temporary password reissue failed:", error.name);
        }
        return res.status(failure.status).json(failure.body);
    }
});

module.exports = router;
module.exports.requireTrustedOrigin = requireTrustedOrigin;
