import { defineConfig } from "prisma/config";

// Prisma 7 drops the `prisma` block in package.json; this file replaces it.
// Note: with a config file Prisma no longer reads .env on its own, so the database
// URL comes from the environment (Vercel sets it; locally export DATABASE_URL).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
});
