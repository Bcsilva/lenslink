import { createSession, requestIsSecure, signup, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-core";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";
import { safeNext } from "@/lib/rules";

export async function POST(req: Request) {
  const form = await req.formData();
  const next = safeNext(formString(form, "next"), "");
  const result = signup({
    role: formString(form, "role"),
    name: formString(form, "name"),
    email: formString(form, "email"),
    password: formString(form, "password"),
    phone: formString(form, "phone"),
    city: formString(form, "city"),
    bio: formString(form, "bio"),
    hourlyRate: formString(form, "hourly_rate"),
  });
  if (!result.ok) {
    const back = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";
    return go(req, withMessage(back, "error", result.error));
  }
  const dest =
    next || (result.role === "photographer" ? "/dashboard/availability" : "/dashboard");
  const notice =
    result.role === "photographer"
      ? "Account created. Add your weekly hours so clients can book you."
      : "Account created. Browse a photographer and request a session.";
  const response = go(req, withMessage(dest, "notice", notice));
  response.cookies.set(SESSION_COOKIE, createSession(result.userId), sessionCookieOptions(requestIsSecure(req)));
  return response;
}
