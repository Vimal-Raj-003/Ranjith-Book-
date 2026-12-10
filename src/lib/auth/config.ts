import crypto from "node:crypto";

/**
 * Auth configuration, read from the environment only. Secrets live exclusively
 * in gitignored `.env.local` / server env vars and `data/auth-users.json`.
 */
export interface BrevoConfig {
  apiKey: string;
  senderName: string;
  senderEmail: string;
  endpoint: string;
}

export interface MailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface OtpWebhookConfig {
  url: string;
  secret: string | null;
}

export function isBrevoKeyPlaceholder(raw = process.env.BREVO_API_KEY): boolean {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return false;
  return /PASTE_YOUR_BREVO|YOUR_BREVO|^\[.*PASTE.*\]$|^<.*>$/i.test(trimmed);
}

/**
 * Primary HTTPS OTP delivery configuration via Brevo Transactional Email API
 * (`POST https://api.brevo.com/v3/smtp/email` over HTTPS port 443 — bypasses
 * outbound SMTP 465/587 blocks on cloud sandboxes like InstaBox).
 */
export function brevoConfig(): BrevoConfig | null {
  const raw = (process.env.BREVO_API_KEY ?? "").trim();
  if (!raw || isBrevoKeyPlaceholder(raw)) return null;
  const apiKey = raw.replace(/^\[|\]$/g, "").trim();
  if (!apiKey) return null;

  const senderEmail = process.env.SMTP_USER?.trim() || "vims2023@gmail.com";
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "BookReel Security";
  const endpoint =
    process.env.BREVO_API_ENDPOINT?.trim() || "https://api.brevo.com/v3/smtp/email";

  return { apiKey, senderName, senderEmail, endpoint };
}

/**
 * Optional local SMTP fallback (automatically strips spaces/brackets from `SMTP_PASS`).
 * Not used when `BREVO_API_KEY` is configured so cloud sandboxes never touch 465/587.
 */
export function mailConfig(): MailConfig | null {
  const user = process.env.SMTP_USER?.trim();
  const pass = (process.env.SMTP_PASS ?? "").replace(/[\[\]\s]+/g, "");
  if (!user || !pass) return null;

  const port = Number(process.env.SMTP_PORT ?? 465);
  return {
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port,
    secure: port === 465,
    user,
    pass,
    from: process.env.SMTP_FROM?.trim() || `BookReel Security <${user}>`,
  };
}

/**
 * Optional custom HTTPS webhook fallback (`OTP_WEBHOOK_URL`).
 */
export function otpWebhookConfig(): OtpWebhookConfig | null {
  const url = process.env.OTP_WEBHOOK_URL?.trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const secret = process.env.OTP_WEBHOOK_SECRET?.trim() || null;
  return { url, secret };
}

/**
 * Strict closed allowlist: ONLY these two email addresses may log in or access
 * any page / `/api/*` endpoint. Wildcards (`*`, `*@domain`) are forbidden.
 */
export const STRICT_APPROVED_EMAILS = [
  "vims2023@gmail.com",
  "01day01k@gmail.com",
] as const;

const EXACT_EMAIL_RE = /^[^\s@*]+@[^\s@*]+\.[^\s@*]{2,}$/;

export function allowedEmails(): string[] {
  const raw = process.env.AUTH_ALLOWED_EMAILS?.trim();
  if (raw) {
    const exact = raw
      .split(/[,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => EXACT_EMAIL_RE.test(s));
    if (exact.length > 0) return [...new Set(exact)];
  }
  return [...STRICT_APPROVED_EMAILS];
}

export function isAllowed(email: string): boolean {
  const addr = email.trim().toLowerCase();
  if (!EXACT_EMAIL_RE.test(addr)) return false;
  return allowedEmails().includes(addr);
}

const globalForSecret = globalThis as unknown as { __bookreelFallbackSessionSecret?: string };

export function sessionSecret(): string {
  const configured = process.env.AUTH_SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (!globalForSecret.__bookreelFallbackSessionSecret) {
    globalForSecret.__bookreelFallbackSessionSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForSecret.__bookreelFallbackSessionSecret;
}

export function isDevLoginEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.AUTH_DEV_LOGIN === "1";
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export const SESSION_COOKIE = "bookreel_session";
export const SESSION_DAYS = 7;
export const SESSION_TTL_SEC = SESSION_DAYS * 86_400;
export const CODE_TTL_MS = 5 * 60_000; // 5-minute OTP expiry
export const MAX_ATTEMPTS = 5;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_ATTEMPTS = 5;
export const PASSWORD_LOCKOUT_MS = 15 * 60_000;
