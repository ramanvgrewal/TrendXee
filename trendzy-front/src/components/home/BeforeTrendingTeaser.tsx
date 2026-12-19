import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { brandCount, EPISODES, LATEST_EPISODE, partName, pieceCount, SERIES } from "@/lib/before-trending";

/**
 * The newest Before It Was Trending episode on the homepage, under the hero: the reel sends people to the link in bio,
 * so this is where those visitors land. One band, the eras and a peek at the pieces; the full page holds the rest.
 * A new episode leads here; the earlier parts are linked beside it and stay on the series page. Move the dates with each reel.
 */
const SHOW_FROM = "2026-12-19";
const SHOW_UNTIL = "2027-01-19"; // India date; the band disappears on this day

export function showBeforeTrendingTeaser(dateKey: string) {
  return dateKey >= SHOW_FROM && dateKey < SHOW_UNTIL;
}

export function BeforeTrendingTeaser() {
  const ep = LATEST_EPISODE;
  const films = ep.eras.map((era) => era.short);
  // One piece from every look first, then a second round, so no era is left out of the six photos.
  const peek = [0, 1].flatMap((n) => ep.eras.flatMap((era) => era.garments.slice(n, n + 1).map((g) => g.pieces[0]))).slice(0, 6);
  return (
    <section aria-labelledby="btw-heading" className="relative bg-[var(--night)] px-5 py-[clamp(3rem,6vw,5rem)] text-[var(--night-ink)] sm:px-8">
      <div className="mx-auto grid max-w-[1360px] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
        <div>
          <p className="mb-5 flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--signal)]">
            <span aria-hidden className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--signal)] opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[var(--signal)]" />
            </span>
            {SERIES.name} · {partName(ep)}
          </p>
          <h2 id="btw-heading" className="font-display text-[clamp(2.4rem,5.4vw,4.6rem)] font-bold leading-[0.95] tracking-[-0.035em]">
            {ep.title}<span className="text-[var(--signal)]">.</span>
          </h2>
          <p lang="hi" className="mt-3 font-display text-[clamp(1.2rem,2.2vw,1.8rem)] text-[var(--signal)]">{ep.hindi}</p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {ep.eras.map((era) => (
              <li key={era.id} className="border border-[var(--night-line)] px-3 py-1.5 text-[14px]">
                <span className="font-display font-bold italic tabular-nums">{era.year}</span>
                <span className="text-[var(--night-faint)]"> → </span>
                <span className="text-[var(--night-muted)]">{era.today}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[15px] text-[var(--night-muted)]">
            {pieceCount(ep)} pieces from {brandCount(ep)} Indian labels, in the vibe of {films.slice(0, -1).join(", ")} and {films[films.length - 1]}.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/before-it-was-trending/$actor" params={{ actor: ep.slug }}
              className="inline-flex items-center gap-2 border border-[var(--signal)] bg-[var(--signal)] px-6 py-3 text-[15px] font-semibold text-[var(--on-signal)] transition-opacity hover:opacity-90">
              Shop {ep.nick}'s looks <span aria-hidden>→</span>
            </Link>
            {EPISODES.filter((other) => other.slug !== ep.slug).slice(-2).map((other) => (
              <Link key={other.slug} to="/before-it-was-trending/$actor" params={{ actor: other.slug }}
                className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[var(--night-muted)] underline-offset-4 hover:text-[var(--signal)] hover:underline">
                {partName(other)}: {other.actor}
              </Link>
            ))}
            <Link to="/before-it-was-trending" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[var(--night-muted)] underline-offset-4 hover:text-[var(--signal)] hover:underline">
              All parts
            </Link>
          </div>
        </div>
        <Link to="/before-it-was-trending/$actor" params={{ actor: ep.slug }} aria-label={`${ep.title}: see the pieces`}
          className="grid grid-cols-3 gap-2 sm:gap-3">
          {peek.map((p) => (
            <div key={p.key} className="aspect-[4/5] overflow-hidden bg-white">
              <Img src={p.imageUrl} alt="" width={360} className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.04]" />
            </div>
          ))}
        </Link>
      </div>
    </section>
  );
}
