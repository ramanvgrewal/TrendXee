import { m } from "framer-motion";
import { spring } from "@/motion/tokens";

type StampProps = {
  score: number;
  tone?: "clay" | "olive";
  size?: "sm" | "md" | "lg";
  /** Give the stamp a small physical press when touched or clicked. */
  pressable?: boolean;
  className?: string;
};

// Bold numerals at ≥19px count as large text, so the stamp ink meets 3:1+.
const sizes = {
  sm: "size-8 text-[13px]",
  md: "size-10 text-[15px]",
  lg: "size-12 text-[18px]",
};

/** The inked Brand Hype score, printed like a rubber stamp on the board. */
export function Stamp({ score, tone = "clay", size = "md", pressable = false, className = "" }: StampProps) {
  return (
    <m.span
      aria-label={`Brand hype score ${score}`}
      role="img"
      whileHover={pressable ? { rotate: -4, scale: 1.05 } : undefined}
      whileTap={pressable ? { scale: 0.9, rotate: -8 } : undefined}
      // Decorative press only: keep it out of the tab order.
      tabIndex={pressable ? -1 : undefined}
      transition={spring.tactile}
      className={`grid shrink-0 place-items-center font-sans font-bold tabular-nums ${
        "bg-ink text-paper"
      } ${sizes[size]} ${className}`}
    >
      {score}
    </m.span>
  );
}
