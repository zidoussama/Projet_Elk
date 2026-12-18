# Docker Compose

The repository provides three local Compose files:

| Stack | File |
|---|---|
| Elastic Stack | `docker/elk/docker-compose.yml` |
| MongoDB | `docker/mongodb/docker-compose.yml` |
| Redis | `docker/redis/docker-compose.yml` |

## Start

```powershell
docker compose -f docker/mongodb/docker-compose.yml up -d
docker compose -f docker/redis/docker-compose.yml up -d
docker compose -f docker/elk/docker-compose.yml up -d
```

## Stop

```powershell
docker compose -f docker/elk/docker-compose.yml down
docker compose -f docker/mongodb/docker-compose.yml down
docker compose -f docker/redis/docker-compose.yml down
```

Adding `-v` removes named volumes and can permanently delete data.

## Elastic Stack volumes

- `esdata`: Elasticsearch indices
- `lsdata`: Logstash persistent state

The Logstash container mounts `docker/elk/logs` at `/logs` and scans it for
CSV, JSON/JSONL, and text input. The backend's `LOGSTASH_WATCH_DIR` should point
to the same directory when using the direct local setup.

Elasticsearch health is checked before Logstash and Kibana start. The local
configuration disables Elasticsearch security and should not be exposed to an
untrusted network.
