import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "../db";
import { AppError } from "../errors";
import {
  SESSION_COOKIE,
  SESSION_TTL_SEC,
  isAllowed,
  sessionSecret,
} from "./config";
import { signSessionToken, verifySessionToken } from "./token";
import { registerSharedOperator } from "../episodes/visibility";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

/**
 * Issue a 7-day HMAC-SHA256 signed `HttpOnly` session cookie backed by a
 * server-side revocation record in `Session`.
 */
export async function createSession(userId: string, userEmail?: string) {
  let email = userEmail?.trim().toLowerCase();
  if (!email) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    email = u?.email?.trim().toLowerCase() ?? "";
  }
  if (!email || !isAllowed(email)) {
    throw new AppError("forbidden", "This email is not authorized for BookReel.", 403);
  }
  registerSharedOperator(userId, email);

  const sid = crypto.randomBytes(24).toString("base64url");
  const { token, expiresAt } = await signSessionToken(
    { uid: userId, email, sid, ttlSec: SESSION_TTL_SEC },
    sessionSecret(),
  );

  await prisma.session.create({
    data: { tokenHash: sha256(sid), userId, expiresAt },
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.AUTH_COOKIE_SECURE !== "false" && process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SEC,
    expires: expiresAt,
  });
}

/**
 * Cryptographically verifies the HMAC-SHA256 signed session cookie, confirms
 * the session has not been signed out or expired in the DB, and enforces the
 * strict 2-email allowlist (`vims2023@gmail.com` and `01day01k@gmail.com`).
 */
export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const rawToken = jar.get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const verified = await verifySessionToken(rawToken, sessionSecret());
  if (!verified) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(verified.sid) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;

  if (!isAllowed(session.user.email) || session.user.email.toLowerCase() !== verified.email) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  registerSharedOperator(session.user.id, session.user.email);
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) {
    throw new AppError("unauthorized", "Sign in to continue.", 401);
  }
  return user;
}

export async function destroySession() {
  const jar = await cookies();
  const rawToken = jar.get(SESSION_COOKIE)?.value;
  if (rawToken) {
    const verified = await verifySessionToken(rawToken, sessionSecret());
    if (verified) {
      await prisma.session.deleteMany({ where: { tokenHash: sha256(verified.sid) } });
    } else {
      await prisma.session.deleteMany({ where: { tokenHash: sha256(rawToken) } });
    }
  }
  jar.delete(SESSION_COOKIE);
}

export async function purgeExpired() {
  const now = new Date();
  await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.loginCode.deleteMany({ where: { expiresAt: { lt: now } } });
}
