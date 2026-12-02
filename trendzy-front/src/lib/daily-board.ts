const DAY_MS = 86_400_000;
const INDIA_OFFSET_MS = 19_800_000;

/** One shared India date for the server-rendered board, its label and hydration. */
export function indiaDateKey(now = new Date()) {
  return new Date(now.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 10);
}

export function untilNextIndiaDay(now = new Date()) {
  return DAY_MS - ((now.getTime() + INDIA_OFFSET_MS) % DAY_MS);
}

/**
 * The items in today's order: the same all day (India date), a different one tomorrow, whatever order
 * they arrive in. Used to pick the day's hero piece from the season's edit.
 */
export function dailyOrder<T extends { id: string }>(items: T[], dateKey: string): T[] {
  let seed = 1;
  for (const char of dateKey) seed = (Math.imul(31, seed) + char.charCodeAt(0)) >>> 0;
  const output = [...items].sort((a, b) => a.id.localeCompare(b.id));
  for (let i = output.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 4294967296) * (i + 1));
    [output[i], output[j]] = [output[j], output[i]];
  }
  return output;
}
