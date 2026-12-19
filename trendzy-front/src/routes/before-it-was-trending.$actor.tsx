import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { FindCard } from "@/components/series/FindCard";
import { brandCount, episodeBySlug, EPISODES, partName, pieceCount, SERIES, type Episode } from "@/lib/before-trending";
import { INSTAGRAM_URL, notFoundSeo, pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/before-it-was-trending/$actor")({
  loader: ({ params }): { episode: Episode } => {
    const episode = episodeBySlug(params.actor);
    if (!episode) throw notFound();
    return { episode };
  },
  head: ({ loaderData }) => loaderData?.episode
    ? pageSeo({
        title: `${loaderData.episode.title}: ${loaderData.episode.actor}'s looks, on Indian labels | TrendXee`,
        description: `${loaderData.episode.intro} ${pieceCount(loaderData.episode)} pieces from ${brandCount(loaderData.episode)} Indian labels.`,
        path: `/before-it-was-trending/${loaderData.episode.slug}`,
      })
    : notFoundSeo(),
  component: EpisodePage,
});

function EpisodePage() {
  const { episode } = Route.useLoaderData();
  const from = `before_trending_${episode.slug.replace(/-/g, "_")}`;
  return (
    <div className="bg-[var(--night)] text-[var(--night-ink)]">
      {/* ------------------------------------------------------------ hero */}
      <header className="mx-auto max-w-[1360px] px-5 pb-12 pt-14 sm:px-8 sm:pb-16 lg:pt-20">
        <p className="mb-6 flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">
          <span aria-hidden className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--signal)] opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[var(--signal)]" />
          </span>
          <Link to="/before-it-was-trending" className="hover:underline">{SERIES.name}</Link> · {partName(episode)}
        </p>
        {/* every part of the series, so one episode never hides the others */}
        <nav aria-label="Parts of the series" className="mb-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {EPISODES.map((ep) => (
            <Link key={ep.slug} to="/before-it-was-trending/$actor" params={{ actor: ep.slug }} aria-current={ep.slug === episode.slug ? "page" : undefined}
              className="flex min-h-11 flex-col gap-0.5 border border-[var(--night-line)] px-4 py-2.5 text-[15px] text-[var(--night-muted)] transition-colors sm:flex-row sm:items-baseline sm:gap-2 hover:border-[var(--signal)] aria-[current=page]:border-[var(--signal)] aria-[current=page]:text-[var(--night-ink)]">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--signal)]">{partName(ep)}</span>
              <span className="font-display font-semibold">{ep.actor}</span>
            </Link>
          ))}
        </nav>
        <h1 className="max-w-5xl text-balance font-display text-[clamp(3rem,8vw,7rem)] font-bold leading-[0.92] tracking-[-0.04em]">
          {episode.title}<span className="text-[var(--signal)]">.</span>
        </h1>
        <p lang="hi" className="mt-4 font-display text-[clamp(1.4rem,3vw,2.3rem)] font-medium leading-tight text-[var(--signal)]">{episode.hindi}</p>
        <p className="mt-6 max-w-[40rem] text-[17px] leading-relaxed text-[var(--night-muted)] sm:text-[18px]">{episode.intro}</p>

        <nav aria-label="The looks" className={`mt-10 grid gap-2 sm:gap-4 ${episode.eras.length === 4 ? "grid-cols-2 sm:max-w-5xl sm:grid-cols-4" : "grid-cols-3 sm:max-w-3xl"}`}>
          {episode.eras.map((era) => (
            <a key={era.id} href={`#${era.id}`}
              className="group/era border border-[var(--night-line)] px-3 py-3 transition-colors hover:border-[var(--signal)] sm:px-5 sm:py-4">
              <span className="block font-display text-[clamp(1.6rem,4vw,2.6rem)] font-bold italic leading-none tabular-nums">{era.year}</span>
              <span className="mt-2 block truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--night-faint)] sm:text-[13px]">{era.short}</span>
              <span className="mt-1 block text-[13px] text-[var(--signal)] sm:text-[14px]">→ {era.today}</span>
            </a>
          ))}
        </nav>
        <p className="mt-6 text-[14px] text-[var(--night-faint)]">
          {pieceCount(episode)} pieces · {brandCount(episode)} Indian labels · each from the label's own store
        </p>
      </header>

      {/* ------------------------------------------------------------ the looks */}
      {episode.eras.map((era, eraIndex) => (
        <section key={era.id} id={era.id} aria-labelledby={`${era.id}-title`} className="scroll-mt-20 border-t border-[var(--night-line)]">
          <div className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 sm:py-20">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end lg:gap-16">
              <div>
                <p className="font-display text-[clamp(5rem,16vw,11rem)] font-bold italic leading-[0.8] tracking-[-0.05em] tabular-nums text-[var(--night-ink)]">
                  {era.year}
                </p>
                <h2 id={`${era.id}-title`} className="mt-5 font-display text-[clamp(1.7rem,3.4vw,2.8rem)] font-bold leading-tight">
                  {era.film}
                </h2>
                <p className="mt-1 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--night-faint)]">{episode.actor} as {era.role}</p>
              </div>
              <div>
                <p className="text-[17px] leading-relaxed text-[var(--night-muted)] sm:text-[19px]">{era.look}</p>
                <p className="mt-5 inline-flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 border-[var(--signal)] pl-4">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--night-faint)]">Today it's called</span>
                  <span className="font-display text-[clamp(1.5rem,2.8vw,2.2rem)] font-bold italic text-[var(--signal)]">{era.today}</span>
                  <span lang="hi" className="font-display text-[17px] text-[var(--night-muted)]">{era.todayHindi}</span>
                </p>
              </div>
            </div>

            <div className="mt-12 space-y-12 sm:mt-16 sm:space-y-16">
              {era.garments.map((g) => (
                <div key={g.garment}>
                  <h3 className="mb-5 flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--night-ink)] sm:text-[14px]">
                    <span aria-hidden className="size-2 rounded-full bg-[var(--signal)]" />
                    {g.garment}
                    <span aria-hidden className="h-px flex-1 bg-[var(--night-line)]" />
                  </h3>
                  <ul className="-mx-5 grid auto-cols-[46%] grid-flow-col gap-x-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] scroll-px-5 snap-x snap-mandatory sm:mx-0 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-4 sm:gap-x-6 sm:overflow-visible sm:px-0">
                    {g.pieces.map((find, i) => <FindCard key={find.key} find={find} from={from} eager={eraIndex === 0 && i < 2} />)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* ------------------------------------------------------------ closing */}
      <footer className="border-t border-[var(--night-line)]">
        <div className="mx-auto max-w-[1360px] px-5 py-16 text-center sm:px-8 sm:py-24">
          <p className="font-display text-[clamp(2.4rem,6vw,5rem)] font-bold italic leading-[0.95] tracking-[-0.03em]">
            {episode.closing.line} <span className="text-[var(--signal)]">{episode.closing.accent}</span>
          </p>
          <p lang="hi" className="mt-3 font-display text-[clamp(1.2rem,2.4vw,1.8rem)] text-[var(--night-muted)]">{episode.closing.hindi}</p>
          <ul className="mx-auto mt-10 grid max-w-3xl gap-3 text-left sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
            {EPISODES.filter((ep) => ep.slug !== episode.slug).map((ep) => (
              <li key={ep.slug}>
                <Link to="/before-it-was-trending/$actor" params={{ actor: ep.slug }}
                  className="group/part block border border-[var(--night-line)] p-5 transition-colors hover:border-[var(--signal)]">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">{partName(ep)} · {ep.actor}</span>
                  <span className="mt-2 block font-display text-[clamp(1.3rem,2.4vw,1.8rem)] font-bold leading-tight group-hover/part:text-[var(--signal)]">
                    {ep.title} <span aria-hidden>→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/before-it-was-trending"
              className="border border-[var(--signal)] bg-[var(--signal)] px-6 py-3 text-[15px] font-semibold text-[var(--on-signal)] transition-opacity hover:opacity-90">
              More from the series
            </Link>
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer"
              className="border border-[var(--night-line)] px-6 py-3 text-[15px] font-semibold transition-colors hover:border-[var(--night-ink)]">
              Watch the reel on Instagram
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
