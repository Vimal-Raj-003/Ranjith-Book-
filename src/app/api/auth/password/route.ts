import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/otp";
import {
  hasPasswordForEmail,
  setPasswordForEmail,
  verifyPasswordAndSignIn,
} from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { errorBody, errorStatus } from "@/lib/errors";

/**
 * POST — Sign in directly using Email + Password (restricted strictly to the
 * allowlisted email accounts).
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body?.email ?? "");
    const password = String(body?.password ?? "");
    const user = await verifyPasswordAndSignIn(email, password);
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

/**
 * GET — Check whether the signed-in authorized user has configured a password.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const hasPassword = await hasPasswordForEmail(user.email);
    return NextResponse.json({ ok: true, hasPassword, email: user.email });
  } catch (err) {
    return NextResponse.json(errorBody(err), { status: errorStatus(err) });
  }
}

/**
 * PUT — Set or update the password for the currently signed-in authorized user.
 */
export async function PUT(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const newPassword = String(body?.newPassword ?? "");
    await setPasswordForEmail(user.email, newPassword);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(errorBody(err), { status: errorStatus(err) });
  }
}
