const express = require("express");
const {
    getNotifications,
    getUnreadCount,
    getNotificationSettings,
    updateNotificationSettings,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification
} = require("../controllers/notificationController");
const authenticate = require("../middleware/AuthMiddleware");

const router = express.Router();

router.get("/", authenticate, getNotifications);
router.get("/unread-count", authenticate, getUnreadCount);
router.get("/settings", authenticate, getNotificationSettings);
router.patch("/settings", authenticate, updateNotificationSettings);
router.patch("/read-all", authenticate, markAllNotificationsRead);
router.patch("/:id/read", authenticate, markNotificationRead);
router.delete("/:id", authenticate, deleteNotification);

module.exports = router;