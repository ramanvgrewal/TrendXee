import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Img } from "@/components/Img";
import { Cta, CtaArrow, ctaClass } from "@/components/Cta";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { ScrollReveal } from "@/motion/ScrollReveal";
import { useAudience } from "@/components/AudienceFilter";
import { dailyOrder } from "@/lib/daily-board";
import { getFeaturedToday } from "@/lib/featured";
import { matchesAudience, type AudienceFilter } from "@/lib/audience";
import type { Trend } from "@/lib/mock-data";
import { getTrend } from "@/lib/api";
import { getPairings, trackOutfit, type PairingResult } from "@/lib/pairings";
import { formatPrice, isShoeCategory, productImageFit } from "@/lib/format";
import { inPlace, trendHref, useProductView } from "@/lib/product-view";

/** Try at most this many pieces to find one with a complete outfit. */
const MAX_CANDIDATES = 6;

type Fit = { source: Trend; outfit: PairingResult; featured: boolean };

type Piece = { trend: Trend; label: string; hero?: boolean };

/**
 * Today's Fit: a hero piece and its complete outfit, the same format as the daily reels. The day's
 * featured piece leads when there is one; otherwise the season's edit in today's order, the first
 * piece that has a complete outfit. With none, the section is hidden.
 */
async function findTodaysFit(season: Trend[], dateKey: string, audience: AudienceFilter, signal: AbortSignal): Promise<Fit | null> {
  const featured = await getFeaturedToday(audience, signal);
  const fitting = season.filter((t) => matchesAudience(t.products.underdog?.audience, audience));
  const ids = [...new Set([...(featured ? [featured.id] : []), ...dailyOrder(fitting, dateKey).map((t) => t.id)])].slice(0, MAX_CANDIDATES);
  for (const [index, id] of ids.entries()) {
    try {
      const source = await getTrend(id, signal);
      const outfit = await getPairings(source, audience, signal);
      if (outfit.engine === "vision-v2" && outfit.slots.length) return { source, outfit, featured: !!featured && index === 0 };
    } catch (error) {
      if (signal.aborted) throw error;
      // A missing piece, or one without an outfit, just moves on to the next.
    }
  }
  return null;
}

/** Review notes can start with a short internal label such as "Photo-inspired alternative:". */
export function publicReason(text?: string) {
  const clean = (text || "").replace(/^[A-Za-z][A-Za-z -]{0,40}:\s+/, "").trim();
  return clean ? clean[0].toUpperCase() + clean.slice(1) : "";
}

export function TodaysFit({ season, dateKey }: { season: Trend[]; dateKey: string }) {
  const audience = useAudience();
  const { openTrend } = useProductView();
  const impression = useRef<string | null>(null);
  const section = useRef<HTMLElement>(null);
  // Far below the fold: look for the outfit once the section is close, not while the page is still loading.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = section.current;
    if (near || !node) return;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNear(true);
        watch.disconnect();
      }
    }, { rootMargin: "1200px 0px" });
    watch.observe(node);
    return () => watch.disconnect();
  }, [near]);

  const { data, isPending } = useQuery({
    queryKey: ["todays-fit", dateKey, audience, season.map((t) => t.id).join(",")],
    queryFn: ({ signal }) => findTodaysFit(season, dateKey, audience, signal),
    enabled: near && season.length > 0,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  useEffect(() => {
    if (!data?.outfit.outfitId || impression.current === data.outfit.outfitId) return;
    impression.current = data.outfit.outfitId;
    trackOutfit(data.outfit, "IMPRESSION");
  }, [data]);

  if (!season.length || (!isPending && !data)) return null;

  const pieces: Piece[] = data
    ? [
        { trend: data.source, label: data.featured ? "Featured underdog" : "The hero piece", hero: true },
        ...data.outfit.slots.map((slot) => ({ trend: slot.items[0].trend, label: slot.label })),
      ]
    : [];
  const prices = pieces.map((p) => p.trend.products.underdog?.price).filter((n): n is number => typeof n === "number" && n > 0);
  const total = prices.length === pieces.length ? formatPrice(prices.reduce((a, b) => a + b, 0), "INR") : null;
  const reason = publicReason(data?.outfit.reason || data?.outfit.slots[0]?.items[0]?.reason);

  return (
    <section ref={section} id="todays-fit" aria-labelledby="todays-fit-heading" aria-busy={isPending} className="mx-auto w-full max-w-[1440px] scroll-mt-20 px-5 pb-[clamp(2.5rem,5vw,4.5rem)] pt-[clamp(3rem,6vw,5rem)] sm:px-8">
      <SectionTitle id="todays-fit-heading" title="Today's fit" hindi="आज का लुक">
        {reason || "One piece and a complete outfit built around it, every piece from an independent Indian label."}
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
                  <p className="mt-3 truncate text-[13px] font-semibold sm:mt-4">{product.brandName || "Indie label"}<WeeklyPickLabel brand={product.brandName} /></p>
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
