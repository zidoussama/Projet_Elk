const notificationService = require("../services/notificationService");

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MONGO_ID_PATTERN = /^[a-f\d]{24}$/i;
const NOTIFICATION_SETTING_KEYS = new Set([
    "criticalServiceAlerts",
    "weeklyActivityDigest",
    "securityActivity"
]);

function parsePageOptions(query = {}) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? DEFAULT_PAGE_SIZE : Number(query.limit);

    if (!Number.isSafeInteger(page) || page < 1) {
        return { error: "page must be a positive integer" };
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
        return { error: `limit must be an integer between 1 and ${MAX_PAGE_SIZE}` };
    }

    return { page, limit };
}

function sendServerError(res, error, context, message) {
    console.error(`${context}:`, error.message);
    return res.status(500).json({ error: message });
}

exports.getNotifications = async (req, res) => {
    const options = parsePageOptions(req.query);
    if (options.error) {
        return res.status(400).json({ error: options.error });
    }

    try {
        const result = await notificationService.listNotifications(req.user.id, options);
        return res.status(200).json(result);
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error listing notifications",
            "Internal server error while listing notifications"
        );
    }
};

exports.getUnreadCount = async (req, res) => {
    try {
        const unreadCount = await notificationService.getUnreadCount(req.user.id);
        return res.status(200).json({ unreadCount });
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error counting unread notifications",
            "Internal server error while counting unread notifications"
        );
    }
};

exports.getNotificationSettings = async (req, res) => {
    try {
        const settings = await notificationService.getNotificationSettings(req.user.id);
        return res.status(200).json({ settings });
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error loading notification settings",
            "Internal server error while loading notification settings"
        );
    }
};

exports.updateNotificationSettings = async (req, res) => {
    const updates = req.body;
    if (
        !updates ||
        typeof updates !== "object" ||
        Array.isArray(updates) ||
        Object.keys(updates).length === 0 ||
        Object.entries(updates).some(([key, value]) =>
            !NOTIFICATION_SETTING_KEYS.has(key) || typeof value !== "boolean"
        )
    ) {
        return res.status(400).json({
            error: "Provide at least one valid notification setting as a boolean"
        });
    }

    try {
        const settings = await notificationService.updateNotificationSettings(
            req.user.id,
            updates
        );
        return res.status(200).json({ settings });
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error updating notification settings",
            "Internal server error while updating notification settings"
        );
    }
};

exports.markNotificationRead = async (req, res) => {
    if (!MONGO_ID_PATTERN.test(req.params.id)) {
        return res.status(400).json({ error: "Invalid notification id" });
    }

    try {
        const item = await notificationService.markNotificationRead(
            req.user.id,
            req.params.id
        );
        if (!item) {
            return res.status(404).json({ error: "Notification not found" });
        }
        return res.status(200).json({ item });
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error marking notification as read",
            "Internal server error while updating notification"
        );
    }
};

exports.markAllNotificationsRead = async (req, res) => {
    try {
        const modifiedCount = await notificationService.markAllNotificationsRead(req.user.id);
        return res.status(200).json({ modifiedCount });
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error marking all notifications as read",
            "Internal server error while updating notifications"
        );
    }
};

exports.deleteNotification = async (req, res) => {
    if (!MONGO_ID_PATTERN.test(req.params.id)) {
        return res.status(400).json({ error: "Invalid notification id" });
    }

    try {
        const notification = await notificationService.deleteNotification(
            req.user.id,
            req.params.id
        );
        if (!notification) {
            return res.status(404).json({ error: "Notification not found" });
        }
        return res.status(200).json({ deletedCount: 1 });
    } catch (error) {
        return sendServerError(
            res,
            error,
            "Error deleting notification",
            "Internal server error while deleting notification"
        );
    }
};