import type { User } from "@/lib/auth-core";
import type { BookingView } from "@/lib/bookings";
import { cancelConsequence } from "@/lib/copy";
import { sessionInstant } from "@/lib/time";

export function BookingActions({
  booking,
  viewer,
  returnTo,
}: {
  booking: BookingView;
  viewer: User;
  returnTo: string;
}) {
  const isClient = viewer.id === booking.clientId;
  const isPhotographer = viewer.id === booking.photographerId;
  if (!isClient && !isPhotographer) return null;
  const now = new Date();
  const started = sessionInstant(booking.date, booking.startTime).getTime() <= now.getTime();

  const blocks = (
    <>
      {isPhotographer && booking.status === "requested" ? (
        <div className="flex flex-wrap gap-2">
          <ActionForm id={booking.id} intent="accept" returnTo={returnTo} label="Accept" tone="primary" />
          <ActionForm id={booking.id} intent="decline" returnTo={returnTo} label="Decline" tone="danger" />
          <p className="w-full text-sm text-muted">Declining refunds the deposit and takes the time off your calendar.</p>
        </div>
      ) : null}

      {isPhotographer && booking.status === "upcoming" && started ? (
        <ActionForm id={booking.id} intent="complete" returnTo={returnTo} label="Mark completed" tone="primary" />
      ) : null}
      {isPhotographer && booking.status === "upcoming" && !started ? (
        <p className="text-sm text-muted">You can mark this completed once the start time has passed.</p>
      ) : null}

      {(isClient && (booking.status === "requested" || booking.status === "upcoming")) ||
      (isPhotographer && booking.status === "upcoming") ? (
        <form action={`/api/bookings/${booking.id}`} method="post" className="flex flex-col items-start gap-2">
          <input type="hidden" name="intent" value="cancel" />
          <input type="hidden" name="return_to" value={returnTo} />
          <p className="text-sm">{cancelConsequence(isPhotographer ? "photographer" : "client", booking, now)}</p>
          <button className="btn btn-danger" type="submit">
            Cancel booking
          </button>
        </form>
      ) : null}

      {isClient && booking.status === "completed" && !booking.review ? (
        <form action={`/api/bookings/${booking.id}`} method="post" className="flex flex-col gap-3">
          <input type="hidden" name="intent" value="review" />
          <input type="hidden" name="return_to" value={returnTo} />
          <fieldset>
            <legend className="text-sm font-semibold">Rating</legend>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <label key={score} className="cursor-pointer">
                  <input className="peer sr-only" type="radio" name="rating" value={score} required />
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line peer-checked:border-accent peer-checked:bg-accent peer-checked:text-white">
                    {score}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            Short review
            <textarea name="body" required minLength={2} maxLength={500} placeholder="What should the next client know?" />
          </label>
          <button className="btn btn-primary" type="submit">
            Publish review
          </button>
        </form>
      ) : null}
    </>
  );

  const hasAction =
    (isPhotographer && (booking.status === "requested" || booking.status === "upcoming")) ||
    (isClient && (booking.status === "requested" || booking.status === "upcoming")) ||
    (isClient && booking.status === "completed" && !booking.review);
  if (!hasAction) return null;
  return <div className="flex flex-col gap-3">{blocks}</div>;
}

function ActionForm({
  id,
  intent,
  returnTo,
  label,
  tone,
}: {
  id: string;
  intent: string;
  returnTo: string;
  label: string;
  tone: "primary" | "danger";
}) {
  return (
    <form action={`/api/bookings/${id}`} method="post">
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="return_to" value={returnTo} />
      <button className={tone === "primary" ? "btn btn-primary" : "btn btn-danger"} type="submit">
        {label}
      </button>
    </form>
  );
}
