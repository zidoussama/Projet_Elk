const mongoose = require("mongoose");

const NotificationSettingsSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true,
            unique: true
        },
        criticalServiceAlerts: {
            type: Boolean,
            default: true
        },
        weeklyActivityDigest: {
            type: Boolean,
            default: true
        },
        securityActivity: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

const NotificationSettings = mongoose.model(
    "NotificationSettings",
    NotificationSettingsSchema
);

module.exports = { NotificationSettings };
