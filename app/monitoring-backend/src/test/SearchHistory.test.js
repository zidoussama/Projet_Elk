const SearchHistory = require("../Models/SearchHistory");

describe("search history model", () => {
    it("accepts Better Auth string user ids and typed search criteria", async () => {
        const history = new SearchHistory({
            userId: "better-auth-user-123",
            queryKey: "query-hash",
            query: {
                text: "gateway timeout",
                level: "ERROR",
                service: "payments",
                from: "2026-12-01T00:00:00.000Z",
                to: "2026-12-02T00:00:00.000Z"
            },
            totalResults: 12
        });

        await expect(history.validate()).resolves.toBeUndefined();
        expect(history.query.from).toBeInstanceOf(Date);
        expect(history.lastSearchedAt).toBeInstanceOf(Date);
        expect(SearchHistory.schema.options.timestamps).toBe(true);
    });

    it("requires the owner and query key and enforces a unique per-user query index", async () => {
        const history = new SearchHistory({
            query: {}
        });
        const error = await history.validate().catch((validationError) => validationError);

        expect(error.errors.userId).toBeDefined();
        expect(error.errors.queryKey).toBeDefined();
        expect(SearchHistory.schema.indexes()).toContainEqual([
            { userId: 1, queryKey: 1 },
            { unique: true }
        ]);
    });
});
