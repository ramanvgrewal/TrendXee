import { createFileRoute, Link } from "@tanstack/react-router";
import { PartnerForm } from "@/components/PartnerForm";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/partners")({
  head: () => pageSeo({
    title: "Work with us | TrendXee",
    description: "Partner with TrendXee on an Instagram reel, a shoppable edit or a brand spotlight. Get in touch about your label.",
    path: "/partners",
  }),
  component: PartnersPage,
});

function PartnersPage() {
  const linkClass = "inline-flex min-h-11 items-center font-semibold text-clay-ink underline underline-offset-4";

  return (
    <div className="mx-auto grid w-full max-w-[1120px] items-start gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16 lg:py-20">
      <header>
        <h1 className="font-display text-[clamp(3rem,6vw,5rem)] font-bold leading-none tracking-tight">
          Work with us<span className="text-clay">.</span>
        </h1>
        <p className="mt-6 max-w-md text-[18px] leading-relaxed text-ink/80">
          TrendXee works with Indian fashion labels on Instagram reels, shoppable edits and brand spotlights. Tell us what you’re working on and we’ll get back to you.
        </p>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink/65">
          We label every paid placement. Hype rankings are based on creator activity.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6">
          <Link to="/edits" className={linkClass}>See our edits</Link>
          <a href="mailto:hello@trendxee.com" className={linkClass}>hello@trendxee.com</a>
        </div>
      </header>

      <section id="enquiry" aria-labelledby="enquiry-heading" className="scroll-mt-24 rounded-3xl border border-border bg-raised p-6 sm:p-8">
        <h2 id="enquiry-heading" className="mb-6 font-display text-[clamp(1.7rem,3vw,2.25rem)] leading-tight">
          Tell us about your brand
        </h2>
        <PartnerForm />
      </section>
    </div>
  );
}
