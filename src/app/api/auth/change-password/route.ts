import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/config";
import { setPasswordForEmail } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { errorBody, errorStatus } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const currentPassword =
      typeof body?.currentPassword === "string" ? body.currentPassword : undefined;
    const newPassword = String(body?.newPassword ?? "");
    await setPasswordForEmail(user.email, newPassword, { currentPassword });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(errorBody(err), { status: errorStatus(err) });
  }
}
