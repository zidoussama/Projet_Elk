
const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150
        },

        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },

        type: {
            type: String,
            required: true,
            enum: [
                "IMPORT_COMPLETED",
                "IMPORT_FAILED",
                "WEEKLY_ACTIVITY_DIGEST",
                "CRITICAL_LOG",
                "SYSTEM_DOWN",
                "SYSTEM_RECOVERED",
                "PASSWORD_CHANGED",
                "TWO_FACTOR_ENABLED",
                "TWO_FACTOR_DISABLED",
                "SECURITY_ALERT",
                "USER_ACTIVITY"
            ]
        },

        severity: {
            type: String,
            required: true,
            enum: ["info", "success", "warning", "error"]
        },

        isRead: {
            type: Boolean,
            default: false
        },

        link: {
            type: String,
            default: null
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    {
        timestamps: true
    }
);

// Optimize notification retrieval
NotificationSchema.index({ userId: 1, createdAt: -1 });

// Support unread feeds sorted by creation time.
NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

const Notification = mongoose.model(
    "Notification",
    NotificationSchema
);

module.exports = { Notification };
