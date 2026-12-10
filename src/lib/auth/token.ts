import { SESSION_TTL_SEC, isAllowed } from "./config";

/**
 * Runtime-agnostic (Web Crypto `crypto.subtle`) HMAC-SHA256 session token
 * signer and verifier, shared by both `src/proxy.ts` and `src/lib/auth/session.ts`.
 */
export interface SignedSessionPayload {
  uid: string;
  email: string;
  sid: string;
  iat: number;
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(str)) return null;
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signSessionToken(
  input: { uid: string; email: string; sid: string; nowSec?: number; ttlSec?: number },
  secret: string,
): Promise<{ token: string; payload: SignedSessionPayload; expiresAt: Date }> {
  const iat = input.nowSec ?? Math.floor(Date.now() / 1000);
  const exp = iat + (input.ttlSec ?? SESSION_TTL_SEC);
  const payload: SignedSessionPayload = {
    uid: input.uid,
    email: input.email.trim().toLowerCase(),
    sid: input.sid,
    iat,
    exp,
  };
  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuf = await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return {
    token: `${payloadB64}.${sigB64}`,
    payload,
    expiresAt: new Date(exp * 1000),
  };
}

export async function verifySessionToken(
  rawToken: string | undefined | null,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<SignedSessionPayload | null> {
  if (!rawToken || !secret) return null;
  const dot = rawToken.indexOf(".");
  if (dot <= 0 || rawToken.indexOf(".", dot + 1) !== -1) return null;

  const payloadB64 = rawToken.slice(0, dot);
  const sigB64 = rawToken.slice(dot + 1);
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return null;

  try {
    const enc = new TextEncoder();
    const key = await importHmacKey(secret);
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as BufferSource,
      enc.encode(payloadB64),
    );
    if (!valid) return null;

    const decoded = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<SignedSessionPayload>;
    if (
      typeof decoded.uid !== "string" ||
      !decoded.uid ||
      typeof decoded.email !== "string" ||
      typeof decoded.sid !== "string" ||
      !decoded.sid ||
      typeof decoded.exp !== "number" ||
      typeof decoded.iat !== "number"
    ) {
      return null;
    }
    if (decoded.exp <= nowSec) return null;
    if (!isAllowed(decoded.email)) return null;

    return {
      uid: decoded.uid,
      email: decoded.email.trim().toLowerCase(),
      sid: decoded.sid,
      iat: decoded.iat,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}
