import { apiUrl, CatalogRequestError } from "@/lib/api";
import type { AudienceFilter } from "@/lib/audience";

export const MAX_QUERY_LENGTH = 80;
const MIN_QUERY_LENGTH = 2;
/** Brands per page of results; the search box preview shows fewer. */
export const BRANDS_PER_PAGE = 12;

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
};
/** A label whose store sells matching pieces: its hype score, how many match, and a few of them. */
export type Maker = { brand: string; score?: number; count: number; pieces: MakerPiece[] };
export type MakersPage = { totalPieces: number; totalBrands: number; offset: number; brands: Maker[] };

/** The catalogue index is still loading after a deploy: worth asking again shortly. */
export class SearchWarmingUp extends Error {}

async function fetchMakers(query: string, audience: AudienceFilter, offset: number, limit: number, perBrand: number, signal: AbortSignal): Promise<MakersPage> {
  const params = new URLSearchParams({ q: query, audience, offset: String(offset), limit: String(limit), perBrand: String(perBrand) });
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
  };
}

const retry = (failures: number, error: Error) =>
  error instanceof SearchWarmingUp || (error instanceof CatalogRequestError && error.status === 503)
    ? failures < 8
    : failures < 2 && !(error instanceof CatalogRequestError && error.status >= 400 && error.status < 500);

const retryDelay = (failures: number, error: Error) =>
  error instanceof SearchWarmingUp || (error instanceof CatalogRequestError && error.status === 503) ? 6_000 : Math.min(1_000 * 2 ** failures, 6_000);

/**
 * Search results, answered by brand: every label whose own store sells matching pieces, highest hype score
 * first, each with a few of those pieces. Pages through the labels ("Show more brands").
 */
export function brandSearchQuery(query: string, audience: AudienceFilter, perBrand = 8, limit = BRANDS_PER_PAGE) {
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
