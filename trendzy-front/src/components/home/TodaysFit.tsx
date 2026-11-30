import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Img } from "@/components/Img";
import { Cta, CtaArrow, ctaClass } from "@/components/Cta";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { ScrollReveal } from "@/motion/ScrollReveal";
import { useAudience } from "@/components/AudienceFilter";
import type { RotationItem } from "@/lib/lanes";
import type { Trend } from "@/lib/mock-data";
import { getTrend } from "@/lib/api";
import { getPairings, trackOutfit, type PairingResult } from "@/lib/pairings";
import { formatPrice, isShoeCategory, productImageFit } from "@/lib/format";
import { inPlace, trendHref, useProductView } from "@/lib/product-view";

/** Try at most this many board products to find one with a reviewed outfit. */
const MAX_CANDIDATES = 6;

type Fit = { source: Trend; outfit: PairingResult; isLead: boolean };

type Piece = { trend: Trend; label: string; hero?: boolean };

/**
 * Today's Fit: the hero product plus its reviewed complete outfit, the same
 * format as the daily reels. It uses the hero first and otherwise the next
 * board product that has a reviewed look. With none, the section is hidden.
 */
async function findTodaysFit(candidates: RotationItem[], audience: "ALL" | "MEN" | "WOMEN", signal: AbortSignal): Promise<Fit | null> {
  for (const [index, item] of candidates.slice(0, MAX_CANDIDATES).entries()) {
    try {
      const source = await getTrend(item.id, signal);
      const outfit = await getPairings(source, audience, signal);
      if (outfit.engine === "vision-v2" && outfit.slots.length) return { source, outfit, isLead: index === 0 };
    } catch (error) {
      if (signal.aborted) throw error;
      // A missing or unreviewed product just moves on to the next candidate.
    }
  }
  return null;
}

/** Review notes can start with a short internal label such as "Photo-inspired alternative:". */
export function publicReason(text?: string) {
  const clean = (text || "").replace(/^[A-Za-z][A-Za-z -]{0,40}:\s+/, "").trim();
  return clean ? clean[0].toUpperCase() + clean.slice(1) : "";
}

export function TodaysFit({ candidates, featured }: { candidates: RotationItem[]; featured: boolean }) {
  const audience = useAudience();
  const { openTrend } = useProductView();
  const impression = useRef<string | null>(null);
  const key = candidates.slice(0, MAX_CANDIDATES).map((item) => item.id).join(",");

  const { data, isPending } = useQuery({
    queryKey: ["todays-fit", key, audience],
    queryFn: ({ signal }) => findTodaysFit(candidates, audience, signal),
    enabled: candidates.length > 0,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  useEffect(() => {
    if (!data?.outfit.outfitId || impression.current === data.outfit.outfitId) return;
    impression.current = data.outfit.outfitId;
    trackOutfit(data.outfit, "IMPRESSION");
  }, [data]);

  if (!candidates.length || (!isPending && !data)) return null;

  const pieces: Piece[] = data
    ? [
        { trend: data.source, label: data.isLead && featured ? "Featured underdog" : "The hero piece", hero: true },
        ...data.outfit.slots.map((slot) => ({ trend: slot.items[0].trend, label: slot.label })),
      ]
    : [];
  const prices = pieces.map((p) => p.trend.products.underdog?.price).filter((n): n is number => typeof n === "number" && n > 0);
  const total = prices.length === pieces.length ? formatPrice(prices.reduce((a, b) => a + b, 0), "INR") : null;
  const reason = publicReason(data?.outfit.reason || data?.outfit.slots[0]?.items[0]?.reason);

  return (
    <section id="todays-fit" aria-labelledby="todays-fit-heading" aria-busy={isPending} className="mx-auto w-full max-w-[1440px] scroll-mt-20 px-5 pb-[clamp(2.5rem,5vw,4.5rem)] pt-[clamp(3rem,6vw,5rem)] sm:px-8">
      <SectionTitle id="todays-fit-heading" title="Today's fit" hindi="आज का लुक">
        {reason || "One underdog piece and a complete, reviewed outfit around it, every piece from an Indian label."}
      </SectionTitle>

      {isPending ? (
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-6 md:grid-cols-4" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="aspect-[4/5] animate-pulse bg-cream" />
          ))}
        </ul>
      ) : (
        <>
          <ul className={`mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:mt-10 sm:gap-x-6 sm:gap-y-10 ${pieces.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
            {pieces.map(({ trend, label, hero }, i) => {
              const product = trend.products.underdog!;
              const price = formatPrice(product.price, product.currency);
              const category = trend.aestheticId;
              const open = () => {
                if (data) trackOutfit(data.outfit, "CLICK", trend.id);
                openTrend(trend, hero ? "todays_fit_hero" : "todays_fit");
              };
              return (
                <ScrollReveal as="li" key={`${trend.id}-${i}`} index={i} y={20} className="group/fit relative min-w-0">
                  <div className={`relative aspect-[4/5] overflow-hidden bg-cream ${hero ? "outline outline-2 outline-offset-4 outline-[var(--signal)]" : ""}`}>
                    <Img
                      src={product.imageUrl}
                      alt={`${product.title} by ${product.brandName || "an indie label"}`}
                      fallbackLabel={product.brandName}
                      className={`h-full w-full ${productImageFit(category)} transition-transform duration-500 ${isShoeCategory(category) ? "" : "group-hover/fit:scale-[1.03]"}`}
                    />
                    <span className={`absolute left-2.5 top-2.5 px-2 py-0.5 text-[12px] font-semibold sm:left-3 sm:top-3 ${hero ? "bg-[var(--signal)] text-[var(--on-signal)]" : "bg-paper text-ink"}`}>
                      {label}
                    </span>
                  </div>
                  <p className="mt-3 truncate text-[13px] font-semibold sm:mt-4">{product.brandName || "Indie label"}</p>
                  <h3 className="mt-1 line-clamp-2 text-[15px] leading-snug group-hover/fit:underline group-hover/fit:decoration-ink/30 group-hover/fit:underline-offset-4">
                    {product.title || trend.name}
                  </h3>
                  {price ? <p className="mt-1.5 text-[15px] font-semibold tabular-nums">{price}</p> : <p className="mt-1.5 text-[13px] text-ink/60">Price at the store</p>}
                  <a
                    href={trendHref(trend)}
                    onClick={(event) => inPlace(event, open)}
                    aria-label={`${label}: ${product.title} by ${product.brandName || "an indie label"}${price ? `, ${price}` : ""}`}
                    className="absolute inset-0 z-[1] focus-visible:outline-offset-4"
                  />
                </ScrollReveal>
              );
            })}
          </ul>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Cta magnetic>
              <button type="button" onClick={() => data && openTrend(data.source, "todays_fit")} className={ctaClass("primary")}>
                Open the full look and swap pieces <CtaArrow />
              </button>
            </Cta>
            {total && <p className="text-sm text-ink/70">Whole look: <span className="font-display text-base tabular-nums text-ink">{total}</span> for {pieces.length} pieces, each from the label's own store</p>}
          </div>
        </>
      )}
    </section>
  );
}
