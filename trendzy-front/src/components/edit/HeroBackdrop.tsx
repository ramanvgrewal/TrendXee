import { useEffect, useRef, type CSSProperties } from "react";
import { Img } from "@/components/Img";
import { cdnSizedSource } from "@/lib/image-url";
import type { Trend } from "@/lib/mock-data";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const STRIPS = 5;
const FRAMES = 15;
/** How much the loupe magnifies. */
const ZOOM = 1.15;
/** Space kept between the loupe and the words. */
const GAP = 12;

type Spot = { x: number; y: number; row: number };

/** The season's real product photos, two views each, never repeated; Shopify photos first, they come in small sizes. */
function seasonPhotos(items: Trend[]) {
  const photos: string[] = [];
  for (const t of items) {
    const u = t.products.underdog;
    if (!u) continue;
    for (const src of (u.imageUrls?.length ? u.imageUrls : [u.imageUrl]).slice(0, 2)) if (src && !photos.includes(src)) photos.push(src);
  }
  const sized = photos.filter((src) => cdnSizedSource(src, 320));
  return sized.length >= 12 ? sized : photos;
}

/** One strip of half-frame film: sprocket holes, portrait frames and the edge numbers printed under them. */
function Strip({ photos, roll, eager }: { photos: string[]; roll: number; eager: boolean }) {
  const frames = Array.from({ length: FRAMES }, (_, i) => photos[(roll * 7 + i) % photos.length]);
  return (
    <div className="tx-strip" style={{ "--shift": roll } as CSSProperties}>
      <div className="tx-holes" />
      <div className="tx-frames">
        {frames.map((src, i) => (
          <div key={i} className="tx-frame">
            <Img src={src} alt="" width={320} eager={eager && i < 9} className="h-full w-full object-cover" />
          </div>
        ))}
      </div>
      <div className="tx-holes" />
      <div className="tx-edge" aria-hidden>
        {frames.map((_, i) => <span key={i}>{roll * FRAMES + i + 1}{i % 2 ? "A" : ""}</span>)}
      </div>
    </div>
  );
}

function Sheet({ photos, eager = false }: { photos: string[]; eager?: boolean }) {
  return (
    <div className="tx-sheet">
      {Array.from({ length: STRIPS }, (_, roll) => <Strip key={roll} photos={photos} roll={roll} eager={eager && roll < 4} />)}
    </div>
  );
}

/**
 * The landing cover's background: the season's product photos laid out as a black-and-white contact sheet,
 * and a loupe that shows them in colour. The loupe always sits on a photo and never over the words: with a
 * mouse it follows the pointer and goes back to its photo over the words; on touch screens it glides from
 * photo to photo along one strip. Only the loupe and its lens move, by transform, so the sheet never repaints.
 */
export function HeroBackdrop({ items }: { items: Trend[] }) {
  const root = useRef<HTMLDivElement>(null);
  const photos = seasonPhotos(items);
  const sheet = photos.length >= 6;

  useEffect(() => {
    const el = root.current;
    const cover = el?.parentElement;
    const mono = el?.querySelector<HTMLElement>(".tx-sheet-mono");
    const loupe = el?.querySelector<HTMLElement>(".tx-loupe");
    const glass = el?.querySelector<HTMLElement>(".tx-loupe-glass");
    if (!el || !cover || !mono || !loupe || !glass) return;
    const follows = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    const wanders = window.matchMedia("(pointer: coarse) and (prefers-reduced-motion: no-preference)");
    let live = true;
    let radius = 0;
    let home: Spot = { x: 0, y: 0, row: -1 };
    let route: Spot[] = [];
    let stop = 0;
    let step = 1;
    const at = { x: 0, y: 0 };
    const to = { x: 0, y: 0 };

    const paint = () => {
      loupe.style.transform = `translate3d(${(at.x - radius).toFixed(1)}px, ${(at.y - radius).toFixed(1)}px, 0)`;
      glass.style.transform = `translate3d(${(radius - at.x * ZOOM).toFixed(1)}px, ${(radius - at.y * ZOOM).toFixed(1)}px, 0) scale(${ZOOM})`;
    };

    // Eases the loupe towards `to`; `pace` is roughly how many seconds it takes to get most of the way.
    let frame = 0;
    let last = 0;
    let pace = 0.15;
    const tick = (now: number) => {
      const k = 1 - Math.exp(-(last ? Math.min(now - last, 64) : 16) / 1000 / pace);
      last = now;
      at.x += (to.x - at.x) * k;
      at.y += (to.y - at.y) * k;
      const done = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) < 0.4;
      if (done) {
        at.x = to.x;
        at.y = to.y;
        last = 0;
      }
      paint();
      frame = done ? 0 : requestAnimationFrame(tick);
    };
    const go = (seconds: number) => {
      pace = seconds;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const settle = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      at.x = to.x = home.x;
      at.y = to.y = home.y;
      paint();
    };

    /** Finds where the loupe may sit: centred on a photo, inside the cover and clear of every line of words. */
    const measure = () => {
      const width = cover.clientWidth;
      const height = cover.clientHeight;
      el.style.setProperty("--hw", `${width}px`);
      el.style.setProperty("--hh", `${height}px`);
      const box = cover.getBoundingClientRect();
      const words: DOMRect[] = [];
      for (const node of cover.querySelectorAll("[data-cover-copy]")) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width && r.height) words.push(new DOMRect(r.x - box.left, r.y - box.top, r.width, r.height));
      }
      const above = words.length ? Math.min(...words.map((w) => w.top)) : height / 3;
      const below = height - (words.length ? Math.max(...words.map((w) => w.bottom)) : (height * 2) / 3);
      const wide = width >= 1024;
      const natural = Math.min(124, Math.max(50, window.innerWidth * 0.086));
      // On narrower screens the words span the width, so the loupe fits above or below them and shrinks to fit there.
      radius = wide ? natural : Math.min(natural, (Math.max(above, below) - GAP - 8) / 2 - 5);
      el.style.setProperty("--lr", `${radius}px`);
      el.toggleAttribute("data-bare", radius < 28);
      const clear = (x: number, y: number) =>
        x - radius >= 8 && x + radius <= width - 8 && y - radius >= 8 && y + radius <= height - 8 &&
        words.every((w) => Math.hypot(Math.max(w.left - x, 0, x - w.right), Math.max(w.top - y, 0, y - w.bottom)) >= radius + GAP);
      // The sheet may still be settling from its entrance zoom: place the frames where they will come to rest.
      const zoom = Number.parseFloat(getComputedStyle(mono).scale) || 1;
      const mid = { x: width / 2, y: height / 2 };
      const spots: Spot[] = [];
      mono.querySelectorAll(".tx-strip").forEach((strip, row) => {
        for (const f of strip.querySelectorAll(".tx-frame")) {
          const b = f.getBoundingClientRect();
          const x = mid.x + ((b.left + b.right) / 2 - box.left - mid.x) / zoom;
          const y0 = mid.y + ((b.top + b.bottom) / 2 - box.top - mid.y) / zoom;
          // Anywhere in the middle of the frame will do, nearest its centre first.
          const reach = Math.max(0, b.height / zoom / 2 - radius * 0.6);
          for (let d = 0; d <= reach; d += 3) {
            const y = [y0 - d, y0 + d].find((v) => clear(x, v));
            if (y !== undefined) {
              spots.push({ x, y, row });
              break;
            }
          }
        }
      });
      const want = wide ? { x: width * 0.875, y: height * 0.17 } : { x: width * 0.68, y: below >= above ? height - below / 2 : above / 2 };
      const far = (s: { x: number; y: number }) => Math.hypot(s.x - want.x, s.y - want.y);
      home = spots.length ? spots.reduce((a, b) => (far(b) < far(a) ? b : a)) : { ...want, row: -1 };
      // Its neighbours on the same strip, for the loupe to glide between on touch screens.
      route = spots
        .filter((s) => s.row === home.row)
        .sort((a, b) => Math.abs(a.x - home.x) - Math.abs(b.x - home.x))
        .slice(0, 3)
        .sort((a, b) => a.x - b.x);
      stop = Math.max(0, route.indexOf(home));
      settle();
    };
    let pending = 0;
    const remeasure = () => {
      if (!pending) pending = requestAnimationFrame(() => {
        pending = 0;
        if (live) measure();
      });
    };
    measure();
    el.dataset.ready = "true";
    const resize = new ResizeObserver(remeasure);
    resize.observe(cover);
    for (const node of cover.querySelectorAll("[data-cover-copy]")) resize.observe(node);
    void document.fonts?.ready.then(remeasure);

    // A mouse: the loupe eases after the pointer, and back to its photo over the words or when the pointer leaves.
    const move = (event: PointerEvent) => {
      if (!follows.matches || event.pointerType !== "mouse") return;
      if ((event.target as Element | null)?.closest?.("[data-cover-copy]")) {
        to.x = home.x;
        to.y = home.y;
      } else {
        const box = cover.getBoundingClientRect();
        to.x = event.clientX - box.left;
        to.y = event.clientY - box.top;
      }
      go(0.15);
    };
    const leave = () => {
      to.x = home.x;
      to.y = home.y;
      go(0.3);
    };
    cover.addEventListener("pointermove", move);
    cover.addEventListener("pointerleave", leave);

    // A touch screen: every few seconds the loupe glides to the next photo on its strip, while the cover is on screen.
    let hop = 0;
    const visit = () => {
      if (document.hidden || route.length < 2) return;
      if (!route[stop + step]) step = -step;
      stop += step;
      to.x = route[stop].x;
      to.y = route[stop].y;
      go(0.4);
    };
    const start = () => {
      if (!hop && wanders.matches) hop = window.setInterval(visit, 3200);
    };
    const halt = () => {
      window.clearInterval(hop);
      hop = 0;
    };
    const seen = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : halt()));
    seen.observe(cover);
    const changed = () => {
      halt();
      settle();
      start();
    };
    wanders.addEventListener("change", changed);

    return () => {
      live = false;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(pending);
      halt();
      resize.disconnect();
      seen.disconnect();
      wanders.removeEventListener("change", changed);
      cover.removeEventListener("pointermove", move);
      cover.removeEventListener("pointerleave", leave);
    };
  }, [sheet]);

  return (
    <div ref={root} aria-hidden className="tx-cover-bg absolute inset-0 -z-10 overflow-hidden">
      {sheet && (
        <>
          <div className="tx-sheet-mono absolute inset-0">
            <Sheet photos={photos} eager />
          </div>
          {/* Keeps the words readable: darkest where they sit, the sheet shows at the edges. */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_58%_at_50%_47%,rgb(var(--night-rgb)/0.86)_0%,rgb(var(--night-rgb)/0.62)_55%,rgb(var(--night-rgb)/0.28)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[var(--night)]" />
          <div className="tx-loupe">
            <div className="tx-loupe-glass">
              <Sheet photos={photos} />
            </div>
          </div>
        </>
      )}
      <div className="pointer-events-none absolute inset-0 opacity-[0.09] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}
