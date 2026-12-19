/**
 * Before It Was Trending: TrendXee's reel series on how Bollywood wore today's trends decades early.
 * One page per actor. Each era names the look from the reel, garment by garment, and the pieces Indian
 * labels on TrendXee make today in that same vibe. Cards preview pieces from the TrendXee catalogue,
 * and each opens the live product view for the store's current price and stock.
 * No film stills here: the eras are told in type, so nothing unlicensed is published.
 */
export type Find = { brand: string; title: string; price: number; key: string; imageUrl: string };
export type Garment = { garment: string; pieces: readonly Find[] };
export type Era = {
  id: string;
  year: string;
  film: string;
  /** for tight spots: DDLJ, KKHH */
  short: string;
  role: string;
  look: string;
  today: string;
  todayHindi: string;
  garments: readonly Garment[];
};
export type Episode = {
  slug: string;
  number: number;
  actor: string;
  title: string;
  hindi: string;
  intro: string;
  reelDate: string;
  eras: readonly Era[];
};

export const SERIES = {
  name: "Before It Was Trending",
  hindi: "ट्रेंड बनने से पहले",
  line: "Bollywood wore it first. Indian labels make it now.",
} as const;

export const EPISODES: readonly Episode[] = [
  {
    slug: "shah-rukh-khan",
    number: 1,
    actor: "Shah Rukh Khan",
    title: "SRK was 25 years ahead",
    hindi: "शाहरुख़ 25 साल आगे था",
    intro:
      "What Gen Z calls a Pinterest aesthetic, Shah Rukh was wearing in the 90s. Three films, three looks, and the pieces Indian labels make in that exact vibe today.",
    reelDate: "2026-12-17",
    eras: [
      {
        id: "ddlj",
        year: "1995",
        film: "Dilwale Dulhania Le Jayenge",
        short: "DDLJ",
        role: "Raj",
        look: "An oversized leather jacket over a checked shirt, relaxed-fit jeans and a baseball cap, on a road trip across Europe.",
        today: "Vintage streetwear",
        todayHindi: "विंटेज स्ट्रीटवियर",
        garments: [
      {
        garment: "Oversized leather jacket",
        pieces: [
          { brand: "UNTLD", title: "Leather Jacket (Brown)", price: 6999, key: "untld.in/products/leather-jacket-brown", imageUrl: "https://cdn.shopify.com/s/files/1/0661/1478/1415/files/SKR07163.jpg?v=1796103655" },
          { brand: "ThreeSixFive", title: "VINTAGE LEATHER JACKET", price: 5295, key: "threesixfive.in/products/vintage-leather-jacket", imageUrl: "https://cdn.shopify.com/s/files/1/0937/5550/6983/files/2_1155bac7-55bd-41b3-95d5-ac0b4321aa9f.png?v=1765374362" },
          { brand: "Thriftellc", title: "LEATHER JACKET", price: 1190, key: "thriftellc.in/products/leather-jacket-3", imageUrl: "https://cdn.shopify.com/s/files/1/0643/0100/6953/files/IMG_1749.jpg?v=1797013060" },
          { brand: "urbxn.co.in", title: "URBXN Classic Black Leather Bomber Jacket – Men’s Streetwear Biker Jacket", price: 1999, key: "urbxn.co.in/products/urbxn-classic-black-leather-bomber-jacket-men", imageUrl: "https://cdn.shopify.com/s/files/1/0698/5800/1078/files/DBU_1.png?v=1777188106" },
        ],
      },
      {
        garment: "Checked shirt underneath",
        pieces: [
          { brand: "Banana Club", title: "Rustic Brown Pure Cotton Plaid Shirt", price: 1299, key: "bananaclub.co.in/products/100-_cotton_rustic_brown_plaid_shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0596/1164/3997/files/100_CottonRusticBrownPlaidShirt_7.jpg?v=1796110898" },
          { brand: "Gritstones", title: "Premium Multi-Color Plaid Checked Casual Shirt", price: 1199, key: "gritstones.com/products/gritstones-men-premium-multi-color-plaid-checked-casual-shirt-03", imageUrl: "https://cdn.shopify.com/s/files/1/0274/0086/3853/files/ZHP_1765.jpg?v=1781168470" },
          { brand: "Wrogn", title: "Checked Full Sleeve Cotton Shirt | Brown", price: 1099, key: "wrogn.com/products/checked-full-sleeve-cotton-shirt-brown-wush2572f", imageUrl: "https://cdn.shopify.com/s/files/1/0818/0305/1309/files/1_b6d2d4d5-73da-4d10-93b0-f89132286f96.jpg?v=1746191575" },
          { brand: "Numero Uno", title: "Men’s Navy Checked Utility Over Shirt", price: 2619, key: "numerounojeanswear.com/products/mens-navy-checked-utility-over-shirt-nmshfo46-navy", imageUrl: "https://cdn.shopify.com/s/files/1/0775/6700/0893/files/NMSHFO46-NVY-1_ebf0f2ab-c5e5-46b5-ae7b-260a6b9d7653.jpg?v=1796711523" },
        ],
      },
      {
        garment: "Relaxed-fit jeans",
        pieces: [
          { brand: "Tailoraedge", title: "Classic Edge Relaxed Denim In Vintage Blue", price: 1799, key: "tailoraedge.com/products/tailoraedge-classic-edge-relaxed-denim-in-indigo-blue", imageUrl: "https://cdn.shopify.com/s/files/1/0847/8316/9832/files/649-5-2.jpg?v=1780484868" },
          { brand: "Freakins", title: "Baggy Jeans", price: 2399, key: "freakins.com/products/men-light-indigo-stretchable-baggy-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0995/7995/3427/files/2_a045f2cc-ee2c-4923-83d5-e3fa929e4087.png?v=1782461939" },
          { brand: "Offduty", title: "Vintage Fade Japan Baggy Jeans", price: 1490, key: "offduty.in/products/vintage-fade-japan-baggy-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0103/1890/5441/files/Image_Jun_29_2026_05_50_52_PM_15460775-17e6-4f9a-8294-6ee0b455732f.png?v=1782738882" },
          { brand: "Numero Uno", title: "Men’s Blue Loose Fit Sustainable Jeans", price: 3299, key: "numerounojeanswear.com/products/mens-blue-loose-fit-sustainable-jeans-nmjnrk4542-light-blue", imageUrl: "https://cdn.shopify.com/s/files/1/0775/6700/0893/files/NMJNRK4542-1_2930822d-53f0-4c66-b0a5-36803fe7c875.jpg?v=1792758044" },
        ],
      },
      {
        garment: "Baseball cap",
        pieces: [
          { brand: "capthry.in", title: "Thrifted Decathlon Dark Navy Blank Baseball Cap | 10767", price: 598, key: "capthry.com/products/thrifted-decathlon-dark-navy-blank-baseball-cap-10767", imageUrl: "https://cdn.shopify.com/s/files/1/0685/4010/4785/files/1_4a3e46e9-00cc-4061-8481-d79ba012fde2.png?v=1791817515" },
          { brand: "FreeCultr", title: "Unisex Baseball Cotton Twill Cap | Black", price: 1299, key: "freecultr.com/products/unisex-baseball-cotton-twill-cap-black", imageUrl: "https://cdn.shopify.com/s/files/1/0303/4034/9996/files/Freecultr-Logo-Cap_06.gif?v=1760349674" },
          { brand: "FUAARK", title: "Classic Baseball Cap Teal Blue", price: 649, key: "fuaark.com/products/classic-baseball-cap-teal-blue", imageUrl: "https://cdn.shopify.com/s/files/1/0763/8351/9023/files/classic_baseball_teal.png?v=1771224872" },
          { brand: "urbanmonkeyindia", title: "Baddie Monkey Baddie Caddie Baseball Cap", price: 1450, key: "urbanmonkey.com/products/baddie-caddie", imageUrl: "https://cdn.shopify.com/s/files/1/0661/7423/files/UM_5th_Aug1762.jpg?v=1789973733" },
        ],
      },
        ],
      },
      {
        id: "kkhh",
        year: "1998",
        film: "Kuch Kuch Hota Hai",
        short: "KKHH",
        role: "Rahul",
        look: "Oversized college sweatshirts, sporty tees, relaxed jeans and the chains and bands that went with them.",
        today: "Retro sportswear",
        todayHindi: "रेट्रो स्पोर्ट्सवियर",
        garments: [
      {
        garment: "College sweatshirts",
        pieces: [
          { brand: "younggrandpa.co", title: "The Varsity Sweatshirt", price: 2490, key: "younggrandpa.co/products/athletic-sweatshirt", imageUrl: "https://cdn.shopify.com/s/files/1/0867/1589/2007/files/CNS_LIFESTYLE_7a35ab8f-a1c8-438f-909f-8fd1b6ee887a.jpg?v=1794591727" },
          { brand: "Botnia", title: "BOSTON - Oversized Sweatshirt", price: 2199, key: "botnia.in/products/boston-oversized-sweatshirt", imageUrl: "https://cdn.shopify.com/s/files/1/0440/6162/2423/files/Artboard5_7856d802-0e9d-48e7-b673-00805c3554f8.png?v=1794309998" },
          { brand: "Rigo", title: "Ink Blue Crew Neck Fleece Oversized Sweatshirt", price: 1349, key: "rigo.in/products/ink-blue-crew-neck-fleece-oversized-sweatshirt", imageUrl: "https://cdn.shopify.com/s/files/1/0012/8935/5319/files/mainpic_2ab2602e-68be-4358-aa94-9178e49ec2f6.jpg?v=1768623269" },
          { brand: "Leotude", title: "Men's Navy West Coast Graphic Crew Neck Sweatshirt", price: 599, key: "leotude.com/products/leotude-mens-navy-west-coast-crew-neck-sweatshirt", imageUrl: "https://cdn.shopify.com/s/files/1/0815/0948/2734/files/11_navy_west1.jpg?v=1794034332" },
        ],
      },
      {
        garment: "Sporty tees and jerseys",
        pieces: [
          { brand: "everdionofficial", title: "Ringer Tee", price: 1099, key: "everdion.com/products/ringer-tee", imageUrl: "https://cdn.shopify.com/s/files/1/0764/0147/5890/files/qjx6h7ls2wscsguayjfa.webp?v=1794898513" },
          { brand: "SIX5SIX", title: "TOP DOG JERSEY", price: 1000, key: "six5six.in/products/top-dog-jersey", imageUrl: "https://cdn.shopify.com/s/files/1/0109/3543/5330/files/IMG_3837_VSCO.jpg?v=1728023180" },
          { brand: "younggrandpa.co", title: "Y2K Hustle Rugby Jersey", price: 1690, key: "younggrandpa.co/products/y2k-hustle-rugby-jersey", imageUrl: "https://cdn.shopify.com/s/files/1/0867/1589/2007/files/Y2KJERSEYfinal.png?v=1772608823" },
          { brand: "gullylabs", title: "Gully 17 Jersey - Turf Olive", price: 2990, key: "gullylabs.com/products/gully-17-turf-olive", imageUrl: "https://cdn.shopify.com/s/files/1/0693/2385/0012/files/MG2.jpg?v=1762939004" },
        ],
      },
      {
        garment: "Relaxed jeans",
        pieces: [
          { brand: "Rookies", title: "Light Blue Extra Loose Fit Jeans", price: 1599, key: "rookiesjeans.com/products/light-blue-extra-loose-fit-jeans-1784", imageUrl: "https://cdn.shopify.com/s/files/1/0865/5237/9687/files/RJ6705_1.jpg?v=1792401653" },
          { brand: "Underrated Club", title: "Indigo Men's Baggy Jeans", price: 1999, key: "underratedclub.com/products/indigo-mens-baggy-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0839/1255/6839/files/2_6d25cf63-bc49-49b2-b45a-84f8679f9dc4.webp?v=1773059098" },
          { brand: "SNITCH", title: "Blue Super Baggy Jeans", price: 1680, key: "snitch.com/shop/washed-baggy-jeans-mp-sd1037-01/10419625984162/buy", imageUrl: "https://cdn.shopify.com/s/files/1/0420/7073/7058/files/4msd4116-01_1.jpg?v=1757352541" },
          { brand: "Numero Uno", title: "Men’s Mid Blue Loose Fit Sustainable Jeans", price: 3299, key: "numerounojeanswear.com/products/mens-mid-blue-loose-fit-sustainable-jeans-nmjnrk4537-mid-blue", imageUrl: "https://cdn.shopify.com/s/files/1/0775/6700/0893/files/NMJNRK4537-1_357e75c5-00ea-4669-a0a7-1acfa3500515.jpg?v=1792758030" },
        ],
      },
      {
        garment: "Chains and bracelets",
        pieces: [
          { brand: "Ripoff", title: "Silver cuban chain", price: 595, key: "ripoff.co.in/products/silver-cuban-chain", imageUrl: "https://cdn.shopify.com/s/files/1/0651/7676/4672/files/silver-cuban-chain-7685340.webp?v=1782887352" },
          { brand: "The Men Thing", title: "VINDEX - 16inch Pure Stainless Steel European trending Style Chain for Men & Boy", price: 699, key: "thementhing.com/products/vindex-24inch-pure-stainless-steel-european-trending-style-chain-for-men-boy", imageUrl: "https://cdn.shopify.com/s/files/1/0621/7583/8384/files/the-men-thing-ss-pendant-with-chain-vindex-16inch-pure-stainless-steel-european-trending-style-chain-for-men-boy-1272117903.png?v=1796973130" },
          { brand: "Quirksmith", title: "Simple Silver Link Chain-22 inch", price: 3500, key: "quirksmith.com/products/simple-silver-link-chain-22-inch", imageUrl: "https://cdn.shopify.com/s/files/1/1259/8127/files/simple-silver-link-chain-22-inch-quirksmith-1109787.jpg?v=1753314915" },
          { brand: "Rustlines", title: "BLACK ANCHOR CHAIN BRACELET FOR MEN", price: 499, key: "rustlines.com/products/bracelet-for-men", imageUrl: "https://cdn.shopify.com/s/files/1/0827/9588/8924/files/Untitled-1_63e68aa5-13b0-4c46-9bee-1bd04a97932c.jpg?v=1739266746" },
        ],
      },
        ],
      },
      {
        id: "mohabbatein",
        year: "2000",
        film: "Mohabbatein",
        short: "Mohabbatein",
        role: "Raj Aryan",
        look: "A classic shirt, pleated formal trousers and a sweater thrown over the shoulders.",
        today: "Old money",
        todayHindi: "ओल्ड मनी",
        garments: [
      {
        garment: "Classic shirt",
        pieces: [
          { brand: "The Hamptons", title: "Fine Count Oxford- Broad Collar and Elbow Patches Sky Blue Shirt", price: 2199, key: "thehamptons.in/products/fine-count-oxford-broad-collar-and-elbow-patches-sky-blue-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0561/5019/6358/files/1_3.png?v=1784101204" },
          { brand: "Rare Rabbit", title: "Rare Rabbit Men's Gavi Blue Cotton Spread Collar Regular Striped Shirt", price: 4099, key: "thehouseofrare.com/products/gavi-mens-shirt-blue", imageUrl: "https://cdn.shopify.com/s/files/1/0752/6435/files/RR285434__1_-hm.webp?v=1796906638" },
          { brand: "Wrogn", title: "Premium Blue Full Sleeve Striped Shirt", price: 1319, key: "wrogn.com/products/premium-blue-full-sleeve-striped-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0818/0305/1309/files/1_14da25fd-f5b3-48f9-b890-d1532430fd3b.jpg?v=1728553720" },
          { brand: "Red Tape", title: "Shirts for Men in Blue | Striped Full Sleeve Shirt", price: 1709, key: "redtape.com/products/red-tape-shirts-for-men-in-blue-stripedfull-sleeve-shirt-rfs6484", imageUrl: "https://cdn.shopify.com/s/files/1/0642/7787/2830/files/1_7e8b1f1e-a39d-4c4d-82b1-3c011545beed.jpg?v=1789984848" },
        ],
      },
      {
        garment: "Pleated trousers",
        pieces: [
          { brand: "Kotty", title: "KOTTY Men's Beige Pleated Formal Trousers", price: 899, key: "kotty.in/products/mens-beige-pleated-formal-trousers", imageUrl: "https://cdn.shopify.com/s/files/1/0745/9867/8767/files/KTTMENSPANT43_1_BEIGE.png?v=1784801312" },
          { brand: "The Pant Project", title: "Japanese Navy Straight Fit Pleated Formal Trousers", price: 3990, key: "thepantproject.com/products/japanese-navy-straight-fit-pleated-formal-trousers", imageUrl: "https://cdn.shopify.com/s/files/1/0423/3576/4634/files/10_2b93da0f-ea84-4b7d-b4c2-f4d3246f473c.jpg?v=1794092518" },
          { brand: "Warping Theories", title: "CLASSIC PLEATED TROUSERS - CREAM", price: 5990, key: "warpingtheories.com/products/classic-pleated-trousers", imageUrl: "https://cdn.shopify.com/s/files/1/0566/6560/4161/files/ORBISX_WARPINGTHEORIESMODEL_2025_10_283586.jpg?v=1763215516" },
          { brand: "ThreeSixFive", title: "Convertible Pleated Trouser – White", price: 3000, key: "threesixfive.in/products/products-convertible-pleated-trouser-white", imageUrl: "https://cdn.shopify.com/s/files/1/0937/5550/6983/files/untitled_Gemini_3_Nano_Banana_Pro__2026-03-08_08-08-58.png?v=1773405744" },
        ],
      },
      {
        garment: "Sweater over the shoulders",
        pieces: [
          { brand: "Wrogn", title: "Cashmere Blend Sweater | Blue", price: 4999, key: "wrogn.com/products/cashmere-blend-sweater-blue-wsw02fscm7212s", imageUrl: "https://cdn.shopify.com/s/files/1/0818/0305/1309/files/1_59710e18-4265-4f8c-a3ae-bf5b66bc8f7e.webp?v=1793611678" },
          { brand: "Andamen", title: "Twilight Navy Pullover", price: 4199, key: "andamen.com/products/twilight-navy-poly-rich-pullover", imageUrl: "https://cdn.shopify.com/s/files/1/0618/3183/9957/files/01_b84c0294-5153-489e-ba68-9f5664bddac4.jpg?v=1791356029" },
          { brand: "MyDesignation", title: "Tan Sweater", price: 1999, key: "mydesignation.com/products/tan-sweater", imageUrl: "https://cdn.shopify.com/s/files/1/0798/9710/0596/files/tan-sweater-sweater-mydesignation-5784997.jpg?v=1793329277" },
          { brand: "Crimsoune Club", title: "Urban Cream Sweater", price: 1819, key: "crimsouneclub.com/products/urban-cream-sweater-sw1631", imageUrl: "https://cdn.shopify.com/s/files/1/0564/8859/1552/files/download_a2ab58ab-699a-4845-972b-acf7397f6af7.jpg?v=1795520916" },
        ],
      },
        ],
      },
    ],
  },
];

export function episodeBySlug(slug: string) {
  return EPISODES.find((e) => e.slug === slug);
}

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function pieceCount(episode: Episode) {
  return episode.eras.reduce((n, era) => n + era.garments.reduce((m, g) => m + g.pieces.length, 0), 0);
}

export function brandCount(episode: Episode) {
  return new Set(episode.eras.flatMap((era) => era.garments.flatMap((g) => g.pieces.map((p) => p.brand)))).size;
}
