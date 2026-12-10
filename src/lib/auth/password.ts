import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { prisma } from "../db";
import {
  AuthError,
  PASSWORD_LOCKOUT_MS,
  PASSWORD_MAX_ATTEMPTS,
  PASSWORD_MIN_LENGTH,
  isAllowed,
} from "./config";
import { createSession } from "./session";

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_KEYLEN = 64;

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
const normalize = (email: string) => email.trim().toLowerCase();
const EMAIL_RE = /^[^\s@*]+@[^\s@*]+\.[^\s@*]{2,}$/;
const lockSettingKey = (email: string) => `auth:pwd-lock:${sha256(normalize(email))}`;

interface StoredUserEntry {
  passwordHash: string;
  updatedAt: string;
}

interface AuthUsersFile {
  version: 1;
  users: Record<string, StoredUserEntry>;
}

interface LockState {
  attempts: number;
  windowStartMs: number;
  lockedUntilMs: number;
}

export function resolveAuthUsersFilePath(): string {
  const custom = process.env.BOOKREEL_AUTH_USERS_FILE?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "auth-users.json");
}

export async function hashPassword(secret: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = (await scryptAsync(secret, salt, SCRYPT_KEYLEN)) as Buffer;
  return `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;
}

export async function verifyPasswordHash(secret: string, stored: string): Promise<boolean> {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  if (salt.length !== 16 || expected.length !== SCRYPT_KEYLEN) return false;
  const derived = (await scryptAsync(secret, salt, SCRYPT_KEYLEN)) as Buffer;
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

async function writeUsersStoreAtomic(filePath: string, doc: AuthUsersFile): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, `${JSON.stringify(doc, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await fs.rename(tmp, filePath);
}

async function readOrSeedUsersStore(): Promise<AuthUsersFile> {
  const filePath = resolveAuthUsersFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<AuthUsersFile>;
    if (parsed && typeof parsed.users === "object" && parsed.users !== null) {
      return { version: 1, users: { ...parsed.users } };
    }
  } catch {
    // Seed initial file below if AUTH_INITIAL_PASSWORD is provided in gitignored env
  }

  const initPass = process.env.AUTH_INITIAL_PASSWORD?.trim();
  const users: Record<string, StoredUserEntry> = {};
  if (initPass && initPass.length >= PASSWORD_MIN_LENGTH) {
    const now = new Date().toISOString();
    for (const email of ["vims2023@gmail.com", "01day01k@gmail.com"]) {
      users[email] = {
        passwordHash: await hashPassword(initPass),
        updatedAt: now,
      };
    }
    const seeded: AuthUsersFile = { version: 1, users };
    await writeUsersStoreAtomic(filePath, seeded);
    return seeded;
  }

  return { version: 1, users };
}

async function readLockState(email: string): Promise<LockState> {
  const row = await prisma.setting.findUnique({ where: { key: lockSettingKey(email) } });
  if (!row?.value) {
    return { attempts: 0, windowStartMs: Date.now(), lockedUntilMs: 0 };
  }
  try {
    const parsed = JSON.parse(row.value) as Partial<LockState>;
    const now = Date.now();
    if (
      typeof parsed.windowStartMs === "number" &&
      now - parsed.windowStartMs > PASSWORD_LOCKOUT_MS &&
      (parsed.lockedUntilMs ?? 0) <= now
    ) {
      return { attempts: 0, windowStartMs: now, lockedUntilMs: 0 };
    }
    return {
      attempts: Number(parsed.attempts ?? 0),
      windowStartMs: Number(parsed.windowStartMs ?? now),
      lockedUntilMs: Number(parsed.lockedUntilMs ?? 0),
    };
  } catch {
    return { attempts: 0, windowStartMs: Date.now(), lockedUntilMs: 0 };
  }
}

async function recordFailedPasswordAttempt(email: string, current: LockState): Promise<number> {
  const now = Date.now();
  const attempts = current.attempts + 1;
  const lockedUntilMs = attempts >= PASSWORD_MAX_ATTEMPTS ? now + PASSWORD_LOCKOUT_MS : 0;
  const next: LockState = {
    attempts,
    windowStartMs: current.attempts === 0 ? now : current.windowStartMs,
    lockedUntilMs,
  };
  const key = lockSettingKey(email);
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return Math.max(0, PASSWORD_MAX_ATTEMPTS - attempts);
}

export async function clearPasswordLockout(rawEmail: string): Promise<void> {
  const email = normalize(rawEmail);
  await prisma.setting.deleteMany({ where: { key: lockSettingKey(email) } });
}

export async function hasPasswordForEmail(rawEmail: string): Promise<boolean> {
  const email = normalize(rawEmail);
  if (!isAllowed(email)) return false;
  const store = await readOrSeedUsersStore();
  return Boolean(store.users[email]?.passwordHash?.startsWith("scrypt:"));
}

export async function setPasswordForEmail(
  rawEmail: string,
  newPassword: string,
  opts?: { currentPassword?: string },
): Promise<void> {
  const email = normalize(rawEmail);
  if (!EMAIL_RE.test(email) || !isAllowed(email)) {
    throw new AuthError("Access denied. This email is not authorized for BookReel.", 403);
  }
  const cleanNew = newPassword.trim();
  if (cleanNew.length < PASSWORD_MIN_LENGTH) {
    throw new AuthError(`New password must be at least ${PASSWORD_MIN_LENGTH} characters.`, 400);
  }

  const store = await readOrSeedUsersStore();
  if (typeof opts?.currentPassword === "string" && opts.currentPassword.length > 0) {
    const existing = store.users[email]?.passwordHash;
    if (!existing || !(await verifyPasswordHash(opts.currentPassword.trim(), existing))) {
      throw new AuthError("Current password is incorrect.", 401);
    }
  }

  const hashed = await hashPassword(cleanNew);
  store.users[email] = {
    passwordHash: hashed,
    updatedAt: new Date().toISOString(),
  };
  await writeUsersStoreAtomic(resolveAuthUsersFilePath(), store);
  await clearPasswordLockout(email);
}

export async function verifyPasswordAndSignIn(
  rawEmail: string,
  rawPassword: string,
  opts?: { createSessionCookie?: boolean },
) {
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

  const password = rawPassword.trim();
  if (!password) {
    throw new AuthError(
      "Enter your password, or click 'Generate OTP (Login via Email)' below.",
      400,
    );
  }

  const lock = await readLockState(email);
  if (lock.lockedUntilMs > Date.now()) {
    const mins = Math.max(1, Math.ceil((lock.lockedUntilMs - Date.now()) / 60_000));
    throw new AuthError(
      `Too many wrong password attempts. Use 'Generate OTP (Login via Email)' below, or wait ${mins} min.`,
      429,
    );
  }

  const store = await readOrSeedUsersStore();
  const entry = store.users[email];
  if (!entry?.passwordHash) {
    throw new AuthError(
      "No password is configured for this account. Use 'Generate OTP (Login via Email)' below.",
      400,
    );
  }

  const matched = await verifyPasswordHash(password, entry.passwordHash);
  if (!matched) {
    const left = await recordFailedPasswordAttempt(email, lock);
    throw new AuthError(
      left > 0
        ? `Invalid password. ${left} ${left === 1 ? "attempt" : "attempts"} remaining.`
        : "Too many wrong password attempts. Use 'Generate OTP (Login via Email)' below.",
      401,
    );
  }

  await clearPasswordLockout(email);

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
