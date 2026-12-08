import { WeeklyPickLabel } from "@/components/WeeklyBrandPick";
import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { useFollowPreview } from "@/components/edit/FollowPreview";
import type { HeatBrand, Season } from "@/lib/edit";

/** Poster sizes by hype rank: headliners, then the undercard. */
function tier(rank: number) {
  if (rank < 3) return "text-[clamp(2.6rem,7.2vw,6.6rem)] font-extrabold tracking-[-0.04em]";
  if (rank < 12) return "text-[clamp(1.9rem,4.3vw,3.9rem)] font-bold tracking-[-0.03em]";
  if (rank < 30) return "text-[clamp(1.35rem,2.7vw,2.35rem)] font-semibold tracking-[-0.02em]";
  return "text-[clamp(1.05rem,1.7vw,1.45rem)] font-medium tracking-[-0.01em]";
}

/**
 * The signature piece: this week's labels set like a festival lineup poster.
 * The bigger the name, the higher its hype score. Names are separated by the
 * Devanagari danda (।), the Hindi full stop.
 */
export function Lineup({ brands, total, season = "WINTER" }: { brands: HeatBrand[]; total?: number; season?: Season }) {
  const { bind, layer } = useFollowPreview();
  if (brands.length < 12) return null;
  return (
    <section id="lineup" aria-labelledby="lineup-heading" className="scroll-mt-20 px-5 py-[clamp(4.5rem,10vw,8rem)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <SectionTitle id="lineup-heading" title={season === "SUMMER" ? "This summer’s lineup" : "This winter’s lineup"} hindi={season === "SUMMER" ? "इस गर्मी की लाइनअप" : "इस सर्दी की लाइनअप"} align="center">
          Independent Indian labels on TrendXee this week. The bigger the name, the more buzz it has with creators right now.
        </SectionTitle>

        <ul className="mx-auto mt-[clamp(2.5rem,6vw,4.5rem)] flex max-w-[1240px] flex-wrap items-baseline justify-center gap-x-[0.55em] gap-y-[0.15em] text-center font-display uppercase leading-[1.02]">
          {brands.map((b, i) => (
            <Fragment key={b.brand}>
              <li className={`min-w-0 max-w-full ${tier(i)}`}>
                <Link
                  to="/brand/$name"
                  params={{ name: b.brand }}
                  {...bind(b.imageUrl, b.brand)}
                  className="rounded-[2px] [overflow-wrap:anywhere] transition-colors duration-200 hover:text-[var(--signal)] focus-visible:text-[var(--signal)]"
                >
                  {b.brand}
                  <WeeklyPickLabel brand={b.brand} />
                </Link>
              </li>
              {i < brands.length - 1 && (
                <li aria-hidden className={`${tier(i)} text-[var(--signal)] opacity-80`}>।</li>
              )}
            </Fragment>
          ))}
        </ul>

        <p className="mt-[clamp(2.5rem,5vw,3.5rem)] text-center text-[17px]">
          <Link to="/brands" className="font-semibold underline decoration-[var(--signal)] decoration-2 underline-offset-[6px] hover:text-[var(--signal)]">
            {total ? `Browse all ${total} labels, A to Z` : "Browse every label, A to Z"}
          </Link>
        </p>
      </div>
      {layer}
    </section>
  );
}
