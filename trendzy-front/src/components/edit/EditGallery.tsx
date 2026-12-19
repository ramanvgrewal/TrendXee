import { useEffect, useRef, useState } from "react";
import { m, useScroll, useTransform } from "framer-motion";
import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { formatPrice, productImageFit } from "@/lib/format";
import type { BestPiece } from "@/lib/best";
import type { Season } from "@/lib/edit";
import { inPlace, pieceHref, trendHref, useProductView, type Piece } from "@/lib/product-view";
import type { ProductMatch, Trend } from "@/lib/mock-data";

/** Wide screens with a mouse and motion allowed get the pinned, scroll-driven rail. */
function usePinned() {
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const update = () => setPinned(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  return pinned;
}

type CardItem = { key: string; product: ProductMatch; brand: string; fit?: string; href: string; open: () => void };

function Card({ item, rank, width }: { item: CardItem; rank: number; width: string }) {
  const u = item.product;
  const price = formatPrice(u.price, u.currency);
  const was = u.originalPrice && u.price && u.originalPrice > u.price ? formatPrice(u.originalPrice, u.currency) : null;
  return (
    <a
      href={item.href}
      onClick={(event) => inPlace(event, item.open)}
      className={`group/card relative flex shrink-0 snap-start flex-col ${width}`}
    >
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 font-display text-[clamp(3.6rem,6vw,5.6rem)] font-extrabold leading-none tracking-[-0.06em] text-ink [-webkit-text-stroke:7px_var(--paper)] [paint-order:stroke_fill]">
        {rank}
      </span>
      <div className="relative mt-[clamp(2.3rem,3.9vw,3.6rem)] aspect-[3/4] overflow-hidden bg-cream">
        <Img src={u.imageUrl} alt={`${u.title} by ${item.brand}`} className={`h-full w-full ${productImageFit(item.fit)} transition-transform duration-700 group-hover/card:scale-[1.04]`} />
      </div>
      <p className="mt-4 font-display text-[clamp(1.2rem,1.7vw,1.5rem)] font-semibold leading-tight group-hover/card:text-[var(--signal)]">{item.brand}</p>
      <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-ink/75">{u.title}</p>
      {price && (
        <p className="mt-2 flex items-baseline gap-2.5 text-[16px] font-semibold tabular-nums">
          {price}
          {was && <span className="text-[14px] font-normal text-ink/50 line-through">{was}</span>}
        </p>
      )}
    </a>
  );
}

/**
 * "Best of winter" (or summer): the season's best-looking pieces, one per label, ranked by piece score.
 * Until piece scores are published it shows one piece per label, ordered by hype score.
 * On wide screens the section pins and scrolling down moves the rail sideways; elsewhere it is a swipeable row.
 */
export function EditGallery({ items, best = [], season }: { items: Trend[]; best?: BestPiece[]; season: Season }) {
  const { openPiece, openTrend } = useProductView();
  const winter = season === "WINTER";
  const useBest = best.length >= 4;
  const from = useBest ? (winter ? "best_of_winter" : "best_of_summer") : winter ? "winter_edit" : "summer_edit";
  const shown: CardItem[] = useBest
    ? best.map((p) => {
        const piece: Piece = { product: p, brand: p.brand, category: p.category, subcategory: p.subcategory };
        return { key: p.shopUrl, product: p, brand: p.brand, fit: p.category, href: pieceHref(piece), open: () => openPiece(piece, from) };
      })
    : items.map((t) => ({ key: t.id, product: t.products.underdog!, brand: t.products.underdog!.brandName, fit: t.aestheticId, href: trendHref(t), open: () => openTrend(t, from) }));
  const pinned = usePinned();
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useEffect(() => {
    if (!pinned || !track.current) return;
    const measure = () => setDistance(Math.max(0, (track.current?.scrollWidth ?? 0) - window.innerWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track.current);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [pinned, shown.length]);

  if (shown.length < 4) return null;
  const title = useBest ? (winter ? "Best of winter" : "Best of summer") : winter ? "Winter picks" : "Summer picks";
  const hindi = useBest ? (winter ? "सर्दी के बेहतरीन" : "गर्मी के बेहतरीन") : winter ? "सर्दियों की पसंद" : "गर्मियों की पसंद";
  const header = (
    <div className="flex flex-wrap items-end justify-between gap-6 px-5 sm:px-8">
      <SectionTitle id="season-picks-heading" title={title} hindi={hindi}>
        {useBest
          ? "The season's strongest pieces from Indian labels, one per label, ranked by how the piece looks, not by how big the label is. Updated every week."
          : "One piece per label for the season, in order of the label's hype score, updated every week."}
      </SectionTitle>
    </div>
  );
  const cards = shown.map((item, i) => <Card key={item.key} item={item} rank={i + 1} width={pinned ? "w-[clamp(15rem,min(22vw,32vh),24rem)]" : "w-[72vw] sm:w-[42vw] md:w-[30vw]"} />);

  if (!pinned) {
    return (
      <section ref={section} id="season-picks" aria-labelledby="season-picks-heading" className="relative scroll-mt-20 py-[clamp(4rem,9vw,7rem)]">
        <span id="edit" aria-hidden className="pointer-events-none absolute top-0 scroll-mt-20" />
        <div className="mx-auto max-w-[1360px]">{header}</div>
        <div className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden">{cards}</div>
      </section>
    );
  }

  return (
    <section ref={section} id="season-picks" aria-labelledby="season-picks-heading" className="relative scroll-mt-0" style={{ height: `calc(100vh + ${distance}px)` }}>
      <span id="edit" aria-hidden className="pointer-events-none absolute top-0" />
      <div className="sticky top-0 flex h-screen flex-col justify-center gap-[clamp(1.5rem,3vh,2.5rem)] overflow-hidden pt-16">
        <div className="mx-auto w-full max-w-[1360px]">{header}</div>
        <m.div ref={track} style={{ x }} className="flex w-max gap-[clamp(1.5rem,2.5vw,2.5rem)] px-8 will-change-transform">
          {cards}
          <div aria-hidden className="w-[8vw] shrink-0" />
        </m.div>
        <div aria-hidden className="mx-8 h-px bg-ink/15">
          <m.div className="h-px bg-[var(--signal)]" style={{ width: bar }} />
        </div>
      </div>
    </section>
  );
}
