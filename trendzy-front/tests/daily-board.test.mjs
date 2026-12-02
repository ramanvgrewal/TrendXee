import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
const source = await readFile(new URL('../src/lib/daily-board.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { dailyOrder, indiaDateKey, untilNextIndiaDay } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const season = () => Array.from({ length: 18 }, (_, n) => ({ id: `card-${String(n).padStart(2, '0')}` }));

test('India midnight determines both the day and next refresh time independently of host timezone', () => {
  assert.equal(indiaDateKey(new Date('2026-10-26T18:29:59.000Z')), '2026-10-26');
  assert.equal(untilNextIndiaDay(new Date('2026-10-26T18:29:59.000Z')), 1000);
  assert.equal(indiaDateKey(new Date('2026-10-26T18:30:00.000Z')), '2026-10-27');
  assert.equal(untilNextIndiaDay(new Date('2026-10-26T18:30:00.000Z')), 86400000);
});

test("the day's order is stable within a day, whatever order the items arrive in", () => {
  const items = season();
  const before = JSON.stringify(items);
  const today = dailyOrder(items, '2026-12-02');
  assert.deepEqual(today, dailyOrder(items, '2026-12-02'));
  assert.deepEqual(today, dailyOrder([...items].reverse(), '2026-12-02'));
  assert.equal(JSON.stringify(items), before, 'the input is not reordered');
  assert.deepEqual(today.map((item) => item.id).sort(), items.map((item) => item.id));
});

test('the first pick changes from day to day and reaches beyond the first few items', () => {
  const firsts = Array.from({ length: 30 }, (_, n) => dailyOrder(season(), `2026-11-${String(n + 1).padStart(2, '0')}`)[0].id);
  assert.ok(new Set(firsts).size > 10);
  assert.ok(firsts.some((id) => Number(id.slice(-2)) >= 5));
  assert.deepEqual(dailyOrder([], '2026-12-02'), []);
});
