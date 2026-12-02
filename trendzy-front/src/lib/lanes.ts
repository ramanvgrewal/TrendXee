import type { Trend } from "@/lib/mock-data";
import type { ProductAudience } from "@/lib/audience";

/** A product as a lane card slide or the day's featured piece shows it. */
export type RotationItem = {
  /** Trend id (for click tracking). */
  id: string;
  brand: string;
  title: string;
  image: string;
  imageUrls?: string[];
  shopUrl: string;
  category?: string;
  trendName: string;
  /** First sentence or two of the AI summary. */
  summary: string;
  score: number;
  price?: number;
  originalPrice?: number;
  currency?: string;
  subcategory?: string;
  audience?: ProductAudience;
};

function shortSummary(text: string, max = 190) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const sentences = clean.match(/[^.!?]+[.!?]+/g) ?? [clean];
  let out = "";
  for (const sentence of sentences) {
    if ((out + sentence).length > max) break;
    out += sentence;
  }
  return (out || clean.slice(0, max - 1).replace(/\s+\S*$/, "") + "…").trim();
}

export function toRotationItem(t: Trend, laneId: string): RotationItem {
  const u = t.products.underdog!;
  return {
    id: t.id,
    brand: u.brandName || "",
    title: u.title || "",
    image: u.imageUrl || "",
    imageUrls: u.imageUrls,
    shopUrl: u.shopUrl || "",
    category: laneId,
    trendName: t.name,
    summary: shortSummary(t.aiSummary),
    score: Math.round(t.trendScore || 0),
    price: u.price || undefined,
    originalPrice: u.originalPrice || undefined,
    currency: u.currency || undefined,
    subcategory: t.subcategory || undefined,
    audience: u.audience,
  };
}

/** Match the public API's lane aliases without changing stored product categories. */
const LANE_CATEGORIES: Record<string, string[]> = {};

export function belongsToLane(trend: Trend, laneId: string) {
  const allowed = LANE_CATEGORIES[laneId] ?? [laneId];
  return allowed.includes(trend.aestheticId);
}
