import { acceptBooking, addReview, cancelBooking, completeBooking, declineBooking, finishMail } from "@/lib/bookings";
import { getCurrentUser } from "@/lib/current-user";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";
import { requestOrigin } from "@/lib/origin";
import { safeNext } from "@/lib/rules";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const form = await req.formData();
  const returnTo = safeNext(formString(form, "return_to"), `/booking/${id}`);
  const user = await getCurrentUser();
  if (!user) return go(req, `/login?next=${encodeURIComponent(returnTo)}`);
  const origin = await requestOrigin();
  const intent = formString(form, "intent");
  const result =
    intent === "accept"
      ? acceptBooking(user.id, id, { origin })
      : intent === "decline"
        ? declineBooking(user.id, id, { origin })
        : intent === "cancel"
          ? cancelBooking(user.id, id, { origin })
          : intent === "complete"
            ? completeBooking(user.id, id, { origin })
            : intent === "review"
              ? addReview(user.id, id, Number(formString(form, "rating")), formString(form, "body"), { origin })
              : { ok: false as const, error: "Unknown action." };
  await finishMail(result);
  if (!result.ok) return go(req, withMessage(returnTo, "error", result.error));
  return go(req, withMessage(returnTo, "notice", result.notice));
}
