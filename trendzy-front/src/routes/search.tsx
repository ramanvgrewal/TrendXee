import { WeeklyPickLabel, WeeklyPickLink } from "@/components/WeeklyBrandPick";
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAudience } from "@/components/AudienceFilter";
import { ctaClass } from "@/components/Cta";
import { AudienceSwitch } from "@/components/AudienceSwitch";
import { BrandRow } from "@/components/search/BrandResults";
import { aesthetics } from "@/lib/mock-data";
import { audienceLabel } from "@/lib/audience";
import { laneLabel } from "@/lib/format";
import { brandDirectoryQuery, byHype } from "@/lib/edit";
import { brandSearchQuery, isSearchable, MAX_QUERY_LENGTH, normalizeSearchQuery, SearchWarmingUp } from "@/lib/search";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = normalizeSearchQuery(search.q);
    return q ? { q } : {};
  },
  head: ({ match }) => pageSeo({
    title: match.search.q ? `“${match.search.q}” — Search TrendXee` : "Search — TrendXee",
    description: "Search Indian indie fashion brands, styles and products on TrendXee.",
    path: "/search",
    noindex: true,
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "" } = Route.useSearch();
  const audience = useAudience();
  const navigate = useNavigate({ from: Route.fullPath });
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  const searchable = isSearchable(q);
  const { data, isError, isFetching, isPlaceholderData, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, failureReason } = useInfiniteQuery({
    ...brandSearchQuery(q, audience),
    placeholderData: keepPreviousData,
  });
  const results = searchable ? data : undefined;
  const first = results?.pages[0];
  const brands = results?.pages.flatMap((page) => page.brands) ?? [];
  const loading = searchable && (!results || isPlaceholderData) && !isError;
  // "cargo pants for men" picks Men even when the switch says All.
  const fit = first?.audience && first.audience !== "ALL" ? first.audience : audience;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = normalizeSearchQuery(text);
    if (isSearchable(next)) void navigate({ search: (previous) => ({ audience: previous.audience, q: next }) });
  };

  const showAll = () => void navigate({ search: (previous) => ({ ...previous, audience: undefined }), resetScroll: false });

  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 pb-28 pt-10 sm:px-8 lg:pt-14">
      <h1 className="font-display text-4xl tracking-tight [overflow-wrap:anywhere] sm:text-5xl">
        {searchable ? <>Results for <em className="italic text-clay">{q}</em></> : "Search"}
      </h1>
      <form role="search" onSubmit={submit} className="mt-6 flex max-w-xl gap-2">
        <input type="search" enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={MAX_QUERY_LENGTH}
          value={text} onChange={(event) => setText(event.target.value)} aria-label="Search brands, styles and products" placeholder="Brand, style or product"
          className="h-11 min-w-0 flex-1 rounded-none border border-ink/20 bg-raised/60 px-5 text-base placeholder:text-ink/50" />
        <button type="submit" className={ctaClass("primary")}>Search</button>
      </form>

      {searchable && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-ink pb-4">
          <p className="meta" role="status" aria-live="polite">
            {loading
              ? failureReason instanceof SearchWarmingUp ? "Search is starting up after an update, results in a moment…" : "Searching…"
              : isError && !first
                ? "Search is temporarily unavailable"
                : `${(first?.totalBrands ?? 0).toLocaleString("en-IN")} ${first?.totalBrands === 1 ? "brand" : "brands"} · ${(first?.totalPieces ?? 0).toLocaleString("en-IN")} ${first?.totalPieces === 1 ? "piece" : "pieces"}, best matches first${fit !== "ALL" ? ` · ${audienceLabel(fit)} + unisex` : ""}`}
          </p>
          <AudienceSwitch value={audience}
            onChange={(next) => void navigate({
              search: (previous) => ({ ...previous, audience: next === "ALL" ? undefined : next }),
              resetScroll: false, viewTransition: false,
            })} />
        </div>
      )}

      <div className={`transition-opacity ${isFetching && isPlaceholderData ? "opacity-50" : ""}`} aria-busy={loading}>
        {!searchable ? (
          <>
            <Message title="Type at least two letters." body="Try a brand, a style like baggy jeans, or a colour." />
            {!q && <WeeklyPickLink />}
            <TopBrands />
          </>
        ) : isError && !first ? (
          <Message title="Search didn't load." body="Check your connection and try again.">
            <button type="button" onClick={() => void refetch()} className={ctaClass("primary")}>Try again</button>
          </Message>
        ) : !first ? (
          <ul aria-hidden className="mt-2">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="border-b border-ink/15 py-7">
                <div className="skeleton mb-4 h-8 w-48" />
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-6">
                  {Array.from({ length: 6 }, (_, j) => <div key={j} className={`skeleton aspect-[3/4] ${j >= 2 ? "hidden sm:block" : ""} ${j >= 4 ? "sm:hidden lg:block" : ""}`} />)}
                </div>
              </li>
            ))}
          </ul>
        ) : brands.length === 0 && !loading ? (
          <>
            <Message title={`Nothing found for “${q}”.`} body={audience === "ALL" ? "Check the spelling, use fewer words, or browse a lane." : "Try all fits, check the spelling, or browse a lane."}>
              {audience !== "ALL" && <button type="button" onClick={showAll} className={ctaClass("primary", "sm")}>Show all fits</button>}
              {aesthetics.map((lane) => <Link key={lane.id} to="/aesthetic/$id" params={{ id: lane.id }} className={ctaClass("outline", "sm")}>{laneLabel(lane.name)}</Link>)}
            </Message>
            <TopBrands />
          </>
        ) : (
          <>
            {first?.relaxed && (
              <p className="mt-6 max-w-2xl text-[15px] text-ink/75">No piece has every word of “{q}”, so these are the closest: each matches all but one word.</p>
            )}
            <ul aria-label={`Brands with ${q}`}>
              {brands.map((maker) => <BrandRow key={maker.brand} maker={maker} query={isPlaceholderData ? undefined : q} audience={fit} />)}
            </ul>
          </>
        )}
      </div>

      {searchable && hasNextPage && !isPlaceholderData && (
        <div className="mt-12 flex flex-col items-center gap-3">
          <p className="text-[13px] text-ink/60">Showing {brands.length} of {first?.totalBrands} brands</p>
          <button type="button" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}
            className="inline-flex min-h-[52px] items-center border border-ink px-8 text-[15px] font-semibold hover:bg-ink hover:text-paper disabled:cursor-wait disabled:opacity-60">
            {isFetchingNextPage ? "Loading…" : "Show more brands"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Ways in when there is nothing to show yet: the highest-hype labels. */
function TopBrands() {
  const { data } = useQuery(brandDirectoryQuery);
  const top = data ? byHype(data.brands).slice(0, 12) : [];
  if (!top.length) return null;
  return (
    <section className="mt-4 max-w-3xl">
      <h2 className="text-[13px] font-semibold text-ink/60">Brands with the highest hype</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {top.map((b) => <Link key={b.brand} to="/brand/$name" params={{ name: b.brand }} className={ctaClass("outline", "sm")}>{b.brand}<WeeklyPickLabel brand={b.brand} /></Link>)}
      </div>
    </section>
  );
}

function Message({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <section className="max-w-xl py-8">
      <h2 className="font-display text-3xl tracking-tight [overflow-wrap:anywhere]">{title}</h2>
      <p className="mt-3 text-ink/70">{body}</p>
      {children && <div className="mt-6 flex flex-wrap gap-2">{children}</div>}
    </section>
  );
}
