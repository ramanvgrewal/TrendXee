import { useEffect, useState } from "react";

/**
 * Colour palettes for "The Indian Edit". The chosen one is stored per browser
 * and applied before first paint by the script in __root.tsx.
 */
export const PALETTES = [
  { id: "cherry", label: "Mocha & Cherry", swatch: ["#2B1A14", "#F6EFE7", "#D7263D"] },
  { id: "butter", label: "Butter & Cobalt", swatch: ["#0F1A3D", "#FAF4DE", "#F7D154"] },
  { id: "wine", label: "Wine & Blush", swatch: ["#3A0A16", "#F7EEEB", "#F2A7B5"] },
  { id: "lime", label: "Olive & Lime", swatch: ["#1B2215", "#F1F0E6", "#D4F15A"] },
  { id: "ink", label: "Ink & Signal", swatch: ["#0E0E0E", "#F4F1EC", "#FF5A2A"] },
] as const;
export const DEFAULT_PALETTE = "ink";

/** Preview-only picker shown on the local dev server, to choose a palette. */
export function PaletteSwitcher() {
  const [current, setCurrent] = useState<string>(DEFAULT_PALETTE);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    setCurrent(document.documentElement.getAttribute("data-palette") || DEFAULT_PALETTE);
  }, []);
  if (!import.meta.env.DEV) return null;
  const choose = (id: string) => {
    document.documentElement.setAttribute("data-palette", id);
    try { localStorage.setItem("tx-palette", id); } catch {}
    setCurrent(id);
  };
  return (
    <div className="fixed bottom-4 left-4 z-[60] max-w-[calc(100vw-2rem)] bg-[#0e0e0e]/85 p-1.5 text-[#f4f1ec] shadow-lg backdrop-blur-md">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-8 w-full items-center justify-between gap-3 px-2 text-[10px] font-semibold uppercase tracking-[0.16em]">
        Colours (preview) <span aria-hidden>{open ? "–" : "+"}</span>
      </button>
      {open && (
        <div role="group" aria-label="Colour palette" className="mt-1 flex flex-col gap-0.5">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={current === p.id}
              onClick={() => choose(p.id)}
              className={`flex min-h-9 items-center gap-2.5 px-2 text-left text-[12px] font-medium ${current === p.id ? "bg-white/15" : "hover:bg-white/10"}`}
            >
              <span aria-hidden className="flex">
                {p.swatch.map((c) => <span key={c} className="-ml-1 size-4 rounded-full ring-1 ring-white/30 first:ml-0" style={{ background: c }} />)}
              </span>
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
