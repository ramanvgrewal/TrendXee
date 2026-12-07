# TrendXee mobile app: spec

Flutter app for Android and iOS that looks and behaves like www.trendxee.com at a phone width (390 px),
built from the website source in `trendzy-front/` and the production API. Exact types, endpoint details
and measured API responses are in [`api-contract.md`](api-contract.md). Paths below are relative to
`trendzy-front/` unless they start with `trendzy-`.

Written 2026-12-07 from the source at `main` 97ea14c and from live API calls made the same day.

---

## 1. Ground rules

- **Signed out first.** Everything works without an account. Sign-in UI ships behind `AUTH_ENABLED = false`
  (section 9).
- **No invented data.** Every product, label, count, score, price and rating comes from the live API.
  The only text the app bundles is text the website itself bundles: page copy, lane names and
  descriptions, journal articles, legal pages (section 11 lists each one).
- **Same flags as the site.** `OUTFITS_ENABLED = false` (`src/lib/features.ts:5`) hides Today's fit
  (`src/routes/index.tsx:105`) and "Pair it with" (`src/components/product/ProductView.tsx:425`).
- **Production API as it is:** `https://api.trendxee.com` (catalogue) and `https://auth.trendxee.com`
  (contact form, click counting, sign-in). No backend change without asking first.
- **No admin tools.** The product view's Admin block (`ProductView.tsx:836-979`) is website-only.
- **No tracking SDKs.** The site loads GA4 (`src/lib/google-analytics.ts`) and Sentry (`src/lib/sentry.ts`);
  the app ships neither.

---

## 2. Design tokens

The site always runs the default "ink" palette: `__root.tsx:131` sets `data-palette="ink"`, so the
cherry/butter/wine/lime palettes in `styles.css:1018-1072` are unused. Colours below are the
`oklch()` values in `styles.css` converted to sRGB. Alpha values (`ink/70` etc.) are the same colour
at that opacity.

### 2.1 Colours

| Token | Role | Light | Dark | Source |
|---|---|---|---|---|
| `paper` (= `sand`, `background`) | page | `#F3F0EA` | `#0C0B0A` | styles.css:110, 188 |
| `ink` (= `foreground`, `primary`) | text, solid buttons | `#100F0D` | `#EEEBE5` | :106, :184 |
| `raised` (= `card`, `popover`) | cards, sheets, menus | `#F8F7F3` | `#151412` | :151, :197 |
| `cream` (= `muted`, `secondary`) | image placeholders, skeleton base, bars | `#E7E2DA` | `#1B1A18` | :111, :189 |
| `deep` | footer, recessed bands | `#E3DFD7` | `#060605` | :152, :198 |
| `clay` (= `accent`, `ring`) | accent, focus ring | `#FA5F29` | `#FF723A` | :107, :185 |
| `clay-ink` | small accent text (≥4.5:1) | `#BD2900` | `#FF8B5A` | :154, :200 |
| `clay-soft` | | `#FFD2BE` | `#482B1C` | :153, :199 |
| `olive` | | `#585649` | `#8C936D` | :109, :187 |
| `success` | "Link copied" tick | `#507448` | `#80AC77` | :157, :203 |
| `warning` | | `#BD8630` | `#E1AD63` | :158, :204 |
| `destructive` | | `#B72C29` | `#D9544B` | :127, :207 |
| `muted-foreground` | | ink 62 % `#9E100F0D` | `#9EEEEBE5` | :1012, :191 |
| `border` | hairlines | ink 12 % `#1F100F0D` | `#1FEEEBE5` | :1013, :205 |
| `input` | input borders | ink 18 % `#2E100F0D` | ink 22 % `#38EEEBE5` | :1014, :206 |
| `scrim` | dark overlay on photos (both themes) | `#1E130E` | `#1E130E` | :134 |
| `on-scrim` | text on scrim | `#F5EEE0` | `#F5EEE0` | :135 |

**Night band and signal** (fixed hex, the same in both themes; `styles.css:999-1009`). These are used by the
cover, Just dropped, the hero caption, the product scrim, chips and the Hindi lines.

| Token | Hex | Use |
|---|---|---|
| `night` | `#0E0E0E` | cover and Just dropped background, brand hero caption |
| `night-ink` | `#F4F1EC` | text on night |
| `night-muted` | `#C9C3BA` | body text on night |
| `night-faint` | `#8A847B` | meta on night |
| `night-line` | `#3A3631` | dividers on night |
| `signal` | `#FF5A2A` | Hindi lines, hype chips, discount and badges, stars, lineup danda, underline links |
| `signal-soft` | `#FF7A52` | hero caption label |
| `on-signal` | `#0E0E0E` | text on signal |

Text opacities used everywhere: ink 75/70/65/60/55/50/45/25 %. The product sheet scrim is `night` at 55 %.
The ScoreDetails dialog uses `scrim` 55 % with a 3 px blur.

### 2.2 Theme

- The first run follows the system (`prefers-color-scheme`). The user's choice is stored as `trendxee-theme`
  = `light|dark` (`__root.tsx:131`, `ThemeToggle.tsx:7-16`).
- The toggle is labelled "Switch to night board" / "Switch to day board" (`ThemeToggle.tsx:129`). It shows a moon
  in light and a sun in dark. The switch is a circular reveal from the toggle, 620 ms
  `Cubic(0.4,0,0.2,1)` (`styles.css:813-832`).
- `tone-invert` (`styles.css:615-653`) is defined but only used by hidden outfit code. Skip it.

### 2.3 Typography

| Family | Weights loaded | Role | Source |
|---|---|---|---|
| **Eczar** | 400–800 (variable) | `--font-display`: every heading, numbers, the masthead, Hindi lines | `__root.tsx:106`, `styles.css:23` |
| **Mukta** | 300, 400, 500, 600, 700, 800 | `--font-body`: everything else | `__root.tsx:106`, `styles.css:24` |
| platform monospace | | `font-mono` labels (About numbers, journal cover, legal contents). JetBrains Mono is named but never loaded (`styles.css:26`). | |

- No italics. Both families lack them and the site sets `font-synthesis-style: none` (`styles.css:239`), so
  every `<em className="italic">` renders upright. The app never uses `FontStyle.italic`.
- Every `h1`–`h4` is Eczar with `letter-spacing: -0.01em` unless a class overrides it (`styles.css:242-248`).
  Tailwind's base styles make headings inherit weight, so a heading with no `font-bold` is **400**. Other elements
  have tracking 0. Where no `leading-*` class is set, the line height is the inherited **1.5**.
- The comment at `styles.css:10` names Bodoni Moda and Inter Tight. It is stale; the real fonts are Eczar and Mukta.

Phone sizes, with each `clamp()` resolved at 390 px. Height is the Flutter `height`; tracking is in em
(multiply by the font size for Flutter's `letterSpacing`).

| Style | Family | px | Wt | Height | Tracking | Used for (file:line) |
|---|---|---|---|---|---|---|
| coverTitle | Eczar | 48 | 700 | 0.90 | −0.045 | HeroRail h1 (HeroRail.tsx:31) |
| coverHindi | Eczar | 24 | 500 | 1.25 | 0 | Hindi under cover, `signal` (:36) |
| brandTitle | Eczar | 64 | 700 | 0.88 | −0.045 | brand page h1 (brand.$name.tsx:315) |
| pageTitle (`h-page`) | Eczar | 48 | 400 | 0.92 | −0.038 | lane, archive titles (styles.css:707) |
| sectionTitle | Eczar | 41.6 | 700 | 0.95 | −0.035 | SectionTitle h2 (SectionTitle.tsx:25) |
| sectionHindi | Eczar | 20 | 500 | 1.25 | 0 | SectionTitle Hindi line, `signal` (:28) |
| shopTitle | Eczar | 38.4 | 700 | 1.0 | −0.035 | brand "X from Brand" (brand.$name.tsx:354); "Shopper reviews" is the same but with height 1.5 (BrandReviews.tsx:106) |
| laneName | Eczar | 36.8 | 700 | 1.0 | −0.04 | LaneIndex rows (LaneIndex.tsx:24) |
| headliner | Eczar | 35.2 | 700 | 1.0 | −0.04 | BrandIndex top 10 (BrandIndex.tsx:40) |
| productTitle | Eczar | 32 | 700 | 0.98 | −0.035 | product view h2 (ProductView.tsx:534) |
| engineStep | Eczar | 32 | 700 | — | −0.03 | Find/Track/Rank/Shop (EngineSection.tsx:53) |
| statValue | Eczar | 25.6 | 400 | 1.5 | 0 | Instagram box numbers (brand.$name.tsx:78) |
| profileValue | Eczar | 28.8 | 400 | 1.5 | 0 | ProfileFacts numbers (brand.$name.tsx:138) |
| rowTitle | Eczar | 25.6 | 700 | 1.05 | −0.03 | lane label rows (LaneBrands.tsx:159) |
| searchBrand | Eczar | 25.6 | 700 | 1.25 | −0.02 | search brand rows (BrandResults.tsx:91) |
| storySection | Eczar | 25.6 | 700 | 1.25 | −0.02 | "Why we picked it", "More from X", "X on Instagram" |
| masthead | Eczar | 24.8 | 700 | 1.0 | −0.03 | header "Trend**X**ee", X in `signal` (SiteHeader.tsx:108) |
| rowTitleSm | Eczar | 21.6 | 700 | 1.25 | −0.02 | HeatBoard names, BrandIndex 11+ |
| cardBrand | Eczar | 19.2 | 600 | 1.25 | 0 | edit card brand (EditGallery.tsx:40) |
| dropBrand | Eczar | 17.6 | 600 | 1.25 | 0 | Just dropped rows (JustDropped.tsx:47) |
| heroCaption | Eczar | 17.6 | 400 | 1.375 | 0 | brand hero caption title (brand.$name.tsx:303) |
| reason | Eczar | 17.9 | 400 | 1.375 | 0 | "Why we picked it" reasons (ProductView.tsx:635) |
| lede | Mukta | 17 | 400 | 1.625 | 0 | SectionTitle body, ink 70 % |
| ledeSm (`lede`) | Mukta | 15.5 | 400 | 1.75 | +0.003 | lane page intro (styles.css:725) |
| body | Mukta | 15 | 400 | 1.375 | 0 | card titles, list text |
| eyebrow | Mukta | 14 | 600 | 1.35 | 0 | small labels (styles.css:697) |
| meta | Mukta | 13 | 600 | 1.45 | 0 | status lines, ink 72 % (styles.css:734) |
| tileBrand | Mukta | 13 | 600 | — | 0 | ProductTile label row |
| tileTitle | Eczar | 15 (13 small) | 400 | 1.375 | −0.01 | ProductTile title, an `h3`, 2 lines (ProductTile.tsx:70) |
| coverBody | Mukta | 16.8 | 400 | 1.625 | 0 | cover paragraph, `night-muted` (HeroRail.tsx:39) |
| price | Mukta | 15–16 | 600 | — | 0 | tabular figures; old price 14 px ink 50–55 % with strike-through |
| button lg / md / sm | Mukta | 15 / 14 / 13 | 600 | — | 0 | heights 52 / 44 / 36 (Cta.tsx:61-65) |
| small | Mukta | 13 / 12 / 11 | 400 | — | 0 | notes, footer, breadcrumbs |

**Page titles** (all Eczar, weight 400): About h1 41.6 / 1.0 / −0.035; Journal h1 56 / 0.95 / −0.05; Journal
featured h2 36.8 / 1.05 / −0.035; article h1 43.2 / 1.02 / −0.04; Contact h1 48 / 1.0 / −0.025; Streetwear h1
44.8 / 1.0 / −0.035; legal h1 41.6 / 1.0 / −0.03 with 30.4 section headings; the 404 numeral 80 / 0.85 / −0.05;
LaneCard numeral 120 (on-scrim 40 %) and title 32 / 1.05 / −0.02. Sources: `about.tsx:42`,
`journal.index.tsx:18,28`, `journal.$slug.tsx:48`, `contact.tsx:18`, `trending-streetwear.tsx:59`,
`LegalPage.tsx:16,39`, `__root.tsx:34`, `LaneCard.tsx:120,127`.

**Lineup poster** (`Lineup.tsx:8-13`): Eczar, all caps, line height 1.02, centred, by rank:
0–2 → 41.6 px w800 −0.04em; 3–11 → 30.4 px w700 −0.03em; 12–29 → 21.6 px w600 −0.02em;
30+ → 16.8 px w500 −0.01em. Names are separated by `।` in `signal` at 80 %.

### 2.4 Spacing, shape, borders, shadows

- **Gutter** 20 px on every screen (`px-5`). **Section padding** 72 px top and bottom (`py-[clamp(4.5rem,…)]`);
  the edit band 64 px; the Engine section 80 px top and 48 px bottom (`EngineSection.tsx:37`); the cover 80 px,
  minimum height `min(92 % of viewport, 896)`.
- **Page light:** the page is not a flat fill. A fixed layer behind everything (`styles.css:493-503`) has three
  radial gradients:
  - `raised` 85 % at 120 % × 70 % from the top centre (−20 %)
  - `clay` 6 % at 70 % × 55 % from the left (−10 %, 60 %)
  - `deep` 45 % at 80 % × 60 % from the bottom right

  The `page-vignette` is set to transparent (`styles.css:1075`).
- **Gaps** used: 8, 10, 12, 16, 20, 24, 40 px. Every tap target is at least 44 px (`min-h-11`).
- **Corners are square.** `@theme` maps `rounded-sm…4xl` to 1–2 px (`styles.css:15-21`); buttons, inputs and
  tiles use 0. Only the ping dot, avatars and the loupe are round. In Flutter: `BorderRadius.zero`, and 2 px
  on cards.
- **Rules:** 1 px `ink` over list sections; 1 px ink 15 % between rows; `border` token elsewhere;
  inputs and chips ink 25 %; stat cells ink 20 %.
- **Shadows** (`styles.css:83-86`): `card` 1 px ring ink 7 %; `print` 1 px ring ink 8 %; `lift` 1 px ring ink
  12 % plus `0 24 48 −32 rgba(0,0,0,.35)`; `press` 1 px ring ink 14 %.
- **Header:** 64 px, sticky, paper at 92 % with a 24 px blur. Its border is ink 10 %. After 8 px of scroll it
  becomes ink 15 % with the shadow `0 10px 30px −24px hsl(shadow-color / 0.5)`, where shadow-color is
  `28° 35% 22%` light and `25° 40% 2%` dark (`SiteHeader.tsx:72-77`, `styles.css:136,192`).
- **Skeleton** (`styles.css:796-806`): `cream` base with a `raised` 70 % band sweeping at 100°, 1.8 s
  ease-in-out, repeating.
- **Buttons** (`Cta.tsx:48-58`): primary = ink fill and paper text; outline = 1 px inset ink ring; accent = clay.
  Hero buttons on night: `night-ink` fill, or a `night-ink` outline.

---

## 3. Fonts to bundle

| File | Weights | Download | Licence |
|---|---|---|---|
| Eczar static TTFs | Regular 400, Medium 500, SemiBold 600, Bold 700, ExtraBold 800 | fonts.google.com/specimen/Eczar (zip `static/`); source github.com/google/fonts/tree/main/ofl/eczar | SIL OFL 1.1 |
| Mukta TTFs | Light 300, Regular 400, Medium 500, SemiBold 600, Bold 700, ExtraBold 800 | fonts.google.com/specimen/Mukta; github.com/google/fonts/tree/main/ofl/mukta | SIL OFL 1.1 |

- Bundle them under `assets/fonts/` with each `OFL.txt`; never fetch fonts at run time.
- Use static instances so `FontWeight` picks real weights.
- Both families include Devanagari, which the Hindi lines need.

---

## 4. Icons and images

**Icons.** Lucide icons the site uses: ChevronDown, LayoutGrid, LogOut, Mail, Bookmark, Eye, X, Check,
ArrowLeft, ArrowRight, ZoomIn, ZoomOut, Instagram, Snowflake, at 1.75–1.8 stroke. Use a Lucide Flutter
package for these.

The site's own SVGs are redrawn with `flutter_svg` from the same paths:
- the search icon, a lens over a hanger (`SearchIcon.tsx`)
- sun and moon (`ThemeToggle.tsx:65-71`)
- star (`Stars.tsx:4`)
- bookmark (`BookmarkButton.tsx:69`)
- WhatsApp and share (`ProductView.tsx:819-829`)
- arrows: ↗ and → as text glyphs; the arrow path as in `Cta.tsx:84`

**Thumbnails** (`src/lib/image-url.ts`, `src/components/Img.tsx`):
- Widths are snapped to `[160, 320, 640, 960, 1440, 1920]`.
- `cdn.shopify.com` images: set the `width` query parameter to the first step at or above the wanted width
  (`cdnSizedSource`). This covers 4,646 of about 4,700 image URLs in today's samples.
- Only `static.wixstatic.com`, `images.unsplash.com`, `images.pexels.com` and `assets.myntassets.com` go through
  the website's `/image?src=&w=` service (`IMAGE_HOSTS`). Every other host (brand domains, Cloudinary, Supabase)
  loads the original URL. If a sized URL fails, `Img` falls back to the original (`Img.tsx:74-76`).
- The app never calls `/image` (conflict 5). It loads the original URL and decodes at display size
  (`cacheWidth`).
- Widths the site asks for (`Img.tsx:42`: `width ?? (priority ? 1440 : 960)`): brand hero 1440; grid tiles,
  edit cards and product view 960; search pieces 640 (320 in the compact preview); lane rows and the cover 320.
- The app asks for the same CSS-pixel steps times the device pixel ratio, capped at 1440.
- No image host is Instagram or fbcdn. Instagram appears only in links (section 6.2).

**Image behaviour:**
- Photos fade in over 500 ms when they arrive (`Img.tsx:79`).
- A failed photo becomes a `cream` swatch, labelled with the brand in Eczar 24 at ink 30 % where the
  site passes `fallbackLabel` (`Img.tsx:56-61`).
- Product tiles are 3:4 with `cover` fit.
- **Shoes** (category SNEAKERS and its aliases, `format.ts:32-40`) use `contain` on white with 12 px
  padding (4 px when compact).
- Product view gallery 4:5; the brand hero is 416 px tall; journal covers are drawn, not photos.

---

## 5. Navigation

### 5.1 Bottom navigation

The phone header (`SiteHeader.tsx:89-163`) shows Search and Lanes on the left, the masthead in the middle,
and snow, theme and menu on the right. The menu sheet (`:392-519`) is lanes, top brands, All brands /
By hype, then Edit, Hype, Engine, About, Journal, Archive, Feedback and Instagram. The app therefore uses
five tabs:

| Tab | Content | Website source |
|---|---|---|
| **Home** | the home page | `/` |
| **Search** | search box: idle ideas, live preview, results | `SearchDialog.tsx`, `/search` |
| **Lanes** | the phone Lanes drawer as a screen: each lane, its brand count and top labels | `LanesSheet`, SiteHeader.tsx:243-272 |
| **Brands** | the A–Z directory | `/brands` |
| **More** | the rest of the menu and the footer (section 6.12) | MobileMenu, SiteFooter |

The app bar copies the header: masthead in the centre; snow toggle (in season) and theme toggle on the right;
a back arrow on pushed screens. Breadcrumbs (`Breadcrumbs.tsx`) are replaced by native back.

### 5.2 Routes

| Website | App | Notes |
|---|---|---|
| `/` | Home tab | `#edit`, `#heat`, `#lineup`, `#engine`, `#lanes`, `#brands` scroll to that section |
| `/search?q=` | Search tab, results | `q` is trimmed, single-spaced, ≤ 80 chars, searchable at ≥ 2 (`search.ts:4-19`) |
| `/lanes` | Lanes tab | the site redirects it to `/#lanes` (`lanes.tsx:5-7`) |
| `/aesthetic/:id` | Lane screen | id ∈ tees, outerwear, jeans, bottoms, sportswear, caps, shirts, sneakers; `?trend=` opens the product view |
| `/brands?order=hype` | Brands tab | |
| `/brand/:name?lane=&tab=&piece=&by=` | Brand screen | `name` is the raw label name, URL-encoded (`/brand/Littlebox%20India`) |
| any page `?trend=<id>` | Product view (pick) | `/api/v2/trends/{id}` |
| any page `?piece=<key>&by=<brand>` | Product view (piece) | found in the brand page data by `productKeyOf` |
| `/trending-streetwear` | More → Discover streetwear | the site doesn't link it from header or footer |
| `/journal`, `/journal/:slug` | More → The Journal | |
| `/about`, `/contact`, `/privacy`, `/terms` | More | |
| `/archive` | More, only when `AUTH_ENABLED` | needs sign-in |
| `/auth/callback`, `/image`, `/sitemap.xml` | none | |
| unknown | Not-found screen | copy in 6.13 |

`?audience=MEN|WOMEN` is kept from page to page (`__root.tsx:85-89`). In the app it is one global setting,
default All, saved on the device.

### 5.3 Deep links

Handle `https://www.trendxee.com/` and `https://trendxee.com/` for:
- `/brand/{name}` (with `piece`, `by`, `lane`, `tab`)
- `/search?q=`
- `/aesthetic/{id}`
- `?trend=`
- `/journal/{slug}`
- `/brands`, `/about`, `/contact`, `/privacy`, `/terms`, `/trending-streetwear`

Product links: `trend` is trimmed and at most 100 chars; `piece` at most 500 and `by` at most 120. `trend` wins
over `piece` (`product-view.ts:29-42`).

Apply the website's aliases first (`src/lib/redirects.ts`):
- `/blog` → `/journal`, and `/blog/{slug}` → `/journal/{slug}`
- on `/aesthetic/polos` and `/aesthetic/polos-and-regular`, `style=oversized|performance` becomes
  `style=polos` before the lane move
- `/aesthetic/shoes` and `/aesthetic/footwear` → `sneakers`
- `/aesthetic/accessories` → `caps`
- `/aesthetic/polos`, `/aesthetic/polos-and-regular` and `/aesthetic/upper` → `tees`
- the old subcategory moves in `SUBCATEGORY_MOVES`

Anything else opens Home. The files the website must serve are prepared in Step 3.

---

## 6. Screens

Every list screen supports pull-to-refresh. Every data screen has four states:
- **loading:** a skeleton laid out like the content
- **error:** the website's copy and a Try again button
- **offline:** the cached data under a "You're offline" bar
- **empty:** the website's empty copy

### 6.1 Home (`src/routes/index.tsx`)

The site loads five feeds in parallel and each fails on its own (`index.tsx:32-63`):
`season?limit=18`, `heat?limit=80`, `drops?days=21&limit=14&perBrand=1`, `brands`, `lanes`.
What happens when one fails or is empty:
- **season:** the cover still shows, without the contact sheet; Edit is hidden.
- **heat:** Lineup and HeatBoard are hidden.
- **drops:** Just dropped is hidden (after one refetch, below).
- **brands:** BrandIndex is hidden. The cover count line disappears (it shows only when pieces > 0). The Lineup
  link reads "Browse every label, A to Z".
- **lanes:** LaneIndex shows the static lane list without numbers (anime excluded).

If drops has fewer than 4 items it is fetched once more (`:74-81`). The board refreshes when the app returns
after 60 s or after midnight India time (`:82-95`).

Other conditional copy:
- The cover count line falls back to "{pieces} pieces from independent labels, refreshed every week." when the
  label total is 0.
- Just dropped says "{days} days" instead of "three weeks" when `days ≠ 21`.
- Edit cards report `summer_edit` as the click source in summer.

| # | Section (file) | Data | Shown when | Phone layout and copy |
|---|---|---|---|---|
| 1 | **HeroRail** (`edit/HeroRail.tsx`, `HeroBackdrop.tsx`) | season items' photos; Σ `pieces` and `total` from brands | always; the contact sheet needs ≥ 6 photos | `night` band, centred. "Indian labels,⏎before they go viral." / Hindi "वायरल होने से पहले" / "This winter’s best pieces from independent Indian labels, ranked every week by how much creators post about them." (summer: "This summer’s") / buttons "Shop the winter edit" (filled, scrolls to Edit) and "See the lineup" (outline, scrolls to Lineup) / "{pieces} pieces from {labels} independent labels, refreshed every week." Background: five black-and-white film strips of the season photos with a colour loupe (section 8). |
| 2 | **Lineup** (`edit/Lineup.tsx`) | heat `brands` (all 80, hype order) | ≥ 12 brands | Title "This winter’s lineup" / "इस सर्दी की लाइनअप" (summer "This summer’s lineup" / "इस गर्मी की लाइनअप"), centred. Body "Independent Indian labels on TrendXee this week. The bigger the name, the more buzz it has with creators right now." Poster of names (2.3); each opens Brand. Link "Browse all {total} labels, A to Z" → Brands. |
| 3 | **EditGallery** (`edit/EditGallery.tsx`) | season `items[0..11]` | ≥ 4 items | "The winter edit" / "सर्दी का एडिट" (summer "The summer edit" / "गर्मी का एडिट"). Body "One piece per label for the season, in order of the label's hype score, updated every week." A horizontal snapping row of cards 72 % of the screen wide, gap 20. Each card: rank numeral (Eczar 57.6 w800, ink with a 7 px paper outline) over a 3:4 photo, then brand, 2-line title, price and old price. Tap opens the product view (pick, `from=winter_edit`). |
| 4 | **Just dropped** (`edit/JustDropped.tsx`) | drops `items`, `days`, `readAt` | ≥ 4 items | `night` band. "Just dropped" / "अभी-अभी आया". "New pieces the labels put on their own stores in the last three weeks, newest first." plus " We check every label's store once a week, last on {29 Nov}." A pinging `signal` dot, then "{n} drops from {m} labels". Rows: 72 px 3:4 photo │ brand, 2-line title, subcategory │ price and "3 days ago". Tap opens the product view (piece, `just_dropped`). |
| 5 | **HeatBoard** (`edit/HeatBoard.tsx`) | heat brands with `followers ≤ 50 000`, first 12 | ≥ 5 rows | "Whose hype is rising" / "किसका क्रेज़ बढ़ रहा है". "Smaller independent Indian labels, under 50K followers, ranked by how many creators posted about them on Instagram this week, the likes and comments those posts got, and whether that is rising." Numbered rows on the phone: rank (Eczar 28.8 w800, ink 25 %) │ 64 px 3:4 photo │ name (2 lines) and @handle │ score to one decimal. The followers, creators and bar columns are hidden below 640 px. Tap opens Brand. |
| – | Today's fit | | hidden: `OUTFITS_ENABLED = false` | |
| 6 | **EngineSection** (`home/EngineSection.tsx`) | static copy | always | "How TrendXee picks labels" / "हम लेबल कैसे चुनते हैं". Body "Every label on the board goes through the same steps: found, tracked every week, ranked by hype, then rated by the people who buy from it." Four steps (Find, Track, Rank, Shop) with their copy (`:7-24`), each in a 36 px square badge with a signal ring, stacked with 40 px gaps. The drawn line shows only at md+. |
| 7 | **LaneIndex** (`edit/LaneIndex.tsx`) | lanes summary mapped to the site's lanes | ≥ 1 lane | "What are you looking for?" / "क्या ढूंढ रहे हो?". One row per lane in API order (biggest first): name (Eczar 36.8) │ "{n} brands" and "{n} pieces". Before the counts load: the static lane list without anime and without numbers (`index.tsx:43-48`). Tap opens Lane. |
| 8 | **BrandIndex** (`edit/BrandIndex.tsx`) | brands directory sorted `byHype` | ≥ 1 | "Every label, by hype" / "हर लेबल, हाइप के हिसाब से". "{total} independent Indian labels, highest hype first. Open one to shop every piece from its own store, sorted by style." Ranks 1–10 as big rows (number, Eczar 35.2 name, "{n} pieces"). Then ranks 11–34 in one column (13 px rank, 21.6 px name, piece count). A filled button "Show all {n} labels" / "Show fewer labels", and the link "Find a label, A to Z". |

Lane names come from `src/lib/taxonomy.json`: T-Shirts, Outerwear, Jeans, Bottoms, Sportswear,
Caps & Accessories, Shirts, Sneakers (`mock-data.ts:183-186`, `format.ts:18-20`).

### 6.2 Brand (`src/routes/brand.$name.tsx`)

Data: `GET /api/v2/edit/brand?name=`. The website keeps one entry per category and style and every
product once (`mergeBrandGroups`), then files products into style shelves (`storeShelves`).

**Pick or piece.** The hero, every tile and every More-from tile opens the **pick** view
(`openTrend(trendId)`: "Why we picked it", click id = trend id) when `pickTrendId(page, product)` finds one.
That happens when the product matches the season pick's key, or is the pick of a group with a `trendId`.
Otherwise it opens the **piece** view (`openPiece`, click id `brand:{label}`). Sources: `product-view.ts:79-83`,
`EditTiles.tsx:24`, `brand.$name.tsx:269-273, 406`, `ProductView.tsx:723-728`.

1. **Top line:** "All brands" link │ "{N} pieces in {M} styles" (with `?lane`: "More labels with {noun}" │
   "Showing {n jeans}" and "See all {N} pieces").
2. **Hero photo** 416 px: the season pick, else the first TrendXee pick, else the newest piece. A night caption
   carries the label "Pick of the season, winter '26", "Top pick" or "Newest in the store", then "{title} — ₹price".
   Tap opens the product view.
3. **Chips:** "Independent Indian label" (outline) and "Hype score {99.8}" (signal fill).
4. **Name** (Eczar 64), **@handle ↗** (links to Instagram, see conflict 10).
5. **HeroRating:** 24 px stars, "{4.3}", "{n} shopper ratings". With none: "No ratings yet" and "Rate {brand}",
   which scrolls to Reviews.
6. **"On Instagram, last 7 days"** (when `signals.scoreVersion == 2`, `:75-121`): a 2-column grid with ink
   rules.
   - Followers = `compactCount(followers)`
   - Creators posting = `creators7`
   - Posts this week = `posts7 + ownPosts`
   - Likes and comments = `compactCount(engagement7 + ownPosts × round(engagementPerPost))`
   - `ownPosts = round(postsPerWeek)` when `daysSinceLastPost ≤ 21`, else 0;
     `ownLikes = ownPosts × round(engagementPerPost ?? 0)`.
   - "~" prefix: every cell when `buzzEstimated`. Otherwise Posts gets "~" when `ownPosts > 0`, and Likes when
     `ownLikes > 0`.
   - Own-posts line, when `ownPosts > 0`: "Includes about {n} post(s) from the label itself". The suffix
     ", ~{compactCount(engagementPerPost)} likes and comments each" is added only when `engagementPerPost` is
     set; the line ends with ".".
   - Then the creator posts: "@author reel|post, 19.1K likes", linking to instagram.com.

   For older scores (`scoreVersion != 2`) the box is replaced by ProfileFacts: Followers / Posts a week /
   Engagement %.
7. **Hype meter:** "Hype meter" with a note. For buzz scores the note is momentum: "{x}% more creator posts than
   the weeks before", "{x}% fewer…" or "As many creator posts as the weeks before". For older scores it is the
   last-post note. A 10 px cream bar with an ink fill of `clamp(score, 4, 100)` %, then the link
   "How the hype score works" (conflict 1).
8. **Buttons:** "Shop every piece" (or "Shop {noun}") scrolls to the shelves; "Visit store ↗" opens the store
   origin with UTM tags, `campaign=brand_page_store`.
9. **Shop section:**
   - Title "{Shelf} from {brand}" (or "All of {brand}", or "{Lane} from {brand}"), and "{n} pieces".
   - **All / Men / Women** switch, shown when it splits anything. Each option shows its count and is disabled
     at 0. The label "Shop for" is visible only to screen readers on phones.
   - The split uses `labelFit(products, storeAudience)` and `fitsAudience`: Men and Women include unisex
     pieces; an unmarked piece follows what the label's store marks; a label that marks both or neither counts
     for both (`audience.ts:41-65`).
   - A fit with no pieces falls back to All and says "{brand} has no men's pieces on TrendXee, so here is
     everything." From a lane it says "…no men's pieces in jeans on TrendXee…".
   - The top line under a fit reads "{n} men's pieces in {m} styles". Under a lane the heading count reads
     "{n} pieces in {style}". The tab row ends with "Everything from {brand}" when the lane hides other pieces.
   - Style tabs scroll sideways, largest first, each with its count. Beyond 10 tabs: "{n} more styles" /
     "Fewer styles".
   - The opening tab is `?tab`, else the tab holding `?piece`, else the season pick's tab (if it has ≥ 4 pieces),
     else the first.
   - Grid: 2 columns, gaps 16 × 40, 24 pieces, then "Showing 24 of N" and "Show more {Shelf}" (+24).
   - Tiles (`ProductTile.tsx`): 3:4 photo; badge "Season pick", "Top pick" or "−N%"; brand plus the stated
     audience (Men/Women/Unisex); 2-line title; price and old price. Tap opens the product view.
   - Footnote: "Every in-stock piece from {brand}'s own store, sorted into TrendXee's styles, read at our last
     weekly refresh. Prices and stock can change; Buy takes you to the brand's own site."
10. **Shopper reviews** (`edit/BrandReviews.tsx`, `GET /api/brands/{name}/reviews`):
    - Intro: "Stars and notes from signed-in TrendXee shoppers about {brand} as a label: fit, fabric, delivery
      and returns."
    - The average (Eczar 64), stars, "from {n} shoppers" and a five-bar spread "5 stars … 1 star" with counts.
    - Written reviews newest first: stars, author = `authorName` as sent, else "TrendXee shopper" ("You" for your
      own), the date "29 Nov 2026" with " (edited)" when the minute of `updatedAt` differs, then the comment.
      Ends with "Showing the latest X of Y reviews." when there are more.
    - States: "Loading reviews…"; "Reviews didn't load. Try again". With no written reviews: "{n} shoppers have
      rated {brand}; no written reviews yet." (or "1 shopper has rated…"), or "Written reviews will show up
      here." when there are no ratings either.
    - Empty: "No reviews yet" / "Bought from {brand}? Your stars help the next shopper decide."
    - The form and "Sign in to review" are hidden while `AUTH_ENABLED = false` (copy pointing at them: conflict 15).

**States:** a loading skeleton (`:160-177`). Error: "This brand didn't load." / "It's taking longer than it
should on our side. Try again in a moment." with "Try again" and "All brands". A 404 shows the not-found screen.

### 6.3 Product view (`src/components/product/ProductView.tsx`)

A full-screen sheet that slides up over the current screen. It opens from any product, from `?trend=` and from
`?piece=&by=`. The square close button is fixed at the top right.

- **Taps** pass the tapped product into the view, so it renders at once (`product-view.ts:115-124`).
- **Deep links** fetch first and show "Opening the product": `/trends/{id}` for a pick, the brand page for a
  piece.
- The brand page then loads in the background for More from and the Instagram facts.

1. **Gallery:**
   - Swipeable 4:5 photos, up to 78 % of screen height, with progress bars and an "n/N" chip. With no photos:
     "The store has no photo of this piece."
   - Tap opens a black full-screen viewer: the title and "Photo n of N"; zoom toggles 2× (button or double tap);
     previous and next.
   - Help text: "Swipe for more photos. Tap zoom for a closer look." / "Tap zoom for a closer look." / "Drag to
     move around. Tap zoom out to see the whole photo."
   - Viewer states: "Loading photo…" and "Photo unavailable. Try another view."
   - A swipe counts when horizontal movement is over 45 px and over 1.3× the vertical (`ProductGallery.tsx`).
2. **Sticky bar:**
   - the brand (Eczar 20.8) and a rating line (stars, "4.3", "12 ratings")
   - Share on WhatsApp: "{title} by {brand}, on TrendXee:\n{link}"
   - the system share sheet with title `{title}`, text "{title} by {brand}, on TrendXee" and the link
   - `{link}` on `https://www.trendxee.com`: a pick is `/aesthetic/{lane or "tees"}?trend={id}`; a piece is
     `/brand/{brand}?piece={productKey}&by={brand}` (`product-view.ts:86-93`)
3. Subcategory and audience chip; **title**; **price** (Eczar 32), old price struck through, "−N%" chip; or
   "The price is on the label's store."
4. "Save to archive" (picks only), hidden while auth is off. Note: "Opens {host} in a new tab. Sizes, stock and
   the final price are the label's." (wording, conflict 9).
5. **Why we picked it** (picks only): `whyTrending`, minus internal notes matching `/criteria|selected for/i`;
   "AI summary" when it doesn't repeat a reason; vibe tags.
6. **More from {brand}:**
   - 6 small tiles, same category first. Each tile shows the subcategory where the brand name usually goes.
   - The link reads "All {n} pieces", or "See {brand}" when there is only one.
   - It loads the brand page when the section nears the screen, with 3 pulsing placeholders meanwhile. It is
     hidden on error or when nothing else is listed.
7. **{brand} on Instagram:** "@handle ↗", then 3 stats. For buzz scores: Creators posting this week / Posts about
   it / Likes and comments. For older scores: Followers / Posts a week / Engagement. Then the **ScoreDetails**
   button "Hype score {n}" with an eye icon, "How much creators post about the label, updated every week." and
   "Updated {date}".
   - ScoreDetails dialog (`ScoreDetails.tsx`): "Hype score".
     - Description: "How much Instagram creators posted about this label this week, compared with the other
       labels on TrendXee."
     - Breakdown: Every label we track starts at **60** · Creators posting about it this week **up to 14** ·
       Likes and comments on those posts **up to 20** · Likes and comments on the label's own posts
       **up to 4** · Growth on the weeks before **up to 2**.
     - Footnote: "Creators and likes count against the label with the most buzz this week, so far more reach
       means a clearly higher score. We update it every week. It is a discovery cue, not a verdict on quality
       or fit."
     - The breakdown shows only for buzz scores.
   - **Older scores:** the description is "A score out of 100 from the label's activity on Instagram, compared
     with the other labels on TrendXee."; the footnote is only "We update it every week. It is a discovery cue,
     not a verdict on quality or fit."; the caption beside the button is "From the label's Instagram activity,
     updated every week." (`ScoreDetails.tsx:31-43`, `ProductView.tsx:782`).
8. **{brand}, rated by shoppers** (`BrandRatingPanel.tsx`):
   - Stars, "{4.3}" and "from {n} shoppers", or "No ratings yet. Bought from {brand}? Rate the brand below."
     ("Ratings didn't load." on error).
   - The latest review in a quote with a 2 px `signal` left rule, captioned "{author or TrendXee shopper},
     {date}".
   - The link reads "Read all {N} reviews", "Read the review" or "See the brand page".
   - The star picker is hidden while auth is off.
9. Footnote: "TrendXee finds independent Indian labels and links to their own stores. Orders, delivery and
   returns are with the label."
10. **Bottom bar:** price and "Buy at {brand} ↗". It opens `retailerHref(shopUrl, from)` in the in-app browser
    tab and fires `POST auth…/api/analytics/click` with the raw, untagged `shopUrl` (conflict 4).

**States** (each error has a "Close" button; `ProductView.tsx:143-209`):
- "Opening the product": a pulsing skeleton.
- Pick error: "This piece couldn't be opened." / "It may have left TrendXee, or the connection dropped. The page
  behind it is still here." with "Try again".
- Piece error: "This piece couldn't be opened." / "The connection dropped. The page behind it is still here."
  with "Try again" and "See everything from {brand}".
- A gone piece: "This piece has left {brand}'s store." / "It sold out or was taken down after this link was
  shared. The rest of the label is still here." with "See everything from {brand}".

### 6.4 Search (`src/routes/search.tsx`, `SearchDialog.tsx`, `search/BrandResults.tsx`)

- **Idle** (the dialog's empty state):
  - "Try" chips: baggy jeans · waffle tee · black oversized tee · cargo pants · hoodie
  - "Lanes" in a 2-column grid
  - "Brands with the highest hype": the top 8 by `byHype`, and "All brands, A to Z"
- **Search box:** placeholder "Brand, style or product"; accessibility label "Search brands, styles and
  products"; at most 80 characters.
- **Typing:** after a 250 ms pause the dialog preview shows the group "Brands, highest hype first": 5 brands × 4
  pieces in compact rows (brand, "Hype 86 · 12 matches" and 4 thumbnails at 320).
  - The closing link reads "See all {N} brands" when more exist, else "See the brand with every match" or
    "See all {N} brands with every match". It runs the full search.
  - Preview states: "Searching…"; "Search isn't responding right now." with "Try again"; empty: "Nothing found
    for “{q}”. Check the spelling, or browse a lane or a brand below." followed by Lanes and Brands.
- **Results** (the search page):
  - Title "Search" when the query is too short, else "Results for {q}"; search box with the "Search" button.
  - Status line, one of:
    - "Searching…" (also during 503 retries)
    - "Search is starting up after an update, results in a moment…" (only while the API answers `ready:false`)
    - "Search is temporarily unavailable"
    - "{N} brands · {M} pieces, best matches first · Men + unisex"
  - The All / Men / Women switch.
  - **Fit words:** the API reads words such as "men" in the query and returns `audience`. The status line
    then shows that fit even when the switch says All (`search.tsx:45-46`).
  - **Relaxed note** when `relaxed`: "No piece has every word of “{q}”, so these are the closest: each matches
    all but one word."
  - **Brand rows**, highest hype first: name (Eczar 25.6), "Hype {n}" chip, "{n} matching pieces",
    "See {brand} →".
  - Under each row, a sideways row of pieces 38 % of the screen wide: photo, title, price.
  - **"Show all {count} from {brand}"** expands in place into a 2-column grid by calling the same endpoint with
    `limit=1&perBrand=400&brand=`. While loading it reads "Loading…"; on failure "Couldn't load the rest. See
    {brand}".
  - A piece opens Brand with `piece` and `by` (product view on top). A brand opens Brand on its leading
    subcategory tab (`leadingSubcategory`).
  - Paging: 20 brands a page, "Showing X of Y brands" and "Show more brands" ("Loading…" while fetching).
- **Too short:** "Type at least two letters." / "Try a brand, a style like baggy jeans, or a colour." plus the
  top 12 brands as chips.
- **Empty:** "Nothing found for “{q}”." / "Check the spelling, use fewer words, or browse a lane." (or the fit
  version with "Show all fits"), plus lane chips and the top brands.
- **Error:** "Search didn't load." / "Check your connection and try again." and "Try again".
- **Warm-up and retries** (`search.ts:59-65`): when `ready:false` or HTTP 503, retry every 6 s, up to 30
  times (about 3 minutes). Other errors retry twice after 1 s and 2 s (capped at 6 s); no retry on 4xx.

### 6.5 Brands (`src/routes/brands.tsx`)

- "Every label on TrendXee" / "सारे लेबल, एक जगह" / "{total} independent Indian labels. Open one to see every
  piece from its own store, sorted by style."
- Search field "Find a label or Instagram handle"; order toggle "A to Z" | "Highest hype". Highest hype uses
  `byHype` then `markedFirst`.
- The All / Men / Women switch, when every brand has `men` and `women` counts and the split matters. With a
  fit chosen, the note reads "Labels whose stores don't mark pieces as men's or women's show under both."
- A–Z: a letter jump bar (44 px squares, Eczar 20 w700), then a section per letter with a giant `signal`
  letter (Eczar 48 w800). "#" sorts first.
- Rows: 52 px 3:4 photo │ name (Eczar 20), @handle and rating chip "★ 4.3 (12)" │ "{n} pieces" for the
  chosen fit.
- Empty: "No label matches “{q}”. Try part of the name, or their Instagram handle."
- The site has no loading view for this page (it is server-rendered); a failure shows the generic error (6.13).
  The app shows a skeleton of rows, and the generic error copy.

### 6.6 Lanes tab (`SiteHeader.tsx:243-272`)

Heading "Lanes". Rows: lane name (Eczar 28), "{n} brands", then the top labels joined by commas. Before the
summary loads, the static lanes. The button at the end reads "All brands".

### 6.7 Lane (`src/routes/aesthetic.$id.tsx`, `edit/LaneBrands.tsx`, `LaneReading.tsx`)

- Title (`pageTitle`) = lane name; the lane's description (bundled, `mock-data.ts:82-182`); then
  "{2,961 jeans} from {85} independent Indian labels. Open one to see its jeans by style; every piece links to
  the label's own store."
- A sticky row of lane chips under the app bar (44 px, 13 px w600). The active chip is an ink pill that slides
  with a spring.
- Search field "Find a label"; order toggle "Highest hype" | "Most pieces"; All / Men / Women; with a fit
  chosen, the marking note.
- **Label rows** (`count ≥ 4`), 20 at a time with "Showing X of Y labels" and "Show more labels":
  - brand (Eczar 25.6)
  - "{n jeans}", "{x} followers", "Hype score 88.4", rating chip
  - styles "Baggy Jeans 316, Wide-Leg Jeans 12, and 2 more styles" (hidden under a fit)
  - 4 photos at 320 width, 3:4
  - Tap opens Brand with `?lane=`.
- **"Smaller ranges"** (`count < 4`): "Labels with just a few {plural} on TrendXee so far."
- Errors and empty:
  - feed failed: "Labels are temporarily unavailable. Try again"
  - no labels: "No label has {noun} on TrendXee right now. Browse every label instead."
  - filter matches nothing: "No label matches “{q}”. Try part of the name, or their Instagram handle."
  - bad id: "That lane doesn't exist." / "Pick one of the lanes below."
  - unexpected error: "We couldn't open this lane." / "It's on our side, not yours. Give it another try in a
    moment."
  Both of the last two are followed by lane chips (`aesthetic.$id.tsx:44-47`).
- **From the Journal:** articles whose `relatedLanes` include the lane, under "A note for your next fit."

### 6.8 Trending streetwear (`src/routes/trending-streetwear.tsx`)

1. Eyebrow "Streetwear discovery / India", title "Discover Indian streetwear." and its paragraph. Buttons:
   "Discover streetwear →" (scrolls) and "Explore all fashion lanes" (opens the Lanes tab).
2. "Start with a piece" / "Find your silhouette." with its paragraph. Five **lane cards** (tees, outerwear,
   jeans, bottoms, caps), each `min(72 % of screen, 520)` tall:
   - numeral "01"…"05"
   - lane name and description
   - "Featured: {brand}" and "Enter →"
   - a cross-fading slideshow every 2 s of the first photo of each of the lane's top 5 labels, from
     `/api/v2/edit/lane` (5 requests)
   - Card layout (`LaneCard.tsx`): at least 416 px tall; a bottom scrim (90 % → 55 % at 35 % → clear at 65 %)
     and a radial scrim at the top left; the numeral in `on-scrim` 40 %; a footer row with a top rule.
   - With no brand photo, the footer shows the lane's vibe tags joined by " · " ("New finds soon" under a fit).
     The Unsplash fallback (conflict 6) applies only under All.
3. "Look closer" / "Use the hype. Check the details." and the three tips.
4. "From the Journal" / "Put the pieces together." with two guide cards, then the disclaimer.

### 6.9 Archive (`src/routes/archive.tsx`)

Needs sign-in (`GET /api/v2/archive/trends` returns 401 signed out). Hidden while `AUTH_ENABLED = false`. Its copy
is kept for when sign-in ships: "Your corner of the board" / "The archive." / the signed-out notice with "how
saving works" in 3 steps / empty / error.

### 6.10 Journal (`src/routes/journal.index.tsx`, `journal.$slug.tsx`, `src/content/journal.ts`)

The articles ship with the website (3 articles, `journal.ts:27-175`), not the API. The app bundles the same
text.
- **Index:** "Notes from the board" / "The Journal." / "Good clothes. Smaller labels. A few notes on making them
  your own."
  - The featured story: drawn cover, "01 / {category}", title, excerpt, "{27 Oct 2026} · {n} min read",
    "Read the story ↗".
  - "For your next fit": the other two.
  - Panel: "Less reading. More finding your fit?" with "Explore the lanes →".
- **Article:**
  - "← The Journal"; category; title; excerpt
  - "{author} · {date} · {n} min read", "Share story ↗"
  - drawn cover (`JournalCover.tsx`, SVG garments on `#E5DBC7` with ink `#302218`)
  - "In this story" contents, which can be expanded
  - the introduction (Eczar 22.4), then sections with tips boxes
  - "Put it into practice" / "Find a piece to make your own." and the lane button
  - "One more note" with 2 related articles
- Reading time = words ÷ 200, rounded up. Dates are `en-IN`, India time.

### 6.11 About, Contact, Privacy, Terms

| Screen | Text source | Structure |
|---|---|---|
| About | `about.tsx:11-35, 41-85` | "About TrendXee" / "We find the fits before they go viral — and name who made them first." / 4 numbered notes (01–04, scroll reveal) / "how to use it" "Four steps, no noise." / "Start with the lanes →", "How TrendXee picks labels" |
| Contact | `contact.tsx`, `ContactForm.tsx` | "A note to the board" / "Let's talk." / "A brand we should know, a question about the board, or something that isn't working? We'd like to hear it." / `hello@trendxee.com` (mailto) / @trendxeeindia / "For orders, delivery and returns, contact the retailer you bought from. TrendXee helps you discover products; the store handles your purchase." **Form:** fields below the table |
| Privacy | `privacy.tsx:12-51` | "Legal" / "Privacy Policy" / intro / sections: Contact messages · Data Collection & Privacy · Site Analytics · Third-Party Websites and Purchases. The GA paragraph describes the website (conflict 11). |
| Terms | `terms.tsx:12-57` | "Legal" / "Terms of Use & Disclaimer" / intro / sections: TrendXee as a Fashion Discovery Platform · Brand and Product Representation · Third-Party Store Links |

**Contact form** (`ContactForm.tsx`):
- "Your email" (placeholder "you@domain.com", max 254 characters, required when signed out).
- "Message" (placeholder "A label to recommend, a question, a bug, a hello…", 10–5,000 characters). Help line:
  "10–5,000 characters. Please don't include passwords or payment details."
- "We'll use your email to reply. Read our privacy policy." (links to Privacy).
- A hidden honeypot field `companyWebsite`, always sent as `""`.
- Order of checks: trim both fields; if the message is under 10 characters, show "Please write at least 10
  characters so we can understand your message." Otherwise `POST https://auth.trendxee.com/api/contact`
  `{email, message, companyWebsite}` with a 20 s timeout.
- The button reads "Send message", or "Sending…" while it posts.
- Results:
  - 429: "Please wait 15 minutes before sending another message."
  - other failure: "We couldn't confirm your message was sent. Please try again later, or email
    hello@trendxee.com."
  - success: "Message sent. We'll reply to the email you provided."

Legal pages: a "Contents" list numbered 01…N in mono, one per section (Privacy 01–04, Terms 01–03). Then the
sections (Eczar 30.4 headings, 16 px body, 1.75 line height). Copy the text verbatim into Dart constants.

### 6.12 More tab

The order comes from MobileMenu and the footer:
- The winter edit · This week's lineup · Whose hype is rising · Every label, by hype · How the engine works. These
  open Home at that section; the site says "winter" all year (`SiteHeader.tsx:471`, `SiteFooter.tsx:56-74`).
- All brands, A to Z · Highest hype: Brands, ordered A–Z or by hype (`SiteFooter.tsx:46-53`).
- Discover streetwear · About TrendXee · The Journal · Your archive (auth only) · Send feedback (Contact) ·
  @trendxeeindia ↗
- Day board / Night board toggle · Snowfall toggle (in season)
- Terms of use · Privacy
- Footer text:
  - masthead
  - "Fits before they go viral — and the small brands making them first."
  - "Zero middlemen, straight to the brand. TrendXee is a discovery platform and doesn't sell or fulfil the
    products shown."
  - "© 2026 TrendXee · trendxee.com"
- "Sign in to save trends" only when `AUTH_ENABLED`.

### 6.13 Not found and generic error (`__root.tsx:30-81`)

- **Not found:** "this page slipped off the board" (clay-ink) / "404" with the 0 in clay / "The page you're
  looking for doesn't exist or has moved. The lanes are still here, though." with "Back to the board" and
  "Browse lanes".
- **Error:** "This page didn't load." / "It's on our side, not yours. Try again, or head back to the board."
  with "Try again" and "Back to the board".
- **Offline bar:** "You're offline. Showing what was saved on this phone." This line is new; the website has
  no offline state.

---

## 7. Data and caching

Client: `dio` with gzip (the API compresses with gzip). The API sends `Cache-Control: no-cache, no-store` and no
ETag or Last-Modified, so all caching is client side. The device keeps the last good JSON per URL. The app
shows the saved copy at once and fetches again when it is older than the TTL (stale-while-revalidate).

| Endpoint | Used by | Phone sample (gzip / raw, time) | TTL | Timeout and retry |
|---|---|---|---|---|
| `GET /api/v2/edit/season?limit=18` | Home cover and edit | 18 KB / 95 KB, 0.36 s | 5 min | 8 s |
| `GET /api/v2/edit/heat?limit=80` | Lineup, HeatBoard | 8 KB / 28 KB, 0.27 s | 5 min | 8 s |
| `GET /api/v2/edit/drops?days=21&limit=14&perBrand=1` | Just dropped | 3 KB / 12 KB, 0.29 s | 5 min | 8 s; one refetch if < 4 items |
| `GET /api/v2/edit/brands` | BrandIndex, Brands, search idle | 20 KB / 77 KB, 0.35 s | 5 min | 8 s |
| `GET /api/v2/edit/lanes` | LaneIndex, Lanes tab | 0.6 KB / 1.7 KB, 0.42 s | 5 min | 8 s |
| `GET /api/v2/edit/lane?category={id}` | Lane, streetwear cards | jeans 13 KB / 60 KB; tees 36 KB / 172 KB | 5 min | 8 s |
| `GET /api/v2/edit/brand?name=` | Brand, piece views, More from | Comet 10 KB / 61 KB, 0.32 s; Muvazo (most pieces) 40 KB / 286 KB, **8.2 s** cold | 30 min | 15 s; one retry on network error or 5xx; 404 means not found |
| `GET /api/v2/search/brands?q=&audience=&offset=&limit=&perBrand=[&brand=]` | Search | 9 KB / 62 KB, 0.36 s | 5 min, memory only | section 6.4 |
| `GET /api/v2/trends/{id}` | product view for picks | 2 KB / 6 KB, 0.52 s | 5 min | one retry |
| `GET /api/brands/{name}/reviews` | ratings, reviews | 0.1 KB | 1 min | one retry |
| `POST https://auth.trendxee.com/api/contact` | Contact | | none | 20 s |
| `POST https://auth.trendxee.com/api/analytics/click` | Buy | | none | fire and forget |

Home's first screen needs about 50 KB gzipped across five requests. Never call `/api/v2/trends` without an id or
category. Paging is on the device, as on the site: shelves 24 at a time, lanes 20, search 20 brands × 12
pieces, BrandIndex 10 + 24, heat 12, edit 12, drops 14.

---

## 8. Motion

Tokens (`src/motion/tokens.ts`):
- Curves: `drift = Cubic(0.32,0.72,0,1)`, `out = Cubic(0.2,0.7,0.2,1)`, `inOut = Cubic(0.65,0,0.35,1)`.
- Durations: 120 / 180 / 280 / 450 ms; reveal 750 ms.
- Springs (stiffness, damping, mass): `tactile` 420/30/0.6, `soft` 220/26/0.8, `layout` 500/42/1, `settle` 360/30/0.9;
  scroll follow 220/40/0.4.
- When the system asks for reduced motion (`MediaQuery.disableAnimations`) everything is off except spinners
  (`styles.css:316-331`).

**Reproduce:**

| Motion | Spec |
|---|---|
| Cover words | each word rises from 105 % below inside its own clip, 950 ms `Cubic(0.2,0.75,0.2,1)`, delay 120 ms + i × 70 ms (i = 0–9 across both lines and the Hindi); then the paragraph, buttons and count line fade up 10 px, 900 ms ease-out, delay 200 ms + {11,12,13} × 70 ms (`styles.css:1078-1082`) |
| Contact sheet | `HeroBackdrop.tsx`, `styles.css:855-925`. Frames are `clamp(132, 21 % of viewport height, 214)` tall, 0.75× as wide, 6 px gaps. The sheet sits at left −12 %, top −14 %, width 132 %, rotated −4°, with 18 px between 5 strips; strip *r* is shifted left by 0.37 × frame width × *r*. Film colour is `night` 84 % mixed with white; frame placeholder `night` 70 % + white. Sprocket holes: 16 px rows, 10 px holes every 22 px. Edge numbers "{n}" / "{n}A" are 10 px w600 in `signal` 72 %. Frame *i* of strip *r* shows photo `(r × 7 + i) mod n`, using Shopify-sized photos when there are ≥ 12. Filter: grayscale, contrast 1.06, brightness 0.7. Entry: 1.8 s, fade plus scale 1.05 → 1. Shade: radial `night` 0.86 → 0.62 → 0.28, plus a 160 px fade to `night` at the bottom; 9 % grain |
| Loupe | the same sheet in colour at 1.15× inside a circle. Phone radius = `min(max(50, 8.6 % of width), (larger gap above or below the words − 20) / 2 − 5)`; hidden below 28 px. Ring: 2 px `signal` plus 7 px night 40 %, with drop and inner shadows. Its home spot is nearest (68 % of width, the middle of the larger gap). On touch it ping-pongs every 3.2 s between the 3 nearest spots on its strip, with exponential ease (pace 0.4 s), while the cover is visible. Entry: 900 ms after 1 s, scale 0.55 → 1 |
| Buttons | primary buttons wrapped in `Cta` press to scale 0.97 with spring `tactile` (`Cta.tsx:24-30`) |
| Page entrances | About and Archive eyebrow and title fade up 14 px over 600 ms `drift` (title +60 ms; `enter-fade`, `enter-line` 750 ms) |
| Tab and chip rails | on open, the brand page scrolls the selected style tab into view (row only, `brand.$name.tsx:240-246`); the lane chips centre the active chip (`aesthetic.$id.tsx:81-85`) |
| Pulse | the product view "Opening" block and More-from placeholders pulse (opacity), not shimmer |
| Section reveal | About notes: fade up 20 px, 750 ms `drift`, 60 ms stagger for the first 6, once, at 20 % visible (`ScrollReveal.tsx`) |
| Page transition | old page fades out 180 ms `Cubic(0.4,0,1,1)`; new page fades in and rises 8 px, 420 ms `drift`, after 60 ms (`styles.css:455-479`) |
| Product sheet | opens with a slide up, 360 ms `Cubic(0.2,0.8,0.2,1)`, scrim fade 280 ms; closes with a slide down, 240 ms `Cubic(0.4,0,1,1)` (`styles.css:931-948`) |
| Theme switch | circular reveal from the toggle, 620 ms `Cubic(0.4,0,0.2,1)`; icon swap rotates ±60° and scales 0.6 → 1 with spring `tactile` |
| Just dropped dot | ping: scale 1 → 2 while fading to 0, 1 s, repeating |
| Skeletons | shimmer 1.8 s; photos fade in 500 ms |
| Lane chips | active pill slides with spring `layout` |
| Lane cards | slideshow cross-fade every 2 s (500 ms); pressed scale 0.98 with spring `soft` |
| More tab items | fade up 16 px, 400 ms `drift`, delay 80 ms + i × 35 ms |
| Header | border and shadow change after 8 px scroll, 300 ms |
| Snowfall | 15 Nov – end of Feb (India date), inside the app bar only. Port `Snowfall.tsx:43-285` as the source of truth: flake count `clamp(width/24, 16, 70)`; depth = random^1.4; soft dots plus 6-armed crystals (45 % of flakes deeper than 0.82); wind, sway and spin formulas; half the flakes settle on the bottom edge and melt over 1.6–4.4 s. Colours: `rgb(110,140,182)` with a `rgba(90,120,160,.35)` glow on the light board; white with a `rgba(200,225,255,.7)` glow on the night board. The toggle reads "Turn off snowfall" / "Turn on snowfall"; off is ink 35 % with a diagonal strike. Saved as `trendxee-snow` = on/off; hidden with reduced motion. No pointer push on touch |
| Scroll progress | conflict 2 |

**Skip on phones** (desktop or mouse only on the site):
- Cursor, Magnetic, Parallax, AmbientLight
- FollowPreview hover photos
- Lenis smooth scroll
- the pinned sideways Edit rail (≥ 1024 px with a mouse)
- the Engine's drawn line (md+)
- hover zoom and underline effects
- the desktop ScrollProgress rail (≥ 1280 px)

---

## 9. Sign-in (flag `AUTH_ENABLED = false`)

**How the website signs in:**
- "Continue with Google" (`AuthModal.tsx`) goes to `https://auth.trendxee.com/oauth2/authorization/google`.
- `trendzy-business` sets a JWT cookie (`AuthService.generateJwtCookie`, `AuthService.java:24`).
- The session is read from `GET auth…/api/users/me` (`src/lib/user.ts`); logout is `POST /api/auth/logout`.
- The filter also accepts `Authorization: Bearer` (`JwtCookieAuthFilter.java:44-46`).
- Token lifetime is `app.jwt.expiration-ms` (`JwtTokenProvider.java:32`). There is **no refresh token**.

**Signed-in features:**
- save to archive (`/api/v2/archive/trends` POST, DELETE, status, list)
- rate or review a brand (`POST /api/brands/{name}/reviews`, `DELETE …/reviews/mine`)
- the Archive page, account menu and "Sign in" buttons

**The app ships:**
- all of these UIs built, with `AUTH_ENABLED = false` hiding them, their copy taken verbatim from:
  - `AuthModal.tsx:19-47`: "pin what you like", "Keep a board of your own.", "Continue with Google" /
    "Opening Google…", and the terms line
  - `BookmarkButton.tsx:85-134`: "Save to archive" / "In your archive", "Remove from your archive?", "Keep it",
    "Remove"
  - the review form in `BrandReviews.tsx:139-187`: "Your rating" / "Rate {brand}", "Your review (optional)", its
    placeholder, the counter `n/1000`, "Post review" / "Update review" / "Saving…", "Remove my review", "Pick from
    1 to 5 stars to post.", "Shown as “…”. Your email is never shown."
  - the toasts in `BrandReviews.tsx:75-95` and `useTrendActions.ts:50-59`
- read-only ratings and reviews
- secure token storage ready (`flutter_secure_storage`)

The endpoint the app needs (Google ID token → JWT + refresh token, plus Bearer support on `api.trendxee.com`)
will be written up in `docs/BACKEND_NEEDS.md` in Step 2, for approval first.

---

## 10. App icon and splash

Confirmed by the owner (2026-12-07): the **only** TrendXee logo is the dark woven X on cream, from
`public/favicon.svg` (X `#2B211B` on `#F1EBDE`) and `public/apple-touch-icon.png`.

- `public/logo.png` (the old lightning "T") is **not** used.
- The terracotta `brand/trendxee-mark.*` is not used as the face.

| Asset | Spec |
|---|---|
| Source | a master SVG made from `public/favicon.svg` (64 × 64 viewBox) with the `rx=14` corner rounding removed, so the `#F1EBDE` square is full-bleed and opaque. Keep the `weave` mask: the stroke-width-6 gap where the strokes cross. The X spans x 9–55, y 8–56 of the 64 grid |
| Android adaptive | background solid `#F1EBDE`; foreground = only the X paths (`#2B211B`, transparent around them) scaled into the 66 dp safe zone; monochrome layer = the same X |
| Android legacy and iOS | the opaque master (the platform rounds the corners; no alpha anywhere, as iOS requires); every iOS size up to 1024 |
| Store listing | Play icon 512 × 512 and App Store 1024 × 1024 from the same master. Do not reuse `og-trendxee.png` or `brand/trendxee-mark.*` (conflict 16) |
| Splash | `#F1EBDE` with the X centred, in light and dark mode alike |

---

## 11. Conflicts with the brief, and open questions

Each item has a default the app uses until you decide.

1. **ScoreDetails is not on the brand page.** The 60/14/20/4/2 breakdown lives in the product view's
   "{brand} on Instagram" block (`ProductView.tsx:781`). The brand page has a hype meter and the link
   "How the hype score works" to Home's Engine section (`brand.$name.tsx:329-340`).
   *Default:* the product view keeps it; the brand page link opens the same ScoreDetails sheet.
2. **Scroll progress is desktop only.** `ScrollProgress.tsx:46` renders only at ≥ 1280 px; phones get none.
   *Default:* a 2 px `clay` line under the app bar on Home only (spring follow), behind a constant so it can
   be removed.
3. **Endpoints in the brief that the site uses differently.**
   - `/api/v2/archive/trends` needs sign-in (live: 401). It ships with auth.
   - `/api/brands/{name}/comments` is legacy: `getBrandComments` in `api.ts:207` has no caller, and live returns
     `[]`. The app uses `/reviews` only.
   - `/brand`, `/lane`, `/lanes`, `/heat`, `/drops`, `/brands` and `/season` all sit under `/api/v2/edit/`.
4. **Endpoints the site uses that the brief does not list.**
   - `/api/v2/trends/{id}` opens a pick: one item by id, not the slow list.
   - `POST auth.trendxee.com/api/contact` (Contact).
   - `POST auth.trendxee.com/api/analytics/click`, which counts each Buy for brand reports with
     `{trendId, source, url}` and no personal data.
   *Default:* use all three.
5. **Thumbnails for Wix, Unsplash, Pexels and Myntra images** go through the website's own `/image` service
   (sharp, 4 at a time, 503 when busy). Other non-Shopify hosts already load the original on the site.
   *Default:* the app never calls `/image`. Shopify images use `&width=`; everything else (about 1 % today)
   loads the original and is decoded small.
6. **Text bundled in the website, not the API:**
   - journal articles
   - lane names and descriptions (`mock-data.ts`, `taxonomy.json`)
   - search ideas
   - Engine, About and legal copy
   - the trending-streetwear copy, tips, two guide cards and disclaimer (`trending-streetwear.tsx:39-135`)
   - **values that must match the backend:** the score weights 60 / 14 / 20 / 4 / 2 (`ScoreDetails.tsx:5-11`),
     the 50K-follower "rising" cut-off (`HeatBoard.tsx:8`, also in its copy) and the momentum thresholds
     1.15 / 0.87 (`brand.$name.tsx:64-69`)
   *Default:* bundle it verbatim (it is the site's own text). Recheck the values against `trendzy-business` and
   `trendzy-api` whenever scoring changes.

   Separately, LaneCard falls back to **Unsplash stock photos** (`heroImage`, `mock-data.ts:90-178`) when a
   lane has no label photos, there is no subcategory and the fit is All (`LaneCard.tsx:55`).
   *Default:* show a plain ink block instead, because these are not catalogue data.
7. **UTM tags.** Buy links get `utm_source=trendxee&utm_medium=referral&utm_campaign={section}`
   (`outbound.ts`). *Default:* the same tags. Should app traffic be told apart (for example
   `utm_source=trendxee_app`)?
8. **Masthead.** The site header is the text "Trend**X**ee" (Eczar, X in `signal`), not the X mark.
   *Default:* the app bar shows the same text, and the woven X appears only as icon and splash. Tell me if the
   app bar should show the mark instead.
9. **Web-only wording.** "Opens {host} in a new tab", "Back to top", hover hints.
   *Default:* "Opens {host}." and drop the rest. All other copy is verbatim.
10. **Instagram links.** The brand @handle, creator posts and @trendxeeindia open instagram.com in the external
    app or browser. They stay as on the site; I will not open them while testing.
11. **Analytics wording.** The Privacy page's "Site Analytics" section describes the website's GA4. The app
    collects no analytics. *Default:* show the page verbatim; the store privacy answers describe the app.
12. **"The winter edit" all year.** Menu and footer labels are fixed to winter in the site
    (`SiteHeader.tsx:471`, `SiteFooter.tsx:67`), while the Home sections switch with `season`. *Default:* copy
    the site.
13. **Trending streetwear** is an SEO landing page with no header or footer link. *Default:* reachable from More.
14. **Slow brand pages.** A brand with a large catalogue took 8.2 s on a cold request. *Default:* the site's
    15 s timeout and one retry, the skeleton at once, and the saved copy shown while it reloads.
15. **Fixed copy that points at hidden sign-in UI.** While `AUTH_ENABLED = false`:
    - "No ratings yet. Bought from {brand}? Rate the brand below." (`BrandRatingPanel.tsx:53`)
    - HeroRating's "Rate {brand}", which jumps to a hidden form (`BrandReviews.tsx:21-45`)
    - About step 4: "Save the pieces you like to your archive, and rate the labels you've bought from."
      (`about.tsx:34`)

    Also, About step 1 (`about.tsx:31`) and the first journal article (`journal.ts:44`) list an "anime" lane
    that is not a lane.
    *Default:* while auth is off, show "No ratings yet." and drop the "Rate {brand}" link; keep About and the
    journal verbatim. Tell me if those should be reworded.
16. **The website still shows the terracotta X.** Every www.trendxee.com link the app shares (WhatsApp, the share
    sheet, journal) previews with `og-trendxee.png`, which shows the terracotta X and a serif wordmark. The
    site's JSON-LD Organization logo is `brand/trendxee-mark.png`, also terracotta (`seo.ts:2,49`). That
    conflicts with the dark woven X being the only face. Changing them is a website change, so it needs your
    approval. *Default:* the app and store listing never use those files; shared links keep the site's preview
    until the website is updated.
