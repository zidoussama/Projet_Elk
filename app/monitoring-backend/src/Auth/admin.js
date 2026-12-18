const { admin } = require("better-auth/plugins");
const { defaultAc, userAc } = require("better-auth/plugins/admin/access");
const { APIError } = require("better-auth/api");

const administratorAccess = defaultAc.newRole({
    user: [
        "create",
        "list",
        "ban",
        "impersonate",
        "delete",
        "set-email",
        "set-phone",
        "get",
        "update"
    ],
    session: ["list", "revoke", "delete"]
});

function getAdminUserIds(additionalIds = []) {
    const configuredIds = (process.env.ADMIN_USER_IDS || "")
        .split(",")
        .map(userId => userId.trim())
        .filter(Boolean);

    return [...new Set([...configuredIds, ...additionalIds].filter(Boolean))];
}

function createSuperAdminDeletionGuard(superAdminIds = []) {
    const protectedIds = new Set(superAdminIds);

    return async (user) => {
        if (protectedIds.has(user.id)) {
            throw new APIError("FORBIDDEN", {
                code: "SUPER_ADMIN_PROTECTED",
                message: "Super Admin accounts cannot be deleted."
            });
        }
    };
}

function createAdminPlugin(adminUserIds = getAdminUserIds()) {
    return admin({
        defaultRole: "analyst",
        adminRoles: ["admin", "superadmin"],
        roles: {
            analyst: userAc,
            admin: administratorAccess,
            superadmin: administratorAccess
        },
        adminUserIds
    });
}

async function ensureUserRoles(mongoDatabase) {
    const users = mongoDatabase.collection("user");
    const roleMigrations = [
        { from: "user", to: "analyst" },
        { from: "devops", to: "analyst" },
        { from: "administrator", to: "admin" }
    ];

    for (const { from, to } of roleMigrations) {
        const result = await users.updateMany(
            { role: from },
            { $set: { role: to } }
        );

        if (result.modifiedCount > 0) {
            console.log(`Migrated ${result.modifiedCount} user(s) from role ${from} to ${to}`);
        }
    }

    const result = await users.updateMany(
        {
            $or: [
                { role: { $exists: false } },
                { role: null }
            ]
        },
        { $set: { role: "analyst" } }
    );

    if (result.modifiedCount > 0) {
        console.log(`Assigned the default analyst role to ${result.modifiedCount} existing user(s)`);
    }
}

module.exports = {
    createSuperAdminDeletionGuard,
    createAdminPlugin,
    getAdminUserIds,
    ensureUserRoles
};
