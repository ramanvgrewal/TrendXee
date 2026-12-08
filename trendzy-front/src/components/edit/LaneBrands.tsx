import { useWeeklyBrandPick, WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { useEpisodePlacement } from "@/components/useEpisodePlacement";
import { useMemo, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { RatingChip } from "@/components/edit/Stars";
import { useFollowPreview } from "@/components/edit/FollowPreview";
import { compactCount, laneCategories, laneCount, laneNoun, lanePlural, markedFirst, MARKING_NOTE, namesTheLane, type LaneLabel, type LaneLabels } from "@/lib/edit";
import { productImageFit } from "@/lib/format";
import { AudienceSwitch } from "@/components/AudienceSwitch";
import type { AudienceFilter } from "@/lib/audience";

const PAGE = 20;
/** Below this many pieces a label goes in the short list at the end. */
const FULL_RANGE = 4;

/**
 * A lane, label first: every label with pieces in this lane, with its reach and a few of
 * those pieces. Opening one shows only this lane on its brand page, split by style.
 */
export function LaneBrands({ laneId, labels, failed, audience = "ALL", onAudience }: {
  laneId: string;
  labels?: LaneLabels;
  failed?: boolean;
  audience?: AudienceFilter;
  onAudience?: (next: AudienceFilter) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"hype" | "pieces">("hype");
  const [shown, setShown] = useState(PAGE);
  const { bind, layer } = useFollowPreview();
  const noun = laneNoun(laneId);
  const all = useMemo(() => labels?.brands ?? [], [labels]);
  // Men / Women: the API counts each label's pieces for each, unisex ones for both.
  const counts = all.length && all.every((b) => b.men != null && b.women != null)
    ? { ALL: all.length, MEN: all.filter((b) => b.men! > 0).length, WOMEN: all.filter((b) => b.women! > 0).length }
    : undefined;
  const fit: AudienceFilter = counts && audience !== "ALL" && counts[audience] > 0 ? audience : "ALL";
  const fitted = useMemo(() => fit === "ALL" ? all : all.flatMap((b) => {
    const n = (fit === "MEN" ? b.men : b.women) ?? 0;
    return n > 0 ? [{ ...b, count: n, images: (fit === "MEN" ? b.menImages : b.womenImages) ?? b.images }] : [];
  }), [all, fit]);

  const { main, few } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? fitted.filter((b) => b.brand.toLowerCase().includes(q) || (b.handle ?? "").toLowerCase().includes(q)) : fitted;
    // The API sends labels by hype score.
    const sorted = markedFirst(order === "pieces" ? [...list].sort((a, b) => b.count - a.count || (b.score ?? 0) - (a.score ?? 0)) : list, fit);
    return { main: sorted.filter((b) => b.count >= FULL_RANGE), few: sorted.filter((b) => b.count < FULL_RANGE) };
  }, [fitted, query, order, fit]);
  const weekly = useWeeklyBrandPick();
  const showJackets = laneId === "outerwear" && !query.trim() && fitted.some((label) => label.brand === weekly?.brand);
  const jackets = useEpisodePlacement(showJackets ? "outerwear_lane" : undefined);

  return (
    <section aria-labelledby="lane-labels-heading" className="mx-auto w-full max-w-[1440px] px-5 pt-5 sm:px-8 lg:pt-7">
      <h2 id="lane-labels-heading" className="sr-only">Labels with {noun}</h2>
      {all.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 pb-4">
          <label className="flex min-h-12 min-w-[min(16rem,100%)] flex-1 items-center gap-3 border border-ink/25 px-4 focus-within:border-ink">
            <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-ink/60" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="9" cy="9" r="6" /><path d="M14 14l4 4" /></svg>
            <span className="sr-only">Find a label</span>
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
              placeholder="Find a label"
              className="w-full bg-transparent text-[16px] outline-none placeholder:text-ink/45"
            />
          </label>
          <div role="group" aria-label="Order" className="flex">
            {([["hype", "Highest hype"], ["pieces", "Most pieces"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={order === id}
                onClick={() => { setOrder(id); setShown(PAGE); }}
                className={`min-h-12 border border-ink px-5 text-[15px] font-semibold first:border-r-0 ${order === id ? "bg-ink text-paper" : "hover:bg-ink/[0.05]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {counts && onAudience && (counts.MEN < counts.ALL || counts.WOMEN < counts.ALL) && (
            <AudienceSwitch value={fit} counts={counts} onChange={(next) => { onAudience(next); setShown(PAGE); }} />
          )}
          {fit !== "ALL" && <p className="w-full text-[13px] text-ink/60">{MARKING_NOTE}</p>}
        </div>
      )}

      {showJackets && weekly && (
        <Link to="/brand/$name" params={{ name: weekly.brand }} search={{ lane: laneId, via: "outerwear_lane" }} hash="shop"
          ref={jackets.ref} onClick={jackets.recordClick} onAuxClick={event => { if (event.button === 1) jackets.recordClick(); }}
          className="group mb-5 flex min-h-14 items-center gap-3 border-y border-border bg-raised/60 px-3 py-2.5 hover:bg-raised">
          <span className="size-12 shrink-0 overflow-hidden bg-cream"><Img src={weekly.image} alt="" width={160} className="h-full w-full object-cover" /></span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-clay-ink">TrendXee pick of the week</span>
            <span className="font-display text-lg font-semibold leading-tight group-hover:underline">Explore {weekly.brand} jackets</span>
          </span>
          <span aria-hidden className="ml-auto px-2 text-ink/65">→</span>
        </Link>
      )}

      {main.length > 0 && (
        <ul className="border-t border-ink">
          {main.slice(0, shown).map((b, i) => <LabelRow key={b.brand} label={b} laneId={laneId} eager={i < 3} styles={fit === "ALL"} />)}
        </ul>
      )}
      {main.length > shown && (
        <div className="mt-10 flex flex-col items-center gap-3">
          <p className="text-[13px] text-ink/60">Showing {shown} of {main.length} labels</p>
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="inline-flex min-h-[52px] items-center border border-ink px-8 text-[15px] font-semibold hover:bg-ink hover:text-paper">
            Show more labels
          </button>
        </div>
      )}

      {few.length > 0 && (
        <div className="mt-16">
          <h3 id="lane-few-heading" className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-bold tracking-[-0.02em]">Smaller ranges</h3>
          <p className="mt-2 max-w-[38rem] text-[15px] text-ink/65">Labels with just a few {lanePlural(laneId)} on TrendXee so far.</p>
          <ul className="mt-5 grid border-t border-ink sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
            {few.map((b) => (
              <li key={b.brand}>
                <Link
                  to="/brand/$name"
                  params={{ name: b.brand }}
                  search={{ lane: laneId }}
                  {...bind(b.images[0], b.brand)}
                  className="group/row flex min-h-14 items-center justify-between gap-4 border-b border-ink/15 py-3"
                >
                  <span className="truncate font-display text-[1.3rem] font-bold leading-tight group-hover/row:text-[var(--signal)]">{b.brand}<WeeklyPickLabel brand={b.brand} /></span>
                  <span className="shrink-0 text-[14px] tabular-nums text-ink/65">{laneCount(laneId, b.count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {all.length > 0 && main.length === 0 && few.length === 0 && (
        <p className="mt-10 text-[17px]">No label matches “{query}”. Try part of the name, or their Instagram handle.</p>
      )}
      {failed ? (
        <p className="mt-8 text-[17px] text-ink/70" role="status">
          Labels are temporarily unavailable.{" "}
          <button type="button" className="font-semibold underline" onClick={() => router.invalidate()}>Try again</button>
        </p>
      ) : labels && all.length === 0 ? (
        <p className="mt-8 max-w-[38rem] text-[17px] text-ink/70">
          No label has {noun} on TrendXee right now.{" "}
          <Link to="/brands" className="font-semibold text-ink underline">Browse every label</Link> instead.
        </p>
      ) : null}
      {layer}
    </section>
  );
}

/** `styles`: list the label's styles with their counts (counted over all its pieces, so only without a Men / Women filter). */
function LabelRow({ label: b, laneId, eager, styles }: { label: LaneLabel; laneId: string; eager: boolean; styles: boolean }) {
  // A style that only repeats the lane ("Sneakers" in Sneakers) says nothing, so it isn't listed.
  const named = b.subcategories.filter((s) => !namesTheLane(laneId, s.name));
  const subs = named.slice(0, 3);
  const more = b.styles - subs.length - (named.length < b.subcategories.length ? 1 : 0);
  const followers = compactCount(b.followers);
  const fit = productImageFit(laneCategories(laneId)[0], true);
  return (
    <li>
      <Link
        to="/brand/$name"
        params={{ name: b.brand }}
        search={{ lane: laneId }}
        className="group/row grid gap-4 border-b border-ink/15 py-5 hover:bg-ink/[0.03] sm:py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-center lg:gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,36rem)]"
      >
        <span className="min-w-0">
          <span className="block truncate font-display text-[clamp(1.6rem,3vw,2.5rem)] font-bold leading-[1.05] tracking-[-0.03em] group-hover/row:text-[var(--signal)]">
            {b.brand}
          </span>
          <WeeklyPickLabel brand={b.brand} />
          <span className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[15px]">
            <b className="font-semibold tabular-nums">{laneCount(laneId, b.count)}</b>
            {followers && <span className="text-ink/65">{followers} followers</span>}
            {b.score ? <span className="text-ink/65">Hype score {b.score.toFixed(1)}</span> : null}
            <RatingChip average={b.ratingAverage} count={b.ratingCount} className="text-ink/65" />
          </span>
          {styles && subs.length > 0 && (
            <span className="mt-1.5 block text-[14px] leading-snug text-ink/60">
              {subs.map((s) => `${s.name} ${s.count}`).join(", ")}
              {more > 0 && `, and ${more} more ${more === 1 ? "style" : "styles"}`}
            </span>
          )}
        </span>
        <span className="grid grid-cols-4 gap-2" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="aspect-[3/4] overflow-hidden bg-cream">
              {b.images[i] && <Img src={b.images[i]} width={320} eager={eager} className={`h-full w-full ${fit}`} />}
            </span>
          ))}
        </span>
      </Link>
    </li>
  );
}
