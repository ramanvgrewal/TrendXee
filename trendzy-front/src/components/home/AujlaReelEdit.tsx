import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { inPlace, useProductView } from "@/lib/product-view";

/**
 * Find the Fit EP08: Karan Aujla's black varsity-style jacket and mid-blue baggy jeans from his Melbourne show,
 * and the two Indian-label pieces from the reel that make the full look for under ₹3,000.
 * The reel says "link in bio", so this sits right under the hero where those visitors land. It replaces EP07.
 * Prices are the ones quoted in the reel (12 Dec 2026); each card opens TrendXee's live product view.
 */
const SHOW_FROM = "2026-12-12";
const SHOW_UNTIL = "2027-01-12"; // India date; the section disappears on this day

export function showAujlaReelEdit(dateKey: string) {
  return dateKey >= SHOW_FROM && dateKey < SHOW_UNTIL;
}

const FINDS = [
  {
    piece: "The jacket",
    kind: "Jacket",
    brand: "Armadio India",
    title: "All-Black Collar Varsity Jacket, Leather Sleeves",
    note: "Matte black body, shiny leather sleeves. The same contrast as Aujla's.",
    price: 1199,
    key: "armadioindia.com/products/all-black-collar-varsity-jacket-monochrome-edition-leather-sleeves",
    imageUrl: "https://cdn.shopify.com/s/files/1/0590/2394/9927/files/1_1.jpg?v=1760846075",
  },
  {
    piece: "The jeans",
    kind: "Jeans",
    brand: "Powerlook",
    title: "Mid Blue Washed Baggy Jeans",
    note: "Mid blue and loose, falling over the shoes like his.",
    price: 1799,
    key: "powerlook.in/products/mid-blue-wash-baggy-jeans",
    imageUrl: "https://cdn.shopify.com/s/files/1/0750/2685/8234/files/5_13577042-ee5b-4d14-8b83-853e18a2d53b.jpg?v=1793272710",
  },
] as const;

const TOTAL = FINDS.reduce((sum, f) => sum + f.price, 0);
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const pieceLink = (brand: string, key: string) =>
  `/brand/${encodeURIComponent(brand)}?piece=${encodeURIComponent(key)}&by=${encodeURIComponent(brand)}`;

export function AujlaReelEdit() {
  const { openPieceKey } = useProductView();
  return (
    <section aria-labelledby="aujla-heading" className="bg-[var(--night)] px-5 py-[clamp(3.5rem,7vw,6rem)] text-[var(--night-ink)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <p className="mb-5 flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--signal)]">
          <span aria-hidden className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--signal)] opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[var(--signal)]" />
          </span>
          From the reel · Find the Fit EP08
        </p>
        <SectionTitle id="aujla-heading" title="Aujla's full look, under ₹3,000" hindi="औजला वाला पूरा लुक, ₹3,000 से कम में" tone="dark">
          Karan Aujla's black jacket with shiny leather sleeves and his mid-blue baggy jeans. We found both from
          Indian labels: {rupees(TOTAL)} for the whole look.
        </SectionTitle>

        <div className="mt-10 grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,3fr)] lg:gap-6">
          <div className="flex flex-col gap-4 border border-[var(--night-line)] p-4 lg:p-5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[var(--night-faint)]">The full look</p>
            <div aria-hidden className="hidden grid-cols-2 gap-2 lg:grid">
              {FINDS.map((f) => (
                <div key={f.key} className="aspect-[3/4] overflow-hidden bg-[var(--night-line)]">
                  <Img src={f.imageUrl} alt="" width={240} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
            <ul className="grid gap-2 text-[15px] lg:mt-auto">
              {FINDS.map((f) => (
                <li key={f.key} className="flex items-baseline justify-between gap-3">
                  <span className="text-[var(--night-muted)]">{f.kind} · {f.brand}</span>
                  <span className="font-semibold tabular-nums">{rupees(f.price)}</span>
                </li>
              ))}
            </ul>
            <p className="flex items-baseline justify-between gap-3 border-t border-[var(--night-line)] pt-3">
              <span className="text-[13px] font-semibold uppercase tracking-[0.1em] text-[var(--night-faint)]">Total</span>
              <span className="font-display text-[clamp(1.6rem,2.4vw,2rem)] font-bold tabular-nums text-[var(--signal)]">{rupees(TOTAL)}</span>
            </p>
          </div>

          <ol className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            {FINDS.map((f, i) => (
              <li key={f.key}>
                <a
                  href={pieceLink(f.brand, f.key)}
                  onClick={(event) => inPlace(event, () => openPieceKey(f.key, f.brand, "aujla_look_reel"))}
                  className="group/find grid h-full grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4 border border-[var(--night-line)] bg-white/[0.02] p-3 transition-colors hover:border-[var(--signal)] hover:bg-white/[0.05] sm:grid-cols-1 sm:items-start sm:p-4"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[var(--night-line)]">
                    <Img src={f.imageUrl} alt={`${f.title} by ${f.brand}`} width={640}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover/find:scale-[1.05]" />
                    <span className="absolute left-2 top-2 bg-[var(--signal)] px-2 py-0.5 font-display text-sm font-bold tabular-nums text-white">0{i + 1}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[var(--night-faint)]">{f.piece}</p>
                    <p className="mt-1 font-display text-[clamp(1.15rem,1.6vw,1.4rem)] font-semibold leading-tight group-hover/find:text-[var(--signal)]">{f.brand}</p>
                    <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-[var(--night-muted)]">{f.title}</p>
                    <p className="mt-1 text-[13px] leading-snug text-[var(--night-faint)]">{f.note}</p>
                    <p className="mt-3 text-[18px] font-semibold tabular-nums">{rupees(f.price)}</p>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold">View the {f.kind.toLowerCase()} <span aria-hidden>→</span></span>
                  </div>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
