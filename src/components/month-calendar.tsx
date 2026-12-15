import type { BookingView } from "@/lib/bookings";
import { formatMonth, formatTime, monthGrid, monthKey, shiftMonth } from "@/lib/time";

const HEADS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MonthCalendar({ year, month, bookings }: { year: number; month: number; bookings: BookingView[] }) {
  const { days, startDow } = monthGrid(year, month);
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const cells: Array<number | null> = [...Array(startDow).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const prefix = `${year}-${String(month).padStart(2, "0")}`;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <a className="btn btn-ghost px-3 py-1 text-sm" href={`/dashboard?month=${monthKey(prev.year, prev.month)}`}>
          Previous
        </a>
        <h3 className="serif text-2xl">{formatMonth(year, month)}</h3>
        <a className="btn btn-ghost px-3 py-1 text-sm" href={`/dashboard?month=${monthKey(next.year, next.month)}`}>
          Next
        </a>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] sm:text-xs">
        {HEADS.map((label) => (
          <div key={label} className="py-1 text-muted">
            {label}
          </div>
        ))}
        {cells.map((day, index) => {
          if (!day) return <div key={`empty-${index}`} />;
          const date = `${prefix}-${String(day).padStart(2, "0")}`;
          const items = bookings.filter((booking) => booking.date === date);
          return (
            <div key={date} className={items.length ? "cal-day has text-left" : "cal-day text-left"}>
              <div className="font-bold">{day}</div>
              {items.slice(0, 2).map((item) => (
                <a key={item.id} href={`/booking/${item.id}`} className="block truncate leading-tight">
                  {formatTime(item.startTime)} {item.status === "requested" ? "request" : item.clientName.split(" ")[0]}
                </a>
              ))}
              {items.length > 2 ? <span className="text-muted">+{items.length - 2}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
