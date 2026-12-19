/**
 * What /partners says about TrendXee's audience and what brands can buy. Website numbers only (no Instagram
 * figures), whatever sent the visit. Every number is a measured one with its source and date: update them from
 * Google Analytics and Search Console before a pitch, never round them up, and leave a number out rather than
 * guess it. The section hides itself when the list is empty.
 */
export type AudienceStat = { value: string; label: string; source: string };

export const AUDIENCE_STATS: readonly AudienceStat[] = [
  {
    value: "520",
    label: "people visited trendxee.com in 30 days, viewing 2,153 pages",
    source: "Google Analytics · 19 Nov – 18 Dec 2026",
  },
  {
    value: "+157%",
    label: "more visitors in the latest week than in the week before",
    source: "Google Analytics · 11–17 Dec 2026 against 4–10 Dec",
  },
  {
    value: "68",
    label: "visits sent by AI assistants such as ChatGPT, 11% of all visits",
    source: "Google Analytics · 19 Nov – 18 Dec 2026",
  },
  {
    value: "20,300",
    label: "Google search impressions, many for searches of the labels' own names",
    source: "Google Search Console · 28 days to 16 Dec 2026",
  },
  {
    value: "270+",
    label: "independent Indian labels and 48,000+ in-stock pieces on TrendXee",
    source: "TrendXee catalogue · 18 Dec 2026",
  },
];

export type Service = { title: string; body: string };

export const SERVICES: readonly Service[] = [
  {
    title: "Featured reel",
    body: "A reel on @trendxeeindia built around your pieces, in the same style our audience already watches, tagged as a paid partnership.",
  },
  {
    title: "Shoppable edit",
    body: "A page on trendxee.com with your pieces, live prices from your store and links straight to it, marked Sponsored, for a set period.",
  },
  {
    title: "Brand page spotlight",
    body: "Your new drop, story or lookbook on your TrendXee brand page, marked as partner content.",
  },
  {
    title: "Click report",
    body: "Every campaign ends with a report: views, visits, clicks to your store and the pieces people opened most. A click is not a sale, and the report says so.",
  },
];

export const PRINCIPLES: readonly string[] = [
  "Your hype score is counted from what creators post. It is never for sale.",
  "Lane order, search results and Best of winter are the same for every label, paid or not.",
  "Your free listing stays free.",
  "Every paid placement is marked Sponsored or Paid partnership, on the page and on each card.",
  "Shoppers buy on your own store. We never take orders or payments.",
];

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
