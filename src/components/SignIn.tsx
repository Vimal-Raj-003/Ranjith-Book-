"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

function formatCountdown(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function SignInInner() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpRequested, setOtpRequested] = useState(false);
  const [code, setCode] = useState("");
  const [otpExpirySec, setOtpExpirySec] = useState(0);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);

  const [busyMode, setBusyMode] = useState<"password" | "request-otp" | "verify-otp" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  // Sync any browser-autofilled values that populated before React hydration
  useEffect(() => {
    const syncAutofill = () => {
      const domEmail = emailRef.current?.value ?? "";
      const domPwd = passwordRef.current?.value ?? "";
      if (domEmail) setEmail((prev) => prev || domEmail);
      if (domPwd) setPassword((prev) => prev || domPwd);
    };
    syncAutofill();
    const t = setTimeout(syncAutofill, 250);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (otpExpirySec <= 0 && resendCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setOtpExpirySec((s) => Math.max(0, s - 1));
      setResendCooldownSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpExpirySec, resendCooldownSec]);

  async function post(path: string, body: unknown) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  async function confirmSessionAndOpenDashboard() {
    const me = await fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .catch(() => ({ user: null }));
    if (!me?.user) {
      throw new Error(
        "Authentication succeeded, but the browser blocked the session cookie. " +
          "If serving over plain HTTP, set AUTH_COOKIE_SECURE=false on the server or use HTTPS.",
      );
    }
    router.replace("/");
    router.refresh();
  }

  async function handlePasswordSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (busyMode !== null) return;
    const cleanEmail = (emailRef.current?.value ?? email).trim();
    const cleanPassword = (passwordRef.current?.value ?? password).trim();
    if (cleanEmail !== email) setEmail(cleanEmail);
    if (cleanPassword !== password) setPassword(cleanPassword);

    if (!cleanEmail) {
      setError("Enter an authorized email address.");
      emailRef.current?.focus();
      return;
    }
    if (!cleanPassword) {
      setError("Enter your password, or click 'Generate OTP (Login via Email)' below.");
      passwordRef.current?.focus();
      return;
    }
    setBusyMode("password");
    setError(null);
    setNote(null);
    try {
      await post("/api/auth/login", { email: cleanEmail, password: cleanPassword });
      await confirmSessionAndOpenDashboard();
    } catch (err) {
      setError((err as Error).message);
      setBusyMode(null);
    }
  }

  async function handleGenerateOtp() {
    if (busyMode !== null || resendCooldownSec > 0) return;
    const cleanEmail = (emailRef.current?.value ?? email).trim();
    if (cleanEmail !== email) setEmail(cleanEmail);

    if (!cleanEmail) {
      setError("Enter your authorized email address above before clicking Generate OTP.");
      emailRef.current?.focus();
      return;
    }
    setBusyMode("request-otp");
    setError(null);
    setNote(null);
    setDevCode(null);
    try {
      const data = await post("/api/auth/request-otp", { email: cleanEmail });
      const ttl = typeof data?.expiresInSec === "number" ? data.expiresInSec : 300;
      setOtpRequested(true);
      setOtpExpirySec(ttl);
      setResendCooldownSec(30);
      setCode("");
      if (typeof data?.devCode === "string") {
        setDevCode(data.devCode);
        setCode(data.devCode);
      }
      setNote(`6-digit OTP sent to ${cleanEmail}. Valid for 5 minutes.`);
      setTimeout(() => codeRef.current?.focus(), 60);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyMode(null);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (busyMode !== null) return;
    const cleanEmail = (emailRef.current?.value ?? email).trim();
    const cleanCode = (codeRef.current?.value ?? code).replace(/\D/g, "").slice(0, 6);
    if (!cleanEmail) {
      setError("Enter your authorized email address.");
      emailRef.current?.focus();
      return;
    }
    if (cleanCode.length !== 6) {
      setError("Enter the 6-digit OTP sent to your email.");
      codeRef.current?.focus();
      return;
    }
    if (otpExpirySec <= 0) {
      setError("This OTP has expired. Click 'Generate OTP (Login via Email)' to get a new code.");
      return;
    }
    setBusyMode("verify-otp");
    setError(null);
    try {
      await post("/api/auth/verify-otp", { email: cleanEmail, code: cleanCode });
      await confirmSessionAndOpenDashboard();
    } catch (err) {
      setError((err as Error).message);
      setBusyMode(null);
    }
  }

  const busy = busyMode !== null;
  const field =
    "w-full rounded-lg border px-3.5 py-3 text-[15px] outline-none transition-colors focus:border-[var(--amber)]";
  const fieldStyle = {
    background: "var(--field)",
    borderColor: "var(--line)",
    color: "var(--ink)",
  };

  return (
    <main
      className="grid min-h-dvh place-items-center px-5 py-10"
      style={{ background: "var(--void)", color: "var(--ink)" }}
    >
      <div className="w-full max-w-[430px]">
        <div className="mb-6">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
            style={{ borderColor: "var(--line)", background: "var(--slab)", color: "var(--amber)" }}
          >
            <span aria-hidden>🔒</span> BookReel · Private Engine Lock
          </div>
          <h1 className="mt-3 text-[26px] font-semibold leading-tight">
            Sign in to BookReel
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed" style={{ color: "var(--mute)" }}>
            Restricted strictly to authorized operator accounts. Sign in with your password or
            generate a one-time email OTP below.
          </p>
        </div>

        <div
          className="rounded-xl border p-5 shadow-lg"
          style={{ background: "var(--slab)", borderColor: "var(--line)" }}
        >
          {/* Option 1 — Sign In with Password */}
          <form onSubmit={handlePasswordSignIn} noValidate>
            <label
              htmlFor="email"
              className="mb-2 block font-mono text-[11px] uppercase tracking-[0.14em]"
              style={{ color: "var(--mute)" }}
            >
              Authorized Email
            </label>
            <input
              id="email"
              ref={emailRef}
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
              placeholder="vims2023@gmail.com"
              className={field}
              style={fieldStyle}
            />

            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block font-mono text-[11px] uppercase tracking-[0.14em]"
                  style={{ color: "var(--mute)" }}
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="cursor-pointer font-mono text-[11px] underline underline-offset-4"
                  style={{ color: "var(--mute)" }}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id="password"
                ref={passwordRef}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                placeholder="Enter password (optional if using OTP)"
                className={field}
                style={fieldStyle}
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-4 w-full cursor-pointer rounded-lg px-4 py-3 text-[15px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              style={{ background: "var(--amber)", color: "var(--on-accent)" }}
            >
              {busyMode === "password" ? "Signing in…" : "Sign In with Password"}
            </button>
          </form>

          {/* OR Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1" style={{ background: "var(--line)" }} />
            <span
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em]"
              style={{ color: "var(--mute-2)" }}
            >
              OR
            </span>
            <div className="h-px flex-1" style={{ background: "var(--line)" }} />
          </div>

          {/* Option 2 — Generate OTP (NO password required) */}
          <div>
            <button
              type="button"
              disabled={busy || resendCooldownSec > 0}
              onClick={() => void handleGenerateOtp()}
              className="w-full cursor-pointer rounded-lg border-2 px-4 py-3 text-[14px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                background: "color-mix(in srgb, var(--amber) 14%, var(--field))",
                borderColor: "var(--amber)",
                color: "var(--amber)",
              }}
            >
              {busyMode === "request-otp"
                ? "Sending 6-Digit OTP…"
                : resendCooldownSec > 0
                  ? `Resend OTP in ${resendCooldownSec}s`
                  : otpRequested
                    ? "Generate New OTP (Login via Email)"
                    : "Generate OTP (Login via Email)"}
            </button>

            {otpRequested && (
              <form onSubmit={handleVerifyOtp} className="mt-4" noValidate>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="code"
                    className="block font-mono text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: "var(--mute)" }}
                  >
                    6-Digit Email OTP
                  </label>
                  <span
                    className="font-mono text-[12px] font-semibold"
                    style={{ color: otpExpirySec > 0 ? "var(--amber)" : "var(--rose)" }}
                  >
                    {otpExpirySec > 0
                      ? `Expires in ${formatCountdown(otpExpirySec)}`
                      : "OTP Expired"}
                  </span>
                </div>
                <input
                  id="code"
                  ref={codeRef}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (error) setError(null);
                  }}
                  placeholder="000000"
                  className={`${field} text-center font-mono text-[25px] tracking-[0.4em]`}
                  style={fieldStyle}
                />

                <button
                  type="submit"
                  disabled={busy || otpExpirySec <= 0}
                  className="mt-3.5 w-full cursor-pointer rounded-lg px-4 py-3 text-[15px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                  style={{ background: "var(--amber)", color: "var(--on-accent)" }}
                >
                  {busyMode === "verify-otp"
                    ? "Verifying OTP…"
                    : "Verify OTP & Open Dashboard"}
                </button>
              </form>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed"
              style={{ borderColor: "var(--rose)", color: "var(--rose)" }}
            >
              {error}
            </p>
          )}
          {note && !error && (
            <p className="mt-4 text-[13px] leading-relaxed" style={{ color: "var(--cyan)" }}>
              {note}
            </p>
          )}
          {devCode && (
            <div
              className="mt-4 rounded-lg border px-3 py-2.5"
              style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                Development mode
              </div>
              <div
                className="mt-1.5 font-mono text-[24px] font-semibold tracking-[0.3em]"
                style={{ color: "var(--ink)" }}
              >
                {devCode}
              </div>
            </div>
          )}
        </div>

        <p className="mt-5 text-[12px] leading-relaxed" style={{ color: "var(--mute-2)" }}>
          Closed system. Unauthorized emails are rejected with 403 Forbidden across all pages and
          API endpoints.
        </p>
      </div>
    </main>
  );
}

export default function SignIn() {
  return <SignInInner />;
}
