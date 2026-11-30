import { useEffect, useState } from "react";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

/** Shopper reviews of a brand: one star rating and one written review per signed-in shopper. */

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

function path(brand: string, rest = "") {
  return `/api/brands/${encodeURIComponent(brand)}/reviews${rest}`;
}

async function read(response: Response): Promise<BrandReviewSummary> {
  if (response.status === 401) throw new ReviewError("signed-out");
  if (!response.ok) throw new ReviewError("failed");
  return response.json();
}

export class ReviewError extends Error {
  constructor(public reason: "signed-out" | "failed") {
    super(reason === "signed-out" ? "Sign in to review." : "That didn't save. Try again.");
  }
}

export const brandReviewsQuery = (brand: string) =>
  queryOptions({
    queryKey: ["brandReviews", brand.toLowerCase()],
    queryFn: async () => read(await apiFetch(path(brand))),
    staleTime: 60_000,
    retry: 1,
  });

/** Stars are required; send `comment` ("" removes your written review) only from the full form. */
export async function saveBrandReview(brand: string, review: { rating: number; comment?: string; authorName?: string }) {
  return read(await apiFetch(path(brand), { method: "POST", body: JSON.stringify(review) }));
}

export async function deleteMyBrandReview(brand: string) {
  return read(await apiFetch(path(brand, "/mine"), { method: "DELETE" }));
}

/** "Raman Grewal" → "Raman G.": enough to feel human, never the full name or email. */
export function reviewerName(name?: string | null) {
  const parts = (name ?? "").replace(/[<>]/g, "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return undefined;
  if (parts.length === 1) return parts[0].slice(0, 40);
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`.slice(0, 40);
}

/** 29 Nov 2026 */
export function reviewDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** False on the server and during hydration, so signed-in-only UI never mismatches the server's HTML. */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export function ratingWords(average: number, count: number) {
  return `Rated ${average.toFixed(1)} out of 5 by ${count} ${count === 1 ? "shopper" : "shoppers"}`;
}
