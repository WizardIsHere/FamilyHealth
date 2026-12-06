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
| `CRON_SECRET` | Guards `GET /cron/daily` and `GET /cron/frequent` (sent as a Bearer token) |
| `BLOB_READ_WRITE_TOKEN` / `BLOB_STORE_ID` | A **private** Vercel Blob store for report files; set by Vercel when the store is connected. Unset = files go to `apps/api/uploads/` (dev only: serverless disks are temporary) |
| `DEMO_MODE` | `1` for a public demo: the daily job wipes the database and re-seeds the sample family, report uploads are refused |

After pulling, run `npx prisma migrate deploy -w apps/api` (adds timezone, member-linked invites, password resets, shared rate-limit counters).

## Deploy (Vercel)

Two Vercel projects from this repo, both with "Include files outside the root directory" on:

- **API**, root `Medapp/apps/api`. `vercel.json` installs the workspace, runs `prisma generate` and `prisma migrate deploy`, and schedules `/cron/daily`. Needs a Postgres store (e.g. Neon from the Vercel Marketplace, which sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`), plus `JWT_SECRET`, `CRON_SECRET`, `CORS_ORIGINS` (the web URL) and `TRUST_PROXY=1`, and a private Blob store for report files (`vercel blob create-store <name> --access private`). Rate-limit counters live in Postgres, so every function instance shares them.
- **Web**, root `Medapp/apps/mobile`. `vercel.json` runs `expo export --platform web` and serves `dist` as a single-page app. Set `EXPO_PUBLIC_API_URL` to the API URL; `EXPO_PUBLIC_DEMO=1` adds a one-tap demo sign-in and hides report upload.

On Vercel the in-process timers are off. Scheduled work runs through two protected routes:

- `/cron/daily`: vaccine reminders and housekeeping, plus the demo reset with `DEMO_MODE=1`. Vercel Cron calls it once a day (the free plan's limit).
- `/cron/frequent`: missed-dose alerts, the day-before appointment reminder, and retries of reports stuck mid-analysis. It needs a call **every 5 minutes**. `.github/workflows/scheduler.yml` does this for free once you run `gh secret set CRON_SECRET` and `gh variable set SCHEDULER_URL --body https://<api>`; any other scheduler, or Vercel Cron on a paid plan, works too. Leave it off for a demo on Neon's free tier: a call every 5 minutes keeps the database awake all month.

Dose-time reminders don't need the server: the app schedules them as local notifications on the phone in Member Mode (or a member signed in with their own account), for the next three days.

Seed a fresh database by calling the daily job once: `curl -H "Authorization: Bearer $CRON_SECRET" https://<api>/cron/daily` (with `DEMO_MODE=1`), or run `npm run seed -w apps/api` against it.

## Tests

```sh
npm run typecheck -w apps/api
npm run test:unit -w apps/api    # pure logic: flags, reading ranges, timezones, rate limiter, file sniffing
npm test -w apps/mobile          # dates, avatars, dose wording, reminders, late-dose times, month view, day summary, readings
npm test -w apps/api             # end-to-end smoke (needs API + DB running)
```
