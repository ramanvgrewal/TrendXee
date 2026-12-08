export type JournalSection = {
  id: string;
  title: string;
  paragraphs: string[];
  tips?: string[];
};

export type JournalEpisode = {
  issue: string;
  brand: string;
  credit: string;
  campaign: string;
  coverSize: { type: string; width: number; height: number };
  products: {
    number: number;
    label: string;
    title: string;
    shopUrl: string;
    image: string;
    editorsPick?: boolean;
  }[];
};

export type JournalArticle = {
  slug: string;
  title: string;
  seoTitle: string;
  excerpt: string;
  category: "Field notes" | "Style guide" | "Behind the board" | "Find the Fit Pick";
  publishedAt: string;
  author: string;
  cover: "discovery" | "denim" | "layers" | "photo";
  coverLine: string;
  introduction: string;
  sections: JournalSection[];
  lane: string;
  laneLabel: string;
  relatedLanes?: string[];
  episode?: JournalEpisode;
};

const vintageDrip = "https://www.vintagedrip.in/products/";
const photos = "https://cdn.shopify.com/s/files/1/0885/0476/2642/files/";

export const blackJacketEdit = {
  slug: "find-the-fit-04-black-jacket",
  title: "The black jacket edit",
  seoTitle: "The black jacket edit | Find the Fit EP04 with Vintage Drip",
  excerpt: "Three Vintage Drip takes on Rahul’s jacket vibe.",
  category: "Find the Fit Pick",
  publishedAt: "2026-12-08",
  author: "Raman Grewal",
  cover: "photo",
  coverLine: "Black Fireman Clasp Jacket",
  episode: {
    issue: "EP04",
    brand: "Vintage Drip",
    credit: "@rahhsharma",
    campaign: "find_the_fit_ep04",
    coverSize: { type: "image/jpeg", width: 1254, height: 1254 },
    products: [
      { number: 1, label: "CLEAN ZIP", title: "Black Boxy Cropped Faux Leather Jacket",
        shopUrl: vintageDrip + "black-boxy-cropped-faux-leather-jacket-unisex-streetwear-vintage-drip",
        image: photos + "vintage_drip_leather_jacket.jpg?v=1773254126" },
      { number: 2, label: "METAL CLASPS", title: "Black Fireman Clasp Jacket", editorsPick: true,
        shopUrl: vintageDrip + "fireman-clasp-jacket-premium-faux-leather-boxy-fit",
        image: photos + "WhatsAppImage2026-07-19at5.29.56PM_2.jpg?v=1784463138" },
      { number: 3, label: "BURGUNDY BOMBER", title: "Burgundy Faux Leather Bomber Jacket",
        shopUrl: vintageDrip + "burgundy-faux-leather-bomber-jacket-premium-unisex-streetwear-india",
        image: photos + "rn-image_picker_lib_temp_1fc6a618-ee3f-4368-8b76-567229b7d9bf.png?v=1791133180" },
    ],
  },
  introduction: "Keep the jeans and tee you already wear. Each of these jackets changes a different part of the outfit.",
  sections: [
    { id: "clean-zip", title: "Let the cropped hem set the proportions",
      paragraphs: ["Try the clean zip with straight blue jeans and a white tee tucked just inside the waistband. Leave the jacket open so the pale strip of cotton breaks up the black. Zip it up and the short hem brings the waist of the jeans into view."] },
    { id: "metal-clasps", title: "Give the clasps room",
      paragraphs: ["The silver hardware is what draws me to the fireman jacket. I’d wear it over a charcoal crew neck with washed black denim. Fasten a clasp, skip the necklace and let that one glint of metal catch the light."] },
    { id: "burgundy-bomber", title: "Bring burgundy into the same outfit",
      paragraphs: ["Swap in the bomber over an ecru tee and keep the dark trousers. The pale neckline picks out the wine colour, especially in daylight. Let the ribbed hem sit at your waist so the jacket keeps its rounded shape."] },
  ],
  lane: "outerwear",
  laneLabel: "Explore outerwear",
} satisfies JournalArticle;

// The homepage teaser and weekly brand placements share this India-date window.
export function showBlackJacketTeaser(dateKey: string) {
  return dateKey >= blackJacketEdit.publishedAt && dateKey < "2026-12-15";
}

export const journalArticles: JournalArticle[] = [
  blackJacketEdit,
  {
    slug: "why-we-built-trendxee",
    title: "Good clothes. Smaller labels. Less searching.",
    seoTitle: "Indian Indie Fashion, Easier to Discover",
    excerpt: "Why we built a discovery board for Indian indie fashion, and how to use it to find your next fit.",
    category: "Behind the board",
    publishedAt: "2026-10-27",
    author: "Raman Grewal",
    cover: "discovery",
    coverLine: "Underdogs, in focus.",
    introduction: "Finding a piece you like is easy. Finding it again, remembering the label, and working out what to wear with it takes more effort. TrendXee brings those steps into one place.",
    sections: [
      {
        id: "start-with-a-lane",
        title: "Start with what your wardrobe needs",
        paragraphs: [
          "Instead of opening another endless feed, pick a lane: tees, shirts, outerwear, jeans, bottoms, anime, sneakers, sportswear, or caps & accessories. Each lane lists the independent labels that make those pieces, so you start from the brand.",
          "Open a label to see every piece from its own store, sorted by style, then open a piece for its photos and a link to the store. You buy from that store; TrendXee is a discovery site and does not take your order or handle delivery.",
        ],
      },
      {
        id: "read-the-signals",
        title: "Treat scores as a starting point",
        paragraphs: [
          "The hype score shows how much Instagram creators are posting about a label: how many posted this week, the likes and comments those posts got, and whether that is growing. It is separate from shopper ratings and reviews. A score is a clue to investigate, rather than a promise about quality, fit or customer service.",
          "A low score can simply mean a label is new or had a quiet week. It does not establish whether a brand is good or bad. Before ordering, check the retailer's current size chart, return terms, delivery information and price.",
        ],
      },
      {
        id: "make-an-outfit",
        title: "Go from a piece to an outfit",
        paragraphs: [
          "On a TrendXee pick, the Pair it with section suggests pieces from other labels that go with it, matched to how it is styled in the photos. It does not know your measurements or guarantee a personal fit.",
          "Use the suggestions as a shortlist: compare silhouettes, choose the shoes you would actually wear, and save pieces to your archive if you want to return to them. The best outfit is still the one that feels right to you.",
        ],
      },
      {
        id: "help-shape-the-board",
        title: "Help us make discovery more useful",
        paragraphs: [
          "We are building around a simple question: does this help you find something you would otherwise have missed? A missing label, an unhelpful pairing or a confusing filter is useful feedback.",
          "Tell us what you came to find, what got in your way and what you would change. Specific experiences help us improve the board more than a score on its own.",
        ],
      },
    ],
    lane: "tees",
    laneLabel: "Explore tees",
  },
  {
    slug: "how-to-style-baggy-jeans",
    title: "Baggy jeans, without overthinking the rest.",
    seoTitle: "How to Style Baggy Jeans",
    excerpt: "A practical way to balance wider denim with tees, layers and shoes you already own.",
    category: "Style guide",
    publishedAt: "2026-10-27",
    author: "TrendXee editorial",
    cover: "denim",
    coverLine: "A little more room.",
    introduction: "Baggy denim gives an outfit shape before you add anything else. Start with its width and length, then let the other pieces work around it.",
    sections: [
      {
        id: "choose-the-shape",
        title: "Choose the shape before the label",
        paragraphs: [
          "Baggy, wide-leg and relaxed are useful search terms, but brands use them differently. Look at the rise, thigh room, leg opening and measurements together. A model photograph can suggest the silhouette; it cannot tell you how the same pair will fit your body.",
          "Compare the measurements with jeans you already like. Decide whether you want a loose leg all the way down or a more curved shape with a narrower opening. Neither needs a completely new wardrobe.",
        ],
      },
      {
        id: "balance-the-top",
        title: "Give the top a clear stopping point",
        paragraphs: [
          "A regular tee makes an easy starting point. Let it end near the waistband or use a small front tuck if you want the jeans' rise to show. A closer-fitting top can give a wider leg more definition, while an oversized tee creates a looser overall silhouette.",
          "If the outfit feels shapeless, change one proportion first. Try a shorter layer, a different tuck or a slightly less wide tee before replacing everything.",
        ],
        tips: ["Regular tee + baggy denim + low-profile trainers.", "Closer-fitting tank + wide-leg denim + an open overshirt.", "Boxy jacket + simple base layer + relaxed denim."],
      },
      {
        id: "check-the-hem",
        title: "Check where the hem meets your shoes",
        paragraphs: [
          "Put the jeans on with the shoes you expect to wear most. A little fabric resting on the shoe can look intentional; a hem dragging under your heel usually becomes inconvenient quickly.",
          "Slimmer trainers keep the base quiet. A chunkier shoe gives a wide opening something to sit over. Check the outfit from the side as well as the front, and choose a length you can comfortably walk in.",
        ],
      },
      {
        id: "keep-one-anchor",
        title: "Keep one thing simple",
        paragraphs: [
          "If the denim has heavy fading, prints or extra pockets, try a quieter top first. If the jeans are plain, the tee or jacket can carry more colour. This is a starting point rather than a dress code.",
          "Use the Jeans lane to find the labels that make the shape you want; each label's page sorts its denim by style, such as baggy or wide-leg. Check each retailer's current measurements and return policy before you order.",
        ],
      },
    ],
    lane: "jeans",
    laneLabel: "Find your denim",
    relatedLanes: ["jeans"],
  },
  {
    slug: "choosing-a-tee-for-layering",
    title: "The quiet tee that makes a jacket work.",
    seoTitle: "How to Choose a T-Shirt for Layering",
    excerpt: "Neckline, sleeve, length and fabric: four things to check when choosing a base layer.",
    category: "Field notes",
    publishedAt: "2026-10-27",
    author: "TrendXee editorial",
    cover: "layers",
    coverLine: "Start underneath.",
    introduction: "A jacket can be the main event, but its base layer changes the whole outfit. A plain or restrained regular-fit tee is often the easiest place to start.",
    sections: [
      {
        id: "start-at-the-neck",
        title: "Start at the neckline",
        paragraphs: [
          "A crew neck gives an open jacket a clean frame. Check how high it sits and whether you like the amount of tee visible. A tank creates a more open line, while a higher neckline makes the layers feel closer together.",
          "Try the combination with the jacket both open and closed. The base layer should feel comfortable around your neck and shoulders in either position.",
        ],
      },
      {
        id: "leave-room",
        title: "Leave room inside the jacket",
        paragraphs: [
          "A regular or closer fit is usually easier to layer beneath a fitted jacket than a very wide tee. Under a roomier overshirt, you have more freedom. Pay attention to fabric gathering around the upper arm and underarm.",
          "Move your arms, sit down and reach forward. If the layers bunch or pull, try less sleeve volume or a different jacket size. The right combination should work beyond a mirror photograph.",
        ],
      },
      {
        id: "check-the-length",
        title: "Decide how much hem to show",
        paragraphs: [
          "A tee finishing near the jacket hem keeps the outline simple. A longer tee can add another visible layer, but the difference should feel deliberate. Check the side view and try a tuck before deciding the piece is wrong.",
          "Colour can do some of the work too. A quiet neutral lets the outer layer stand out; a contrasting tee makes the opening of the jacket more noticeable.",
        ],
      },
      {
        id: "fabric-and-weather",
        title: "Match the fabric to the day",
        paragraphs: [
          "Fabric weight, texture and your local weather matter more than a label such as essential. A lighter base can feel easier under a substantial jacket; a heavier tee can hold its shape when you take that jacket off.",
          "Browse the Tees lane for everyday base layers and Outerwear for jackets and overshirts; each label's page sorts its pieces by style, such as basic or polo tees. Compare fabric details and measurements at the store before you order.",
        ],
      },
    ],
    lane: "tees",
    laneLabel: "Explore everyday layers",
    relatedLanes: ["tees", "outerwear"],
  },
];

export function findJournalArticle(slug: string) {
  return journalArticles.find((article) => article.slug === slug);
}

export function readingMinutes(article: JournalArticle) {
  const text = [article.introduction, ...article.sections.flatMap((s) => [s.title, ...s.paragraphs, ...(s.tips || [])])].join(" ");
  return Math.max(1, Math.ceil(text.split(/\s+/).length / 200));
}

export function journalDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T00:00:00+05:30`));
}
