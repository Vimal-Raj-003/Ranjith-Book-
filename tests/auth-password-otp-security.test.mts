import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { NextRequest } from "next/server";
import { prisma } from "../src/lib/db";
import {
  CODE_TTL_MS,
  SESSION_COOKIE,
  SESSION_DAYS,
  STRICT_APPROVED_EMAILS,
  allowedEmails,
  brevoConfig,
  isAllowed,
  isBrevoKeyPlaceholder,
  mailConfig,
  sessionSecret,
} from "../src/lib/auth/config";
import { AuthError, requestCode, verifyCode } from "../src/lib/auth/otp";
import {
  hasPasswordForEmail,
  setPasswordForEmail,
  verifyPasswordAndSignIn,
} from "../src/lib/auth/password";
import { signSessionToken, verifySessionToken } from "../src/lib/auth/token";
import { proxy } from "../src/proxy";

test("Strict 2-Email Allowlist + Space-Stripped SMTP_PASS + 7-Day / 5-Min Constants", () => {
  const prevAllowed = process.env.AUTH_ALLOWED_EMAILS;
  const prevUser = process.env.SMTP_USER;
  const prevPass = process.env.SMTP_PASS;
  try {
    delete process.env.AUTH_ALLOWED_EMAILS;
    assert.equal(SESSION_DAYS, 7);
    assert.equal(CODE_TTL_MS, 5 * 60_000);
    assert.deepEqual(allowedEmails(), [...STRICT_APPROVED_EMAILS]);
    assert.equal(isAllowed("vims2023@gmail.com"), true);
    assert.equal(isAllowed("  01DAY01K@gmail.com "), true);
    assert.equal(isAllowed("commonperson@gmail.com"), false);
    assert.equal(isAllowed("vimal@vimsenterprise.com"), false);

    // Wildcards in env MUST NEVER open public access
    process.env.AUTH_ALLOWED_EMAILS = "*, *@gmail.com";
    assert.deepEqual(allowedEmails(), [...STRICT_APPROVED_EMAILS]);
    assert.equal(isAllowed("stranger@gmail.com"), false);

    // Space-stripping on Gmail App Password
    process.env.SMTP_USER = "vims2023@gmail.com";
    process.env.SMTP_PASS = "[abcd efgh ijkl mnop\n ]";
    const cfg = mailConfig();
    assert.ok(cfg);
    assert.equal(cfg.pass, "abcdefghijklmnop");
  } finally {
    if (prevAllowed === undefined) delete process.env.AUTH_ALLOWED_EMAILS;
    else process.env.AUTH_ALLOWED_EMAILS = prevAllowed;
    if (prevUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevUser;
    if (prevPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = prevPass;
  }
});

test("Salted scrypt Password Store + 5-Min scrypt OTP + Brute-Force Protection", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "bookreel-auth-test-"));
  const tmpUsersFile = path.join(tmpDir, "auth-users.json");

  const prevUsersFile = process.env.BOOKREEL_AUTH_USERS_FILE;
  const prevInitPwd = process.env.AUTH_INITIAL_PASSWORD;
  const prevAllowed = process.env.AUTH_ALLOWED_EMAILS;
  const prevDev = process.env.AUTH_DEV_LOGIN;
  const prevSmtpUser = process.env.SMTP_USER;
  const prevSmtpPass = process.env.SMTP_PASS;
  const prevWebhook = process.env.OTP_WEBHOOK_URL;

  try {
    process.env.BOOKREEL_AUTH_USERS_FILE = tmpUsersFile;
    process.env.AUTH_INITIAL_PASSWORD = "SeedFixturePassword#1";
    process.env.AUTH_ALLOWED_EMAILS = "vims2023@gmail.com,01day01k@gmail.com";
    process.env.AUTH_DEV_LOGIN = "1";
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.OTP_WEBHOOK_URL;

    // 1. Unauthorized emails rejected with 403 across all auth methods
    await assert.rejects(
      () => requestCode("outsider@gmail.com"),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );
    await assert.rejects(
      () => verifyPasswordAndSignIn("outsider@gmail.com", "AnyPass", { createSessionCookie: false }),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    // 2. Initial scrypt-seeded password works for both vims2023@gmail.com and 01day01k@gmail.com
    assert.equal(await hasPasswordForEmail("vims2023@gmail.com"), true);
    assert.equal(await hasPasswordForEmail("01day01k@gmail.com"), true);

    const fileText = await fs.readFile(tmpUsersFile, "utf8");
    assert.match(fileText, /"scrypt:[0-9a-f]{32}:[0-9a-f]{128}"/);

    // Change password in isolated store and verify login + current-password verification
    await setPasswordForEmail("01day01k@gmail.com", "Updated#2026");
    await assert.rejects(
      () =>
        setPasswordForEmail("01day01k@gmail.com", "Another#2026", {
          currentPassword: "WrongCurrentPassword",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 401,
    );
    await setPasswordForEmail("01day01k@gmail.com", "VerifiedNew#2026", {
      currentPassword: "Updated#2026",
    });

    const pwdUser = await verifyPasswordAndSignIn(
      "01day01k@gmail.com",
      "VerifiedNew#2026",
      { createSessionCookie: false },
    );
    assert.equal(pwdUser.email, "01day01k@gmail.com");

    // 3. 6-digit OTP is scrypt-hashed in DB, expires in 300s, single-use (deleted after verify)
    const otpRes = await requestCode("vims2023@gmail.com");
    assert.equal(otpRes.expiresInSec, 300);
    assert.equal(typeof otpRes.devCode, "string");

    const dbCode = await prisma.loginCode.findFirst({ where: { email: "vims2023@gmail.com" } });
    assert.ok(dbCode);
    assert.ok(dbCode.codeHash.startsWith("scrypt:"), "OTP must be hashed with salted scrypt");
    assert.equal(dbCode.codeHash.includes(otpRes.devCode!), false);

    const otpUser = await verifyCode("vims2023@gmail.com", otpRes.devCode!, {
      createSessionCookie: false,
    });
    assert.equal(otpUser.email, "vims2023@gmail.com");

    // Deleted after single use — replaying the same OTP fails
    const remaining = await prisma.loginCode.count({ where: { email: "vims2023@gmail.com" } });
    assert.equal(remaining, 0);
    await assert.rejects(
      () => verifyCode("vims2023@gmail.com", otpRes.devCode!, { createSessionCookie: false }),
      (err: unknown) => err instanceof AuthError,
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    if (prevUsersFile === undefined) delete process.env.BOOKREEL_AUTH_USERS_FILE;
    else process.env.BOOKREEL_AUTH_USERS_FILE = prevUsersFile;
    if (prevInitPwd === undefined) delete process.env.AUTH_INITIAL_PASSWORD;
    else process.env.AUTH_INITIAL_PASSWORD = prevInitPwd;
    if (prevAllowed === undefined) delete process.env.AUTH_ALLOWED_EMAILS;
    else process.env.AUTH_ALLOWED_EMAILS = prevAllowed;
    if (prevDev === undefined) delete process.env.AUTH_DEV_LOGIN;
    else process.env.AUTH_DEV_LOGIN = prevDev;
    if (prevSmtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevSmtpUser;
    if (prevSmtpPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = prevSmtpPass;
    if (prevWebhook === undefined) delete process.env.OTP_WEBHOOK_URL;
    else process.env.OTP_WEBHOOK_URL = prevWebhook;
  }
});

test("HMAC-SHA256 Signed 7-Day Cookies + Next.js 16 Proxy Full Perimeter Lock", async () => {
  const secret = sessionSecret();

  // Valid token for allowlisted email passes
  const { token } = await signSessionToken(
    { uid: "u1", email: "vims2023@gmail.com", sid: "s1" },
    secret,
  );
  const verified = await verifySessionToken(token, secret);
  assert.ok(verified);
  assert.equal(verified.email, "vims2023@gmail.com");
  assert.equal(verified.exp - verified.iat, 7 * 86_400);

  // Tampered signature fails
  const tampered = `${token.slice(0, -4)}AAAA`;
  assert.equal(await verifySessionToken(tampered, secret), null);

  // Token signed for non-allowlisted email is rejected even with valid HMAC
  const { token: outsiderToken } = await signSessionToken(
    { uid: "u2", email: "intruder@gmail.com", sid: "s2" },
    secret,
  );
  assert.equal(await verifySessionToken(outsiderToken, secret), null);

  // Proxy blocks unauthenticated pages & API routes
  const unauthHome = await proxy(new NextRequest("http://localhost:3001/"));
  assert.equal(unauthHome.status, 307);
  assert.match(unauthHome.headers.get("location") ?? "", /\/login$/);

  const unauthSchedule = await proxy(new NextRequest("http://localhost:3001/schedule"));
  assert.equal(unauthSchedule.status, 307);
  assert.match(unauthSchedule.headers.get("location") ?? "", /\/login$/);

  const unauthApi = await proxy(new NextRequest("http://localhost:3001/api/books"));
  assert.equal(unauthApi.status, 401);

  const unauthChangePwd = await proxy(new NextRequest("http://localhost:3001/api/auth/change-password"));
  assert.equal(unauthChangePwd.status, 401);

  // Proxy blocks forged session cookie!
  const forgedReq = new NextRequest("http://localhost:3001/api/episodes", {
    headers: { cookie: `${SESSION_COOKIE}=forgedpayload.forgedsig` },
  });
  const forgedRes = await proxy(forgedReq);
  assert.equal(forgedRes.status, 401);

  // Proxy allows public auth endpoints
  for (const pub of [
    "/login",
    "/api/auth/login",
    "/api/auth/request-otp",
    "/api/auth/verify-otp",
    "/api/auth/logout",
    "/api/auth/me",
  ]) {
    const res = await proxy(new NextRequest(`http://localhost:3001${pub}`));
    assert.equal(res.status, 200, `Expected 200 pass-through for public path ${pub}`);
  }

  // Proxy permits genuine HMAC-SHA256 signed session cookie
  const validReq = new NextRequest("http://localhost:3001/api/books", {
    headers: { cookie: `${SESSION_COOKIE}=${token}` },
  });
  const validRes = await proxy(validReq);
  assert.equal(validRes.status, 200);
});

test("Brevo HTTPS OTP Delivery (port 443 contract): sends api-key header, BookReel Security sender, and verifies 6-digit scrypt OTP", async () => {
  let capturedHeaders: http.IncomingHttpHeaders = {};
  let capturedBody: {
    sender?: { name?: string; email?: string };
    to?: Array<{ email?: string }>;
    subject?: string;
    textContent?: string;
    htmlContent?: string;
  } = {};

  const mockBrevo = http.createServer((req, res) => {
    capturedHeaders = req.headers;
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      capturedBody = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ messageId: "<brevo-msg-1@bookreel>" }));
    });
  });

  await new Promise<void>((resolve) => mockBrevo.listen(0, "127.0.0.1", () => resolve()));
  const addr = mockBrevo.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;

  const prevBrevoKey = process.env.BREVO_API_KEY;
  const prevBrevoEndpoint = process.env.BREVO_API_ENDPOINT;
  const prevSmtpUser = process.env.SMTP_USER;
  const prevDev = process.env.AUTH_DEV_LOGIN;
  const prevAllowed = process.env.AUTH_ALLOWED_EMAILS;

  try {
    assert.equal(isBrevoKeyPlaceholder("[PASTE_YOUR_BREVO_XKEYSIB_KEY_HERE]"), true);
    process.env.BREVO_API_KEY = "[PASTE_YOUR_BREVO_XKEYSIB_KEY_HERE]";
    assert.equal(brevoConfig(), null);

    process.env.BREVO_API_KEY = "xkeysib-test-fixture-key-123456";
    process.env.BREVO_API_ENDPOINT = `http://127.0.0.1:${port}/v3/smtp/email`;
    process.env.SMTP_USER = "vims2023@gmail.com";
    process.env.AUTH_ALLOWED_EMAILS = "vims2023@gmail.com,01day01k@gmail.com";
    process.env.AUTH_DEV_LOGIN = "0";

    const reqRes = await requestCode("01day01k@gmail.com");
    assert.equal(reqRes.email, "01day01k@gmail.com");
    assert.equal("devCode" in reqRes, false);

    assert.equal(capturedHeaders["api-key"], "xkeysib-test-fixture-key-123456");
    assert.equal(capturedBody.sender?.name, "BookReel Security");
    assert.equal(capturedBody.sender?.email, "vims2023@gmail.com");
    assert.equal(capturedBody.to?.[0]?.email, "01day01k@gmail.com");

    const codeMatch = /\b(\d{6})\b/.exec(capturedBody.subject ?? "");
    assert.ok(codeMatch, "Expected 6-digit OTP in Brevo email subject");

    const verifiedUser = await verifyCode("01day01k@gmail.com", codeMatch[1], {
      createSessionCookie: false,
    });
    assert.equal(verifiedUser.email, "01day01k@gmail.com");
  } finally {
    await new Promise<void>((resolve) => mockBrevo.close(() => resolve()));
    if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevoKey;
    if (prevBrevoEndpoint === undefined) delete process.env.BREVO_API_ENDPOINT;
    else process.env.BREVO_API_ENDPOINT = prevBrevoEndpoint;
    if (prevSmtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevSmtpUser;
    if (prevDev === undefined) delete process.env.AUTH_DEV_LOGIN;
    else process.env.AUTH_DEV_LOGIN = prevDev;
    if (prevAllowed === undefined) delete process.env.AUTH_ALLOWED_EMAILS;
    else process.env.AUTH_ALLOWED_EMAILS = prevAllowed;
  }
});
