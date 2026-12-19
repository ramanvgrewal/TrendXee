import { createFileRoute, Link } from "@tanstack/react-router";
import { PartnerForm } from "@/components/PartnerForm";
import { InstagramLink } from "@/components/InstagramLink";
import { AUDIENCE_STATS, PRINCIPLES, SERVICES } from "@/lib/partners";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/partners")({
  head: () => pageSeo({
    title: "Work with TrendXee: partnerships for Indian labels",
    description: "Reels, shoppable edits and brand spotlights for independent Indian labels, always labelled, with a click report at the end. Hype scores and rankings are never for sale.",
    path: "/partners",
  }),
  component: PartnersPage,
});

const EXAMPLES = [
  { to: "/before-it-was-trending" as const, title: "Before It Was Trending", body: "Our reel series: a Bollywood look from the 90s, and the Indian labels making it today." },
  { to: "/edits" as const, title: "Edits", body: "Shoppable pages for our reels, with live prices and links straight to each label's store." },
  { to: "/brands" as const, title: "Brand pages", body: "Every label gets a page with its whole store, its hype score and what creators post about it." },
];

const STEPS = [
  "Tell us about your brand and what you'd like to do.",
  "We reply by email with ideas for your pieces and a quote. There are no fixed packages.",
  "We make it, label it as paid, and run it for the dates we agree.",
  "You get a click report at the end.",
];

function PartnersPage() {
  return (
    <div>
      <section className="bg-[var(--night)] text-[var(--night-ink)]">
        <div className="mx-auto max-w-[1360px] px-5 pb-16 pt-14 sm:px-8 lg:pb-24 lg:pt-20">
          <p className="mb-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">Work with us</p>
          <h1 className="max-w-5xl font-display text-[clamp(2.8rem,7.4vw,6.4rem)] font-bold leading-[0.95] tracking-[-0.04em]">
            Your brand deserves to be discovered<span className="text-[var(--signal)]">.</span>
          </h1>
          <p className="mt-6 max-w-[42rem] text-[18px] leading-relaxed text-[var(--night-muted)]">
            TrendXee is where young India finds independent labels before they go viral. Every piece links straight to the label's own
            store, and each label is ranked by how much creators post about it. We make reels and shoppable pages that put your pieces
            in front of people who are already looking.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#enquiry" className="inline-flex min-h-[52px] items-center gap-2 border border-[var(--signal)] bg-[var(--signal)] px-7 text-[15px] font-semibold text-[var(--on-signal)] transition-opacity hover:opacity-90">
              Start a partnership <span aria-hidden>→</span>
            </a>
            <Link to="/edits" className="inline-flex min-h-[52px] items-center border border-[var(--night-line)] px-7 text-[15px] font-semibold hover:border-[var(--signal)]">
              See an edit
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1360px] px-5 pb-28 sm:px-8">
        {AUDIENCE_STATS.length > 0 && (
          <section aria-labelledby="audience-heading" className="pt-16 lg:pt-20">
            <p className="eyebrow text-ink/70">The audience</p>
            <h2 id="audience-heading" className="mt-3 font-display text-[clamp(2rem,4vw,3.2rem)] leading-tight tracking-tight">Who's watching, measured.</h2>
            <ul className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {AUDIENCE_STATS.map((stat) => (
                <li key={stat.label} className="border-t border-ink pt-5">
                  <p className="font-display text-[clamp(2.4rem,4.6vw,3.6rem)] leading-none tabular-nums">{stat.value}</p>
                  <p className="mt-3 text-[16px] leading-snug text-ink/80">{stat.label}</p>
                  <p className="mt-2 text-[12px] text-ink/55">{stat.source}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-2xl text-[13px] leading-relaxed text-ink/60">
              Numbers are what our analytics measured on the dates shown. They are not a promise of what a campaign will reach.
            </p>
          </section>
        )}

        <section aria-labelledby="services-heading" className="pt-20 lg:pt-28">
          <p className="eyebrow text-ink/70">What we make</p>
          <h2 id="services-heading" className="mt-3 font-display text-[clamp(2rem,4vw,3.2rem)] leading-tight tracking-tight">Made for your pieces.</h2>
          <ol className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {SERVICES.map((service, i) => (
              <li key={service.title}>
                <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-clay">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-2 font-display text-[1.9rem] leading-tight tracking-tight">{service.title}</h3>
                <p className="mt-2 max-w-lg text-[17px] leading-relaxed text-ink/70">{service.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="principles-heading" className="fibre mt-20 grid gap-10 rounded-[2px] bg-cream/60 p-8 ring-1 ring-border sm:p-12 lg:mt-28 lg:grid-cols-12 lg:p-16">
          <div className="lg:col-span-4">
            <p className="hand text-xl text-clay-ink">the fine print, up front</p>
            <h2 id="principles-heading" className="mt-2 font-display text-4xl leading-tight tracking-tight">What money can't buy here.</h2>
          </div>
          <ul className="space-y-5 lg:col-span-8">
            {PRINCIPLES.map((line) => (
              <li key={line} className="flex gap-4 border-b border-border pb-5 text-[17px] leading-relaxed text-ink/80 last:border-0 last:pb-0">
                <span aria-hidden className="font-display text-2xl leading-none text-clay">×</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="examples-heading" className="pt-20 lg:pt-28">
          <p className="eyebrow text-ink/70">See the work</p>
          <h2 id="examples-heading" className="mt-3 font-display text-[clamp(2rem,4vw,3.2rem)] leading-tight tracking-tight">What it looks like today.</h2>
          <ul className="mt-10 grid gap-5 md:grid-cols-3">
            {EXAMPLES.map((ex) => (
              <li key={ex.title} className="group relative border border-border p-6 transition-colors hover:border-ink">
                <h3 className="font-display text-[1.6rem] leading-tight group-hover:text-clay">{ex.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink/70">{ex.body}</p>
                <Link to={ex.to} aria-label={ex.title} className="absolute inset-0" />
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[15px] text-ink/70">Our reels: <InstagramLink className="font-semibold text-clay-ink underline underline-offset-4" /></p>
        </section>

        <section id="enquiry" aria-labelledby="enquiry-heading" className="scroll-mt-24 pt-20 lg:pt-28">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <p className="eyebrow text-ink/70">Start a partnership</p>
              <h2 id="enquiry-heading" className="mt-3 font-display text-[clamp(2rem,4vw,3.2rem)] leading-tight tracking-tight">Tell us about your brand.</h2>
              <ol className="mt-8 space-y-5">
                {STEPS.map((step, i) => (
                  <li key={step} className="flex gap-5">
                    <span className="font-display text-2xl italic leading-none text-clay">{i + 1}</span>
                    <p className="text-[16px] leading-relaxed text-ink/75">{step}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-8 text-[15px] text-ink/70">
                Prefer email? <a href="mailto:hello@trendxee.com" className="font-semibold text-clay-ink underline underline-offset-4">hello@trendxee.com</a>
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-raised p-6 sm:p-8 lg:col-span-7">
              <PartnerForm />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
