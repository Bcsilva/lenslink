import type { BookingView } from "@/lib/bookings";
import { depositSentence, statusDetail } from "@/lib/copy";
import { formatMoney } from "@/lib/format";
import { statusLabel } from "@/lib/format";
import { APP_TIME_LABEL, formatSessionDate, formatTime } from "@/lib/time";
import { CopyLink } from "./copy-link";

export function Pass({
  booking,
  url,
  showCard,
}: {
  booking: BookingView;
  url: string;
  showCard: boolean;
}) {
  const detail = statusDetail(booking.status, booking.cancelReason);
  return (
    <article
      className="pass"
      data-booking-id={booking.id}
      data-status={booking.status}
      data-deposit-status={booking.depositStatus}
      data-cancel-reason={booking.cancelReason ?? ""}
      data-client-phone={booking.clientPhone}
      data-address={booking.location}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold tracking-[0.16em] text-muted uppercase">Lenslink pass</p>
        <span className={`status status-${booking.status}`}>{statusLabel(booking.status)}</span>
      </div>
      <h1 className="serif mt-3 text-3xl leading-tight">Session with {booking.photographerName}</h1>
      <p className="mt-2 text-lg">{formatSessionDate(booking.date)}</p>
      <p className="text-lg font-semibold">
        {formatTime(booking.startTime)}–{formatTime(booking.endTime)}
      </p>
      <p className="text-sm text-muted">{APP_TIME_LABEL}</p>
      {detail ? <p className="mt-3 text-sm">{detail}</p> : null}
      <div className="rule" />
      <dl className="grid gap-4">
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">Shoot address</dt>
          <dd className="text-lg">{booking.location}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">Client phone</dt>
          <dd className="text-lg">
            <a className="underline decoration-line underline-offset-2" href={`tel:${booking.clientPhone}`}>
              {booking.clientPhone}
            </a>
          </dd>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold tracking-wide text-muted uppercase">Client</dt>
            <dd>{booking.clientName}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-wide text-muted uppercase">Photographer</dt>
            <dd>
              {booking.photographerName}
              <span className="text-muted"> · {booking.photographerCity}</span>
            </dd>
          </div>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">Note</dt>
          <dd className="whitespace-pre-wrap">{booking.note}</dd>
        </div>
      </dl>
      <div className="rule" />
      <p data-refund className="text-sm font-medium">
        {depositSentence(booking)}
      </p>
      {showCard ? (
        <p className="mt-2 text-sm text-muted">
          Test card ending {booking.cardLast4}. Session total {formatMoney(booking.totalCents)}.
        </p>
      ) : null}
      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold">Share this link</p>
        <CopyLink url={url} />
      </div>
      <p className="mt-3 text-xs text-muted">
        This page is public. Anyone with the link can see the shoot address, date, time, and the client phone number.
      </p>
    </article>
  );
}
