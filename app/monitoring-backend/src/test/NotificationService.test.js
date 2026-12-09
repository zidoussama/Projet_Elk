const { Notification } = require("../Models/Notification");
const { NotificationSettings } = require("../Models/NotificationSettings");
const notificationSocket = require("../sockets/notificationSocket");
const emitToUserMock = vi.spyOn(notificationSocket, "emitToUser");
const notificationService = require("../services/notificationService");

const countDocumentsMock = vi.spyOn(Notification, "countDocuments");
const findMock = vi.spyOn(Notification, "find");
const createMock = vi.spyOn(Notification, "create");
const findOneAndUpdateMock = vi.spyOn(Notification, "findOneAndUpdate");
const updateManyMock = vi.spyOn(Notification, "updateMany");
const findOneAndDeleteMock = vi.spyOn(Notification, "findOneAndDelete");
const findSettingsMock = vi.spyOn(NotificationSettings, "findOne");
const upsertSettingsMock = vi.spyOn(NotificationSettings, "findOneAndUpdate");

describe("notification service", () => {
    beforeEach(() => {
        emitToUserMock.mockReset();
        countDocumentsMock.mockReset();
        findMock.mockReset();
        createMock.mockReset();
        findOneAndUpdateMock.mockReset();
        updateManyMock.mockReset();
        findOneAndDeleteMock.mockReset();
        findSettingsMock.mockReset();
        upsertSettingsMock.mockReset();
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

    it("stores notifications but skips live delivery when the recipient disabled that category", async () => {
        createMock.mockResolvedValue({
            userId: "user-1",
            type: "PASSWORD_CHANGED",
            toObject: () => ({ _id: "notification-2", userId: "user-1", type: "PASSWORD_CHANGED" })
        });
        findSettingsMock.mockReturnValue({
            lean: vi.fn().mockResolvedValue({ securityActivity: false })
        });

        const result = await notificationService.createNotification({
            userId: "user-1",
            type: "PASSWORD_CHANGED",
            title: "Password changed"
        });

        expect(createMock).toHaveBeenCalledWith(expect.objectContaining({
            userId: "user-1",
            type: "PASSWORD_CHANGED"
        }));
        expect(result).toEqual({
            _id: "notification-2",
            type: "PASSWORD_CHANGED"
        });
        expect(emitToUserMock).not.toHaveBeenCalled();
    });

    it("delivers newly created notifications when the recipient enables that category", async () => {
        createMock.mockResolvedValue({
            userId: "user-1",
            type: "PASSWORD_CHANGED",
            toObject: () => ({ _id: "notification-3", userId: "user-1", type: "PASSWORD_CHANGED" })
        });
        findSettingsMock.mockReturnValue({
            lean: vi.fn().mockResolvedValue({ securityActivity: true })
        });

        const result = await notificationService.createNotification({
            userId: "user-1",
            type: "PASSWORD_CHANGED",
            title: "Password changed"
        });

        expect(emitToUserMock).toHaveBeenCalledWith(
            "user-1",
            "notification:new",
            result
        );
    });

    it("suppresses weekly digest delivery when its preference is disabled", async () => {
        createMock.mockResolvedValue({
            userId: "user-1",
            type: "WEEKLY_ACTIVITY_DIGEST",
            toObject: () => ({ _id: "notification-4", userId: "user-1" })
        });
        findSettingsMock.mockReturnValue({
            lean: vi.fn().mockResolvedValue({ weeklyActivityDigest: false })
        });

        await notificationService.createNotification({
            userId: "user-1",
            type: "WEEKLY_ACTIVITY_DIGEST",
            title: "Weekly activity digest"
        });

        expect(createMock).toHaveBeenCalled();
        expect(emitToUserMock).not.toHaveBeenCalled();
    });

    it("creates default settings for the authenticated user and updates only provided fields", async () => {
        const settings = {
            criticalServiceAlerts: true,
            weeklyActivityDigest: true,
            securityActivity: true
        };
        upsertSettingsMock.mockReturnValue({
            lean: vi.fn().mockResolvedValue(settings)
        });

        const result = await notificationService.updateNotificationSettings(
            "user-1",
            { weeklyActivityDigest: false }
        );

        expect(upsertSettingsMock).toHaveBeenCalledWith(
            { userId: "user-1" },
            { $set: { weeklyActivityDigest: false }, $setOnInsert: { userId: "user-1" } },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );
        expect(result).toEqual(settings);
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
