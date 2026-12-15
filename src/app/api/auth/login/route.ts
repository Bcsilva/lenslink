import { loginUser, requestIsSecure, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-core";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";
import { safeNext } from "@/lib/rules";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const form = await req.formData();
  const next = safeNext(formString(form, "next"), "");
  const result = loginUser(formString(form, "email"), formString(form, "password"), formString(form, "account_id"));
  if (!result.ok && result.accounts) {
    return NextResponse.json({ error: result.error, accounts: result.accounts }, { status: 409 });
  }
  if (!result.ok) {
    const back = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
    return go(req, withMessage(back, "error", result.error));
  }
  const dest = next || "/dashboard";
  const response = go(req, withMessage(dest, "notice", `Signed in as ${result.user.name}.`));
  response.cookies.set(SESSION_COOKIE, result.sessionId, sessionCookieOptions(requestIsSecure(req)));
  return response;
}
