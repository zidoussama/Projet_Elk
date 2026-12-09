# LogSight Kubernetes deployment

This directory contains a provider-neutral, Kustomize-based Kubernetes
deployment for the frontend, backend, and the supporting MongoDB, Redis,
Elasticsearch, Logstash, and Kibana services.

The manifests are a **single-node development/test baseline**, not a
high-availability or production-ready ELK deployment. Elasticsearch security
is disabled to match the current application and Logstash client
configuration. Elasticsearch is only exposed as a ClusterIP service and a
NetworkPolicy restricts its traffic to the application, Logstash, Kibana, and
the template bootstrap job. Use managed, authenticated data services and
configure the application clients before exposing this stack to untrusted
networks.

## Requirements

- A Kubernetes cluster with a default StorageClass and at least 6 GiB of
  allocatable memory. Elasticsearch requires `vm.max_map_count` of at least
  `262144` on the worker node.
- `kubectl` with Kustomize support.
- An NGINX Ingress Controller exposed by the local cluster. The ingress has no
  hostname or TLS requirement and is reachable by IP.
- Docker and a container registry for clusters that cannot load local images.

Kibana has no public ingress. For local administrative access, use
`kubectl port-forward -n logsight svc/kibana 5601:5601`.

## Build application images

For Docker Desktop Kubernetes, build images into the Docker Desktop image store:

```powershell
docker build -t logsight/backend:local -f app/monitoring-backend/dockerfile app/monitoring-backend
docker build -t logsight/frontend:local -f app/Monitoring-frontend/dockerfile .
```

For a remote cluster, build and push both images to a registry, then change the
`newName` and `newTag` values in `kustomization.yaml` to the pushed image
references.

## Create credentials

Copy `secrets.env.example` to `secrets.env` and replace every placeholder with
unique random values. Use a URL-safe hex value for the MongoDB and Redis
passwords; the MongoDB password must match in `MONGO_ROOT_PASSWORD` and
`MONGO_URI`. Generate `BETTER_AUTH_SECRET` using a cryptographically secure
random generator. Do not commit `secrets.env`; it is ignored by Git.

Create the namespace and secret:

```powershell
kubectl apply -f infra/namespace/namespace.yaml
kubectl create secret generic logsight-secrets --namespace logsight --from-env-file infra/secrets.env
```

If the secret already exists, update it by deleting/recreating it or use your
cluster's secret manager. Do not place production credentials in a committed
Kubernetes `Secret` manifest.

## Local IP access

The ingress accepts requests without a domain name and does not terminate TLS.
The backend's `FRONTEND_URL`, `BETTER_AUTH_URL`, and `BACKEND_URL` default to
`http://127.0.0.1` for a local cluster. If your ingress controller uses a
different IP, update all three values in `backend/configmap.yaml` to
`http://<INGRESS-IP>` after checking the ingress address below, then reapply
the manifests and restart the backend before signing in.

After deployment, check the ingress address and open it in a browser:

```powershell
kubectl -n logsight get ingress logsight -o wide
```

The ingress routes `/api` and `/socket.io` to the backend and all other paths
to the frontend. The websocket proxy timeout is extended for the notification
socket. Local traffic is plain HTTP; do not expose this setup to untrusted
networks.

## Deploy and inspect

From the repository root:

```powershell
kubectl apply -k infra
kubectl -n logsight get pods,services,ingress,pvc
kubectl -n logsight rollout status deployment/backend
kubectl -n logsight rollout status deployment/frontend
```

The Elasticsearch template job installs the project index template after
Elasticsearch becomes available. Check it with:

```powershell
kubectl -n logsight get jobs
kubectl -n logsight logs job/elasticsearch-template
```

To remove the workloads, run `kubectl delete -k infra`. Persistent data claims
are managed separately by Kubernetes and should be inspected before any
deletion; do not delete PVCs unless data loss is intended.

## Design and operational notes

- Backend and Logstash share a ReadWriteOnce upload volume mounted at `/logs`.
  Pod affinity keeps the backend on the Logstash node so this works with
  common local and single-node storage. Keep both at one replica; scaling this
  shared-volume design requires RWX storage or a different ingestion transport.
- MongoDB, Redis, and Elasticsearch use persistent volume claims. They are
  single-replica instances with no automated backup or failover.
- Redis and MongoDB require credentials from `logsight-secrets`. The backend
  receives connection URIs through Secret references; no credentials are
  committed in the manifests.
- `ADMIN_USER_IDS` starts empty. After creating the first account, add its
  Better Auth user ID to `backend/configmap.yaml` and restart the backend to
  grant the initial administrator role.
- Elasticsearch is internal-only but has security disabled. NetworkPolicies
  require a CNI that enforces Kubernetes NetworkPolicy.
- The Kibana saved dashboard is not provisioned by this repository. Import the
  saved object separately if the `logsight-operations-overview` dashboard is
  needed.
- The frontend's Kibana iframe URL is currently hard-coded to
  `http://localhost:5601`; it is separate from the IP-based application
  ingress.
- The backend `/health` endpoint requires a Better Auth session, so container
  probes use TCP checks and do not make unauthenticated HTTP requests.
- The current app uses a hard-coded local Kibana iframe URL. The port-forward
  above is for development/admin use; the embedded Kibana tab is not available
  over the HTTPS ingress until a secured Kibana access design and a
  corresponding frontend URL configuration are implemented.
