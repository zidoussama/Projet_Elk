# `GET /api/logs/search`

## Purpose

Searches indexed log events in Elasticsearch with optional text, level, service,
time-range, sort, and page filters.

This route requires a valid Better Auth session cookie. See
[Authentication](Authentication.md).

## Request

```http
GET http://localhost:3000/api/logs/search?text=database&level=error&page=1&sort=desc
Accept: application/json
```

### Query parameters

| Parameter | Type | Description |
|---|---|---|
| `text` | string | Multi-field fuzzy search, or query-syntax search when operators, quotes, parentheses, or `field:value` are used |
| `q` | string | Alias for `text` |
| `level` | string | Exact log level; normalized to uppercase |
| `service` | string | Exact service filter |
| `from` | ISO date-time | Inclusive lower bound for `@timestamp` |
| `start` | ISO date-time | Alias for `from` |
| `to` | ISO date-time | Inclusive upper bound for `@timestamp` |
| `end` | ISO date-time | Alias for `to` |
| `page` | positive integer | One-based page number; defaults to `1` |
| `sort` | `asc` or `desc` | Sort by `@timestamp`; defaults to `desc` |

Text searches cover `message`, `event_type`, `service`, `level`, `event_id`,
`environment`, `status`, `status_code`, `order_id` and `user_id`. Plain text uses
Elasticsearch `multi_match` with automatic fuzziness, so small spelling errors
can still match (for example, `dqtabase` can match `database`). Text results are
ordered by Elasticsearch relevance score first; the requested timestamp order is
the tie-breaker. Query syntax uses `simple_query_string` with `AND`, `OR`, `NOT`,
quoted phrases and precedence. Searches without text are ordered by timestamp.
Each page contains at most 20 results. The backend sets this page size and
returns it in `size`; the frontend uses that value to calculate pagination.
Invalid or missing `page` values fall
back to page 1; any sort value other than `asc` is treated as `desc`.

## Response

The route returns `200 OK`:

```json
{
  "page": 1,
  "size": 20,
  "total": 1,
  "services": ["checkout", "orders"],
  "results": [
    {
      "id": "abc123",
      "index": "logs-ecom-2026.11.22",
      "score": 1.2,
      "@timestamp": "2026-11-22T14:30:00.000Z",
      "level": "ERROR",
      "service": "checkout",
      "message": "Database connection failed"
    }
  ]
}
```

`results` combines the Elasticsearch hit metadata (`id`, `index`, `score`) with
the indexed document fields. `services` contains the distinct service values
available for the search index pattern and is used by the frontend Service
filter.

## Errors

Elasticsearch or query failures return `500 Internal Server Error`:

```json
{ "error": "Internal server error while searching logs" }
```

The search index pattern is `logs-ecom-*`.

Requests without a valid Better Auth session receive `401 Unauthorized`.
