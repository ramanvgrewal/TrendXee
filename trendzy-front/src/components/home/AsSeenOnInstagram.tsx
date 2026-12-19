import { Link } from "@tanstack/react-router";
import { EditCard } from "@/components/edits/EditCard";
import { liveEdits } from "@/lib/edits";

/** A quiet strip to the latest edits from the reels: where "link in bio" visitors find the pieces they just saw. */
export function AsSeenOnInstagram() {
  const edits = liveEdits().slice(0, 3);
  if (!edits.length) return null;
  return (
    <section aria-labelledby="asoi-heading" className="bg-[var(--night)] px-5 py-[clamp(2.5rem,5vw,4rem)] text-[var(--night-ink)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">As seen on Instagram</p>
            <h2 id="asoi-heading" className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.8rem)] font-bold leading-tight">Shop the reels</h2>
          </div>
          <Link to="/edits" className="text-[15px] font-semibold text-[var(--night-muted)] underline-offset-4 hover:text-[var(--signal)] hover:underline">
            All edits →
          </Link>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {edits.map((edit) => <EditCard key={edit.slug} edit={edit} compact />)}
        </ul>
      </div>
    </section>
  );
}
