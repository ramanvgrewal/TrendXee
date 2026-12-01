import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Img } from "@/components/Img";
import { formatPrice } from "@/lib/format";
import { makersQuery } from "@/lib/search";
import { retailerHref } from "@/lib/outbound";

/**
 * The search, answered by brand: which labels' own stores sell this piece, and how many of them,
 * with a few photos. Searches every store's whole catalogue, not only TrendXee's picks.
 */
export function WhoMakesIt({ query, compact = false, onNavigate }: { query: string; compact?: boolean; onNavigate?: () => void }) {
  const { data } = useQuery(makersQuery(query, compact ? 5 : 12));
  if (!data || !data.brands.length) return null;
  const shown = compact ? 3 : 4;
  return (
    <section aria-labelledby={compact ? "makers-heading-compact" : "makers-heading"} className={compact ? "py-2" : "mt-8 mb-12"}>
      <div className={compact ? "px-3 pb-1" : "mb-5 flex flex-wrap items-baseline justify-between gap-3"}>
        <h2 id={compact ? "makers-heading-compact" : "makers-heading"} className={compact ? "text-[13px] font-semibold text-ink/60" : "font-display text-[clamp(1.8rem,4vw,2.8rem)] font-bold leading-tight tracking-[-0.03em]"}>
          Who makes {query}
        </h2>
        {!compact && (
          <p className="text-[14px] text-ink/65">
            {data.totalPieces.toLocaleString("en-IN")} pieces from {data.totalBrands} {data.totalBrands === 1 ? "label's" : "labels'"} own stores
          </p>
        )}
      </div>
      <ul className={compact ? "" : "grid gap-x-8 border-t border-ink md:grid-cols-2"}>
        {data.brands.map((b) => (
          <li key={b.brand} className={compact ? "" : "border-b border-ink/15 py-4"}>
            <div className={`flex items-baseline justify-between gap-3 ${compact ? "px-3 pt-2" : ""}`}>
              <Link
                to="/brand/$name"
                params={{ name: b.brand }}
                onClick={onNavigate}
                className={`min-w-0 truncate font-display font-bold hover:text-[var(--signal)] ${compact ? "text-lg" : "text-[1.6rem] leading-tight tracking-[-0.02em]"}`}
              >
                {b.brand}
              </Link>
              <span className="shrink-0 text-[13px] tabular-nums text-ink/60">{b.count} {b.count === 1 ? "match" : "matches"}</span>
            </div>
            <div className={`mt-2 grid grid-cols-4 gap-2 ${compact ? "px-3 pb-2" : ""}`}>
              {b.pieces.slice(0, shown).map((p) => (
                <a
                  key={p.shopUrl}
                  href={retailerHref(p.shopUrl, "who_makes_it")}
                  target="_blank"
                  rel="noopener"
                  title={p.title}
                  className="group/piece min-w-0"
                >
                  <span className="block aspect-[3/4] overflow-hidden bg-cream">
                    <Img src={p.imageUrl} alt={p.title} className="h-full w-full object-cover transition-transform duration-300 group-hover/piece:scale-[1.03]" />
                  </span>
                  {!compact && formatPrice(p.price, p.currency) && (
                    <span className="mt-1 block text-[12px] tabular-nums text-ink/70">{formatPrice(p.price, p.currency)}</span>
                  )}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
