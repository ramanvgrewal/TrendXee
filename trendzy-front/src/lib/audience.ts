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

/** A product's audience for matching: missing evidence stays unknown. */
export function normalizeProductAudience(value: unknown): ProductAudience | "UNKNOWN" {
  return statedAudience(value) ?? "UNKNOWN";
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
  const labels = { MEN: "Men", WOMEN: "Women", UNISEX: "Unisex", UNKNOWN: "Unknown" };
  return labels[audience];
}

/** "men's", "women's": for sentences such as "No women's pieces from Comet". */
export function audiencePossessive(filter: AudienceFilter) {
  return filter === "MEN" ? "men's" : filter === "WOMEN" ? "women's" : "";
}
