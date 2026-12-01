import { pageSeo } from "@/lib/seo";
import { useEffect } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { TodaysFit } from "@/components/home/TodaysFit";
import { EngineSection } from "@/components/home/EngineSection";
import { HeroRail } from "@/components/edit/HeroRail";
import { Lineup } from "@/components/edit/Lineup";
import { EditGallery } from "@/components/edit/EditGallery";
import { JustDropped } from "@/components/edit/JustDropped";
import { HeatBoard } from "@/components/edit/HeatBoard";
import { BrandIndex } from "@/components/edit/BrandIndex";
import { ScrollProgress } from "@/motion/ScrollProgress";
import { fetchLaneRotations, LANE_COVER_STALE_TIME, type RotationMap } from "@/lib/lanes";
import { buildDailyBoard, indiaDateKey, untilNextIndiaDay } from "@/lib/daily-board";
import { normalizeAudienceFilter } from "@/lib/audience";
import { getFeaturedToday } from "@/lib/featured";
import { byHype, getBrandDirectory, getDrops, getHeatIndex, getLaneSummary, getSeasonEdit, type DirectoryBrand } from "@/lib/edit";
import { LaneIndex } from "@/components/edit/LaneIndex";
import { aesthetics } from "@/lib/mock-data";
import { laneLabel } from "@/lib/format";

function settled<T>(result: PromiseSettledResult<T>, fallback: T): T {
  if (result.status === "fulfilled") return result.value;
  console.error("Home feed failed", result.reason);
  return fallback;
}

export const Route = createFileRoute("/")({
  loaderDeps: ({ search }) => ({ audience: normalizeAudienceFilter(search.audience) }),
  loader: async ({ deps }) => {
    const [rotations, featured, season, heat, drops, directory, laneSummary] = await Promise.allSettled([
      fetchLaneRotations(deps.audience),
      getFeaturedToday(deps.audience),
      getSeasonEdit(18),
      getHeatIndex(80),
      getDrops(14),
      getBrandDirectory(),
      getLaneSummary(),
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
    const rotationMap = settled(rotations, {} as RotationMap);
    const dateKey = indiaDateKey();
    const labels = settled(directory, { total: 0, brands: [] as DirectoryBrand[] });
    // Only what the brand index shows, so the page carries no more than it needs.
    const brands = byHype(labels.brands).map(({ brand, score, pieces, imageUrl }) => ({ brand, score, pieces, imageUrl }));
    return {
      rotationMap,
      dateKey,
      loadedAt: Date.now(),
      ...buildDailyBoard(rotationMap, dateKey, settled(featured, null)),
      season: settled(season, { season: "WINTER" as const, items: [] }),
      heat: settled(heat, { brands: [], hasHistory: false }),
      drops: settled(drops, { items: [], days: 21 }),
      brands,
      lanes,
      labels: labels.total,
      totalPieces: brands.reduce((sum, b) => sum + (b.pieces ?? 0), 0),
    };
  },
  staleTime: 0,
  head: () => pageSeo({ title: "TrendXee — Indian labels, before they go viral", description: "Independent Indian fashion labels, found on Instagram and ranked every week: this winter's lineup, the season's edit and fresh drops from the labels' own stores.", path: "/" }),
  component: Home,
});

function Home() {
  const { audience = "ALL" } = Route.useSearch();
  const { dateKey, dailyFive, lead, leadIsFeatured, loadedAt, season, heat, drops, brands, lanes, labels, totalPieces } = Route.useLoaderData();
  const router = useRouter();
  useEffect(() => {
    let refreshing = false;
    const refresh = () => {
      const stale = Date.now() - loadedAt >= LANE_COVER_STALE_TIME || indiaDateKey() !== dateKey;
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
    <div key={audience} className="relative">
      <ScrollProgress />
      <HeroRail backdrop={season.items} season={season.season} pieces={totalPieces} labels={labels} />
      <Lineup brands={heat.brands} total={labels} />
      <EditGallery items={season.items.slice(0, 12)} season={season.season} />
      <JustDropped items={drops.items} days={drops.days} readAt={drops.readAt} now={loadedAt} />
      <HeatBoard brands={heat.brands} hasHistory={heat.hasHistory} />
      <TodaysFit key={`${dateKey}-${lead?.id ?? ""}`} candidates={lead ? [lead, ...dailyFive] : dailyFive} featured={leadIsFeatured} />
      <EngineSection />
      <LaneIndex lanes={lanes} />
      <BrandIndex brands={brands} total={labels} />
    </div>
  );
}
