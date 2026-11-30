import { useCallback, useState, type PointerEvent } from "react";
import { AnimatePresence, m, useMotionValue, useSpring, type MotionValue } from "framer-motion";

/**
 * A photo that follows the mouse while it is over a list row (desktop only).
 * Rows spread `bind(src, label)` onto themselves; render `layer` once.
 * Touch users get no floating layer: rows show their own thumbnails instead.
 */
export function useFollowPreview() {
  const [shown, setShown] = useState<{ src: string; label: string } | null>(null);
  const x = useMotionValue(-400);
  const y = useMotionValue(-400);
  const sx = useSpring(x, { stiffness: 420, damping: 38, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 420, damping: 38, mass: 0.5 });

  const bind = useCallback(
    (src?: string | null, label = "") => ({
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || !src) return;
        x.jump(e.clientX);
        y.jump(e.clientY);
        sx.jump(e.clientX);
        sy.jump(e.clientY);
        setShown({ src, label });
      },
      onPointerMove: (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        x.set(e.clientX);
        y.set(e.clientY);
      },
      onPointerLeave: () => setShown(null),
    }),
    [x, y, sx, sy],
  );

  return { bind, layer: <FollowLayer shown={shown} x={sx} y={sy} /> };
}

function FollowLayer({ shown, x, y }: { shown: { src: string; label: string } | null; x: MotionValue<number>; y: MotionValue<number> }) {
  return (
    <m.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-[70] max-md:hidden" style={{ x, y }}>
      <AnimatePresence>
        {shown && (
          <m.div
            key={shown.src}
            initial={{ opacity: 0, scale: 0.86, rotate: -2 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            className="absolute left-6 top-0 w-[15rem] -translate-y-1/2 overflow-hidden bg-cream shadow-[0_30px_60px_-30px_rgb(0_0_0/0.55)]"
          >
            <img src={shown.src} alt="" className="aspect-[3/4] w-full object-cover" />
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
  );
}
