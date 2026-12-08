const SearchHistory = require("../Models/SearchHistory");
const logSearchService = require("../services/logSearch");
const searchLogsMock = vi.spyOn(logSearchService, "searchLogs");
const findOneAndUpdateMock = vi.spyOn(SearchHistory, "findOneAndUpdate");
const findMock = vi.spyOn(SearchHistory, "find");
const findOneMock = vi.spyOn(SearchHistory, "findOne");
const countDocumentsMock = vi.spyOn(SearchHistory, "countDocuments");
const deleteManyMock = vi.spyOn(SearchHistory, "deleteMany");
const {
    createSearchHistory,
    getSearchHistory,
    clearSearchHistory,
    rerunSearchHistory
} = require("../controllers/SearchHistoryController");

const searchResult = {
    page: 1,
    size: 20,
    total: 12,
    services: ["payments"],
    results: []
};

function createResponse() {
    const response = {
        status: vi.fn(),
        json: vi.fn()
    };
    response.status.mockReturnValue(response);
    return response;
}

describe("search history controller", () => {
    beforeEach(() => {
        searchLogsMock.mockReset().mockResolvedValue(searchResult);
        findOneAndUpdateMock.mockReset().mockResolvedValue({});
        findMock.mockReset();
        findOneMock.mockReset();
        countDocumentsMock.mockReset().mockResolvedValue(0);
        deleteManyMock.mockReset();
    });

    it("records a completed search under the authenticated user", async () => {
        const req = {
            user: { id: "better-auth-user-123" },
            body: {
                userId: "untrusted-user-id",
                query: {
                    text: " gateway timeout ",
                    level: "all",
                    service: "payments"
                },
                totalResults: 12
            }
        };
        const res = createResponse();

        await createSearchHistory(req, res);

        expect(findOneAndUpdateMock).toHaveBeenCalledWith(
            {
                userId: "better-auth-user-123",
                queryKey: expect.any(String)
            },
            {
                $set: {
                    query: {
                        text: "gateway timeout",
                        level: "all",
                        service: "payments"
                    },
                    totalResults: 12,
                    lastSearchedAt: expect.any(Date)
                },
                $setOnInsert: {
                    userId: "better-auth-user-123",
                    queryKey: expect.any(String)
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true
            }
        );
        expect(searchLogsMock).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it("rejects malformed completed-search data", async () => {
        const res = createResponse();

        await createSearchHistory({
            user: { id: "better-auth-user-123" },
            body: {
                query: { from: "2026-12-02T00:00:00.000Z", to: "2026-12-01T00:00:00.000Z" },
                totalResults: 12
            }
        }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(findOneAndUpdateMock).not.toHaveBeenCalled();
    });

    it("lists five history entries from the requested page for the authenticated user", async () => {
        const items = [{ _id: "history-1" }];
        const query = {
            select: vi.fn().mockReturnThis(),
            sort: vi.fn().mockReturnThis(),
            skip: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue(items)
        };
        countDocumentsMock.mockResolvedValue(12);
        findMock.mockReturnValue(query);
        const res = createResponse();

        await getSearchHistory({
            user: { id: "better-auth-user-123" },
            query: { page: "2" }
        }, res);

        expect(findMock).toHaveBeenCalledWith({ userId: "better-auth-user-123" });
        expect(countDocumentsMock).toHaveBeenCalledWith({ userId: "better-auth-user-123" });
        expect(query.skip).toHaveBeenCalledWith(5);
        expect(query.limit).toHaveBeenCalledWith(5);
        expect(res.json).toHaveBeenCalledWith({
            items,
            page: 2,
            limit: 5,
            total: 12,
            totalPages: 3
        });
    });

    it("rejects a non-positive history page", async () => {
        const res = createResponse();

        await getSearchHistory({
            user: { id: "better-auth-user-123" },
            query: { page: "0" }
        }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(countDocumentsMock).not.toHaveBeenCalled();
    });

    it("clears only the authenticated user's history", async () => {
        deleteManyMock.mockResolvedValue({ deletedCount: 3 });
        const res = createResponse();

        await clearSearchHistory({ user: { id: "better-auth-user-123" } }, res);

        expect(deleteManyMock).toHaveBeenCalledWith({ userId: "better-auth-user-123" });
        expect(res.json).toHaveBeenCalledWith({ deletedCount: 3 });
    });

    it("reruns an entry only when it belongs to the authenticated user", async () => {
        const id = "64f000000000000000000001";
        const history = {
            query: {
                text: "gateway timeout",
                level: "ERROR",
                service: "all",
                from: new Date("2026-12-01T00:00:00.000Z")
            }
        };
        findOneMock.mockReturnValue({
            lean: vi.fn().mockResolvedValue(history)
        });
        const res = createResponse();

        await rerunSearchHistory({
            user: { id: "better-auth-user-123" },
            params: { id }
        }, res);

        expect(findOneMock).toHaveBeenCalledWith({
            _id: id,
            userId: "better-auth-user-123"
        });
        expect(searchLogsMock).toHaveBeenCalledWith({
            text: "gateway timeout",
            level: "ERROR",
            service: undefined,
            from: "2026-12-01T00:00:00.000Z",
            to: undefined,
            page: 1,
            sort: "desc"
        });
        expect(findOneAndUpdateMock).toHaveBeenCalledOnce();
        expect(res.json).toHaveBeenCalledWith(searchResult);
    });

    it("returns not found when a history entry belongs to another user", async () => {
        findOneMock.mockReturnValue({
            lean: vi.fn().mockResolvedValue(null)
        });
        const res = createResponse();

        await rerunSearchHistory({
            user: { id: "different-user" },
            params: { id: "64f000000000000000000001" }
        }, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(searchLogsMock).not.toHaveBeenCalled();
    });
});
