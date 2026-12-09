import { ProductTile } from "@/components/product/ProductTile";
import { BookmarkButton } from "@/components/BookmarkButton";
import { pieceArchiveTarget } from "@/lib/archiveApi";
import { productKeyOf } from "@/lib/edit";
import { audienceLabel } from "@/lib/audience";
import type { ProductMatch } from "@/lib/mock-data";
import { pieceHref, useProductView, type Piece } from "@/lib/product-view";

/**
 * A product from a label's own catalogue; opens its product view. A product that is a TrendXee pick
 * (`trendId`) opens as that pick, with its story and outfit.
 */
export function StoreTile({ product, brand, badge, category, subcategory, trendId, from = "brand_page", archived = false }: {
  product: ProductMatch;
  brand: string;
  badge?: string;
  category?: string;
  subcategory?: string;
  trendId?: string | null;
  from?: string;
  archived?: boolean;
}) {
  const { openPiece, openTrend } = useProductView();
  const piece: Piece = { product, brand, category, subcategory };
  return (
    <ProductTile
      href={archived ? `/archive?${new URLSearchParams({ piece: productKeyOf(product.shopUrl), by: brand })}` : pieceHref(piece)}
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
      action={product.shopUrl && <BookmarkButton target={pieceArchiveTarget(piece)}
        trendName={product.title} knownArchived={archived} />}
    />
  );
}
