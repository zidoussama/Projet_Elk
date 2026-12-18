# Argo CD and monitoring

LogSight uses Argo CD to install and manage the Kubernetes NGINX Ingress
Controller, Prometheus, and Grafana.

## Argo CD applications

| Application | Manifest | Target namespace | Source |
|---|---|---|---|
| `ingress-nginx` | `infra/monitoring/ingress-nginx-app.yaml` | `ingress-nginx` | ingress-nginx Helm chart |
| `prometheus` | `infra/monitoring/prometheus-app.yaml` | `monitoring` | Prometheus community Helm chart |
| `grafana` | `infra/monitoring/grafana-app.yaml` | `monitoring` | Grafana Helm chart |

Each application:

- Syncs automatically.
- Prunes resources removed from Helm values.
- Uses self-heal to restore drift.
- Creates its destination namespace with `CreateNamespace=true`.

Argo CD itself must already be installed in the `argocd` namespace.

## Deploy

```powershell
kubectl apply -f infra/monitoring/ingress-nginx-app.yaml
kubectl apply -f infra/monitoring/prometheus-app.yaml
kubectl apply -f infra/monitoring/grafana-app.yaml
```

Inspect application status:

```powershell
kubectl -n argocd get applications
kubectl -n argocd get application ingress-nginx prometheus grafana
```

## NGINX Ingress Controller

The `ingress-nginx` application manages the public entry point for LogSight:

- IngressClass: `nginx`
- HTTP NodePort: `30080`
- HTTPS NodePort: `30443`
- Chart version: `4.15.1`
- Local published address: `127.0.0.1`

The LogSight Ingress uses this class through `infra/ingress/ingress.yaml`.

## Prometheus

The Prometheus application deploys the Prometheus server in `monitoring`.
Alertmanager and the Pushgateway are disabled.

The server storage is ephemeral because `persistentVolume.enabled` is false.
Metrics and alerts may be lost when the server pod is recreated.

Useful local access:

```powershell
kubectl -n monitoring port-forward svc/prometheus-server 9090:80
```

Open `http://localhost:9090`.

## Grafana

Grafana is installed in `monitoring` and configured with Prometheus as its
default datasource:

```text
http://prometheus-server.monitoring.svc.cluster.local
```

The manifest currently sets a placeholder Grafana administrator password:

```text
CHANGE_THIS_PASSWORD
```

Replace it before exposing Grafana. Grafana persistence is disabled, so
dashboards, users, and local configuration may be lost when its pod is
replaced. Provision dashboards through Helm values or an external repository
for durable configuration.

Useful local access:

```powershell
kubectl -n monitoring port-forward svc/grafana 3001:80
```

Open `http://localhost:3001` and change the default credentials.

## Security and operations

- Do not expose Prometheus or Grafana directly to untrusted networks.
- Replace the Grafana placeholder password.
- Add persistent storage if Prometheus/Grafana data must survive pod restarts.
- Enable authentication and TLS for public monitoring endpoints.
- Pin Helm chart versions for reproducible deployments instead of wildcard
  revisions.
- Back up Grafana dashboards and Prometheus alert configuration separately.
