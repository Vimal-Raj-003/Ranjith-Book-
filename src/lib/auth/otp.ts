import crypto from "node:crypto";
import { prisma } from "../db";
import { mailDeliveryConfigured, sendLoginCode } from "./mailer";
import {
  AuthError,
  CODE_TTL_MS,
  MAX_ATTEMPTS,
  PASSWORD_MIN_LENGTH,
  isAllowed,
  isBrevoKeyPlaceholder,
  isDevLoginEnabled,
} from "./config";
import {
  clearPasswordLockout,
  hashPassword,
  setPasswordForEmail,
  verifyPasswordHash,
} from "./password";
import { createSession, purgeExpired } from "./session";

export { AuthError };

const normalize = (email: string) => email.trim().toLowerCase();
const EMAIL_RE = /^[^\s@*]+@[^\s@*]+\.[^\s@*]{2,}$/;

/** Six digits, drawn from a CSPRNG (`crypto.randomInt`) rather than `Math.random`. */
function newCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * Issue a 6-digit one-time OTP (5-minute expiry, salted scrypt hash, max 5 attempts)
 * and email it to the allowlisted address via Gmail SMTP (or `OTP_WEBHOOK_URL` fallback).
 */
export async function requestCode(rawEmail: string) {
  const email = normalize(rawEmail);
  if (!EMAIL_RE.test(email)) {
    throw new AuthError("Enter a valid email address.", 400);
  }
  if (!isAllowed(email)) {
    throw new AuthError(
      "Access denied. This email address is not authorized to access BookReel.",
      403,
    );
  }

  const canDeliver = mailDeliveryConfigured();
  const devReveal = isDevLoginEnabled();
  const devBypass = !canDeliver && devReveal;
  if (!canDeliver && !devBypass) {
    throw new AuthError(
      isBrevoKeyPlaceholder()
        ? "BREVO_API_KEY in .env.local is still set to [PASTE_YOUR_BREVO_XKEYSIB_KEY_HERE]. Paste your real xkeysib-... key."
        : "Email OTP delivery is not configured on this server yet. Set BREVO_API_KEY in .env.local.",
      503,
    );
  }

  await purgeExpired();

  // Rate limit per address: at most 4 OTP requests within the 5-minute TTL window.
  const recent = await prisma.loginCode.count({
    where: { email, createdAt: { gt: new Date(Date.now() - CODE_TTL_MS) } },
  });
  if (recent >= 4) {
    throw new AuthError("Too many OTP requests. Wait a couple of minutes and try again.", 429);
  }

  const code = newCode();
  const scryptCodeHash = await hashPassword(code);
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  const expiresInSec = Math.round(CODE_TTL_MS / 1000);

  await prisma.loginCode.deleteMany({ where: { email } });
  await prisma.loginCode.create({
    data: { email, codeHash: scryptCodeHash, expiresAt },
  });

  if (devBypass) {
    return {
      email,
      expiresInSec,
      dev: true,
      devCode: code,
    };
  }

  try {
    await sendLoginCode(email, code);
  } catch (err) {
    // Roll back unsendable code so a transient network hiccup doesn't lock out retries.
    await prisma.loginCode.deleteMany({ where: { email } }).catch(() => {});
    throw new AuthError(
      `Failed to send OTP email: ${err instanceof Error ? err.message : String(err)}`,
      502,
    );
  }

  if (devReveal) {
    return {
      email,
      expiresInSec,
      dev: true,
      devCode: code,
    };
  }

  return { email, expiresInSec };
}

/**
 * Verify the 6-digit scrypt-hashed OTP (5-minute expiry, max 5 atomic attempts),
 * delete it immediately after use, and issue a 7-day HMAC-SHA256 session cookie.
 */
export async function verifyCode(
  rawEmail: string,
  rawCode: string,
  opts?: { newPassword?: string; createSessionCookie?: boolean },
) {
  const email = normalize(rawEmail);
  if (!EMAIL_RE.test(email) || !isAllowed(email)) {
    throw new AuthError(
      "Access denied. This email address is not authorized to access BookReel.",
      403,
    );
  }

  const desiredPassword = opts?.newPassword?.trim() ?? "";
  if (desiredPassword.length > 0 && desiredPassword.length < PASSWORD_MIN_LENGTH) {
    throw new AuthError(
      `New password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
      400,
    );
  }

  const code = rawCode.replace(/\D/g, "");
  if (code.length !== 6) {
    throw new AuthError("Enter the 6-digit OTP sent to your email.", 400);
  }

  const record = await prisma.loginCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  });
  if (!record) {
    throw new AuthError("Request a new OTP — no active code exists for this email.", 400);
  }
  if (record.expiresAt < new Date()) {
    await prisma.loginCode.deleteMany({ where: { email } });
    throw new AuthError("That OTP expired (5-minute limit). Click Generate OTP for a new one.", 400);
  }

  const claimed = await prisma.loginCode.updateMany({
    where: { id: record.id, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (claimed.count === 0) {
    await prisma.loginCode.deleteMany({ where: { email } });
    throw new AuthError("Too many wrong OTP attempts (max 5). Generate a new OTP.", 429);
  }

  const matched = await verifyPasswordHash(code, record.codeHash);
  if (!matched) {
    const left = MAX_ATTEMPTS - record.attempts - 1;
    if (left <= 0) {
      await prisma.loginCode.deleteMany({ where: { email } });
      throw new AuthError("Too many wrong OTP attempts. Generate a new OTP.", 429);
    }
    throw new AuthError(
      `Invalid OTP. ${left} ${left === 1 ? "attempt" : "attempts"} remaining.`,
      401,
    );
  }

  // Delete OTP immediately after single use.
  await prisma.loginCode.deleteMany({ where: { email } });
  await clearPasswordLockout(email);

  if (desiredPassword.length >= PASSWORD_MIN_LENGTH) {
    await setPasswordForEmail(email, desiredPassword);
  }

  const user = await prisma.user.upsert({
    where: { email },
    create: { email },
    update: { lastSeenAt: new Date() },
  });

  if (opts?.createSessionCookie !== false) {
    await createSession(user.id, user.email);
  }

  return { id: user.id, email: user.email, name: user.name };
}
