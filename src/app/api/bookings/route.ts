import { createBooking, finishMail } from "@/lib/bookings";
import { getCurrentUser } from "@/lib/current-user";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";
import { requestOrigin } from "@/lib/origin";

export async function POST(req: Request) {
  const form = await req.formData();
  const photographerId = formString(form, "photographer_id");
  const date = formString(form, "date");
  const time = formString(form, "time");
  const duration = Number(formString(form, "duration"));
  const back = photographerBack(photographerId, duration, date, time);
  const user = await getCurrentUser();
  if (!user) return go(req, `/login?next=${encodeURIComponent(back)}`);
  if (user.role !== "client") {
    return go(req, withMessage(back, "error", "Log in with a client account to request a session."));
  }
  const result = createBooking(
    {
      clientId: user.id,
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
  if (!result.ok || !result.id) return go(req, withMessage(back, "error", result.ok ? "Could not save the request." : result.error));
  return go(req, withMessage(`/booking/${result.id}`, "notice", result.notice));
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
