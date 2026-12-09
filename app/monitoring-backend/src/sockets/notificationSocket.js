let io;

function userRoom(userId) {
    return `user:${userId}`;
}

function initializeNotificationSocket(socketServer, { auth, fromNodeHeaders }) {
    if (!auth?.api?.getSession || typeof fromNodeHeaders !== "function") {
        throw new Error("Notification socket requires initialized authentication services");
    }

    io = socketServer;
    socketServer.use(async (socket, next) => {
        try {
            const session = await auth.api.getSession({
                headers: fromNodeHeaders(socket.handshake.headers)
            });
            const userId = session?.user?.id;
            if (typeof userId !== "string" || !userId) {
                return next(new Error("Authentication required"));
            }

            socket.data.userId = userId;
            return next();
        } catch (error) {
            console.error("Error authenticating notification socket:", error.message);
            return next(new Error("Authentication failed"));
        }
    });

    socketServer.on("connection", (socket) => {
        socket.join(userRoom(socket.data.userId));
    });
}

function emitToUser(userId, event, payload) {
    if (!io || typeof userId !== "string" || !userId) {
        return false;
    }

    io.to(userRoom(userId)).emit(event, payload);
    return true;
}

module.exports = {
    initializeNotificationSocket,
    emitToUser
};