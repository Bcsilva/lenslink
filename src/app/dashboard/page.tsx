import { redirect } from "next/navigation";
import { BookingActions } from "@/components/booking-actions";
import { MonthCalendar } from "@/components/month-calendar";
import { statusLabel } from "@/lib/format";
import { listClientBookings, listPhotographerBookings, type BookingView } from "@/lib/bookings";
import { getCurrentUser } from "@/lib/current-user";
import { requestOrigin } from "@/lib/origin";
import { getOwnProfile } from "@/lib/photographers";
import { listRules } from "@/lib/availability";
import { APP_TIME_LABEL, formatSessionDate, formatTime, parseMonthKey, zonedNowParts } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = { title: "Schedule" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  if (user.role === "client") return <ClientDashboard userId={user.id} />;
  const month = parseMonthKey((await searchParams).month, zonedNowParts());
  return <PhotographerDashboard userId={user.id} year={month.year} month={month.month} />;
}

function ClientDashboard({ userId }: { userId: string }) {
  const bookings = listClientBookings(userId);
  const open = bookings.filter((booking) => booking.status === "requested" || booking.status === "upcoming");
  const earlier = bookings.filter((booking) => booking.status === "completed" || booking.status === "cancelled");
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="serif text-4xl">Your bookings</h1>
        <p className="text-muted">Each session has its own link. Times are {APP_TIME_LABEL}.</p>
      </header>
      <BookingSection title="Coming up" empty="No open requests yet. Browse photographers to book a session." bookings={open} viewerId={userId} />
      <BookingSection title="Earlier" empty="Completed and cancelled sessions show up here." bookings={earlier} viewerId={userId} />
    </div>
  );
}

async function PhotographerDashboard({ userId, year, month }: { userId: string; year: number; month: number }) {
  const schedule = listPhotographerBookings(userId);
  const profile = getOwnProfile(userId);
  const origin = await requestOrigin();
  const feed = profile ? `${origin}/api/calendar/${profile.calendarToken}` : "";
  const hours = listRules(userId);
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="serif text-4xl">Schedule</h1>
        <p className="text-muted">Requests, upcoming sessions, and the month they land on. Times are {APP_TIME_LABEL}.</p>
      </header>
      {hours.length === 0 ? (
        <p className="banner banner-ok">
          <a href="/dashboard/availability">Set your weekly hours</a> so clients can request a time.
        </p>
      ) : null}
      <section className="card">
        <h2 className="serif text-2xl">Calendar</h2>
        <p className="mb-3 text-sm text-muted">Requested and accepted sessions. A request holds the hour until you accept or decline.</p>
        <MonthCalendar year={year} month={month} bookings={schedule.calendar} />
        {feed ? (
          <div className="mt-4 border-t border-line pt-4 text-sm">
            <p className="font-semibold">Google Calendar and Apple Calendar</p>
            <p className="text-muted">
              Subscribe with the link, or download a file. Lenslink does not ask you to sign in with Google or Apple.
            </p>
            <p className="mt-2 break-all">
              <a data-calendar-feed className="underline" href={feed}>
                {feed}
              </a>
            </p>
            <a className="btn btn-ghost mt-3" href={`${feed}?download=1`}>
              Download .ics
            </a>
          </div>
        ) : null}
      </section>
      <BookingSection title="Requests" empty="No one is waiting on you." bookings={schedule.requests} viewerId={userId} />
      <BookingSection title="Upcoming" empty="Accepted sessions will line up here, earliest first." bookings={schedule.upcoming} viewerId={userId} />
      <BookingSection title="History" empty="Past sessions collect here." bookings={schedule.history} viewerId={userId} />
    </div>
  );
}

function BookingSection({
  title,
  empty,
  bookings,
  viewerId,
}: {
  title: string;
  empty: string;
  bookings: BookingView[];
  viewerId: string;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="serif text-2xl">{title}</h2>
      {bookings.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      {bookings.map((booking) => (
        <article key={booking.id} className="card">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-wide text-muted uppercase">{statusLabel(booking.status)}</p>
              <h3 className="serif text-xl">
                <a href={`/booking/${booking.id}`}>{viewerId === booking.photographerId ? booking.clientName : booking.photographerName}</a>
              </h3>
              <p>
                {formatSessionDate(booking.date)} · {formatTime(booking.startTime)}–{formatTime(booking.endTime)}
              </p>
              <p className="text-sm">{booking.location}</p>
              {viewerId === booking.photographerId ? <p className="text-sm">{booking.clientPhone}</p> : null}
              <p className="text-sm whitespace-pre-wrap text-muted">{booking.note}</p>
            </div>
          </div>
          <div className="mt-3">
            <BookingActions booking={booking} viewer={{ id: viewerId, role: booking.photographerId === viewerId ? "photographer" : "client", name: "", email: "", phone: "" }} returnTo="/dashboard" />
          </div>
        </article>
      ))}
    </section>
  );
}

