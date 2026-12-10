import { NextResponse } from "next/server";
import { AuthError, verifyCode } from "@/lib/auth/otp";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? "");
    const code = String(body?.code ?? body?.otp ?? "");
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : undefined;
    const user = await verifyCode(email, code, { newPassword });
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
