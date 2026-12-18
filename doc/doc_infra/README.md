# LogSight infrastructure documentation

This section documents the infrastructure resources used to run LogSight with
Docker Compose and Kubernetes. It complements the manifests and deployment
scripts in the repository.

## Documentation map

- [Docker Compose](Docker-Compose.md)
- [Kubernetes deployment](Kubernetes.md)
- [Networking and ingress](Networking.md)
- [Storage and persistence](Storage.md)
- [Secrets and configuration](Secrets.md)
- [Argo CD monitoring stack](Monitoring.md)

## Deployment topology

```text
Ingress / HTTP proxy
  ├── /api       -> backend:3000
  ├── /socket.io -> backend:3000
  └── /*         -> frontend:80

Frontend
  └── React static application

Backend
  ├── MongoDB
  ├── Redis
  ├── Elasticsearch
  └── shared upload directory

Logstash
  ├── shared upload directory
  └── Elasticsearch

Kibana
  └── Elasticsearch

Argo CD
  ├── ingress-nginx application
  ├── Prometheus application
  └── Grafana application
```

## Components

| Component | Local Compose | Kubernetes |
|---|---|---|
| Frontend | Docker build / Vite | `infra/frontend` |
| Backend | Node.js process | `infra/backend` |
| MongoDB | `docker/mongodb/docker-compose.yml` | `infra/mongo` |
| Redis | `docker/redis/docker-compose.yml` | `infra/redis` |
| Elasticsearch | `docker/elk/docker-compose.yml` | `infra/elasticsearch` |
| Logstash | `docker/elk/docker-compose.yml` | `infra/logstash` |
| Kibana | `docker/elk/docker-compose.yml` | `infra/kibana` |
| Ingress | Host ports or reverse proxy | `infra/ingress` |
| Monitoring | Not included locally | Argo CD: Prometheus and Grafana |
| Argo CD ingress controller | Not included locally | Argo CD: ingress-nginx |

## Kubernetes resource inventory

- Namespace: `infra/namespace/namespace.yaml`
- Backend ConfigMap and Deployment: `infra/backend`
- Frontend Deployment and Service: `infra/frontend`
- MongoDB StatefulSet, Service, and NetworkPolicy: `infra/mongo`
- Redis StatefulSet, Services, and NetworkPolicy: `infra/redis`
- Elasticsearch StatefulSet, Services, template resources, and NetworkPolicy:
  `infra/elasticsearch`
- Logstash ConfigMap, Deployments, Services, and PVCs: `infra/logstash`
- Kibana Deployment and Service: `infra/kibana`
- NGINX ingress route: `infra/ingress`
- Argo CD applications: `infra/monitoring`
  - `ingress-nginx-app.yaml`
  - `prometheus-app.yaml`
  - `grafana-app.yaml`

## Operational boundaries

The checked-in infrastructure is a development/test baseline. It is not
production-ready because:

- Elasticsearch security is disabled.
- MongoDB, Redis, and Elasticsearch are single replicas.
- No automated backup or disaster-recovery procedure is provided.
- The upload volume is a `ReadWriteOnce` shared volume with pod affinity.
- Kibana is not publicly routed by the application ingress.
- SMTP credentials must be supplied externally.
- No TLS certificate is provisioned for local ingress.

Use managed or secured services and a production secret manager before
deploying LogSight outside a trusted network.
