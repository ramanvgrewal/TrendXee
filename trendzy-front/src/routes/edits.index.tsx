import { createFileRoute, Link } from "@tanstack/react-router";
import { EditCard } from "@/components/edits/EditCard";
import { liveEdits } from "@/lib/edits";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/edits/")({
  head: () => pageSeo({
    title: "Edits: shop the looks from our reels | TrendXee",
    description: "Shoppable edits from TrendXee's Instagram reels: the Indian labels and pieces in each reel, with live prices and links to each label's own store.",
    path: "/edits",
  }),
  component: EditsPage,
});

function EditsPage() {
  const edits = liveEdits();
  return (
    <div className="min-h-[70vh] bg-[var(--night)] text-[var(--night-ink)]">
      <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-14 sm:px-8 lg:pt-20">
        <p className="mb-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">As seen on Instagram</p>
        <h1 className="max-w-5xl font-display text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[0.95] tracking-[-0.04em]">
          Edits<span className="text-[var(--signal)]">.</span>
        </h1>
        <p className="mt-6 max-w-[40rem] text-[18px] leading-relaxed text-[var(--night-muted)]">
          The pieces from our reels, in one place. Prices and stock come live from each label's own store, and every link goes straight there.
        </p>
        <p className="mt-3 max-w-[40rem] text-[14px] text-[var(--night-faint)]">
          Paid edits are always marked Sponsored or Paid partnership. They never change hype scores or rankings.
        </p>
        {edits.length ? (
          <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {edits.map((edit) => <EditCard key={edit.slug} edit={edit} />)}
          </ul>
        ) : (
          <p className="mt-14 text-[16px] text-[var(--night-muted)]">New edits are on their way. <Link to="/" className="underline underline-offset-4">Back to the board</Link>.</p>
        )}
      </div>
    </div>
  );
}
