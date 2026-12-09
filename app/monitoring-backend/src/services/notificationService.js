const { Notification } = require("../Models/Notification");
const { emitToUser } = require("../sockets/notificationSocket");

function toPublicNotification(notification) {
    if (!notification) return notification;

    const data = typeof notification.toObject === "function"
        ? notification.toObject()
        : notification;
    const publicNotification = { ...data };
    delete publicNotification.userId;
    delete publicNotification.__v;
    return publicNotification;
}

async function listNotifications(userId, { page, limit }) {
    const filter = { userId };
    const [total, notifications] = await Promise.all([
        Notification.countDocuments(filter),
        Notification.find(filter)
            .select("-userId -__v")
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean()
    ]);

    return {
        items: notifications,
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
    };
}

async function getUnreadCount(userId) {
    return Notification.countDocuments({ userId, isRead: false });
}

async function createNotification(notificationData) {
    const notification = await Notification.create(notificationData);
    const publicNotification = toPublicNotification(notification);
    emitToUser(notification.userId, "notification:new", publicNotification);
    return publicNotification;
}

async function markNotificationRead(userId, notificationId) {
    const notification = await Notification.findOneAndUpdate(
        { _id: notificationId, userId },
        { $set: { isRead: true } },
        { new: true, runValidators: true }
    )
        .select("-userId -__v")
        .lean();

    if (notification) {
        emitToUser(userId, "notification:updated", notification);
    }
    return notification;
}

async function markAllNotificationsRead(userId) {
    const result = await Notification.updateMany(
        { userId, isRead: false },
        { $set: { isRead: true } }
    );

    if (result.modifiedCount > 0) {
        emitToUser(userId, "notifications:read-all", {
            modifiedCount: result.modifiedCount
        });
    }
    return result.modifiedCount;
}

async function deleteNotification(userId, notificationId) {
    const notification = await Notification.findOneAndDelete({
        _id: notificationId,
        userId
    }).lean();

    if (notification) {
        emitToUser(userId, "notification:deleted", {
            id: notificationId
        });
    }
    return notification;
}

module.exports = {
    listNotifications,
    getUnreadCount,
    createNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification
};