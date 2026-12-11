import { apiUrl, CatalogRequestError, normalizeProduct } from "@/lib/api";
import type { Season } from "@/lib/edit";
import type { ProductMatch } from "@/lib/mock-data";

/** A piece in "Best of winter": a product from a label's own store, picked for how it looks. */
export type BestPiece = ProductMatch & { brand: string; category?: string; subcategory?: string };

/** Same budget as the other home feeds: the loader waits on all of them before it renders. */
const BEST_TIMEOUT_MS = 8_000;

/**
 * The season's best-looking pieces, one per label (/api/v2/edit/best). Empty until piece scores are
 * published, in which case the homepage keeps its earlier edit.
 */
export async function getBestOfSeason(limit = 18): Promise<{ season: Season; items: BestPiece[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BEST_TIMEOUT_MS);
  try {
    const response = await fetch(apiUrl(`/api/v2/edit/best?limit=${limit}`), { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new CatalogRequestError(response.status);
    const data = await response.json();
    const items = (Array.isArray(data?.items) ? data.items : [])
      .map((raw: any) => {
        const p = normalizeProduct({ ...raw, brandName: raw?.brand });
        return p && p.imageUrl && p.shopUrl && raw?.brand
          ? ({ ...p, brand: raw.brand, category: raw.category, subcategory: raw.subcategory } as BestPiece)
          : null;
      })
      .filter(Boolean) as BestPiece[];
    return { season: data?.season === "SUMMER" ? "SUMMER" : "WINTER", items };
  } finally {
    clearTimeout(timeout);
  }
}
