import { useEffect, useRef, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter, useRouterState, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { BookmarkButton } from "@/components/BookmarkButton";
import { CodNote } from "@/components/CodNote";
import { ctaClass } from "@/components/Cta";
import { ProductGallery } from "@/components/ProductGallery";
import { PairUpWith, isEssentialCategory } from "@/components/PairUpWith";
import { useAudience } from "@/components/AudienceFilter";
import { ScoreDetails } from "@/components/ScoreDetails";
import { BrandRatingPanel } from "@/components/edit/BrandRatingPanel";
import { Stars } from "@/components/edit/Stars";
import { ProductTile } from "@/components/product/ProductTile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { audienceLabel, type AudienceFilter } from "@/lib/audience";
import { archivedPiecesKey, getArchivedPieces, pieceArchiveTarget, type ArchiveTarget } from "@/lib/archiveApi";
import { indiaDateKey } from "@/lib/daily-board";
import { compactCount, laneCategories, productKeyOf, retailerBrowseGroups, type BrandGroup, type BrandPageData } from "@/lib/edit";
import { removeFeaturedPick, setFeaturedPick } from "@/lib/featured";
import { discountPercent, formatPrice } from "@/lib/format";
import type { ProductMatch, Trend } from "@/lib/mock-data";
import { retailerHref } from "@/lib/outbound";
import { editAttribution } from "@/lib/edits";
import { trackOutfit, type OutfitReceipt, type PairingChoices, type PairingResult } from "@/lib/pairings";
import {
  brandPageQuery,
  findPiece,
  pickTrendId,
  pieceHref,
  pieceQueryKey,
  PieceGone,
  productTrendQuery,
  trendHref,
  useCloseProduct,
  useProductView,
  type Piece,
  type ProductSearch,
} from "@/lib/product-view";
import { brandReviewsQuery, ratingWords } from "@/lib/reviews";
import { adminActions, trackProductClick, useSession } from "@/lib/useTrendActions";
import { OUTFITS_ENABLED } from "@/lib/features";

const textLink = "font-semibold underline decoration-ink/30 underline-offset-4 hover:text-[var(--signal)] hover:decoration-[var(--signal)]";

type Target = { kind: "trend"; id: string } | { kind: "piece"; key: string; by: string };

/**
 * TrendXee's product view, mounted once at the root. It opens over whatever page is showing when the URL
 * carries ?trend= or ?piece=, so every product on the site opens the same way and a shared link opens it too.
 */
export function ProductViewHost() {
  const search = useSearch({ strict: false }) as ProductSearch;
  const from = useRouterState({ select: (state) => state.location.state?.productFrom });
  const archive = useRouterState({ select: state => state.location.pathname === "/archive" });
  const close = useCloseProduct();
  const target: Target | null = search.trend
    ? { kind: "trend", id: search.trend }
    : search.piece && search.by
      ? { kind: "piece", key: search.piece, by: search.by }
      : null;
  const id = target ? (target.kind === "trend" ? `t:${target.id}` : `p:${target.by}|${target.key}`) : "";
  // Keep the last product in the sheet while it slides away.
  const [last, setLast] = useState<Target | null>(target);
  useEffect(() => {
    if (target) setLast(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const shown = target ?? last;
  const source = from ?? (archive ? "archive" : "shared_link");

  return (
    <ProductSheet open={!!target} onClose={close}>
      {shown?.kind === "trend" ? (
        <TrendTarget key={`t:${shown.id}`} id={shown.id} from={source} onClose={close} />
      ) : shown?.kind === "piece" ? (
        <PieceTarget key={`p:${shown.by}|${shown.key}`} pieceKey={shown.key} by={shown.by} from={source} archive={archive} />
      ) : null}
    </ProductSheet>
  );
}

/** The sheet: full screen on phones (slides up), a wide panel from the right on larger screens. */
export function ProductSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="tx-pv-scrim fixed inset-0 z-50 bg-[rgb(var(--night-rgb)/0.55)]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            Array.from(document.querySelectorAll<HTMLElement>("[data-product-close]"))
              .find((button) => button.getClientRects().length > 0)
              ?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
          }}
          className="tx-pv-sheet fixed inset-0 z-50 flex flex-col overflow-clip bg-paper text-ink outline-none lg:left-auto lg:w-[min(1180px,94vw)] lg:border-l lg:border-ink"
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** When the sheet's content swaps (loading, then the product), keep keyboard focus on a visible close button. */
function useSheetFocus() {
  useEffect(() => {
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected && !active.classList.contains("tx-pv-sheet")) return;
    Array.from(document.querySelectorAll<HTMLElement>(".tx-pv-sheet [data-product-close]"))
      .find((button) => button.getClientRects().length > 0)
      ?.focus({ preventScroll: true });
  }, []);
}

function CornerClose() {
  return (
    <DialogPrimitive.Close
      data-product-close
      aria-label="Close"
      className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 grid size-11 place-items-center border border-ink bg-paper text-ink transition-colors hover:bg-ink hover:text-paper"
    >
      <X className="size-5" aria-hidden />
    </DialogPrimitive.Close>
  );
}

function Opening() {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row" aria-busy="true">
      <DialogPrimitive.Title className="sr-only">Opening the product</DialogPrimitive.Title>
      <div className="aspect-[4/5] max-h-[70svh] w-full animate-pulse bg-cream lg:aspect-auto lg:h-full lg:max-h-none lg:w-1/2" />
      <div className="flex flex-1 flex-col gap-4 px-5 py-8 sm:px-8 lg:px-10 lg:pt-24">
        <div className="h-4 w-32 animate-pulse bg-cream" />
        <div className="h-11 w-4/5 animate-pulse bg-cream" />
        <div className="h-9 w-28 animate-pulse bg-cream" />
        <div className="mt-4 h-14 w-full animate-pulse bg-cream" />
      </div>
      <CornerClose />
    </div>
  );
}

function Unavailable({ title, body, retry, brand }: { title: string; body: string; retry?: () => void; brand?: string }) {
  useSheetFocus();
  return (
    <div className="relative flex flex-1 flex-col justify-center px-6 py-20 sm:px-12">
      <DialogPrimitive.Title className="max-w-xl font-display text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.02] tracking-[-0.03em]">{title}</DialogPrimitive.Title>
      <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-ink/70">{body}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {retry && <button type="button" onClick={retry} className={ctaClass("primary")}>Try again</button>}
        {brand && (
          <Link to="/brand/$name" params={{ name: brand }} search={{}} className={ctaClass(retry ? "outline" : "primary")}>
            See everything from {brand}
          </Link>
        )}
        <DialogPrimitive.Close className={ctaClass("outline")}>Close</DialogPrimitive.Close>
      </div>
      <CornerClose />
    </div>
  );
}

function TrendTarget({ id, from, onClose }: { id: string; from: string; onClose: () => void }) {
  const query = useQuery(productTrendQuery(id));
  if (query.data) return <TrendSession source={query.data} from={from} onClose={onClose} />;
  if (query.isError) {
    return <Unavailable title="This piece couldn't be opened." body="It may have left TrendXee, or the connection dropped. The page behind it is still here." retry={() => void query.refetch()} />;
  }
  return <Opening />;
}

function PieceTarget({ pieceKey, by, from, archive }: { pieceKey: string; by: string; from: string; archive: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: pieceQueryKey(by, pieceKey, archive),
    queryFn: async () => {
      if (archive) {
        const saved = await queryClient.fetchQuery({ queryKey: archivedPiecesKey, queryFn: getArchivedPieces, staleTime: 60_000 });
        const snapshot = saved.find(piece => piece.productKey === pieceKey && piece.brand.toLowerCase() === by.toLowerCase());
        if (snapshot) return snapshot;
      }
      const page = await queryClient.fetchQuery(brandPageQuery(by));
      const piece = findPiece(page, pieceKey);
      if (!piece) throw new PieceGone(page.brand);
      return piece;
    },
    staleTime: 5 * 60_000,
    retry: (failures, error) => !(error instanceof PieceGone) && failures < 1,
  });
  if (query.data) return <PieceStory piece={query.data} from={from} archive={archive} />;
  if (query.error instanceof PieceGone) {
    return <Unavailable title={`This piece has left ${query.error.brand}'s store.`} body="It sold out or was taken down after this link was shared. The rest of the label is still here." brand={query.error.brand} />;
  }
  if (query.isError) {
    return <Unavailable title="This piece couldn't be opened." body="The connection dropped. The page behind it is still here." retry={() => void query.refetch()} brand={by} />;
  }
  return <Opening />;
}

/** What the view shows for any product, whichever way it was found. */
type LabelFacts = {
  handle?: string;
  followers?: number;
  postsPerWeek?: number;
  engagementRate?: number;
  score?: number;
  updated?: string | number;
  /** The score comes from creator buzz (scoreVersion 2): who posted about the label this week. */
  buzz?: boolean;
  creators7?: number;
  posts7?: number;
  engagement7?: number;
  /** The week was scaled up from a shorter read of a busy label's posts. */
  estimated?: boolean;
};

/** The creator-buzz fields of a label's signals, as LabelFacts. */
function buzzFacts(s?: { scoreVersion?: number; creators7?: number; posts7?: number; engagement7?: number; buzzEstimated?: boolean } | null) {
  return s?.scoreVersion === 2
    ? { buzz: true, creators7: s.creators7, posts7: s.posts7, engagement7: s.engagement7, estimated: !!s.buzzEstimated }
    : {};
}
type StoryData = {
  key: string;
  brand: string;
  title: string;
  images: string[];
  category?: string;
  /** Catalogue categories that count as "the same kind" for More from this label. */
  categories: string[];
  subcategory?: string;
  audience?: string;
  price?: number;
  originalPrice?: number;
  currency?: string;
  shopUrl?: string;
  cod?: "product" | "brand";
  /** The id clicks are counted under: the trend, or brand:<label> for a catalogue piece. */
  trackId: string;
  shareUrl: string;
  rating?: { average?: number | null; count?: number | null };
  facts?: LabelFacts | null;
};

function photosOf(product?: ProductMatch) {
  return [...new Set([product?.imageUrl, ...(product?.imageUrls ?? [])].filter((src): src is string => !!src))];
}

function storeHost(url?: string) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

function trendStory(trend: Trend, retailerGroup?: string): StoryData {
  const u = trend.products?.underdog;
  const hype = trend.brandHypeSignals;
  return {
    key: `${trend.id}-${u?.shopUrl ?? ""}`,
    brand: u?.brandName || "The label",
    title: u?.title || trend.name,
    images: photosOf(u),
    category: trend.aestheticId,
    categories: laneCategories(trend.aestheticId || ""),
    subcategory: retailerGroup,
    audience: u?.audience,
    price: u?.price,
    originalPrice: u?.originalPrice,
    currency: u?.currency,
    shopUrl: u?.shopUrl,
    cod: (u?.codAvailable === true || (u?.codAvailable == null && trend.ratingSignals?.codAvailable === true)) ? "product" : undefined,
    trackId: trend.id,
    shareUrl: trendHref(trend),
    rating: { average: trend.userRatingAverage, count: trend.userRatingCount },
    facts: {
      handle: trend.brandInstagramHandle,
      followers: hype?.followers,
      postsPerWeek: hype?.postsPerWeek,
      engagementRate: hype?.engagementRate,
      score: trend.trendScore,
      updated: trend.trendScoreUpdatedAt,
      ...buzzFacts(hype),
    },
  };
}

function PieceStory({ piece, from, archive }: { piece: Piece; from: string; archive: boolean }) {
  // The label's page arrives with the More from section (or was already loaded by the brand page).
  const { data: page } = useQuery({ ...brandPageQuery(piece.brand), enabled: !archive });
  const p = piece.product;
  const category = String(piece.category ?? "").toUpperCase();
  const signals = page?.signals;
  const data: StoryData = {
    key: productKeyOf(p.shopUrl),
    brand: piece.brand,
    title: p.title,
    images: photosOf(p),
    category: piece.category,
    categories: category ? [category] : [],
    subcategory: retailerBrowseGroups(p)[0],
    audience: p.audience,
    price: p.price,
    originalPrice: p.originalPrice,
    currency: p.currency,
    shopUrl: p.shopUrl,
    cod: p.codAvailable === true ? "product" : p.codAvailable == null && page?.codAvailable === true ? "brand" : undefined,
    trackId: `brand:${piece.brand}`.slice(0, 100),
    shareUrl: pieceHref(piece),
    rating: { average: page?.ratingAverage, count: page?.ratingCount },
    facts: page
      ? { handle: page.handle, followers: signals?.followers, postsPerWeek: signals?.postsPerWeek, engagementRate: signals?.engagementRate, score: page.score ?? signals?.trendScore, ...buzzFacts(signals) }
      : null,
  };
  return <Story key={data.key} data={data} from={from} saveTarget={p.shopUrl ? pieceArchiveTarget(piece) : undefined} />;
}

/** A ranked TrendXee pick: its story, and its outfit, where you can open each pairing in the same view. */
function TrendSession({ source, from, onClose }: { source: Trend; from: string; onClose: () => void }) {
  const { isAdmin } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const globalAudience = useAudience();
  const [audience, setAudience] = useState<AudienceFilter>(globalAudience);
  const [choices, setChoices] = useState<PairingChoices>({});
  const [outfit, setOutfit] = useState<PairingResult | null>(null);
  const [receipt, setReceipt] = useState<OutfitReceipt | undefined>();
  const [pairing, setPairing] = useState<Trend | null>(null);
  const saved = useRef({ outer: 0, body: 0, rail: 0, identity: "" });
  const returning = useRef(false);
  const current = pairing ?? source;
  const pick = current.products.underdog;
  const brand = pick?.brandName ?? "";
  const { data: brandPage } = useQuery({ ...brandPageQuery(brand), enabled: !!brand && !!pick?.shopUrl });

  useEffect(() => {
    if (!pairing || !receipt) return;
    const listener = (event: Event) => {
      const action = (event as CustomEvent<{ trendId: string; type: "SAVE" | "SHOP_CLICK" }>).detail;
      if (action?.trendId === pairing.id && ["SAVE", "SHOP_CLICK"].includes(action.type)) trackOutfit(receipt, action.type, pairing.id);
    };
    window.addEventListener("trendxee:outfit-action", listener);
    return () => window.removeEventListener("trendxee:outfit-action", listener);
  }, [pairing, receipt]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const outer = document.querySelector<HTMLElement>("[data-product-scroll]");
      const body = document.querySelector<HTMLElement>("[data-product-body]");
      if (!outer) return;
      if (returning.current) {
        outer.scrollTop = saved.current.outer;
        if (body) body.scrollTop = saved.current.body;
        const rail = outer.querySelector<HTMLElement>("[data-pairing-rail]");
        if (rail) rail.scrollLeft = saved.current.rail;
        Array.from(outer.querySelectorAll<HTMLElement>("[data-pairing-identity]"))
          .find((button) => button.dataset.pairingIdentity === saved.current.identity)
          ?.focus({ preventScroll: true });
        returning.current = false;
      } else if (pairing) {
        outer.scrollTop = 0;
        if (body) body.scrollTop = 0;
        outer.querySelector<HTMLElement>("[data-product-title]")?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pairing]);

  const back = () => {
    returning.current = true;
    setPairing(null);
  };
  const openPairing = (next: Trend, identity: string, nextReceipt?: OutfitReceipt) => {
    const outer = document.querySelector<HTMLElement>("[data-product-scroll]");
    saved.current = {
      outer: outer?.scrollTop ?? 0,
      body: document.querySelector<HTMLElement>("[data-product-body]")?.scrollTop ?? 0,
      rail: outer?.querySelector<HTMLElement>("[data-pairing-rail]")?.scrollLeft ?? 0,
      identity,
    };
    setPairing(next);
    setReceipt(nextReceipt);
  };

  // An admin edit or delete refreshes every list on the page behind the view.
  const refresh = () => {
    void router.invalidate();
    void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "product-trend" });
  };
  const changed = (trend: Trend) => {
    queryClient.setQueryData(productTrendQuery(trend.id).queryKey, trend);
    if (pairing?.id === trend.id) setPairing(trend);
    refresh();
  };
  const deleted = () => {
    refresh();
    if (pairing) back();
    else onClose();
  };

  const listedPick = brandPage && findPiece(brandPage, productKeyOf(pick?.shopUrl));
  const data = trendStory(current, listedPick ? retailerBrowseGroups(listedPick.product)[0] : undefined);
  return (
    <Story
      key={data.key}
      data={data}
      from={pairing ? "pair_up" : from}
      back={pairing ? { label: "Back to the look", hint: source.products.underdog?.title || source.name, onBack: back } : undefined}
      saveTarget={data.shopUrl ? { brand: data.brand, productKey: productKeyOf(data.shopUrl) } : { trendId: current.id }}
      footer={isAdmin ? <AdminTools trend={current} onChanged={changed} onDeleted={deleted} /> : undefined}
    >
      <TrendNotes trend={current} />
      {OUTFITS_ENABLED && !pairing && !isEssentialCategory(source.aestheticId) && (
        <PairUpWith
          source={source}
          audience={audience}
          setAudience={setAudience}
          choices={choices}
          setChoices={setChoices}
          outfit={outfit}
          setOutfit={setOutfit}
          onOpen={openPairing}
        />
      )}
    </Story>
  );
}

/**
 * The product view's layout. Phones: photos, then the story, with the price and Buy button pinned at the
 * bottom. Wide screens: photos fill the left half, the story scrolls on the right with Buy near the top.
 */
function Story({
  data,
  from,
  saveTarget,
  back,
  children,
  footer,
}: {
  data: StoryData;
  from: string;
  saveTarget?: ArchiveTarget;
  back?: { label: string; hint?: string; onBack: () => void };
  children?: ReactNode;
  footer?: ReactNode;
}) {
  useSheetFocus();
  const price = formatPrice(data.price, data.currency);
  const off = discountPercent(data.price, data.originalPrice);
  const was = off ? formatPrice(data.originalPrice, data.currency) : null;
  const host = storeHost(data.shopUrl) ?? data.brand;
  const edit = editAttribution(from);
  const buy = (className: string, compact = false) =>
    data.shopUrl ? (
      <a
        href={edit ? retailerHref(data.shopUrl, edit.campaign, edit.content) : retailerHref(data.shopUrl, from)}
        target="_blank"
        rel={edit?.paid ? "sponsored noopener" : "noopener"}
        onClick={() => trackProductClick(data.trackId, data.shopUrl!, from)}
        className={className}
      >
        <span className="min-w-0 [overflow-wrap:anywhere]" aria-hidden={compact || undefined}>Buy at {compact ? "store" : data.brand}</span>
        {compact && <span className="sr-only">Buy at {data.brand}</span>}
        <svg viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M6 14L14 6M7.5 6H14v6.5" />
        </svg>
        <span className="sr-only">(opens {host} in a new tab)</span>
      </a>
    ) : null;

  return (
    <>
      <div data-product-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex lg:overflow-clip">
        <ProductGallery key={data.key} images={data.images} title={data.title} category={data.category} />

        <div className="flex min-w-0 flex-col lg:min-h-0 lg:flex-1">
          <header className="sticky top-0 z-10 flex min-h-[64px] items-center justify-between gap-3 border-b border-ink bg-paper py-2 pl-5 pr-[4.25rem] sm:pl-8 lg:static lg:pl-10 lg:pr-3">
            <div className="min-w-0">
              {back ? (
                <>
                  <button type="button" onClick={back.onBack} className="inline-flex min-h-10 items-center gap-2 text-[15px] font-semibold hover:text-[var(--signal)]">
                    <span aria-hidden>←</span> {back.label}
                  </button>
                  {back.hint && <p className="truncate text-[13px] text-ink/60">Starting with {back.hint}</p>}
                </>
              ) : (
                <>
                  <Link
                    to="/brand/$name"
                    params={{ name: data.brand }}
                    search={{}}
                    className="block truncate font-display text-[1.3rem] font-bold leading-tight tracking-[-0.01em] hover:text-[var(--signal)]"
                  >
                    {data.brand}
                  </Link>
                  <RatingLine brand={data.brand} average={data.rating?.average} count={data.rating?.count} />
                  {data.cod && <div className="mt-1.5 lg:hidden"><CodNote brand={data.cod === "brand"} compact /></div>}
                </>
              )}
            </div>
            <div className="flex shrink-0 items-center">
              <ShareButtons url={data.shareUrl} title={data.title} brand={data.brand} />
              <DialogPrimitive.Close
                data-product-close
                aria-label="Close"
                className="hidden size-11 place-items-center text-ink/75 transition-colors hover:bg-ink/[0.06] hover:text-ink lg:grid"
              >
                <X className="size-5" aria-hidden />
              </DialogPrimitive.Close>
            </div>
          </header>

          <div data-product-body className="px-5 pb-12 pt-7 sm:px-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-10 lg:pt-9">
            {(data.subcategory || data.audience) && (
              <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink/65">
                {data.subcategory && <span>{data.subcategory}</span>}
                {data.audience && <span className="border border-ink/25 px-2 py-px text-[12px] text-ink/75">{audienceLabel(data.audience)}</span>}
              </p>
            )}
            <DialogPrimitive.Title asChild>
              <h2
                data-product-title
                tabIndex={-1}
                className="mt-3 font-display text-[clamp(2rem,3.3vw,3.05rem)] font-bold leading-[0.98] tracking-[-0.035em] outline-none [overflow-wrap:anywhere]"
              >
                {data.title}
              </h2>
            </DialogPrimitive.Title>
            {price ? (
              <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-display text-[2rem] font-semibold leading-none tabular-nums">{price}</span>
                {was && <span className="text-[16px] text-ink/55 line-through tabular-nums">{was}</span>}
                {off && <span className="bg-[var(--signal)] px-2 py-0.5 text-[13px] font-bold text-[var(--on-signal)]">−{off}%</span>}
              </p>
            ) : (
              <p className="mt-5 text-[15px] text-ink/65">The price is on the label's store.</p>
            )}

            {data.cod && <div className={back ? "mt-3" : "mt-3 hidden lg:block"}><CodNote brand={data.cod === "brand"} /></div>}
            <div className="mt-7 hidden items-stretch gap-3 lg:flex">
              {buy("inline-flex min-h-[56px] flex-1 items-center justify-center gap-2.5 bg-ink px-7 text-[16px] font-semibold text-paper transition-colors hover:bg-[var(--signal)] hover:text-[var(--on-signal)]")}
              {saveTarget && <div className="flex [&>button]:h-auto [&>button]:min-h-[56px]">
                <BookmarkButton target={saveTarget} trendName={data.title} variant="full" />
              </div>}
            </div>
            {data.shopUrl && (
              <p className="mt-3 text-[13px] leading-relaxed text-ink/60">Opens {host} in a new tab. Sizes, stock and the final price are the label's.</p>
            )}

            {children}

            <LabelSection brand={data.brand} currentKey={productKeyOf(data.shopUrl)} categories={data.categories} facts={data.facts} />

            <BrandRatingPanel brand={data.brand} />

            {footer}

            <p className="mt-10 border-t border-ink/15 pt-5 text-[12px] leading-relaxed text-ink/60">
              TrendXee finds independent Indian labels and links to their own stores. Orders, delivery and returns are with the label.
            </p>
          </div>
        </div>
      </div>

      {(data.shopUrl || saveTarget) && (
        <div className="flex shrink-0 items-center gap-2 border-t border-ink bg-paper pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-3 sm:gap-4 sm:pl-[max(1.25rem,env(safe-area-inset-left))] sm:pr-[max(1.25rem,env(safe-area-inset-right))] lg:hidden">
          {price && (
            <p className="flex shrink-0 flex-col">
              <span className="font-display text-[1.2rem] font-semibold leading-none tabular-nums sm:text-[1.4rem]">{price}</span>
              {was && <span className="mt-1 text-[12px] text-ink/55 line-through tabular-nums">{was}</span>}
            </p>
          )}
          {buy("inline-flex min-h-[52px] min-w-0 flex-1 items-center justify-center gap-1.5 bg-ink px-2 text-center text-sm font-semibold leading-tight text-paper sm:px-5", true)}
          {saveTarget && <BookmarkButton target={saveTarget} trendName={data.title} variant="compact" />}
        </div>
      )}
      <DialogPrimitive.Close
        data-product-close
        aria-label="Close"
        className="absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-20 grid size-11 place-items-center border border-ink bg-paper text-ink lg:hidden"
      >
        <X className="size-5" aria-hidden />
      </DialogPrimitive.Close>
    </>
  );
}

function RatingLine({ brand, average, count }: { brand: string; average?: number | null; count?: number | null }) {
  const { data } = useQuery(brandReviewsQuery(brand));
  const avg = data ? data.average : average;
  const n = data ? data.count : count;
  if (!avg || !n) return null;
  return (
    <Link
      to="/brand/$name"
      params={{ name: brand }}
      search={{}}
      hash="reviews"
      aria-label={`${ratingWords(avg, n)}. Read the reviews`}
      className="mt-0.5 flex w-fit items-center gap-1.5 text-[13px] hover:text-[var(--signal)]"
    >
      <Stars value={avg} size={13} />
      <b className="font-semibold tabular-nums">{avg.toFixed(1)}</b>
      <span className="text-ink/60">{n.toLocaleString("en-IN")} {n === 1 ? "rating" : "ratings"}</span>
    </Link>
  );
}

/**
 * Notes written when a piece was picked: some name internal checks ("within price and image criteria")
 * or only restate the lane ("X from Y, selected for SNEAKERS."). Those say nothing to a shopper.
 */
const INTERNAL_NOTE = /\bcriteria\b|\bselected for\b/i;

function TrendNotes({ trend }: { trend: Trend }) {
  const reasons = (trend.whyTrending ?? []).filter((r) => r?.trim() && !INTERNAL_NOTE.test(r));
  const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // The summary often repeats the only reason word for word; say it once.
  const summary = trend.aiSummary?.trim() && !INTERNAL_NOTE.test(trend.aiSummary) && !reasons.some((r) => plain(r) === plain(trend.aiSummary)) ? trend.aiSummary.trim() : "";
  const tags = trend.vibeTags ?? [];
  if (!reasons.length && !summary && !tags.length) return null;
  return (
    <section aria-labelledby="product-why-heading" className="mt-10 border-t border-ink pt-6">
      <h3 id="product-why-heading" className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.02em]">Why we picked it</h3>
      {reasons.length > 0 && (
        <ul className="mt-2 divide-y divide-ink/15">
          {reasons.map((reason) => (
            <li key={reason} className="py-3 font-display text-[1.12rem] leading-snug">{reason}</li>
          ))}
        </ul>
      )}
      {summary && (
        <div className="mt-5">
          <p className="text-[13px] font-semibold text-ink/60">AI summary</p>
          <p className="mt-1.5 whitespace-pre-line text-pretty text-[15px] leading-relaxed text-ink/80">{summary}</p>
        </div>
      )}
      {tags.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag} className="border border-ink/25 px-2.5 py-1 text-[13px] font-semibold text-ink/75">{tag}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Other pieces from the label (best match first), then its Instagram numbers. Loads as it nears the screen. */
function LabelSection({ brand, currentKey, categories, facts }: { brand: string; currentKey: string; categories: string[]; facts?: LabelFacts | null }) {
  const queryClient = useQueryClient();
  const options = brandPageQuery(brand);
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => !!queryClient.getQueryData(options.queryKey));
  useEffect(() => {
    const node = ref.current;
    if (near || !node) return;
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    const root = node.closest<HTMLElement>(wide ? "[data-product-body]" : "[data-product-scroll]");
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          watch.disconnect();
        }
      },
      { root, rootMargin: "600px 0px" },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [near]);
  const { data: page, isError } = useQuery({ ...options, enabled: near });
  const more = page ? morePieces(page, currentKey, categories) : [];
  const total = page ? page.groups.reduce((sum, g) => sum + g.products.length, 0) : 0;

  return (
    <div ref={ref}>
      {!isError && (!page || more.length > 0) && (
        <section aria-labelledby="product-more-heading" className="mt-10 border-t border-ink pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h3 id="product-more-heading" className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.02em]">More from {brand}</h3>
            <Link to="/brand/$name" params={{ name: brand }} search={{}} className={`text-[14px] ${textLink}`}>
              {total > 1 ? `All ${total.toLocaleString("en-IN")} pieces` : `See ${brand}`}
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3" aria-busy={!page}>
            {page
              ? more.map((item) => <li key={item.key} className="min-w-0"><MoreTile page={page} product={item.product} group={item.group} /></li>)
              : Array.from({ length: 3 }, (_, i) => <li key={i} aria-hidden className="aspect-[3/4] animate-pulse bg-cream" />)}
          </ul>
        </section>
      )}
      {facts && <LabelStats brand={brand} facts={facts} />}
    </div>
  );
}

function morePieces(page: BrandPageData, currentKey: string, categories: string[]) {
  const seen = new Set([currentKey]);
  const all: { key: string; product: ProductMatch; group: BrandGroup }[] = [];
  for (const group of page.groups) {
    for (const product of group.products) {
      const key = productKeyOf(product.shopUrl);
      if (seen.has(key) || !product.imageUrl) continue;
      seen.add(key);
      all.push({ key, product, group });
    }
  }
  const same = (g: BrandGroup) => categories.includes(String(g.category).toUpperCase());
  return [...all.filter((x) => same(x.group)), ...all.filter((x) => !same(x.group))].slice(0, 6);
}

function MoreTile({ page, product, group }: { page: BrandPageData; product: ProductMatch; group: BrandGroup }) {
  const { openPiece, openTrend } = useProductView();
  const piece: Piece = { product, brand: page.brand, category: group.category, subcategory: group.subcategory };
  const trendId = pickTrendId(page, product);
  return (
    <ProductTile
      size="sm"
      href={pieceHref(piece)}
      onOpen={() => (trendId ? openTrend(trendId, "more_from_label") : openPiece(piece, "more_from_label"))}
      image={product.imageUrl}
      alt={`${product.title} by ${page.brand}`}
      brand={retailerBrowseGroups(product)[0] ?? page.brand}
      title={product.title}
      price={product.price}
      originalPrice={product.originalPrice}
      currency={product.currency}
      category={group.category}
    />
  );
}

function LabelStats({ brand, facts }: { brand: string; facts: LabelFacts }) {
  const about = facts.estimated ? "~" : "";
  const count = (n?: number) => `${about}${(n ?? 0).toLocaleString("en-IN")}`;
  // A creator-buzz score shows the week behind it; an older score shows the label's own profile.
  const stats = facts.buzz
    ? [
        { label: facts.creators7 === 1 ? "Creator posting this week" : "Creators posting this week", value: count(facts.creators7) },
        { label: facts.posts7 === 1 ? "Post about it" : "Posts about it", value: count(facts.posts7) },
        { label: "Likes and comments", value: `${about}${compactCount(facts.engagement7) ?? "0"}` },
      ]
    : [
        { label: "Followers", value: compactCount(facts.followers) },
        { label: "Posts a week", value: facts.postsPerWeek != null && facts.postsPerWeek > 0 ? String(Math.round(facts.postsPerWeek)) : null },
        { label: "Engagement", value: facts.engagementRate ? `${facts.engagementRate.toFixed(1)}%` : null },
      ];
  const score = facts.score && facts.score > 0 ? Math.round(facts.score) : 0;
  const updated = facts.updated ? new Date(facts.updated) : null;
  if (!facts.handle && !score && !stats.some((s) => s.value)) return null;
  return (
    <section aria-labelledby="product-ig-heading" className="mt-10 border-t border-ink pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 id="product-ig-heading" className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.02em]">{brand} on Instagram</h3>
        {facts.handle && (
          <a href={`https://www.instagram.com/${facts.handle}/`} target="_blank" rel="noopener" className={`max-w-full break-all text-[14px] ${textLink}`}>
            @{facts.handle} ↗
          </a>
        )}
      </div>
      {stats.some((s) => s.value) && (
        <dl className={`mt-4 grid border-y border-ink/20 ${["grid-cols-1", "grid-cols-2", "grid-cols-3"][stats.filter((s) => s.value).length - 1]}`}>
          {stats.filter((s) => s.value).map((s, i) => (
            <div key={s.label} className={`flex min-w-0 flex-col gap-1 py-3.5 ${i ? "border-l border-ink/20 px-3" : "pr-3"}`}>
              <dt className="order-2 text-[13px] text-ink/60">{s.label}</dt>
              <dd className="font-display text-[1.5rem] tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {score > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <ScoreDetails score={score} buzz={!!facts.buzz} />
          <span className="text-[13px] text-ink/60">{facts.buzz ? "How much creators post about the label, updated every week." : "From the label's Instagram activity, updated every week."}</span>
        </div>
      )}
      {updated && !Number.isNaN(updated.getTime()) && (
        <p className="mt-2 text-[12px] text-ink/55">Updated {updated.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
      )}
    </section>
  );
}

/** WhatsApp, and the phone's share sheet (or copy the link) for the piece's TrendXee link. */
function ShareButtons({ url, title, brand }: { url: string; title: string; brand: string }) {
  const [copied, setCopied] = useState(false);
  const link = () => new URL(url, window.location.origin).toString();
  const whatsapp = () => {
    const text = encodeURIComponent(`${title} by ${brand}, on TrendXee:\n${link()}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank", "noopener,noreferrer");
  };
  const share = async () => {
    const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
    try {
      if (nav.share && window.matchMedia("(pointer: coarse)").matches) {
        await nav.share({ title, text: `${title} by ${brand}, on TrendXee`, url: link() });
        return;
      }
      await navigator.clipboard.writeText(link());
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* the share sheet was dismissed */
    }
  };
  const icon = "grid size-11 place-items-center text-ink/75 transition-colors hover:bg-ink/[0.06] hover:text-ink";
  return (
    <>
      <button type="button" onClick={whatsapp} aria-label="Share on WhatsApp" title="Share on WhatsApp" className={icon}>
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
          <path d="M17.472 14.382c-.301-.15-1.78-.879-2.056-.979-.276-.101-.477-.15-.678.15-.2.301-.778.979-.953 1.18-.176.2-.351.226-.653.075-.301-.151-1.272-.469-2.424-1.496-.895-.798-1.5-1.784-1.675-2.085-.176-.301-.019-.464.132-.614.136-.135.301-.351.452-.527.151-.176.2-.301.301-.502.101-.201.05-.377-.025-.527-.075-.151-.678-1.632-.929-2.235-.245-.588-.493-.508-.678-.518-.176-.008-.376-.01-.577-.01-.201 0-.527.075-.803.376s-1.054 1.03-1.054 2.511 1.079 2.912 1.23 3.113c.15.201 2.124 3.243 5.145 4.549.719.311 1.28.497 1.718.636.723.23 1.381.197 1.901.12.579-.087 1.78-.728 2.031-1.431.251-.703.251-1.305.176-1.431-.075-.126-.276-.201-.577-.351zM12.04 2C6.51 2 2.02 6.49 2.02 12.02c0 1.99.585 3.84 1.597 5.397L2 22l4.757-1.564A9.972 9.972 0 0012.04 22c5.53 0 10.02-4.49 10.02-10.02C22.06 6.49 17.57 2 12.04 2z" />
        </svg>
      </button>
      <button type="button" onClick={share} aria-label={copied ? "Link copied" : "Share this piece"} title="Share" className={icon}>
        {copied ? (
          <Check className="size-[18px] text-success" aria-hidden />
        ) : (
          <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M10 12.5V3m0 0L6.5 6.5M10 3l3.5 3.5M5 10H4a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1h-1" />
          </svg>
        )}
      </button>
    </>
  );
}

function AdminTools({ trend, onChanged, onDeleted }: { trend: Trend; onChanged: (t: Trend) => void; onDeleted: (id: string) => void }) {
  const [editing, setEditing] = useState<"score" | "price" | null>(null);
  const [value, setValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [featureOpen, setFeatureOpen] = useState(false);
  const [featureDate, setFeatureDate] = useState(() => indiaDateKey());
  const [featureNote, setFeatureNote] = useState("");

  const saveFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await setFeaturedPick(featureDate, trend.id, featureNote.trim());
      toast.success(featureDate === indiaDateKey() ? "Featured on today's homepage" : `Featured for ${featureDate}`);
      setFeatureOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That didn't save.");
    } finally {
      setBusy(false);
    }
  };

  const clearFeature = async () => {
    setBusy(true);
    try {
      await removeFeaturedPick(featureDate);
      toast(`Removed the featured pick for ${featureDate}`);
      setFeatureOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't remove that pick.");
    } finally {
      setBusy(false);
    }
  };

  const open = (field: "score" | "price") => {
    setValue(String(field === "score" ? Math.round(trend.trendScore) : trend.products?.underdog?.price ?? trend.estimatedPrice ?? ""));
    setEditing(field);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || (editing === "score" && n > 100)) {
      toast.error(editing === "score" ? "Enter a score from 0 to 100." : "Enter a valid price.");
      return;
    }
    setBusy(true);
    try {
      if (editing === "score") {
        onChanged(await adminActions.score(trend.id, n));
      } else {
        await adminActions.price(trend.id, n);
        onChanged({
          ...trend,
          estimatedPrice: n,
          products: { ...trend.products, underdog: trend.products?.underdog ? { ...trend.products.underdog, price: n } : undefined },
        });
      }
      toast.success("Saved");
      setEditing(null);
    } catch {
      toast.error("That didn't save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await adminActions.remove(trend.id);
      toast("Trend deleted");
      onDeleted(trend.id);
    } catch {
      toast.error("Couldn't delete that trend.");
    }
  };

  return (
    <div className="mt-10 border border-dashed border-destructive/40 p-4">
      <p className="text-[13px] font-semibold text-destructive">Admin</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setFeatureDate(indiaDateKey()); setFeatureOpen(true); }} className={ctaClass("outline", "sm")}>
          Feature on homepage
        </button>
        <button type="button" onClick={() => open("score")} className={ctaClass("outline", "sm")}>Edit score</button>
        <button type="button" onClick={() => open("price")} className={ctaClass("outline", "sm")}>Edit price</button>
        <button type="button" onClick={() => setConfirmDelete(true)} className={`${ctaClass("outline", "sm")} text-destructive`}>Delete trend</button>
      </div>

      <Dialog open={featureOpen} onOpenChange={setFeatureOpen}>
        <DialogContent className="max-w-sm rounded-none border-0 bg-raised p-7 shadow-lift">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">Feature on the homepage</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveFeature} className="mt-2 flex flex-col gap-4">
            <p className="text-sm text-ink/70">
              This product leads the homepage as “Featured underdog” for the whole day (India time). It replaces any pick already set for that date.
            </p>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Date
              <input type="date" required value={featureDate} min={indiaDateKey()} onChange={(e) => setFeatureDate(e.target.value)}
                className="h-11 border border-ink/20 bg-cream/50 px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-clay" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Private note (optional)
              <input maxLength={200} value={featureNote} onChange={(e) => setFeatureNote(e.target.value)} placeholder="e.g. Brand outreach, reel Part 4"
                className="h-11 border border-ink/20 bg-cream/50 px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-clay" />
            </label>
            <button type="submit" disabled={busy} className={ctaClass("primary")}>{busy ? "Saving…" : "Feature this product"}</button>
            <button type="button" disabled={busy} onClick={clearFeature} className={`${ctaClass("outline", "sm")} text-destructive`}>Remove the pick for this date</button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-sm rounded-none border-0 bg-raised p-7 shadow-lift">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">{editing === "score" ? "Hype score" : "Underdog price (₹)"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="mt-2 flex flex-col gap-4">
            <input autoFocus inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)}
              className="h-12 border border-ink/20 bg-cream/50 px-4 font-display text-2xl tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-clay" />
            <button type="submit" disabled={busy} className={ctaClass("primary")}>{busy ? "Saving…" : "Save"}</button>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="max-w-md rounded-none border-0 bg-raised p-7 shadow-lift">
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle className="font-display text-2xl font-normal">Delete this trend permanently?</AlertDialogTitle>
            <AlertDialogDescription>“{trend.name}” will be removed from the board for everyone. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className={ctaClass("outline")}>Cancel</AlertDialogCancel>
            <AlertDialogAction className={`${ctaClass("primary")} bg-destructive hover:bg-destructive/90`} onClick={remove}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
