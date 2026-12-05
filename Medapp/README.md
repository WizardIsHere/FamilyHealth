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

After pulling, run `npx prisma migrate deploy -w apps/api` (adds timezone, member-linked invites, password resets).

## Tests

```sh
npm run typecheck -w apps/api
npm run test:unit -w apps/api    # pure logic: flags, timezones, rate limiter, file sniffing
npm test -w apps/mobile          # avatar mapping
npm test -w apps/api             # end-to-end smoke (needs API + DB running)
```
