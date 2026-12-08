import type { ReactNode } from "react";
import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { Img } from "@/components/Img";
import { discountPercent, formatPrice, productImageFit } from "@/lib/format";
import { inPlace } from "@/lib/product-view";

/**
 * The one product tile on TrendXee: photo, label, title and price. The whole tile opens TrendXee's
 * product view in place (`onOpen`); `href` is the shareable link for new tabs, crawlers and no-JS.
 */
export function ProductTile({
  href,
  onOpen,
  image,
  alt,
  brand,
  showBrandPick = false,
  title,
  price,
  originalPrice,
  currency,
  category,
  badge,
  note,
  action,
  eager = false,
  size = "md",
}: {
  href: string;
  onOpen: () => void;
  image?: string;
  alt: string;
  brand: string;
  /** Mixed-label grids identify the weekly brand. A brand's own shelf labels it once in the header. */
  showBrandPick?: boolean;
  title: string;
  price?: number;
  originalPrice?: number;
  currency?: string;
  category?: string;
  /** Overrides the discount mark, e.g. "Season pick". */
  badge?: string;
  /** A short fact beside the label, e.g. "Women". */
  note?: string;
  /** A control over the photo (the save button); it sits above the tile's link. */
  action?: ReactNode;
  eager?: boolean;
  size?: "sm" | "md";
}) {
  const now = formatPrice(price, currency);
  const off = discountPercent(price, originalPrice);
  const was = off ? formatPrice(originalPrice, currency) : null;
  const small = size === "sm";
  return (
    <article className="group/tile relative flex h-full min-w-0 flex-col">
      <div className="relative aspect-[3/4] overflow-hidden bg-cream">
        <Img
          src={image}
          alt={alt}
          fallbackLabel={brand}
          eager={eager}
          className={`h-full w-full ${productImageFit(category, small)} transition-transform duration-500 group-hover/tile:scale-[1.04]`}
        />
        {(badge || off) && (
          <span className={`absolute left-2.5 top-2.5 bg-[var(--signal)] font-semibold text-[var(--on-signal)] ${small ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-0.5 text-[12px] sm:left-3 sm:top-3"}`}>
            {badge ?? `−${off}%`}
          </span>
        )}
      </div>
      <p className={`flex justify-between gap-3 font-semibold ${small ? "mt-2 text-[12px]" : "mt-3 text-[13px]"}`}>
        <span className="truncate">{brand}{showBrandPick && <WeeklyPickLabel brand={brand} />}</span>
        {note && <span className="shrink-0 text-ink/60">{note}</span>}
      </p>
      <h3 className={`mt-1 line-clamp-2 leading-snug group-hover/tile:underline group-hover/tile:decoration-ink/30 group-hover/tile:underline-offset-4 ${small ? "text-[13px]" : "text-[15px]"}`}>{title}</h3>
      {now && (
        <p className={`mt-1.5 flex flex-wrap items-baseline gap-x-2.5 font-semibold tabular-nums ${small ? "text-[13px]" : "text-[15px]"}`}>
          {now}
          {was && <span className="font-normal text-ink/55 line-through">{was}</span>}
        </p>
      )}
      <a
        href={href}
        onClick={(event) => inPlace(event, onOpen)}
        aria-label={`${title}, ${brand}${now ? `, ${now}` : ""}`}
        className="absolute inset-0 z-[1] focus-visible:outline-offset-4"
      />
      {action && <div className="absolute right-1.5 top-1.5 z-[2] sm:right-2.5 sm:top-2.5">{action}</div>}
    </article>
  );
}
