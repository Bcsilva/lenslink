import { loginUser, requestIsSecure, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-core";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";
import { safeNext } from "@/lib/rules";

export async function POST(req: Request) {
  const form = await req.formData();
  const next = safeNext(formString(form, "next"), "");
  const result = loginUser(formString(form, "email"), formString(form, "password"));
  if (!result.ok) {
    const back = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
    return go(req, withMessage(back, "error", result.error));
  }
  const dest = next || "/dashboard";
  const response = go(req, withMessage(dest, "notice", `Signed in as ${result.user.name}.`));
  response.cookies.set(SESSION_COOKIE, result.sessionId, sessionCookieOptions(requestIsSecure(req)));
  return response;
}
