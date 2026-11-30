import { ProductTile } from "@/components/product/ProductTile";
import { audienceLabel } from "@/lib/audience";
import type { ProductMatch, Trend } from "@/lib/mock-data";
import { pieceHref, trendHref, useProductView, type Piece } from "@/lib/product-view";

/** A TrendXee pick as a tile; opens its product view. */
export function EditTile({ trend, eager = false, from = "edit" }: { trend: Trend; index?: number; eager?: boolean; from?: string }) {
  const u = trend.products.underdog!;
  const { openTrend } = useProductView();
  return (
    <ProductTile
      href={trendHref(trend)}
      onOpen={() => openTrend(trend, from)}
      image={u.imageUrl}
      alt={`${u.title} by ${u.brandName}`}
      brand={u.brandName}
      title={u.title}
      price={u.price}
      originalPrice={u.originalPrice}
      currency={u.currency}
      category={trend.aestheticId}
      eager={eager}
    />
  );
}

/**
 * A product from a label's own catalogue; opens its product view. A product that is a TrendXee pick
 * (`trendId`) opens as that pick, with its story and outfit.
 */
export function StoreTile({ product, brand, badge, category, subcategory, trendId, from = "brand_page" }: {
  product: ProductMatch;
  brand: string;
  badge?: string;
  category?: string;
  subcategory?: string;
  trendId?: string | null;
  from?: string;
}) {
  const { openPiece, openTrend } = useProductView();
  const piece: Piece = { product, brand, category, subcategory };
  return (
    <ProductTile
      href={pieceHref(piece)}
      onOpen={() => (trendId ? openTrend(trendId, from) : openPiece(piece, from))}
      image={product.imageUrl}
      alt={`${product.title} by ${brand}`}
      brand={brand}
      title={product.title}
      price={product.price}
      originalPrice={product.originalPrice}
      currency={product.currency}
      category={category}
      badge={badge}
      note={product.audience ? audienceLabel(product.audience) : undefined}
    />
  );
}
