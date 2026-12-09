const {
    initializeNotificationSocket,
    emitToUser
} = require("../sockets/notificationSocket");

describe("notification socket", () => {
    it("authenticates with Better Auth and joins only the user's private room", async () => {
        let connectionMiddleware;
        const connectionHandler = vi.fn();
        const emit = vi.fn();
        const socketServer = {
            use: vi.fn(handler => {
                connectionMiddleware = handler;
            }),
            on: vi.fn((event, handler) => {
                if (event === "connection") connectionHandler.mockImplementation(handler);
            }),
            to: vi.fn(() => ({ emit }))
        };
        const session = { user: { id: "better-auth-user-123" } };
        const auth = {
            api: { getSession: vi.fn().mockResolvedValue(session) }
        };
        const fromNodeHeaders = vi.fn(headers => headers);
        initializeNotificationSocket(socketServer, { auth, fromNodeHeaders });

        const socket = {
            handshake: { headers: { cookie: "session-cookie" } },
            data: {},
            join: vi.fn()
        };
        const next = vi.fn();
        await connectionMiddleware(socket, next);
        connectionHandler(socket);
        emitToUser("better-auth-user-123", "notification:new", { title: "Alert" });

        expect(auth.api.getSession).toHaveBeenCalledWith({
            headers: socket.handshake.headers
        });
        expect(next).toHaveBeenCalledWith();
        expect(socket.join).toHaveBeenCalledWith("user:better-auth-user-123");
        expect(socketServer.to).toHaveBeenCalledWith("user:better-auth-user-123");
        expect(emit).toHaveBeenCalledWith("notification:new", { title: "Alert" });
    });

    it("rejects sockets without an authenticated LogSight user", async () => {
        let connectionMiddleware;
        const socketServer = {
            use: vi.fn(handler => {
                connectionMiddleware = handler;
            }),
            on: vi.fn()
        };
        initializeNotificationSocket(socketServer, {
            auth: { api: { getSession: vi.fn().mockResolvedValue(null) } },
            fromNodeHeaders: headers => headers
        });
        const next = vi.fn();

        await connectionMiddleware({
            handshake: { headers: {} },
            data: {}
        }, next);

        expect(next).toHaveBeenCalledWith(expect.objectContaining({
            message: "Authentication required"
        }));
    });
});
