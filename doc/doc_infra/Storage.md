# Storage and persistence

## Kubernetes persistent volumes

| PVC | Used by | Purpose |
|---|---|---|
| `upload-files` | Backend and Logstash | Shared uploaded log directory |
| `logstash-data` | Logstash | Pipeline and file-position state |
| `mongodb-data` | MongoDB | Accounts and application records |
| `redis-data` | Redis | Optional persistence data |
| `elasticsearch-data` | Elasticsearch | Indexed logs |

The backend and Logstash deployments use pod affinity for the
`ReadWriteOnce` upload volume. Both workloads currently run as one replica.
Scaling them requires `ReadWriteMany` storage or a different ingestion
transport.

MongoDB, Redis, and Elasticsearch are single-replica StatefulSets. The repository
does not configure automated backups, restoration, replication, or failover.

Deleting a PVC or the `logsight` namespace can permanently remove application
data. Inspect volume claims before resource deletion.
