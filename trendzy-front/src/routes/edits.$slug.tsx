import { createFileRoute, Link } from "@tanstack/react-router";
import { EditPieces } from "@/components/edits/EditPieces";
import { editBySlug, formatEditDate, isPaid, sponsorLabel } from "@/lib/edits";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/edits/$slug")({
  head: ({ params }) => {
    const edit = editBySlug(params.slug);
    return pageSeo(edit
      ? { title: `${edit.title} | TrendXee edits`, description: edit.description, path: `/edits/${edit.slug}` }
      : { title: "This edit has ended | TrendXee", description: "This TrendXee edit is no longer running.", path: `/edits/${params.slug}`, noindex: true });
  },
  component: EditPage,
});

function EditPage() {
  const { slug } = Route.useParams();
  const edit = editBySlug(slug);
  if (!edit) {
    return (
      <div className="min-h-[60vh] bg-[var(--night)] px-5 py-20 text-[var(--night-ink)] sm:px-8">
        <div className="mx-auto max-w-[960px]">
          <h1 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] font-bold leading-tight">This edit has ended.</h1>
          <p className="mt-4 text-[17px] text-[var(--night-muted)]">It may have been a time-limited edit, or the link is wrong.</p>
          <Link to="/edits" className="mt-8 inline-flex items-center gap-2 border border-[var(--signal)] px-6 py-3 text-[15px] font-semibold hover:bg-[var(--signal)] hover:text-[var(--on-signal)]">
            See all edits <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    );
  }
  const label = sponsorLabel(edit);
  return (
    <div className="min-h-[70vh] bg-[var(--night)] text-[var(--night-ink)]">
      <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-10 sm:px-8 lg:pt-16">
        <Link to="/edits" className="text-[14px] font-semibold text-[var(--night-muted)] underline-offset-4 hover:underline">← All edits</Link>
        {label && (
          <p className="mt-8 inline-block border border-[var(--signal)] px-3 py-1.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-[var(--signal)]">
            {label}
          </p>
        )}
        <p className="mt-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--night-faint)]">
          As seen on Instagram · {formatEditDate(edit.publishedAt)}
        </p>
        <h1 className="mt-3 max-w-5xl font-display text-[clamp(2.4rem,6vw,5rem)] font-bold leading-[0.95] tracking-[-0.035em]">
          {edit.title}<span className="text-[var(--signal)]">.</span>
        </h1>
        <p className="mt-5 max-w-[42rem] text-[18px] leading-relaxed text-[var(--night-muted)]">{edit.description}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px]">
          {edit.reelUrl && (
            <a href={edit.reelUrl} target="_blank" rel="noopener" className="font-semibold text-[var(--signal)] underline-offset-4 hover:underline">
              Watch the reel ↗
            </a>
          )}
          <span className="text-[var(--night-faint)]">Live prices from each label's store. Tap a piece for photos and the store link.</span>
        </div>
        {isPaid(edit) && (
          <p className="mt-4 max-w-[42rem] text-[13px] leading-relaxed text-[var(--night-faint)]">
            {edit.sponsorship.kind !== "organic" && edit.sponsorship.sponsor} paid for this edit. It does not change hype scores, rankings or search on TrendXee.
          </p>
        )}
        <div className="mt-12">
          <EditPieces edit={edit} />
        </div>
      </div>
    </div>
  );
}
