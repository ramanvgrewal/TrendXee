import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { ctaClass, CtaArrow } from "@/components/Cta";
import type { JournalEpisode } from "@/content/journal";
import { productKeyOf } from "@/lib/edit";
import { retailerHref } from "@/lib/outbound";
import { brandPageQuery, findPiece, pickTrendId } from "@/lib/product-view";
import { trackProductClick } from "@/lib/useTrendActions";
import { useEpisodePlacement } from "@/components/useEpisodePlacement";

export function JournalPicks({ episode, lane, via }: { episode: JournalEpisode; lane: string; via?: "brand_episode" }) {
  const { data: catalogue } = useQuery(brandPageQuery(episode.brand));
  const from = useRouterState({ select: state => state.location.state.productFrom });
  const more = useEpisodePlacement("episode_more_jackets");

  function recordClick(shopUrl: string) {
    const piece = catalogue && findPiece(catalogue, productKeyOf(shopUrl));
    const trendId = catalogue && piece && pickTrendId(catalogue, piece.product);
    const search = new URLSearchParams(window.location.search);
    let entry = "shared_link";
    if (search.get("utm_source") === "instagram") entry = "instagram";
    else if (via) entry = via;
    else if (from === "homepage" || document.referrer === window.location.origin + "/") entry = "homepage";
    trackProductClick(trendId || `brand:${episode.brand}`, shopUrl, `${episode.campaign}_${entry}`);
  }

  return (
    <div id="jackets" className="mx-auto max-w-6xl scroll-mt-24">
      <ol aria-label="Jackets in Reel order" className="grid gap-4 md:grid-cols-3 md:gap-6">
        {episode.products.map(pick => (
          <li key={pick.shopUrl} value={pick.number} className="grid min-w-0 grid-cols-[30%_1fr] overflow-hidden border border-border bg-raised md:flex md:flex-col">
            <div className="relative min-h-32 bg-cream md:aspect-square">
              <Img src={pick.image} alt={pick.title} width={640} eager={pick.number === 1} className="absolute inset-0 h-full w-full object-contain" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-start p-3 sm:p-5">
              <p className="font-mono text-[11px] font-bold tracking-widest text-clay-ink">{String(pick.number).padStart(2, "0")} / {pick.label}</p>
              <h2 className="mt-2 font-display text-xl leading-tight md:text-2xl">{pick.title}</h2>
              {pick.editorsPick && <p className="mt-1 font-display italic text-clay-ink">Raman’s pick</p>}
              <div className="mt-auto pt-3">
                <a href={retailerHref(pick.shopUrl, episode.campaign)} target="_blank" rel="noopener"
                  aria-label={`View at ${episode.brand} — ${pick.title}`}
                  onClick={() => recordClick(pick.shopUrl)}
                  onAuxClick={event => { if (event.button === 1) recordClick(pick.shopUrl); }}
                  className={`${ctaClass("primary")} px-3! sm:px-5!`}>
                  View at {episode.brand} <CtaArrow />
                </a>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Link to="/brand/$name" params={{ name: episode.brand }} search={{ lane, via: "episode_more_jackets" }} hash="shop"
        ref={more.ref} onClick={more.recordClick} onAuxClick={event => { if (event.button === 1) more.recordClick(); }}
        className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-clay-ink underline underline-offset-4">
        See more jackets from {episode.brand} <span aria-hidden>→</span>
      </Link>
    </div>
  );
}
