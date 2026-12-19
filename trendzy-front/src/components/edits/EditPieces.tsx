import { useQueries } from "@tanstack/react-query";
import { Img } from "@/components/Img";
import { discountPercent, formatPrice } from "@/lib/format";
import { brandPageQuery, findPiece, inPlace, useProductView } from "@/lib/product-view";
import { editSource, sponsorLabel, type Edit } from "@/lib/edits";

const pieceLink = (brand: string, key: string) =>
  `/brand/${encodeURIComponent(brand)}?piece=${encodeURIComponent(key)}&by=${encodeURIComponent(brand)}`;

/**
 * An edit's pieces, read from each label's live catalogue (the same cached brand pages the product view uses):
 * the price and photos are the store's current ones, and a piece the store no longer lists is left out.
 * Every card of a paid edit carries its disclosure, not just the page header.
 */
export function EditPieces({ edit }: { edit: Edit }) {
  const { openPieceKey } = useProductView();
  const brands = [...new Set(edit.pieces.map((p) => p.brand))];
  const pages = useQueries({ queries: brands.map((brand) => ({ ...brandPageQuery(brand), retry: 1 })) });
  const page = (brand: string) => pages[brands.indexOf(brand)];
  const label = sponsorLabel(edit);
  const items = edit.pieces.map((ref) => {
    const query = page(ref.brand);
    return { ref, pending: query?.isPending ?? false, piece: query?.data ? findPiece(query.data, ref.key) : null };
  });
  const shown = items.filter((item) => item.pending || item.piece);
  const settled = items.every((item) => !item.pending);

  if (settled && !shown.length) {
    return (
      <p className="border border-[var(--night-line)] p-6 text-[16px] text-[var(--night-muted)]">
        These pieces have sold out or left their stores. See the other edits for what is in stock now.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
      {shown.map(({ ref, piece }, i) => {
        if (!piece) {
          return (
            <li key={ref.key} aria-hidden className="min-w-0">
              <div className="aspect-[4/5] animate-pulse bg-[var(--night-line)] motion-reduce:animate-none" />
              <div className="mt-3 h-5 w-2/3 animate-pulse bg-[var(--night-line)] motion-reduce:animate-none" />
            </li>
          );
        }
        const p = piece.product;
        const price = formatPrice(p.price, p.currency);
        const off = discountPercent(p.price, p.originalPrice);
        return (
          <li key={ref.key} className="group/piece relative min-w-0">
            <div className="relative aspect-[4/5] overflow-hidden bg-white">
              <Img src={p.imageUrl} alt={`${p.title} by ${piece.brand}`} width={560} eager={i < 2}
                className="h-full w-full object-cover transition-transform duration-500 group-hover/piece:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover/piece:scale-100" />
              {label && (
                <span className="absolute left-2 top-2 bg-[var(--night)]/85 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--night-ink)]">
                  {label}
                </span>
              )}
            </div>
            <p className="mt-3 font-display text-[17px] font-semibold leading-tight group-hover/piece:text-[var(--signal)] sm:text-[19px]">{piece.brand}</p>
            <h3 className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[var(--night-muted)] sm:text-[14.5px]">{p.title}</h3>
            <p className="mt-1.5 text-[15px] font-semibold tabular-nums">
              {price}
              {off ? <span className="ml-2 text-[13px] font-normal text-[var(--signal)]">{off}% off</span> : null}
            </p>
            <a
              href={pieceLink(ref.brand, ref.key)}
              onClick={(event) => inPlace(event, () => openPieceKey(ref.key, ref.brand, editSource(edit)))}
              aria-label={`${p.title} by ${piece.brand}, ${price}${label ? `, ${label}` : ""}`}
              className="absolute inset-0 z-[1] focus-visible:outline-offset-4"
            />
          </li>
        );
      })}
    </ul>
  );
}
