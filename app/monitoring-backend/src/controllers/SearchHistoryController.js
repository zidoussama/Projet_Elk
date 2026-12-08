const crypto = require("node:crypto");
const SearchHistory = require("../Models/SearchHistory");
const { searchLogs } = require("../services/logSearch");

const SEARCH_HISTORY_PAGE_SIZE = 5;

function badRequest(message) {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
}

function parseSearchDate(value, field) {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }
    if (typeof value !== "string" && !(value instanceof Date)) {
        throw badRequest(`${field} must be a valid date`);
    }

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw badRequest(`${field} must be a valid date`);
    }
    return date;
}

function normalizeSearchCriteria(query = {}) {
    if (!query || typeof query !== "object" || Array.isArray(query)) {
        throw badRequest("query must be an object");
    }

    const text = query.text ?? query.q ?? "";
    const level = query.level ?? "";
    const service = query.service ?? "";
    if (typeof text !== "string" || text.length > 500) {
        throw badRequest("query.text must be a string of 500 characters or fewer");
    }
    if (typeof level !== "string" || typeof service !== "string") {
        throw badRequest("query.level and query.service must be strings");
    }

    const normalizedLevel = level.trim();
    const normalizedService = service.trim();
    const criteria = {
        text: text.trim(),
        level: normalizedLevel && normalizedLevel.toLowerCase() !== "all"
            ? normalizedLevel.toUpperCase()
            : "all",
        service: normalizedService && normalizedService.toLowerCase() !== "all"
            ? normalizedService
            : "all"
    };
    const from = parseSearchDate(query.from ?? query.start, "query.from");
    const to = parseSearchDate(query.to ?? query.end, "query.to");

    if (from) criteria.from = from;
    if (to) criteria.to = to;
    if (from && to && from > to) {
        throw badRequest("query.from must be before or equal to query.to");
    }

    return criteria;
}

function getQueryKey(query) {
    const normalized = {
        text: query.text,
        level: query.level,
        service: query.service,
        from: query.from?.toISOString() ?? null,
        to: query.to?.toISOString() ?? null
    };
    return crypto.createHash("sha256")
        .update(JSON.stringify(normalized))
        .digest("hex");
}

function toSearchParams(query) {
    return {
        text: query.text || undefined,
        level: query.level === "all" ? undefined : query.level,
        service: query.service === "all" ? undefined : query.service,
        from: query.from?.toISOString(),
        to: query.to?.toISOString(),
        page: 1,
        sort: "desc"
    };
}

async function saveSearchHistory(userId, query, totalResults) {
    const queryKey = getQueryKey(query);
    return SearchHistory.findOneAndUpdate(
        { userId, queryKey },
        {
            $set: {
                query,
                totalResults,
                lastSearchedAt: new Date()
            },
            $setOnInsert: { userId, queryKey }
        },
        {
            new: true,
            upsert: true,
            runValidators: true
        }
    );
}

function sendHistoryError(res, error, context, message) {
    if (error.statusCode === 400) {
        return res.status(400).json({ error: error.message });
    }

    console.error(`${context}:`, error.message);
    return res.status(500).json({ error: message });
}

exports.createSearchHistory = async (req, res) => {
    try {
        const body = req.body || {};
        const query = normalizeSearchCriteria(body.query);
        const { totalResults } = body;
        if (!Number.isInteger(totalResults) || totalResults < 0) {
            throw badRequest("totalResults must be a non-negative integer");
        }

        const item = await saveSearchHistory(req.user.id, query, totalResults);
        return res.status(200).json({ item });
    } catch (error) {
        return sendHistoryError(
            res,
            error,
            "Error saving search history",
            "Internal server error while saving search history"
        );
    }
};

exports.getSearchHistory = async (req, res) => {
    const requestedPage = req.query.page === undefined ? 1 : Number(req.query.page);
    if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
        return res.status(400).json({ error: "page must be a positive integer" });
    }

    try {
        const filter = { userId: req.user.id };
        const total = await SearchHistory.countDocuments(filter);
        const totalPages = Math.ceil(total / SEARCH_HISTORY_PAGE_SIZE);
        const page = totalPages === 0 ? 1 : Math.min(requestedPage, totalPages);
        const items = await SearchHistory.find(filter)
            .select("-userId -queryKey -__v")
            .sort({ lastSearchedAt: -1, _id: -1 })
            .skip((page - 1) * SEARCH_HISTORY_PAGE_SIZE)
            .limit(SEARCH_HISTORY_PAGE_SIZE)
            .lean();
        return res.status(200).json({
            items,
            page,
            limit: SEARCH_HISTORY_PAGE_SIZE,
            total,
            totalPages
        });
    } catch (error) {
        console.error("Error listing search history:", error.message);
        return res.status(500).json({ error: "Internal server error while listing search history" });
    }
};

exports.clearSearchHistory = async (req, res) => {
    try {
        const result = await SearchHistory.deleteMany({ userId: req.user.id });
        return res.status(200).json({ deletedCount: result.deletedCount });
    } catch (error) {
        console.error("Error clearing search history:", error.message);
        return res.status(500).json({ error: "Internal server error while clearing search history" });
    }
};

exports.rerunSearchHistory = async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
        return res.status(400).json({ error: "Invalid search history id" });
    }

    try {
        const history = await SearchHistory.findOne({
            _id: req.params.id,
            userId: req.user.id
        }).lean();
        if (!history) {
            return res.status(404).json({ error: "Search history entry not found" });
        }

        const query = normalizeSearchCriteria(history.query);
        const result = await searchLogs(toSearchParams(query));
        await saveSearchHistory(req.user.id, query, result.total);
        return res.status(200).json(result);
    } catch (error) {
        return sendHistoryError(
            res,
            error,
            "Error rerunning saved search",
            "Internal server error while rerunning saved search"
        );
    }
};
