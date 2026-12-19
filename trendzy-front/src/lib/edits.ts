/**
 * Edits: shoppable collections that go with a TrendXee reel. Each piece is named by its label (as on TrendXee)
 * and its product key (store host + /products/handle); the page reads the label's live catalogue, so prices and
 * stock are always the store's current ones and a piece the store no longer lists is simply left out.
 *
 * Paid edits are labelled on the page and on every card ("Sponsored" or "Paid partnership"), run only between
 * their start and end dates (India time), and never change hype scores, lane order, Best of winter or search.
 * Use the brand's own photos, or ones it has authorised; never film stills or celebrity photos. A celebrity-themed
 * edit stays organic ("inspired by") and a paid edit never uses a celebrity's name.
 */
export type Sponsorship =
  | { kind: "organic" }
  | { kind: "sponsored" | "paid_partnership"; sponsor: string; startsAt: string; endsAt: string };

export type EditPiece = { brand: string; key: string };

export type Edit = {
  slug: string;
  title: string;
  description: string;
  /** Cover photo: the label's own product photo or an asset it authorised. Defaults to the first live piece. */
  coverImage?: string;
  reelUrl?: string;
  /** yyyy-mm-dd, India time. */
  publishedAt: string;
  /** Goes into utm_campaign on every store link from this edit. Lowercase letters, digits and dashes. */
  campaignId: string;
  sponsorship: Sponsorship;
  pieces: readonly EditPiece[];
};

export const EDITS: readonly Edit[] = [
  {
    slug: "racing-jackets",
    title: "Racing jackets, four ways",
    description: "Twenty-six Indian labels make a racing jacket right now. These four, from vintage pit-crew to varsity, are the ones we keep coming back to.",
    coverImage: "https://cdn.shopify.com/s/files/1/0643/0100/6953/files/IMG_0394.jpg?v=1795713460",
    reelUrl: "https://www.instagram.com/reel/DhCN5y5szPd/",
    publishedAt: "2026-12-17",
    campaignId: "edit-racing-jackets",
    sponsorship: { kind: "organic" },
    pieces: [
      { brand: "Thriftellc", key: "thriftellc.in/products/vintage-exco-racing-jacket" },
      { brand: "Vintage Drip", key: "vintagedrip.in/products/mclaren-racing-jacket-premium-printed-jacket-for-men-and-women" },
      { brand: "urbxn.co.in", key: "urbxn.co.in/products/urbxn-blackair-racing-jacket-red-white-black-motorsport-bomber" },
      { brand: "Bonkers Corner", key: "bonkerscorner.com/products/racing-division-track-jacket" },
    ],
  },
  {
    slug: "statement-jackets",
    title: "Three jackets worth a closer look",
    description: "Hand-embroidered vines, reworked denim and red streaks on washed black: three Indian jackets made to be looked at twice.",
    coverImage: "https://cdn.shopify.com/s/files/1/0269/5541/5587/files/DSC05542-Edit.jpg?v=1763118072",
    reelUrl: "https://www.instagram.com/reel/DhAt4aHwCpA/",
    publishedAt: "2026-12-16",
    campaignId: "edit-statement-jackets",
    sponsorship: { kind: "organic" },
    pieces: [
      { brand: "Farak", key: "farak.co/products/labyrinth-handmade-jacket" },
      { brand: "Toffle", key: "toffle.in/products/og-upcycled-21-jacket" },
      { brand: "kyoshistudios.in", key: "kyoshistudios.in/products/8-gates-jacket" },
    ],
  },
];

/** Today's date in India as yyyy-mm-dd: paid placements start and end on India dates. */
export function indiaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Organic edits are always live; a paid edit only from its start date to its end date, both included. */
export function isLive(edit: Edit, now = new Date()) {
  const s = edit.sponsorship;
  if (s.kind === "organic") return true;
  const today = indiaDate(now);
  return s.startsAt <= today && today <= s.endsAt;
}

export function liveEdits(now = new Date(), edits: readonly Edit[] = EDITS) {
  return edits.filter((edit) => isLive(edit, now)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function editBySlug(slug: string, now = new Date(), edits: readonly Edit[] = EDITS) {
  const edit = edits.find((e) => e.slug === slug);
  return edit && isLive(edit, now) ? edit : undefined;
}

/** The disclosure shown at the top of a paid edit and on each of its cards; null for an organic edit. */
export function sponsorLabel(edit: Edit) {
  const s = edit.sponsorship;
  if (s.kind === "organic") return null;
  return `${s.kind === "sponsored" ? "Sponsored" : "Paid partnership"} · ${s.sponsor}`;
}

export const isPaid = (edit: Edit) => edit.sponsorship.kind !== "organic";

/** The product view's "from": store links opened from an edit carry its campaign (see editAttribution). */
export const editSource = (edit: Edit) => `edit:${edit.slug}`;

/** For a product view opened from an edit: utm_campaign, utm_content and whether the link is a paid one. */
export function editAttribution(from: string | undefined, now = new Date(), edits: readonly Edit[] = EDITS) {
  if (!from?.startsWith("edit:")) return null;
  const edit = edits.find((e) => e.slug === from.slice(5));
  if (!edit) return null;
  return { campaign: edit.campaignId, content: edit.slug, paid: isPaid(edit) && isLive(edit, now) };
}

export function formatEditDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
