const { admin } = require("better-auth/plugins");
const { adminAc, userAc } = require("better-auth/plugins/admin/access");

function getAdminUserIds() {
    return (process.env.ADMIN_USER_IDS || "")
        .split(",")
        .map(userId => userId.trim())
        .filter(Boolean);
}

function createAdminPlugin() {
    return admin({
        defaultRole: "analyst",
        adminRoles: ["admin"],
        roles: {
            analyst: userAc,
            admin: adminAc
        },
        adminUserIds: getAdminUserIds()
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
    createAdminPlugin,
    ensureUserRoles
};
