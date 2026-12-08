const {
    buildSearchQuery,
    buildTextQuery,
    parsePage,
    buildSort,
    searchLogs,
    logsToCsv
} = require("../services/logSearch");
const elasticClient = require("../config/elasticsearch");

describe("log search", () => {
    it("combines text, level, service and date filters", () => {
        const query = buildSearchQuery({
            text: "payment",
            level: " error ",
            service: "orders",
            from: "2026-11-20T10:00:00Z",
            to: "2026-11-20T11:00:00Z"
        });

        expect(query.bool.filter).toContainEqual({
            bool: {
                should: [
                    { term: { level: { value: "ERROR", case_insensitive: true } } },
                    { term: { level: { value: "ERR", case_insensitive: true } } }
                ],
                minimum_should_match: 1
            }
        });
        expect(query.bool.filter).toContainEqual({
            term: { service: "orders" }
        });
        expect(query.bool.filter).toContainEqual({
            range: {
                "@timestamp": {
                    gte: "2026-11-20T10:00:00Z",
                    lte: "2026-11-20T11:00:00Z"
                }
            }
        });
        expect(query.bool.must[0].multi_match.query).toBe("payment");
    });

    it("supports phrases, boolean operators and field-value query syntax", () => {
        const query = buildTextQuery('"gateway timeout" OR status_code:504');

        expect(query.simple_query_string.query).toBe('"gateway timeout" OR status_code:504');
        expect(query.simple_query_string.fields).toContain("status_code");
        expect(query.simple_query_string.flags).toContain("OR");
    });

    it("uses fuzzy matching and relevance sorting for plain text searches", async () => {
        const originalSearch = elasticClient.search;
        let request;
        elasticClient.search = async params => {
            request = params;
            return {
                hits: { hits: [], total: { value: 0 } },
                aggregations: { services: { buckets: [] } }
            };
        };

        try {
            await searchLogs({ text: "dqtabase" });

            expect(request.query.bool.must[0].multi_match.fuzziness).toBe("AUTO");
            expect(request.sort).toEqual([
                { _score: { order: "desc" } },
                { "@timestamp": "desc" }
            ]);
        } finally {
            elasticClient.search = originalSearch;
        }
    });

    it("returns available service names with search results", async () => {
        const originalSearch = elasticClient.search;
        elasticClient.search = async params => {
            expect(params.aggs.services.terms.field).toBe("service");
            return {
                hits: { hits: [], total: { value: 0 } },
                aggregations: {
                    services: { buckets: [{ key: "orders" }, { key: "payments" }] }
                }
            };
        };

        try {
            await expect(searchLogs()).resolves.toMatchObject({
                services: ["orders", "payments"],
                results: [],
                total: 0
            });
        } finally {
            elasticClient.search = originalSearch;
        }
    });

    it("normalizes warning aliases in level filters and exported logs", () => {
        expect(buildSearchQuery({ level: "warn" }).bool.filter)
            .toContainEqual({
                bool: {
                    should: [
                        { term: { level: { value: "WARNING", case_insensitive: true } } },
                        { term: { level: { value: "WARN", case_insensitive: true } } }
                    ],
                    minimum_should_match: 1
                }
            });

        const csv = logsToCsv([{ level: "fatal", message: "Stopped" }]);
        expect(csv).toContain('"CRITICAL"');
        expect(csv).not.toContain('"fatal"');
    });

    it("uses 20 logs per page and defaults to page 1", () => {
        expect(parsePage({ page: "3" })).toEqual({ page: 3, size: 20 });
        expect(parsePage({ page: "invalid" })).toEqual({ page: 1, size: 20 });
    });

    it("sorts newest logs by default", () => {
        expect(buildSort()).toEqual([{ "@timestamp": "desc" }]);
        expect(buildSort("asc")).toEqual([{ "@timestamp": "asc" }]);
    });

    it("sorts text matches by relevance before the timestamp tie-breaker", () => {
        expect(buildSort("desc", true)).toEqual([
            { _score: { order: "desc" } },
            { "@timestamp": "desc" }
        ]);
        expect(buildSort("asc", true)).toEqual([
            { _score: { order: "desc" } },
            { "@timestamp": "asc" }
        ]);
    });

    it("exports flattened log fields to CSV", () => {
        const csv = logsToCsv([
            { level: "ERROR", message: 'Payment "failed"' },
            { level: "INFO", service: "orders" }
        ]);

        expect(csv).toContain('"level","message","service"');
        expect(csv).toContain('"Payment ""failed"""');
    });
});
