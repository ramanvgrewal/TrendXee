import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { useEffect, useRef, useState } from "react";
import { m, useScroll, useTransform } from "framer-motion";
import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { formatPrice, productImageFit } from "@/lib/format";
import type { Season } from "@/lib/edit";
import { inPlace, trendHref, useProductView } from "@/lib/product-view";
import type { Trend } from "@/lib/mock-data";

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

function Card({ trend, rank, width, from }: { trend: Trend; rank: number; width: string; from: string }) {
  const u = trend.products.underdog!;
  const price = formatPrice(u.price, u.currency);
  const was = u.originalPrice && u.price && u.originalPrice > u.price ? formatPrice(u.originalPrice, u.currency) : null;
  const { openTrend } = useProductView();
  return (
    <a
      href={trendHref(trend)}
      onClick={(event) => inPlace(event, () => openTrend(trend, from))}
      className={`group/card relative flex shrink-0 snap-start flex-col ${width}`}
    >
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 font-display text-[clamp(3.6rem,6vw,5.6rem)] font-extrabold leading-none tracking-[-0.06em] text-ink [-webkit-text-stroke:7px_var(--paper)] [paint-order:stroke_fill]">
        {rank}
      </span>
      <div className="relative mt-[clamp(2.3rem,3.9vw,3.6rem)] aspect-[3/4] overflow-hidden bg-cream">
        <Img src={u.imageUrl} alt={`${u.title} by ${u.brandName}`} className={`h-full w-full ${productImageFit(trend.aestheticId)} transition-transform duration-700 group-hover/card:scale-[1.04]`} />
      </div>
      <p className="mt-4 font-display text-[clamp(1.2rem,1.7vw,1.5rem)] font-semibold leading-tight group-hover/card:text-[var(--signal)]">{u.brandName}<WeeklyPickLabel brand={u.brandName} /></p>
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
 * The season's edit, ranked by trend score. On wide screens the section pins
 * and scrolling down moves the rail sideways; elsewhere it is a swipeable row.
 */
export function EditGallery({ items, season }: { items: Trend[]; season: Season }) {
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
  }, [pinned, items.length]);

  if (items.length < 4) return null;
  const title = season === "WINTER" ? "The winter edit" : "The summer edit";
  const hindi = season === "WINTER" ? "सर्दी का एडिट" : "गर्मी का एडिट";
  const header = (
    <div className="flex flex-wrap items-end justify-between gap-6 px-5 sm:px-8">
      <SectionTitle id="edit-heading" title={title} hindi={hindi}>
        One piece per label for the season, in order of the label's hype score, updated every week.
      </SectionTitle>
    </div>
  );
  const cards = items.map((t, i) => <Card key={t.id} trend={t} rank={i + 1} from={season === "WINTER" ? "winter_edit" : "summer_edit"} width={pinned ? "w-[clamp(15rem,min(22vw,32vh),24rem)]" : "w-[72vw] sm:w-[42vw] md:w-[30vw]"} />);

  if (!pinned) {
    return (
      <section ref={section} id="edit" aria-labelledby="edit-heading" className="scroll-mt-20 py-[clamp(4rem,9vw,7rem)]">
        <div className="mx-auto max-w-[1360px]">{header}</div>
        <div className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden">{cards}</div>
      </section>
    );
  }

  return (
    <section ref={section} id="edit" aria-labelledby="edit-heading" className="relative scroll-mt-0" style={{ height: `calc(100vh + ${distance}px)` }}>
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
