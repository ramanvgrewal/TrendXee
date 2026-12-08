import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { formatPrice } from "@/lib/format";
import { shortDate, timeAgo, type Drop } from "@/lib/edit";
import { inPlace, pieceHref, useProductView, type Piece } from "@/lib/product-view";

/**
 * New products the labels put on their own stores in the last few weeks,
 * newest first, one per label. Always a night band, in both themes.
 */
export function JustDropped({ items, days, readAt, now }: { items: Drop[]; days: number; readAt?: string; now: number }) {
  const { openPiece } = useProductView();
  if (items.length < 4) return null;
  const read = shortDate(readAt);
  return (
    <section aria-labelledby="drops-heading" className="bg-[var(--night)] px-5 py-[clamp(4.5rem,9vw,7.5rem)] text-[var(--night-ink)] sm:px-8">
      <div className="mx-auto grid max-w-[1360px] gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionTitle id="drops-heading" title="Just dropped" hindi="अभी-अभी आया" tone="dark">
            New pieces the labels put on their own stores in the last {days === 21 ? "three weeks" : `${days} days`}, newest first.
            {read && ` We check every label's store once a week, last on ${read}.`}
          </SectionTitle>
          <p className="mt-6 flex items-center gap-2.5 text-[15px] text-[var(--night-muted)]">
            <span aria-hidden className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--signal)] opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[var(--signal)]" />
            </span>
            {items.length} drops from {new Set(items.map((d) => d.brand)).size} labels
          </p>
        </div>

        <ol className="divide-y divide-[var(--night-line)] border-y border-[var(--night-line)]">
          {items.map((d) => {
            const price = formatPrice(d.price, d.currency);
            const piece: Piece = { product: d, brand: d.brand, category: d.category, subcategory: d.subcategory };
            return (
              <li key={d.shopUrl}>
                <a
                  href={pieceHref(piece)}
                  onClick={(event) => inPlace(event, () => openPiece(piece, "just_dropped"))}
                  className="group/drop grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-4 py-4 transition-colors hover:bg-white/[0.04] sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:gap-6"
                >
                  <div className="aspect-[3/4] overflow-hidden bg-[var(--night-line)]">
                    <Img src={d.imageUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover/drop:scale-[1.06]" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[clamp(1.1rem,1.6vw,1.35rem)] font-semibold leading-tight group-hover/drop:text-[var(--signal)]">{d.brand}<WeeklyPickLabel brand={d.brand} /></p>
                    <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-[var(--night-muted)]">{d.title}</p>
                    {d.subcategory && <p className="mt-1 text-[13px] text-[var(--night-faint)]">{d.subcategory}</p>}
                  </div>
                  <div className="text-right">
                    {price && <p className="text-[16px] font-semibold tabular-nums">{price}</p>}
                    <p className="mt-1 whitespace-nowrap text-[13px] text-[var(--night-faint)]">{timeAgo(d.publishedAt, now)}</p>
                  </div>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
