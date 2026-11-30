# FamilyHealth

See PLAN.md for the full design. Monorepo: `apps/api` (Express + Prisma), `apps/mobile` (Expo), `packages/shared` (zod schemas).

## Run

```sh
npm install                      # once, from repo root
brew services start postgresql@17  # if not already running

npm run api                      # API on :4000
npm run mobile                   # Expo dev server (press i for iOS simulator)

npm test -w apps/api             # API smoke test (needs API running)
```

On a physical phone, point the app at your Mac's LAN IP:
`EXPO_PUBLIC_API_URL=http://<your-ip>:4000 npm run mobile`
