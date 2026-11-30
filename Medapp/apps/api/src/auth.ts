import { Router } from "express";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { RegisterInput, LoginInput, RefreshInput } from "@familyhealth/shared";
import { prisma } from "./db.js";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";
const ACCESS_TTL = "15m";
const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, "hex"));
}

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: ACCESS_TTL });
}

export function verifyAccessToken(token: string): string | null {
  try {
    return (jwt.verify(token, JWT_SECRET) as { sub: string }).sub;
  } catch {
    return null;
  }
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

async function issueTokens(user: { id: string; email: string; name: string }) {
  const refreshToken = randomBytes(48).toString("base64url");
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });
  return {
    accessToken: signAccessToken(user.id),
    refreshToken,
    user: { id: user.id, email: user.email, name: user.name },
  };
}

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const input = RegisterInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const email = input.data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } }))
    return res.status(409).json({ error: "An account with this email already exists" });
  const user = await prisma.user.create({
    data: { email, name: input.data.name, passwordHash: hashPassword(input.data.password) },
  });
  res.status(201).json(await issueTokens(user));
});

authRouter.post("/login", async (req, res) => {
  const input = LoginInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const user = await prisma.user.findUnique({ where: { email: input.data.email.toLowerCase() } });
  if (!user || !verifyPassword(input.data.password, user.passwordHash))
    return res.status(401).json({ error: "Incorrect email or password" });
  res.json(await issueTokens(user));
});

authRouter.post("/refresh", async (req, res) => {
  const input = RefreshInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Refresh token required" });
  const tokenHash = sha256(input.data.refreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!stored || stored.expiresAt < new Date())
    return res.status(401).json({ error: "Session expired, please log in again" });
  await prisma.refreshToken.delete({ where: { tokenHash } }); // rotate
  res.json(await issueTokens(stored.user));
});
