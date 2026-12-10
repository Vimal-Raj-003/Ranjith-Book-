import { NextResponse } from "next/server";
import { AuthError, requestCode } from "@/lib/auth/otp";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? "");
    const result = await requestCode(email);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
