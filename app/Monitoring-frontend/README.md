# LogSight frontend

This directory contains the React, TypeScript, and Vite frontend for LogSight.

## Development

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

The development server runs at `http://localhost:5173` and proxies `/api` and
`/socket.io` to `http://localhost:3000`.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite with hot reload |
| `npm run build` | Type-check and build the production bundle |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest tests |
| `npm run preview` | Preview the production bundle locally |

## Configuration

`VITE_API_URL` is available for deployments that need an explicit API origin,
although the current API client uses same-origin `/api` requests. During local
development, Vite proxies `/api` and `/socket.io`.

The production image uses Nginx. It serves the SPA and proxies API and
Socket.IO traffic to the `backend:3000` service.

See the [project README](../../README.md) and
[frontend documentation](../../doc/doc_ui/README.md) for complete setup and
feature details.
