
require("dotenv").config();

const { createServer } = require("node:http");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const { connectMongoDB } = require("./config/mongodb");
const { connectRedis } = require("./config/redis");
const fileRoutes = require("./routes/fileRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const searchRoutes = require("./routes/searchRoutes");
const searchHistoryRoutes = require("./routes/searchHistoryRoutes");
const statusRoutes = require("./routes/statusRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const healthRoutes = require("./routes/health");
const configRoutes = require("./routes/configRoutes");
const { mountSwagger } = require("./config/swagger");
const { initializeNotificationSocket } = require("./sockets/notificationSocket");
const { ensureUserRoles, getAdminUserIds } = require("./Auth/admin");
const { ensureTemporaryPasswordSchema } = require("./Auth/temporaryPasswordSchema");
const adminUserRoutes = require("./routes/adminUserRoutes");
const { guardBetterAuthRoute } = require("./middleware/AuthMiddleware");
const { sendTemporaryPasswordEmail } = require("./Auth/emailPassword");
const { bootstrapSuperAdmin, findUserByEmail } = require("./services/accountProvisioning");

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: process.env.FRONTEND_URL,
        credentials: true
    }
});

// ==========================
// Existing configurations
// ==========================

// ==========================
// Middleware
// ==========================

app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
    
}));

mountSwagger(app);

// ==========================
// Server startup
// ==========================

const PORT = process.env.PORT || 3000;

async function startServer() {

    try {

        // 1. Connect MongoDB
        await connectMongoDB();

        console.log("MongoDB connected successfully");

        const mongoDatabase = mongoose.connection.db;
        await ensureTemporaryPasswordSchema(mongoDatabase);
        await ensureUserRoles(mongoDatabase);

        const bootstrapAdminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
        if (!bootstrapAdminEmail) {
            throw new Error("BOOTSTRAP_ADMIN_EMAIL must be configured before starting the backend");
        }

        const { createAuth } = await import("../src/Auth/auth.js");
        const existingBootstrapAdmin = await findUserByEmail(mongoDatabase, bootstrapAdminEmail);
        const bootstrapAuth = createAuth(mongoDatabase, {
            adminUserIds: getAdminUserIds(
                ["admin", "superadmin"].includes(existingBootstrapAdmin?.role)
                    ? [existingBootstrapAdmin.id]
                    : []
            )
        });
        let bootstrapResult;
        try {
            bootstrapResult = await bootstrapSuperAdmin({
                auth: bootstrapAuth,
                database: mongoDatabase,
                email: bootstrapAdminEmail,
                name: process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Super Admin",
                sendTemporaryPasswordEmail
            });
        } catch (error) {
            if (error?.code !== "TEMPORARY_CREDENTIAL_DELIVERY_FAILED") {
                throw error;
            }

            const pendingBootstrapAdmin = await findUserByEmail(mongoDatabase, bootstrapAdminEmail);
            if (!pendingBootstrapAdmin) {
                throw error;
            }

            bootstrapResult = {
                created: false,
                userId: pendingBootstrapAdmin.id,
                emailSent: false
            };
            console.error("Super Admin credential email delivery failed; retrying will occur on the next restart.");
        }
        const superAdminIds = getAdminUserIds([bootstrapResult.userId]);

        // 2. Initialize Better Auth using existing Mongoose connection
        const { fromNodeHeaders, toNodeHandler } = await import("better-auth/node");
        const auth = createAuth(mongoDatabase, { adminUserIds: superAdminIds });
        app.locals.auth = auth;
        app.locals.fromNodeHeaders = fromNodeHeaders;
        app.locals.mongoDatabase = mongoDatabase;
        app.locals.superAdminIds = new Set(superAdminIds);
        app.locals.sendTemporaryPasswordEmail = sendTemporaryPasswordEmail;
        initializeNotificationSocket(io, { auth, fromNodeHeaders });

        // 3. Mount Better Auth BEFORE express.json()
        app.all(
            "/api/auth/*splat",
            guardBetterAuthRoute,
            toNodeHandler(auth)
        );

        console.log("Better Auth initialized");

        // 4. Existing Redis connection
        try {
            await Promise.race([
                connectRedis(),
                new Promise((_, reject) =>
                    setTimeout(
                        () => reject(new Error("Redis connection timeout")),
                        4000
                    )
                )
            ]);
            console.log("Redis connected successfully");
        } catch (error) {
            console.error("Redis connection failed:", error.message);
        }

        // 5. Existing Express middleware
        app.use(express.json());

        // ==========================
        // Existing routes
        // ==========================

        app.use("/api/logs", fileRoutes);
        app.use("/api/logs", uploadRoutes);
        app.use("/api/logs", searchRoutes);
        app.use("/api/logs/search-history", searchHistoryRoutes);
        app.use("/api/logs", statusRoutes);
        app.use("/api/dashboard", dashboardRoutes);
        app.use("/api/notifications", notificationRoutes);
        app.use("/api/admin/users", adminUserRoutes);
        app.use("/api/config", configRoutes);
        app.use("/health", healthRoutes);

        // ==========================
        // Start Express
        // ==========================

        httpServer.listen(PORT, "0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`Health: http://localhost:${PORT}/health`);
            console.log(`Auth: http://localhost:${PORT}/api/auth`);
            console.log(`Better Auth API reference: http://localhost:${PORT}/api/auth/reference`);
            console.log(`Better Auth OpenAPI JSON: http://localhost:${PORT}/api/auth/open-api/generate-schema`);
        });

    } catch (error) {

        console.error("Application startup failed:", error);

        process.exit(1);
    }
}

startServer();
