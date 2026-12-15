import { Stars } from "@/components/stars";
import { formatDuration, formatMoney, initials, monogramColor } from "@/lib/format";
import { listPhotographers } from "@/lib/photographers";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const photographers = listPhotographers();
  return (
    <div>
      <section className="pb-8 pt-4 sm:pt-8">
        <p className="text-xs font-bold tracking-[0.18em] text-accent uppercase">Portraits · Family · Events · Small business</p>
        <h1 className="serif mt-3 max-w-3xl text-4xl leading-tight sm:text-6xl">Book one photographer for one session.</h1>
        <p className="mt-4 max-w-xl text-lg text-muted">
          The schedule lives here, not in a text thread. Pick a time, leave a note, and both of you get the same link.
        </p>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        {photographers.map((photographer) => (
          <a key={photographer.id} href={`/photographers/${photographer.id}`} className="card block transition hover:-translate-y-0.5">
            <div className="flex gap-4">
              <div className="monogram" style={{ background: monogramColor(photographer.id) }}>
                {initials(photographer.name)}
              </div>
              <div>
                <h2 className="serif text-2xl leading-tight">{photographer.name}</h2>
                <p className="text-sm text-muted">{photographer.city}</p>
                <p className="mt-1 text-sm font-semibold">{formatMoney(photographer.hourlyRateCents)}/hr</p>
              </div>
            </div>
            <p className="mt-3 line-clamp-3 text-sm">{photographer.bio}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <Stars rating={photographer.avgRating} count={photographer.reviewCount} />
              <p className="text-sm text-muted">{photographer.sessionLengths.map((length) => formatDuration(length)).join(" · ")}</p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
