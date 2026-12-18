# Secrets and configuration

## Kubernetes configuration

Non-secret runtime settings belong in `infra/backend/configmap.yaml`.
Sensitive values belong in `infra/secrets.yaml`, created from
`scripts/secrets.example.yaml`.

The secret includes:

- MongoDB root username and password
- MongoDB connection URI
- Redis password and Redis URI
- Better Auth secret
- SMTP username and password

The checked-in Secret example contains placeholders and must not be applied
directly.

## Required credential actions

- Replace MongoDB and Redis placeholders with unique random values.
- Make the MongoDB URI password match `MONGO_ROOT_PASSWORD`.
- Generate `BETTER_AUTH_SECRET` with a cryptographically secure generator.
- Configure SMTP host, sender, username, and password for account onboarding.
- Set `BOOTSTRAP_ADMIN_EMAIL` to the intended initial Super Admin.

For production, use an external secret manager or sealed-secrets solution.
Do not commit real credentials, temporary passwords, reset tokens, or session
secrets.
