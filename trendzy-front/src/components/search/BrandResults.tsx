import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { productKeyOf } from "@/lib/edit";
import { formatPrice } from "@/lib/format";
import type { Maker, MakerPiece } from "@/lib/search";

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

export function BrandRow({ maker, compact = false, onNavigate }: { maker: Maker; compact?: boolean; onNavigate?: () => void }) {
  const tab = leadingSubcategory(maker.pieces);
  const hype = hypeLabel(maker.score);
  const more = maker.count - maker.pieces.length;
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
          {brandLink("min-w-0 truncate font-display text-lg font-bold hover:text-[var(--signal)]", maker.brand)}
          <span className="shrink-0 text-[13px] tabular-nums text-ink/60">
            {hype && <>{hype} · </>}{maker.count} {maker.count === 1 ? "match" : "matches"}
          </span>
        </div>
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
          {brandLink("min-w-0 break-words font-display text-[clamp(1.6rem,3vw,2.2rem)] font-bold leading-tight tracking-[-0.02em] hover:text-[var(--signal)]", maker.brand)}
          {hype && <span className="bg-[var(--signal)] px-2 py-1 text-[12px] font-semibold text-[var(--on-signal)]">{hype}</span>}
          <span className="text-[14px] tabular-nums text-ink/60">{maker.count} matching {maker.count === 1 ? "piece" : "pieces"}</span>
        </div>
        {brandLink("inline-flex min-h-11 items-center text-[14px] font-semibold underline decoration-ink/30 underline-offset-4 hover:text-[var(--signal)]",
          <>See {maker.brand} <span aria-hidden className="ml-1">→</span></>)}
      </div>
      <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {maker.pieces.slice(0, 6).map((p, i) => (
          <div key={p.shopUrl} className={`w-[38vw] shrink-0 snap-start sm:w-auto ${i >= 4 ? "sm:hidden lg:block" : ""}`}>
            <PieceLink brand={maker.brand} piece={p} compact={false} onNavigate={onNavigate} />
          </div>
        ))}
        {more > 0 && (
          <div className="w-[38vw] shrink-0 snap-start sm:hidden">
            {brandLink("flex aspect-[3/4] items-center justify-center border border-ink/25 p-3 text-center text-[14px] font-semibold hover:bg-cream",
              <>+{more} more from {maker.brand}</>)}
          </div>
        )}
      </div>
    </li>
  );
}
