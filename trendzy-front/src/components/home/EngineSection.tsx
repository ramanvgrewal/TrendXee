import { usePrefersReducedMotion as useReducedMotion } from "@/motion/hooks";
import { useRef } from "react";
import { m, useScroll, useSpring, useTransform } from "framer-motion";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { follow } from "@/motion/tokens";

const STEPS = [
  {
    title: "Discover",
    body: "We track rising fashion drops across indie storefronts and creators to find the labels behind each fit.",
  },
  {
    title: "Audit",
    body: "Every underdog brand is vetted for genuine trust signals — verifying Cash on Delivery readiness, verified reviews, and fulfillment reliability.",
  },
  {
    title: "Hype Score",
    body: "We measure true momentum (0–100) from the label's Instagram footprint — analyzing authentic follower growth, real engagement, and posting cadence.",
  },
  {
    title: "Back",
    body: "The community rates and reviews the brand, helping shoppers learn about the label before buying from its own store.",
  },
];

/**
 * The engine. A deliberately calm section: a single hairline draws
 * itself across the four steps as you scroll, and each step settles in once.
 */
export function EngineSection() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 60%"] });
  const line = useSpring(useTransform(scrollYProgress, [0, 1], [0, 1]), follow.scroll);

  return (
    <section ref={ref} id="engine" aria-labelledby="engine-heading" className="mx-auto w-full max-w-[1440px] scroll-mt-20 px-5 pb-[clamp(3rem,5vw,4.5rem)] pt-[clamp(5rem,9vw,8.5rem)] sm:px-8">
      <SectionTitle id="engine-heading" title="How TrendXee picks labels" hindi="हम लेबल कैसे चुनते हैं">
        Every label on the board goes through the same steps: found, checked for trust, scored for hype, then reviewed by the people who buy from it.
      </SectionTitle>

      <div className="relative mt-16">
        {/* The drawn line */}
        <div aria-hidden className="absolute left-0 right-0 top-[1.15rem] hidden h-px bg-ink/10 md:block">
          <m.div className="h-full origin-left bg-[var(--signal)]" style={{ scaleX: reduced ? 1 : line }} />
        </div>
        <ol className="grid gap-10 md:grid-cols-4 md:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative">
              <span className="relative z-10 inline-grid size-9 place-items-center rounded-none bg-paper font-display text-[15px] font-bold text-[var(--signal)] shadow-[inset_0_0_0_1.5px_var(--signal)]">
                {i + 1}
              </span>
              <h3 className="mt-6 font-display text-[2rem] font-bold tracking-[-0.03em]">{step.title}</h3>
              <p className="mt-3 max-w-xs text-pretty text-[15px] leading-relaxed text-ink/70">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
