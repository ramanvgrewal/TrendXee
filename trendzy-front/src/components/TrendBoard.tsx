import { TrendCard } from "@/components/TrendCard";
import { StoreTile } from "@/components/edit/EditTiles";
import { ScrollReveal } from "@/motion/ScrollReveal";
import type { ArchivedPiece, ArchivedTrend } from "@/lib/archiveApi";
import { useProductView } from "@/lib/product-view";

/** Saved products open over the archive, with catalogue snapshots alongside older ranked saves. */
export function TrendBoard({ items }: { items: (ArchivedTrend | ArchivedPiece)[] }) {
  const { openTrend } = useProductView();
  return (
    <ul aria-label="Products" className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item, i) => (
        <ScrollReveal as="li" key={item.id} index={i % 12} y={24} className="min-w-0">
          {"trendSnapshot" in item ? (
            <TrendCard trend={item.trendSnapshot} onOpen={trend => openTrend(trend, "archive")}
              archiveId={item.id} archivedContext priority={i < 3} />
          ) : (
            <StoreTile product={item.product} brand={item.brand} category={item.category}
              subcategory={item.subcategory} from="archive" archived />
          )}
        </ScrollReveal>
      ))}
    </ul>
  );
}
