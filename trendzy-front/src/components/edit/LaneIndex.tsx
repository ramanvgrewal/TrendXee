import { Link } from "@tanstack/react-router";
import { SectionTitle } from "@/components/edit/SectionTitle";
import { useFollowPreview } from "@/components/edit/FollowPreview";

export type LaneEntry = { id: string; name: string; count: number; brands?: number; cover?: string };

/** Every lane as one big line of type; hovering shows a piece from that lane. */
export function LaneIndex({ lanes }: { lanes: LaneEntry[] }) {
  const { bind, layer } = useFollowPreview();
  if (!lanes.length) return null;
  return (
    <section id="lanes" aria-labelledby="lanes-heading" className="scroll-mt-20 px-5 py-[clamp(4.5rem,9vw,7.5rem)] sm:px-8">
      <div className="mx-auto max-w-[1360px]">
        <SectionTitle id="lanes-heading" title="What are you looking for?" hindi="क्या ढूंढ रहे हो?" />
        <ul className="mt-10 border-t border-ink">
          {lanes.map((lane) => (
            <li key={lane.id}>
              <Link
                to="/aesthetic/$id"
                params={{ id: lane.id }}
                {...bind(lane.cover, lane.name)}
                className="group/lane flex items-baseline justify-between gap-6 border-b border-ink/15 py-3 sm:py-4"
              >
                <span className="font-display text-[clamp(2.3rem,6.4vw,5.6rem)] font-bold leading-[1] tracking-[-0.04em] transition-[color,transform] duration-300 group-hover/lane:translate-x-3 group-hover/lane:text-[var(--signal)]">
                  {lane.name}
                </span>
                <span className="flex shrink-0 flex-col items-end text-[15px] tabular-nums text-ink/70">
                  {lane.brands != null && <span className="font-semibold text-ink">{lane.brands} {lane.brands === 1 ? "brand" : "brands"}</span>}
                  {lane.count > 0 && <span>{lane.count.toLocaleString("en-IN")} pieces</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {layer}
    </section>
  );
}
