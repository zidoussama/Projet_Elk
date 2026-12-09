# Persistent search history API

The search-history API stores each user's normalized search criteria and most
recent result count in MongoDB. It does not store log documents. Routes are
mounted under `/api/logs/search-history` and require a valid Better Auth
session.

Equivalent criteria from the same user update the existing history entry
rather than creating duplicates. The history page returns five entries per
page, ordered by most recently searched.

## Endpoints

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/logs/search-history` | Create or update an entry for search criteria |
| `GET` | `/api/logs/search-history?page=1` | List the signed-in user's search history |
| `DELETE` | `/api/logs/search-history` | Clear the signed-in user's complete history |
| `POST` | `/api/logs/search-history/:id/run` | Rerun a saved search |

### Save criteria

```http
POST /api/logs/search-history
Content-Type: application/json
```

```json
{
  "query": {
    "text": "payment failed",
    "level": "ERROR",
    "service": "checkout",
    "from": "2025-01-01T00:00:00.000Z",
    "to": "2025-01-02T00:00:00.000Z"
  },
  "totalResults": 12
}
```

`query.text` is limited to 500 characters. `level` and `service` are strings;
`from` and `to` are optional valid dates, and `from` cannot be later than `to`.
`totalResults` must be a non-negative integer. Empty or `all` level/service
filters are normalized to `all`.

Success returns `{ "item": <history item> }`.

### List history

```http
GET /api/logs/search-history?page=1
```

The response contains `items`, `page`, `limit`, `total`, and `totalPages`.
`limit` is fixed at `5`. Each item contains its `_id`, `query`,
`totalResults`, `lastSearchedAt`, `createdAt`, and `updatedAt`; internal
`userId` and `queryKey` values are omitted.

### Clear history

```http
DELETE /api/logs/search-history
```

Success returns `{ "deletedCount": number }`. This endpoint is available to
clients, although the current frontend history page does not expose a clear
history control.

### Rerun a saved search

```http
POST /api/logs/search-history/65f000000000000000000001/run
```

The backend re-executes the saved criteria through the log-search service,
updates that history entry's result count and timestamp, and returns the
standard log-search response. A history ID must be a valid MongoDB ObjectId and
must belong to the signed-in user.

## Errors and ownership

- Invalid page, query values, or history ID: `400` with an `error` message.
- Missing/invalid session: `401`.
- Missing or not-owned history entry on rerun: `404`.
- Unexpected persistence or search failure: `500`.

Every read, update, rerun, and delete is scoped to the authenticated user. See
[Log search](LogSearchRoute.md) for the response format and filters of the
rerun search itself.
