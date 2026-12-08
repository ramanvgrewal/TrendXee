import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { Img } from "@/components/Img";
import { audienceLabel, normalizeProductAudience, type AudienceFilter } from "@/lib/audience";
import { formatPrice, isShoeCategory, productImageFit } from "@/lib/format";
import type { Trend } from "@/lib/mock-data";
import { getPairings, getPairingTrend, getOutfitSwap, trackOutfit, PairingRequestError, type PairingChoices, type PairingItem, type PairingResult, type OutfitReceipt } from "@/lib/pairings";

/** Caps & accessories and sneakers are finishing pieces: they appear inside other
 * products' looks but don't get a pair-up section of their own. */
export function isEssentialCategory(category?: string) {
  const c = (category || "").trim().toLowerCase();
  return c === "caps" || c === "accessories" || isShoeCategory(category);
}

export function PairUpWith({ source, audience, setAudience, choices, setChoices, outfit, setOutfit, onOpen }: {
  source: Trend;
  audience: AudienceFilter;
  setAudience: (audience: AudienceFilter) => void;
  choices: PairingChoices;
  setChoices: Dispatch<SetStateAction<PairingChoices>>;
  outfit: PairingResult | null;
  setOutfit: (outfit: PairingResult | null) => void;
  onOpen: (trend: Trend, identity: string, receipt?: OutfitReceipt) => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [exhausted, setExhausted] = useState<string[]>([]);
  const swapRequestRef = useRef<AbortController | null>(null);
  const swapButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [openError, setOpenError] = useState<{ identity: string; message: string } | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [swapAnnouncement, setSwapAnnouncement] = useState("");
  const sourceUrl = source.products.underdog?.shopUrl;
  const sourceAudience = normalizeProductAudience(source.products.underdog?.audience);
  const canChooseAudience = sourceAudience === "UNISEX";
  const effectiveAudience = canChooseAudience ? audience : sourceAudience as "MEN" | "WOMEN";
  const reviewedOutfit = outfit?.engine === 'vision-v2' && (effectiveAudience === 'ALL' || outfit.audience === effectiveAudience) ? outfit : null;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: "240px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => { requestRef.current?.abort(); swapRequestRef.current?.abort(); }, []);

  const query = useQuery({
    queryKey: ["reviewed-outfit-pairings", source.id, sourceUrl, effectiveAudience],
    queryFn: ({ signal }) => getPairings(source, effectiveAudience, signal),
    enabled: visible && !!sourceUrl && !reviewedOutfit,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    retry: false,
  });

  const open = async (item: PairingItem) => {
    if (opening) return;
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    setOpening(item.identity);
    setOpenError(null);
    try {
      const current = await getPairingTrend(item, request.signal);
      const fit = normalizeProductAudience(current.products.underdog?.audience);
      const effective = data?.audience;
      if ((effective === "UNISEX" && fit !== "UNISEX") || (effective === "MEN" && fit === "WOMEN") || (effective === "WOMEN" && fit === "MEN")) throw new PairingRequestError(409);
      if (!request.signal.aborted) { const result = data; if (result) { setOutfit(result); trackOutfit(result, 'CLICK', current.id); } onOpen(current, item.identity, result); }
    } catch (error) {
      if (request.signal.aborted) return;
      const unavailable = error instanceof PairingRequestError && (error.status === 404 || error.status === 409);
      setOpenError({ identity: item.identity, message: unavailable ? "This pick has changed or is no longer available. Try another in this role." : "We couldn't open this pick. Please try again." });
    } finally { if (!request.signal.aborted) setOpening(null); }
  };

  const data = reviewedOutfit ?? query.data;
  useEffect(() => {
    if (!data?.feedbackToken || !sectionRef.current) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (timer) clearTimeout(timer);
      if (entry.isIntersecting) timer = setTimeout(() => trackOutfit(data, 'IMPRESSION'), 1000);
    }, { threshold: .5 });
    observer.observe(sectionRef.current);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [data?.impressionId]);

  const swap = async (role: string) => {
    if (!data || data.engine !== 'vision-v2' || swapping || opening) return;
    const slot = data.slots.find(s => s.role === role)!;
    const request = new AbortController(); swapRequestRef.current = request;
    const previous = slot.items[0];
    const seen = [...new Set([...(choices[role]?.seen ?? []), previous.identity])];
    setSwapping(role); setOpenError(null);
    try {
      const next = await getOutfitSwap(source, data.audience === 'UNISEX' ? 'ALL' : data.audience, data, role, seen, request.signal);
      if (request.signal.aborted) return;
      trackOutfit(data, 'SWAP', previous.trend.id); setOutfit(next); setExhausted([]);
      const replacement = next.slots.find(s => s.role === role)!.items[0];
      setChoices(old => ({ ...old, [role]: { identity: replacement.identity, seen } }));
      setSwapAnnouncement(`${slot.label}: ${replacement.trend.products.underdog?.title}. The other pieces stay in your look.`);
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof PairingRequestError && error.status === 404) { setExhausted(old => [...old, role]); setSwapAnnouncement('No more suitable swaps for this combination.'); }
      else setOpenError({ identity: previous.identity, message: error instanceof PairingRequestError && error.status === 409 ? 'This look has changed. Reopen the story for current picks.' : 'That swap could not load. Your look is still here; try again.' });
    } finally { if (!request.signal.aborted) {
      setSwapping(null);
      requestAnimationFrame(() => {
        const button = swapButtons.current[role];
        (button && !button.disabled ? button : headingRef.current)?.focus({ preventScroll: true });
      });
    } }
  };
  const staleSource = query.error instanceof PairingRequestError && [404, 409].includes(query.error.status);
  return (
    <section ref={sectionRef} aria-labelledby="pair-up-heading" className="mt-10 min-w-0 scroll-mt-16 border-t border-ink pt-6 lg:scroll-mt-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 ref={headingRef} tabIndex={-1} id="pair-up-heading" className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.02em] focus:outline-none">Pair it with</h3>
        {!!data?.slots.length && <span className="text-[13px] text-ink/60">{data.slots.length + 1}-piece look</span>}
      </div>
      {data?.engine === 'vision-v2' && <p className="mt-1 text-[14px] leading-relaxed text-ink/65">Matched to how it's styled in the photos. Swap a piece to make it yours.</p>}
      {data?.engine === 'vision-v2' && data.reason && <p className="mt-3 line-clamp-3 border-l-2 border-[var(--signal)] pl-3 text-[14px] leading-relaxed text-ink/75" title={data.reason}>{data.reason}</p>}
      <span className="sr-only" aria-live="polite" aria-atomic="true">{swapAnnouncement}</span>

      {canChooseAudience && <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Styling preference">
        <span className="mr-1 text-[13px] text-ink/65">Style for</span>
        {(['ALL', 'MEN', 'WOMEN'] as const).map((option) => <button
          key={option} type="button" disabled={!!opening || !!swapping} aria-pressed={audience === option} onClick={() => { setAudience(option); setChoices({}); setOutfit(null); setExhausted([]); setOpenError(null); setSwapAnnouncement(''); }}
          className={`min-h-11 border px-3.5 text-[13px] font-semibold ${audience === option ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink/75 hover:border-ink"}`}
        >{option === 'ALL' ? 'Any fit' : audienceLabel(option)}</button>)}
      </div>}

      {!reviewedOutfit && query.isError ? <div className="mt-5 border-l-2 border-[var(--signal)] bg-cream/60 p-4 text-sm text-ink/75" role="status">
        <p>{staleSource ? "This product has changed since the story opened. Reload for its current pairings." : "Pairings couldn't load. Your product story is still here."}</p>
        <button type="button" className="mt-2 min-h-11 font-semibold text-clay-ink underline underline-offset-4" onClick={() => staleSource ? window.location.reload() : void query.refetch()}>{staleSource ? "Reload story" : "Try again"}</button>
      </div> : !data ? <div className="mt-4 grid gap-2" aria-busy="true" aria-label="Finding complementary pieces">
        {[0, 1].map((i) => <div key={i} className="flex gap-3 border border-ink/15 p-2 motion-safe:animate-pulse"><div className="h-24 w-[72px] shrink-0 bg-cream" /><div className="flex-1 space-y-3 py-3"><div className="h-2 w-1/3 bg-cream" /><div className="h-3 w-4/5 bg-cream" /><div className="h-2 w-1/2 bg-cream" /></div></div>)}
      </div> : data.needsAudience ? <p className="mt-5 border-l-2 border-[var(--signal)] bg-cream/60 p-4 text-[14px] leading-relaxed text-ink/75">Choose Men or Women above to find complementary fits. This is a styling preference; it doesn't change the product's sizing.</p>
        : data.slots.length === 0 ? <p className="mt-5 border-l-2 border-[var(--signal)] bg-cream/60 p-4 text-[14px] leading-relaxed text-ink/75">No pairings for this piece yet.</p>
          : <div id="pairing-pieces" className={`mt-4 grid gap-2.5 ${data.slots.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {data.slots.map((slot) => {
              const item = slot.items[0];
              const product = item.trend.products.underdog!;
              const canSwap = data.swappableRoles.includes(slot.role) && !exhausted.includes(slot.role);
              const busy = opening === item.identity;
              const compact = data.slots.length === 3;
              return <article key={slot.role} className="group/tile relative flex min-w-0 flex-col overflow-hidden border border-ink/15 bg-paper transition-colors hover:border-ink">
                <button type="button" disabled={!!opening || !!swapping} aria-busy={busy} onClick={() => void open(item)} data-pairing-identity={item.identity} aria-label={`Open pairing: ${product.title}`} className="group flex min-w-0 flex-1 flex-col text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-clay disabled:cursor-wait">
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-cream">
                    <Img src={product.imageUrl} alt="" eager fallbackLabel="View photos" className={`h-full w-full ${productImageFit(item.trend.aestheticId, true)} transition-transform duration-300 ${isShoeCategory(item.trend.aestheticId) ? "" : "group-hover:scale-[1.04]"} [&>span]:px-2 [&>span]:text-center [&>span]:text-[11px] [&>span]:not-italic [&>span]:text-ink/50`} />
                    <span className="absolute left-1.5 top-1.5 bg-paper px-1.5 py-0.5 text-[11px] font-semibold text-ink">{slot.label}</span>
                    {busy && <span className="absolute inset-0 grid place-items-center bg-paper/60"><LoaderCircle className="size-5 motion-safe:animate-spin" /><span className="sr-only" role="status">Checking this pick…</span></span>}
                  </div>
                  <div className={`min-w-0 flex-1 ${compact ? "p-2" : "p-2.5"}`}>
                    <p className="truncate text-[12px] font-semibold leading-4 text-ink/70">{product.brandName}<WeeklyPickLabel brand={product.brandName} /></p>
                    <h4 className={`mt-0.5 line-clamp-2 font-display leading-[1.2] transition-colors group-hover:text-[var(--signal)] ${compact ? "text-[13px]" : "text-[15px]"}`}>{product.title}</h4>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums">{formatPrice(product.price, product.currency)}</p>
                  </div>
                </button>
                <button ref={element => { swapButtons.current[slot.role] = element; }} type="button" disabled={!canSwap || !!opening || !!swapping} aria-label={`Try another ${slot.label.toLowerCase()}`} aria-busy={swapping === slot.role} title={canSwap ? `Swap ${slot.label.toLowerCase()}` : 'No more suitable swaps'} onClick={() => void swap(slot.role)} className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-none text-ink/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay disabled:hidden">
                  <span className="grid size-7 place-items-center border border-ink/20 bg-paper transition-colors hover:border-ink hover:text-[var(--signal)]">{swapping === slot.role ? <LoaderCircle className="size-3.5 motion-safe:animate-spin" /> : <RefreshCw className="size-3.5" />}</span>
                </button>
                {openError?.identity === item.identity && <p className="px-2.5 pb-2.5 text-[13px] leading-relaxed text-ink/80" role="status">{openError.message}</p>}
              </article>;
            })}
          </div>}
      {data?.slots.length ? <p className="mt-3 text-[13px] leading-relaxed text-ink/55">Check sizing and availability at the brand's store.</p> : null}
    </section>
  );
}
