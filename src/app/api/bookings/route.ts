import { createSession, requestIsSecure, signup, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-core";
import { createBooking, finishMail } from "@/lib/bookings";
import { getCurrentUser } from "@/lib/current-user";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";
import { requestOrigin } from "@/lib/origin";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const form = await req.formData();
  const photographerId = formString(form, "photographer_id");
  const date = formString(form, "date");
  const time = formString(form, "time");
  const duration = Number(formString(form, "duration"));
  const back = photographerBack(photographerId, duration, date, time);
  const existing = await getCurrentUser();
  if (existing && existing.role !== "client") {
    return go(req, withMessage(back, "error", "Log in with a client account to request a session."));
  }

  let clientId = existing?.id ?? "";
  let sessionId: string | null = null;
  if (!existing) {
    const signed = signup({
      role: "client",
      name: formString(form, "name"),
      email: formString(form, "email"),
      password: formString(form, "password"),
      phone: formString(form, "phone"),
      city: "",
      bio: "",
      hourlyRate: "",
    });
    if (!signed.ok) return go(req, withMessage(back, "error", signed.error));
    clientId = signed.userId;
    sessionId = createSession(signed.userId);
  }

  const result = createBooking(
    {
      clientId,
      photographerId,
      date,
      time,
      duration,
      location: formString(form, "location"),
      note: formString(form, "note"),
      phone: formString(form, "phone"),
      cardNumber: formString(form, "card_number"),
      cardExp: formString(form, "card_exp"),
      cardCvc: formString(form, "card_cvc"),
      cardName: formString(form, "card_name"),
    },
    { origin: await requestOrigin() },
  );
  await finishMail(result);
  const response =
    !result.ok || !result.id
      ? go(req, withMessage(back, "error", result.ok ? "Could not save the request." : result.error))
      : go(
          req,
          withMessage(
            `/booking/${result.id}`,
            "notice",
            sessionId ? `Account created. ${result.notice}` : result.notice,
          ),
        );
  return withSession(response, req, sessionId);
}

function withSession(response: NextResponse, req: Request, sessionId: string | null) {
  if (sessionId) {
    response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions(requestIsSecure(req)));
  }
  return response;
}

function photographerBack(id: string, duration: number, date: string, time: string) {
  if (!/^usr_[a-z0-9_]+$/i.test(id)) return "/";
  const params = new URLSearchParams();
  if (Number.isInteger(duration)) params.set("duration", String(duration));
  if (date) params.set("date", date);
  if (time) params.set("time", time);
  const query = params.toString();
  return query ? `/photographers/${id}?${query}` : `/photographers/${id}`;
}
