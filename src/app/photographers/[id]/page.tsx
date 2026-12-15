import { notFound } from "next/navigation";
import { Booker } from "@/components/booker";
import { Stars } from "@/components/stars";
import { getCurrentUser } from "@/lib/current-user";
import { formatDuration, formatMoney, initials, monogramColor } from "@/lib/format";
import { describeHours, getPhotographer } from "@/lib/photographers";
import { listRules, listSlots } from "@/lib/availability";
import { APP_TIME_LABEL, formatStamp } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photographer = getPhotographer(id);
  return { title: photographer?.name ?? "Photographer" };
}

export default async function PhotographerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ duration?: string; date?: string; time?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const photographer = getPhotographer(id);
  if (!photographer) notFound();
  const user = await getCurrentUser();
  const slots = listSlots(id);
  const hours = describeHours(listRules(id));
  const duration = query.duration ? Number(query.duration) : null;

  return (
    <div>
      <header className="mb-6 flex gap-4">
        <div className="monogram h-16 w-16 text-2xl" style={{ background: monogramColor(photographer.id) }}>
          {initials(photographer.name)}
        </div>
        <div>
          <h1 className="serif text-4xl leading-tight sm:text-5xl">{photographer.name}</h1>
          <p className="text-muted">
            {photographer.city} · {formatMoney(photographer.hourlyRateCents)}/hr · {APP_TIME_LABEL}
          </p>
          <Stars rating={photographer.avgRating} count={photographer.reviewCount} />
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="order-2 flex flex-col gap-6 lg:order-1">
          <section className="card">
            <h2 className="serif text-2xl">About</h2>
            <p className="mt-2 whitespace-pre-wrap">{photographer.bio}</p>
            <p className="mt-3 text-sm text-muted">Sessions: {photographer.sessionLengths.map((length) => formatDuration(length)).join(", ")}</p>
            <p className="mt-1 whitespace-pre-line text-sm text-muted">{hours}</p>
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="serif text-2xl">Reviews</h2>
            {photographer.reviews.length === 0 ? <p className="text-sm text-muted">No reviews yet.</p> : null}
            {photographer.reviews.map((review) => (
              <article key={review.id} className="card">
                <p className="text-accent" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </p>
                <p className="mt-2 whitespace-pre-wrap">{review.body}</p>
                <p className="mt-2 text-sm text-muted">
                  {review.clientName} · {formatStamp(review.createdAt)}
                </p>
              </article>
            ))}
          </section>
        </div>
        <div className="order-1 lg:order-2 lg:sticky lg:top-20">
          <Booker
            photographerId={photographer.id}
            hourlyRateCents={photographer.hourlyRateCents}
            slots={slots}
            duration={Number.isInteger(duration) ? duration : null}
            date={query.date ?? null}
            time={query.time ?? null}
            user={user}
          />
        </div>
      </div>
    </div>
  );
}
