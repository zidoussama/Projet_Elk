const { guardBetterAuthRoute } = require("../middleware/AuthMiddleware");
const express = require("express");
const request = require("supertest");

function createRequest(path, method, currentUser) {
    return {
        path,
        method,
        headers: {},
        app: {
            locals: {
                auth: {
                    api: {
                        getSession: vi.fn().mockResolvedValue({
                            user: { id: "user-1" }
                        })
                    }
                },
                fromNodeHeaders: vi.fn(headers => headers),
                mongoDatabase: {
                    collection: vi.fn().mockReturnValue({
                        findOne: vi.fn().mockResolvedValue(currentUser)
                    })
                }
            }
        }
    };
}

function createResponse() {
    const response = { status: vi.fn(), json: vi.fn() };
    response.status.mockReturnValue(response);
    return response;
}

describe("Better Auth route guard", () => {
    it("allows sign-in through Express when a stale forced-change session is present", async () => {
        const app = express();
        app.locals.auth = {
            api: {
                getSession: vi.fn().mockResolvedValue({ user: { id: "temporary-user" } })
            }
        };
        app.locals.fromNodeHeaders = headers => headers;
        app.locals.mongoDatabase = {
            collection: vi.fn().mockReturnValue({
                findOne: vi.fn().mockResolvedValue({
                    mustChangePassword: true,
                    temporaryPasswordExpiresAt: new Date(Date.now() + 60_000)
                })
            })
        };
        app.all("/api/auth/*splat", guardBetterAuthRoute, (_req, res) => res.sendStatus(204));

        const response = await request(app)
            .post("/api/auth/sign-in/email")
            .send({ email: "analyst@example.com", password: "synthetic" });

        expect(response.status).toBe(204);
    });

    it.each([
        ["GET", "/api/auth/get-session"],
        ["POST", "/api/auth/sign-in/email"],
        ["POST", "/api/auth/change-password"],
        ["POST", "/api/auth/sign-out"]
    ])("allows the required %s %s route for a forced-change account", async (method, path) => {
        const req = createRequest(path, method, {
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date(Date.now() + 60_000)
        });
        const res = createResponse();
        const next = vi.fn();

        await guardBetterAuthRoute(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("blocks profile updates for a forced-change account", async () => {
        const req = createRequest("/api/auth/update-user", "POST", {
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date(Date.now() + 60_000)
        });
        const res = createResponse();

        await guardBetterAuthRoute(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            code: "PASSWORD_CHANGE_REQUIRED"
        }));
    });

    it("does not allow expired temporary credentials to use the password-change endpoint", async () => {
        const req = createRequest("/api/auth/change-password", "POST", {
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date("2020-01-01T00:00:00.000Z")
        });
        const res = createResponse();

        await guardBetterAuthRoute(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            code: "TEMPORARY_PASSWORD_EXPIRED"
        }));
    });

    it("allows an expired user to complete the secure password-reset flow", async () => {
        const req = createRequest("/api/auth/reset-password", "POST", {
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date("2020-01-01T00:00:00.000Z")
        });
        const res = createResponse();
        const next = vi.fn();

        await guardBetterAuthRoute(req, res, next);

        expect(next).toHaveBeenCalledOnce();
    });

    it.each([
        ["GET", "/api/auth/reset-password/reset-token"],
        ["POST", "/api/auth/request-password-reset"],
        ["POST", "/api/auth/reset-password"]
    ])("lets %s %s reach Better Auth with a stale session", async (method, path) => {
        const req = createRequest(path, method, null);
        const res = createResponse();
        const next = vi.fn();

        await guardBetterAuthRoute(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(req.app.locals.auth.api.getSession).not.toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("blocks direct Better Auth account creation endpoints", async () => {
        const req = createRequest("/api/auth/admin/create-user", "POST", null);
        const res = createResponse();

        await guardBetterAuthRoute(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            code: "ACCOUNT_MANAGEMENT_API_REQUIRED"
        }));
    });

    it("blocks direct Better Auth role assignment so admins cannot bypass account-role policy", async () => {
        const req = createRequest("/api/auth/admin/set-role", "POST", null);
        const res = createResponse();

        await guardBetterAuthRoute(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            code: "ACCOUNT_MANAGEMENT_API_REQUIRED"
        }));
    });

    it("blocks the Better Auth admin profile endpoint from writing protected user fields", async () => {
        const req = createRequest("/api/auth/admin/update-user", "POST", null);
        const res = createResponse();

        await guardBetterAuthRoute(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            code: "ACCOUNT_MANAGEMENT_API_REQUIRED"
        }));
    });
});
