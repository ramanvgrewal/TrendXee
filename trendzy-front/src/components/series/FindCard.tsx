import { Img } from "@/components/Img";
import { inPlace, useProductView } from "@/lib/product-view";
import { rupees, type Find } from "@/lib/before-trending";

const pieceLink = (brand: string, key: string) =>
  `/brand/${encodeURIComponent(brand)}?piece=${encodeURIComponent(key)}&by=${encodeURIComponent(brand)}`;

/** One piece in a Before It Was Trending look: photo, the label selling it, title, price. Opens the live product view. */
export function FindCard({ find, from, eager = false }: { find: Find; from: string; eager?: boolean }) {
  const { openPieceKey } = useProductView();
  return (
    <li className="group/find relative min-w-0 snap-start">
      <div className="relative aspect-[4/5] overflow-hidden bg-white">
        <Img src={find.imageUrl} alt={`${find.title} by ${find.brand}`} width={560} eager={eager}
          className="h-full w-full object-cover transition-transform duration-500 group-hover/find:scale-[1.04]" />
      </div>
      <p className="mt-3 font-display text-[17px] font-semibold leading-tight group-hover/find:text-[var(--signal)] sm:text-[19px]">{find.brand}</p>
      <h4 className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[var(--night-muted)] sm:text-[14.5px]">{find.title}</h4>
      <p className="mt-1.5 text-[15px] font-semibold tabular-nums">{rupees(find.price)}</p>
      <a
        href={pieceLink(find.brand, find.key)}
        onClick={(event) => inPlace(event, () => openPieceKey(find.key, find.brand, from))}
        aria-label={`${find.title} by ${find.brand}, ${rupees(find.price)}`}
        className="absolute inset-0 z-[1] focus-visible:outline-offset-4"
      />
    </li>
  );
}
