import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AuthModal } from "@/components/AuthModal";
import { StarPicker, Stars } from "@/components/edit/Stars";
import { useSession } from "@/lib/useTrendActions";
import { brandReviewsQuery, ratingWords, ReviewError, reviewDate, reviewerName, saveBrandReview, useHydrated } from "@/lib/reviews";

/**
 * The brand's shopper rating inside a product story: its stars, the latest written review,
 * a quick star rating of the brand, and the way to its full reviews on the brand page.
 */
export function BrandRatingPanel({ brand, onRated }: { brand: string; onRated?: (average: number | null, count: number) => void }) {
  const session = useSession();
  const isSignedIn = useHydrated() && session.isSignedIn;
  const user = session.user;
  const queryClient = useQueryClient();
  const query = brandReviewsQuery(brand);
  const { data, isError } = useQuery(query);
  const [authOpen, setAuthOpen] = useState(false);
  const rate = useMutation({
    mutationFn: (stars: number) => saveBrandReview(brand, { rating: stars, authorName: reviewerName(user?.name) }),
    onSuccess: (next) => {
      queryClient.setQueryData(query.queryKey, next);
      onRated?.(next.average, next.count);
      toast.success(`Rating saved for ${brand}`);
    },
    onError: (error) => {
      if (error instanceof ReviewError && error.reason === "signed-out") setAuthOpen(true);
      else toast.error("Your rating didn't save. Try again.");
    },
  });
  const mine = data?.mine?.rating ?? 0;
  const latest = data?.reviews?.[0];
  const reviewsHref = `/brand/${encodeURIComponent(brand)}#reviews`;

  return (
    <section aria-labelledby="brand-rating-heading" className="mt-9 border-t border-ink/15 pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 id="brand-rating-heading" className="font-display text-[1.5rem] font-bold leading-tight">{brand}, rated by shoppers</h3>
        <a href={reviewsHref} className="text-[14px] font-semibold underline decoration-ink/30 underline-offset-4 hover:text-[var(--signal)]">
          {data?.reviewCount ? (data.reviewCount === 1 ? "Read the review" : `Read all ${data.reviewCount} reviews`) : "See the brand page"}
        </a>
      </div>

      {data?.average && data.count ? (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
          <Stars value={data.average} size={18} label={ratingWords(data.average, data.count)} />
          <b className="font-semibold tabular-nums">{data.average.toFixed(1)}</b>
          <span className="text-ink/65">from {data.count} {data.count === 1 ? "shopper" : "shoppers"}</span>
        </p>
      ) : (
        <p className="mt-3 text-[15px] text-ink/65">{isError ? "Ratings didn't load." : `No ratings yet. Bought from ${brand}? Rate the brand below.`}</p>
      )}

      {latest && (
        <figure className="mt-4 border-l-2 border-[var(--signal)] pl-4">
          <blockquote className="line-clamp-3 text-[15px] leading-relaxed">{latest.comment}</blockquote>
          <figcaption className="mt-1 text-[13px] text-ink/60">
            {latest.mine ? "You" : latest.authorName || "TrendXee shopper"}, {reviewDate(latest.updatedAt ?? latest.createdAt)}
          </figcaption>
        </figure>
      )}

      <div className="mt-5">
        <StarPicker
          value={mine}
          onChange={(stars) => (isSignedIn ? rate.mutate(stars) : setAuthOpen(true))}
          label={`Rate ${brand}`}
          size={28}
          disabled={rate.isPending}
        />
        <p className="mt-1 text-[13px] text-ink/60">
          {mine ? `You gave ${brand} ${mine} ${mine === 1 ? "star" : "stars"}. Tap to change it, or write a review on the brand page.`
            : isSignedIn ? `Tap a star to rate ${brand} as a label.` : `Sign in to rate ${brand}.`}
        </p>
      </div>
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </section>
  );
}
