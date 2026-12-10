import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/config";
import { verifyPasswordAndSignIn } from "@/lib/auth/password";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? "");
    const password = String(body?.password ?? "");
    const user = await verifyPasswordAndSignIn(email, password);
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
