const { Notification } = require("../Models/Notification");
const { NotificationSettings } = require("../Models/NotificationSettings");
const { emitToUser } = require("../sockets/notificationSocket");

const notificationSettingByType = {
    CRITICAL_LOG: "criticalServiceAlerts",
    SYSTEM_DOWN: "criticalServiceAlerts",
    SYSTEM_RECOVERED: "criticalServiceAlerts",
    WEEKLY_ACTIVITY_DIGEST: "weeklyActivityDigest",
    PASSWORD_CHANGED: "securityActivity",
    TWO_FACTOR_ENABLED: "securityActivity",
    TWO_FACTOR_DISABLED: "securityActivity",
    SECURITY_ALERT: "securityActivity"
};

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

    const settingName = notificationSettingByType[notification.type];
    if (settingName) {
        const settings = await NotificationSettings.findOne({
            userId: notification.userId
        }).lean();
        if (settings?.[settingName] === false) {
            return publicNotification;
        }
    }

    emitToUser(notification.userId, "notification:new", publicNotification);
    return publicNotification;
}

async function getNotificationSettings(userId) {
    const settings = await NotificationSettings.findOneAndUpdate(
        { userId },
        { $setOnInsert: { userId } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();

    return {
        criticalServiceAlerts: settings.criticalServiceAlerts,
        weeklyActivityDigest: settings.weeklyActivityDigest,
        securityActivity: settings.securityActivity
    };
}

async function updateNotificationSettings(userId, updates) {
    const settings = await NotificationSettings.findOneAndUpdate(
        { userId },
        {
            $set: updates,
            $setOnInsert: { userId }
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();

    return {
        criticalServiceAlerts: settings.criticalServiceAlerts,
        weeklyActivityDigest: settings.weeklyActivityDigest,
        securityActivity: settings.securityActivity
    };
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
    getNotificationSettings,
    updateNotificationSettings,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification
};