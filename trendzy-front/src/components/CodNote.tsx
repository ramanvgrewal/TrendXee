import { Banknote } from "lucide-react";

export function CodNote({ brand = false, compact = false }: { brand?: boolean; compact?: boolean }) {
  if (compact) return (
    <p className="flex items-center gap-1.5 text-xs leading-tight text-ink/70">
      <Banknote className="size-3.5 shrink-0 text-clay-ink" aria-hidden />
      <span aria-hidden>COD · check at checkout</span>
      <span className="sr-only">Cash on delivery {brand ? "on eligible orders" : "available"}. Confirm at the store’s checkout.</span>
    </p>
  );
  return (
    <p className="flex items-start gap-2 text-sm leading-snug text-ink/75">
      <Banknote className="mt-0.5 size-4 shrink-0 text-clay-ink" aria-hidden />
      <span><strong className="font-semibold text-ink">Cash on delivery {brand ? "on eligible orders" : "available"}</strong>
        <span className="block text-xs text-ink/65">Confirm at the store’s checkout.</span>
      </span>
    </p>
  );
}
