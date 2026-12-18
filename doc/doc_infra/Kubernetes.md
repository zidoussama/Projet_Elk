# Kubernetes deployment

The Kubernetes deployment uses plain YAML manifests in `infra/`. Resources are
created in the `logsight` namespace.

## Prerequisites

- Kubernetes cluster with a default StorageClass
- `kubectl`
- At least 6 GB of allocatable memory
- `vm.max_map_count >= 262144` on Elasticsearch workers
- Docker and a registry for remote clusters

## Build images

```powershell
docker build -t logsight/backend:local -f app/monitoring-backend/dockerfile app/monitoring-backend
docker build -t logsight/frontend:local -f app/Monitoring-frontend/dockerfile app/Monitoring-frontend
```

Remote clusters must tag and push the images, then update the image fields in
the backend and frontend Deployments.

## Configure secrets

```powershell
Copy-Item scripts/secrets.example.yaml infra/secrets.yaml
kubectl apply -f infra/namespace/namespace.yaml
kubectl apply -f infra/secrets.yaml
```

Replace every placeholder in `infra/secrets.yaml` before applying it. Do not
commit generated credentials.

## Apply resources

```powershell
kubectl apply -f infra/backend `
  -f infra/elasticsearch `
  -f infra/frontend `
  -f infra/ingress `
  -f infra/kibana `
  -f infra/logstash `
  -f infra/mongo `
  -f infra/redis
```

## Deploy Argo CD applications

The repository includes Argo CD `Application` manifests for:

- NGINX Ingress Controller
- Prometheus
- Grafana

Apply them only after Argo CD is installed and running:

```powershell
kubectl apply -f infra/monitoring/ingress-nginx-app.yaml
kubectl apply -f infra/monitoring/prometheus-app.yaml
kubectl apply -f infra/monitoring/grafana-app.yaml
```

Argo CD deploys the Helm charts into the `ingress-nginx` or `monitoring`
namespace. Automated sync, prune, and self-heal are enabled for all three
applications.

Inspect workloads:

```powershell
kubectl -n logsight get pods,services,ingress,pvc
kubectl -n logsight rollout status deployment/backend
kubectl -n logsight rollout status deployment/frontend
kubectl -n logsight get jobs
kubectl -n logsight logs job/elasticsearch-template
```

## Reset and redeploy

```powershell
.\infra\deploy.ps1
```

The script requires explicit confirmation, deletes the entire namespace
(including PVCs), reapplies the resources, and waits for workloads to become
ready. This is destructive.
