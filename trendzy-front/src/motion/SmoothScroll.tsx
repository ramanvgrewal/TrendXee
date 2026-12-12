import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

declare global {
  interface Window { __lenis?: Lenis }
}

/**
 * Smooth, weighted wheel scrolling on desktop (Lenis). Phones keep native
 * scrolling, and so does anyone who asked for reduced motion. While a dialog
 * or sheet locks the page, smooth scrolling pauses so the page underneath
 * never moves; scroll areas inside dialogs scroll natively. After every
 * navigation Lenis adopts the position the router set, so it never pulls the
 * page back to where the previous route was.
 */
export function SmoothScroll() {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.12,
      wheelMultiplier: 0.95,
      // Lenis already subtracts the target's scroll-margin and the page's scroll-padding (the header's room,
      // in styles.css), so an extra offset would land anchor jumps lower than phones' native ones.
      anchors: true,
      prevent: (node: HTMLElement) =>
        !!node.closest?.('[role="dialog"], [data-lenis-prevent], [data-radix-popper-content-wrapper], [data-story-scroll], [data-story-copy-scroll]'),
    });
    window.__lenis = lenis;
    const sync = () => {
      if (document.body.hasAttribute("data-scroll-locked")) lenis.stop();
      else lenis.start();
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
    const adopt = () => requestAnimationFrame(() => {
      lenis.resize();
      lenis.scrollTo(window.scrollY, { immediate: true, force: true });
    });
    const unsubscribe = router.subscribe("onResolved", adopt);
    return () => {
      unsubscribe();
      observer.disconnect();
      lenis.destroy();
      delete window.__lenis;
    };
  }, [router]);
  return null;
}
