import { Link } from "@tanstack/react-router";
import { Img } from "@/components/Img";
import { formatEditDate, sponsorLabel, type Edit } from "@/lib/edits";

/** One edit in a list: its cover, title, date and size; a paid edit shows its disclosure on the card. */
export function EditCard({ edit, compact = false }: { edit: Edit; compact?: boolean }) {
  const label = sponsorLabel(edit);
  return (
    <li className="group/edit relative border border-[var(--night-line)] transition-colors hover:border-[var(--signal)]">
      <div className={`relative ${compact ? "aspect-[16/10]" : "aspect-[4/5]"} overflow-hidden bg-white`}>
        {edit.coverImage && (
          <Img src={edit.coverImage} alt="" width={compact ? 520 : 640}
            className="h-full w-full object-cover transition-transform duration-500 group-hover/edit:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover/edit:scale-100" />
        )}
        {label && (
          <span className="absolute left-3 top-3 bg-[var(--night)]/85 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--night-ink)]">
            {label}
          </span>
        )}
      </div>
      <div className={compact ? "p-4" : "p-5 sm:p-6"}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--night-faint)]">
          {formatEditDate(edit.publishedAt)} · {edit.pieces.length} pieces
        </p>
        <h3 className={`mt-2 font-display font-bold leading-tight group-hover/edit:text-[var(--signal)] ${compact ? "text-[1.35rem]" : "text-[clamp(1.5rem,2.4vw,2rem)]"}`}>
          {edit.title}
        </h3>
        {!compact && <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-[var(--night-muted)]">{edit.description}</p>}
      </div>
      <Link to="/edits/$slug" params={{ slug: edit.slug }} aria-label={`${edit.title}${label ? `, ${label}` : ""}`} className="absolute inset-0" />
    </li>
  );
}
