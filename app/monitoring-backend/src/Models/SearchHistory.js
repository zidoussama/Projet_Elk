const mongoose = require("mongoose");

const searchCriteriaSchema = new mongoose.Schema({
    text: {
        type: String,
        default: "",
        trim: true,
        maxlength: 500
    },
    level: {
        type: String,
        default: "all",
        trim: true
    },
    service: {
        type: String,
        default: "all",
        trim: true
    },
    from: {
        type: Date
    },
    to: {
        type: Date
    }
}, {
    _id: false
});

const searchHistorySchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true
    },
    queryKey: {
        type: String,
        required: true
    },
    query: {
        type: searchCriteriaSchema,
        required: true
    },
    totalResults: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    },
    lastSearchedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

searchHistorySchema.index(
    { userId: 1, queryKey: 1 },
    { unique: true }
);
searchHistorySchema.index({ userId: 1, lastSearchedAt: -1 });

module.exports = mongoose.model("SearchHistory", searchHistorySchema);
