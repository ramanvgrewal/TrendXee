import { pageSeo } from "@/lib/seo";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { TodaysFit } from "@/components/home/TodaysFit";
import { BeforeTrendingTeaser, showBeforeTrendingTeaser } from "@/components/home/BeforeTrendingTeaser";
import { AsSeenOnInstagram } from "@/components/home/AsSeenOnInstagram";
import { OUTFITS_ENABLED } from "@/lib/features";
import { EngineSection } from "@/components/home/EngineSection";
import { HeroRail } from "@/components/edit/HeroRail";
import { Lineup } from "@/components/edit/Lineup";
import { EditGallery } from "@/components/edit/EditGallery";
import { getBestOfSeason } from "@/lib/best";
import { JustDropped } from "@/components/edit/JustDropped";
import { HeatBoard } from "@/components/edit/HeatBoard";
import { BrandIndex } from "@/components/edit/BrandIndex";
import { ScrollProgress } from "@/motion/ScrollProgress";
import { indiaDateKey, untilNextIndiaDay } from "@/lib/daily-board";
import { byHype, getBrandDirectory, getDrops, getHeatIndex, getLaneSummary, getSeasonEdit, type DirectoryBrand } from "@/lib/edit";
import { LaneIndex } from "@/components/edit/LaneIndex";
import { aesthetics } from "@/lib/mock-data";
import { laneLabel } from "@/lib/format";

function settled<T>(result: PromiseSettledResult<T>, fallback: T): T {
  if (result.status === "fulfilled") return result.value;
  console.error("Home feed failed", result.reason);
  return fallback;
}

/** How long the board stays fresh in an open tab: after this it reloads when the tab is back in view. */
const HOME_STALE_TIME = 60_000;

export const Route = createFileRoute("/")({
  // Only the edit feeds, which the API keeps ready: today's fit finds its outfit later, in the browser.
  loader: async () => {
    const [season, heat, drops, directory, laneSummary, best] = await Promise.allSettled([
      getSeasonEdit(18),
      getHeatIndex(80),
      getDrops(14),
      getBrandDirectory(),
      getLaneSummary(),
      getBestOfSeason(18),
    ]);
    // Each lane with its labels and pieces, biggest first, as one line of type.
    const summary = settled(laneSummary, []);
    // Until the lane counts are ready (just after an API deploy), the lanes still show, without numbers.
    const lanes = summary.length
      ? summary.flatMap((l) => {
          const lane = aesthetics.find((a) => a.id === l.id);
          return lane ? [{ id: l.id, name: laneLabel(lane.name), count: l.pieces, brands: l.brands, cover: l.imageUrl }] : [];
        })
      : aesthetics.filter((a) => a.id !== "anime").map((a) => ({ id: a.id, name: laneLabel(a.name), count: 0 }));
    const labels = settled(directory, { total: 0, brands: [] as DirectoryBrand[] });
    // Only what the brand index shows, so the page carries no more than it needs.
    const brands = byHype(labels.brands).map(({ brand, score, pieces, imageUrl }) => ({ brand, score, pieces, imageUrl }));
    return {
      dateKey: indiaDateKey(),
      loadedAt: Date.now(),
      season: settled(season, { season: "WINTER" as const, items: [] }),
      best: settled(best, { season: "WINTER" as const, items: [] }).items,
      heat: settled(heat, { brands: [], hasHistory: false }),
      drops: settled(drops, { items: [], days: 21 }),
      brands,
      lanes,
      labels: labels.total,
      totalPieces: brands.reduce((sum, b) => sum + (b.pieces ?? 0), 0),
    };
  },
  staleTime: 0,
  head: ({ loaderData }) => pageSeo({ title: "TrendXee — Indian labels, before they go viral", description: `Independent Indian fashion labels, ranked every week by how much creators post about them: this ${loaderData?.season.season === "SUMMER" ? "summer" : "winter"}'s lineup, the season's edit and new pieces from the labels' own stores.`, path: "/" }),
  component: Home,
});

function Home() {
  const { dateKey, loadedAt, season, best, heat, drops, brands, lanes, labels, totalPieces } = Route.useLoaderData();
  const router = useRouter();
  // Right after an API deploy the drops feed can miss the server's wait and the cached page comes without
  // it: fetch it again in the browser so "Just dropped" never disappears.
  const lateDrops = useQuery({
    queryKey: ["home-drops", dateKey],
    queryFn: () => getDrops(14),
    enabled: drops.items.length < 4,
    retry: 2,
    staleTime: 5 * 60_000,
  });
  const shownDrops = drops.items.length < 4 && lateDrops.data ? lateDrops.data : drops;
  useEffect(() => {
    let refreshing = false;
    const refresh = () => {
      const stale = Date.now() - loadedAt >= HOME_STALE_TIME || indiaDateKey() !== dateKey;
      if (document.visibilityState !== "visible" || !stale || refreshing) return;
      refreshing = true;
      void router.invalidate({ filter: (match) => match.routeId === Route.id })
        .finally(() => { refreshing = false; });
    };
    const timer = window.setTimeout(refresh, untilNextIndiaDay() + 100);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [dateKey, loadedAt, router]);

  return (
    <div className="relative">
      <ScrollProgress />
      <HeroRail backdrop={season.items} season={season.season} pieces={totalPieces} labels={labels} />
      {showBeforeTrendingTeaser(dateKey) && <BeforeTrendingTeaser />}
      <Lineup brands={heat.brands} total={labels} season={season.season} />
      <EditGallery items={season.items.slice(0, 12)} best={best.slice(0, 12)} season={season.season} />
      <JustDropped items={shownDrops.items} days={shownDrops.days} readAt={shownDrops.readAt} now={loadedAt} />
      <AsSeenOnInstagram />
      <HeatBoard brands={heat.brands} />
      {OUTFITS_ENABLED && <TodaysFit key={dateKey} season={season.items} dateKey={dateKey} />}
      <EngineSection />
      <LaneIndex lanes={lanes} />
      <BrandIndex brands={brands} total={labels} />
    </div>
  );
}
