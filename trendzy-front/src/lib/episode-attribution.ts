import { blackJacketEdit } from "@/content/journal";
import { trackGoogleEvent } from "@/lib/google-analytics";

export type EpisodePlacement = "outerwear_lane" | "jacket_search" | "brand_episode" | "episode_more_jackets";

export function episodePlacement(value: unknown): EpisodePlacement | undefined {
  if (value === "outerwear_lane" || value === "jacket_search" || value === "brand_episode" || value === "episode_more_jackets") return value;
}

const { campaign, brand } = blackJacketEdit.episode;

export function episodeClickSource(placement: EpisodePlacement) {
  return `${campaign}_${placement}`;
}

export function trackEpisodePlacement(event: "editorial_impression" | "editorial_click" | "editorial_retailer_click", placement: string) {
  trackGoogleEvent(event, { editorial_campaign: campaign, editorial_brand: brand, editorial_placement: placement });
}

export function trackEpisodeRetailerClick(source: string) {
  const prefix = `${campaign}_`;
  if (source.startsWith(prefix)) trackEpisodePlacement("editorial_retailer_click", source.slice(prefix.length));
}
