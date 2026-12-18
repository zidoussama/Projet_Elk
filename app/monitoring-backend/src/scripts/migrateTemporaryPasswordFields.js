require("dotenv").config();

const mongoose = require("mongoose");
const { ensureTemporaryPasswordSchema } = require("../Auth/temporaryPasswordSchema");
const { connectMongoDB } = require("../config/mongodb");

async function main() {
    await connectMongoDB();
    await ensureTemporaryPasswordSchema(mongoose.connection.db);
    console.log("Temporary-password user fields and unique email index are ready.");
}

main()
    .catch((error) => {
        console.error("Temporary-password migration failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
