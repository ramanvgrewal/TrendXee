# TrendXee mobile app: API contract

Appendix to [`SPEC.md`](SPEC.md). It records every API call the website makes, its parameters, the response
types copied verbatim from `trendzy-front/src`, the logic the app must port exactly, and what the live API
returned on 2026-12-07. Paths are relative to `trendzy-front/` unless they start with `trendzy-`.

---

## 1. Hosts, headers, timeouts

| | Value | Source |
|---|---|---|
| Catalogue API | `https://api.trendxee.com` (`VITE_API_BASE_URL`; the production default) | `src/lib/api.ts:4-15` |
| Business API (auth, contact, click counting) | `https://auth.trendxee.com` (`VITE_BUSINESS_API_BASE_URL`) | `src/lib/api.ts:17-18` |
| Headers | `Content-Type: application/json` on `apiFetch`/`businessApiFetch`; edit feeds send none | `api.ts:30-52`, `edit.ts:100` |
| Credentials | `include` (cookies) on `apiFetch`/`businessApiFetch`; not on edit feeds or search | `api.ts:42,50` |
| Edit feed timeout | 8 s (`EDIT_TIMEOUT_MS`), a non-2xx throws `CatalogRequestError(status)` | `edit.ts:90-107` |
| Brand page timeout | 15 s, plus one retry on a network error or status ≥ 500; 404 and timeouts are final | `edit.ts:125-138` |
| Contact timeout | 20 s | `ContactForm.tsx:23` |
| Response caching | API sends `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Content-Encoding: gzip`, no ETag or Last-Modified (nginx/1.24.0) | live headers |
| react-query on the site | `defaultStaleTime: 0`; routes set their own (home loader `staleTime 0`, brand 5 min, brands 5 min, search 5 min, reviews 60 s, directory and lane menus 10 min) | `router.tsx:22`, routes |

The app sends `Accept-Encoding: gzip` (dio default) and a `User-Agent` such as `TrendXee/1.0 (Android)`. It
sends no cookies unless `AUTH_ENABLED`.

---

## 2. Endpoints

### 2.1 Used by the app (signed out)

| Function (file:line) | Method and path | Query | Response → normalised to | Notes |
|---|---|---|---|---|
| `getSeasonEdit` (edit.ts:109) | GET `/api/v2/edit/season` | `limit` (home 18) | `{season, items[]}` → `{season: Season, items: Trend[]}` | items run through `normalizeTrend`, keeping only those with `products.underdog.imageUrl`; `season` is `"SUMMER"` only if exactly that, else `"WINTER"` |
| `getHeatIndex` (edit.ts:117) | GET `/api/v2/edit/heat` | `limit` (home 80) | `{brands[], hasHistory}` → `{brands: HeatBrand[], hasHistory}` | drops rows without `brand` |
| `getDrops` (edit.ts:238) | GET `/api/v2/edit/drops` | `days=21&limit=14&perBrand=1` | `{days, readAt, items[]}` → `{items: Drop[], days, readAt?}` | each item `normalizeProduct({...raw, brandName: raw.brand})`; kept only with `imageUrl` and `shopUrl`; `days` defaults to 21 |
| `getBrandDirectory` (edit.ts:280) | GET `/api/v2/edit/brands` | | `{total, brands[]}` → `{total, brands: DirectoryBrand[]}` | `total` falls back to `brands.length` |
| `getLaneSummary` (edit.ts:301) | GET `/api/v2/edit/lanes` | | `[{category, brands, pieces, top[], imageUrl}]` → `LaneSummary[]` | `id = category.toLowerCase()` |
| `getLaneBrands` (edit.ts:406) | GET `/api/v2/edit/lane` | `category={laneId}` | `{category, totalBrands, totalProducts, brands[]}` → `LaneLabels` | keeps brands with `count > 0`; image lists filtered to `http(s)` strings |
| `getBrandPage` (edit.ts:128) | GET `/api/v2/edit/brand` | `name={encodeURIComponent}` | `BrandPageData` | groups' `pick`/`products` normalised, groups without a pick or products dropped, then `mergeBrandGroups`; `seasonPick` normalised with `trendId` and `subcategory` |
| `fetchMakers` (search.ts:39) | GET `/api/v2/search/brands` | `q`, `audience` (ALL/MEN/WOMEN), `offset`, `limit`, `perBrand`, optional `brand` | `MakersPage` | `ready === false` throws `SearchWarmingUp`; brands without a pieces array dropped; a piece is kept only when it has **both** `shopUrl` and `imageUrl` |
| page / preview / one brand | | page: `limit=20&perBrand=12`; preview: `offset=0&limit=5&perBrand=4`; Show all: `offset=0&limit=1&perBrand=400&brand=` | | `search.ts:71-109` |
| `getTrend` (api.ts:184) | GET `/api/v2/trends/{id}` | | `Trend` via `normalizeTrend` | the product view for `?trend=` |
| `brandReviewsQuery` (reviews.ts:46) | GET `/api/brands/{encodeURIComponent(name)}/reviews` | | `BrandReviewSummary` | 401 → `ReviewError("signed-out")`; signed out today it returns 200 with `mine: null` |
| `ContactForm` (ContactForm.tsx:23) | POST business `/api/contact` | body `{email, message, companyWebsite}` | 2xx sent / 429 rate limited | `companyWebsite` is a honeypot: always send `""` |
| `trackProductClick` (useTrendActions.ts:64) | POST business `/api/analytics/click` (credentials included, `keepalive`) | body `{trendId, source, url}` | ignored | `url` = the raw stored `shopUrl`, **not** the UTM-tagged link that opens; `trendId` = the trend id, or `brand:{label}` (max 100 chars) for catalogue pieces (`ProductView.tsx:317`); `source` = section name (≤ 50 chars), e.g. `winter_edit`, `just_dropped`, `brand_page`, `brand_page_lane`, `brand_page_hero`, `more_from_label`, `search`, `shared_link` |

### 2.2 Signed in only (behind `AUTH_ENABLED`)

| Function | Method and path | Body |
|---|---|---|
| `currentUserQuery` (user.ts:18) | GET business `/api/users/me` | |
| logout (SiteHeader.tsx:65) | POST business `/api/auth/logout` | |
| `getArchivedTrends` (archiveApi.ts:22) | GET `/api/v2/archive/trends` → `[{id, trendSnapshot: Trend}]` | |
| `archiveTrend` / `unarchiveTrend` | POST / DELETE `/api/v2/archive/trends/{trendId}` | |
| `getArchiveStatus` | GET `/api/v2/archive/trends/{trendId}/status` → boolean | |
| `saveBrandReview` (reviews.ts:55) | POST `/api/brands/{name}/reviews` | `{rating, comment?, authorName?}` (stars required; `comment: ""` removes the written review) |
| `deleteMyBrandReview` | DELETE `/api/brands/{name}/reviews/mine` | |

### 2.3 Not used by the app

- `/api/v2/featured/today` (only Today's fit, hidden; live returns 204)
- `rateTrendProduct`, `getBrandComments`, `addBrandComment` (no callers on the site)
- admin `PATCH/DELETE /api/v2/trends/{id}…`, `PUT/DELETE /api/v2/featured/{date}`
- `normalizeTrendList`
- **Never** `GET /api/v2/trends` without an id or category.

---

## 3. Types (verbatim from the website)

### 3.1 `src/lib/mock-data.ts` (types only; the lane artwork below them is static copy)

```ts
// mock-data.ts:4-21
export interface Aesthetic {
  id: string;
  name: string;
  description: string;
  signalCount: number;
  trendScore: number;
  brandInstagramHandle?: string;
  trendScoreUpdatedAt?: string | number;
  brandHypeSignals?: {
    followers?: number;
    engagementRate?: number;
    postsPerWeek?: number;
  };
  colorPalette: string[];
  heroImage: string;
  vibeTags: string[];
  underdogRotation?: { brand: string; title: string; image: string }[];
}

// mock-data.ts:23-34
export interface ProductMatch {
  brandName: string;
  title: string;
  price: number;
  originalPrice?: number;
  priceType?: string;
  currency: string;
  imageUrl: string;
  imageUrls?: string[];
  shopUrl: string;
  audience?: ProductAudience;
}

// mock-data.ts:36-44
export interface BrandProducts {
  underdog?: ProductMatch;
}

export interface SignalProduct extends BrandProducts {
  signalId: string;
  authorUsername: string;
  queryUsed: string;
}

// mock-data.ts:46-81
export interface Trend {
  id: string;
  name: string;
  aestheticId: string;
  trendScore: number;
  brandInstagramHandle?: string;
  trendScoreUpdatedAt?: string | number;
  brandHypeSignals?: {
    followers?: number;
    engagementRate?: number;
    postsPerWeek?: number;
    /** 2 when the score comes from creator buzz; the fields below are set then. */
    scoreVersion?: number;
    creators7?: number;
    posts7?: number;
    engagement7?: number;
    buzzEstimated?: boolean;
  };
  vibeTags: string[];
  aiSummary: string;
  whyTrending: string[];
  indiaRelevant: boolean;
  totalSignals: number;
  supportingSignals: string[];
  enrichmentStatus: "PENDING" | "IN_PROGRESS" | "COMPLETED";
  products: BrandProducts;
  signalProducts: SignalProduct[];
  estimatedPrice: number;
  lastUpdatedAt: string;
  active: boolean;
  underdogRating?: number;
  ratingSignals?: Record<string, any>;
  userRatingAverage?: number;
  userRatingCount?: number;
  subcategory?: string;
}
```

**Lanes** (`mock-data.ts:183-186`) = `taxonomy.json` keys in file order, using the name from `taxonomy.json` and
the description from `laneArtwork`:

| id | name | description |
|---|---|---|
| tees | T-Shirts | Graphic, anime, basic, polo and acid-wash T-shirts. |
| outerwear | Outerwear | Varsity, bomber, denim and racing jackets, plus hoodies and sweatshirts, puffers and knitwear. |
| jeans | Jeans | Baggy denim leads the way, with relaxed and straight, wide-leg, bootcut, flared and cargo fits. |
| bottoms | Bottoms | Cargo and parachute pants, joggers and sweatpants, shorts and jorts, and Korean pleated trousers. |
| sportswear | Sportswear | Sports jerseys, gym and training wear, tracksuits and track pants. |
| caps | Caps & Accessories | Caps and headwear, jewellery, sunglasses, bags and slings, and watches. |
| shirts | Shirts | Linen, printed and Cuban-collar shirts, plus overshirts and flannels. |
| sneakers | Sneakers | Sneakers from independent Indian brands. |

`vibeTags` (lane cards when there is no brand photo) are also in `laneArtwork`. The anime entry exists in
`laneArtwork` but not in `taxonomy.json`, so it is not a lane.

### 3.2 `src/lib/audience.ts`

```ts
// audience.ts:1-8
export type ProductAudience = "MEN" | "WOMEN" | "UNISEX";
export type AudienceFilter = "ALL" | "MEN" | "WOMEN";

export const AUDIENCE_OPTIONS: { value: AudienceFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "MEN", label: "Men" },
  { value: "WOMEN", label: "Women" },
];

// audience.ts:38-39
/** Who a label's pieces that state no audience are for: those it names elsewhere, or both when it names both or neither. */
export type LabelFit = { men: boolean; women: boolean };
```

### 3.3 `src/lib/edit.ts`

```ts
// edit.ts:6-23
export type Season = "WINTER" | "SUMMER";

export type HeatBrand = {
  brand: string;
  handle?: string;
  followers?: number;
  postsPerWeek?: number;
  engagementRate?: number;
  daysSinceLastPost?: number;
  /** Creators who posted about the label in the last 7 days (hype scored from creator buzz). */
  creators7?: number;
  score?: number;
  pieces?: number;
  imageUrl?: string;
  pickTitle?: string;
  /** Products in the brand's store catalogue. */
  catalogCount?: number;
};

// edit.ts:25-33
export type BrandGroup = {
  /** Null for categories that come only from the brand's store catalogue. */
  trendId: string | null;
  category: string;
  subcategory: string;
  trendScore?: number;
  pick: ProductMatch;
  products: ProductMatch[];
};

// edit.ts:35-44
/** A creator's post about a label, from its creator-buzz week. */
export type CreatorPost = {
  url: string;
  author: string;
  likes?: number | null;
  comments?: number;
  plays?: number | null;
  takenAt?: number;
  reel?: boolean;
};

// edit.ts:46-69
export type BrandSignals = {
  followers?: number;
  postsPerWeek?: number;
  engagementRate?: number;
  daysSinceLastPost?: number;
  trendScore?: number;
  /** 2 when the hype score comes from creator buzz; the fields below are set then. */
  scoreVersion?: number;
  creators7?: number;
  posts7?: number;
  reels7?: number;
  collabs7?: number;
  engagement7?: number;
  views7?: number;
  /** This week's creator posts against the weekly average of the 3 weeks before (1 = steady). */
  momentum?: number | null;
  /** The week was scaled up from a shorter read of a busy label's posts. */
  buzzEstimated?: boolean;
  buzzCollectedAt?: number;
  topCreatorPosts?: CreatorPost[];
  /** Likes + comments per post on the label's own page, from its profile read. */
  engagementPerPost?: number;
  ownPostPoints?: number;
};

// edit.ts:71-87
export type BrandPageData = {
  brand: string;
  handle?: string;
  signals?: BrandSignals;
  score?: number;
  season: Season;
  seasonPick?: (ProductMatch & { trendId: string; subcategory: string }) | null;
  groups: BrandGroup[];
  /** When the brand's own store was last read, and how many products it listed. */
  catalogueFetchedAt?: string;
  storeTotal?: number;
  /** How many products the label's whole store marks for men, women and unisex (not only the ones listed). */
  storeAudience?: { MEN?: number; WOMEN?: number; UNISEX?: number };
  /** Shopper star rating of the brand (1-5) and how many shoppers gave one. */
  ratingAverage?: number;
  ratingCount?: number;
};

// edit.ts:187-190
/** A brand page product with its store's own category ("Shirts", "Cargo Pants"), as the brand endpoint tags it. */
export type StoreProduct = ProductMatch & { type?: string };
export type ShelfItem = { product: StoreProduct; category: string; subcategory: string; isPick: boolean };
export type Shelf = { label: string; items: ShelfItem[] };

// edit.ts:235-236
/** A product a label published on its own store recently. */
export type Drop = ProductMatch & { brand: string; publishedAt: string; category?: string; subcategory?: string };

// edit.ts:249-268
export type DirectoryBrand = {
  brand: string;
  handle?: string;
  followers?: number;
  score?: number;
  cards?: number;
  pieces?: number;
  imageUrl?: string;
  ratingAverage?: number;
  ratingCount?: number;
  /** Place in the heat index (independent labels that post, as in the lineup); none for the rest. */
  hypeRank?: number | null;
  /** Pieces for Men and for Women (unisex ones count for both). */
  men?: number;
  women?: number;
  /** Which audiences the label's store marks its pieces for; null when it marks neither. */
  names?: LabelNames;
};

export type LabelNames = "MEN" | "WOMEN" | "BOTH" | null;

/** Shown under a Men / Women filter on label lists. */
export const MARKING_NOTE = "Labels whose stores don't mark pieces as men's or women's show under both, after the rest.";

// edit.ts:298-299
/** One lane with how many labels and pieces it holds, and its top labels by hype. */
export type LaneSummary = { id: string; brands: number; pieces: number; top: string[]; imageUrl?: string };

// edit.ts:377-400
/** A label with pieces in one lane. */
export type LaneLabel = {
  brand: string;
  handle?: string;
  followers?: number;
  score?: number;
  /** Pieces in this lane, counted the way the label's brand page lists them. */
  count: number;
  /** How many styles (brand page tabs) those pieces fall into. */
  styles: number;
  subcategories: { name: string; count: number }[];
  images: string[];
  ratingAverage?: number;
  ratingCount?: number;
  /** Of `count`, the pieces for Men and for Women (unisex ones count for both), with photos of those when they differ. */
  men?: number;
  women?: number;
  menImages?: string[];
  womenImages?: string[];
  /** Which audiences the label's store marks its pieces for; null when it marks neither. */
  names?: LabelNames;
};

export type LaneLabels = { totalBrands: number; totalProducts: number; brands: LaneLabel[] };
```

### 3.4 `src/lib/search.ts`

```ts
// search.ts:4-9
export const MAX_QUERY_LENGTH = 80;
const MIN_QUERY_LENGTH = 2;
/** Brands per page of results; the search box preview shows fewer. */
export const BRANDS_PER_PAGE = 20;
/** Pieces each brand shows at first; "Show all" loads the rest. */
export const PIECES_PER_BRAND = 12;

// search.ts:21-34
/** A piece from a label's own store that matches the search, with where TrendXee files it. */
export type MakerPiece = {
  title: string;
  imageUrl: string;
  shopUrl: string;
  price?: number;
  currency?: string;
  category?: string;
  subcategory?: string;
};
/** A label whose store sells matching pieces: its hype score, how many match, and a few of them. */
export type Maker = { brand: string; score?: number; count: number; pieces: MakerPiece[] };
/** relaxed: no piece had every word, so these match all but one. audience: the fit used (a query's "men" sets it). */
export type MakersPage = { totalPieces: number; totalBrands: number; offset: number; brands: Maker[]; relaxed: boolean; audience: AudienceFilter };
```

### 3.5 `src/lib/reviews.ts`

```ts
// reviews.ts:7-28
export type BrandReviewItem = {
  id: string;
  /** The reviewer's stars, when they rated (older written reviews may have none). */
  rating?: number | null;
  comment: string;
  authorName?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  mine?: boolean;
};

export type BrandReviewSummary = {
  brand: string;
  average: number | null;
  count: number;
  /** How many shoppers gave 5, 4, 3, 2 and 1 stars. */
  spread: Record<"5" | "4" | "3" | "2" | "1", number>;
  reviewCount: number;
  reviews: BrandReviewItem[];
  /** The signed-in shopper's own rating and review, if any. */
  mine: { rating?: number | null; comment?: string } | null;
};
```

### 3.6 Others

```ts
// user.ts:4-11
export type CurrentUser = {
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
  role?: string;
  [key: string]: unknown;
};

// lanes.ts:5-23 (lane card slides; trending-streetwear builds these from lane labels)
export type RotationItem = {
  /** Trend id (for click tracking). */
  id: string;
  brand: string;
  title: string;
  image: string;
  imageUrls?: string[];
  shopUrl: string;
  category?: string;
  trendName: string;
  /** First sentence or two of the AI summary. */
  summary: string;
  score: number;
  price?: number;
  originalPrice?: number;
  currency?: string;
  subcategory?: string;
  audience?: ProductAudience;
};

// product-view.ts:25-27
/** A product from a label's own store, with the label and where TrendXee files it. */
export type Piece = { product: ProductMatch; brand: string; category?: string; subcategory?: string };
export type ProductSearch = { trend?: string; piece?: string; by?: string };

// content/journal.ts:1-23 (bundled content, not API)
export type JournalSection = {
  id: string;
  title: string;
  paragraphs: string[];
  tips?: string[];
};

export type JournalArticle = {
  slug: string;
  title: string;
  seoTitle: string;
  excerpt: string;
  category: "Field notes" | "Style guide" | "Behind the board";
  publishedAt: string;
  author: string;
  cover: "discovery" | "denim" | "layers";
  coverLine: string;
  introduction: string;
  sections: JournalSection[];
  lane: string;
  laneLabel: string;
  relatedLanes?: string[];
};
```

### 3.7 Dart models

Use `json_serializable` with the same field names (JSON keys are identical to the TS names).

| Dart class | From | Notes |
|---|---|---|
| `enum Season {winter, summer}` | `Season` | parse: `"SUMMER"` → summer, anything else → winter |
| `enum ProductAudience {men, women, unisex}`, `enum AudienceFilter {all, men, women}`, `enum LabelNames {men, women, both}` (nullable) | audience.ts, edit.ts | `statedAudience`: case-insensitive trim; unknown → null |
| `ProductMatch` | ProductMatch | `price`, `currency`, `imageUrl`, `shopUrl`, `brandName` default safely (`brandName` is absent on brand page products); add the live extras `available` (bool?) and `type` (String?) as optional fields; `originalPrice` is nullable |
| `Trend`, `BrandHypeSignals`, `BrandProducts`, `SignalProduct` | Trend | built only through a ported `normalizeTrend` (section 4) |
| `HeatBrand`, `DirectoryBrand`, `LaneSummary`, `LaneLabel`, `LaneLabels`, `Drop` | edit.ts | every optional number is `double?`/`int?`; nulls are seen live (section 5.2) |
| `BrandPageData`, `BrandSignals`, `CreatorPost`, `BrandGroup`, `StoreAudience`, `Shelf`, `ShelfItem` | edit.ts | `seasonPick` is a `ProductMatch` plus `trendId` and `subcategory` |
| `MakerPiece`, `Maker`, `MakersPage` | search.ts | add `ready` (bool) and `query` (String) from the live response |
| `BrandReviewItem`, `BrandReviewSummary` | reviews.ts | `spread` = `Map<String,int>` |
| `CurrentUser` | user.ts | auth only |
| `Lane` (static), `JournalArticle`, `JournalSection` (static) | mock-data.ts, journal.ts | Dart constants, not JSON |

Numbers: the API returns doubles for scores and rates and ints for counts. Parse every number as `num` and
convert, because JSON does not distinguish them reliably.

---

## 4. Logic to port exactly

Each item gives the source and the behaviour, with examples. Unit tests must cover every row.

### 4.1 Normalisers (`src/lib/api.ts`, `src/lib/edit.ts`)

- **`normalizeTrend(raw)`** (api.ts:68-106)
  - `products` = `normalizeBrandProducts(raw.products ?? raw.signalProducts)`. The live season items have no
    `products`, only `signalProducts` as **one object**.
  - `signalProducts` = an array (one object is wrapped) of `{underdog: normalizeProduct, signalId,
    authorUsername, queryUsed}`.
  - `aestheticId` = `(raw.aestheticId ?? raw.category)` trimmed and lowercased.
  - `name` = `products.underdog.title` trimmed, or `trendName`, or `name`, or `"Untitled trend"`.
  - `trendScore` = `Number(raw.trendScore)`, but **0 unless `brandHypeSignals.followers > 0`**.
  - `vibeTags`/`whyTrending` default to `[]`; `aiSummary` to `""`; `indiaRelevant` is a bool;
    `totalSignals` defaults to 0; `supportingSignals = raw.supportingSignals ?? raw.supportingSignalIds ?? []`.
  - `enrichmentStatus` defaults to `"COMPLETED"`, `active` to true; `estimatedPrice` is a number.
- **`normalizeProduct(raw)`** (api.ts:141-161). Candidates are `[imageUrl, ...imageUrls]` that are trimmed,
  non-empty, given `https:` when protocol-relative, and must be `http(s)`. They are de-duplicated by
  `imageIdentity`, keeping the highest `imageResolutionRank` at the first position.
  - **imageIdentity:** Wix `static.wixstatic.com/media/{asset}` → `wix:{asset}`. Shopify
    `/cdn/shop/(files|products)/…` or `cdn.shopify(cdn).(com|net)/s/files/a/b/c/d/(files|products)/…` → file
    name without a size suffix (`_800x`, `_grande`, …) plus `?v=`.
  - **imageResolutionRank:**
    - Wix: the smaller of `w_` and `h_` in `/v1/(fit|fill)/w_,h_`; a Wix URL without them ranks ∞.
    - Shopify: the `width=` param, else the `_NNNx` suffix, else 1 for any named size (pico, icon, thumb,
      small, compact, medium, large, grande), otherwise ∞.
    - Other hosts: 0.
  - Output: `imageUrl = imageUrls[0] ?? ""`, `audience = statedAudience(raw.audience)`.
- **`mergeBrandGroups`** (edit.ts:168-185): walks groups in order and drops products whose `productKeyOf(shopUrl)`
  was already seen. Groups that are then empty are skipped. Groups merge on the key
  `${category.toUpperCase()}|${subcategory.toLowerCase()}`. A new group's `pick` = its first remaining product;
  a merged group keeps the first group's pick and `trendId`, and appends the products.
- **`productKeyOf(url)`** (edit.ts:149-162): lowercased host without `www.`, plus the URI-decoded lowercased path
  without a trailing slash, cut from `/products/` when present.
  Example: `https://www.Comet.com/products/Aeon-Sundrop/` → `comet.com/products/aeon-sundrop`. An invalid URL is
  returned as is.
- **`storeShelves(groups)`** (edit.ts:198-213): one shelf per `subcategory` (case-insensitive), falling back to
  the product `type`; unlabeled products are skipped. `isPick = index == 0 && group.trendId != null`. Picks
  come first in each shelf; shelves are sorted by size descending, then label A–Z.
- **`getLaneBrands`** (edit.ts:406-422): `men`/`women` become numbers when present (else null); `menImages` and
  `womenImages` are filtered photo lists.

### 4.2 Formatting

| Function | Rule | Examples |
|---|---|---|
| `compactCount(n)` edit.ts:216 | null/≤0/NaN → null; ≥1M → one decimal + "M"; ≥1K → K with one decimal (none from 100K); else round; trailing ".0" removed | 66269 → "66.3K"; 1418636 → "1.4M"; 145000 → "145K"; 999 → "999"; 0 → null |
| `formatPrice(p, cur)` format.ts:2 | null/≤0 → null; currency INR, RS, RS., RUPEES, ₹ (and its mojibake forms) → "₹", else the currency text; `round(p)` with Indian grouping | (2799,"INR") → "₹2,799"; (125000,"INR") → "₹1,25,000"; (49.5,"USD") → "USD50" |
| `discountPercent(p, o)` format.ts:11 | only when `o > p`; `round((o−p)/o×100)`, shown if ≥ 5 | (1499, 1999) → 25; (980, 1000) → null |
| `laneLabel(name)` format.ts:18 | ALL CAPS → First letter + lower case; otherwise as is | "TEES" → "Tees"; "Caps & Accessories" stays |
| `isShoeCategory(c)` format.ts:32 | SHOES, SNEAKERS, SNEAKER, "SNEAKER & SPORTS", "SNEAKERS & SPORTS", SNEAKER_SPORTS, SNEAKERS_AND_SPORTS (trim, upper) | |
| `seasonLabel(season, now)` edit.ts:224 | India time; WINTER in Jan–Feb uses last year | Dec 2026 → "Winter '26"; Feb 2027 → "Winter '26"; SUMMER Jun 2027 → "Summer '27" |
| `timeAgo(iso, now)` edit.ts:322 | days = floor((now−then)/86.4M); ≤0 "today", 1 "yesterday", <14 "N days ago", else "N weeks ago" (floor of days/7); a bad date gives "" | |
| `shortDate(iso)` edit.ts:333 | `en-IN` day and short month, IST | "29 Nov" |
| `reviewDate(v)` reviews.ts:72 | `en-IN` day, short month, year (device zone) | "29 Nov 2026" |
| `journalDate(d)` journal.ts:186 | `en-IN` day, short month, year, IST at 00:00+05:30 | "27 Oct 2026" |
| `ratingWords(avg, n)` reviews.ts:85 | `Rated {avg.toFixed(1)} out of 5 by {n} shopper(s)` | |
| `reviewerName(name)` reviews.ts:64 | `<>` removed, split on whitespace; one word → that word (≤ 40 chars); else "First L." | "Raman Grewal" → "Raman G." |
| `laneNoun` / `lanePlural` / `laneCount` edit.ts:347-370 | table at edit.ts:347-357; `laneCount` = Indian-grouped n plus "piece" when n = 1, else the plural | ("jeans",158) → "158 jeans"; ("outerwear",3) → "3 outerwear pieces"; ("caps",1) → "1 piece" |
| `namesTheLane(lane, style)` edit.ts:373 | `style.trim().toLowerCase() == laneNoun(lane)` | ("sneakers","Sneakers") → true |
| `laneCategories(id)` edit.ts:340-344 | tees → [TEES, POLOS]; caps → [CAPS, ACCESSORIES]; others → [ID] | |
| `readingMinutes(a)` journal.ts:181 | words(intro + titles + paragraphs + tips) ÷ 200, rounded up, at least 1 | |
| Number grouping | every `toLocaleString("en-IN")` uses Indian grouping (`NumberFormat('#,##,##0','en_IN')`) | 13700 → "13,700"; 125000 → "1,25,000" |

### 4.3 Ranking, audience and search

| Function | Rule |
|---|---|
| `byHype(list)` edit.ts:294 | `score` descending (missing = 0), then brand A–Z, case-insensitive |
| `markedFirst(list, a)` edit.ts:274 | ALL → unchanged; else labels whose `names == a` or `BOTH` first, the rest after, order otherwise kept |
| `statedAudience(v)` audience.ts:11 | trimmed upper MEN/WOMEN/UNISEX, else null |
| `normalizeAudienceFilter(v)` audience.ts:21 | MEN/WOMEN, else ALL |
| `labelFit(audiences, store)` audience.ts:45 | men = `store.MEN > 0` or any piece states MEN; women likewise; if men == women → both true |
| `fitsAudience(v, filter, fit)` audience.ts:60 | ALL → true; a piece that states nothing → `fit.men` / `fit.women`; else `audience == filter` or UNISEX |
| `audiencePossessive(f)` audience.ts:68 | MEN → "men's", WOMEN → "women's", else "" |
| `forAudience(groups, a, fit)` brand.$name.tsx:146 | filter products by `fitsAudience`; drop empty groups; `trendId` kept only if the first product is unchanged |
| brand counts brand.$name.tsx:213-217 | the switch shows if `MEN < ALL or WOMEN < ALL`; a fit with 0 pieces falls back to ALL |
| `normalizeSearchQuery(v)` search.ts:12 | string or number → collapse whitespace, trim, cut to 80, trim |
| `isSearchable(q)` | length ≥ 2 |
| retry search.ts:59-65 | `SearchWarmingUp` or 503 → retry while failures < 30, delay 6 s; else failures < 2 and not 4xx, delay `min(1000·2^failures, 6000)` |
| next page search.ts:76 | `next = offset + brands.length`, while `brands.length > 0 && next < totalBrands` |
| `leadingSubcategory(pieces)` BrandResults.tsx:16 | the most common subcategory if its count × 2 ≥ pieces.length |
| `hypeLabel(score)` BrandResults.tsx:25 | "Hype {round(score)}" when > 0 |
| `momentumLabel(m)` brand.$name.tsx:64 | ≥ 1.15 → "{round((m−1)×100)}% more creator posts than the weeks before"; ≤ 0.87 → "{round((1−m)×100)}% fewer creator posts than the weeks before"; else "As many creator posts as the weeks before" |
| `postedLabel(days)` brand.$name.tsx:57 | ≤ 1 → "Posted within a day of our last refresh"; else "Last post {d} days before our last refresh" |
| HeatBoard filter HeatBoard.tsx:16 | `followers != null && followers <= 50000`, first 12, shown when ≥ 5 |
| `morePieces` ProductView.tsx:705 | all pieces with photos except the current one, same-category groups first, first 6 |
| `INTERNAL_NOTE` ProductView.tsx:620 | `/\bcriteria\b|\bselected for\b/i` hides those reasons and summary; the summary is also hidden when it equals a reason once lowercased and reduced to `[a-z0-9 ]` |

### 4.4 Links, dates, seasons

- **`retailerHref(shopUrl, campaign)`** (outbound.ts:6-23):
  - null or empty → "#"; a non-http(s) or invalid URL is returned unchanged
  - if any query key starts with `utm_` the URL is kept
  - else set `utm_source=trendxee`, `utm_medium=referral`, `utm_campaign={campaign}` (default
    `product_discovery`)
  - The stored `shopUrl` is never changed (it is the product identity).
- **`cdnSizedSource(src, w)`** (image-url.ts:9-18): only `https://cdn.shopify.com` without credentials or a port,
  not `.svg`; sets `width` to the first of `[160,320,640,960,1440,1920]` that is ≥ w (else 1920).
- **Deep-link aliases** (`permanentRedirect`, redirects.ts:43-69): section 5.3 of the spec. Port the alias table and
  `SUBCATEGORY_MOVES`; the web-only host rewrite is not needed.
- **`indiaDateKey(now)`** (daily-board.ts:5) = ISO date of `now + 5h30m`. **`untilNextIndiaDay`** = ms until
  the next India midnight. Home uses them to refresh when the India date changes.
- **`isSnowSeason(now)`** (snow-season.ts:8): India date 15 Nov–30 Nov, all of December, January and February.
  The saved setting is `trendxee-snow` = "off" to hide (on by default).
- `dailyOrder` (daily-board.ts:17) is used only by the hidden Today's fit: do not port it yet.

---

## 5. Live API (2026-12-07)

About 17 GET requests from the user's network, no cookies, sequential. Sizes are bytes. "gzip" is the transfer
size with `--compressed`; "raw" is the decoded body.

### 5.1 Measurements

| Request | Status | gzip | raw | Time |
|---|---|---|---|---|
| `/api/v2/edit/lanes` | 200 | 598 | 1,726 | 0.42 s |
| `/api/v2/edit/season?limit=18` | 200 | 18,091 | 94,711 | 0.36 s |
| `/api/v2/edit/heat?limit=80` | 200 | 7,847 | 27,882 | 0.27 s |
| `/api/v2/edit/drops?days=21&limit=14&perBrand=1` | 200 | 3,050 | 12,102 | 0.29 s |
| `/api/v2/edit/brands` | 200 | 19,925 | 76,806 | 0.35 s |
| `/api/v2/edit/brand?name=Muvazo` (most pieces, 728) | 200 | 40,149 | 285,958 | **8.17 s** (cold) |
| `/api/v2/edit/brand?name=Comet` | 200 | 9,931 | 60,705 | 0.32 s |
| `/api/v2/edit/lane?category=jeans` | 200 | 13,356 | 60,002 | 0.33 s |
| `/api/v2/edit/lane?category=tees` | 200 | 35,649 | 172,046 | 0.37 s |
| `/api/v2/search/brands?q=baggy jeans&audience=ALL&offset=0&limit=20&perBrand=12` | 200 | 9,246 | 61,798 | 0.36 s |
| `/api/v2/search/brands?q=cargo pants for men&…` | 200 | 8,430 | 57,704 | 0.30 s |
| `/api/v2/search/brands?q=hoodie&…&limit=1&perBrand=400&brand=Comet` | 200 | 119 | 119 | 0.27 s |
| `/api/brands/Comet/reviews` | 200 | 124 | 124 | 0.28 s |
| `/api/brands/Comet/comments` | 200 | 34 | 2 (`[]`) | 0.75 s |
| `/api/v2/trends/6ac90bb38ae77f74daf2e82b` | 200 | 2,159 | 5,622 | 0.52 s |
| `/api/v2/archive/trends` (signed out) | **401** | 0 | 0 | 0.30 s |
| `/api/v2/featured/today` | **204** | 0 | 0 | 0.30 s |

Every 200 response was gzip-encoded with `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` and
`Vary: Origin`; none had an ETag. Home's five feeds total about 49.5 KB gzipped (213 KB raw).

### 5.2 What the JSON has that the TS types don't say

- **season items** (and `/trends/{id}`):
  - No `products`, `name` or `aestheticId`. The product is `signalProducts.underdog` (an object, not an array),
    the name is `trendName`, the lane is `category`. `normalizeTrend` covers all three.
  - Extra fields: `tier` ("RISING"), `indiaRelevanceNote`, `enrichmentQuery`, `aiBrandNames`, `currency`,
    `firstDetectedAt`, `productRefreshedAt`, `taxonomy*`, `ratingSignals{finalRating, automatedRating,
    codAvailable, …}`.
  - The underdog also carries `description`, `tags`, `productType`, `taxonomyAttributes`, `outfitProfile` and
    `audienceSource`.
  - `brandHypeSignals.engagementRate` was null in 1 of 18.
- **heat:** `engagementRate` null in 1 of 80; `creators7` null in 2 of 80 (so it falls back to "posts a week").
  `followers` ranges 145–1,419,313; `score` 68.1–99.8.
- **brands** (259 labels): an extra `pooled` and `catalogCount`. `handle` is null for 15 and `followers` for 20.
  `names` is null for 99. `hypeRank` is set for 80 (1–80). `ratingAverage` and `ratingCount` appear only for
  rated labels (2).
- **brand page:**
  - every product has `available` (bool) and `type` (the store category)
  - `originalPrice` and `audience` are often null; `seasonPick` can be null
  - `storeAudience` counts can all be 0
  - `topCreatorPosts[].plays` is null; `url` values are `https://www.instagram.com/p/…`
  - `buzzCollectedAt` and `takenAt` are Unix seconds
- **lane:** an extra root `category`. `menImages` and `womenImages` are present on only about 28 % of labels;
  `names` is null for 49 of 85.
- **drops:** `originalPrice` null 4 of 14, `audience` null 10 of 14; an extra `available`.
- **search:** extra `query` and `ready`; pieces have no `originalPrice`; the query "cargo pants for men" returned
  `audience: "MEN"` (fit words).
- **reviews:** `average` is null when there are no ratings; `mine` is null signed out.

### 5.3 Image hosts

Across all samples: `cdn.shopify.com` 4,646 URLs. About 50 more come from about 24 brand domains (for example
namelessdenim.in, myteelook.com, haanum.com), `res.cloudinary.com`, `static.wixstatic.com` and one Supabase
storage host. **No Instagram or fbcdn image URLs.** Instagram appears only as links (`topCreatorPosts[].url`
and the handles).

Fixtures for the Step 4 model tests will be saved fresh into `trendzy-mobile/test/fixtures/` at build time.
