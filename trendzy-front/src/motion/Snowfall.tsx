import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Snowflake } from "lucide-react";
import { usePointer } from "@/motion/pointer";
import { usePrefersReducedMotion } from "@/motion/hooks";
import { useTheme } from "@/components/ThemeToggle";
import { isSnowSeason, readSnowPreference, writeSnowPreference } from "@/lib/snow-season";

/* ── Shared on/off state ──────────────────────────────────────────────────── */

const listeners = new Set<() => void>();
let snowOn: boolean | null = null;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}
const getSnapshot = () => (snowOn ??= readSnowPreference());
const getServerSnapshot = () => false;

/**
 * Whether snow may show for this visitor: in season, motion allowed, and not
 * switched off. False on the server and the first client render, so hydration
 * always matches the server HTML.
 */
export function useSnow() {
  const on = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const reduced = usePrefersReducedMotion();
  const [inSeason, setInSeason] = useState(false);
  useEffect(() => setInSeason(isSnowSeason()), []);

  const toggle = useCallback(() => {
    snowOn = !getSnapshot();
    writeSnowPreference(snowOn);
    listeners.forEach((fn) => fn());
  }, []);

  return { available: inSeason && !reduced, on, toggle };
}

/* ── Flakes ───────────────────────────────────────────────────────────────── */

/** Soft round flake, rendered once per theme and stamped with drawImage. */
function makeDotSprite(color: string) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${color},1)`);
  grad.addColorStop(0.45, `rgba(${color},0.85)`);
  grad.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Six-armed crystal with side branches, rendered once per theme. */
function makeCrystalSprite(color: string, glow: string) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.translate(size / 2, size / 2);
  g.strokeStyle = `rgba(${color},0.95)`;
  g.lineCap = "round";
  g.lineWidth = 2.4;
  g.shadowColor = glow;
  g.shadowBlur = 6;
  const arm = size * 0.4;
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -arm);
    for (const t of [0.42, 0.68]) {
      const len = arm * (t === 0.42 ? 0.3 : 0.22);
      g.moveTo(0, -arm * t);
      g.lineTo(-len, -arm * t - len);
      g.moveTo(0, -arm * t);
      g.lineTo(len, -arm * t - len);
    }
    g.stroke();
    g.restore();
  }
  return c;
}

/**
 * Winter snowfall inside the header bar only (the way LeetCode does it):
 * small flakes drift across the bar, some settle on its bottom edge and melt.
 * The canvas sits behind the header's links and never catches clicks.
 *
 * Cost: one requestAnimationFrame loop over a thin canvas, stopped while the
 * tab is hidden; not mounted at all for reduced-motion visitors, out of
 * season, or when switched off.
 */
export function Snowfall() {
  const { available, on } = useSnow();
  if (!available || !on) return null;
  return <SnowCanvas />;
}

type Flake = {
  x: number;
  y: number;
  depth: number;
  r: number;
  speed: number;
  swayPhase: number;
  swayRate: number;
  alpha: number;
  base: number;
  crystal: boolean;
  angle: number;
  spin: number;
  vx: number;
  vy: number;
  /** Seconds left resting on the bottom edge before it melts (0 = falling). */
  rest: number;
  restTotal: number;
  settles: boolean;
};

const MAX_DPR = 2;
const POINTER_RADIUS = 70;

function makeFlake(width: number, height: number, anywhere: boolean): Flake {
  const depth = Math.random() ** 1.4;
  const crystal = depth > 0.82 && Math.random() < 0.45;
  const base = crystal ? 0.75 : 0.4 + depth * 0.5;
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -6 - Math.random() * 24,
    depth,
    r: crystal ? 2.6 + depth * 2 : 0.7 + depth * 1.7,
    speed: 7 + depth * 22 + Math.random() * 4,
    swayPhase: Math.random() * Math.PI * 2,
    swayRate: 0.5 + Math.random() * 1.1,
    alpha: base,
    base,
    crystal,
    angle: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.9,
    vx: 0,
    vy: 0,
    rest: 0,
    restTotal: 0,
    settles: Math.random() < 0.5,
  };
}

function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { x: px, y: py, present, enabled: pointerEnabled } = usePointer();
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;

    const dark = theme === "dark";
    // The light header is paper, so white would vanish: use a cool winter blue there.
    const color = dark ? "255,255,255" : "110,140,182";
    const glow = dark ? "rgba(200,225,255,0.7)" : "rgba(90,120,160,0.35)";
    const dot = makeDotSprite(color);
    const crystal = makeCrystalSprite(color, glow);

    let width = 0;
    let height = 0;
    let left = 0;
    let top = 0;
    let flakes: Flake[] = [];

    const resize = () => {
      const rect = host.getBoundingClientRect();
      left = rect.left;
      top = rect.top;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // About one flake per 24px of header width: ~60 on a laptop, ~16 on a phone.
      const target = Math.round(Math.min(70, Math.max(16, width / 24)));
      flakes = flakes.filter((f) => f.x <= width + 10).slice(0, target);
      while (flakes.length < target) flakes.push(makeFlake(width, height, true));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    let raf = 0;
    let last = performance.now();
    let time = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      const wind = Math.sin(time * 0.17) * 10 + Math.sin(time * 0.41 + 1.3) * 5;
      const pointerOn = pointerEnabled && present.get() === 1;
      const mx = px.get() - left;
      const my = py.get() - top;

      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        if (f.rest > 0) {
          // Settled on the edge: melt away, then fall again from the top.
          f.rest -= dt;
          f.alpha = f.base * Math.max(0, f.rest / f.restTotal);
          if (f.rest <= 0) Object.assign(f, makeFlake(width, height, false));
        } else {
          const sway = Math.sin(time * f.swayRate + f.swayPhase) * (4 + f.depth * 8);
          f.x += (wind * (0.3 + f.depth) + sway * 0.5 + f.vx) * dt;
          f.y += (f.speed + f.vy) * dt;
          f.angle += f.spin * dt;

          if (pointerOn && my > -POINTER_RADIUS && my < height + POINTER_RADIUS) {
            const dx = f.x - mx;
            const dy = f.y - my;
            const d2 = dx * dx + dy * dy;
            if (d2 < POINTER_RADIUS * POINTER_RADIUS && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const push = (1 - d / POINTER_RADIUS) * 160 * (0.4 + f.depth);
              f.vx += (dx / d) * push * dt;
              f.vy += (dy / d) * push * dt * 0.5;
            }
          }
          const damping = Math.exp(-2.5 * dt);
          f.vx *= damping;
          f.vy *= damping;

          const floor = height - f.r * 0.7;
          if (f.y >= floor && f.settles) {
            f.y = floor;
            f.restTotal = f.rest = 1.6 + Math.random() * 2.8;
          } else if (f.y > height + 8) {
            Object.assign(f, makeFlake(width, height, false));
          }
          if (f.x > width + 10) f.x -= width + 20;
          else if (f.x < -10) f.x += width + 20;
        }

        const size = f.r * 2;
        ctx.globalAlpha = f.alpha;
        if (f.crystal) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.angle);
          ctx.drawImage(crystal, -size, -size, size * 2, size * 2);
          ctx.restore();
        } else {
          ctx.drawImage(dot, f.x - size, f.y - size, size * 2, size * 2);
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [theme, pointerEnabled, px, py, present]);

  return <canvas ref={canvasRef} aria-hidden className="snowfall pointer-events-none absolute inset-0 z-0 h-full w-full" />;
}

/** Header control: lets visitors switch the snow off (and back on). */
export function SnowToggle({ className = "" }: { className?: string }) {
  const { available, on, toggle } = useSnow();
  if (!available) return null;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Turn off snowfall" : "Turn on snowfall"}
      title={on ? "Stop the snow" : "Let it snow"}
      onClick={toggle}
      className={`grid size-11 place-items-center transition-colors hover:bg-ink/[0.06] hover:text-ink ${
        on ? "text-ink/70" : "text-ink/35"
      } ${className}`}
    >
      <span className="relative grid size-4 place-items-center">
        <Snowflake className="size-4" strokeWidth={1.8} aria-hidden />
        {!on && <span aria-hidden className="absolute h-[1.8px] w-5 rotate-45 rounded-full bg-current" />}
      </span>
    </button>
  );
}
