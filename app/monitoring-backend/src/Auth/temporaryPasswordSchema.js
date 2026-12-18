async function ensureTemporaryPasswordSchema(database) {
    const users = database.collection("user");

    await users.createIndex(
        { email: 1 },
        { unique: true, name: "user_email_uidx" }
    );

    await Promise.all([
        users.updateMany(
            { mustChangePassword: { $exists: false } },
            { $set: { mustChangePassword: false } }
        ),
        users.updateMany(
            { temporaryPasswordExpiresAt: { $exists: false } },
            { $set: { temporaryPasswordExpiresAt: null } }
        ),
        users.updateMany(
            { passwordChangedAt: { $exists: false } },
            { $set: { passwordChangedAt: null } }
        ),
        users.updateMany(
            { provisionedBy: { $exists: false } },
            { $set: { provisionedBy: null } }
        ),
        users.updateMany(
            { bootstrapEmailPending: { $exists: false } },
            { $set: { bootstrapEmailPending: false } }
        )
    ]);

    await database.collection("authAuditEvent").createIndex(
        { createdAt: -1 },
        { name: "auth_audit_created_at" }
    );
}

module.exports = { ensureTemporaryPasswordSchema };
