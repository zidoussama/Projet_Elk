const authenticate = require("../middleware/AuthMiddleware");

describe("authentication middleware", () => {
    function createRequest(session) {
        return {
            headers: { cookie: "better-auth.session_token=session" },
            app: {
                locals: {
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

        expect(req.user).toEqual(session.user);
        expect(req.authSession).toEqual(session.session);
        expect(req.app.locals.auth.api.getSession).toHaveBeenCalledWith({
            headers: req.headers
        });
        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("returns 401 when there is no valid Better Auth session", async () => {
        const req = createRequest(null);
        const res = createResponse();

        await authenticate(req, res, vi.fn());

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({
            message: "Authentication required"
        });
    });
});
