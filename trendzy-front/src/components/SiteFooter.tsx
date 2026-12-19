import { Link, useLocation } from "@tanstack/react-router";
import { InstagramLink } from "@/components/InstagramLink";
import { aesthetics } from "@/lib/mock-data";
import { laneLabel } from "@/lib/format";

export function SiteFooter() {
  const { pathname } = useLocation();
  const hasAudienceDock = pathname === "/" || pathname === "/lanes" || pathname.startsWith("/aesthetic/");

  const linkClass = "ed-link inline-flex min-h-11 items-center py-1 text-left text-[14px] text-ink/70 hover:text-clay";

  return (
    <footer className={`fibre relative border-t border-border bg-deep before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-20 before:bg-gradient-to-b before:from-transparent before:to-deep/70 ${hasAudienceDock ? "pb-[calc(5rem+env(safe-area-inset-bottom))]" : ""}`}>
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-2 gap-x-6 gap-y-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:py-20">
        <div className="col-span-2 lg:col-span-3">
          <Link to="/" aria-label="TrendXee home" className="inline-block font-display text-[2rem] font-bold leading-none tracking-[-0.03em]">
            Trend<span className="text-[var(--signal)]">X</span>ee
          </Link>
          <p className="mt-5 max-w-sm font-display text-xl leading-snug text-ink/75">
            Fits before they go viral — and the small brands making them first.
          </p>
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-ink/70">
            Zero middlemen, straight to the brand. TrendXee is a discovery platform and doesn't sell or fulfil the
            products shown.
          </p>
          <InstagramLink className="mt-4 text-[14px] text-ink/70 transition-colors hover:text-clay" />
        </div>

        <nav aria-label="Lanes" className="col-span-2 lg:col-span-3">
          <p className="eyebrow text-ink/70">Lanes</p>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5">
            {aesthetics.map((a) => (
              <li key={a.id}>
                <Link to="/aesthetic/$id" params={{ id: a.id }} className={linkClass}>
                  {laneLabel(a.name)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Brands" className="col-span-2 lg:col-span-2">
          <p className="eyebrow text-ink/70">Brands</p>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 lg:grid-cols-1">
            <li>
              <Link to="/brands" className={linkClass}>
                All brands, A to Z
              </Link>
            </li>
            <li>
              <Link to="/brands" search={{ order: "hype" }} className={linkClass}>
                Highest hype
              </Link>
            </li>
            <li>
              <Link to="/" hash="heat" className={linkClass}>
                Whose hype is rising
              </Link>
            </li>
            <li>
              <Link to="/" hash="lineup" className={linkClass}>
                This week's lineup
              </Link>
            </li>
            <li>
              <Link to="/" hash="edit" className={linkClass}>
                Best of winter
              </Link>
            </li>
            <li>
              <Link to="/edits" className={linkClass}>
                Shop the reels
              </Link>
            </li>
            <li>
              <Link to="/" hash="brands" className={linkClass}>
                Every label, by hype
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="TrendXee" className="lg:col-span-2">
          <p className="eyebrow text-ink/70">TrendXee</p>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link to="/about" className={linkClass}>
                About
              </Link>
            </li>
            <li>
              <Link to="/" hash="engine" className={linkClass}>
                The engine
              </Link>
            </li>
            <li>
              <Link to="/archive" className={linkClass}>
                Archive
              </Link>
            </li>
            <li>
              <Link to="/contact" className={linkClass}>
                Contact
              </Link>
            </li>
            <li>
              <Link to="/partners" className={linkClass}>
                Work with us
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Legal" className="lg:col-span-2">
          <p className="eyebrow text-ink/70">Legal</p>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link to="/terms" className={linkClass}>
                Terms of use
              </Link>
            </li>
            <li>
              <Link to="/privacy" className={linkClass}>
                Privacy
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[12px] text-ink/70 sm:px-8">
          <p>© 2026 TrendXee · trendxee.com</p>
          <button
            type="button"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
              })
            }
            className="ed-link-rest min-h-11 font-semibold text-ink/70 hover:text-clay"
          >
            Back to top ↑
          </button>
        </div>
      </div>

    </footer>
  );
}
