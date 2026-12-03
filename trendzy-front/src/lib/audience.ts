export type ProductAudience = "MEN" | "WOMEN" | "UNISEX";
export type AudienceFilter = "ALL" | "MEN" | "WOMEN";

export const AUDIENCE_OPTIONS: { value: AudienceFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "MEN", label: "Men" },
  { value: "WOMEN", label: "Women" },
];

/** The audience a product states, or undefined when its store doesn't say. */
export function statedAudience(value: unknown): ProductAudience | undefined {
  const normalized = typeof value === "string" ? value.trim().toUpperCase() : "";
  return normalized === "MEN" || normalized === "WOMEN" || normalized === "UNISEX" ? normalized : undefined;
}

/** A product's audience for matching: one that doesn't say counts as unisex. */
export function normalizeProductAudience(value: unknown): ProductAudience {
  return statedAudience(value) ?? "UNISEX";
}

export function normalizeAudienceFilter(value: unknown): AudienceFilter {
  const audience = normalizeProductAudience(value);
  return audience === "MEN" || audience === "WOMEN" ? audience : "ALL";
}

export function matchesAudience(value: unknown, filter: AudienceFilter): boolean {
  if (filter === "ALL") return true;
  const audience = normalizeProductAudience(value);
  return audience === filter || (audience === "UNISEX" && (filter === "MEN" || filter === "WOMEN"));
}

export function audienceLabel(value: unknown): string {
  const audience = normalizeProductAudience(value);
  const labels = { MEN: "Men", WOMEN: "Women", UNISEX: "Unisex" };
  return labels[audience];
}

/** Who a label's pieces that state no audience are for: those it names elsewhere, or both when it names both or neither. */
export type LabelFit = { men: boolean; women: boolean };

/**
 * `store` counts what the label's whole store marks, beyond the pieces listed here: Littlebox marks 8 of its
 * products for women and none for men, so its unmarked pieces are women's.
 */
export function labelFit(audiences: Iterable<unknown>, store?: { MEN?: number; WOMEN?: number } | null): LabelFit {
  let men = (store?.MEN ?? 0) > 0;
  let women = (store?.WOMEN ?? 0) > 0;
  for (const value of audiences) {
    const audience = statedAudience(value);
    if (audience === "MEN") men = true;
    else if (audience === "WOMEN") women = true;
  }
  return men === women ? { men: true, women: true } : { men, women };
}

/**
 * Whether a piece shows under a filter: Men and Women each include unisex pieces; a piece that states
 * nothing goes with its label (a label that only names men's pieces is a men's label).
 */
export function fitsAudience(value: unknown, filter: AudienceFilter, fit: LabelFit): boolean {
  if (filter === "ALL") return true;
  const audience = statedAudience(value);
  if (!audience) return filter === "MEN" ? fit.men : fit.women;
  return audience === filter || audience === "UNISEX";
}

/** "men's", "women's": for sentences such as "No women's pieces from Comet". */
export function audiencePossessive(filter: AudienceFilter) {
  return filter === "MEN" ? "men's" : filter === "WOMEN" ? "women's" : "";
}
