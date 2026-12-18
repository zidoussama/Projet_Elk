const authenticate = require("../middleware/AuthMiddleware");
const { getAuthUserIdFilter } = require("../services/authUserIdentity");

describe("authentication middleware", () => {
    function createRequest(session, currentUser = { role: "analyst", mustChangePassword: false }) {
        return {
            headers: { cookie: "better-auth.session_token=session" },
            app: {
                locals: {
                    mongoDatabase: {
                        collection: vi.fn().mockReturnValue({
                            findOne: vi.fn().mockResolvedValue(currentUser)
                        })
                    },
                    auth: {
                        api: {
                            getSession: vi.fn().mockResolvedValue(session)
                        }
                    },
                    fromNodeHeaders: vi.fn(headers => headers)
                }
            }
        };
    }

    function createResponse() {
        const response = {
            status: vi.fn(),
            json: vi.fn()
        };
        response.status.mockReturnValue(response);
        return response;
    }

    it("attaches the Better Auth user and continues when the session is valid", async () => {
        const session = {
            user: { id: "user-1" },
            session: { token: "session-token" }
        };
        const req = createRequest(session);
        const res = createResponse();
        const next = vi.fn();

        await authenticate(req, res, next);

        expect(req.user).toEqual({
            ...session.user,
            role: "analyst",
            mustChangePassword: false
        });
        expect(req.authSession).toEqual(session.session);
        expect(req.app.locals.auth.api.getSession).toHaveBeenCalledWith({
            headers: req.headers
        });
        expect(req.app.locals.mongoDatabase.collection).toHaveBeenCalledWith("user");
        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("looks up MongoDB accounts by the Better Auth ObjectId string", async () => {
        const userId = "507f1f77bcf86cd799439011";
        const req = createRequest({ user: { id: userId }, session: {} });
        const res = createResponse();

        await authenticate(req, res, vi.fn());

        const userCollection = req.app.locals.mongoDatabase.collection.mock.results[0].value;
        expect(userCollection.findOne).toHaveBeenCalledWith(
            getAuthUserIdFilter(userId),
            { projection: { role: 1, mustChangePassword: 1, temporaryPasswordExpiresAt: 1 } }
        );
        expect(res.status).not.toHaveBeenCalled();
    });

    it("returns 401 when there is no valid Better Auth session", async () => {
        const req = createRequest(null);
        const res = createResponse();

        await authenticate(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({
            code: "AUTHENTICATION_REQUIRED",
            message: "Authentication required"
        });
    });

    it("blocks protected API access until the temporary password is changed", async () => {
        const req = createRequest({
            user: { id: "user-1" },
            session: { token: "session-token" }
        }, { role: "analyst", mustChangePassword: true });
        const res = createResponse();
        const next = vi.fn();

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
            code: "PASSWORD_CHANGE_REQUIRED",
            message: "Change your temporary password before using the application."
        });
        expect(next).not.toHaveBeenCalled();
    });

    it("denies protected API access when the temporary password has expired", async () => {
        const req = createRequest({
            user: { id: "user-1" },
            session: { token: "session-token" }
        }, {
            role: "analyst",
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date("2020-01-01T00:00:00.000Z")
        });
        const res = createResponse();

        await authenticate(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            code: "TEMPORARY_PASSWORD_EXPIRED"
        }));
    });
});
