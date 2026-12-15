import { redirect } from "next/navigation";
import { listBlockedDates, listRules } from "@/lib/availability";
import { getCurrentUser } from "@/lib/current-user";
import { formatSessionDate, timeOptions, WEEKDAYS } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = { title: "Hours" };

export default async function AvailabilityPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/availability");
  if (user.role !== "photographer") redirect("/dashboard?error=Only+photographers+set+availability.");
  const rules = new Map(listRules(user.id).map((rule) => [rule.dayOfWeek, rule]));
  const blocked = listBlockedDates(user.id);
  const times = timeOptions();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <header>
        <h1 className="serif text-4xl">Weekly hours</h1>
        <p className="text-muted">One range per day. Clients only see open slots inside these hours, minus bookings and blocked dates.</p>
      </header>
      <form action="/api/availability" method="post" className="card flex flex-col gap-3">
        <input type="hidden" name="intent" value="save" />
        {WEEKDAYS.map((label, day) => {
          const rule = rules.get(day);
          return (
            <div key={label} className="grid items-center gap-2 sm:grid-cols-[9rem_1fr_1fr]">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" name={`open_${day}`} defaultChecked={Boolean(rule)} />
                {label}
              </label>
              <select className="rounded-xl border border-line bg-white px-2 py-2" name={`start_${day}`} defaultValue={rule?.startTime ?? "10:00"}>
                {times.map((time) => (
                  <option key={`${day}-s-${time}`}>{time}</option>
                ))}
              </select>
              <select className="rounded-xl border border-line bg-white px-2 py-2" name={`end_${day}`} defaultValue={rule?.endTime ?? "18:00"}>
                {times.map((time) => (
                  <option key={`${day}-e-${time}`}>{time}</option>
                ))}
              </select>
            </div>
          );
        })}
        <button className="btn btn-primary mt-2" type="submit">
          Save hours
        </button>
      </form>
      <section className="card">
        <h2 className="serif text-2xl">Block a date</h2>
        <p className="mt-1 text-sm text-muted">
          Blocking stops new requests. Bookings already on that date stay on your schedule until you decline or cancel them.
        </p>
        <form action="/api/availability" method="post" className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="intent" value="block" />
          <label className="field">
            Date
            <input type="date" name="date" required />
          </label>
          <button className="btn btn-ghost" type="submit">
            Block date
          </button>
        </form>
        <ul className="mt-4 flex flex-col gap-2">
          {blocked.length === 0 ? <li className="text-sm text-muted">No dates blocked.</li> : null}
          {blocked.map((date) => (
            <li key={date} className="flex items-center justify-between gap-3 text-sm">
              <span>{formatSessionDate(date)}</span>
              <form action="/api/availability" method="post">
                <input type="hidden" name="intent" value="unblock" />
                <input type="hidden" name="date" value={date} />
                <button className="btn-link" type="submit">
                  Unblock
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
