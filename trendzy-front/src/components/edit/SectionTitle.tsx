import type { ReactNode } from "react";

/**
 * Section heading in two voices: the English title, then its Hindi echo.
 * The Hindi line is a translation, not decoration, so it is read aloud too.
 */
export function SectionTitle({
  id,
  title,
  hindi,
  children,
  tone = "light",
  align = "left",
}: {
  id: string;
  title: string;
  hindi: string;
  children?: ReactNode;
  tone?: "light" | "dark";
  align?: "left" | "center";
}) {
  const muted = tone === "dark" ? "text-[var(--night-muted)]" : "text-ink/70";
  return (
    <div className={`flex flex-col gap-3 ${align === "center" ? "items-center text-center" : ""}`}>
      <h2 id={id} className="font-display text-[clamp(2.6rem,6vw,5.4rem)] font-bold leading-[0.95] tracking-[-0.035em]">
        {title}
      </h2>
      <p lang="hi" className="font-display text-[clamp(1.25rem,2.4vw,2rem)] font-medium leading-tight text-[var(--signal)]">
        {hindi}
      </p>
      {children && <div className={`mt-2 max-w-[38rem] text-[17px] leading-relaxed ${muted}`}>{children}</div>}
    </div>
  );
}
