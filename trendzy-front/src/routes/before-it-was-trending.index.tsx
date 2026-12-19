import { createFileRoute, Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { brandCount, EPISODES, pieceCount, SERIES } from "@/lib/before-trending";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/before-it-was-trending/")({
  head: () => pageSeo({
    title: `${SERIES.name}: Bollywood looks, on Indian labels | TrendXee`,
    description: `${SERIES.line} One actor per episode: the looks from their films, and the pieces Indian labels make in that vibe today.`,
    path: "/before-it-was-trending",
  }),
  component: SeriesPage,
});

function SeriesPage() {
  return (
    <div className="min-h-[70vh] bg-[var(--night)] text-[var(--night-ink)]">
      <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-14 sm:px-8 lg:pt-20">
        <p className="mb-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">A TrendXee reel series</p>
        <h1 className="max-w-5xl font-display text-[clamp(3rem,8vw,7rem)] font-bold italic leading-[0.92] tracking-[-0.04em]">
          {SERIES.name}
        </h1>
        <p lang="hi" className="mt-4 font-display text-[clamp(1.4rem,3vw,2.3rem)] text-[var(--signal)]">{SERIES.hindi}</p>
        <p className="mt-6 max-w-[38rem] text-[18px] leading-relaxed text-[var(--night-muted)]">{SERIES.line}</p>

        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[...EPISODES].reverse().map((ep) => {
            const thumbs = ep.eras.slice(0, 3).map((era) => era.garments[0].pieces[0]);
            return (
              <li key={ep.slug} className="group/ep relative border border-[var(--night-line)] transition-colors hover:border-[var(--signal)]">
                <div className="grid grid-cols-3 gap-px bg-[var(--night-line)]">
                  {thumbs.map((p) => (
                    <div key={p.key} className="aspect-[4/5] overflow-hidden bg-white">
                      <Img src={p.imageUrl} alt="" width={320} className="h-full w-full object-cover" />
                    </div>
                  ))}
                </div>
                <div className="p-5 sm:p-6">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--night-faint)]">
                    EP{String(ep.number).padStart(2, "0")} · {ep.actor}
                  </p>
                  <h2 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold leading-tight group-hover/ep:text-[var(--signal)]">{ep.title}</h2>
                  <p className="mt-2 text-[15px] text-[var(--night-muted)]">
                    {ep.eras.map((e) => e.year).join(" · ")} · {pieceCount(ep)} pieces from {brandCount(ep)} labels
                  </p>
                </div>
                <Link to="/before-it-was-trending/$actor" params={{ actor: ep.slug }} aria-label={`${ep.title}: ${ep.actor}`} className="absolute inset-0" />
              </li>
            );
          })}
          <li className="flex min-h-[18rem] flex-col items-center justify-center border border-dashed border-[var(--night-line)] p-6 text-center">
            <span aria-hidden className="font-display text-[6rem] font-bold italic leading-none text-[var(--night-faint)]">?</span>
            <p className="mt-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--night-faint)]">
              EP{String(EPISODES.length + 1).padStart(2, "0")} · next star
            </p>
            <p className="mt-2 text-[15px] text-[var(--night-muted)]">Coming in the next reel.</p>
          </li>
        </ul>
      </div>
    </div>
  );
}
