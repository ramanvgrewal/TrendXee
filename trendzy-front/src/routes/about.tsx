import { pageSeo } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Cta, CtaArrow, ctaClass } from "@/components/Cta";
import { ScrollReveal } from "@/motion/ScrollReveal";

export const Route = createFileRoute("/about")({
  head: () => pageSeo({ title: "About TrendXee — Discover the underdogs", description: "Meet TrendXee: independent Indian fashion labels in one place, every piece linked to the label's own store, ranked each week by how much creators post about them.", path: "/about" }),
  component: AboutPage,
});

const notes = [
  {
    title: "No gatekeeping",
    body: "When an indie label makes something good, we show who made it, how much creators are talking about it, and where to buy it. No vague mood boards, no paywalls.",
  },
  {
    title: "Underdogs first",
    body: "Every piece puts the Indian label behind it in focus, with its details and a link to the label's own store.",
  },
  {
    title: "Straight to the store",
    body: "Every product here links to the brand's own official store. Nothing is marked up or resold through us.",
  },
  {
    title: "Counted, not guessed",
    body: "Every week we count the creators posting about each label on Instagram and how their posts land. That is the hype score. It is never for sale, and anything a brand paid for is marked as paid.",
  },
];

const howTo = [
  "Pick the lane closest to your wardrobe — tees, shirts, jeans, bottoms, outerwear, sneakers, sportswear, anime, or caps & accessories.",
  "Open a label to see every piece from its store, sorted by style, with its hype score and what shoppers say about it.",
  "Open a piece for more photos and the label's other pieces, then buy it on the label's own store.",
  "Save the pieces you like to your archive, and rate the labels you've bought from.",
];

/** About is a reading page: calm type, almost no motion. */
function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 pb-28 pt-12 sm:px-8 lg:pt-20">
      <p className="enter-fade eyebrow text-ink/70">About TrendXee</p>
      <h1 className="mt-4 max-w-5xl text-balance font-display text-[clamp(2.6rem,5.4vw,5.25rem)] leading-[1] tracking-[-0.035em]">
        <span className="enter-fade block" style={{ "--d": "60ms" } as React.CSSProperties}>
          We find the fits before they go viral —{" "}
          <em className="italic text-clay">and name who made them first.</em>
        </span>
      </h1>

      <div className="rule mt-16" />

      <div className="mt-16 grid gap-x-16 gap-y-14 md:grid-cols-2">
        {notes.map((note, i) => (
          <ScrollReveal key={note.title} index={i}>
            <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-clay">{String(i + 1).padStart(2, "0")}</p>
            <h2 className="mt-3 font-display text-[2.2rem] leading-tight tracking-tight">{note.title}</h2>
            <p className="mt-3 max-w-lg text-[17px] leading-relaxed text-ink/70">{note.body}</p>
          </ScrollReveal>
        ))}
      </div>

      <section className="fibre mt-28 grid gap-10 rounded-[2px] bg-cream/60 p-8 ring-1 ring-border sm:p-12 lg:grid-cols-12 lg:p-16">
        <div className="lg:col-span-4">
          <p className="hand text-xl text-clay-ink">how to use it</p>
          <h2 className="mt-2 font-display text-4xl leading-tight tracking-tight">Four steps, no noise.</h2>
        </div>
        <ol className="space-y-6 lg:col-span-8">
          {howTo.map((step, i) => (
            <li key={step} className="flex gap-6 border-b border-border pb-6 last:border-0 last:pb-0">
              <span className="font-display text-3xl italic leading-none text-clay">{i + 1}</span>
              <p className="text-[17px] leading-relaxed text-ink/75">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-16 flex flex-wrap items-center gap-6">
        <Cta magnetic>
          <Link to="/lanes" className={ctaClass("primary", "lg")}>
            Start with the lanes <CtaArrow />
          </Link>
        </Cta>
        <Link to="/" hash="engine" className="hit ed-link-rest text-sm font-semibold text-ink/75 hover:text-clay">
          How TrendXee picks labels
        </Link>
      </div>
    </div>
  );
}
