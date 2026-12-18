require("dotenv").config();

const mongoose = require("mongoose");
const { createAuth } = require("../Auth/auth");
const { getAdminUserIds } = require("../Auth/admin");
const { ensureTemporaryPasswordSchema } = require("../Auth/temporaryPasswordSchema");
const { connectMongoDB } = require("../config/mongodb");
const { bootstrapSuperAdmin } = require("../services/accountProvisioning");

async function main() {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
        throw new Error("Run the bootstrap command directly in a trusted interactive terminal; credential output is disabled for non-interactive sessions.");
    }

    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    if (!email) {
        throw new Error("BOOTSTRAP_ADMIN_EMAIL must be configured before bootstrapping the Super Admin.");
    }

    await connectMongoDB();
    const database = mongoose.connection.db;
    await ensureTemporaryPasswordSchema(database);

    const auth = createAuth(database, { adminUserIds: getAdminUserIds() });
    const result = await bootstrapSuperAdmin({
        auth,
        database,
        email,
        name: process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Super Admin"
    });

    if (!result.emailSent) {
        process.stdout.write("The configured account already exists. It was left unchanged; no password was generated.\n");
        return;
    }

    process.stdout.write(
        `${result.created ? "Initial Super Admin account created." : "Pending bootstrap credential reissued."}\n` +
        `A temporary credential was emailed to ${email}. It must be changed after first sign-in.\n`
    );
}

main()
    .catch((error) => {
        process.stderr.write(`Super Admin bootstrap failed (${error.name}). Check configuration and database availability.\n`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
