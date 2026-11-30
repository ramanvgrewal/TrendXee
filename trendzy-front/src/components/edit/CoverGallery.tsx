import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { formatPrice } from "@/lib/format";
import { lanePath } from "@/lib/edit";
import type { Trend } from "@/lib/mock-data";

/**
 * The cover look, shown whole (no cropping of the garment) and cycling through
 * the brand's own photos — packshot, back, on-model — like a magazine spread.
 */
export function CoverGallery({ trend }: { trend: Trend }) {
  const u = trend.products.underdog!;
  const photos = (u.imageUrls?.length ? u.imageUrls : [u.imageUrl]).filter(Boolean).slice(0, 6);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (photos.length < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % photos.length), 4500);
    return () => window.clearInterval(timer);
  }, [photos.length, paused]);

  const price = formatPrice(u.price, u.currency);
  return (
    <div className="relative min-w-0" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <Link to="/aesthetic/$id" params={{ id: lanePath(trend) }} search={{ trend: trend.id }} className="group/cover block">
        <div className="relative mx-auto aspect-[4/5] w-full overflow-hidden bg-cream lg:max-h-[50rem]">
          {photos.map((src, i) => (
            <div
              key={src}
              aria-hidden={i !== index}
              className="absolute inset-0 transition-opacity duration-[900ms] ease-out"
              style={{ opacity: i === index ? 1 : 0 }}
            >
              <Img
                src={src}
                alt={i === index ? `${u.title} by ${u.brandName}` : ""}
                priority={i === 0}
                eager
                className="h-full w-full object-cover object-top"
              />
            </div>
          ))}
        </div>
        <div className="absolute bottom-4 left-4 flex max-w-[85%] flex-col gap-1 bg-paper px-4 py-3.5 sm:bottom-5 sm:left-5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">Cover look · {u.brandName}</span>
          <span className="font-display text-[clamp(1.05rem,1.6vw,1.3rem)] leading-snug group-hover/cover:underline">
            {u.title}{price && ` — ${price}`}
          </span>
        </div>
      </Link>
      {photos.length > 1 && (
        <div className="absolute right-3 top-3 flex gap-1.5 bg-paper/85 px-2 py-1.5 backdrop-blur-sm sm:right-4 sm:top-4">
          {photos.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`Show photo ${i + 1} of ${photos.length}`}
              aria-pressed={i === index}
              onClick={() => { setIndex(i); setPaused(true); }}
              className="grid size-6 place-items-center"
            >
              <span className={`block h-1.5 transition-all ${i === index ? "w-5 bg-ink" : "w-1.5 bg-ink/35"}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
