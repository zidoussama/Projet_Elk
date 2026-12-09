# Log file templates

Use the templates in this folder as starting points for files uploaded to the
LogSight log importer:

- [`log-template.jsonl`](./log-template.jsonl): one JSON object per line.
- [`log-template.csv`](./log-template.csv): a header row followed by CSV event rows.

Both templates describe the same example event. Keep the field names and data
types consistent with the examples. The importer accepts `.jsonl`, `.json`,
`.csv`, and `.txt`; this structured schema applies to JSONL and CSV.

## Fields

| Field | Type | Guidance |
|---|---|---|
| `@timestamp` | ISO 8601 string | Event time, preferably UTC with `Z`. |
| `event_id` | string | Stable unique event identifier. |
| `level` | string | Prefer `DEBUG`, `INFO`, `WARNING`, `ERROR`, or `CRITICAL`. `WARN`, `ERR`, and `FATAL` are normalized. |
| `service` | string | Service that emitted the event. |
| `environment` | string | For example `development`, `staging`, or `production`. |
| `event_type` | string | Machine-readable event category. |
| `user_id`, `session_id`, `order_id`, `product_id` | string | Related identifiers; use an empty CSV value or JSON `null` when unavailable. |
| `quantity` | integer | Quantity associated with the event. |
| `amount` | number | Numeric amount; provide `currency` separately. |
| `currency`, `status` | string | Currency code and event/business outcome. |
| `ip` | IP address string | Source/client IP address. |
| `country` | string | Country or region name. |
| `geo_lat`, `geo_lon` | number | Latitude and longitude; indexed as a location. |
| `tags` | array of strings in JSONL; pipe-separated string in CSV | Example: `["ecommerce","order_created"]` or `ecommerce\|order_created`. |
| `message` | string | Human-readable event description. |
| `request_id`, `trace_id`, `span_id` | string | Correlation identifiers. |
| `http_method`, `http_route` | string | HTTP request context, when applicable. |
| `status_code`, `latency_ms` | integer | HTTP response code and elapsed time in milliseconds. |
| `service_version`, `host_name`, `deployment_region` | string | Deployment/runtime context. |
| `error_type`, `error_code`, `error_message` | string or null | Error details; use JSON `null` or empty CSV values when there is no error. |

These are recommended event fields rather than a strict application-level
schema. `event_id` can be generated during ingestion when omitted; include it
when possible so events remain easy to trace.

## Format rules

- **JSONL:** every non-empty line must be one complete JSON object. Do not wrap
  the records in a JSON array. `tags` must be a JSON array.
- **CSV:** retain the exact header and column order in the template. The
  Logstash CSV pipeline maps columns by position. Separate multiple tags with
  `|`; quote fields containing commas, quotes, or line breaks using standard
  CSV quoting.
- Use a valid ISO 8601 timestamp and numeric values without thousands
  separators. Empty fields are allowed for values that do not apply.
- `.jsonl` and `.csv` uploads are limited by the configured
  `MAX_LOG_FILE_SIZE_MB` (100 MB by default).
