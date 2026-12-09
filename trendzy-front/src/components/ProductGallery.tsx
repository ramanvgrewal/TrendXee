import { useEffect, useRef, useState, type PointerEvent } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { isShoeCategory, productImageFit } from "@/lib/format";
import { Img } from "@/components/Img";
import { usePrefersReducedMotion } from "@/motion/hooks";

function GalleryPhoto({ src, alt, className = "" }: { src?: string; alt: string; className?: string }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete) setStatus(image.naturalWidth ? "ready" : "error");
  }, []);
  return (
    <div className="relative h-full w-full">
      {(!src || status === "error") ? (
        <div role="img" aria-label={`${alt} — unavailable`} className="grid h-full place-items-center px-5 text-center text-sm opacity-70">Photo unavailable. Try another view.</div>
      ) : <>
        {status === "loading" && <div role="status" className="absolute inset-0 grid place-items-center text-sm opacity-70">Loading photo…</div>}
        <img ref={imageRef} src={src} alt={alt} draggable={false} decoding="async"
          onLoad={() => setStatus("ready")} onError={() => setStatus("error")}
          className={`h-full w-full transition-opacity duration-150 ${status === "ready" ? "opacity-100" : "opacity-0"} ${className}`} />
      </>}
    </div>
  );
}

/**
 * The product's photos in the product view. Phones swipe through them full width; wide screens show the
 * chosen photo filling its column beside a strip of numbered frames, like the contact sheet on the cover.
 * Any photo opens full screen with zoom.
 */
export function ProductGallery({ images, title, category }: { images: string[]; title: string; category?: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const count = images.length;
  const active = Math.min(index, Math.max(0, count - 1));
  const image = images[active];
  const fit = isShoeCategory(category) ? productImageFit(category) : "object-cover";
  const reduced = usePrefersReducedMotion();
  const railRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const select = (next: number) => {
    const i = count ? (next + count) % count : 0;
    setIndex(i);
    setZoomed(false);
    const rail = railRef.current;
    if (rail && rail.clientWidth) rail.scrollTo({ left: i * rail.clientWidth, behavior: reduced ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (count < 2) return;
    // Warm only the neighbouring views, so stepping through does not wait for a cold download.
    for (const next of [(active + 1) % count, (active - 1 + count) % count]) new Image().src = images[next];
  }, [active, images, count]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollTo({ left: zoomed ? (viewport.scrollWidth - viewport.clientWidth) / 2 : 0, top: zoomed ? (viewport.scrollHeight - viewport.clientHeight) / 2 : 0 });
  }, [zoomed, active, open]);

  const startSwipe = (event: PointerEvent<HTMLElement>) => {
    startRef.current = event.isPrimary && event.pointerType !== "mouse" ? { x: event.clientX, y: event.clientY } : null;
  };
  const finishSwipe = (event: PointerEvent<HTMLElement>) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start || count < 2) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.3) select(active + (x < 0 ? 1 : -1));
  };
  const arrows = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    select(active + (event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1));
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next) setZoomed(false); }}>
      <div className="relative shrink-0 bg-cream lg:flex lg:h-full lg:w-1/2">
        {count > 1 && (
          <div role="group" aria-label="Product photos" onKeyDown={arrows} className="tx-filmstrip hidden lg:flex">
            {images.map((src, i) => (
              <button key={src} type="button" aria-label={`Show photo ${i + 1} of ${count}`} aria-pressed={i === active} onClick={() => select(i)} className="tx-filmstrip-frame">
                <Img src={src} alt="" draggable={false} className={`h-full w-full ${productImageFit(category, true)}`} />
                <span aria-hidden>{i + 1}</span>
              </button>
            ))}
          </div>
        )}

        {/* Phones: swipe through the photos, tap one for full screen. */}
        <div
          ref={railRef}
          onScroll={(event) => {
            const rail = event.currentTarget;
            const i = rail.clientWidth ? Math.round(rail.scrollLeft / rail.clientWidth) : 0;
            if (i !== active && i >= 0 && i < count) setIndex(i);
          }}
          className="flex aspect-[4/5] max-h-[78svh] w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [@media(orientation:landscape)_and_(max-height:500px)]:max-h-[55svh] lg:hidden [&::-webkit-scrollbar]:hidden"
        >
          {count ? images.map((src, i) => (
            <button key={src} type="button" onClick={() => { setIndex(i); setOpen(true); }} aria-label={`Photo ${i + 1} of ${count}. Open full screen`} className="h-full w-full shrink-0 snap-center">
              <Img src={src} alt={i === 0 ? title : ""} eager={i === 0} draggable={false} className={`h-full w-full ${fit} [@media(orientation:landscape)_and_(max-height:500px)]:object-contain!`} />
            </button>
          )) : (
            <div className="grid h-full w-full place-items-center px-6 text-center text-sm text-ink/60">The store has no photo of this piece.</div>
          )}
        </div>
        {count > 1 && (
          <div aria-hidden className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-1.5 lg:hidden">
            {images.map((src, i) => <span key={src} className={`h-[3px] flex-1 ${i === active ? "bg-ink" : "bg-ink/20"}`} />)}
            <span className="ml-1.5 bg-paper px-2 py-0.5 text-[12px] font-semibold tabular-nums">{active + 1}/{count}</span>
          </div>
        )}

        {/* Wide screens: the chosen photo fills the column. */}
        <button
          type="button"
          disabled={!image}
          onClick={() => setOpen(true)}
          aria-label={`Photo ${active + 1} of ${count}. Open full screen`}
          className="relative hidden min-w-0 flex-1 cursor-zoom-in disabled:cursor-default lg:block"
        >
          <GalleryPhoto key={image} src={image} alt={`${title}${count > 1 ? `, photo ${active + 1} of ${count}` : ""}`} className={fit} />
        </button>
      </div>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/95" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-[81] flex h-[100dvh] flex-col bg-black text-white outline-none"
          aria-describedby="product-photo-help"
          onOpenAutoFocus={(event) => { event.preventDefault(); closeRef.current?.focus({ preventScroll: true }); }}
          onKeyDown={(event) => {
            if (!zoomed && (event.key === "ArrowLeft" || event.key === "ArrowRight")) { event.preventDefault(); select(active + (event.key === "ArrowRight" ? 1 : -1)); }
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/15 px-4 pb-3 pt-[max(.75rem,env(safe-area-inset-top))]">
            <div className="min-w-0">
              <DialogPrimitive.Title className="truncate text-sm font-semibold">{title}</DialogPrimitive.Title>
              <p className="mt-1 text-xs text-white/65">Photo {active + 1} of {count}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" aria-label={zoomed ? "Zoom out" : "Zoom in"} aria-pressed={zoomed} className="grid size-11 place-items-center bg-white/10 hover:bg-white/20" onClick={() => setZoomed((value) => !value)}>
                {zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
              </button>
              <DialogPrimitive.Close ref={closeRef} aria-label="Close full screen photo" className="grid size-11 place-items-center bg-white/10 hover:bg-white/20"><X className="size-5" /></DialogPrimitive.Close>
            </div>
          </div>
          <div ref={viewportRef} className={`min-h-0 flex-1 overscroll-contain ${zoomed ? "touch-auto overflow-auto cursor-grab active:cursor-grabbing" : "touch-pan-y overflow-hidden"}`}
            onPointerDown={(event) => {
              if (!zoomed) return startSwipe(event);
              if (event.pointerType === "touch" || !event.isPrimary) return;
              panRef.current = { x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const pan = panRef.current;
              if (!pan || !zoomed) return;
              event.currentTarget.scrollLeft = pan.left + pan.x - event.clientX;
              event.currentTarget.scrollTop = pan.top + pan.y - event.clientY;
            }}
            onPointerUp={(event) => { panRef.current = null; if (!zoomed) finishSwipe(event); }}
            onPointerCancel={() => { startRef.current = null; panRef.current = null; }}
            onDoubleClick={() => setZoomed((value) => !value)}>
            <div className={zoomed ? "h-[200%] w-[200%]" : "h-full w-full"}>
              <GalleryPhoto key={image} src={image} alt={`${title}, photo ${active + 1}`} className="select-none object-contain" />
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/15 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3">
            <button type="button" aria-label="Previous photo" disabled={count < 2} className="grid size-11 shrink-0 place-items-center bg-white/10 disabled:opacity-30" onClick={() => select(active - 1)}><ArrowLeft className="size-5" /></button>
            <DialogPrimitive.Description id="product-photo-help" className="max-w-[18rem] text-center text-xs leading-relaxed text-white/65">
              {zoomed ? "Drag to move around. Tap zoom out to see the whole photo." : count > 1 ? "Swipe for more photos. Tap zoom for a closer look." : "Tap zoom for a closer look."}
            </DialogPrimitive.Description>
            <button type="button" aria-label="Next photo" disabled={count < 2} className="grid size-11 shrink-0 place-items-center bg-white/10 disabled:opacity-30" onClick={() => select(active + 1)}><ArrowRight className="size-5" /></button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
