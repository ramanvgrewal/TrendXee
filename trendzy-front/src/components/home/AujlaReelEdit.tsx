import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { retailerHref } from "@/lib/outbound";
import { inPlace, useProductView } from "@/lib/product-view";

/**
 * Find the Fit EP07: Karan Aujla's leather jacket and the three Indian-label jackets from the reel.
 * The reel says "link in bio", so this sits right under the hero where those visitors land.
 * Prices are the ones quoted in the reel (11 Dec 2026); each card opens TrendXee's live product view.
 */
const SHOW_FROM = "2026-12-11";
const SHOW_UNTIL = "2027-01-11"; // India date; the section disappears on this day

export function showAujlaReelEdit(dateKey: string) {
  return dateKey >= SHOW_FROM && dateKey < SHOW_UNTIL;
}

const ORIGINAL = {
  brand: "Punjab to the World",
  title: "Karan Aujla World Takeover Leather Jacket",
  price: 17108,
  shopUrl: "https://punjabtotheworld.com/products/karan-aujla-world-takeover-leather-jacket",
  imageUrl: "https://cdn.shopify.com/s/files/1/0812/5959/3903/files/IMG-1217.png?v=1796806993",
};

const FINDS = [
  {
    brand: "Veirdo",
    title: "Altitude Black Multi-Patch Zip-Up Pilot Jacket",
    note: "Black zip-up, patches on the sleeves. The closest match.",
    price: 2699,
    key: "veirdo.in/products/altitude-black-multi-patch-detailed-full-sleeve-zip-up-pilot-jacket",
    imageUrl: "https://cdn.shopify.com/s/files/1/1982/7331/files/Artboard82_13.jpg?v=1792731606",
  },
  {
    brand: "Vintage Drip",
    title: "Marlboro Leather Racer Jacket",
    note: "Big letters, red sleeves. The loud one.",
    price: 2499,
    key: "vintagedrip.in/products/marlboro-leather-racer-jacket-vintage-motorsport-fashion",
    imageUrl: "https://cdn.shopify.com/s/files/1/0885/0476/2642/files/file_000000006b547207a60bccf6b48a13c3.png?v=1779206037",
  },
  {
    brand: "Mecnex",
    title: "Racer Leather Jacket",
    note: "Same racer shape, no graphics. Our favourite.",
    price: 2199,
    key: "mecnex.com/products/racer-leather-jacket",
    imageUrl: "https://cdn.shopify.com/s/files/1/0710/6805/7922/files/chinese-collar-black-front_8faf9eef-aa75-46f2-99d1-ccdda16bcb0c.jpg?v=1793626836",
  },
] as const;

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
          From the reel · Find the Fit EP07
        </p>
        <SectionTitle id="aujla-heading" title="Aujla's jacket, for less" hindi="औजला वाली जैकेट, कम दाम में" tone="dark">
          Karan Aujla's Punjabi leather jacket retails for {rupees(ORIGINAL.price)}. We found three jackets with the same vibe
          from Indian labels, all under {rupees(2700)}.
        </SectionTitle>

        <div className="mt-10 grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,3fr)] lg:gap-6">
          <a
            href={retailerHref(ORIGINAL.shopUrl, "aujla_reel_original")}
            target="_blank"
            rel="noopener noreferrer"
            className="group/orig grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4 border border-[var(--night-line)] p-3 transition-colors hover:bg-white/[0.04] lg:grid-cols-1 lg:items-start lg:p-4"
          >
            <div className="aspect-[3/4] overflow-hidden bg-black">
              <Img src={ORIGINAL.imageUrl} alt={`${ORIGINAL.title} by ${ORIGINAL.brand}`} width={480}
                className="h-full w-full object-cover transition-transform duration-500 group-hover/orig:scale-[1.04]" />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[var(--night-faint)]">The original</p>
              <p className="mt-1 font-display text-lg font-semibold leading-tight">{ORIGINAL.brand}</p>
              <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-[var(--night-muted)]">{ORIGINAL.title}</p>
              <p className="mt-2 text-[17px] font-semibold tabular-nums line-through decoration-[var(--signal)] decoration-2">{rupees(ORIGINAL.price)}</p>
              <p className="mt-1 text-[13px] text-[var(--night-faint)] group-hover/orig:text-[var(--night-muted)]">See it on their site <span aria-hidden>↗</span></p>
            </div>
          </a>

          <ol className="grid gap-4 sm:grid-cols-3 sm:gap-5">
            {FINDS.map((f, i) => (
              <li key={f.key}>
                <a
                  href={pieceLink(f.brand, f.key)}
                  onClick={(event) => inPlace(event, () => openPieceKey(f.key, f.brand, "aujla_reel"))}
                  className="group/find grid h-full grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4 border border-[var(--night-line)] bg-white/[0.02] p-3 transition-colors hover:border-[var(--signal)] hover:bg-white/[0.05] sm:grid-cols-1 sm:items-start sm:p-4"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[var(--night-line)]">
                    <Img src={f.imageUrl} alt={`${f.title} by ${f.brand}`} width={640}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover/find:scale-[1.05]" />
                    <span className="absolute left-2 top-2 bg-[var(--signal)] px-2 py-0.5 font-display text-sm font-bold tabular-nums text-white">0{i + 1}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-[clamp(1.15rem,1.6vw,1.4rem)] font-semibold leading-tight group-hover/find:text-[var(--signal)]">{f.brand}</p>
                    <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-[var(--night-muted)]">{f.title}</p>
                    <p className="mt-1 text-[13px] leading-snug text-[var(--night-faint)]">{f.note}</p>
                    <p className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <span className="text-[18px] font-semibold tabular-nums">{rupees(f.price)}</span>
                      <span className="text-[13px] font-semibold tabular-nums text-[var(--signal)]">{rupees(ORIGINAL.price - f.price)} less</span>
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold">View the jacket <span aria-hidden>→</span></span>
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
