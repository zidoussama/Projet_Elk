const express = require("express");
const request = require("supertest");
const adminUserRoutes = require("../routes/adminUserRoutes");

function createApp({ session, currentUser, superAdminIds = [] }) {
    const auditEvents = [];
    const userCollection = {
        findOne: vi.fn().mockResolvedValue(currentUser)
    };
    const database = {
        collection: vi.fn((name) => {
            if (name === "user") return userCollection;
            if (name === "authAuditEvent") {
                return { insertOne: vi.fn(async (event) => auditEvents.push(event)) };
            }
            throw new Error(`Unexpected collection: ${name}`);
        })
    };
    const auth = {
        api: {
            getSession: vi.fn().mockResolvedValue(session),
            createUser: vi.fn(async ({ body }) => ({
                user: {
                    id: "created-user",
                    email: body.email,
                    name: body.name,
                    role: body.role || "analyst"
                }
            }))
        }
    };
    const app = express();
    app.use(express.json());
    app.locals.auth = auth;
    app.locals.fromNodeHeaders = (headers) => headers;
    app.locals.mongoDatabase = database;
    app.locals.superAdminIds = new Set(superAdminIds);
    app.locals.sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
    app.use("/api/admin/users", adminUserRoutes);

    return {
        app,
        auth,
        auditEvents,
        sendTemporaryPasswordEmail: app.locals.sendTemporaryPasswordEmail
    };
}

describe("administrator account-provisioning routes", () => {
    beforeEach(() => {
        vi.stubEnv("FRONTEND_URL", "http://localhost:5173");
        vi.stubEnv("TEMP_PASSWORD_TTL_HOURS", "24");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("rejects account provisioning without an authenticated session", async () => {
        const { app, auth } = createApp({
            session: null,
            currentUser: null
        });

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "http://localhost:5173")
            .send({ email: "analyst@example.com", role: "analyst" });

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("AUTHENTICATION_REQUIRED");
        expect(auth.api.createUser).not.toHaveBeenCalled();
    });

    it("rejects protected client fields instead of accepting them", async () => {
        const { app, auth } = createApp({
            session: { user: { id: "admin-1" }, session: {} },
            currentUser: { role: "admin", mustChangePassword: false }
        });

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "http://localhost:5173")
            .send({
                email: "analyst@example.com",
                role: "analyst",
                mustChangePassword: false,
                password: "attacker-controlled"
            });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe("INVALID_INPUT");
        expect(auth.api.createUser).not.toHaveBeenCalled();
    });

    it("allows an administrator to create an analyst and emails, but does not return, the credential", async () => {
        const { app, auth, auditEvents, sendTemporaryPasswordEmail } = createApp({
            session: { user: { id: "admin-1" }, session: {} },
            currentUser: { role: "admin", mustChangePassword: false }
        });

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "http://localhost:5173")
            .send({ email: "analyst@example.com", role: "analyst" });

        expect(response.status).toBe(201);
        expect(response.body.user).toMatchObject({
            email: "analyst@example.com",
            role: "analyst",
            mustChangePassword: true
        });
        expect(response.body).not.toHaveProperty("temporaryPassword");
        expect(sendTemporaryPasswordEmail).toHaveBeenCalledWith(expect.objectContaining({
            user: { email: "analyst@example.com", name: "analyst" }
        }));
        expect(auth.api.createUser.mock.calls[0][0].body.data.mustChangePassword).toBe(true);
        expect(auth.api.createUser.mock.calls[0][0].body.role).toBeUndefined();
        expect(JSON.stringify(auditEvents)).not.toContain(sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword);
    });

    it("returns an explicit delivery error when email fails without exposing the credential", async () => {
        const { app, sendTemporaryPasswordEmail } = createApp({
            session: { user: { id: "admin-1" }, session: {} },
            currentUser: { role: "admin", mustChangePassword: false }
        });
        sendTemporaryPasswordEmail.mockRejectedValue(new Error("SMTP unavailable"));

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "http://localhost:5173")
            .send({ email: "analyst@example.com", role: "analyst" });

        expect(response.status).toBe(502);
        expect(response.body).toMatchObject({
            code: "TEMPORARY_CREDENTIAL_DELIVERY_FAILED"
        });
        expect(response.body).not.toHaveProperty("temporaryPassword");
    });

    it("does not allow a regular administrator to create an admin account", async () => {
        const { app, auth } = createApp({
            session: { user: { id: "admin-1" }, session: {} },
            currentUser: { role: "admin", mustChangePassword: false }
        });

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "http://localhost:5173")
            .send({ email: "admin2@example.com", role: "admin" });

        expect(response.status).toBe(403);
        expect(response.body.code).toBe("ROLE_NOT_ALLOWED");
        expect(auth.api.createUser).not.toHaveBeenCalled();
    });

    it("rejects account mutations from untrusted browser origins", async () => {
        const { app, auth } = createApp({
            session: { user: { id: "admin-1" }, session: {} },
            currentUser: { role: "admin", mustChangePassword: false }
        });

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "https://untrusted.example")
            .send({ email: "analyst@example.com", role: "analyst" });

        expect(response.status).toBe(403);
        expect(response.body.code).toBe("UNTRUSTED_ORIGIN");
        expect(auth.api.createUser).not.toHaveBeenCalled();
    });

    it("allows a configured Super Admin to provision an admin account", async () => {
        const { app, auth } = createApp({
            session: { user: { id: "superadmin-1" }, session: {} },
            currentUser: { role: "admin", mustChangePassword: false },
            superAdminIds: ["superadmin-1"]
        });

        const response = await request(app)
            .post("/api/admin/users")
            .set("Origin", "http://localhost:5173")
            .send({ email: "admin2@example.com", role: "admin" });

        expect(response.status).toBe(201);
        expect(auth.api.createUser.mock.calls[0][0].body.role).toBe("admin");
    });
});
