const { generateTemporaryPassword, getTemporaryPasswordExpiry } = require("../Auth/temporaryPassword");
const { sendTemporaryPasswordEmail: defaultSendTemporaryPasswordEmail } = require("../Auth/emailPassword");
const { recordAuthAuditEvent } = require("./authAudit");
const { getAuthUserIdFilter, normalizeAuthUser } = require("./authUserIdentity");

function normalizeEmail(email) {
    return email.trim().toLowerCase();
}

function getAccountName(email) {
    return normalizeEmail(email).split("@")[0];
}

function findUserByEmail(database, email) {
    const escapedEmail = normalizeEmail(email).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return database.collection("user").findOne({
        email: { $regex: `^${escapedEmail}$`, $options: "i" }
    }).then(normalizeAuthUser);
}

function isDuplicateKeyError(error) {
    const code = error?.body?.code || error?.code;
    return error?.code === 11000 ||
        error?.cause?.code === 11000 ||
        code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL";
}

function createDeliveryError() {
    return Object.assign(
        new Error("The account was created, but its temporary credential could not be emailed."),
        { code: "TEMPORARY_CREDENTIAL_DELIVERY_FAILED" }
    );
}

async function sendTemporaryCredential({
    database,
    sendTemporaryPasswordEmail,
    user,
    temporaryPassword,
    expiresAt,
    actorUserId
}) {
    try {
        await sendTemporaryPasswordEmail({
            user: { email: user.email, name: user.name },
            temporaryPassword,
            expiresAt
        });
    } catch {
        await recordAuthAuditEvent(database, {
            eventType: "temporary_password_delivery_failed",
            actorUserId,
            targetUserId: user.id,
            role: user.role
        });
        throw createDeliveryError();
    }

    await recordAuthAuditEvent(database, {
        eventType: "temporary_password_emailed",
        actorUserId,
        targetUserId: user.id,
        role: user.role
    });
}

async function provisionAccount({
    auth,
    database,
    headers,
    email,
    role,
    actorUserId,
    isSuperAdmin,
    sendTemporaryPasswordEmail = defaultSendTemporaryPasswordEmail,
    now = new Date()
}) {
    if (!["analyst", "admin"].includes(role) || (role === "admin" && !isSuperAdmin)) {
        throw Object.assign(new Error("The requested role cannot be assigned by this administrator"), {
            code: "ROLE_NOT_ALLOWED"
        });
    }

    const normalizedEmail = normalizeEmail(email);
    const name = getAccountName(normalizedEmail);
    const temporaryPassword = generateTemporaryPassword();
    const temporaryPasswordExpiresAt = getTemporaryPasswordExpiry(now);
    const body = {
        email: normalizedEmail,
        name,
        password: temporaryPassword,
        data: {
            mustChangePassword: true,
            temporaryPasswordExpiresAt,
            passwordChangedAt: null,
            provisionedBy: actorUserId
        }
    };

    if (role === "admin") {
        body.role = "admin";
    }

    const result = await auth.api.createUser({ headers, body });
    const user = result?.user;
    if (!user?.id) {
        throw new Error("Better Auth did not return the created user");
    }

    await recordAuthAuditEvent(database, {
        eventType: "account_provisioned",
        actorUserId,
        targetUserId: user.id,
        role,
        createdAt: now
    });
    await recordAuthAuditEvent(database, {
        eventType: "role_assigned",
        actorUserId,
        targetUserId: user.id,
        role,
        createdAt: now
    });
    await sendTemporaryCredential({
        database,
        sendTemporaryPasswordEmail,
        user: { ...user, role },
        temporaryPassword,
        expiresAt: temporaryPasswordExpiresAt,
        actorUserId
    });

    return {
        user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role,
            mustChangePassword: true,
            temporaryPasswordExpiresAt
        },
        emailSent: true
    };
}

async function resendPendingBootstrapCredential({
    auth,
    database,
    user,
    sendTemporaryPasswordEmail,
    now
}) {
    const temporaryPassword = generateTemporaryPassword();
    const temporaryPasswordExpiresAt = getTemporaryPasswordExpiry(now);
    const userCollection = database.collection("user");
    const updateResult = await userCollection.updateOne(
        { ...getAuthUserIdFilter(user.id), bootstrapEmailPending: true },
        {
            $set: {
                mustChangePassword: true,
                temporaryPasswordExpiresAt,
                passwordChangedAt: null
            }
        }
    );
    if (updateResult.matchedCount !== 1) {
        throw new Error("The pending Super Admin account changed during credential delivery retry");
    }

    const context = await auth.$context;
    const credentialAccount = await context.internalAdapter.findCredentialAccount(user.id);
    const passwordHash = await context.password.hash(temporaryPassword);
    if (credentialAccount) {
        await context.internalAdapter.updatePassword(user.id, passwordHash);
    } else {
        await context.internalAdapter.linkAccount({
            providerId: "credential",
            accountId: user.id,
            password: passwordHash,
            userId: user.id
        });
    }
    await context.internalAdapter.deleteUserSessions(user.id);

    await sendTemporaryCredential({
        database,
        sendTemporaryPasswordEmail,
        user,
        temporaryPassword,
        expiresAt: temporaryPasswordExpiresAt
    });
    await finishBootstrapCredentialDelivery(userCollection, user.id);

    return { created: false, userId: user.id, emailSent: true };
}

async function finishBootstrapCredentialDelivery(userCollection, userId) {
    const result = await userCollection.updateOne(
        { ...getAuthUserIdFilter(userId), bootstrapEmailPending: true },
        { $set: { bootstrapEmailPending: false } }
    );
    if (result.matchedCount !== 1) {
        throw new Error("Unable to record successful Super Admin credential delivery");
    }
}

async function promoteConfiguredBootstrapAdmin(database, user, now) {
    const shouldRetryDelivery = user.mustChangePassword === true;
    const updates = {
        role: "superadmin",
        ...(shouldRetryDelivery ? { bootstrapEmailPending: true } : {})
    };
    const result = await database.collection("user").updateOne(
        { ...getAuthUserIdFilter(user.id), role: "admin" },
        { $set: updates }
    );
    if (result.matchedCount !== 1) {
        throw new Error("The configured bootstrap account changed during role promotion");
    }

    await recordAuthAuditEvent(database, {
        eventType: "role_assigned",
        targetUserId: user.id,
        role: "superadmin",
        createdAt: now
    });

    return {
        ...user,
        role: "superadmin",
        ...(shouldRetryDelivery ? { bootstrapEmailPending: true } : {})
    };
}

async function bootstrapSuperAdmin({
    auth,
    database,
    email,
    name,
    sendTemporaryPasswordEmail = defaultSendTemporaryPasswordEmail,
    now = new Date()
}) {
    const normalizedEmail = normalizeEmail(email);
    let existingUser = await findUserByEmail(database, normalizedEmail);
    if (existingUser) {
        if (existingUser.role === "admin") {
            existingUser = await promoteConfiguredBootstrapAdmin(database, existingUser, now);
        } else if (existingUser.role !== "superadmin") {
            throw Object.assign(new Error("The configured bootstrap account already exists but is not an admin"), {
                code: "BOOTSTRAP_ACCOUNT_NOT_ADMIN"
            });
        }
        if (existingUser.bootstrapEmailPending === true && existingUser.mustChangePassword === true) {
            return resendPendingBootstrapCredential({
                auth,
                database,
                user: existingUser,
                sendTemporaryPasswordEmail,
                now
            });
        }
        return { created: false, userId: existingUser.id, emailSent: false };
    }

    const temporaryPassword = generateTemporaryPassword();
    const temporaryPasswordExpiresAt = getTemporaryPasswordExpiry(now);
    try {
        const result = await auth.api.createUser({
            body: {
                email: normalizedEmail,
                name,
                password: temporaryPassword,
                role: "superadmin",
                data: {
                    mustChangePassword: true,
                    temporaryPasswordExpiresAt,
                    passwordChangedAt: null,
                    provisionedBy: null,
                    bootstrapEmailPending: true
                }
            }
        });
        const user = result?.user;
        if (!user?.id) {
            throw new Error("Better Auth did not return the created bootstrap account");
        }

        await recordAuthAuditEvent(database, {
            eventType: "account_provisioned",
            targetUserId: user.id,
            role: "superadmin",
            createdAt: now
        });
        await recordAuthAuditEvent(database, {
            eventType: "role_assigned",
            targetUserId: user.id,
            role: "superadmin",
            createdAt: now
        });
        await sendTemporaryCredential({
            database,
            sendTemporaryPasswordEmail,
            user,
            temporaryPassword,
            expiresAt: temporaryPasswordExpiresAt
        });
        await finishBootstrapCredentialDelivery(database.collection("user"), user.id);

        return { created: true, userId: user.id, emailSent: true };
    } catch (error) {
        if (!isDuplicateKeyError(error)) {
            throw error;
        }

        const concurrentUser = await findUserByEmail(database, normalizedEmail);
        if (!concurrentUser) {
            throw error;
        }
        let resolvedUser = concurrentUser;
        if (concurrentUser.role === "admin") {
            resolvedUser = await promoteConfiguredBootstrapAdmin(database, concurrentUser, now);
        } else if (concurrentUser.role !== "superadmin") {
            throw Object.assign(new Error("The configured bootstrap account already exists but is not an admin"), {
                code: "BOOTSTRAP_ACCOUNT_NOT_ADMIN"
            });
        }
        if (resolvedUser.bootstrapEmailPending === true && resolvedUser.mustChangePassword === true) {
            return resendPendingBootstrapCredential({
                auth,
                database,
                user: resolvedUser,
                sendTemporaryPasswordEmail,
                now
            });
        }
        return { created: false, userId: resolvedUser.id, emailSent: false };
    }
}

async function reissueTemporaryPassword({
    auth,
    database,
    headers,
    email,
    actorUserId,
    sendTemporaryPasswordEmail = defaultSendTemporaryPasswordEmail,
    now = new Date()
}) {
    const targetUser = await findUserByEmail(database, email);
    if (!targetUser) {
        return null;
    }
    if (targetUser.id === actorUserId) {
        throw Object.assign(new Error("Administrators cannot reissue their own temporary password"), {
            code: "SELF_RESET_NOT_ALLOWED"
        });
    }

    const temporaryPassword = generateTemporaryPassword();
    const temporaryPasswordExpiresAt = getTemporaryPasswordExpiry(now);
    const updateResult = await database.collection("user").updateOne(
        getAuthUserIdFilter(targetUser.id),
        {
            $set: {
                mustChangePassword: true,
                temporaryPasswordExpiresAt,
                passwordChangedAt: null
            }
        }
    );
    if (updateResult.matchedCount !== 1) {
        throw new Error("The target account changed while its temporary password was being reissued");
    }

    await auth.api.setUserPassword({
        headers,
        body: { userId: targetUser.id, newPassword: temporaryPassword }
    });
    await auth.api.revokeUserSessions({
        headers,
        body: { userId: targetUser.id }
    });
    await sendTemporaryCredential({
        database,
        sendTemporaryPasswordEmail,
        user: targetUser,
        temporaryPassword,
        expiresAt: temporaryPasswordExpiresAt,
        actorUserId
    });
    await recordAuthAuditEvent(database, {
        eventType: "temporary_password_reissued",
        actorUserId,
        targetUserId: targetUser.id,
        role: targetUser.role,
        createdAt: now
    });

    return {
        user: {
            id: targetUser.id,
            email: targetUser.email,
            name: targetUser.name,
            role: targetUser.role,
            mustChangePassword: true,
            temporaryPasswordExpiresAt
        },
        emailSent: true
    };
}

module.exports = {
    bootstrapSuperAdmin,
    findUserByEmail,
    normalizeEmail,
    provisionAccount,
    reissueTemporaryPassword
};
