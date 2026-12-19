# Frappe CRM: Next.js frontend

The Next.js replacement for `frontend/` (Vue), being built alongside it. Frappe
stays the backend and the only source of truth: this app holds no business logic
and calls Frappe's whitelisted methods directly from the browser, on the same
origin. See `docs/MIGRATION_PLAN.md` and `docs/ARCHITECTURE_DECISIONS.md`.

Served under `/crm-next` during the migration; pages not migrated yet link to the
Vue app at `/crm`.

## Develop

Needs a running Frappe bench with CRM installed (`bench start`, port 8000).

```bash
cp .env.example .env.local   # then check the values
yarn install
yarn dev                     # http://localhost:3000/crm-next
```

`yarn dev` forwards `/api`, `/login`, `/files` and friends to `FRAPPE_DEV_URL`, so
log in through http://localhost:3000/login. With Docker:
`docker compose --profile next up` from `docker/`. That backend runs this repo's last commit.

## Checks

```bash
yarn lint
yarn typecheck
yarn test:run
yarn build
```

## Layout

| Path | What |
|---|---|
| `src/app/(crm)/` | Logged-in pages. The layout loads boot data per request |
| `src/lib/frappe/` | API client (browser and server), errors, uploads, query hooks |
| `src/lib/boot/`, `src/lib/auth/` | Boot data and session helpers |
| `src/lib/socket/` | One shared socket.io connection, doc subscriptions |
| `src/lib/i18n/` | `__()` translations |
| `src/lib/fields/` | Field logic ported from the Vue app (`depends_on`, mandatory) |
| `src/styles/theme.css` | The app's own theme: colours and radius, light and dark. Doesn't use frappe-ui |
| `tests/unit/` | Vitest. `tests/unit/fields/` are the Vue app's own tests |

## Rules

- Never cache per-user data: no `'use cache'` on anything that reads the session.
- Never put session cookies or tokens in `localStorage`.
- Permission checks in the UI are for display only; Frappe enforces access.
