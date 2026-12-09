import taxonomy from "./taxonomy.json";
import type { ProductAudience } from "@/lib/audience";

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
  codAvailable?: boolean;
}

export interface BrandProducts {
  underdog?: ProductMatch;
}

export interface SignalProduct extends BrandProducts {
  signalId: string;
  authorUsername: string;
  queryUsed: string;
}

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
const laneArtwork: Aesthetic[] = [
    {
    id: "tees",
    name: "TEES",
    description: "Graphic, anime, basic, polo and acid-wash T-shirts.",
    signalCount: 3200,
    trendScore: 85,
    colorPalette: ["#0f172a", "#334155", "#64748b", "#cbd5e1"],
    heroImage: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=900&q=80",
    vibeTags: ["graphic", "vintage", "oversized", "tee"],
    underdogRotation: []
  },
    {
    id: "outerwear",
    name: "OUTERWEAR",
    description: "Varsity, bomber, denim and racing jackets, plus hoodies and sweatshirts, puffers and knitwear.",
    signalCount: 4500,
    trendScore: 92,
    colorPalette: ["#1c1917", "#44403c", "#78716c", "#d6d3d1"],
    heroImage: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=900&q=80",
    vibeTags: ["jacket", "bomber", "varsity", "denim"],
    underdogRotation: []
  },
    {
    id: "jeans",
    name: "JEANS",
    description: "Baggy denim leads the way, with relaxed and straight, wide-leg, bootcut, flared and cargo fits.",
    signalCount: 0,
    trendScore: 0,
    colorPalette: ["#1e3a5f", "#64748b"],
    heroImage: "https://images.unsplash.com/photo-1584865288642-42078afe6942?w=900&q=80",
    vibeTags: ["baggy", "wide-leg", "relaxed", "denim"],
    underdogRotation: []
  },
  {
    id: "bottoms",
    name: "BOTTOMS",
    description: "Cargo and parachute pants, joggers and sweatpants, shorts and jorts, and Korean pleated trousers.",
    signalCount: 3980,
    trendScore: 88,
    colorPalette: ["#a3a3a3", "#525252", "#f5f5f4", "#0f172a"],
    heroImage: "https://images.unsplash.com/photo-1584865288642-42078afe6942?w=900&q=80",
    vibeTags: ["baggy", "cargo", "parachute", "stacked"],
    underdogRotation: []
  },
    {
    id: "anime",
    name: "ANIME",
    description: "The latest anime graphics and collabs across hoodies, tees and more.",
    signalCount: 4100,
    trendScore: 90,
    colorPalette: ["#f87171", "#ef4444", "#b91c1c", "#7f1d1d"],
    heroImage: "https://images.unsplash.com/photo-1614050212353-8386de6a15d2?w=900&q=80",
    vibeTags: ["anime", "graphic", "collab", "otaku"],
    underdogRotation: []
  },
    {
    id: "sneakers",
    name: "Sneakers",
    description: "Sneakers from independent Indian brands.",
    signalCount: 5120,
    trendScore: 96,
    colorPalette: ["#7f1d1d", "#dc2626", "#fca5a5", "#fef2f2"],
    heroImage: "",
    vibeTags: ["sneakers", "Indian brands"],
    underdogRotation: []
  },
    {
    id: "sportswear",
    name: "SPORTSWEAR",
    description: "Sports jerseys, gym and training wear, tracksuits and track pants.",
    signalCount: 1890,
    trendScore: 78,
    colorPalette: ["#facc15", "#78716c", "#1c1917", "#e7e5e4"],
    heroImage: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=900&q=80",
    vibeTags: ["stringer", "tapered", "compression", "fit-gear"],
    underdogRotation: []
  },
    {
    id: "shirts",
    name: "SHIRTS",
    description: "Linen, printed and Cuban-collar shirts, plus overshirts and flannels.",
    signalCount: 0,
    trendScore: 0,
    colorPalette: ["#fde047", "#eab308", "#a16207", "#713f12"],
    heroImage: "",
    vibeTags: ["button-down", "linen", "prints"],
    underdogRotation: []
  },
    {
    id: "caps",
    name: "CAPS & ACCESSORIES",
    description: "Caps and headwear, jewellery, sunglasses, bags and slings, and watches.",
    signalCount: 2610,
    trendScore: 82,
    colorPalette: ["#e5e7eb", "#9ca3af", "#f59e0b", "#111827"],
    heroImage: "https://images.unsplash.com/photo-1521369909029-2afed882baee?w=900&q=80",
    vibeTags: ["trucker", "snapback", "logo", "headwear"],
    underdogRotation: []
  },
  ];
export const aesthetics = Object.entries(taxonomy).map(([key, [name]]) => ({
  ...laneArtwork.find((lane) => lane.id === key.toLowerCase())!,
  name: name as string,
}));

