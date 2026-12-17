import { apiUrl, CatalogRequestError } from "@/lib/api";
import type { AudienceFilter } from "@/lib/audience";

export const MAX_QUERY_LENGTH = 80;
const MIN_QUERY_LENGTH = 2;
/** Brands per page of results; the search box preview shows fewer. */
export const BRANDS_PER_PAGE = 20;
/** Pieces each brand shows at first; "Show all" loads the rest. */
export const PIECES_PER_BRAND = 12;

/** URL values can arrive parsed as numbers ("710"). */
export function normalizeSearchQuery(value: unknown): string {
  const text = typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
  return text.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH).trim();
}

export function isSearchable(query: string) {
  return query.length >= MIN_QUERY_LENGTH;
}

/** A piece from a label's own store that matches the search, with where TrendXee files it. */
export type MakerPiece = {
  title: string;
  imageUrl: string;
  shopUrl: string;
  price?: number;
  currency?: string;
  category?: string;
  subcategory?: string;
  retailerGroup?: string | null;
};

/** Open the retailer tab that accounts for most of the brand's displayed matches. */
export function leadingRetailerGroup(pieces: MakerPiece[]): string | undefined {
  const counts = new Map<string, { label: string; count: number }>();
  for (const { retailerGroup } of pieces) {
    if (!retailerGroup) continue;
    const key = retailerGroup.toLowerCase();
    const group = counts.get(key);
    if (group) group.count++;
    else counts.set(key, { label: retailerGroup, count: 1 });
  }
  let best: { label: string; count: number } | undefined;
  for (const group of counts.values()) if (!best || group.count > best.count) best = group;
  return best && best.count * 2 >= pieces.length ? best.label : undefined;
}
/** A label whose store sells matching pieces: its hype score, how many match, and a few of them. */
export type Maker = { brand: string; score?: number; count: number; pieces: MakerPiece[] };
/** A searched word that matched nothing as typed, answered with near spellings that did ("hoddie" → "hoodie"). */
export type SearchCorrection = { word: string; to: string[] };
/** A searched name inside a wider idea that no piece carries ("superman" → other "superhero" pieces). */
export type SearchFallback = { word: string; concept: string };
/** A label TrendXee doesn't list yet, and the search that was run instead for similar pieces. */
export type NotCarried = { brand: string; similar: string };
/**
 * relaxed: no piece had every word, so these match all but one. audience: the fit used (a query's "men" sets it).
 * corrections, fallbacks, missing, notCarried: how the search was read, so the page can say so (see searchNotes).
 */
export type MakersPage = {
  totalPieces: number; totalBrands: number; offset: number; brands: Maker[]; relaxed: boolean; audience: AudienceFilter;
  corrections: SearchCorrection[]; fallbacks: SearchFallback[]; missing: string[]; notCarried: NotCarried | null;
};

const MAX_NOTE_TEXT = 60;
const MAX_NOTE_ENTRIES = 8;

/** A word or name from the API, made safe to show inside quotes: one line, no quote marks, bounded. */
function noteText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f"“”]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE_TEXT).trim();
}

/** Older API builds send none of these fields; malformed entries are dropped rather than shown. */
function parseCorrections(value: unknown): SearchCorrection[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const word = noteText(entry?.word);
    const to = Array.isArray(entry?.to) ? [...new Set(entry.to.map(noteText).filter(Boolean) as string[])].slice(0, 3) : [];
    return word && to.length ? [{ word, to }] : [];
  }).slice(0, MAX_NOTE_ENTRIES);
}

function parseFallbacks(value: unknown): SearchFallback[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const word = noteText(entry?.word);
    const concept = noteText(entry?.concept);
    return word && concept ? [{ word, concept }] : [];
  }).slice(0, MAX_NOTE_ENTRIES);
}

function parseMissing(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(noteText).filter(Boolean))].slice(0, MAX_NOTE_ENTRIES);
}

function parseNotCarried(value: unknown): NotCarried | null {
  if (!value || typeof value !== "object") return null;
  const brand = noteText((value as { brand?: unknown }).brand);
  const similar = noteText((value as { similar?: unknown }).similar);
  return brand && similar ? { brand, similar } : null;
}

/** “a”, “a” or “b”, “a”, “b” or “c”. */
function quoted(words: string[]) {
  const marks = words.map((word) => `“${word}”`);
  return marks.length > 1 ? `${marks.slice(0, -1).join(", ")} or ${marks[marks.length - 1]}` : marks[0] ?? "";
}

/**
 * What the results page says about how a search was read, one short line each, in this order: a label
 * TrendXee doesn't list yet, names standing in for a wider idea, corrected spellings, then words nothing
 * matches (or, from older API builds, the generic "all but one word" line). Empty when the search was read as typed.
 */
export function searchNotes(
  page: Pick<MakersPage, "totalPieces" | "relaxed" | "corrections" | "fallbacks" | "missing" | "notCarried"> | undefined,
  query: string,
): string[] {
  if (!page) return [];
  const shown = page.totalPieces > 0;
  const notes: string[] = [];
  if (page.notCarried) {
    notes.push(`${page.notCarried.brand} isn’t on TrendXee yet.${shown ? " Here are labels with similar pieces." : ""}`);
  }
  // "superman batman" both stand in for superhero: one line, not two.
  const byConcept = new Map<string, string[]>();
  for (const { word, concept } of page.fallbacks ?? []) byConcept.set(concept, [...(byConcept.get(concept) ?? []), word]);
  for (const [concept, words] of byConcept) {
    notes.push(`No ${quoted(words)} pieces on TrendXee yet.${shown ? ` Showing other ${concept} pieces.` : ""}`);
  }
  if (shown) {
    for (const { word, to } of page.corrections ?? []) notes.push(`Showing results for “${to[0]}”. (You searched “${word}”.)`);
  }
  const missing = page.missing ?? [];
  if (missing.length && shown) {
    notes.push(`Nothing on TrendXee matches ${quoted(missing)} yet, so these match the rest of your search.`);
  } else if (missing.length && query.split(" ").filter(Boolean).length > missing.length) {
    // Nothing shown, but only part of a longer search failed: say which part. A one-word miss is already the heading.
    notes.push(`Nothing on TrendXee matches ${quoted(missing)} yet.`);
  } else if (page.relaxed && shown && !missing.length) {
    notes.push(`No piece has every word of “${query}”, so these are the closest: each matches all but one word.`);
  }
  return [...new Set(notes)];
}

/** The catalogue index is still loading after a deploy: worth asking again shortly. */
export class SearchWarmingUp extends Error {}

async function fetchMakers(query: string, audience: AudienceFilter, offset: number, limit: number, perBrand: number, signal: AbortSignal, brand?: string): Promise<MakersPage> {
  const params = new URLSearchParams({ q: query, audience, offset: String(offset), limit: String(limit), perBrand: String(perBrand) });
  if (brand) params.set("brand", brand);
  const response = await fetch(apiUrl(`/api/v2/search/brands?${params}`), { signal });
  if (!response.ok) throw new CatalogRequestError(response.status);
  const data = await response.json();
  if (data?.ready === false) throw new SearchWarmingUp("Search is starting up");
  const brands: Maker[] = (Array.isArray(data?.brands) ? data.brands : [])
    .filter((b: Maker) => b?.brand && Array.isArray(b.pieces))
    .map((b: Maker) => ({ ...b, pieces: b.pieces.filter((p) => p?.shopUrl && p.imageUrl) }));
  return {
    totalPieces: Number(data?.totalPieces) || 0,
    totalBrands: Number(data?.totalBrands) || 0,
    offset: Number(data?.offset) || offset,
    brands,
    relaxed: data?.relaxed === true,
    audience: data?.audience === "MEN" || data?.audience === "WOMEN" ? data.audience : "ALL",
    corrections: parseCorrections(data?.corrections),
    fallbacks: parseFallbacks(data?.fallbacks),
    missing: parseMissing(data?.missing),
    notCarried: parseNotCarried(data?.notCarried),
  };
}

const retry = (failures: number, error: Error) =>
  error instanceof SearchWarmingUp || (error instanceof CatalogRequestError && error.status === 503)
    ? failures < 30 // about 3 minutes: right after a deploy the API reloads ~40,000 pieces before it can answer
    : failures < 2 && !(error instanceof CatalogRequestError && error.status >= 400 && error.status < 500);

const retryDelay = (failures: number, error: Error) =>
  error instanceof SearchWarmingUp || (error instanceof CatalogRequestError && error.status === 503) ? 6_000 : Math.min(1_000 * 2 ** failures, 6_000);

/**
 * Search results, answered by brand: every label whose own store sells matching pieces, highest hype score
 * first, each with a few of those pieces. Pages through the labels ("Show more brands").
 */
export function brandSearchQuery(query: string, audience: AudienceFilter, perBrand = PIECES_PER_BRAND, limit = BRANDS_PER_PAGE) {
  return {
    queryKey: ["brand-search", query, audience, perBrand, limit] as const,
    queryFn: ({ pageParam, signal }: { pageParam: number; signal: AbortSignal }) => fetchMakers(query, audience, pageParam, limit, perBrand, signal),
    initialPageParam: 0,
    getNextPageParam: (last: MakersPage) => {
      const next = last.offset + last.brands.length;
      return last.brands.length > 0 && next < last.totalBrands ? next : undefined;
    },
    enabled: isSearchable(query),
    staleTime: 5 * 60_000,
    retry,
    retryDelay,
  };
}

/** The search box preview: the first few labels only. */
export function brandPreviewQuery(query: string, audience: AudienceFilter, limit = 5, perBrand = 4) {
  return {
    queryKey: ["brand-search-preview", query, audience, limit, perBrand] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchMakers(query, audience, 0, limit, perBrand, signal),
    enabled: isSearchable(query),
    staleTime: 5 * 60_000,
    retry,
    retryDelay,
  };
}

/** Every matching piece from one brand, for its "Show all" in the results. */
export function oneBrandQuery(query: string, audience: AudienceFilter, brand: string, enabled: boolean) {
  return {
    queryKey: ["brand-search-one", query, audience, brand] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchMakers(query, audience, 0, 1, 400, signal, brand).then((page) => page.brands[0] ?? null),
    enabled: enabled && isSearchable(query),
    staleTime: 5 * 60_000,
    retry,
    retryDelay,
  };
}
