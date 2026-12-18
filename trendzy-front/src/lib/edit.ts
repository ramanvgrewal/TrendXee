import { apiUrl, CatalogRequestError, normalizeProduct, normalizeTrend } from "@/lib/api";
import type { ProductMatch, Trend } from "@/lib/mock-data";

/** "The Indian Edit" feeds served by /api/v2/edit. */

export type Season = "WINTER" | "SUMMER";

export type HeatBrand = {
  brand: string;
  handle?: string;
  followers?: number;
  postsPerWeek?: number;
  engagementRate?: number;
  daysSinceLastPost?: number;
  /** Creators who posted about the label in the last 7 days (hype scored from creator buzz). */
  creators7?: number;
  score?: number;
  pieces?: number;
  imageUrl?: string;
  pickTitle?: string;
  /** Products in the brand's store catalogue. */
  catalogCount?: number;
};

export type BrandGroup = {
  /** Null for categories that come only from the brand's store catalogue. */
  trendId: string | null;
  category: string;
  subcategory: string;
  trendScore?: number;
  pick: ProductMatch;
  products: ProductMatch[];
};

/** A creator's post about a label, from its creator-buzz week. */
export type CreatorPost = {
  url: string;
  author: string;
  likes?: number | null;
  comments?: number;
  plays?: number | null;
  takenAt?: number;
  reel?: boolean;
};

export type BrandSignals = {
  followers?: number;
  postsPerWeek?: number;
  engagementRate?: number;
  daysSinceLastPost?: number;
  trendScore?: number;
  /** 2 when the hype score comes from creator buzz; the fields below are set then. */
  scoreVersion?: number;
  creators7?: number;
  posts7?: number;
  reels7?: number;
  collabs7?: number;
  engagement7?: number;
  views7?: number;
  /** This week's creator posts against the weekly average of the 3 weeks before (1 = steady). */
  momentum?: number | null;
  /** The week was scaled up from a shorter read of a busy label's posts. */
  buzzEstimated?: boolean;
  buzzCollectedAt?: number;
  topCreatorPosts?: CreatorPost[];
  /** Likes + comments per post on the label's own page, from its profile read. */
  engagementPerPost?: number;
  ownPostPoints?: number;
};

export type BrandPageData = {
  brand: string;
  codAvailable?: boolean;
  handle?: string;
  signals?: BrandSignals;
  score?: number;
  season: Season;
  seasonPick?: (ProductMatch & { trendId: string; subcategory: string }) | null;
  groups: BrandGroup[];
  /** When the brand's own store was last read, and how many products it listed. */
  catalogueFetchedAt?: string;
  storeTotal?: number;
  /** How many products the label's whole store marks for men, women and unisex (not only the ones listed). */
  storeAudience?: { MEN?: number; WOMEN?: number; UNISEX?: number };
  /** Shopper star rating of the brand (1-5) and how many shoppers gave one. */
  ratingAverage?: number;
  ratingCount?: number;
};

/** Longest an edit feed may hold up a page: the home loader waits on all of them before it renders. */
const EDIT_TIMEOUT_MS = 8_000;

async function getJson(path: string, signal?: AbortSignal, timeoutMs = EDIT_TIMEOUT_MS) {
  // No dependency on AbortSignal.timeout/any support; a caller's signal still cancels.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", cancel, { once: true });
  try {
    const response = await fetch(apiUrl(path), { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new CatalogRequestError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}

export async function getSeasonEdit(limit = 9): Promise<{ season: Season; items: Trend[] }> {
  const data = await getJson(`/api/v2/edit/season?limit=${limit}`);
  return {
    season: data?.season === "SUMMER" ? "SUMMER" : "WINTER",
    items: (Array.isArray(data?.items) ? data.items : []).map(normalizeTrend).filter((t: Trend) => t.products.underdog?.imageUrl),
  };
}

export async function getHeatIndex(limit = 12): Promise<{ brands: HeatBrand[]; hasHistory: boolean }> {
  const data = await getJson(`/api/v2/edit/heat?limit=${limit}`);
  return {
    brands: (Array.isArray(data?.brands) ? data.brands : []).filter((b: HeatBrand) => b?.brand),
    hasHistory: Boolean(data?.hasHistory),
  };
}

/** A brand page the API has not built yet can take several seconds: give it time before giving up. */
const BRAND_TIMEOUT_MS = 15_000;

export async function getBrandPage(name: string): Promise<BrandPageData> {
  const path = `/api/v2/edit/brand?name=${encodeURIComponent(name)}`;
  let data;
  try {
    data = await getJson(path, undefined, BRAND_TIMEOUT_MS);
  } catch (error) {
    // One more try for a dropped connection or a server error; a 404 or a timeout is final.
    const retryable = error instanceof TypeError || (error instanceof CatalogRequestError && error.status >= 500);
    if (!retryable) throw error;
    data = await getJson(path, undefined, BRAND_TIMEOUT_MS);
  }
  const groups: BrandGroup[] = (Array.isArray(data?.groups) ? data.groups : []).map((g: any) => ({
    ...g,
    pick: normalizeProduct(g.pick)!,
    products: (Array.isArray(g.products) ? g.products : []).map(normalizeProduct).filter(Boolean),
  })).filter((g: BrandGroup) => g.pick && g.products.length);
  const pick = data?.seasonPick ? { ...normalizeProduct(data.seasonPick)!, trendId: data.seasonPick.trendId, subcategory: data.seasonPick.subcategory } : null;
  return { ...data, groups: mergeBrandGroups(groups), seasonPick: pick, season: data?.season === "SUMMER" ? "SUMMER" : "WINTER" };
}

/** Same key as the API's productKey: host plus /products/handle, so one product counts once. */
export function productKeyOf(url?: string) {
  if (!url) return "";
  try {
    const u = new URL(url.trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    let path = u.pathname;
    try { path = decodeURIComponent(path); } catch { /* keep it encoded */ }
    path = path.toLowerCase().replace(/\/+$/, "");
    const i = path.indexOf("/products/");
    return host + (i >= 0 ? path.slice(i) : path);
  } catch {
    return url;
  }
}

/**
 * One tab per category and style, and every product once, where it first appears
 * (cards arrive best first). /edit/lane counts a label's pieces the same way.
 */
export function mergeBrandGroups(groups: BrandGroup[]): BrandGroup[] {
  const seen = new Set<string>();
  const merged = new Map<string, BrandGroup>();
  for (const g of groups) {
    const products = g.products.filter((p) => {
      const key = productKeyOf(p.shopUrl);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!products.length) continue;
    const id = `${String(g.category).toUpperCase()}|${g.subcategory.toLowerCase()}`;
    const existing = merged.get(id);
    if (existing) existing.products.push(...products);
    else merged.set(id, { ...g, pick: products[0], products });
  }
  return [...merged.values()];
}

/** A brand page product with the retailer's collection or product type for browsing. */
export type StoreProduct = ProductMatch & { type?: string; browseGroup?: string; browseGroups?: string[] };
export const retailerBrowseGroups = (product: StoreProduct): string[] =>
  product.browseGroups?.length ? product.browseGroups : product.browseGroup ? [product.browseGroup] : [];
export type ShelfItem = { product: StoreProduct; category: string; subcategory: string; isPick: boolean };
export type Shelf = { label: string; items: ShelfItem[] };

/** One key for spellings of one label, as the API's StoreTypes.key: "T-Shirts", "Tshirt" and "t-shirt" match. */
export function shelfKey(label: string) {
  return label.toLowerCase().replace(/['’]/g, "").replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\bt shirt/g, "tshirt")
    .split(" ").filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word))
    .join(" ");
}

/**
 * The retailer's groups, biggest first, with a complete view in the original product order.
 * A piece with no verified collection or specific store type goes under the store's own product
 * type ("Shirts"), else its TrendXee subcategory, so the groups always cover every piece in All.
 * Keep TrendXee subcategories on the items for product details and older links.
 */
export function storeShelves(groups: BrandGroup[]): Shelf[] {
  const shelves = new Map<string, Shelf>();
  const all: Shelf = { label: "All", items: [] };
  for (const group of groups) {
    group.products.forEach((product: StoreProduct, i) => {
      const item = { product, category: group.category, subcategory: group.subcategory, isPick: i === 0 && !!group.trendId };
      all.items.push(item);
      const seen = new Set<string>();
      const retailer = retailerBrowseGroups(product);
      const fallback = (product.type ?? group.subcategory ?? "").trim();
      for (const raw of retailer.length ? retailer : fallback ? [fallback] : []) {
        const label = raw.trim();
        const key = shelfKey(label);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        let shelf = shelves.get(key);
        if (!shelf) shelves.set(key, (shelf = { label, items: [] }));
        shelf.items.push(item);
      }
    });
  }
  const list = [...shelves.values()].sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label));
  if (all.items.length && (list.length !== 1 || list[0].items.length !== all.items.length)) list.unshift(all);
  for (const shelf of list) shelf.items.sort((a, b) => Number(b.isPick) - Number(a.isPick));
  return list;
}

/** 66269 → "66.3K", 1418636 → "1.4M". */
export function compactCount(value?: number | null) {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`;
  return String(Math.round(value));
}

/** "Winter '26" from November 2026 through February 2027; "Summer '27" otherwise. */
export function seasonLabel(season: Season, now = new Date()) {
  const india = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const month = india.getMonth() + 1;
  const year = season === "WINTER" && month <= 2 ? india.getFullYear() - 1 : india.getFullYear();
  return `${season === "WINTER" ? "Winter" : "Summer"} '${String(year).slice(-2)}`;
}

export function lanePath(trend: Trend) {
  return (trend.aestheticId || "tees").toLowerCase();
}

/** A product a label published on its own store recently. */
export type Drop = ProductMatch & { brand: string; publishedAt: string; category?: string; subcategory?: string };

export async function getDrops(limit = 14): Promise<{ items: Drop[]; days: number; readAt?: string }> {
  const data = await getJson(`/api/v2/edit/drops?days=21&limit=${limit}&perBrand=1`);
  const items = (Array.isArray(data?.items) ? data.items : [])
    .map((raw: any) => {
      const p = normalizeProduct({ ...raw, brandName: raw.brand });
      return p && p.imageUrl && p.shopUrl ? ({ ...p, brand: raw.brand, publishedAt: raw.publishedAt, category: raw.category, subcategory: raw.subcategory } as Drop) : null;
    })
    .filter(Boolean) as Drop[];
  return { items, days: Number(data?.days) || 21, readAt: typeof data?.readAt === "string" ? data.readAt : undefined };
}

export type DirectoryBrand = {
  brand: string;
  handle?: string;
  followers?: number;
  score?: number;
  cards?: number;
  pieces?: number;
  imageUrl?: string;
  ratingAverage?: number;
  ratingCount?: number;
  /** Place in the heat index (independent labels that post, as in the lineup); none for the rest. */
  hypeRank?: number | null;
  /** Pieces for Men and for Women (unisex ones count for both). */
  men?: number;
  women?: number;
  /** Which audiences the label's store marks its pieces for; null when it marks neither. */
  names?: LabelNames;
};

export type LabelNames = "MEN" | "WOMEN" | "BOTH" | null;

/** Shown under a Men / Women filter on label lists. */
export const MARKING_NOTE = "Labels with only unisex matches appear after labels with gender-specific matches.";

/** Labels that mark pieces for this audience first; those whose stores mark nothing (shown under both) after. */
export function markedFirst<T extends { names?: LabelNames }>(labels: T[], audience: "ALL" | "MEN" | "WOMEN"): T[] {
  if (audience === "ALL") return labels;
  const marks = (b: T) => b.names === audience || b.names === "BOTH";
  return [...labels.filter(marks), ...labels.filter((b) => !marks(b))];
}

export async function getBrandDirectory(): Promise<{ total: number; brands: DirectoryBrand[] }> {
  const data = await getJson("/api/v2/edit/brands");
  const brands = (Array.isArray(data?.brands) ? data.brands : []).filter((b: DirectoryBrand) => b?.brand);
  return { total: Number(data?.total) || brands.length, brands };
}

/** The brand list for the menus and the search box: fetched when one opens, then shared across pages. */
export const brandDirectoryQuery = {
  queryKey: ["brand-directory"] as const,
  queryFn: () => getBrandDirectory(),
  staleTime: 10 * 60_000,
};

/** Highest hype score first, big labels included (the same order lane pages use); equal scores A to Z. */
export function byHype<T extends { brand: string; score?: number }>(brands: T[]): T[] {
  return [...brands].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.brand.localeCompare(b.brand, "en", { sensitivity: "base" }));
}

/** One lane with how many labels and pieces it holds, and its top labels by hype. */
export type LaneSummary = { id: string; brands: number; pieces: number; top: string[]; imageUrl?: string };

export async function getLaneSummary(): Promise<LaneSummary[]> {
  const data = await getJson("/api/v2/edit/lanes");
  return (Array.isArray(data) ? data : [])
    .filter((l: any) => typeof l?.category === "string")
    .map((l: any) => ({
      id: l.category.toLowerCase(),
      brands: Number(l.brands) || 0,
      pieces: Number(l.pieces) || 0,
      top: Array.isArray(l.top) ? l.top.filter((t: unknown): t is string => typeof t === "string") : [],
      imageUrl: typeof l.imageUrl === "string" ? l.imageUrl : undefined,
    }));
}

/** The lanes for the menus: fetched when one opens, then shared across pages. */
export const laneSummaryQuery = {
  queryKey: ["lane-summary"] as const,
  queryFn: () => getLaneSummary(),
  staleTime: 10 * 60_000,
};

/** "today", "yesterday", "3 days ago", "2 weeks ago" — relative to a fixed "now" so server and browser agree. */
export function timeAgo(iso: string, now: number) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const days = Math.floor((now - then) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return `${Math.floor(days / 7)} weeks ago`;
}

/** 29 Nov, in India time. */
export function shortDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

/** Card categories that make up a lane (the API's lane aliases). */
const LANE_GROUP_CATEGORIES: Record<string, string[]> = { tees: ["TEES", "POLOS"], caps: ["CAPS", "ACCESSORIES"] };

export function laneCategories(laneId: string) {
  return LANE_GROUP_CATEGORIES[laneId] ?? [laneId.toUpperCase()];
}

export function brandGroupsInLane(groups: BrandGroup[], laneId: string) {
  const categories = laneCategories(laneId);
  return groups.filter((group) => categories.includes(String(group.category).toUpperCase()));
}

/** Garment navigation covers products while the retailer's more specific labels are incomplete. */
export function brandGarmentOptions(groups: BrandGroup[], laneIds: string[]) {
  if (groups.every((group) => group.products.every((p: StoreProduct) => p.browseGroup?.trim()))) return [];
  return laneIds.map((id) => ({
    id,
    count: brandGroupsInLane(groups, id).reduce((total, group) => total + group.products.length, 0),
  })).filter(({ count }) => count > 0);
}

/** How a lane's pieces read in a sentence: "shop shirts", "158 shirts". */
const LANE_WORDS: Record<string, { noun: string; plural: string }> = {
  tees: { noun: "tees", plural: "tees" },
  outerwear: { noun: "outerwear", plural: "outerwear pieces" },
  jeans: { noun: "jeans", plural: "jeans" },
  bottoms: { noun: "bottoms", plural: "bottoms" },
  anime: { noun: "anime wear", plural: "anime pieces" },
  sneakers: { noun: "sneakers", plural: "sneakers" },
  sportswear: { noun: "sportswear", plural: "sportswear pieces" },
  shirts: { noun: "shirts", plural: "shirts" },
  caps: { noun: "caps and accessories", plural: "pieces" },
};

export function laneNoun(laneId: string) {
  return LANE_WORDS[laneId]?.noun ?? "pieces";
}

export function lanePlural(laneId: string) {
  return LANE_WORDS[laneId]?.plural ?? "pieces";
}

/** 158 → "158 shirts", 1 → "1 piece". */
export function laneCount(laneId: string, n: number) {
  return `${n.toLocaleString("en-IN")} ${n === 1 ? "piece" : lanePlural(laneId)}`;
}

/** True for a style that is just the lane's own name: Sneakers has no styles, so every sneaker is "Sneakers". */
export function namesTheLane(laneId: string, style: string) {
  return style.trim().toLowerCase() === laneNoun(laneId);
}

/** A label with pieces in one lane. */
export type LaneLabel = {
  brand: string;
  handle?: string;
  followers?: number;
  score?: number;
  /** Pieces in this lane, counted the way the label's brand page lists them. */
  count: number;
  /** How many styles (brand page tabs) those pieces fall into. */
  styles: number;
  subcategories: { name: string; count: number }[];
  images: string[];
  ratingAverage?: number;
  ratingCount?: number;
  /** Of `count`, the pieces for Men and for Women (unisex ones count for both), with photos of those when they differ. */
  men?: number;
  women?: number;
  menImages?: string[];
  womenImages?: string[];
  /** Which audiences the label's store marks its pieces for; null when it marks neither. */
  names?: LabelNames;
};

export type LaneLabels = { totalBrands: number; totalProducts: number; brands: LaneLabel[] };

function photoList(value: unknown) {
  return Array.isArray(value) ? value.filter((src: unknown): src is string => typeof src === "string" && /^https?:\/\//.test(src)) : undefined;
}

export async function getLaneBrands(laneId: string): Promise<LaneLabels> {
  const data = await getJson(`/api/v2/edit/lane?category=${encodeURIComponent(laneId)}`);
  const brands: LaneLabel[] = (Array.isArray(data?.brands) ? data.brands : [])
    .filter((b: any) => b?.brand && Number(b.count) > 0)
    .map((b: any) => ({
      ...b,
      count: Number(b.count),
      styles: Number(b.styles) || 0,
      subcategories: (Array.isArray(b.subcategories) ? b.subcategories : []).filter((s: any) => s?.name),
      images: photoList(b.images) ?? [],
      men: Number.isFinite(Number(b.men)) && b.men != null ? Number(b.men) : undefined,
      women: Number.isFinite(Number(b.women)) && b.women != null ? Number(b.women) : undefined,
      menImages: photoList(b.menImages),
      womenImages: photoList(b.womenImages),
    }));
  return { totalBrands: Number(data?.totalBrands) || brands.length, totalProducts: Number(data?.totalProducts) || 0, brands };
}
