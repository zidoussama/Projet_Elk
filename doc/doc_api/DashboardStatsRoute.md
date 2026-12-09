# `GET /api/dashboard/stats`

## Purpose

Returns the aggregate metrics used by the monitoring dashboard. Elasticsearch
provides log counts and aggregations; MongoDB provides the number of imported file
records.

## Request

```http
GET http://localhost:3000/api/dashboard/stats?interval=hour
Accept: application/json
```

The optional `interval` query parameter controls `hourlyEvolution`:

| Value | Behavior |
|---|---|
| `hour` (default) | One-hour buckets over the previous 24 hours |
| `month` | Calendar-month buckets over the current and previous 11 months |
| `year` | Calendar-year buckets across available history |

No request body is accepted.

## Response

On success, the route returns `200 OK`:

```json
{
  "totalLogs": 1250,
  "logsToday": 84,
  "errorLogs": 37,
  "criticalLogs": 4,
  "errorCriticalLogs": 41,
  "importedFiles": 12,
  "hourlyEvolution": [
    {
      "hour": "2026-11-22T14:00:00.000Z",
      "count": 18
    }
  ],
  "levelDistribution": [
    {
      "level": "INFO",
      "count": 980
    },
    {
      "level": "ERROR",
      "count": 37
    }
  ]
}
```

`logsToday` covers the current UTC calendar day. `hourlyEvolution` covers the
previous 24 hours in one-hour buckets, including empty buckets. `errorCriticalLogs`
is the sum of `errorLogs` and `criticalLogs`.

## Errors

If an aggregation or database query fails, the route returns `500 Internal Server
Error`:

```json
{
  "error": "Internal server error while calculating dashboard statistics"
}
```

## Data sources

- Elasticsearch index pattern: `logs-ecom-*`
- MongoDB collection: the `File` model

## Cache behavior

The backend caches each interval separately under
`logsight:dashboard:stats:<interval>` for 20 seconds. If Redis is unavailable or
the cached value cannot be read, the route calculates fresh statistics from
Elasticsearch and MongoDB; Redis is an optimization, not a requirement for the
endpoint to work.
