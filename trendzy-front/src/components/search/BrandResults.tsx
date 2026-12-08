import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Img } from "@/components/Img";
import { useWeeklyPickForBrand, WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { useEpisodePlacement } from "@/components/useEpisodePlacement";
import { productKeyOf } from "@/lib/edit";
import { formatPrice } from "@/lib/format";
import { oneBrandQuery, type Maker, type MakerPiece } from "@/lib/search";
import type { AudienceFilter } from "@/lib/audience";

/**
 * Search results, answered by brand, highest hype first. Nothing here leaves TrendXee: a brand opens its
 * page on TrendXee, and a piece opens on its brand's page (on the piece's own tab), where Buy leads to the store.
 */

/** The subcategory most of a label's matching pieces sit in, when one clearly leads; its page opens on that tab. */
export function leadingSubcategory(pieces: MakerPiece[]): string | undefined {
  const counts = new Map<string, number>();
  for (const p of pieces) if (p.subcategory) counts.set(p.subcategory, (counts.get(p.subcategory) ?? 0) + 1);
  let best: string | undefined;
  let most = 0;
  for (const [sub, n] of counts) if (n > most) { best = sub; most = n; }
  return best && most * 2 >= pieces.length ? best : undefined;
}

function hypeLabel(score?: number) {
  return score && score > 0 ? `Hype ${Math.round(score)}` : null;
}

function PieceLink({ brand, piece, compact, onNavigate }: { brand: string; piece: MakerPiece; compact: boolean; onNavigate?: () => void }) {
  const price = formatPrice(piece.price, piece.currency);
  return (
    <Link
      to="/brand/$name"
      params={{ name: brand }}
      search={(previous) => ({ audience: previous.audience, piece: productKeyOf(piece.shopUrl), by: brand })}
      state={(previous) => ({ ...previous, productFrom: "search", productDepth: undefined })}
      onClick={onNavigate}
      title={piece.title}
      className="group/piece block min-w-0"
    >
      <span className="block aspect-[3/4] overflow-hidden bg-cream">
        <Img src={piece.imageUrl} width={compact ? 320 : 640} alt={`${piece.title} by ${brand}`} className="h-full w-full object-cover transition-transform duration-300 group-hover/piece:scale-[1.03]" />
      </span>
      {!compact && (
        <>
          <span className="mt-2 line-clamp-2 text-[13px] leading-snug text-ink/85">{piece.title}</span>
          {price && <span className="mt-0.5 block text-[13px] font-semibold tabular-nums">{price}</span>}
        </>
      )}
    </Link>
  );
}

export function BrandRow({ maker, compact = false, onNavigate, query, audience }: {
  maker: Maker; compact?: boolean; onNavigate?: () => void; query?: string; audience?: AudienceFilter;
}) {
  const tab = leadingSubcategory(maker.pieces);
  const weekly = useWeeklyPickForBrand(maker.brand);
  const jacketMatches = weekly && query && /\b(?:jackets?|leather)\b/i.test(query)
    ? maker.pieces.filter(piece => piece.category?.toUpperCase() === "OUTERWEAR" && /\bjackets?\b/i.test(`${piece.title} ${piece.subcategory ?? ""}`))
    : [];
  const jackets = useEpisodePlacement(jacketMatches.length ? "jacket_search" : undefined);
  const matchingJacketsLink = jacketMatches.length > 0 && (
    <Link to="/brand/$name" params={{ name: maker.brand }}
      search={(previous) => ({ audience: audience === "ALL" ? undefined : audience ?? previous.audience, lane: "outerwear", tab: leadingSubcategory(jacketMatches), via: "jacket_search" })}
      hash="shop" ref={jackets.ref}
      onClick={() => { jackets.recordClick(); onNavigate?.(); }}
      onAuxClick={event => { if (event.button === 1) jackets.recordClick(); }}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-clay-ink underline underline-offset-4">
      See matching jackets <span aria-hidden>→</span>
    </Link>
  );
  const hype = hypeLabel(maker.score);
  // "Show all": every matching piece from this brand, loaded here instead of leaving the results.
  const [expanded, setExpanded] = useState(false);
  const all = useQuery(oneBrandQuery(query ?? "", audience ?? "ALL", maker.brand, expanded && !!query));
  const pieces = expanded && all.data ? all.data.pieces.filter((p) => p.shopUrl && p.imageUrl) : maker.pieces;
  const more = maker.count - pieces.length;
  const brandLink = (className: string, children: React.ReactNode) => (
    <Link to="/brand/$name" params={{ name: maker.brand }} search={(previous) => ({ audience: previous.audience, ...(tab ? { tab } : {}) })}
      hash={tab ? "shop" : undefined} onClick={onNavigate} className={className}>
      {children}
    </Link>
  );

  if (compact) {
    return (
      <li className="px-3 py-2">
        <div className="flex items-baseline justify-between gap-3">
          {brandLink("min-w-0 truncate font-display text-lg font-bold hover:text-[var(--signal)]", <>{maker.brand}<WeeklyPickLabel brand={maker.brand} /></>)}
          <span className="shrink-0 text-[13px] tabular-nums text-ink/60">
            {hype && <>{hype} · </>}{maker.count} {maker.count === 1 ? "match" : "matches"}
          </span>
        </div>
        {matchingJacketsLink}
        <div className="mt-2 grid grid-cols-4 gap-2">
          {maker.pieces.slice(0, 4).map((p) => <PieceLink key={p.shopUrl} brand={maker.brand} piece={p} compact onNavigate={onNavigate} />)}
        </div>
      </li>
    );
  }

  return (
    <li className="border-b border-ink/15 py-7 first:pt-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          {brandLink("min-w-0 break-words font-display text-[clamp(1.6rem,3vw,2.2rem)] font-bold leading-tight tracking-[-0.02em] hover:text-[var(--signal)]", <>{maker.brand}<WeeklyPickLabel brand={maker.brand} /></>)}
          {hype && <span className="bg-[var(--signal)] px-2 py-1 text-[12px] font-semibold text-[var(--on-signal)]">{hype}</span>}
          <span className="text-[14px] tabular-nums text-ink/60">{maker.count} matching {maker.count === 1 ? "piece" : "pieces"}</span>
        </div>
        {matchingJacketsLink || brandLink("inline-flex min-h-11 items-center text-[14px] font-semibold underline decoration-ink/30 underline-offset-4 hover:text-[var(--signal)]",
          <>See {maker.brand} <span aria-hidden className="ml-1">→</span></>)}
      </div>
      <div className={expanded
        ? "grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5 lg:grid-cols-6"
        : "-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden"}>
        {pieces.map((p) => (
          <div key={p.shopUrl} className={expanded ? "min-w-0" : "w-[38vw] shrink-0 snap-start sm:w-auto"}>
            <PieceLink brand={maker.brand} piece={p} compact={false} onNavigate={onNavigate} />
          </div>
        ))}
      </div>
      {more > 0 && query && (
        <button type="button" onClick={() => setExpanded(true)} disabled={expanded && all.isFetching}
          className="mt-4 inline-flex min-h-11 items-center border border-ink/30 px-5 text-[14px] font-semibold hover:bg-ink hover:text-paper disabled:cursor-wait disabled:opacity-60">
          {expanded && all.isFetching ? "Loading…" : `Show all ${maker.count} from ${maker.brand}`}
        </button>
      )}
      {expanded && all.isError && <p className="mt-3 text-[14px] text-ink/65">Couldn't load the rest. {brandLink(`font-semibold ${"underline underline-offset-4"}`, <>See {maker.brand}</>)}</p>}
    </li>
  );
}
