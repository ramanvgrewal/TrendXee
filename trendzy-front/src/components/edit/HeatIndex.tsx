import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { compactCount, type HeatBrand } from "@/lib/edit";

/**
 * Indie labels ranked by their best trend score (built from Instagram reach,
 * engagement and posting rhythm). Always an ink section, in both themes.
 */
export function HeatIndex({ brands, hasHistory }: { brands: HeatBrand[]; hasHistory: boolean }) {
  if (brands.length < 4) return null;
  const top = brands.slice(0, 4);
  const rest = brands.slice(4, 12);
  return (
    <section id="heat" aria-labelledby="heat-heading" className="scroll-mt-20 bg-[var(--night)] py-[clamp(4rem,8vw,6.5rem)] text-[var(--night-ink)]">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-[var(--signal-soft)]">The Heat Index</p>
            <h2 id="heat-heading" className="mt-4 font-display text-[clamp(2.75rem,6vw,4.75rem)] font-medium leading-[0.95] tracking-[-0.02em]">
              Labels <em className="italic">heating up</em>
              <br />on Instagram
            </h2>
          </div>
          <p className="max-w-sm text-[15px] leading-relaxed text-[var(--night-muted)]">
            Independent Indian labels under 150K followers, scored on reach, engagement and how often they post. Tap one to see everything it makes.
          </p>
        </div>

        <ul className="mt-11 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 lg:grid-cols-4">
          {top.map((b, i) => (
            <li key={b.brand} className="min-w-0">
              <Link to="/brand/$name" params={{ name: b.brand }} className="group/heat flex flex-col gap-3.5">
                <div className="relative aspect-[4/5] overflow-hidden bg-[var(--night-line)]">
                  <Img src={b.imageUrl} alt={b.pickTitle ? `${b.pickTitle} by ${b.brand}` : b.brand} fallbackLabel={b.brand} className="h-full w-full object-cover group-hover/heat:scale-[1.04]" />
                  <span className="absolute left-3 top-3 bg-[var(--signal)] px-2.5 py-1.5 text-[11px] font-bold tracking-[0.06em] text-[var(--on-signal)] sm:text-[12px]">
                    #{i + 1}{b.score ? ` · SCORE ${b.score.toFixed(1)}` : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-display text-[clamp(1.4rem,2.2vw,1.9rem)] leading-tight">{b.brand}</span>
                  {b.handle && <span className="text-[13px] text-[var(--night-muted)]">@{b.handle}</span>}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[var(--night-line)] pt-3 text-[13px] text-[var(--night-muted)]">
                  {compactCount(b.followers) && <span><b className="text-[var(--night-ink)]">{compactCount(b.followers)}</b> followers</span>}
                  {b.postsPerWeek != null && <span><b className="text-[var(--night-ink)]">{Math.round(b.postsPerWeek)}</b> posts / week</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>

        {rest.length > 0 && (
          <ol className="mt-12">
            {rest.map((b, i) => (
              <li key={b.brand}>
                <Link to="/brand/$name" params={{ name: b.brand }} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--night-line)] py-4 hover:bg-white/[0.03]">
                  <span className="w-10 font-display text-[20px] text-[var(--night-faint)]">{String(i + 5).padStart(2, "0")}</span>
                  <span className="min-w-[10rem] flex-1 font-display text-[clamp(1.3rem,2vw,1.65rem)]">{b.brand}</span>
                  <span className="w-36 text-[14px] text-[var(--night-muted)] max-sm:hidden">{compactCount(b.followers) ?? "—"} followers</span>
                  <span className="w-28 text-[14px] text-[var(--night-muted)] max-sm:hidden">{b.postsPerWeek != null ? Math.round(b.postsPerWeek) : "—"} posts / wk</span>
                  <span aria-hidden className="relative h-1.5 w-[clamp(4rem,14vw,13rem)] bg-[var(--night-line)]">
                    <span className="absolute inset-y-0 left-0 bg-[var(--signal)]" style={{ width: `${Math.max(4, Math.min(100, ((b.score ?? 0) - 60) / 40 * 100))}%` }} />
                  </span>
                  <span className="w-11 text-right text-[14px] font-bold tabular-nums">{b.score?.toFixed(1)}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
        {!hasHistory && (
          <p className="mt-7 text-[13px] text-[var(--night-faint)]">Week-on-week movement (▲ rising / ▼ cooling) appears once two weekly snapshots exist.</p>
        )}
      </div>
    </section>
  );
}
