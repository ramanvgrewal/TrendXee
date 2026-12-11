import type { MouseEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { getTrend } from "@/lib/api";
import { getBrandPage, lanePath, productKeyOf, type BrandPageData } from "@/lib/edit";
import type { ProductMatch, Trend } from "@/lib/mock-data";

/**
 * Every product on TrendXee opens the same way: TrendXee's own product view, in place, over the page it was
 * found on. The view lives in the URL (?trend=<id> for a ranked TrendXee pick, ?piece=<store link>&by=<label>
 * for any other product from a label's store), so it can be shared and Back closes it. Its "Buy" button is the
 * one way out to the label's store, tagged and counted.
 */

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** Where the open product view was opened from: the click source and campaign for its Buy button. */
    productFrom?: string;
    /** How many product views deep this history entry is, so closing steps back past all of them. */
    productDepth?: number;
  }
}

/** A product from a label's own store, with the label and where TrendXee files it. */
export type Piece = { product: ProductMatch; brand: string; category?: string; subcategory?: string };

export type ProductSearch = { trend?: string; piece?: string; by?: string };

const text = (value: unknown, max: number) => {
  if (typeof value !== "string") return undefined;
  const clean = value.trim();
  return clean && clean.length <= max ? clean : undefined;
};

/** Root search params for the product view; a trend link wins over a piece link. */
export function validateProductSearch(search: Record<string, unknown>): ProductSearch {
  const trend = text(search.trend, 100);
  if (trend) return { trend };
  const piece = text(search.piece, 500);
  const by = text(search.by, 120);
  return piece && by ? { piece, by } : {};
}

export const productTrendQuery = (id: string) => ({
  queryKey: ["product-trend", id] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) => getTrend(id, signal),
  staleTime: 5 * 60_000,
  retry: 1,
});

/** A label's page: every in-stock piece from its store, its Instagram numbers and rating. */
export const brandPageQuery = (brand: string) => ({
  queryKey: ["brand-page", brand.trim().toLowerCase()] as const,
  queryFn: () => getBrandPage(brand),
  staleTime: 5 * 60_000,
});

export const pieceQueryKey = (brand: string, key: string, archived = false) =>
  [archived ? "archived-product-piece" : "product-piece", brand.trim().toLowerCase(), key] as const;

/** A piece that is no longer in the label's store (sold out or removed since the link was shared). */
export class PieceGone extends Error {
  constructor(public brand: string) {
    super(`No longer in ${brand}'s store`);
  }
}

/** The product behind a ?piece= link, looked up in its label's catalogue. */
export function findPiece(page: BrandPageData, key: string): Piece | null {
  for (const group of page.groups) {
    const product = group.products.find((p) => productKeyOf(p.shopUrl) === key);
    if (product) return { product, brand: page.brand, category: group.category, subcategory: group.subcategory };
  }
  const pick = page.seasonPick;
  if (pick && productKeyOf(pick.shopUrl) === key) return { product: pick, brand: page.brand, subcategory: pick.subcategory };
  return null;
}

/** The TrendXee pick behind a catalogue product, when the product is one. */
export function pickTrendId(page: BrandPageData, product: ProductMatch): string | null {
  const key = productKeyOf(product.shopUrl);
  if (page.seasonPick && productKeyOf(page.seasonPick.shopUrl) === key) return page.seasonPick.trendId;
  return page.groups.find((g) => g.trendId && productKeyOf(g.pick.shopUrl) === key)?.trendId ?? null;
}

/** Shareable links. A trend opens on its lane; a piece on its label's page. */
export function trendHref(trend: Pick<Trend, "id" | "aestheticId">) {
  return `/aesthetic/${lanePath(trend as Trend)}?trend=${encodeURIComponent(trend.id)}`;
}

export function pieceHref(piece: Piece) {
  const brand = encodeURIComponent(piece.brand);
  return `/brand/${brand}?piece=${encodeURIComponent(productKeyOf(piece.product.shopUrl))}&by=${brand}`;
}

/** Plain clicks open the view in place; a new-tab or modified click follows the link as usual. */
export function inPlace(event: MouseEvent<HTMLElement>, open: () => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  open();
}

/** Opens the product view over the current page. `from` names the section, e.g. "winter_edit". */
export function useProductView() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const show = (next: ProductSearch, from: string) =>
    void navigate({
      to: ".",
      search: (previous: Record<string, unknown>) => ({ ...previous, trend: next.trend, piece: next.piece, by: next.by }),
      state: (previous) => ({ ...previous, productFrom: from, productDepth: (previous?.productDepth ?? 0) + 1 }),
      resetScroll: false,
      viewTransition: false,
    });
  return {
    openTrend(trend: Trend | string, from: string) {
      if (typeof trend === "string") return show({ trend }, from);
      queryClient.setQueryData(productTrendQuery(trend.id).queryKey, trend);
      show({ trend: trend.id }, from);
    },
    openPiece(piece: Piece, from: string) {
      const key = productKeyOf(piece.product.shopUrl);
      queryClient.setQueryData(pieceQueryKey(piece.brand, key, from === "archive"), piece);
      show({ piece: key, by: piece.brand }, from);
    },
    /** Opens a piece known only by its store link; the view looks it up in the label's live catalogue. */
    openPieceKey(key: string, brand: string, from: string) {
      show({ piece: key, by: brand }, from);
    },
  };
}

/** Closes the view: steps back past every view opened in this visit, or drops the params from a shared link. */
export function useCloseProduct() {
  const router = useRouter();
  return () => {
    const strip = () =>
      void router.navigate({
        to: ".",
        search: (previous: Record<string, unknown>) => ({ ...previous, trend: undefined, piece: undefined, by: undefined }),
        state: (previous) => ({ ...previous, productFrom: undefined, productDepth: undefined }),
        replace: true,
        resetScroll: false,
        viewTransition: false,
      });
    const depth = router.state.location.state?.productDepth ?? 0;
    if (depth < 1) return strip();
    const stop = router.subscribe("onResolved", () => {
      stop();
      const search = router.state.location.search as ProductSearch;
      if (search.trend || search.piece) strip();
    });
    router.history.go(-depth);
  };
}
