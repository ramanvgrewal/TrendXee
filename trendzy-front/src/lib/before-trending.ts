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
  /** short name for buttons: SRK, Salman */
  nick: string;
  title: string;
  hindi: string;
  intro: string;
  closing: { line: string; accent: string; hindi: string };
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
    nick: "SRK",
    title: "SRK was 25 years ahead",
    hindi: "शाहरुख़ 25 साल आगे था",
    intro:
      "What Gen Z calls a Pinterest aesthetic, Shah Rukh was wearing in the 90s. Three films, three looks, and the pieces Indian labels make in that exact vibe today.",
    closing: { line: "New names.", accent: "Old fashion.", hindi: "पुरानी चीज़ें, नया नाम" },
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
  {
    slug: "salman-khan",
    number: 2,
    actor: "Salman Khan",
    nick: "Salman",
    title: "Salman's most iconic look was an accident",
    hindi: "सलमान का सबसे iconic look एक accident था",
    intro:
      "A shirt that didn't fit made the ripped jeans famous. Four looks we grew up copying, and the pieces Indian labels make in that same vibe today.",
    closing: { line: "Then the dance steps.", accent: "Now the wardrobe.", hindi: "बचपन में dance steps, आज wardrobe" },
    reelDate: "2026-12-19",
    eras: [
      {
        id: "jaane-jaana",
        year: "1998",
        film: "Pyaar Kiya To Darna Kya",
        short: "O O Jaane Jaana",
        role: "Suraj",
        look: "Pale ripped jeans, a black belt and a blue guitar. By his own account the shirt and jacket made for the song didn't fit, so he did the shoot without them.",
        today: "Distressed denim",
        todayHindi: "डिस्ट्रेस्ड डेनिम",
        garments: [
      {
        garment: "Ripped pale jeans",
        pieces: [
          { brand: "Foulchild", title: "Knee Ripped Baggy Jeans | Beige", price: 1149, key: "foulchild.in/products/beige-ripped-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0591/2209/0054/files/Foulchild-04_15.jpg?v=1743253985" },
          { brand: "Powerlook", title: "Blue Distressed Washed Baggy Jeans", price: 1899, key: "powerlook.in/products/blue-distressed-washed-baggy-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0750/2685/8234/files/5_dff47cec-6cb3-4251-8d1a-a4a3096cb499.jpg?v=1790746853" },
          { brand: "Gritstones", title: "Light Blue Washed Distressed Straight Fit Denim Jeans", price: 1899, key: "gritstones.com/products/light-blue-washed-distressed-straight-fit-denim-jeans-6", imageUrl: "https://cdn.shopify.com/s/files/1/0274/0086/3853/files/1_ff2f39fc-fc93-479f-bf39-8ff0fee95cd1.jpg?v=1796619719" },
          { brand: "B5IVE", title: "B5ive Distressed Men's Baggy Fit", price: 2395, key: "b5ive.in/products/male-b5ive-disstressed", imageUrl: "https://cdn.shopify.com/s/files/1/0822/6154/1162/files/B5IVE04270.jpg?v=1765356313" },
        ],
      },
      {
        garment: "Torn at the knee",
        pieces: [
          { brand: "fibonacciindia", title: "Midnight Distressed Baggy Jeans", price: 2099, key: "fibonacciindia.com/products/midnight-distressed-baggy-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0906/2409/8676/files/2_c50f452a-5469-4038-ae6b-27cf40dff18c.jpg?v=1751277035" },
          { brand: "Bene Kleed", title: "Men Dusty Navy Baggy Distressed Jean", price: 1599, key: "benekleed.com/products/bomdt138z-fw0003-w406", imageUrl: "https://cdn.shopify.com/s/files/1/0751/4914/8434/files/1_0f53721f-0461-4c1d-a596-ebee86aa9ef0.jpg?v=1796296769" },
          { brand: "Foulchild", title: "Ripped Flared Jeans | Light Blue", price: 1444, key: "foulchild.in/products/mens-flared-jeans-light-blue", imageUrl: "https://cdn.shopify.com/s/files/1/0591/2209/0054/files/Faul_child-_Style_020032.jpg?v=1744450055" },
          { brand: "SNITCH", title: "Vanguard Blue Distressed Bootcut Jeans", price: 1799, key: "snitch.com/shop/vanguard-blue-distressed-bootcut-jeans-mp-sd1026-01/10419632341154/buy", imageUrl: "https://cdn.shopify.com/s/files/1/0420/7073/7058/files/75db079660940b311d70892d7a78134b.webp?v=1721236046" },
        ],
      },
        ],
      },
      {
        id: "judwaa",
        year: "1997",
        film: "Judwaa",
        short: "Judwaa",
        role: "Raja and Prem",
        look: "Fitted tank tops with denim in orange and purple. For the 2017 remake he sent the styling team his own acid-wash jeans, because the same fashion was back.",
        today: "Acid wash and tanks",
        todayHindi: "एसिड वॉश और टैंक",
        garments: [
      {
        garment: "Fitted tank tops",
        pieces: [
          { brand: "Heganwalk", title: "Tank Top: Black", price: 599, key: "heganwalk.com/products/tank-top-black", imageUrl: "https://cdn.shopify.com/s/files/1/0742/6618/1916/files/Screenshot2026-04-20at3.04.55PM.png?v=1776678857" },
          { brand: "wolfit_athleisure", title: "Wolfit Legacy Mesh Stringer-Black", price: 549, key: "wolfit.in/products/bold-legacy-stringer-black", imageUrl: "https://cdn.shopify.com/s/files/1/0586/6599/2301/files/rn-image_picker_lib_temp_98bb0ac3-a108-4ba5-a9b3-35dd139e98df.png?v=1782906724" },
          { brand: "Aesthetic Nation", title: "Thrive Deepcut Vest Maroon", price: 849, key: "aestheticnation.co.in/products/deepcut-thrive-tank-maroon", imageUrl: "https://cdn.shopify.com/s/files/1/0053/7074/0800/files/RICH138_3_115ffade-7993-483e-8ca4-9520ab43959b.jpg?v=1721390578" },
          { brand: "Wear Duds", title: "SLEEVELESS TANK GYM T-SHIRT ORANGE", price: 799, key: "wearduds.com/products/sleeveless-tank-gym-t-shirt-orange", imageUrl: "https://cdn.shopify.com/s/files/1/0668/8073/3418/files/sleeveless-tank-gym-t-shirt-orange-mens-activewear_2.png?v=1791998337" },
        ],
      },
      {
        garment: "Colourful denim",
        pieces: [
          { brand: "Foulchild", title: "Classic Baggy Jeans | Rust Brown", price: 1144, key: "foulchild.in/products/plain-baggy-brown-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0591/2209/0054/files/1L9A9583.jpg?v=1724826101" },
          { brand: "SIX5SIX Street", title: "90S DENIM ORANGE-UNISEX", price: 999, key: "six5sixstreet.com/products/90s-denim-3", imageUrl: "https://cdn.shopify.com/s/files/1/0261/6518/2569/products/116.jpg?v=1646393967" },
          { brand: "SIX5SIX", title: "Cloud Dust Jeans", price: 2600, key: "six5six.in/products/cloud-dust-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0109/3543/5330/files/57713EB6-D5AB-4088-AC29-86871D60AC7A.jpg?v=1712383503" },
          { brand: "SNITCH", title: "Void Green Baggy Fit Jeans", price: 1692, key: "snitch.com/shop/void-green-baggy-fit-jeans-mp-sd1007-02/10419635257506/buy", imageUrl: "https://cdn.shopify.com/s/files/1/0420/7073/7058/files/4MSD3639-04-3228.jpg?v=1700831205" },
        ],
      },
      {
        garment: "Acid and faded washes",
        pieces: [
          { brand: "Imaginary Scene", title: "Distort Blue | Vintage Acid Wash Wide Leg Jeans", price: 899, key: "imaginaryscene.in/products/distort-blue-vintage-acid-wash-wide-leg-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0650/4749/4826/files/DistortBlue_5.jpg?v=1792076700" },
          { brand: "Offduty", title: "Acid Drip Distressed Bootcut Jeans", price: 1990, key: "offduty.in/products/acid-drip-distressed-bootcut-jeans", imageUrl: "https://cdn.shopify.com/s/files/1/0103/1890/5441/files/831CDF55-8157-4F9F-83C0-6DEA93E52DA8.png?v=1796626068" },
          { brand: "ThreeSixFive", title: "Classic Stone Wash Denim- Relaxed Fit", price: 3499, key: "threesixfive.in/products/classic-stone-wash-denim", imageUrl: "https://cdn.shopify.com/s/files/1/0937/5550/6983/files/CLASSIC_STONE_WASH_DENIM.jpg?v=1771926450" },
          { brand: "UNTLD", title: "Vintage Light Wash Jeans Layered Waistband", price: 1199, key: "untld.in/products/vintage-light-wash-jeans-layered-waistband", imageUrl: "https://cdn.shopify.com/s/files/1/0661/1478/1415/files/SKR02734.jpg?v=1790692533" },
        ],
      },
        ],
      },
      {
        id: "just-chill",
        year: "2005",
        film: "Maine Pyaar Kyun Kiya, Partner and Wanted",
        short: "Just Chill",
        role: "Sameer, Prem and Radhe",
        look: "Loud printed shirts in 2005, a small silver earring in 2007 and a red paisley bandana in 2009.",
        today: "Y2K accessories",
        todayHindi: "Y2K एक्सेसरीज़",
        garments: [
      {
        garment: "Printed shirts",
        pieces: [
          { brand: "kartikaymittal", title: "Oversized Floral Linen Shirt", price: 899, key: "colada.in/products/oversized-floral-linen-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0918/2753/6147/files/IMG_20260327_235742.jpg?v=1774636288" },
          { brand: "5FEET11", title: "Hibiscus Hawaiian Red Printed Shirt", price: 1499, key: "5feet11.com/products/hibiscus-hawaiian-red-printed-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0683/8947/0389/files/Hibiscus3.jpg?v=1780594373" },
          { brand: "PRKHR", title: "Floral Summer Shirt Yellow", price: 4399, key: "prkhr.shop/products/floral-summer-shirt-yellow", imageUrl: "https://cdn.shopify.com/s/files/1/0279/5362/7214/files/3_c7672aff-7144-4755-bfb3-dafacb995ba2.jpg?v=1773036837" },
          { brand: "Bene Kleed", title: "Men Relaxed Floral Print Resort Collar Shirt", price: 699, key: "benekleed.com/products/bomch386x-fw0675-c241", imageUrl: "https://cdn.shopify.com/s/files/1/0751/4914/8434/files/file_5a4ea89a-e71d-4af6-af36-17c815dff6e4.jpg?v=1786814939" },
        ],
      },
      {
        garment: "One earring",
        pieces: [
          { brand: "Drip Overdose", title: "Non-pierced earring", price: 499, key: "dripoverdose.in/products/cross-non-pierced-earrings", imageUrl: "https://cdn.shopify.com/s/files/1/0877/8527/5665/files/53EB8EAF-BC3B-4CA7-A8A1-E3B1E500BEEA.jpg?v=1767959027" },
          { brand: "Voylla", title: "Men Collection Silver American Diamond Enamel Rectangular Stud Earring for Men", price: 419, key: "voylla.com/products/men-oxidised-enamel-ad-stud-vmjai46671", imageUrl: "https://cdn.shopify.com/s/files/1/0610/9472/3750/files/VMJAI46671_CS.jpg?v=1793348290" },
          { brand: "Voylla", title: "Men Collection Oxidised Silver Princess Cut American Diamond Square Stud Earring for Men", price: 419, key: "voylla.com/products/men-oxidised-princess-ad-stud-vmjai46672", imageUrl: "https://cdn.shopify.com/s/files/1/0610/9472/3750/files/VMJAI46672_CS.jpg?v=1793348289" },
          { brand: "Voylla", title: "Men Collection Silver American Diamond Hexagon Stud Earring for Men with Everyday and Classic Styling", price: 419, key: "voylla.com/products/men-oxidised-hexagon-ad-stud-vmjai46673", imageUrl: "https://cdn.shopify.com/s/files/1/0610/9472/3750/files/VMJAI46673_CS.jpg?v=1793348288" },
        ],
      },
      {
        garment: "Bandana and paisley prints",
        pieces: [
          { brand: "Urban Theka", title: "Black Bandana T-shirt", price: 2499, key: "urbantheka.in/products/black-printed-t-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0553/2444/2787/files/DSC01312-1.jpg?v=1711953172" },
          { brand: "SNITCH", title: "Mosaic Bandana Navy Shirt", price: 799, key: "snitch.com/shop/mosaic-bandana-navy-shirt-mp-ss1018-01/10419638075554/buy", imageUrl: "https://cdn.shopify.com/s/files/1/0420/7073/7058/products/1ST.jpg?v=1679642034" },
          { brand: "Crunk Thread", title: "Bandana All Over Print T-shirt", price: 599, key: "crunkthread.com/products/bandana-all-over-print-t-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0740/5685/9871/files/bandana-left-side.jpg?v=1738675525" },
          { brand: "Veirdo", title: "Paisley White All Over Print Oversized Exclusive Shirt", price: 1049, key: "veirdo.in/products/paisley-white-all-over-print-oversized-exclusive-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/1982/7331/files/Artboard49_45.jpg?v=1782716020" },
        ],
      },
        ],
      },
      {
        id: "dabangg",
        year: "2010",
        film: "Dabangg",
        short: "Dabangg",
        role: "Chulbul Pandey",
        look: "Aviators, then the move everyone copied: glasses off, tucked into the back of the shirt collar.",
        today: "Aviator season",
        todayHindi: "एविएटर सीज़न",
        garments: [
      {
        garment: "Aviators",
        pieces: [
          { brand: "The Men Thing", title: "2173 STEALTH PILOT - Aviator Style - HD Polarised Sunglasses for Men - UV400 Protection, Stainless Steel Frame", price: 999, key: "thementhing.com/products/2173-stealth-pilot-aviator-style-hd-polarised-sunglasses-for-men-uv400-protection-stainless-steel-frame", imageUrl: "https://cdn.shopify.com/s/files/1/0621/7583/8384/files/the-men-thing-sunglasses-2173-stealth-pilot-aviator-style-hd-polarised-sunglasses-for-men-uv400-protection-stainless-steel-frame-1267535589.png?v=1794834990" },
          { brand: "Hashtag Eyewears", title: "Crythra | Grey Large Full Rim Aviator Sunglasses for Men [Polarized]", price: 1099, key: "hashtageyewears.com/products/crythra-grey-large-full-rim-aviator-sunglasses-for-men-polarized", imageUrl: "https://cdn.shopify.com/s/files/1/0672/3682/3288/files/crythra-grey-large-full-rim-aviator-sunglasses-for-men.webp?v=1795592237" },
          { brand: "Opium Eyewear", title: "OPIUM Skate Men Aviator Uv Protection Sunglasses", price: 3290, key: "opiumeyewear.com/products/op-10566-c03-56-opium-skate-men-aviator-uv-protection-sunglasses", imageUrl: "https://cdn.shopify.com/s/files/1/0613/5188/7027/files/OP-10566-C03-56-1.jpg?v=1792409586" },
          { brand: "Voyage Eyewear", title: "Signature Aviator | Golden & Black Sunglasses | Grey Lens - MG7151", price: 1599, key: "voyageeyewear.com/products/aviator-sunglasses-for-men-women-grey-lens-golden-black-frame-mg7151", imageUrl: "https://cdn.shopify.com/s/files/1/0238/8312/0717/files/9910MG7151_1.jpg?v=1750321503" },
        ],
      },
      {
        garment: "A collar to hang them on",
        pieces: [
          { brand: "Bonkers Corner", title: "Clean White Cotton Shirt", price: 1999, key: "bonkerscorner.com/products/clean-white-cotton-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0653/0541/1684/files/Clean_White_Cotton_Shirt_6.jpg?v=1793256514" },
          { brand: "MyDesignation", title: "Striped: Classic White Shirt", price: 1199, key: "mydesignation.com/products/striped-classic-white-shirt", imageUrl: "https://cdn.shopify.com/s/files/1/0798/9710/0596/files/striped-classic-white-shirt-shirt-mydesignation-5432624.jpg?v=1780132870" },
          { brand: "Crimsoune Club", title: "Refined Clean White Shirt", price: 1399, key: "crimsouneclub.com/products/refined-clean-white-shirt-ssh2360-1", imageUrl: "https://cdn.shopify.com/s/files/1/0564/8859/1552/files/download_204664d7-7b54-4aa3-a62d-a59eeeb74242.jpg?v=1795520901" },
          { brand: "SNITCH", title: "Lining White Shirt", price: 999, key: "snitch.com/shop/lining-white-shirt-mp-ss1008-04/10419639189666/buy", imageUrl: "https://cdn.shopify.com/s/files/1/0420/7073/7058/products/Snitch_Feb3rd_22_4193.jpg?v=1644564601" },
        ],
      },
        ],
      },
    ],
  },
];

/** The series is told in parts, oldest first: Part 1 is Shah Rukh, Part 2 is Salman. Append new ones at the end. */
export const partName = (episode: Episode) => `Part ${episode.number}`;

/** The newest episode: the homepage band always shows this one. */
export const LATEST_EPISODE = EPISODES[EPISODES.length - 1];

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
