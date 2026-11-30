import { useId, useState } from "react";
import { ratingWords } from "@/lib/reviews";

const STAR = "M10 1.6l2.47 5.3 5.8.68-4.3 3.96 1.15 5.73L10 14.4l-5.12 2.87 1.15-5.73-4.3-3.96 5.8-.68z";

/** Read-only stars; a 4.3 average fills four stars and a third of the fifth. */
export function Stars({ value, size = 16, label, className = "" }: { value: number; size?: number; label?: string; className?: string }) {
  const id = useId();
  const clamped = Math.max(0, Math.min(5, value));
  return (
    <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`inline-flex shrink-0 gap-[2px] ${className}`}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, clamped - i));
        return (
          <svg key={i} viewBox="0 0 20 20" width={size} height={size} aria-hidden>
            <defs>
              <clipPath id={`${id}-${i}`}><rect x="0" y="0" width={20 * fill} height="20" /></clipPath>
            </defs>
            <path d={STAR} fill="currentColor" className="text-ink/15" />
            {fill > 0 && <path d={STAR} fill="var(--signal)" clipPath={`url(#${id}-${i})`} />}
          </svg>
        );
      })}
    </span>
  );
}

/** "★ 4.3 (12)" for list rows; nothing when nobody has rated yet. */
export function RatingChip({ average, count, className = "" }: { average?: number | null; count?: number | null; className?: string }) {
  if (!average || !count) return null;
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`} aria-label={ratingWords(average, count)}>
      <svg viewBox="0 0 20 20" className="size-[0.95em] shrink-0" aria-hidden><path d={STAR} fill="var(--signal)" /></svg>
      <span aria-hidden className="font-semibold text-ink">{average.toFixed(1)}</span>
      <span aria-hidden>({count})</span>
    </span>
  );
}

/** Five stars to choose from: real radio buttons, so arrows, Tab and screen readers all work. */
export function StarPicker({ value, onChange, label, size = 34, disabled }: {
  value: number;
  onChange: (stars: number) => void;
  label: string;
  size?: number;
  disabled?: boolean;
}) {
  const name = useId();
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const words = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  return (
    <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1" disabled={disabled}>
      <legend className="sr-only">{label}</legend>
      <span className="flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className="relative grid cursor-pointer place-items-center p-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--signal)]" onMouseEnter={() => setHover(star)}>
            <input
              type="radio"
              name={name}
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              className="sr-only"
            />
            <span className="sr-only">{star} {star === 1 ? "star" : "stars"}, {words[star]}</span>
            <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden className="transition-transform duration-150 motion-safe:hover:scale-110">
              <path d={STAR} fill={star <= shown ? "var(--signal)" : "currentColor"} className={star <= shown ? "" : "text-ink/15"} />
            </svg>
          </label>
        ))}
      </span>
      <span className="min-w-[5.5rem] text-[14px] font-semibold text-ink/70" aria-hidden>{shown ? words[shown] : ""}</span>
    </fieldset>
  );
}
