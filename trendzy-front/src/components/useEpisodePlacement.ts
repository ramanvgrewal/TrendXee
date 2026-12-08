import { useEffect, useRef } from "react";
import { trackEpisodePlacement, type EpisodePlacement } from "@/lib/episode-attribution";

export function useEpisodePlacement(placement?: EpisodePlacement) {
  const ref = useRef<HTMLAnchorElement>(null);
  const recorded = useRef<EpisodePlacement>(undefined);
  useEffect(() => {
    const link = ref.current;
    if (!link || !placement || recorded.current === placement || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.5 || recorded.current === placement) return;
      recorded.current = placement;
      trackEpisodePlacement("editorial_impression", placement);
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(link);
    return () => observer.disconnect();
  }, [placement]);

  function recordClick() {
    if (!placement) return;
    // A keyboard or immediate activation can arrive before the observer callback.
    if (recorded.current !== placement) {
      recorded.current = placement;
      trackEpisodePlacement("editorial_impression", placement);
    }
    trackEpisodePlacement("editorial_click", placement);
  }
  return { ref, recordClick };
}
