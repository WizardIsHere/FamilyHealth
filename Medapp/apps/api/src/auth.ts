import { Router } from "express";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import jwt from "jsonwebtoken";
import {
  RegisterInput,
  LoginInput,
  RefreshInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from "@familyhealth/shared";
import { prisma } from "./db.js";
import { rateLimit, failureLimit } from "./lib/ratelimit.js";
import { sendEmail } from "./lib/mail.js";

// Fail closed: a forgeable token secret must never reach production.
function loadSecret(): string {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set to a random string of at least 32 characters");
  }
  console.warn("JWT_SECRET not set (or too short): using a random per-process secret, sessions reset on restart");
  return randomBytes(32).toString("hex");
}
const JWT_SECRET = loadSecret();
const ACCESS_TTL = "15m";
const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;

const scryptAsync = promisify(scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await scryptAsync(password, salt, 64)).toString("hex");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = await scryptAsync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Compared against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = await hashPassword("not-a-real-password");

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { algorithm: "HS256", expiresIn: ACCESS_TTL });
}

export function verifyAccessToken(token: string): string | null {
  try {
    return (jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as { sub: string }).sub;
  } catch {
    return null;
  }
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

async function issueTokens(user: { id: string; email: string; name: string }) {
  const refreshToken = randomBytes(48).toString("base64url");
  await prisma.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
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

// 20 requests / 15 min per IP across auth routes, plus 8 wrong passwords / 15 min per email.
const authLimiter = rateLimit({ name: "auth-ip", windowMs: 15 * 60 * 1000, max: 20 });
const loginFailures = failureLimit({ name: "login-email", windowMs: 15 * 60 * 1000, max: 8 });
authRouter.use(authLimiter);

authRouter.post("/register", async (req, res) => {
  const input = RegisterInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const email = input.data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } }))
    return res.status(409).json({ error: "An account with this email already exists" });
  const user = await prisma.user.create({
    data: { email, name: input.data.name, passwordHash: await hashPassword(input.data.password) },
  });
  res.status(201).json(await issueTokens(user));
});

authRouter.post("/login", async (req, res) => {
  const input = LoginInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const email = input.data.email.toLowerCase();
  if (await loginFailures.blocked(email, res)) return;
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await verifyPassword(input.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    await loginFailures.fail(email);
    return res.status(401).json({ error: "Incorrect email or password" });
  }
  res.json(await issueTokens(user));
});

authRouter.post("/refresh", async (req, res) => {
  const input = RefreshInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Refresh token required" });
  const tokenHash = sha256(input.data.refreshToken);
  // Atomic rotate: only one concurrent caller can delete (and thus redeem) the token.
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!stored || stored.expiresAt < new Date())
    return res.status(401).json({ error: "Session expired, please log in again" });
  const { count } = await prisma.refreshToken.deleteMany({ where: { tokenHash } });
  if (count === 0) return res.status(401).json({ error: "Session expired, please log in again" });
  res.json(await issueTokens(stored.user));
});

// Revokes the refresh token server-side. Always 204 so it can't be used to probe tokens.
authRouter.post("/logout", async (req, res) => {
  const input = RefreshInput.safeParse(req.body);
  if (input.success) await prisma.refreshToken.deleteMany({ where: { tokenHash: sha256(input.data.refreshToken) } });
  res.status(204).end();
});

// Same response whether or not the email exists.
authRouter.post("/forgot", async (req, res) => {
  const input = ForgotPasswordInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Enter a valid email" });
  const user = await prisma.user.findUnique({ where: { email: input.data.email.toLowerCase() } });
  if (user) {
    const token = randomBytes(32).toString("base64url");
    await prisma.passwordReset.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
    });
    const base = process.env.APP_RESET_URL ?? "familyhealth://reset-password";
    sendEmail(
      user.email,
      "Reset your FamilyHealth password",
      `Use this link within 30 minutes to reset your password:\n${base}?token=${token}\n\nIf you didn't ask for this, ignore this email.`
    ).catch((err) => console.error("reset email failed", err));
  }
  res.json({ ok: true });
});

authRouter.post("/reset", async (req, res) => {
  const input = ResetPasswordInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const tokenHash = sha256(input.data.token);
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date())
    return res.status(400).json({ error: "This reset link is invalid or has expired" });
  const passwordHash = await hashPassword(input.data.password);
  const claimed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: new Date() } });
    if (count === 0) return false;
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await tx.refreshToken.deleteMany({ where: { userId: reset.userId } }); // sign out everywhere
    return true;
  });
  if (!claimed) return res.status(400).json({ error: "This reset link is invalid or has expired" });
  res.json({ ok: true });
});
