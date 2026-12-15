import type { User } from "@/lib/auth-core";
import type { Slot } from "@/lib/availability";
import { formatDuration, formatMoney } from "@/lib/format";
import { depositCents, sessionTotalCents } from "@/lib/rules";
import { APP_TIME_LABEL, formatMonthShort, formatTime, formatWeekdayShort } from "@/lib/time";

export function Booker({
  photographerId,
  hourlyRateCents,
  slots,
  duration,
  date,
  time,
  user,
}: {
  photographerId: string;
  hourlyRateCents: number;
  slots: Slot[];
  duration: number | null;
  date: string | null;
  time: string | null;
  user: User | null;
}) {
  const durations = [...new Set(slots.map((slot) => slot.duration))].sort((a, b) => a - b);
  const selectedDuration = duration && durations.includes(duration) ? duration : durations[0] ?? null;
  const dates = [...new Set(slots.filter((slot) => slot.duration === selectedDuration).map((slot) => slot.date))];
  const times = slots.filter((slot) => slot.duration === selectedDuration && slot.date === date);
  const selected = slots.find((slot) => slot.duration === selectedDuration && slot.date === date && slot.time === time);
  const total = selectedDuration ? sessionTotalCents(hourlyRateCents, selectedDuration) : 0;
  const deposit = depositCents(total);

  function href(next: { duration?: number | null; date?: string | null; time?: string | null }) {
    const params = new URLSearchParams();
    const chosenDuration = next.duration ?? selectedDuration;
    if (chosenDuration) params.set("duration", String(chosenDuration));
    if (next.date) params.set("date", next.date);
    if (next.time) params.set("time", next.time);
    const query = params.toString();
    return query ? `/photographers/${photographerId}?${query}#book` : `/photographers/${photographerId}#book`;
  }

  return (
    <section id="book" className="card flex flex-col gap-4">
      <div>
        <h2 className="serif text-2xl">Request a session</h2>
        <p className="text-sm text-muted">
          {formatMoney(hourlyRateCents)}/hr · {APP_TIME_LABEL}. A request holds the time until the photographer accepts or declines.
        </p>
      </div>
      <script
        id="open-slots"
        type="application/json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(slots.map((slot) => ({ date: slot.date, time: slot.time, duration: slot.duration }))),
        }}
      />
      {slots.length === 0 ? (
        <p>No open times in the next three weeks.</p>
      ) : (
        <>
          <div>
            <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">1 · Length</p>
            <div className="flex flex-wrap gap-2">
              {durations.map((item) => (
                <a key={item} href={href({ duration: item })} className={item === selectedDuration ? "chip chip-on" : "chip"}>
                  {formatDuration(item)}
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">2 · Date</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {dates.map((item) => (
                <a key={item} href={href({ duration: selectedDuration, date: item })} className={item === date ? "chip chip-on" : "chip"}>
                  <span>{formatWeekdayShort(item)}</span>
                  <span className="text-base font-bold">{Number(item.slice(8))}</span>
                  <span>{formatMonthShort(item)}</span>
                </a>
              ))}
            </div>
          </div>
          {date ? (
            <div>
              <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">3 · Time</p>
              <div className="flex flex-wrap gap-2">
                {times.map((slot) => (
                  <a
                    key={slot.time}
                    href={href({ duration: selectedDuration, date, time: slot.time })}
                    data-slot={`${slot.date}T${slot.time}`}
                    data-duration={slot.duration}
                    className={slot.time === time ? "chip time-chip chip-on" : "chip time-chip"}
                  >
                    {formatTime(slot.time)}
                  </a>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Pick a date to see open times.</p>
          )}
        </>
      )}

      {selected && selectedDuration ? (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p className="text-sm font-semibold">
            {formatDuration(selected.duration)} · {formatMoney(total)} session · {formatMoney(deposit)} deposit (30%)
          </p>
          {user && user.role !== "client" ? (
            <p className="text-sm">You are logged in as a photographer. Request a session from a client account.</p>
          ) : (
            <form action="/api/bookings" method="post" className="flex flex-col gap-3">
              <input type="hidden" name="photographer_id" value={photographerId} />
              <input type="hidden" name="date" value={selected.date} />
              <input type="hidden" name="time" value={selected.time} />
              <input type="hidden" name="duration" value={selected.duration} />
              {!user ? (
                <div className="flex flex-col gap-3">
                  <h3 className="font-bold">Create a client account</h3>
                  <label className="field">
                    Name
                    <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
                  </label>
                  <label className="field">
                    Email
                    <input name="email" type="email" required autoComplete="username" />
                  </label>
                  <label className="field">
                    Password
                    <input name="password" type="password" required minLength={8} autoComplete="new-password" />
                  </label>
                </div>
              ) : null}
              <label className="field">
                Shoot address
                <input name="location" required minLength={3} maxLength={200} placeholder="Parque Ibirapuera, portão 10" />
              </label>
              <label className="field">
                Note
                <textarea name="note" required minLength={3} maxLength={500} placeholder="Family portraits, 4 people" />
              </label>
              <label className="field">
                Phone
                <input name="phone" type="tel" required defaultValue={user?.phone ?? ""} placeholder="+55 11 98888-0198" />
              </label>
              <PaymentFields deposit={deposit} balance={total - deposit} />
              <button className="btn btn-primary" type="submit">
                {user ? `Request session · ${formatMoney(deposit)} deposit` : `Create account and request · ${formatMoney(deposit)} deposit`}
              </button>
            </form>
          )}
        </div>
      ) : null}
    </section>
  );
}

function PaymentFields({ deposit, balance }: { deposit: number; balance: number }) {
  return (
    <div className="checkout flex flex-col gap-3">
      <div>
        <h3 className="font-bold">Simulated card deposit</h3>
        <p className="text-sm text-muted">
          {formatMoney(deposit)} now. This does not charge a real card and does not use Stripe. The remaining {formatMoney(balance)} is
          paid off-app after the shoot. Try 4242 4242 4242 4242.
        </p>
      </div>
      <label className="field">
        Name on card
        <input name="card_name" required autoComplete="cc-name" placeholder="Alex Rivera" />
      </label>
      <label className="field">
        Card number
        <input name="card_number" required inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="field">
          Expiry
          <input name="card_exp" required autoComplete="cc-exp" placeholder="12/30" />
        </label>
        <label className="field">
          CVC
          <input name="card_cvc" required inputMode="numeric" autoComplete="cc-csc" placeholder="123" />
        </label>
      </div>
    </div>
  );
}
