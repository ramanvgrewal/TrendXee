import { BookmarkButton } from "@/components/BookmarkButton";
import { ProductTile } from "@/components/product/ProductTile";
import type { Trend } from "@/lib/mock-data";
import { aesthetics } from "@/lib/mock-data";
import { laneLabel } from "@/lib/format";
import { audienceLabel } from "@/lib/audience";
import { belongsToLane } from "@/lib/lanes";
import { trendHref } from "@/lib/product-view";

export function trendImage(trend: Trend) {
  return trend.products?.underdog?.imageUrl || "";
}

export function trendLane(trend: Trend) {
  return aesthetics.find((a) => belongsToLane(trend, a.id));
}

export function firstSentence(text: string, max = 150) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  const sentence = clean.match(/^[^.!?]+[.!?]/)?.[0] ?? clean;
  return sentence.length > max ? sentence.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : sentence;
}

/** A TrendXee pick in a grid (lanes, search, archive): the product tile plus the save button. */
export function TrendCard({
  trend,
  onOpen,
  archivedContext = false,
  onUnarchived,
  priority = false,
}: {
  trend: Trend;
  onOpen: (trend: Trend) => void;
  archivedContext?: boolean;
  onUnarchived?: () => void;
  priority?: boolean;
}) {
  const u = trend.products?.underdog;
  const lane = trendLane(trend);
  const title = u?.title || trend.name;
  const brand = u?.brandName || (lane ? laneLabel(lane.name) : "TrendXee");
  return (
    <ProductTile
      href={trendHref(trend)}
      onOpen={() => onOpen(trend)}
      image={trendImage(trend)}
      alt={`${title}${u?.brandName ? ` by ${u.brandName}` : ""}`}
      brand={brand}
      title={title}
      price={u?.price}
      originalPrice={u?.originalPrice}
      currency={u?.currency}
      category={trend.aestheticId}
      note={u?.audience ? audienceLabel(u.audience) : undefined}
      eager={priority}
      action={<BookmarkButton trendId={trend.id} trendName={title} knownArchived={archivedContext} onUnarchived={onUnarchived} />}
    />
  );
}
