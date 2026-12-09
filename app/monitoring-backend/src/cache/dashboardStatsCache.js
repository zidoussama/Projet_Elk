const { redisClient } = require("../config/redis");

const DASHBOARD_STATS_CACHE_TTL_SECONDS = 20;

async function getCachedDashboardStats(interval, loadStats, cache = redisClient) {
    const cacheKey = `logsight:dashboard:stats:${interval}`;

    if (cache.isReady) {
        try {
            const cached = await cache.get(cacheKey);
            if (cached !== null) {
                const stats = JSON.parse(cached);
                if (stats && typeof stats === "object" && !Array.isArray(stats)) {
                    return stats;
                }
                console.warn("Ignoring invalid cached dashboard statistics");
            }
        } catch (error) {
            console.warn("Unable to read dashboard statistics cache:", error.message);
        }
    }

    const stats = await loadStats();

    if (cache.isReady) {
        try {
            await cache.set(
                cacheKey,
                JSON.stringify(stats),
                { EX: DASHBOARD_STATS_CACHE_TTL_SECONDS }
            );
        } catch (error) {
            console.warn("Unable to write dashboard statistics cache:", error.message);
        }
    }

    return stats;
}

module.exports = { getCachedDashboardStats };
