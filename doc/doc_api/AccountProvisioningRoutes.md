# Account provisioning API

Account provisioning routes are mounted under `/api/admin/users`. They require
a valid Better Auth session and a trusted application origin.

## Access rules

| Role | Allowed operations |
|---|---|
| `analyst` | None |
| `admin` | List assignable roles and provision Analyst accounts |
| `superadmin` | Provision Analyst/Admin accounts and reissue temporary passwords |

The configured bootstrap account is promoted to `superadmin`. Existing
`administrator` and `admin` accounts are authorized for administrator
operations; only `superadmin` can reissue credentials or assign the `admin`
role.

## List assignable roles

```http
GET /api/admin/users/roles
Origin: http://localhost:5173
```

Success:

```json
{
  "roles": ["analyst", "admin"],
  "canReissueTemporaryPassword": true
}
```

An Admin receives `roles: ["analyst"]` and
`canReissueTemporaryPassword: false`.

## Provision an account

```http
POST /api/admin/users
Origin: http://localhost:5173
Content-Type: application/json

{
  "email": "analyst@example.com",
  "role": "analyst"
}
```

The `role` field is `analyst` or `admin`. Admin accounts cannot assign the
`admin` role.

Success (`201`):

```json
{
  "user": {
    "id": "user-id",
    "email": "analyst@example.com",
    "name": "Analyst",
    "role": "analyst"
  },
  "delivery": "emailed"
}
```

The backend creates a temporary password, stores its expiry according to
`TEMP_PASSWORD_TTL_HOURS`, and emails the credential when SMTP is configured.
The password is never returned by this endpoint.

## Reissue a temporary password

```http
POST /api/admin/users/temporary-password
Origin: http://localhost:5173
Content-Type: application/json

{
  "email": "analyst@example.com"
}
```

Only a Super Admin may call this route. It revokes the target account's existing
sessions and creates a fresh temporary credential.

Success (`200`):

```json
{
  "delivery": "emailed"
}
```

## Error responses

| Status | Meaning |
|---|---|
| `400` | Invalid email or role |
| `401` | Missing or invalid Better Auth session |
| `403` | The role is not permitted or a trusted origin is missing |
| `404` | Reissue target account not found |
| `409` | Account provisioning conflict |
| `500` | Account provisioning or SMTP delivery failure |

SMTP configuration is required for initial credentials, reissued credentials,
and password-reset delivery.
