const { getCachedDashboardStats } = require("../cache/dashboardStatsCache");

describe("dashboard statistics cache", () => {
    it("loads dashboard stats and caches them for the selected interval", async () => {
        const stats = { totalLogs: 12, levelDistribution: [] };
        const cache = {
            isReady: true,
            get: vi.fn().mockResolvedValue(null),
            set: vi.fn().mockResolvedValue("OK")
        };
        const loadStats = vi.fn().mockResolvedValue(stats);

        await expect(getCachedDashboardStats("month", loadStats, cache))
            .resolves.toEqual(stats);

        expect(cache.get).toHaveBeenCalledWith("logsight:dashboard:stats:month");
        expect(loadStats).toHaveBeenCalledOnce();
        expect(cache.set).toHaveBeenCalledWith(
            "logsight:dashboard:stats:month",
            JSON.stringify(stats),
            { EX: 20 }
        );
    });

    it("returns cached stats without recalculating them", async () => {
        const stats = { totalLogs: 12, levelDistribution: [] };
        const cache = {
            isReady: true,
            get: vi.fn().mockResolvedValue(JSON.stringify(stats)),
            set: vi.fn()
        };
        const loadStats = vi.fn();

        await expect(getCachedDashboardStats("hour", loadStats, cache))
            .resolves.toEqual(stats);

        expect(loadStats).not.toHaveBeenCalled();
        expect(cache.set).not.toHaveBeenCalled();
    });

    it("loads stats normally when Redis cache operations fail", async () => {
        const stats = { totalLogs: 12, levelDistribution: [] };
        const cache = {
            isReady: true,
            get: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
            set: vi.fn().mockRejectedValue(new Error("Redis unavailable"))
        };
        const loadStats = vi.fn().mockResolvedValue(stats);
        const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

        try {
            await expect(getCachedDashboardStats("hour", loadStats, cache))
                .resolves.toEqual(stats);
            expect(loadStats).toHaveBeenCalledOnce();
            expect(warning).toHaveBeenCalledTimes(2);
        } finally {
            warning.mockRestore();
        }
    });

    it("skips Redis when the cache client is not ready", async () => {
        const cache = {
            isReady: false,
            get: vi.fn(),
            set: vi.fn()
        };
        const stats = { totalLogs: 12 };
        const loadStats = vi.fn().mockResolvedValue(stats);

        await expect(getCachedDashboardStats("hour", loadStats, cache))
            .resolves.toEqual(stats);

        expect(cache.get).not.toHaveBeenCalled();
        expect(cache.set).not.toHaveBeenCalled();
    });
});
