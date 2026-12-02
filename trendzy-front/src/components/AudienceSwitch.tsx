import { AUDIENCE_OPTIONS, type AudienceFilter } from "@/lib/audience";

/**
 * All / Men / Women. The choice lives in the URL (?audience=), which the site keeps from page to page,
 * so a shopper picks once. With counts, each option says what it leaves, and one that would leave
 * nothing is switched off.
 */
export function AudienceSwitch({
  value,
  onChange,
  counts,
  label = "Shop for",
  className = "",
}: {
  value: AudienceFilter;
  onChange: (next: AudienceFilter) => void;
  counts?: Partial<Record<AudienceFilter, number>>;
  label?: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-2 ${className}`}>
      {/* On phones the three choices need the whole row; the group still carries the label for screen readers. */}
      <span className="mr-1 text-[14px] text-ink/65 max-sm:sr-only">{label}</span>
      {AUDIENCE_OPTIONS.map((option) => {
        const n = counts?.[option.value];
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={!active && n === 0}
            onClick={() => { if (!active) onChange(option.value); }}
            className={`inline-flex min-h-11 items-center gap-1.5 border px-4 text-[14px] font-semibold transition-colors ${
              active ? "border-ink bg-ink text-paper" : "border-ink/25 hover:border-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-ink/25"
            }`}
          >
            {option.label}
            {n != null && <span className="font-normal tabular-nums opacity-65">{n.toLocaleString("en-IN")}</span>}
          </button>
        );
      })}
    </div>
  );
}
