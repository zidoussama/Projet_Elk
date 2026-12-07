const elasticClient = require("../config/elasticsearch");
const {
    getLogLevelVariants,
    normalizeLogRecord
} = require("../utils/logLevel");

const PAGE_SIZE = 20;
const INDEX_PATTERN = "logs-ecom-*";
const SEARCH_FIELDS = [
    "message",
    "event_type",
    "service",
    "level",
    "event_id",
    "environment",
    "status",
    "status_code",
    "order_id",
    "user_id"
];

function buildTextQuery(text) {
    const usesQuerySyntax = /["()]|\b(?:AND|OR|NOT)\b|\b[\w.]+:/.test(text);
    if (!usesQuerySyntax) {
        return {
            multi_match: {
                query: text,
                fields: SEARCH_FIELDS,
                fuzziness: "AUTO"
            }
        };
    }

    return {
        simple_query_string: {
            query: text,
            fields: SEARCH_FIELDS,
            default_operator: "and",
            flags: "AND|OR|NOT|PHRASE|PRECEDENCE|ESCAPE"
        }
    };
}

function buildSearchQuery(params = {}) {
    const filters = [];
    const text = String(params.text || params.q || "").trim();
    const level = String(params.level || "").trim();
    const service = String(params.service || "").trim();
    const from = String(params.from || params.start || "").trim();
    const to = String(params.to || params.end || "").trim();

    if (level) {
        filters.push({
            bool: {
                should: getLogLevelVariants(level).map(variant => ({
                    term: { level: { value: variant, case_insensitive: true } }
                })),
                minimum_should_match: 1
            }
        });
    }
    if (service) {
        filters.push({ term: { service } });
    }
    if (from || to) {
        const range = {};
        if (from) range.gte = from;
        if (to) range.lte = to;
        filters.push({ range: { "@timestamp": range } });
    }

    const query = { bool: { filter: filters } };
    if (text) {
        query.bool.must = [buildTextQuery(text)];
    }

    return query;
}

function parsePage(params = {}) {
    const page = Number.parseInt(params.page, 10);
    return {
        page: Number.isInteger(page) && page > 0 ? page : 1,
        size: PAGE_SIZE
    };
}

function buildSort(sort, prioritizeRelevance = false) {
    const normalized = String(sort || "desc").toLowerCase();
    const timestampSort = { "@timestamp": normalized === "asc" ? "asc" : "desc" };
    return prioritizeRelevance
        ? [{ _score: { order: "desc" } }, timestampSort]
        : [timestampSort];
}

async function searchLogs(params = {}) {
    const { page, size } = parsePage(params);
    const text = String(params.text || params.q || "").trim();
    const response = await elasticClient.search({
        index: INDEX_PATTERN,
        from: (page - 1) * size,
        size,
        query: buildSearchQuery(params),
        sort: buildSort(params.sort, Boolean(text)),
        aggs: {
            services: {
                terms: { field: "service", size: 100 }
            }
        }
    });

    const hits = response.hits?.hits || [];
    const totalValue = typeof response.hits?.total === "object"
        ? response.hits.total.value
        : (response.hits?.total || 0);

    return {
        page,
        size,
        total: totalValue,
        services: response.aggregations?.services?.buckets?.map(bucket => String(bucket.key)) || [],
        results: hits.map(hit => ({
            id: hit._id,
            index: hit._index,
            score: hit._score,
            ...normalizeLogRecord(hit._source || {})
        }))
    };
}

async function getAllCsvLogs(params = {}) {
    const response = await elasticClient.search({
        index: INDEX_PATTERN,
        size: 10000,
        query: buildSearchQuery(params),
        sort: buildSort(params.sort)
    });

    return (response.hits?.hits || []).map(hit =>
        normalizeLogRecord(hit._source || {})
    );
}

function escapeCsvValue(value) {
    if (value === null || value === undefined) return "";
    const stringValue = typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
    return `"${stringValue.replace(/"/g, '""')}"`;
}

function logsToCsv(logs) {
    if (!Array.isArray(logs) || logs.length === 0) return "";

    const normalizedLogs = logs.map(log => normalizeLogRecord(log));
    const columns = [...new Set(normalizedLogs.flatMap(log => Object.keys(log)))];
    const header = columns.map(escapeCsvValue).join(",");
    const rows = normalizedLogs.map(log =>
        columns.map(column => escapeCsvValue(log[column])).join(",")
    );
    return [header, ...rows].join("\n");
}

module.exports = {
    PAGE_SIZE,
    buildSearchQuery,
    buildTextQuery,
    parsePage,
    buildSort,
    searchLogs,
    getAllCsvLogs,
    logsToCsv
};
