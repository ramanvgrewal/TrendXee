import { laneSeo, notFoundSeo } from "@/lib/seo";
import { useEffect, useRef } from "react";
import { createFileRoute, Link, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { useAudience } from "@/components/AudienceFilter";
import { normalizeAudienceFilter, type AudienceFilter } from "@/lib/audience";
import { m } from "framer-motion";
import { LaneBrands } from "@/components/edit/LaneBrands";
import { ctaClass } from "@/components/Cta";
import { spring } from "@/motion/tokens";
import type { Aesthetic } from "@/lib/mock-data";
import { aesthetics } from "@/lib/mock-data";
import { getLaneBrands, laneCount, laneNoun, namesTheLane, type LaneLabels } from "@/lib/edit";
import { laneLabel } from "@/lib/format";
import { LaneReading } from "@/components/LaneReading";

type LaneData = { aesthetic: Aesthetic; failed: boolean; labels?: LaneLabels };

/** Old lane links carried product filters (style, collection, page); a lane now lists its labels. Men / Women (?audience=) still applies. */
const OLD_FILTERS = ["style", "collection", "page", "sort", "minPrice", "maxPrice"];

export const Route = createFileRoute("/aesthetic/$id")({
  validateSearch: (search: Record<string, unknown>): { trend?: string } =>
    typeof search.trend === "string" && search.trend ? { trend: search.trend } : {},
  loader: async ({ params, location }): Promise<LaneData> => {
    const aesthetic = aesthetics.find((a) => a.id === params.id);
    if (!aesthetic) throw notFound();
    const raw = location.search as Record<string, unknown>;
    if (OLD_FILTERS.some((key) => raw[key] !== undefined)) {
      const fit = normalizeAudienceFilter(raw.audience);
      const keep = { ...(typeof raw.trend === "string" ? { trend: raw.trend } : {}), ...(fit !== "ALL" ? { audience: fit } : {}) };
      throw redirect({ to: "/aesthetic/$id", params, search: keep, replace: true });
    }
    try {
      return { aesthetic, labels: await getLaneBrands(params.id), failed: false };
    } catch (error) {
      console.error(error);
      return { aesthetic, failed: true };
    }
  },
  head: ({ loaderData, match }) => loaderData?.aesthetic
    ? laneSeo(match.params.id, laneLabel(loaderData.aesthetic.name), loaderData.aesthetic.description, match.search)
    : notFoundSeo(),
  component: LanePage,
  errorComponent: () => (
    <StateShell title="We couldn't open this lane." body="It's on our side, not yours. Give it another try in a moment." />
  ),
  notFoundComponent: () => <StateShell title="That lane doesn't exist." body="Pick one of the lanes below." />,
});

function LanePage() {
  const { aesthetic, failed, labels } = Route.useLoaderData();
  const categoryName = laneLabel(aesthetic.name);
  const audience = useAudience();
  const navigate = useNavigate({ from: Route.fullPath });
  const chooseAudience = (next: AudienceFilter) =>
    void navigate({ search: (previous) => ({ ...previous, audience: next === "ALL" ? undefined : next }), replace: true, resetScroll: false });
  return (
    <div className="pb-24">
      <header className="mx-auto w-full max-w-[1440px] px-5 pt-10 sm:px-8 lg:pt-14">
        <h1 className="h-page">{categoryName}</h1>
        <p className="lede mt-4 max-w-xl">{aesthetic.description}</p>
        {labels && labels.totalBrands > 0 && (
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink/65">
            {laneCount(aesthetic.id, labels.totalProducts)} from {labels.totalBrands} independent Indian {labels.totalBrands === 1 ? "label" : "labels"}.
            Open one to see its {laneNoun(aesthetic.id)}
            {labels.brands.some((b) => b.subcategories.some((s) => !namesTheLane(aesthetic.id, s.name))) ? " by style" : ""};
            every piece links to the label's own store.
          </p>
        )}
      </header>
      <LaneSwitcher activeId={aesthetic.id} />
      <LaneBrands key={aesthetic.id} laneId={aesthetic.id} labels={labels} failed={failed} audience={audience} onAudience={chooseAudience} />
      <LaneReading laneId={aesthetic.id} />
    </div>
  );
}

/** Sticky, horizontally scrolling lane chips. The active pill slides between lanes. */
function LaneSwitcher({ activeId }: { activeId: string }) {
  const railRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>('[aria-current="page"]');
    if (rail && active) rail.scrollTo({ left: active.offsetLeft - rail.clientWidth / 2 + active.clientWidth / 2 });
  }, [activeId]);

  return (
    <nav aria-label="Lanes" className="sticky top-16 z-30 mt-6 border-y border-border bg-paper/95 backdrop-blur-md">
      <div ref={railRef} className="no-scrollbar mx-auto flex w-full max-w-[1440px] gap-1 overflow-x-auto px-5 py-2.5 sm:px-8">
        {aesthetics.map((a) => {
          const active = a.id === activeId;
          return (
            <Link
              key={a.id}
              to="/aesthetic/$id"
              params={{ id: a.id }}
              search={{}}
              resetScroll={false}
              aria-current={active ? "page" : undefined}
              className={`relative inline-flex h-11 shrink-0 items-center gap-2 rounded-none px-4 text-[13px] font-semibold transition-colors ${
                active ? "text-paper" : "text-ink/70 hover:text-ink"
              }`}
            >
              {active && <m.span layoutId="lane-pill" className="absolute inset-0 rounded-none bg-ink" transition={spring.layout} />}
              <span className="relative">{laneLabel(a.name)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function StateShell({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 py-24 sm:px-8">
      <h1 className="max-w-2xl font-display text-5xl leading-tight tracking-tight">{title}</h1>
      <p className="mt-4 max-w-lg text-[16px] text-ink/70">{body}</p>
      <div className="mt-8 flex flex-wrap gap-2">
        {aesthetics.map((a) => (
          <Link key={a.id} to="/aesthetic/$id" params={{ id: a.id }} className={ctaClass("outline", "sm")}>
            {laneLabel(a.name)}
          </Link>
        ))}
      </div>
    </div>
  );
}
