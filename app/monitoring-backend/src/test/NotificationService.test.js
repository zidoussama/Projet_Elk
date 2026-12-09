const { Notification } = require("../Models/Notification");
const notificationSocket = require("../sockets/notificationSocket");
const emitToUserMock = vi.spyOn(notificationSocket, "emitToUser");
const notificationService = require("../services/notificationService");

const countDocumentsMock = vi.spyOn(Notification, "countDocuments");
const findMock = vi.spyOn(Notification, "find");
const createMock = vi.spyOn(Notification, "create");
const findOneAndUpdateMock = vi.spyOn(Notification, "findOneAndUpdate");
const updateManyMock = vi.spyOn(Notification, "updateMany");
const findOneAndDeleteMock = vi.spyOn(Notification, "findOneAndDelete");

describe("notification service", () => {
    beforeEach(() => {
        emitToUserMock.mockReset();
        countDocumentsMock.mockReset();
        findMock.mockReset();
        createMock.mockReset();
        findOneAndUpdateMock.mockReset();
        updateManyMock.mockReset();
        findOneAndDeleteMock.mockReset();
    });

    it("lists recent notifications using the authenticated user's ownership filter", async () => {
        const items = [{ _id: "notification-1" }];
        const query = {
            select: vi.fn().mockReturnThis(),
            sort: vi.fn().mockReturnThis(),
            skip: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue(items)
        };
        countDocumentsMock.mockResolvedValue(1);
        findMock.mockReturnValue(query);

        const result = await notificationService.listNotifications(
            "better-auth-user-123",
            { page: 2, limit: 10 }
        );

        expect(countDocumentsMock).toHaveBeenCalledWith({
            userId: "better-auth-user-123"
        });
        expect(findMock).toHaveBeenCalledWith({ userId: "better-auth-user-123" });
        expect(query.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
        expect(query.skip).toHaveBeenCalledWith(10);
        expect(query.limit).toHaveBeenCalledWith(10);
        expect(result).toEqual({
            items,
            page: 2,
            limit: 10,
            total: 1,
            totalPages: 1
        });
    });

    it("creates and emits a notification without exposing its user id", async () => {
        createMock.mockResolvedValue({
            userId: "better-auth-user-123",
            toObject: () => ({
                _id: "notification-1",
                userId: "better-auth-user-123",
                title: "Critical log detected",
                __v: 0
            })
        });

        const result = await notificationService.createNotification({
            userId: "better-auth-user-123",
            title: "Critical log detected"
        });

        expect(result).toEqual({
            _id: "notification-1",
            title: "Critical log detected"
        });
        expect(emitToUserMock).toHaveBeenCalledWith(
            "better-auth-user-123",
            "notification:new",
            result
        );
    });

    it("scopes read, read-all, and delete operations to the recipient", async () => {
        const id = "64f000000000000000000001";
        const readQuery = {
            select: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue({ _id: id, isRead: true })
        };
        const deleteQuery = {
            lean: vi.fn().mockResolvedValue({ _id: id })
        };
        findOneAndUpdateMock.mockReturnValue(readQuery);
        updateManyMock.mockResolvedValue({ modifiedCount: 2 });
        findOneAndDeleteMock.mockReturnValue(deleteQuery);

        await notificationService.markNotificationRead("user-1", id);
        const modifiedCount = await notificationService.markAllNotificationsRead("user-1");
        await notificationService.deleteNotification("user-1", id);

        expect(findOneAndUpdateMock).toHaveBeenCalledWith(
            { _id: id, userId: "user-1" },
            { $set: { isRead: true } },
            { new: true, runValidators: true }
        );
        expect(updateManyMock).toHaveBeenCalledWith(
            { userId: "user-1", isRead: false },
            { $set: { isRead: true } }
        );
        expect(findOneAndDeleteMock).toHaveBeenCalledWith({
            _id: id,
            userId: "user-1"
        });
        expect(modifiedCount).toBe(2);
        expect(emitToUserMock).toHaveBeenCalledWith(
            "user-1",
            "notifications:read-all",
            { modifiedCount: 2 }
        );
        expect(emitToUserMock).toHaveBeenCalledWith(
            "user-1",
            "notification:deleted",
            { id }
        );
    });
});
