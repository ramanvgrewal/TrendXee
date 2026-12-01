import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { pageSeo } from "@/lib/seo";
import { Img } from "@/components/Img";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { RatingChip } from "@/components/edit/Stars";
import { useFollowPreview } from "@/components/edit/FollowPreview";
import { byHype, compactCount, getBrandDirectory, type DirectoryBrand } from "@/lib/edit";

export const Route = createFileRoute("/brands")({
  // ?order=hype opens the list highest hype first (the menus link to it).
  validateSearch: (search: Record<string, unknown>): { order?: "hype" } => (search.order === "hype" ? { order: "hype" } : {}),
  loader: () => getBrandDirectory(),
  staleTime: 5 * 60_000,
  head: () => pageSeo({
    title: "Every label on TrendXee, A to Z",
    description: "All the independent Indian fashion labels on TrendXee, with their Instagram reach and every piece we track from their stores.",
    path: "/brands",
  }),
  component: BrandsPage,
});

function letterOf(name: string) {
  const first = name.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

function BrandsPage() {
  const { total, brands } = Route.useLoaderData();
  const { order: requested } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"az" | "hype">(requested === "hype" ? "hype" : "az");
  // A second "by hype" link while already here still switches the list.
  useEffect(() => { if (requested === "hype") setOrder("hype"); }, [requested]);
  const { bind, layer } = useFollowPreview();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? brands.filter((b) => b.brand.toLowerCase().includes(q) || (b.handle ?? "").toLowerCase().includes(q)) : brands;
    return order === "hype"
      ? byHype(list)
      : [...list].sort((a, b) => a.brand.localeCompare(b.brand, "en", { sensitivity: "base" }));
  }, [brands, query, order]);

  const groups = useMemo(() => {
    if (order === "hype") return [["", shown] as const];
    const map = new Map<string, DirectoryBrand[]>();
    for (const b of shown) {
      const k = letterOf(b.brand);
      map.set(k, [...(map.get(k) ?? []), b]);
    }
    return [...map.entries()].sort(([a], [b]) => (a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b)));
  }, [shown, order]);

  return (
    <div className="px-5 pb-[clamp(4rem,8vw,7rem)] pt-[clamp(2.5rem,6vw,5rem)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <SectionTitle id="brands-heading" title="Every label on TrendXee" hindi="सारे लेबल, एक जगह">
          {total} independent Indian labels. Open one to see every piece from its own store, in the store's own categories.
        </SectionTitle>

        <div className="mt-10 flex flex-wrap items-center gap-3 border-y border-ink/15 py-4">
          <label className="flex min-h-12 min-w-[16rem] flex-1 items-center gap-3 border border-ink/25 px-4 focus-within:border-ink">
            <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-ink/60" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="9" cy="9" r="6" /><path d="M14 14l4 4" /></svg>
            <span className="sr-only">Find a label</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a label or Instagram handle"
              className="w-full bg-transparent text-[16px] outline-none placeholder:text-ink/45"
            />
          </label>
          <div role="group" aria-label="Order" className="flex">
            {([["az", "A to Z"], ["hype", "Highest hype"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={order === id}
                onClick={() => setOrder(id)}
                className={`min-h-12 border border-ink px-5 text-[15px] font-semibold first:border-r-0 ${order === id ? "bg-ink text-paper" : "hover:bg-ink/[0.05]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {order === "az" && !query && (
          <nav aria-label="Jump to letter" className="mt-6 flex flex-wrap gap-1">
            {groups.map(([letter]) => (
              <a key={letter} href={`#letter-${letter === "#" ? "num" : letter}`} className="grid size-11 place-items-center font-display text-[20px] font-bold hover:bg-ink hover:text-paper">
                {letter}
              </a>
            ))}
          </nav>
        )}

        {shown.length === 0 && (
          <p className="mt-12 text-[17px]">No label matches “{query}”. Try part of the name, or their Instagram handle.</p>
        )}

        {groups.map(([letter, list]) => (
          <section key={letter || "all"} id={letter ? `letter-${letter === "#" ? "num" : letter}` : undefined} className="mt-12 scroll-mt-24 grid gap-x-10 gap-y-4 md:grid-cols-[6rem_minmax(0,1fr)]">
            {letter && <h2 className="font-display text-[clamp(3rem,6vw,5rem)] font-extrabold leading-none tracking-[-0.05em] text-[var(--signal)]">{letter}</h2>}
            <ul className={`border-t border-ink ${letter ? "" : "md:col-span-2"}`}>
              {list.map((b) => (
                <li key={b.brand}>
                  <Link
                    to="/brand/$name"
                    params={{ name: b.brand }}
                    {...bind(b.imageUrl, b.brand)}
                    className="group/row grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-ink/15 py-3 hover:bg-ink/[0.03] sm:grid-cols-[minmax(0,1fr)_9rem_8rem_5rem]"
                  >
                    <span className="aspect-[3/4] overflow-hidden bg-cream sm:hidden">
                      <Img src={b.imageUrl} alt="" className="h-full w-full object-cover" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-[clamp(1.25rem,2vw,1.7rem)] font-bold leading-tight tracking-[-0.02em] group-hover/row:text-[var(--signal)]">{b.brand}</span>
                      <span className="flex min-w-0 items-center gap-3 text-[14px] text-ink/60">
                        {b.handle && <span className="truncate">@{b.handle}</span>}
                        <RatingChip average={b.ratingAverage} count={b.ratingCount} className="shrink-0" />
                      </span>
                    </span>
                    <span className="text-[15px] max-sm:hidden"><b className="font-semibold">{compactCount(b.followers) ?? "—"}</b> <span className="text-ink/60">followers</span></span>
                    <span className="text-right text-[15px] tabular-nums sm:text-left"><b className="font-semibold">{(b.pieces ?? 0).toLocaleString("en-IN")}</b> <span className="text-ink/60">pieces</span></span>
                    <span className="text-right text-[15px] font-semibold tabular-nums max-sm:hidden">{b.score ? b.score.toFixed(1) : "—"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {layer}
    </div>
  );
}
