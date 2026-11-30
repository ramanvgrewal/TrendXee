import { TrendCard } from "@/components/TrendCard";
import { ScrollReveal } from "@/motion/ScrollReveal";
import type { Trend } from "@/lib/mock-data";
import { useProductView } from "@/lib/product-view";

/**
 * A grid of TrendXee picks. Each opens the site's product view over the page; `from` names the page for
 * click tracking ("lane", "search", "archive"). Tiles reveal in a short stagger per loaded batch.
 */
export function TrendBoard({
  trends,
  from,
  archivedContext = false,
  onUnarchived,
  batchSize = 12,
}: {
  trends: Trend[];
  from: string;
  archivedContext?: boolean;
  onUnarchived?: (id: string) => void;
  batchSize?: number;
}) {
  const { openTrend } = useProductView();
  return (
    <ul aria-label="Products" className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
      {trends.map((trend, i) => (
        <ScrollReveal as="li" key={trend.id} index={i % batchSize} y={24} className="min-w-0">
          <TrendCard
            trend={trend}
            onOpen={(t) => openTrend(t, from)}
            archivedContext={archivedContext}
            onUnarchived={() => onUnarchived?.(trend.id)}
            priority={i < 3}
          />
        </ScrollReveal>
      ))}
    </ul>
  );
}
