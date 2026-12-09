import { pageSeo } from "@/lib/seo";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { TrendBoard } from "@/components/TrendBoard";
import { AuthModal } from "@/components/AuthModal";
import { Cta, CtaArrow, ctaClass } from "@/components/Cta";
import { archivedPiecesKey, archivedTrendsKey, getArchivedPieces, getArchivedTrends } from "@/lib/archiveApi";
import { currentUserQuery } from "@/lib/user";

export const Route = createFileRoute("/archive")({
  head: () => pageSeo({ title: "Your saved fashion archive — TrendXee", description: "Your personal collection of saved TrendXee products and brands. Sign in to revisit your fashion discoveries and retailer links.", path: "/archive", noindex: true }),
  component: ArchivePage,
});

function ArchivePage() {
  const { data: user, isLoading: isUserLoading } = useQuery(currentUserQuery);
  const isAuthenticated = !!user;
  const [authOpen, setAuthOpen] = useState(false);

  const trends = useQuery({
    queryKey: archivedTrendsKey,
    queryFn: getArchivedTrends,
    enabled: isAuthenticated,
    staleTime: 60_000,
  });
  const pieces = useQuery({
    queryKey: archivedPiecesKey,
    queryFn: getArchivedPieces,
    enabled: isAuthenticated,
    staleTime: 60_000,
  });
  const loading = isUserLoading || trends.isLoading || pieces.isLoading;
  const error = trends.isError || pieces.isError;
  const items = [...(trends.data ?? []), ...(pieces.data ?? [])].sort((a, b) => Date.parse(b.archivedAt) - Date.parse(a.archivedAt));
  const retry = () => { if (trends.isError) void trends.refetch(); if (pieces.isError) void pieces.refetch(); };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 pb-28 pt-12 sm:px-8 lg:pt-20">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="enter-fade eyebrow text-ink/70">Your corner of the board</p>
          <h1 className="h-page mt-4 overflow-hidden pb-[0.1em]">
            <span className="enter-line block">
              The <em className="italic text-clay">archive.</em>
            </span>
          </h1>
        </div>
        {isAuthenticated && !loading && !error && items.length > 0 && (
          <p className="meta">
            {items.length} saved {items.length === 1 ? "piece" : "pieces"}
          </p>
        )}
      </div>

      <div className="mt-14">
        {isUserLoading || (isAuthenticated && loading) ? (
          <ArchiveSkeleton />
        ) : !isAuthenticated ? (
          <Notice
            title="Sign in to keep a board of your own."
            body="Save the pieces you like and come back to them whenever you want."
            steps
            action={
              <Cta magnetic>
                <button type="button" onClick={() => setAuthOpen(true)} className={ctaClass("primary", "lg")}>
                  Sign in
                </button>
              </Cta>
            }
          />
        ) : error && items.length === 0 ? (
          <Notice
            title="Your archive didn't load."
            body="We couldn't reach your saved pieces just now. They're safe — try again in a moment."
            action={
              <button type="button" onClick={retry} className={ctaClass("primary")}>
                Try again
              </button>
            }
          />
        ) : items.length === 0 ? (
          <Notice
            title="Nothing saved yet."
            body="Start with a lane that's close to your wardrobe and save what catches your eye."
            steps
            action={
              <Link to="/lanes" className={ctaClass("primary", "lg")}>
                Browse the lanes <CtaArrow />
              </Link>
            }
          />
        ) : (
          <>
            <p className="mb-10 max-w-2xl text-[14px] leading-relaxed text-ink/70">
              Saved pieces stay here even after they leave TrendXee. Removing one that has left can't be undone.
            </p>
            {error && <p role="status" className="mb-4 text-sm text-ink/75">
              Some saved pieces couldn’t load. <button type="button" onClick={retry} className="min-h-11 font-semibold underline underline-offset-4">Try again</button>
            </p>}
            <TrendBoard items={items} />
          </>
        )}
      </div>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

const SAVING_STEPS = [
  "Tap Save to archive on a piece you like.",
  "It lands here with the label and a link to its store.",
  "It stays here, even after it leaves TrendXee.",
];

function Notice({
  title,
  body,
  action,
  steps = false,
}: {
  title: string;
  body: string;
  action: React.ReactNode;
  /** Show how saving works beside the message. */
  steps?: boolean;
}) {
  return (
    <div className="fibre grid gap-12 rounded-[2px] bg-raised px-6 py-14 ring-1 ring-border sm:px-12 sm:py-16 lg:grid-cols-12 lg:px-16">
      <div className={steps ? "lg:col-span-7" : "lg:col-span-9"}>
        <h2 className="max-w-xl font-display text-[clamp(2rem,4vw,3.2rem)] leading-[1.05] tracking-tight">{title}</h2>
        <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-ink/70">{body}</p>
        <div className="mt-8">{action}</div>
      </div>
      {steps && (
        <div className="self-center lg:col-span-5">
          <p className="hand text-xl text-clay-ink">how saving works</p>
          <ol className="mt-3">
            {SAVING_STEPS.map((step, i) => (
              <li key={step} className="flex gap-5 border-t border-border py-4 last:pb-0">
                <span className="font-display text-2xl italic leading-none text-clay">{i + 1}</span>
                <p className="text-[15px] leading-relaxed text-ink/75">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function ArchiveSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading your archive">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[2px] bg-raised shadow-card">
          <div className="skeleton aspect-[4/5]" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-24 skeleton rounded-none" />
            <div className="h-6 w-4/5 skeleton rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}
