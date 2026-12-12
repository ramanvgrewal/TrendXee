import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { ScrollReveal } from "@/motion/ScrollReveal";
import { inPlace, useProductView } from "@/lib/product-view";

/**
 * Find the Fit EP08: Karan Aujla's black varsity-style jacket and mid-blue baggy jeans from his Melbourne show,
 * and the two Indian-label pieces from the reel that make the full look for under ₹3,000.
 * The reel says "link in bio", so this sits right under the hero where those visitors land. It replaces EP07.
 * Laid out like Today's fit: the story and the whole-look price on the left, the two pieces as large cards.
 * Prices are the ones quoted in the reel (12 Dec 2026); each card opens TrendXee's live product view.
 */
const SHOW_FROM = "2026-12-12";
const SHOW_UNTIL = "2027-01-12"; // India date; the section disappears on this day

export function showAujlaReelEdit(dateKey: string) {
  return dateKey >= SHOW_FROM && dateKey < SHOW_UNTIL;
}

const FINDS = [
  {
    kind: "Jacket",
    brand: "Armadio India",
    title: "All-Black Collar Varsity Jacket, Leather Sleeves",
    note: "Matte black body, shiny leather sleeves.",
    price: 1199,
    key: "armadioindia.com/products/all-black-collar-varsity-jacket-monochrome-edition-leather-sleeves",
    imageUrl: "https://cdn.shopify.com/s/files/1/0590/2394/9927/files/1_1.jpg?v=1760846075",
  },
  {
    kind: "Jeans",
    brand: "Powerlook",
    title: "Mid Blue Washed Baggy Jeans",
    note: "Loose, mid blue, falling over the shoes.",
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
      <div className="mx-auto grid max-w-[1360px] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
        <div>
          <p className="mb-5 flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--signal)]">
            <span aria-hidden className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--signal)] opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[var(--signal)]" />
            </span>
            From the reel · Find the Fit EP08
          </p>
          <SectionTitle id="aujla-heading" title="Aujla's full look, under ₹3,000" hindi="औजला वाला पूरा लुक, ₹3,000 से कम में" tone="dark">
            Karan Aujla's black jacket with shiny leather sleeves and his mid-blue baggy jeans, rebuilt from two Indian labels.
          </SectionTitle>

          <div className="mt-8 border-t border-[var(--night-line)] pt-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--night-faint)]">The whole look</p>
            <p className="mt-2 font-display text-[clamp(2.8rem,5vw,4.2rem)] font-bold leading-none tabular-nums text-[var(--signal)]">{rupees(TOTAL)}</p>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--night-muted)]">
              {FINDS.map((f, i) => (
                <span key={f.key}>
                  {i > 0 && " + "}
                  {f.kind.toLowerCase()} <span className="tabular-nums text-[var(--night-ink)]">{rupees(f.price)}</span>
                </span>
              ))}
              , each from the label's own store.
            </p>
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-x-3 sm:gap-x-6">
          {FINDS.map((f, i) => (
            <ScrollReveal as="li" key={f.key} index={i} y={20} className="group/find relative min-w-0">
              <div className="relative aspect-[4/5] overflow-hidden bg-white">
                <Img src={f.imageUrl} alt={`${f.title} by ${f.brand}`} width={720}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover/find:scale-[1.04]" />
                <span className="absolute left-2.5 top-2.5 bg-[var(--signal)] px-2 py-0.5 text-[12px] font-semibold text-[var(--on-signal)] sm:left-3 sm:top-3">
                  0{i + 1} · {f.kind}
                </span>
              </div>
              <p className="mt-3 font-display text-[clamp(1.1rem,1.7vw,1.5rem)] font-semibold leading-tight group-hover/find:text-[var(--signal)] sm:mt-4">{f.brand}</p>
              <h3 className="mt-1 line-clamp-2 text-[14px] leading-snug text-[var(--night-muted)] sm:text-[15px]">{f.title}</h3>
              <p className="mt-1 hidden text-[13px] leading-snug text-[var(--night-faint)] sm:block">{f.note}</p>
              <p className="mt-2 text-[16px] font-semibold tabular-nums">{rupees(f.price)}</p>
              <a
                href={pieceLink(f.brand, f.key)}
                onClick={(event) => inPlace(event, () => openPieceKey(f.key, f.brand, "aujla_look_reel"))}
                aria-label={`${f.kind}: ${f.title} by ${f.brand}, ${rupees(f.price)}`}
                className="absolute inset-0 z-[1] focus-visible:outline-offset-4"
              />
            </ScrollReveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
