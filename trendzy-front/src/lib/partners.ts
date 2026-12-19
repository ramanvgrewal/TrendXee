export const INTERESTS = [
  { value: "featured_reel", label: "Featured reel on Instagram" },
  { value: "sponsored_edit", label: "Sponsored edit page" },
  { value: "brand_spotlight", label: "Brand page spotlight" },
  { value: "affiliate", label: "Affiliate or discount-code partnership" },
  { value: "other", label: "Something else" },
] as const;

export const BUDGETS = [
  { value: "under_10k", label: "Under ₹10,000" },
  { value: "10k_25k", label: "₹10,000–25,000" },
  { value: "25k_50k", label: "₹25,000–50,000" },
  { value: "50k_plus", label: "Above ₹50,000" },
  { value: "not_sure", label: "Not sure yet" },
] as const;
