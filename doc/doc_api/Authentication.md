# Authentication and Authorization

## Overview

The monitoring backend uses Better Auth with MongoDB persistence. Auth routes are
mounted under:

```text
http://localhost:3000/api/auth
```

The implementation is in
[src/Auth/auth.js](../../app/monitoring-backend/src/Auth/auth.js), and the Better
Auth handler is mounted in
[src/server.js](../../app/monitoring-backend/src/server.js).

The current configuration provides:

- Email/password authentication.
- A minimum password length of eight characters.
- Email verification disabled for local development.
- MongoDB-backed users, accounts, sessions, and verification records.
- `analyst` as the default role.
- `admin` for administrator access.
- `superadmin` for the trusted bootstrap account and elevated access.
- Better Auth admin endpoints protected by `admin` or trusted Super Admin access.
- Startup migration from legacy `user`/`devops` to `analyst` and
  `administrator` to `admin`; the configured bootstrap account is promoted
  from `admin` to `superadmin`. Users with no role receive `analyst`.

## API documentation

Better Auth provides native API documentation for all dynamically mounted auth,
admin, session, and two-factor routes.

| URL | Purpose |
|---|---|
| `http://localhost:3000/api/auth/reference` | Interactive Better Auth API reference |
| `http://localhost:3000/api/auth/open-api/generate-schema` | Generated Better Auth OpenAPI JSON |

The Express Swagger UI is available separately at:

```text
http://localhost:3000/api-docs
```

It documents the custom backend APIs, including log files, search history,
notifications, and dashboard endpoints. Better Auth routes are documented
through its native OpenAPI plugin rather than `swagger-autogen` because those
endpoints are mounted dynamically.

## Postman setup

Create a Postman environment with:

```text
baseUrl = http://localhost:3000
frontendOrigin = http://localhost:5173
```

For every request with a JSON body, add:

```http
Content-Type: application/json
Origin: http://localhost:5173
```

The `Origin` header is required by Better Auth's CSRF protection. Do not disable
CSRF protection to work around a missing header.

Enable Postman's cookie jar. A successful sign-in stores the session cookie, which
Postman must send with subsequent authenticated requests.

## Email/password endpoints

### Sign up

```http
POST {{baseUrl}}/api/auth/sign-up/email
```

```json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "Password123!"
}
```

New users receive the `analyst` role.

### Sign in

```http
POST {{baseUrl}}/api/auth/sign-in/email
```

```json
{
  "email": "test@example.com",
  "password": "Password123!",
  "rememberMe": true
}
```

The response sets the Better Auth session cookie.

### Get the current session

```http
GET {{baseUrl}}/api/auth/get-session
```

No body. The request must include the session cookie.

### Sign out

```http
POST {{baseUrl}}/api/auth/sign-out
```

No body. The request must include the session cookie.

### Update the current user

```http
POST {{baseUrl}}/api/auth/update-user
```

```json
{
  "name": "Updated Test User"
}
```

### Change password

```http
POST {{baseUrl}}/api/auth/change-password
```

```json
{
  "currentPassword": "Password123!",
  "newPassword": "NewPassword123!",
  "revokeOtherSessions": true
}
```

After a successful password change, Better Auth's after-hook creates a
`PASSWORD_CHANGED` in-app notification for the authenticated account. This is
not an email notification; see [NotificationRoutes.md](NotificationRoutes.md).

### Request a password reset

```http
POST {{baseUrl}}/api/auth/request-password-reset
```

```json
{
  "email": "test@example.com",
  "redirectTo": "http://localhost:5173"
}
```

Reset-email delivery uses Nodemailer. Configure `SMTP_HOST` and `SMTP_FROM`;
`SMTP_USER` and `SMTP_PASSWORD` must either both be set or both be omitted.
`SMTP_PORT` defaults to `587`. Without the required SMTP configuration, reset
email delivery fails rather than silently succeeding.

### Reset a password

```http
POST {{baseUrl}}/api/auth/reset-password
```

```json
{
  "token": "RESET_TOKEN",
  "newPassword": "NewPassword123!"
}
```

### Session management

All of these require the current session cookie:

```http
GET  {{baseUrl}}/api/auth/list-sessions
POST {{baseUrl}}/api/auth/revoke-sessions
POST {{baseUrl}}/api/auth/revoke-other-sessions
```

To revoke one session:

```http
POST {{baseUrl}}/api/auth/revoke-session
```

```json
{
  "token": "SESSION_TOKEN"
}
```

## Roles and admin endpoints

The admin plugin uses:

| Role | Meaning |
|---|---|
| `analyst` | Default role for LogSight accounts |
| `admin` | Can create Analyst accounts |
| `superadmin` | Trusted bootstrap role; can create Admin accounts and reissue temporary credentials |

Existing `user` and `devops` roles are migrated to `analyst`, and existing
`administrator` roles are migrated to `admin` when the backend starts.
The configured bootstrap account is promoted to `superadmin` on startup.

### Bootstrap the Super Admin

The backend creates the configured Super Admin when it starts, generates a
cryptographically random temporary password, and emails it through SMTP.
Configure these values and SMTP delivery before starting:

```text
BOOTSTRAP_ADMIN_EMAIL=admin@example.com
BOOTSTRAP_ADMIN_NAME=Super Admin
```

The generated password is emailed and must be changed at first sign-in.
Existing configured bootstrap accounts with the legacy `admin` role are
promoted to `superadmin` without resetting a password that has already been changed.
`ADMIN_USER_IDS` can list additional trusted Super Admin IDs. Direct Better
Auth role assignment and account-creation endpoints are blocked; use the
protected `/api/admin/users` account-management endpoints instead.

### Other admin routes

These routes are provided by Better Auth's admin plugin and require an
administrator session unless stated otherwise:

```text
GET  /api/auth/admin/get-user?id=USER_ID
POST /api/auth/admin/create-user
POST /api/auth/admin/update-user
GET  /api/auth/admin/list-users
GET  /api/auth/admin/list-user-sessions
POST /api/auth/admin/ban-user
POST /api/auth/admin/unban-user
POST /api/auth/admin/impersonate-user
POST /api/auth/admin/stop-impersonating
POST /api/auth/admin/revoke-user-session
POST /api/auth/admin/revoke-user-sessions
POST /api/auth/admin/remove-user
POST /api/auth/admin/set-user-password
```

Create an account as an administrator:

```http
POST {{baseUrl}}/api/auth/admin/create-user
```

```json
{
  "name": "Managed User",
  "email": "managed@example.com",
  "password": "Password123!",
  "role": "analyst"
}
```

The exact request fields for ban, impersonation, session revocation, and user
updates should be sent according to the route being used. All admin routes use
the same session cookie and `Origin` header requirements.

## Important limitations

- No OAuth providers are configured.
- SMTP is used for password-reset email only when configured; password-change
  and two-factor security notifications are in-app only.
- The custom API middleware authenticates sessions but does not apply
  role-based authorization to application routes.
- `JWT_SECRET` and `JWT_EXPIRES_IN` are legacy variables and are not used by
  Better Auth.

## Session authentication for custom API routes

The backend's
[AuthMiddleware.js](../../app/monitoring-backend/src/middleware/AuthMiddleware.js)
converts the incoming Express request headers to the format expected by
Better Auth and calls `auth.api.getSession()`. On success, the middleware
attaches the authenticated user to `req.user` and the session to
`req.authSession`; if there is no valid session, the protected route returns
`401 Unauthorized`.

The middleware is initialized with the Better Auth instance and
`fromNodeHeaders` in [src/server.js](../../app/monitoring-backend/src/server.js).
The frontend Axios instance sends the Better Auth cookie using
`withCredentials: true`. It does not send the session as a Bearer token.

The following custom API route groups currently use this middleware:

- `/health`;
- `/api/dashboard/*`;
- `/api/logs/preview` and `/api/logs/upload`;
- `/api/logs`, `/api/logs/:id/status`, `/api/logs/:id/download`, and
  `/api/logs/:id`;
- `/api/logs/search` and `/api/logs/search/export`;
- `/api/logs/search-history/*`;
- `/api/notifications/*`.

**Exception:** `GET /api/logs/stream` currently does not use the middleware.
This is a current implementation gap; do not assume all custom endpoints are
protected. The notification Socket.IO handshake separately validates the
Better Auth session. The session middleware authenticates users but does not
enforce application roles on these custom route groups.

The `sessionActive=true` cookie used by the React app is only a client-side
navigation marker. It is not a Better Auth credential and does not authorize API
requests.
