import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { listOutbox } from "@/lib/notify";
import { formatStamp } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = { title: "Outbox" };

export default async function OutboxPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/outbox");
  const messages = listOutbox(user.id);
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="serif text-4xl">Outbox</h1>
        <p className="max-w-2xl text-muted">
          Email for you, and SMS reminders if you are the client. With no mail server this list is the delivery. Real SMS needs a provider key, so it stays here.
        </p>
      </header>
      {messages.length === 0 ? <p className="text-sm text-muted">Nothing yet. Booking a session writes the first emails.</p> : null}
      {messages.map((message) => (
        <article key={message.id} className="card" data-channel={message.channel} data-subject={message.subject}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-bold tracking-wide text-muted uppercase">{message.channel}</p>
            <p className="text-xs text-muted">{formatStamp(message.createdAt)}</p>
          </div>
          {message.subject ? <h2 className="mt-1 font-semibold">{message.subject}</h2> : null}
          <pre className="mt-2 whitespace-pre-wrap font-sans text-sm">{message.body}</pre>
          {message.bookingId ? (
            <a className="mt-3 inline-block text-sm underline" href={`/booking/${message.bookingId}`}>
              Open booking
            </a>
          ) : null}
        </article>
      ))}
    </div>
  );
}
