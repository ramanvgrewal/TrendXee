import type { CSSProperties } from "react";
import type { Season } from "@/lib/edit";
import type { Trend } from "@/lib/mock-data";
import { HeroBackdrop } from "@/components/edit/HeroBackdrop";

/** One orchestrated entrance: the words rise in reading order, once. */
function Words({ text, start = 0, className = "" }: { text: string; start?: number; className?: string }) {
  return (
    <span className={className}>
      {text.split(" ").map((word, i, all) => (
        <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <span className="tx-rise inline-block" style={{ "--i": start + i } as CSSProperties}>
            {word}
            {i < all.length - 1 ? " " : ""}
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * Landing cover over a contact sheet of the season's real product photos, with a loupe that finds
 * the colour in them. The promise in English, its Hindi echo, and the two ways in.
 */
export function HeroRail({ backdrop, season, pieces, labels }: { backdrop: Trend[]; season: Season; pieces: number; labels: number }) {
  return (
    <section aria-labelledby="cover-heading" className="relative isolate overflow-hidden bg-[var(--night)] text-[var(--night-ink)]">
      <HeroBackdrop items={backdrop} />
      <div className="mx-auto flex min-h-[min(92svh,56rem)] w-full max-w-[1320px] flex-col items-center justify-center px-5 py-[clamp(5rem,10vw,8rem)] text-center sm:px-8">
        <h1 id="cover-heading" data-cover-copy className="font-display text-[clamp(3rem,7.6vw,8rem)] font-bold leading-[0.9] tracking-[-0.045em] [text-shadow:0_2px_40px_rgba(0,0,0,0.45)]">
          <Words text="Indian labels," />
          <br />
          <Words text="before they go viral." start={2} />
        </h1>
        <p lang="hi" data-cover-copy className="mt-5 font-display text-[clamp(1.5rem,3.6vw,2.9rem)] font-medium leading-tight text-[var(--signal)]">
          <Words text="वायरल होने से पहले" start={6} />
        </p>
        <p data-cover-copy className="tx-fade mt-7 max-w-[34rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-[var(--night-muted)]" style={{ "--i": 11 } as CSSProperties}>
          {season === "WINTER" ? "This winter’s" : "This summer’s"} best pieces from independent Indian labels, and the labels creators post about most, updated every week.
        </p>
        <div data-cover-copy className="tx-fade mt-9 flex flex-wrap justify-center gap-3" style={{ "--i": 12 } as CSSProperties}>
          <a href="#season-picks" className="inline-flex min-h-[52px] items-center bg-[var(--night-ink)] px-8 text-[15px] font-semibold text-[var(--night)] hover:bg-white">
            Shop the best of {season === "WINTER" ? "winter" : "summer"}
          </a>
          <a href="#lanes" className="inline-flex min-h-[52px] items-center border border-[var(--night-ink)] px-8 text-[15px] font-semibold hover:bg-[var(--night-ink)] hover:text-[var(--night)]">
            Find your lane
          </a>
        </div>
        {pieces > 0 && (
          <p data-cover-copy className="tx-fade mt-8 text-[15px] text-[var(--night-muted)]" style={{ "--i": 13 } as CSSProperties}>
            {pieces.toLocaleString("en-IN")} pieces from {labels > 0 ? `${labels} independent labels` : "independent labels"}, refreshed every week.
          </p>
        )}
      </div>
    </section>
  );
}
