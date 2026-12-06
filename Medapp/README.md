# FamilyHealth

See PLAN.md for the full design. Monorepo: `apps/api` (Express + Prisma), `apps/mobile` (Expo), `packages/shared` (zod schemas).

## Run

```sh
npm install                      # once, from repo root
# start PostgreSQL (e.g. `brew services start postgresql@17` on macOS, `sudo systemctl start postgresql` on Linux)

npm run api                      # API on :4000
npm run mobile                   # Expo dev server (press i for iOS simulator)

npm test -w apps/api             # API smoke test (needs API running)
```

On a physical phone, point the app at your Mac's LAN IP:
`EXPO_PUBLIC_API_URL=http://<your-ip>:4000 npm run mobile`

## Configuration (apps/api)

| Env var | Notes |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `JWT_SECRET` | **Required in production**, 32+ random chars. Dev falls back to a random per-process secret |
| `GEMINI_API_KEY` | Lab report extraction/summary (free tier: sample reports only, never real data) |
| `CORS_ORIGINS` | Comma-separated allowed web origins. Unset = allow all (dev only) |
| `TRUST_PROXY` | Number of reverse proxies in front of the API (for correct per-IP rate limits) |
| `MAIL_WEBHOOK_URL` | Password-reset email relay. Unset = reset links are logged to the console |
| `APP_RESET_URL` | Link base used in reset emails (default `familyhealth://reset-password`) |
| `CRON_SECRET` | Guards `GET /cron/daily` (Vercel Cron sends it as a Bearer token) |
| `DEMO_MODE` | `1` for a public demo: the daily job wipes the database and re-seeds the sample family, report uploads are refused |

After pulling, run `npx prisma migrate deploy -w apps/api` (adds timezone, member-linked invites, password resets).

## Deploy (Vercel)

Two Vercel projects from this repo, both with "Include files outside the root directory" on:

- **API**, root `Medapp/apps/api`. `vercel.json` installs the workspace, runs `prisma generate` and `prisma migrate deploy`, and schedules `/cron/daily`. Needs a Postgres store (e.g. Neon from the Vercel Marketplace, which sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`), plus `JWT_SECRET`, `CRON_SECRET`, `CORS_ORIGINS` (the web URL) and `TRUST_PROXY=1`. On Vercel the in-process timers are off; the daily job runs the dose and vaccine checks instead.
- **Web**, root `Medapp/apps/mobile`. `vercel.json` runs `expo export --platform web` and serves `dist` as a single-page app. Set `EXPO_PUBLIC_API_URL` to the API URL; `EXPO_PUBLIC_DEMO=1` adds a one-tap demo sign-in and hides report upload.

Seed a fresh database by calling the daily job once: `curl -H "Authorization: Bearer $CRON_SECRET" https://<api>/cron/daily` (with `DEMO_MODE=1`), or run `npm run seed -w apps/api` against it.

## Tests

```sh
npm run typecheck -w apps/api
npm run test:unit -w apps/api    # pure logic: flags, timezones, rate limiter, file sniffing
npm test -w apps/mobile          # avatar mapping
npm test -w apps/api             # end-to-end smoke (needs API + DB running)
```
