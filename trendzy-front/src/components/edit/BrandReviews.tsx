import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AuthModal } from "@/components/AuthModal";
import { StarPicker, Stars } from "@/components/edit/Stars";
import { useSession } from "@/lib/useTrendActions";
import {
  brandReviewsQuery, deleteMyBrandReview, ratingWords, ReviewError, reviewDate, reviewerName, saveBrandReview, useHydrated,
  type BrandReviewSummary,
} from "@/lib/reviews";

const MAX = 1000;

/** The brand's rating for the page hero; follows the reviews below once they have loaded. */
export function useBrandRating(brand: string, initialAverage?: number | null, initialCount?: number | null) {
  const { data } = useQuery(brandReviewsQuery(brand));
  return data ? { average: data.average, count: data.count } : { average: initialAverage ?? null, count: initialCount ?? 0 };
}

/** The label's stars under its name: the shopper average, or five empty stars and the way to rate it first. */
export function HeroRating({ brand, average, count }: { brand: string; average: number | null; count: number }) {
  const rated = !!average && count > 0;
  return (
    <a
      href="#reviews"
      aria-label={rated ? `${ratingWords(average!, count)}. Read the reviews` : `No shopper ratings yet. Rate ${brand}`}
      className="group/rating flex w-fit flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px]"
    >
      <Stars value={rated ? average! : 0} size={24} />
      {rated ? (
        <>
          <b className="font-display text-[1.6rem] font-bold leading-none tabular-nums">{average!.toFixed(1)}</b>
          <span className="text-ink/65 underline decoration-ink/25 underline-offset-4 group-hover/rating:text-[var(--signal)]">
            {count.toLocaleString("en-IN")} shopper {count === 1 ? "rating" : "ratings"}
          </span>
        </>
      ) : (
        <>
          <span className="text-ink/65">No ratings yet</span>
          <span className="font-semibold underline decoration-ink/30 underline-offset-4 group-hover/rating:text-[var(--signal)]">Rate {brand}</span>
        </>
      )}
    </a>
  );
}

/**
 * Shopper reviews of a label: the average and spread of stars, the shopper's own review form,
 * and written reviews, newest first. One rating and one review per signed-in shopper.
 */
export function BrandReviews({ brand }: { brand: string }) {
  const session = useSession();
  const hydrated = useHydrated();
  const isSignedIn = hydrated && session.isSignedIn;
  const user = session.user;
  const queryClient = useQueryClient();
  const query = brandReviewsQuery(brand);
  const { data, isLoading, isError, refetch } = useQuery(query);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const textId = useId();
  const mine = data?.mine;

  // Open with the shopper's own review filled in, until they start editing.
  useEffect(() => {
    if (touched || !mine) return;
    setStars(mine.rating ?? 0);
    setText(mine.comment ?? "");
  }, [mine, touched]);

  const failed = (error: unknown) => {
    if (error instanceof ReviewError && error.reason === "signed-out") setAuthOpen(true);
    else toast.error("Your review didn't save. Try again.");
  };
  const save = useMutation({
    mutationFn: () => saveBrandReview(brand, { rating: stars, comment: text.trim(), authorName: reviewerName(user?.name) }),
    onSuccess: (next: BrandReviewSummary) => {
      queryClient.setQueryData(query.queryKey, next);
      setTouched(false);
      toast.success(mine ? "Review updated" : "Review posted");
    },
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: () => deleteMyBrandReview(brand),
    onSuccess: (next: BrandReviewSummary) => {
      queryClient.setQueryData(query.queryKey, next);
      setStars(0);
      setText("");
      setTouched(false);
      toast("Review removed");
    },
    onError: failed,
  });

  const average = data?.average ?? null;
  const count = data?.count ?? 0;
  const reviews = data?.reviews ?? [];
  const shownAs = reviewerName(user?.name) ?? "TrendXee shopper";

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-[clamp(3rem,6vw,5rem)] scroll-mt-20 border-t border-ink pt-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 id="reviews-heading" className="font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold tracking-[-0.035em]">Shopper reviews</h2>
        <p className="max-w-[34rem] text-[14px] text-ink/65">
          Stars and notes from signed-in TrendXee shoppers about {brand} as a label: fit, fabric, delivery and returns.
        </p>
      </div>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          {average && count ? (
            <div>
              <p className="font-display text-[clamp(4rem,8vw,6rem)] font-bold leading-none tracking-[-0.04em] tabular-nums">{average.toFixed(1)}</p>
              <Stars value={average} size={22} label={ratingWords(average, count)} className="mt-3" />
              <p className="mt-2 text-[15px] text-ink/65">from {count} {count === 1 ? "shopper" : "shoppers"}</p>
              <dl className="mt-6 grid gap-2">
                {(["5", "4", "3", "2", "1"] as const).map((s) => {
                  const n = data?.spread?.[s] ?? 0;
                  return (
                    <div key={s} className="grid grid-cols-[3.75rem_minmax(0,1fr)_2rem] items-center gap-3 text-[13px]">
                      <dt className="font-semibold">{s} {s === "1" ? "star" : "stars"}</dt>
                      <dd className="h-2 bg-cream" aria-hidden><span className="block h-full bg-ink" style={{ width: `${count ? (n / count) * 100 : 0}%` }} /></dd>
                      <dd className="text-right tabular-nums text-ink/65">{n}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          ) : !isLoading && (
            <div>
              <p className="font-display text-[2rem] font-bold leading-tight">No reviews yet</p>
              <p className="mt-2 text-[15px] text-ink/65">Bought from {brand}? Your stars help the next shopper decide.</p>
            </div>
          )}

          <div className="mt-8 border-t border-ink/15 pt-6">
            {isSignedIn ? (
              <form
                onSubmit={(e) => { e.preventDefault(); if (stars) save.mutate(); }}
                className="flex flex-col"
              >
                <p className="text-[15px] font-semibold">{mine ? "Your rating" : `Rate ${brand}`}</p>
                <div className="mt-2">
                  <StarPicker value={stars} onChange={(s) => { setStars(s); setTouched(true); }} label={`Your rating of ${brand}`} disabled={save.isPending} />
                </div>
                <label htmlFor={textId} className="mt-4 text-[14px] font-semibold">
                  Your review <span className="font-normal text-ink/55">(optional)</span>
                </label>
                <textarea
                  id={textId}
                  value={text}
                  maxLength={MAX}
                  rows={4}
                  onChange={(e) => { setText(e.target.value); setTouched(true); }}
                  placeholder="Fit, fabric, delivery, returns: what should the next shopper know?"
                  className="mt-2 w-full resize-y border border-ink/25 bg-transparent p-3 text-[16px] leading-relaxed placeholder:text-ink/45 focus:border-ink"
                  disabled={save.isPending}
                />
                <span className="mt-1 self-end text-[12px] tabular-nums text-ink/50" aria-live="polite">{text.length}/{MAX}</span>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <button
                    type="submit"
                    disabled={!stars || save.isPending}
                    className="inline-flex min-h-[48px] items-center bg-ink px-6 text-[15px] font-semibold text-paper transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {save.isPending ? "Saving…" : mine ? "Update review" : "Post review"}
                  </button>
                  {mine && (
                    <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="min-h-11 text-[14px] font-semibold underline decoration-ink/30 underline-offset-4 hover:text-[var(--signal)]">
                      Remove my review
                    </button>
                  )}
                </div>
                {!stars && <p className="mt-2 text-[13px] text-ink/55">Pick from 1 to 5 stars to post.</p>}
                <p className="mt-3 text-[12px] text-ink/55">Shown as “{shownAs}”. Your email is never shown.</p>
              </form>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-[15px]">Sign in to rate {brand} and write a review.</p>
                <button type="button" onClick={() => setAuthOpen(true)} className="inline-flex min-h-[48px] items-center bg-ink px-6 text-[15px] font-semibold text-paper hover:opacity-85">
                  Sign in to review
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0">
          {isLoading && <p className="text-[15px] text-ink/60">Loading reviews…</p>}
          {isError && (
            <p role="status" className="text-[15px] text-ink/70">
              Reviews didn't load.{" "}
              <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
            </p>
          )}
          {data && reviews.length === 0 && (
            <p className="text-[15px] text-ink/65">
              {count ? `${count} ${count === 1 ? "shopper has" : "shoppers have"} rated ${brand}; no written reviews yet.` : "Written reviews will show up here."}
            </p>
          )}
          {reviews.length > 0 && (
            <ul className="border-t border-ink/15">
              {reviews.map((r) => {
                const edited = r.updatedAt && r.createdAt && r.updatedAt.slice(0, 16) !== r.createdAt.slice(0, 16);
                return (
                  <li key={r.id} className="border-b border-ink/15 py-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {r.rating ? <Stars value={r.rating} size={15} label={`${r.rating} out of 5 stars`} /> : null}
                      <span className="text-[14px] font-semibold">{r.mine ? "You" : r.authorName || "TrendXee shopper"}</span>
                      <span className="text-[13px] text-ink/55">{reviewDate(r.updatedAt ?? r.createdAt)}{edited ? " (edited)" : ""}</span>
                    </div>
                    <p className="mt-2 max-w-[65ch] whitespace-pre-line break-words text-[16px] leading-relaxed">{r.comment}</p>
                  </li>
                );
              })}
            </ul>
          )}
          {data && data.reviewCount > reviews.length && (
            <p className="mt-4 text-[13px] text-ink/60">Showing the latest {reviews.length} of {data.reviewCount} reviews.</p>
          )}
        </div>
      </div>
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </section>
  );
}

