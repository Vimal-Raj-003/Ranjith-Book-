import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import {
  CODE_TTL_MS,
  brevoConfig,
  isBrevoKeyPlaceholder,
  mailConfig,
  otpWebhookConfig,
  type BrevoConfig,
  type MailConfig,
} from "./config";

const globalForMail = globalThis as unknown as {
  mailer?: Transporter;
  mailerKey?: string;
};

function cacheKey(cfg: MailConfig): string {
  return `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.pass}`;
}

function transport(): { transporter: Transporter; cfg: MailConfig } {
  const cfg = mailConfig();
  if (!cfg) {
    throw new Error(
      "Email delivery is not configured. Set BREVO_API_KEY in .env.local.",
    );
  }
  const key = cacheKey(cfg);
  if (globalForMail.mailer && globalForMail.mailerKey === key) {
    return { transporter: globalForMail.mailer, cfg };
  }

  const t = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 15_000,
  });
  globalForMail.mailer = t;
  globalForMail.mailerKey = key;
  return { transporter: t, cfg };
}

export function mailDeliveryConfigured(): boolean {
  return Boolean(brevoConfig() || otpWebhookConfig() || mailConfig());
}

function codeEmail(code: string) {
  const ttlMin = Math.max(1, Math.round(CODE_TTL_MS / 60_000));
  const spaced = code.split("").join(" ");
  return {
    text: `Your BookReel one-time sign-in OTP is ${code}.\n\nIt expires in ${ttlMin} minutes. If you didn't request it, ignore this email.`,
    html: `<!doctype html>
<div style="font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b0d10;padding:40px 20px">
  <div style="max-width:440px;margin:0 auto;background:#14181d;border:1px solid #232a31;border-radius:14px;padding:32px">
    <div style="font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#7d8794;font-weight:600">BookReel Security</div>
    <h1 style="margin:14px 0 8px;font-size:20px;line-height:1.35;color:#e8edf2;font-weight:650">Your one-time sign-in OTP</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#9aa5b1">Enter this 6-digit OTP to open the BookReel dashboard. It expires in ${ttlMin} minutes.</p>
    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;letter-spacing:.34em;color:#f2b544;background:#0b0d10;border:1px solid #232a31;border-radius:10px;padding:18px;text-align:center;font-weight:650">${spaced}</div>
    <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6b7480">If you didn't request this, ignore this email. Nobody can sign in without this code.</p>
  </div>
</div>`,
  };
}

/**
 * Sends transactional email via Brevo HTTPS API (`POST https://api.brevo.com/v3/smtp/email`,
 * port 443) so outbound SMTP port blocks (465/587) on cloud VMs like InstaBox never fail.
 */
async function deliverViaBrevoHttps(
  cfg: BrevoConfig,
  to: string,
  subject: string,
  body: { text: string; html: string },
): Promise<void> {
  const res = await fetch(cfg.endpoint, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": cfg.apiKey,
    },
    body: JSON.stringify({
      sender: {
        name: cfg.senderName,
        email: cfg.senderEmail,
      },
      to: [{ email: to }],
      subject,
      htmlContent: body.html,
      textContent: body.text,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Brevo HTTPS API error (${res.status}): ${detail.slice(0, 200)}`);
  }
}

async function deliverOtpViaWebhook(
  to: string,
  code: string,
  subject: string,
  body: { text: string; html: string },
): Promise<boolean> {
  const hook = otpWebhookConfig();
  if (!hook) return false;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (hook.secret) {
    headers.Authorization = `Bearer ${hook.secret}`;
  }

  const res = await fetch(hook.url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      to,
      email: to,
      code,
      otp: code,
      subject,
      text: body.text,
      html: body.html,
      expiresInMinutes: Math.max(1, Math.round(CODE_TTL_MS / 60_000)),
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`OTP webhook failed (${res.status}): ${detail.slice(0, 160)}`);
  }
  return true;
}

/**
 * Primary OTP delivery over Brevo HTTPS API (`https://api.brevo.com/v3/smtp/email`, port 443),
 * with optional `OTP_WEBHOOK_URL` or local SMTP fallback when `BREVO_API_KEY` is unset.
 */
export async function sendLoginCode(to: string, code: string) {
  const brevo = brevoConfig();
  const hookCfg = otpWebhookConfig();
  const smtpCfg = mailConfig();

  if (!brevo && !hookCfg && !smtpCfg) {
    if (isBrevoKeyPlaceholder()) {
      throw new Error(
        "BREVO_API_KEY is still set to the placeholder [PASTE_YOUR_BREVO_XKEYSIB_KEY_HERE]. Paste your real xkeysib-... key into .env.local.",
      );
    }
    throw new Error(
      "Email OTP delivery is not configured. Set BREVO_API_KEY in .env.local.",
    );
  }

  const subject = `${code} is your BookReel sign-in OTP`;
  const body = codeEmail(code);

  // 1. Primary path: Brevo HTTPS API (port 443 — works everywhere including InstaBox),
  //    automatically falling back to webhook / Google App Password SMTP if Brevo errors.
  if (brevo) {
    try {
      await deliverViaBrevoHttps(brevo, to, subject, body);
      return;
    } catch (brevoErr) {
      if (!hookCfg && !smtpCfg) throw brevoErr;
      console.warn(
        "[auth mailer] Brevo HTTPS failed, falling back to configured backup transport:",
        brevoErr instanceof Error ? brevoErr.message : String(brevoErr),
      );
    }
  }

  // 2. Optional custom HTTPS webhook
  if (hookCfg) {
    await deliverOtpViaWebhook(to, code, subject, body);
    return;
  }

  // 3. Local-only SMTP fallback when BREVO_API_KEY has not been pasted yet
  if (smtpCfg) {
    const { transporter, cfg } = transport();
    await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      ...body,
    });
  }
}

function scheduleReminderEmail(info: {
  lastScheduledDateFormatted: string;
  followingDateFormatted: string;
  scheduleUrl?: string;
}) {
  const link = info.scheduleUrl || "http://localhost:3000/schedule";
  return {
    text:
      `BookReel Schedule Reminder\n\n` +
      `Your videos are scheduled up to ${info.lastScheduledDateFormatted}, and no videos are scheduled for ${info.followingDateFormatted}.\n\n` +
      `Upload and schedule videos for ${info.followingDateFormatted} so your daily publishing stays on track:\n${link}`,
    html: `<!doctype html>
<div style="font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b0d10;padding:40px 20px">
  <div style="max-width:480px;margin:0 auto;background:#14181d;border:1px solid #232a31;border-radius:14px;padding:32px">
    <div style="font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#f2b544;font-weight:600">BookReel · Schedule Reminder</div>
    <h1 style="margin:14px 0 10px;font-size:20px;line-height:1.35;color:#e8edf2;font-weight:650">Schedule videos for ${info.followingDateFormatted}</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#9aa5b1">Your existing video schedule ends today (<strong style="color:#e8edf2">${info.lastScheduledDateFormatted}</strong>), and you haven't scheduled any videos for <strong style="color:#f2b544">${info.followingDateFormatted}</strong>.</p>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.65;color:#9aa5b1">Upload and schedule videos for tomorrow so your publishing queue continues without a gap.</p>
    <a href="${link}" style="display:inline-block;background:#f2b544;color:#0b0d10;text-decoration:none;font-weight:650;font-size:14px;padding:12px 20px;border-radius:10px">Open Weekly Schedule</a>
    <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#6b7480">You received this reminder because Schedule Reminder is turned On in BookReel.</p>
  </div>
</div>`,
  };
}

export async function sendScheduleReminderEmail(
  to: string,
  info: {
    lastScheduledDateFormatted: string;
    followingDateFormatted: string;
    scheduleUrl?: string;
  },
): Promise<boolean> {
  if (!to) return false;
  const subject = `BookReel Reminder: Schedule videos for ${info.followingDateFormatted}`;
  const body = scheduleReminderEmail(info);
  const brevo = brevoConfig();
  if (brevo) {
    try {
      await deliverViaBrevoHttps(brevo, to, subject, body);
      return true;
    } catch (err) {
      console.warn(
        "[schedule reminder] Brevo HTTPS delivery failed:",
        err instanceof Error ? err.message : String(err),
      );
      return false;
    }
  }
  const cfg = mailConfig();
  if (!cfg) return false;
  try {
    const { transporter } = transport();
    await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      ...body,
    });
    return true;
  } catch (err) {
    console.warn(
      "[schedule reminder] Email delivery failed:",
      err instanceof Error ? err.message : String(err),
    );
    return false;
  }
}

export async function verifyMailer(): Promise<{ ok: boolean; detail: string }> {
  const brevo = brevoConfig();
  if (brevo) {
    return {
      ok: true,
      detail: `Brevo HTTPS API (${brevo.endpoint}) as ${brevo.senderName} <${brevo.senderEmail}>`,
    };
  }
  const hook = otpWebhookConfig();
  if (hook) return { ok: true, detail: `HTTPS webhook (${hook.url})` };
  const cfg = mailConfig();
  if (!cfg) {
    return {
      ok: false,
      detail: isBrevoKeyPlaceholder()
        ? "BREVO_API_KEY is still placeholder [PASTE_YOUR_BREVO_XKEYSIB_KEY_HERE]"
        : "BREVO_API_KEY is not set",
    };
  }
  try {
    const { transporter } = transport();
    await transporter.verify();
    return { ok: true, detail: `${cfg.host}:${cfg.port} as ${cfg.user}` };
  } catch (err) {
    return { ok: false, detail: (err as Error).message.slice(0, 200) };
  }
}
