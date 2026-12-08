import { useWeeklyPickForBrand } from "@/components/WeeklyBrandPick";
import { useEpisodePlacement } from "@/components/useEpisodePlacement";
import { blackJacketEdit } from "@/content/journal";
import { episodeClickSource, episodePlacement, type EpisodePlacement } from "@/lib/episode-attribution";
import { trackProductClick } from "@/lib/useTrendActions";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { brandPageQuery, inPlace, pickTrendId, pieceHref, useProductView, type Piece } from "@/lib/product-view";
import { pageSeo } from "@/lib/seo";
import { Img } from "@/components/Img";
import { StoreTile } from "@/components/edit/EditTiles";
import { BrandReviews, HeroRating, useBrandRating } from "@/components/edit/BrandReviews";
import { AudienceSwitch } from "@/components/AudienceSwitch";
import { useAudience } from "@/components/AudienceFilter";
import { audiencePossessive, fitsAudience, labelFit, type AudienceFilter, type LabelFit } from "@/lib/audience";
import { CatalogRequestError } from "@/lib/api";
import { formatPrice, laneLabel } from "@/lib/format";
import { retailerHref } from "@/lib/outbound";
import { aesthetics } from "@/lib/mock-data";
import { compactCount, getBrandPage, laneCategories, laneCount, laneNoun, productKeyOf, seasonLabel, storeShelves, type BrandGroup, type BrandPageData, type BrandSignals } from "@/lib/edit";

/** More tabs than this fold behind a "more" button, so a store with 38 types stays readable. */
const TAB_LIMIT = 10;
const LANE_IDS = new Set(aesthetics.map((a) => a.id));

export const Route = createFileRoute("/brand/$name")({
  // ?lane=outerwear: arrived from a lane, so show that lane's subcategories first (the page itself keeps one URL for search engines).
  // ?tab=Baggy Jeans: arrived from a search, so open on that subcategory.
  validateSearch: (search: Record<string, unknown>): { lane?: string; tab?: string; via?: EpisodePlacement } => {
    const tab = typeof search.tab === "string" && search.tab.trim() && search.tab.length <= 80 ? search.tab.trim() : undefined;
    const via = episodePlacement(search.via);
    return {
      ...(typeof search.lane === "string" && LANE_IDS.has(search.lane) ? { lane: search.lane } : {}),
      ...(tab ? { tab } : {}),
      ...(via ? { via } : {}),
    };
  },
  loader: async ({ params }) => {
    try {
      return await getBrandPage(params.name);
    } catch (error) {
      if (error instanceof CatalogRequestError && error.status === 404) throw notFound();
      throw error;
    }
  },
  staleTime: 5 * 60_000,
  // A page the API has not built yet can take a few seconds: show its outline at once instead of a frozen click.
  pendingMs: 150,
  pendingMinMs: 300,
  pendingComponent: BrandPending,
  errorComponent: BrandError,
  head: ({ loaderData, params }) => {
    const brand = loaderData?.brand ?? params.name;
    return pageSeo({
      title: `${brand} — every piece, on TrendXee`,
      description: `Shop ${brand}, an independent Indian label: every piece from its own store, sorted by style, with its hype score and what shoppers say about it.`,
      path: `/brand/${encodeURIComponent(params.name)}`,
    });
  },
  component: BrandPage,
});

function postedLabel(days?: number) {
  if (days == null) return null;
  if (days <= 1) return "Posted within a day of our last refresh";
  return `Last post ${days} days before our last refresh`;
}

/** How this week's creator posts compare with the weekly average of the 3 weeks before. */
function momentumLabel(momentum?: number | null) {
  if (momentum == null) return null;
  if (momentum >= 1.15) return `${Math.round((momentum - 1) * 100)}% more creator posts than the weeks before`;
  if (momentum <= 0.87) return `${Math.round((1 - momentum) * 100)}% fewer creator posts than the weeks before`;
  return "As many creator posts as the weeks before";
}

/**
 * The Instagram week behind a label's hype score: its followers, the creators who posted about it, and all posts
 * this week (creators' and the label's own) with their likes and comments.
 */
function CreatorBuzz({ signals: s }: { signals: BrandSignals }) {
  const about = s.buzzEstimated ? "~" : "";
  const posts = (s.topCreatorPosts ?? []).filter((p) => p.url?.startsWith("https://www.instagram.com/") && p.author);
  const stat = "font-display text-[clamp(1.6rem,2.6vw,2.3rem)]";
  // The label's own posts this week: its weekly posting pace, counted only while it is posting.
  const ownPosts = s.daysSinceLastPost != null && s.daysSinceLastPost <= 21 ? Math.round(s.postsPerWeek ?? 0) : 0;
  const ownLikes = ownPosts * Math.round(s.engagementPerPost ?? 0);
  const allPosts = (s.posts7 ?? 0) + ownPosts;
  const allLikes = (s.engagement7 ?? 0) + ownLikes;
  const cells: [string, string][] = [
    ["Followers", compactCount(s.followers) ?? "—"],
    [s.creators7 === 1 ? "Creator posting" : "Creators posting", `${about}${(s.creators7 ?? 0).toLocaleString("en-IN")}`],
    [allPosts === 1 ? "Post this week" : "Posts this week", `${about || (ownPosts ? "~" : "")}${allPosts.toLocaleString("en-IN")}`],
    ["Likes and comments", `${about || (ownLikes ? "~" : "")}${compactCount(allLikes) ?? "0"}`],
  ];
  return (
    <section aria-labelledby="creator-buzz" className="flex flex-col gap-3">
      <h2 id="creator-buzz" className="text-[13px] font-semibold">On Instagram, last 7 days</h2>
      <dl className="grid grid-cols-2 border-y border-ink sm:grid-cols-4">
        {cells.map(([label, value], i) => (
          <div key={label} className={`flex flex-col gap-1 py-4 ${i % 2 ? "border-l border-ink/20 px-4" : i ? "sm:border-l sm:border-ink/20 sm:px-4" : ""} ${i > 1 ? "max-sm:border-t max-sm:border-ink/20" : ""}`}>
            <dt className="order-2 text-[14px] text-ink/65">{label}</dt>
            <dd className={stat}>{value}</dd>
          </div>
        ))}
      </dl>
      {ownPosts > 0 && (
        <p className="text-[14px] text-ink/65">
          Includes about {ownPosts} {ownPosts === 1 ? "post" : "posts"} from the label itself
          {s.engagementPerPost ? `, ~${compactCount(Math.round(s.engagementPerPost))} likes and comments each` : ""}.
        </p>
      )}
      {posts.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-[14px]" aria-label="Most liked creator posts this week">
          {posts.map((p) => (
            <li key={p.url}>
              <a href={p.url} target="_blank" rel="noopener nofollow" className={`font-semibold ${textLink}`}>@{p.author}</a>
              <span className="text-ink/65">
                {" "}{p.reel ? "reel" : "post"}{p.likes != null && p.likes > 0 ? `, ${compactCount(p.likes)} likes` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const textLink = "underline decoration-ink/30 underline-offset-4 hover:text-[var(--signal)] hover:decoration-[var(--signal)]";

/** The label's own Instagram profile, for a score from before creator buzz. Only the numbers it has. */
function ProfileFacts({ signals: s }: { signals: BrandSignals }) {
  const facts = [
    ["Followers", compactCount(s.followers)],
    ["Posts a week", s.postsPerWeek != null && s.postsPerWeek > 0 ? `~${Math.round(s.postsPerWeek)}` : null],
    ["Engagement", s.engagementRate ? `${s.engagementRate.toFixed(1)}%` : null],
  ].filter((fact): fact is [string, string] => !!fact[1]);
  if (!facts.length) return null;
  return (
    <dl className={`grid border-y border-ink ${facts.length === 3 ? "grid-cols-3" : facts.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {facts.map(([label, value], i) => (
        <div key={label} className={`flex flex-col gap-1 py-4 ${i ? "border-l border-ink/20 px-4" : ""}`}>
          <dt className="order-2 text-[14px] text-ink/65">{label}</dt>
          <dd className="font-display text-[clamp(1.8rem,3vw,2.6rem)]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The groups' pieces for Men or Women. A group whose TrendXee pick drops out is no longer led by a pick here. */
function forAudience(groups: BrandGroup[], audience: AudienceFilter, fit: LabelFit): BrandGroup[] {
  if (audience === "ALL") return groups;
  return groups.flatMap((g) => {
    const products = g.products.filter((p) => fitsAudience(p.audience, audience, fit));
    if (!products.length) return [];
    return [{ ...g, pick: products[0], products, trendId: products[0] === g.products[0] ? g.trendId : null }];
  });
}

/** Pieces as the shelves list them (a piece with no style to file it under is not shown). */
function pieceCount(groups: BrandGroup[]) {
  return storeShelves(groups).reduce((sum, shelf) => sum + shelf.items.length, 0);
}

function BrandPending() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 pb-24 sm:px-8" role="status" aria-label="Loading the brand">
      <div className="border-b border-ink py-4"><div className="skeleton h-5 w-28" /></div>
      <section className="grid gap-10 py-10 lg:grid-cols-2 lg:gap-12">
        <div className="skeleton h-[clamp(26rem,60vw,45rem)]" />
        <div className="flex flex-col justify-center gap-6">
          <div className="skeleton h-8 w-48" />
          <div className="skeleton h-24 w-3/4" />
          <div className="skeleton h-20 w-full" />
        </div>
      </section>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 border-t border-ink pt-10 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton aspect-[4/5]" />)}
      </div>
    </div>
  );
}

function BrandError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <section className="mx-auto w-full max-w-xl px-5 py-24 sm:px-8">
      <h1 className="font-display text-4xl tracking-tight">This brand didn't load.</h1>
      <p className="mt-3 text-ink/70">It's taking longer than it should on our side. Try again in a moment.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => { reset(); void router.invalidate(); }} className="inline-flex min-h-11 items-center bg-ink px-6 text-[15px] font-semibold text-paper hover:opacity-85">Try again</button>
        <Link to="/brands" className="inline-flex min-h-11 items-center border border-ink px-6 text-[15px] font-semibold hover:bg-ink hover:text-paper">All brands</Link>
      </div>
    </section>
  );
}

function BrandPage() {
  const data = Route.useLoaderData();
  const { name } = Route.useParams();
  const { lane: rawLane, tab, piece, via: rawVia } = Route.useSearch();
  // The router also hands on raw URL values this route's validator dropped (?lane=5 arrives as a number).
  const lane = typeof rawLane === "string" && LANE_IDS.has(rawLane) ? rawLane : undefined;
  const via = episodePlacement(rawVia);
  const audience = useAudience();
  // Tabs and paging start fresh for each label, lane, requested tab and fit.
  return <BrandView key={`${data.brand}|${lane ?? ""}|${tab ?? ""}|${audience}`} data={data} name={name} laneId={lane} tabName={tab} pieceKey={piece} audience={audience} via={via} />;
}

function BrandView({ data, name, laneId, tabName, pieceKey, audience, via }: { data: BrandPageData; name: string; laneId?: string; tabName?: string; pieceKey?: string; audience: AudienceFilter; via?: EpisodePlacement }) {
  const weekly = useWeeklyPickForBrand(data.brand);
  const hasEpisode = data.brand.toLowerCase() === blackJacketEdit.episode.brand.toLowerCase();
  const episode = useEpisodePlacement(hasEpisode ? "brand_episode" : undefined);
  const editorialSource = hasEpisode && via ? episodeClickSource(via) : undefined;
  const navigate = useNavigate({ from: Route.fullPath });
  const all = data.groups;
  const cats = laneId ? laneCategories(laneId) : [];
  const inLane = all.filter((g) => cats.includes(String(g.category).toUpperCase()));
  // A lane link for a label with nothing in that lane falls back to everything.
  const lane = inLane.length ? aesthetics.find((a) => a.id === laneId) : undefined;
  const base = lane ? inLane : all;
  // Men / Women. A piece that states neither goes with what the label names elsewhere (a men's label's are men's).
  const fit = labelFit(all.flatMap((g) => g.products.map((p) => p.audience)), data.storeAudience);
  const counts = { ALL: pieceCount(base), MEN: pieceCount(forAudience(base, "MEN", fit)), WOMEN: pieceCount(forAudience(base, "WOMEN", fit)) };
  const splits = counts.MEN < counts.ALL || counts.WOMEN < counts.ALL;
  // A fit this label has nothing for shows everything, and says so.
  const shopFor: AudienceFilter = audience !== "ALL" && !counts[audience] ? "ALL" : audience;
  const chooseAudience = (next: AudienceFilter) =>
    void navigate({ search: (previous) => ({ ...previous, audience: next === "ALL" ? undefined : next }), replace: true, resetScroll: false });
  const groups = forAudience(base, shopFor, fit);
  // One tab per TrendXee style ("Baggy Jeans", "Overshirts & Flannels"), biggest first; from a lane, only that lane's.
  const shelves = storeShelves(groups);
  const totalAll = lane ? pieceCount(forAudience(all, shopFor, fit)) : 0;
  // The season pick leads only when it is among the pieces shown (this lane, this fit).
  const seasonPick = data.seasonPick && groups.some((g) => g.products.some((p) => p.shopUrl === data.seasonPick!.shopUrl)) ? data.seasonPick : null;
  const seasonKey = seasonPick?.shopUrl;
  // The season pick's style opens first when it is a real shelf; a style of one or two pieces is a thin first look.
  const seasonTab = seasonKey ? shelves.findIndex((shelf) => shelf.items.length >= 4 && shelf.items.some((i) => i.product.shopUrl === seasonKey)) : -1;
  // Opened from a search: the tab it asked for, else the tab of the piece it opened; else the season pick's, else the biggest.
  const askedTab = tabName ? shelves.findIndex((shelf) => shelf.label.toLowerCase() === tabName.toLowerCase()) : -1;
  const pieceTab = pieceKey ? shelves.findIndex((shelf) => shelf.items.some((i) => productKeyOf(i.product.shopUrl) === pieceKey)) : -1;
  const startTab = askedTab >= 0 ? askedTab : pieceTab >= 0 ? pieceTab : seasonTab;
  const [tab, setTab] = useState(Math.max(0, startTab));
  const [shown, setShown] = useState(24);
  const [allTabs, setAllTabs] = useState(startTab >= TAB_LIMIT);
  const current = shelves[Math.min(tab, shelves.length - 1)];
  // On phones the tabs scroll sideways: bring a tab that opens selected (the season pick's) into view.
  // Only the row scrolls, never the page.
  const tabRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabRow.current;
    const selected = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row || !selected || row.scrollWidth <= row.clientWidth) return;
    const left = selected.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    row.scrollLeft = Math.max(0, left - 20);
  }, []);
  // The hero is a TrendXee pick when there is one, else the store's newest piece.
  const lead = groups.find((g) => g.trendId) ?? groups[0];
  const hero = seasonPick ?? (lead && { ...lead.pick, trendId: lead.trendId, subcategory: lead.subcategory });
  const heroLabel = seasonPick ? `Pick of the season, ${seasonLabel(data.season).toLowerCase()}` : lead?.trendId ? "Top pick" : "Newest in the store";
  const totalPieces = shelves.reduce((sum, shelf) => sum + shelf.items.length, 0);
  // A label that sells only this lane (CHNKS in Sneakers) has nothing more to show outside it.
  const beyondLane = !!lane && totalPieces < totalAll;
  const s = data.signals;
  const score = data.score ?? s?.trendScore;
  const meter = score ? Math.max(4, Math.min(100, score)) : 0;
  const meterNote = s?.scoreVersion === 2 ? momentumLabel(s.momentum) : postedLabel(s?.daysSinceLastPost);
  const store = hero?.shopUrl ? (() => { try { return new URL(hero.shopUrl).origin; } catch { return null; } })() : null;
  const rating = useBrandRating(data.brand, data.ratingAverage, data.ratingCount);
  // Products open in the product view, which finds this page's pieces here instead of fetching them again.
  const queryClient = useQueryClient();
  useEffect(() => {
    queryClient.setQueryData(brandPageQuery(data.brand).queryKey, data);
  }, [queryClient, data]);
  const { openPiece, openTrend } = useProductView();
  const heroPiece: Piece | null = hero
    ? { product: hero, brand: data.brand, subcategory: hero.subcategory, category: groups.find((g) => g.subcategory === hero.subcategory)?.category }
    : null;
  const openHero = () => {
    if (!heroPiece) return;
    const from = editorialSource ?? "brand_page_hero";
    if (hero?.trendId) openTrend(hero.trendId, from);
    else openPiece(heroPiece, from);
  };
  const recordStoreVisit = () => {
    if (store && editorialSource) trackProductClick(`brand:${data.brand}`, store, editorialSource);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 pb-[clamp(4rem,8vw,6rem)] sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink py-4 text-[14px] font-semibold">
        {lane ? (
          <Link to="/aesthetic/$id" params={{ id: lane.id }} className={textLink}>More labels with {laneNoun(lane.id)}</Link>
        ) : (
          <Link to="/brands" className={textLink}>All brands</Link>
        )}
        {lane ? (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-ink/60">Showing {laneCount(lane.id, totalPieces)}</span>
            {beyondLane && <Link to="/brand/$name" params={{ name }} search={{}} className={textLink}>See all {totalAll.toLocaleString("en-IN")} pieces</Link>}
          </span>
        ) : (
          <span className="text-ink/60">
            {totalPieces.toLocaleString("en-IN")} {splits && shopFor !== "ALL" ? `${audiencePossessive(shopFor)} ` : ""}{totalPieces === 1 ? "piece" : "pieces"} in {shelves.length} {shelves.length === 1 ? "style" : "styles"}
          </span>
        )}
      </div>

      <section className="grid gap-10 py-10 lg:grid-cols-2 lg:gap-12">
        {hero && (
          <figure className="relative min-w-0">
            <div className="h-[clamp(26rem,60vw,45rem)] overflow-hidden bg-cream">
              <Img src={hero.imageUrl} alt={`${hero.title} by ${data.brand}`} priority className="h-full w-full object-cover" />
            </div>
            <figcaption className="absolute bottom-0 left-0 flex max-w-[85%] flex-col gap-1.5 bg-[var(--night)] px-5 py-4 text-[var(--night-ink)]">
              <span className="text-[13px] font-semibold text-[var(--signal-soft)]">{heroLabel}</span>
              <a href={heroPiece ? pieceHref(heroPiece) : undefined} onClick={(event) => inPlace(event, openHero)} className="font-display text-[clamp(1.1rem,1.8vw,1.5rem)] leading-snug hover:underline">
                {hero.title}{formatPrice(hero.price, hero.currency) && ` — ${formatPrice(hero.price, hero.currency)}`}
              </a>
            </figcaption>
          </figure>
        )}

        <div className="flex min-w-0 flex-col justify-center gap-7">
          <div className="flex flex-wrap gap-2.5">
            <span className="border border-ink px-2.5 py-1.5 text-[13px] font-semibold">Independent Indian label</span>
            {score ? <span className="bg-[var(--signal)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--on-signal)]">Hype score {score.toFixed(1)}</span> : null}
          </div>
          <h1 className="break-words font-display text-[clamp(4rem,9vw,8.5rem)] font-bold leading-[0.88] tracking-[-0.045em]">{data.brand}</h1>
          {weekly && <p className="text-sm font-semibold text-clay-ink">TrendXee pick of the week</p>}
          <div className="flex flex-col gap-4">
            {data.handle && (
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <a href={`https://www.instagram.com/${data.handle}/`} target="_blank" rel="noopener" className="w-fit text-[16px] font-semibold hover:text-clay-ink">@{data.handle} ↗</a>
              </p>
            )}
            <HeroRating brand={data.brand} average={rating.average} count={rating.count} />
          </div>

          {s && s.scoreVersion !== 2 && <ProfileFacts signals={s} />}

          {s?.scoreVersion === 2 && <CreatorBuzz signals={s} />}

          {score ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap justify-between gap-2 text-[13px] font-semibold">
                <span>Hype meter</span>
                {meterNote && <span className="text-ink/65">{meterNote}</span>}
              </div>
              <div role="meter" aria-label="Hype score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(score)} className="relative h-2.5 bg-cream">
                <div className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${meter}%` }} />
              </div>
              <Link to="/" hash="engine" className={`w-fit text-[13px] text-ink/65 ${textLink}`}>How the hype score works</Link>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3.5">
            <a href="#shop" className="inline-flex min-h-[52px] items-center bg-ink px-7 text-[15px] font-semibold text-paper hover:opacity-85">
              {lane ? `Shop ${laneNoun(lane.id)}` : "Shop every piece"}
            </a>
            {store && <a href={retailerHref(store, editorialSource ?? "brand_page_store")} target="_blank" rel="noopener"
              onClick={recordStoreVisit} onAuxClick={event => { if (event.button === 1) recordStoreVisit(); }}
              className="inline-flex min-h-[52px] items-center border border-ink px-7 text-[15px] font-semibold hover:bg-ink hover:text-paper">Visit store ↗</a>}
            {hasEpisode && (
              <Link to="/journal/$slug" params={{ slug: blackJacketEdit.slug }} search={{ via: "brand_episode" }} hash="jackets"
                ref={episode.ref} onClick={episode.recordClick} onAuxClick={event => { if (event.button === 1) episode.recordClick(); }}
                className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-clay-ink ${textLink}`}>
                See the three jackets from {blackJacketEdit.episode.issue} <span aria-hidden>→</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {current && (
        <section id="shop" aria-labelledby="shop-heading" className="scroll-mt-20 border-t border-ink pt-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 id="shop-heading" className="break-words font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-[1] tracking-[-0.035em]">
              {lane ? `${laneLabel(lane.name)} from ${data.brand}` : shelves.length > 1 ? `${current.label} from ${data.brand}` : `All of ${data.brand}`}
            </h2>
            <span className="text-[14px] text-ink/65">
              {current.items.length} {current.items.length === 1 ? "piece" : "pieces"}{lane ? ` in ${current.label}` : ""}
            </span>
          </div>
          {splits && <AudienceSwitch value={shopFor} counts={counts} onChange={chooseAudience} className="mb-4" />}
          {shopFor !== audience && (
            <p className="mb-4 text-[14px] text-ink/65">{data.brand} has no {audiencePossessive(audience)} pieces{lane ? ` in ${laneLabel(lane.name).toLowerCase()}` : ""} on TrendXee, so here is everything.</p>
          )}
          {(shelves.length > 1 || beyondLane) && (
            <div ref={tabRow} className="-mx-5 mb-10 flex gap-2.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
              {shelves.length > 1 && <div role="tablist" aria-label={`${data.brand} styles`} className="flex shrink-0 gap-2.5 sm:shrink sm:flex-wrap">
                {shelves.map((shelf, i) => (allTabs || i < TAB_LIMIT || shelf === current) && (
                  <button
                    key={shelf.label}
                    type="button"
                    role="tab"
                    aria-selected={shelf === current}
                    onClick={() => { setTab(i); setShown(24); }}
                    className={`min-h-11 shrink-0 whitespace-nowrap border border-ink px-4 text-[14px] font-semibold sm:px-5 ${shelf === current ? "bg-ink text-paper" : "hover:bg-cream"}`}
                  >
                    {shelf.label} <span className="opacity-60">{shelf.items.length}</span>
                  </button>
                ))}
              </div>}
              {shelves.length > TAB_LIMIT && (
                <button
                  type="button"
                  aria-expanded={allTabs}
                  onClick={() => setAllTabs((open) => !open)}
                  className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-[14px] font-semibold ${textLink}`}
                >
                  {allTabs ? "Fewer styles" : `${shelves.length - TAB_LIMIT} more ${shelves.length - TAB_LIMIT === 1 ? "style" : "styles"}`}
                </button>
              )}
              {beyondLane && (
                <Link to="/brand/$name" params={{ name }} search={{}} className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-[14px] font-semibold ${textLink}`}>
                  Everything from {data.brand}
                </Link>
              )}
            </div>
          )}
          <div role={shelves.length > 1 ? "tabpanel" : undefined} className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {current.items.slice(0, shown).map(({ product: p, category, subcategory, isPick }, i) => (
              <StoreTile
                key={p.shopUrl ?? i}
                product={p}
                brand={data.brand}
                category={category}
                subcategory={subcategory}
                trendId={pickTrendId(data, p)}
                from={editorialSource ?? (lane ? "brand_page_lane" : "brand_page")}
                badge={seasonPick && seasonPick.shopUrl === p.shopUrl ? "Season pick" : isPick ? "Top pick" : undefined}
              />
            ))}
          </div>
          {current.items.length > shown && (
            <div className="mt-12 flex flex-col items-center gap-3">
              <p className="text-[13px] text-ink/60">Showing {shown} of {current.items.length}</p>
              <button type="button" onClick={() => setShown((n) => n + 24)} className="inline-flex min-h-[52px] items-center border border-ink px-8 text-[15px] font-semibold hover:bg-ink hover:text-paper">
                Show more {current.label}
              </button>
            </div>
          )}
          <p className="mt-10 text-[13px] text-ink/60">
            Every in-stock piece from {data.brand}'s own store, sorted into TrendXee's styles, read at our last weekly refresh. Prices and stock can change; Buy takes you to the brand's own site.
          </p>
        </section>
      )}

      <BrandReviews brand={data.brand} />
    </div>
  );
}
