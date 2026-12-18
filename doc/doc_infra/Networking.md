# Networking and ingress

The Kubernetes ingress routes application traffic in `infra/ingress/ingress.yaml`.

| Path | Target |
|---|---|
| `/api` | Backend Service port `3000` |
| `/socket.io` | Backend Service port `3000` |
| `/` | Frontend Service port `80` |

The ingress does not terminate TLS in the local configuration and accepts
requests without a domain name.

The NGINX controller itself is installed through the Argo CD application
`infra/monitoring/ingress-nginx-app.yaml`. It uses Helm chart version `4.15.1`,
the `nginx` IngressClass, NodePort HTTP `30080`, and NodePort HTTPS `30443`.

For Docker Desktop Kubernetes, Argo CD installs NGINX Ingress with HTTP NodePort
`30080` and HTTPS NodePort `30443`. The application currently uses HTTP at:

```text
http://127.0.0.1:30080
```

Update `FRONTEND_URL`, `BETTER_AUTH_URL`, and `BACKEND_URL` in the backend
ConfigMap if users access the ingress through a different node IP.

## Network policies

NetworkPolicy rules restrict:

- Elasticsearch to the backend, Logstash, Kibana, and template job
- MongoDB to the backend
- Redis to the backend

The cluster CNI must implement Kubernetes NetworkPolicy for these rules to take
effect.

## Kibana

Kibana is exposed only by a ClusterIP Service. Use a port-forward for local
administration:

```powershell
kubectl -n logsight port-forward svc/kibana 5601:5601
```
