import * as Dialog from "@radix-ui/react-dialog";
import { Eye, X } from "lucide-react";

/** What each part of a creator-buzz hype score can add. */
const PARTS = [
  ["Every label we track starts at", "60"],
  ["Creators posting about it this week", "up to 14"],
  ["Likes and comments on those posts", "up to 20"],
  ["Likes and comments on the label's own posts", "up to 4"],
  ["Growth on the weeks before", "up to 2"],
];

/**
 * The hype score and how it is worked out. Tap, click and keyboard all open the same explanation.
 * `buzz` is true when the score comes from creator buzz (scoreVersion 2), which has the breakdown.
 */
export function ScoreDetails({ score, buzz }: { score: number; buzz: boolean }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" aria-label={`Hype score ${score}. How it is worked out`}
          className="inline-flex min-h-11 items-center gap-2 rounded-none border border-border bg-cream/70 px-3 text-ink/80 transition-colors hover:bg-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay">
          <span>Hype score {score}</span><Eye className="size-4" aria-hidden />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[110] bg-scrim/55 backdrop-blur-[3px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[111] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink bg-paper p-6 text-ink shadow-lift max-h-[calc(100dvh-2rem)]">
          <Dialog.Title className="pr-8 font-display text-2xl font-normal leading-tight">Hype score</Dialog.Title>
          <Dialog.Description className="mt-3 text-sm leading-relaxed text-ink/70">
            {buzz
              ? "How much Instagram creators posted about this label this week, compared with the other labels on TrendXee."
              : "A score out of 100 from the label's activity on Instagram, compared with the other labels on TrendXee."}
          </Dialog.Description>
          {buzz && (
            <dl className="mt-5 space-y-3 text-sm">
              {PARTS.map(([name, points]) => (
                <div key={name} className="flex justify-between gap-4"><dt className="text-ink/70">{name}</dt><dd className="shrink-0 font-semibold">{points}</dd></div>
              ))}
            </dl>
          )}
          <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-ink/60">
            {buzz ? "Creators and likes count against the label with the most buzz this week, so far more reach means a clearly higher score. " : ""}We update it every week. It is a discovery cue, not a verdict on quality or fit.
          </p>
          <Dialog.Close aria-label="Close" className="absolute right-2 top-2 grid size-11 place-items-center rounded-none text-ink/60 transition-colors hover:bg-cream hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay"><X className="size-4" aria-hidden /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
