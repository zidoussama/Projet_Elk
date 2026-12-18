# LogSight Kubernetes deployment

This directory contains plain Kubernetes YAML manifests for the frontend,
backend, and supporting MongoDB, Redis, Elasticsearch, Logstash, and Kibana
services. Each resource is applied directly with `kubectl`; no Kustomize
configuration or generated resource names are used.

The manifests are a **single-node development/test baseline**, not a
high-availability or production-ready ELK deployment. Elasticsearch security
is disabled to match the current application and Logstash client
configuration. Elasticsearch is only exposed as a ClusterIP service and a
NetworkPolicy restricts its traffic to the application, Logstash, Kibana, and
the template bootstrap job. Use managed, authenticated data services and
configure the application clients before exposing this stack to untrusted
networks.

The Kubernetes deployment is managed with Argo CD:

- `infra/monitoring/ingress-nginx-app.yaml` installs NGINX Ingress Controller
  with HTTP NodePort `30080` and HTTPS NodePort `30443`.
- `infra/monitoring/prometheus-app.yaml` installs Prometheus in the
  `monitoring` namespace.
- `infra/monitoring/grafana-app.yaml` installs Grafana with Prometheus as its
  default datasource.

All monitoring applications use automated sync, pruning, and self-healing.

## Requirements

- A Kubernetes cluster with a default StorageClass and at least 6 GiB of
  allocatable memory. Elasticsearch requires `vm.max_map_count` of at least
  `262144` on the worker node.
- `kubectl`.
- The Argo CD root app also installs ingress-nginx. Its HTTP NodePort is
  `30080` and HTTPS NodePort is `30443`; the application currently uses plain
  HTTP at `http://127.0.0.1:30080`.
- Docker and a container registry for clusters that cannot load local images.

Kibana has no public ingress. For local administrative access, use
`kubectl port-forward -n logsight svc/kibana 5601:5601`.

## Build application images

For Docker Desktop Kubernetes, build images into the Docker Desktop image store:

```powershell
docker build -t logsight/backend:local -f app/monitoring-backend/dockerfile app/monitoring-backend
docker build -t logsight/frontend:local -f app/Monitoring-frontend/dockerfile app/Monitoring-frontend
```

For a remote cluster, build and push both images to a registry, then update the
image references in `infra\backend\deployment.yaml` and
`infra\frontend\deployment.yaml`.

## Create credentials

From the repository root, copy `scripts\secrets.example.yaml` to
`infra\secrets.yaml` and replace every placeholder with unique random values.
Use a URL-safe hex value for the MongoDB and Redis passwords; the MongoDB
password must match in `MONGO_ROOT_PASSWORD` and `MONGO_URI`. Generate
`BETTER_AUTH_SECRET` using a cryptographically secure random generator.
`infra\secrets.yaml` is ignored by Git; do not commit credentials.

Create the namespace first, then apply the Secret manifest:

```powershell
if (-not (Test-Path infra\secrets.yaml)) {
  Copy-Item scripts\secrets.example.yaml infra\secrets.yaml
}
# If copied from the example, replace placeholders before applying.
kubectl apply -f infra\namespace\namespace.yaml
kubectl apply -f infra\secrets.yaml
```

The checked-in example contains placeholders and must not be applied directly.
For production, use your cluster's secret manager instead of a committed
Kubernetes `Secret` manifest.

Account onboarding and password-reset email require an SMTP provider: set
`SMTP_HOST` and `SMTP_FROM` in `infra\backend\configmap.yaml`, and set both
`SMTP_USER` and `SMTP_PASSWORD` in `infra\secrets.yaml` when the provider
requires authentication. Use TLS-capable SMTP settings. Until these are
configured, the backend cannot deliver bootstrap or account credentials.

## Initial administrator and user onboarding

Set `BOOTSTRAP_ADMIN_EMAIL` in `infra\backend\configmap.yaml` to the initial
Super Admin's email address and set `TEMP_PASSWORD_TTL_HOURS` to an integer
from 1 through 720 (the default is 24). At startup, the backend generates a
cryptographically random temporary password and emails it to the bootstrap
address using the configured SMTP service. The user must change it after the
first sign-in. Public sign-up is disabled; accounts are created by an
administrator.

The backend runs the idempotent MongoDB user-field migration on startup. To run
it explicitly from the backend directory:

```powershell
npm run auth:migrate
```

The backend creates the configured Super Admin only if that email does not
already belong to an account. If it finds the legacy `admin` bootstrap account,
it promotes it to `superadmin`. A password already changed by the account owner
is preserved; if first login is still pending, the backend generates and emails
a fresh temporary password. Credentials expire according to
`TEMP_PASSWORD_TTL_HOURS` and must be changed after first sign-in. If SMTP
delivery fails, the backend keeps delivery marked as pending and fails startup;
after fixing SMTP, restart the backend to generate and email a new credential.

To retry a pending bootstrap credential manually from an interactive terminal,
run this from `app\monitoring-backend`:

```powershell
npm run auth:bootstrap-admin
```

For the Kubernetes deployment, use an interactive terminal session:

```powershell
kubectl -n logsight exec -it deployment/backend -- npm run auth:bootstrap-admin
```

The command refuses non-interactive execution. It emails credentials only when
creating the account or retrying a failed initial delivery; it never prints a
password. The configured bootstrap account is promoted from legacy `admin` to
the distinct `superadmin` role while preserving an already-changed password.
`ADMIN_USER_IDS` may contain additional trusted Super Admin user IDs.

The initial and provisioned passwords expire after the configured TTL. Users
must choose a password with at least 12 characters, a letter, a number, and a
special character before they can use application APIs. Account provisioning
accepts an email address and role; the backend generates and emails the
temporary password. Admins may create Analyst accounts; only Super Admins may
create Admin accounts or reissue temporary credentials. Reissuing a credential
revokes the target user's sessions. Admin accounts cannot delete a protected
Super Admin account. Expired users can request a password-reset link from
sign-in when SMTP is configured, or a Super Admin can reissue their temporary
credential.

The account collection needs unique email addresses. If the unique index
cannot be created because the database already contains duplicate email
addresses, resolve those duplicates before starting the backend or running
the migration. To recover a lost bootstrap credential after a successful initial delivery,
use the configured Better Auth email password-reset flow.
The bootstrap flow does not reset existing accounts or overwrite their
passwords.

## Local IP access

The ingress accepts requests without a domain name and does not terminate TLS.
For local Docker Desktop, use `http://127.0.0.1:30080`. If you access the app
through another node IP, update all three backend URLs in
`infra\backend\configmap.yaml` to
`http://<INGRESS-IP>:30080` after checking the ingress address below, then
reapply the manifests and restart the backend before signing in.

After deployment, check the ingress address and open it in a browser:

```powershell
kubectl -n logsight get ingress logsight -o wide
```

Argo CD installs the NGINX controller from
`infra\monitoring\ingress-nginx-app.yaml`. Wait for the `ingress-nginx`
application and controller to become healthy before opening the app.

The ingress routes `/api` and `/socket.io` to the backend and all other paths
to the frontend. The websocket proxy timeout is extended for the notification
socket. Local traffic is plain HTTP; do not expose this setup to untrusted
networks.

## Deploy and inspect

From the repository root, first apply the namespace and configured secret as
shown above. Then apply the component directories directly:

```powershell
kubectl apply -f infra\backend `
  -f infra\elasticsearch `
  -f infra\frontend `
  -f infra\ingress `
  -f infra\kibana `
  -f infra\logstash `
  -f infra\mongo `
  -f infra\redis
kubectl -n logsight get pods,services,ingress,pvc
kubectl -n logsight rollout status deployment/backend
kubectl -n logsight rollout status deployment/frontend
```

For a full reset and ordered redeployment from PowerShell, run:

```powershell
.\infra\deploy.ps1
```

The script logs the namespace wipe, each resource application, and waits for
workloads to become ready. `kubectl` also prints the created resources. It
requires the generated `infra\secrets.yaml`, asks you to type
`DELETE logsight`, and deletes the whole namespace, including PVCs and any
other resources there; persistent data may be lost. It prompts for the
application ingress URL (defaults to `http://127.0.0.1`). To provide it without
a prompt:

```powershell
.\infra\deploy.ps1 -BaseUrl "http://192.168.1.20"
```

Only pass `-Yes` to skip the confirmation prompt when you intentionally want
to perform the destructive reset:

```powershell
.\infra\deploy.ps1 -BaseUrl "http://192.168.1.20" -Yes
```

The Elasticsearch template job installs the project index template after
Elasticsearch becomes available. Check it with:

```powershell
kubectl -n logsight get jobs
kubectl -n logsight logs job/elasticsearch-template
```

To remove a resource, use `kubectl delete -f <manifest-or-component-directory>`
with the same plain YAML files. Inspect persistent claims before deleting them;
deleting PVCs can cause permanent data loss.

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
- `infra\backend\configmap.yaml` contains non-secret runtime settings. The
  local ingress IP is not known until the ingress controller is installed, so
  update the auth and frontend URLs to that IP before using browser login.
- `BOOTSTRAP_ADMIN_EMAIL` selects the initial administrator account. The
  separate `ADMIN_USER_IDS` setting is for additional trusted Super Admin IDs.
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
