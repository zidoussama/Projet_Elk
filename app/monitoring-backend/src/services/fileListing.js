const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const ALLOWED_STATUSES = new Set([
    "indexed",
    "ingesting",
    "validated",
    "failed"
]);
const SORT_FIELDS = new Set([
    "filename",
    "uploadDate",
    "size",
    "status",
    "logCount"
]);

function parseInteger(value, name, defaultValue, maximum = Number.MAX_SAFE_INTEGER) {
    if (value === undefined) {
        return defaultValue;
    }

    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        throw new Error(`${name} must be a positive integer`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
        throw new Error(`${name} must be between 1 and ${maximum}`);
    }

    return parsed;
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseFileListQuery(query = {}) {
    const page = parseInteger(query.page, "page", DEFAULT_PAGE);
    const limit = parseInteger(query.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);
    if (query.search !== undefined && typeof query.search !== "string") {
        throw new Error("search must be a string");
    }
    const search = query.search === undefined ? "" : query.search.trim();
    const status = query.status === undefined ? "all" : query.status;
    const sortBy = query.sortBy === undefined ? "uploadDate" : query.sortBy;
    const sortOrder = query.sortOrder === undefined ? "desc" : query.sortOrder;
    const from = query.from;
    const to = query.to;

    if (typeof search !== "string" || search.length > MAX_SEARCH_LENGTH) {
        throw new Error(`search must be ${MAX_SEARCH_LENGTH} characters or fewer`);
    }

    if (typeof status !== "string" ||
        (status !== "all" && !ALLOWED_STATUSES.has(status))) {
        throw new Error("status must be one of: all, indexed, ingesting, validated, failed");
    }

    if (typeof sortBy !== "string" || !SORT_FIELDS.has(sortBy)) {
        throw new Error("sortBy must be one of: filename, uploadDate, size, status, logCount");
    }

    if (sortOrder !== "asc" && sortOrder !== "desc") {
        throw new Error("sortOrder must be either asc or desc");
    }

    const dateFilter = {};
    if (from !== undefined) {
        if (typeof from !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(from)) {
            throw new Error("from must be a valid YYYY-MM-DD date");
        }
        const fromDate = new Date(`${from}T00:00:00.000Z`);
        if (Number.isNaN(fromDate.getTime()) || fromDate.toISOString().slice(0, 10) !== from) {
            throw new Error("from must be a valid YYYY-MM-DD date");
        }
        dateFilter.$gte = fromDate;
    }

    if (to !== undefined) {
        if (typeof to !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
            throw new Error("to must be a valid YYYY-MM-DD date");
        }
        const toDate = new Date(`${to}T23:59:59.999Z`);
        if (Number.isNaN(toDate.getTime()) || toDate.toISOString().slice(0, 10) !== to) {
            throw new Error("to must be a valid YYYY-MM-DD date");
        }
        dateFilter.$lte = toDate;
    }

    if (from !== undefined && to !== undefined && from > to) {
        throw new Error("from must be before or equal to to");
    }

    const filter = {};
    if (search) {
        filter.filename = { $regex: escapeRegex(search), $options: "i" };
    }
    if (status !== "all") {
        filter.status = status;
    }
    if (Object.keys(dateFilter).length > 0) {
        filter.uploadDate = dateFilter;
    }

    const direction = sortOrder === "asc" ? 1 : -1;

    return {
        page,
        limit,
        search,
        status,
        from,
        to,
        sortBy,
        sortOrder,
        filter,
        sort: { [sortBy]: direction, _id: direction }
    };
}

module.exports = {
    DEFAULT_LIMIT,
    DEFAULT_PAGE,
    MAX_LIMIT,
    parseFileListQuery
};
