const notificationService = require("../services/notificationService");
const {
    getNotifications,
    getUnreadCount,
    getNotificationSettings,
    updateNotificationSettings,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification
} = require("../controllers/notificationController");

const listNotificationsMock = vi.spyOn(notificationService, "listNotifications");
const getUnreadCountMock = vi.spyOn(notificationService, "getUnreadCount");
const getNotificationSettingsMock = vi.spyOn(notificationService, "getNotificationSettings");
const updateNotificationSettingsMock = vi.spyOn(notificationService, "updateNotificationSettings");
const markNotificationReadMock = vi.spyOn(notificationService, "markNotificationRead");
const markAllNotificationsReadMock = vi.spyOn(
    notificationService,
    "markAllNotificationsRead"
);
const deleteNotificationMock = vi.spyOn(notificationService, "deleteNotification");

function createResponse() {
    const response = {
        status: vi.fn(),
        json: vi.fn()
    };
    response.status.mockReturnValue(response);
    return response;
}

describe("notification controller", () => {
    beforeEach(() => {
        listNotificationsMock.mockReset();
        getUnreadCountMock.mockReset();
        getNotificationSettingsMock.mockReset();
        updateNotificationSettingsMock.mockReset();
        markNotificationReadMock.mockReset();
        markAllNotificationsReadMock.mockReset();
        deleteNotificationMock.mockReset();
    });

    it("lists notifications only for the authenticated LogSight user", async () => {
        const result = {
            items: [],
            page: 2,
            limit: 10,
            total: 0,
            totalPages: 0
        };
        listNotificationsMock.mockResolvedValue(result);
        const res = createResponse();

        await getNotifications({
            user: { id: "better-auth-user-123" },
            query: { page: "2", limit: "10", userId: "untrusted-user" }
        }, res);

        expect(listNotificationsMock).toHaveBeenCalledWith(
            "better-auth-user-123",
            { page: 2, limit: 10 }
        );
        expect(res.json).toHaveBeenCalledWith(result);
    });

    it("rejects invalid pagination and limits page size", async () => {
        const invalidRes = createResponse();
        await getNotifications({
            user: { id: "better-auth-user-123" },
            query: { page: "0" }
        }, invalidRes);

        const excessiveRes = createResponse();
        await getNotifications({
            user: { id: "better-auth-user-123" },
            query: { limit: "101" }
        }, excessiveRes);

        expect(invalidRes.status).toHaveBeenCalledWith(400);
        expect(excessiveRes.status).toHaveBeenCalledWith(400);
        expect(listNotificationsMock).not.toHaveBeenCalled();
    });

    it("returns unread count for the authenticated user", async () => {
        getUnreadCountMock.mockResolvedValue(3);
        const res = createResponse();

        await getUnreadCount({ user: { id: "better-auth-user-123" } }, res);

        expect(getUnreadCountMock).toHaveBeenCalledWith("better-auth-user-123");
        expect(res.json).toHaveBeenCalledWith({ unreadCount: 3 });
    });

    it("gets and updates settings only for the authenticated user", async () => {
        const settings = {
            criticalServiceAlerts: true,
            weeklyActivityDigest: true,
            securityActivity: true
        };
        getNotificationSettingsMock.mockResolvedValue(settings);
        updateNotificationSettingsMock.mockResolvedValue(settings);
        const getRes = createResponse();
        const updateRes = createResponse();

        await getNotificationSettings({
            user: { id: "better-auth-user-123" }
        }, getRes);
        await updateNotificationSettings({
            user: { id: "better-auth-user-123" },
            body: { weeklyActivityDigest: false }
        }, updateRes);

        expect(getNotificationSettingsMock).toHaveBeenCalledWith("better-auth-user-123");
        expect(updateNotificationSettingsMock).toHaveBeenCalledWith(
            "better-auth-user-123",
            { weeklyActivityDigest: false }
        );
        expect(getRes.json).toHaveBeenCalledWith({ settings });
        expect(updateRes.json).toHaveBeenCalledWith({ settings });
    });

    it("rejects empty or invalid notification settings", async () => {
        const emptyRes = createResponse();
        const invalidRes = createResponse();

        await updateNotificationSettings({
            user: { id: "user-1" },
            body: {}
        }, emptyRes);
        await updateNotificationSettings({
            user: { id: "user-1" },
            body: { securityActivity: "false" }
        }, invalidRes);

        expect(emptyRes.status).toHaveBeenCalledWith(400);
        expect(invalidRes.status).toHaveBeenCalledWith(400);
        expect(updateNotificationSettingsMock).not.toHaveBeenCalled();
    });

    it("marks a notification read only for its owner", async () => {
        const item = { _id: "64f000000000000000000001", isRead: true };
        markNotificationReadMock.mockResolvedValue(item);
        const res = createResponse();

        await markNotificationRead({
            user: { id: "better-auth-user-123" },
            params: { id: item._id }
        }, res);

        expect(markNotificationReadMock).toHaveBeenCalledWith(
            "better-auth-user-123",
            item._id
        );
        expect(res.json).toHaveBeenCalledWith({ item });
    });

    it("rejects malformed notification ids without querying the service", async () => {
        const res = createResponse();

        await deleteNotification({
            user: { id: "better-auth-user-123" },
            params: { id: "not-an-object-id" }
        }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(deleteNotificationMock).not.toHaveBeenCalled();
    });

    it("marks all read and reports a delete as not found when it is not owned", async () => {
        markAllNotificationsReadMock.mockResolvedValue(2);
        deleteNotificationMock.mockResolvedValue(null);
        const markAllRes = createResponse();
        const deleteRes = createResponse();
        const id = "64f000000000000000000001";

        await markAllNotificationsRead({ user: { id: "better-auth-user-123" } }, markAllRes);
        await deleteNotification({
            user: { id: "better-auth-user-123" },
            params: { id }
        }, deleteRes);

        expect(markAllRes.json).toHaveBeenCalledWith({ modifiedCount: 2 });
        expect(deleteNotificationMock).toHaveBeenCalledWith(
            "better-auth-user-123",
            id
        );
        expect(deleteRes.status).toHaveBeenCalledWith(404);
    });
});
