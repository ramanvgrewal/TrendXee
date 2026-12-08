import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { blackJacketEdit, showBlackJacketTeaser } from "@/content/journal";
import { indiaDateKey, untilNextIndiaDay } from "@/lib/daily-board";

const pick = {
  brand: blackJacketEdit.episode.brand,
  slug: blackJacketEdit.slug,
  story: blackJacketEdit.title,
  image: blackJacketEdit.episode.products.find(product => product.editorsPick)?.image,
  note: "Behind the metal-clasp jacket in Find the Fit EP04.",
};
const WeeklyPick = createContext<typeof pick | null>(null);

export function WeeklyPickProvider({ initialDay, children }: { initialDay: string; children: ReactNode }) {
  const [day, setDay] = useState(initialDay);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setDay(indiaDateKey());
      timer = window.setTimeout(refresh, untilNextIndiaDay() + 100);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return <WeeklyPick.Provider value={showBlackJacketTeaser(day) ? pick : null}>{children}</WeeklyPick.Provider>;
}

export const useWeeklyBrandPick = () => useContext(WeeklyPick);

export function useWeeklyPickForBrand(brand?: string) {
  const active = useWeeklyBrandPick();
  return active && brand?.trim().toLowerCase() === active.brand.toLowerCase() ? active : null;
}

/** Inline text belongs inside the existing brand link and inherits its light or dark surface. */
export function WeeklyPickLabel({ brand }: { brand?: string }) {
  const active = useWeeklyPickForBrand(brand);
  return active ? <span className="block whitespace-normal font-sans text-[11px] font-medium normal-case leading-tight tracking-normal opacity-80">TrendXee pick<span className="sr-only"> of the week</span></span> : null;
}

export function WeeklyPickLink({ onNavigate, home = false }: { onNavigate?: () => void; home?: boolean }) {
  const active = useWeeklyBrandPick();
  if (!active) return null;
  return (
    <Link to="/brand/$name" params={{ name: active.brand }} onClick={onNavigate}
      className={`group flex min-h-14 items-center gap-3 border-b border-border hover:bg-ink/[0.03] ${home ? "mx-auto max-w-[1360px] px-5 py-4 sm:px-8" : "mx-3 py-2.5"}`}>
      {active.image && <span className={`shrink-0 overflow-hidden bg-cream ${home ? "size-16" : "size-11"}`}>
        <Img src={active.image} alt="" width={160} className="h-full w-full object-cover" />
      </span>}
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-clay-ink">TrendXee pick of the week</span>
        <span className={`block font-display font-semibold leading-tight group-hover:underline ${home ? "text-3xl" : "text-xl"}`}>{active.brand}</span>
        {home && <span className="block text-sm text-ink/65">{active.note}</span>}
      </span>
      <span aria-hidden className="ml-auto px-2 text-ink/65">→</span>
    </Link>
  );
}
