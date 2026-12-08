import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { useFollowPreview } from "@/components/edit/FollowPreview";
import { compactCount, type HeatBrand } from "@/lib/edit";

/** Labels this size or smaller are the ones still rising; the big names already lead the lineup. */
export const RISING_MAX_FOLLOWERS = 50_000;

/**
 * The hype leaderboard: smaller independent labels ranked by hype score (a real
 * ranking, so it is numbered). Hovering a row shows the label's top piece.
 */
export function HeatBoard({ brands }: { brands: HeatBrand[] }) {
  const { bind, layer } = useFollowPreview();
  const rows = brands.filter((b) => b.followers != null && b.followers <= RISING_MAX_FOLLOWERS).slice(0, 12);
  if (rows.length < 5) return null;
  const top = rows[0]?.score ?? 100;
  return (
    <section id="heat" aria-labelledby="heat-heading" className="scroll-mt-20 px-5 py-[clamp(4.5rem,9vw,7.5rem)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <SectionTitle id="heat-heading" title="Whose hype is rising" hindi="किसका क्रेज़ बढ़ रहा है">
          Smaller independent Indian labels, under 50K followers, ranked by how many creators posted about them on Instagram this week, the likes and comments those posts got, and whether that is rising.
        </SectionTitle>

        <ol className="mt-12 border-t border-ink">
          {rows.map((b, i) => (
            <li key={b.brand}>
              <Link
                to="/brand/$name"
                params={{ name: b.brand }}
                {...bind(b.imageUrl, b.brand)}
                className="group/row grid grid-cols-[3rem_4rem_minmax(0,1fr)_auto] items-center gap-x-4 border-b border-ink/15 py-4 transition-colors hover:bg-ink/[0.03] sm:grid-cols-[5rem_minmax(0,1fr)_8rem_8rem_minmax(8rem,14rem)] sm:gap-x-6 md:py-5"
              >
                <span className="font-display text-[clamp(1.8rem,3.4vw,3rem)] font-extrabold leading-none tracking-[-0.05em] text-ink/25 group-hover/row:text-[var(--signal)]">
                  {i + 1}
                </span>
                <span className="aspect-[3/4] overflow-hidden bg-cream sm:hidden">
                  <Img src={b.imageUrl} alt="" className="h-full w-full object-cover" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 font-display text-[clamp(1.35rem,2.6vw,2.2rem)] font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] sm:line-clamp-1">{b.brand}</span>
                  <WeeklyPickLabel brand={b.brand} />
                  {b.handle && <span className="block truncate text-[14px] text-ink/60">@{b.handle}</span>}
                </span>
                <span className="text-[15px] max-sm:hidden"><b className="font-semibold">{compactCount(b.followers) ?? "—"}</b> <span className="text-ink/60">followers</span></span>
                <span className="text-[15px] max-sm:hidden">
                  {b.creators7 != null ? (
                    <><b className="font-semibold">{b.creators7}</b> <span className="text-ink/60">{b.creators7 === 1 ? "creator" : "creators"} this week</span></>
                  ) : (
                    <><b className="font-semibold">{b.postsPerWeek != null ? Math.round(b.postsPerWeek) : "—"}</b> <span className="text-ink/60">{b.postsPerWeek != null && Math.round(b.postsPerWeek) === 1 ? "post" : "posts"} a week</span></>
                  )}
                </span>
                <span className="flex items-center justify-end gap-3">
                  <span aria-hidden className="relative h-1.5 w-full max-w-[9rem] bg-ink/10 max-sm:hidden">
                    <span className="absolute inset-y-0 left-0 bg-ink group-hover/row:bg-[var(--signal)]" style={{ width: `${Math.max(6, Math.min(100, ((b.score ?? 0) / top) * 100))}%` }} />
                  </span>
                  <span className="w-12 text-right text-[16px] font-semibold tabular-nums">{b.score?.toFixed(1)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      {layer}
    </section>
  );
}
