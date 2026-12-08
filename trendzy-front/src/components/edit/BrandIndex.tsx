import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { useFollowPreview } from "@/components/edit/FollowPreview";
import type { DirectoryBrand } from "@/lib/edit";

/** The first labels get a full line of type each; the rest follow in a compact list. */
const HEADLINERS = 10;
const FIRST_LIST = 24;

const pieces = (n?: number) => `${(n ?? 0).toLocaleString("en-IN")} ${n === 1 ? "piece" : "pieces"}`;

/** Every label on TrendXee, highest hype first: brands are the way in. */
export function BrandIndex({ brands, total }: { brands: DirectoryBrand[]; total: number }) {
  const { bind, layer } = useFollowPreview();
  const [open, setOpen] = useState(false);
  if (!brands.length) return null;
  const headliners = brands.slice(0, HEADLINERS);
  const rest = brands.slice(HEADLINERS);
  const listed = open ? rest : rest.slice(0, FIRST_LIST);

  return (
    <section id="brands" aria-labelledby="brands-heading" className="scroll-mt-20 px-5 py-[clamp(4.5rem,9vw,7.5rem)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <SectionTitle id="brands-heading" title="Every label, by hype" hindi="हर लेबल, हाइप के हिसाब से">
          {total} independent Indian labels, highest hype first. Open one to shop every piece from its own store, sorted by style.
        </SectionTitle>

        <ol className="mt-10 border-t border-ink">
          {headliners.map((b, i) => (
            <li key={b.brand}>
              <Link
                to="/brand/$name"
                params={{ name: b.brand }}
                {...bind(b.imageUrl, b.brand)}
                className="group/brand grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-x-3 border-b border-ink/15 py-3 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:gap-x-6 sm:py-4"
              >
                <span className="text-[15px] font-semibold tabular-nums text-ink/50">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block font-display text-[clamp(2.2rem,6.4vw,5.6rem)] font-bold leading-[1] tracking-[-0.04em] [overflow-wrap:anywhere] transition-[color,transform] duration-300 group-hover/brand:translate-x-3 group-hover/brand:text-[var(--signal)]">
                    {b.brand}
                  </span>
                  <WeeklyPickLabel brand={b.brand} />
                  <span className="mt-1 block text-[14px] text-ink/65 tabular-nums sm:hidden">{pieces(b.pieces)}</span>
                </span>
                <span className="shrink-0 text-[15px] text-ink/70 tabular-nums max-sm:hidden">{pieces(b.pieces)}</span>
              </Link>
            </li>
          ))}
        </ol>

        {rest.length > 0 && (
          <ol start={HEADLINERS + 1} className="mt-8 grid grid-cols-1 gap-x-8 min-[440px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {listed.map((b, i) => (
              <li key={b.brand}>
                <Link
                  to="/brand/$name"
                  params={{ name: b.brand }}
                  {...bind(b.imageUrl, b.brand)}
                  className="group/row flex min-h-12 items-baseline gap-3 border-b border-ink/15 py-2.5"
                >
                  <span className="w-7 shrink-0 text-[13px] font-semibold tabular-nums text-ink/45">{HEADLINERS + i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-display text-[1.35rem] font-bold leading-tight tracking-[-0.02em] group-hover/row:text-[var(--signal)]">{b.brand}<WeeklyPickLabel brand={b.brand} /></span>
                  <span className="shrink-0 text-[13px] text-ink/55 tabular-nums">{(b.pieces ?? 0).toLocaleString("en-IN")}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
          {rest.length > FIRST_LIST && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="inline-flex min-h-[52px] items-center bg-ink px-7 text-[15px] font-semibold text-paper hover:opacity-85"
            >
              {open ? "Show fewer labels" : `Show all ${brands.length} labels`}
            </button>
          )}
          <Link to="/brands" className="text-[16px] font-semibold underline decoration-[var(--signal)] decoration-2 underline-offset-[6px] hover:text-[var(--signal)]">
            Find a label, A to Z
          </Link>
        </div>
      </div>
      {layer}
    </section>
  );
}
