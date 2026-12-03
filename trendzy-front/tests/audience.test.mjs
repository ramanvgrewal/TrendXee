import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/audience.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { labelFit, fitsAudience, statedAudience, audiencePossessive } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('only MEN, WOMEN and UNISEX are stated audiences', () => {
  assert.equal(statedAudience(' women '), 'WOMEN');
  assert.equal(statedAudience('Unisex'), 'UNISEX');
  for (const value of ['', 'kids', null, undefined, 3]) assert.equal(statedAudience(value), undefined);
});

test("a label's unstated pieces go with the audiences it names", () => {
  const mens = labelFit(['MEN', undefined, 'UNISEX', 'MEN']);
  assert.deepEqual(mens, { men: true, women: false });
  assert.equal(fitsAudience(undefined, 'MEN', mens), true);
  assert.equal(fitsAudience(undefined, 'WOMEN', mens), false);
  assert.equal(fitsAudience('UNISEX', 'WOMEN', mens), true, 'unisex pieces show for both');
  assert.equal(fitsAudience('MEN', 'WOMEN', mens), false);
  // Names both, or neither: an unstated piece could be either.
  assert.deepEqual(labelFit(['MEN', 'WOMEN', undefined]), { men: true, women: true });
  assert.deepEqual(labelFit([undefined, '']), { men: true, women: true });
  assert.equal(fitsAudience(undefined, 'WOMEN', labelFit([])), true);
  // Everything shows for All.
  assert.equal(fitsAudience('WOMEN', 'ALL', mens), true);
});

test('fits read naturally in a sentence', () => {
  assert.equal(audiencePossessive('MEN'), "men's");
  assert.equal(audiencePossessive('WOMEN'), "women's");
  assert.equal(audiencePossessive('ALL'), '');
});

test("a label's whole store says who its unmarked pieces are for", () => {
  // Littlebox: none of the listed pieces say, but its store marks 8 products for women and none for men.
  const littlebox = labelFit([undefined, undefined], { MEN: 0, WOMEN: 8, UNISEX: 0 });
  assert.deepEqual(littlebox, { men: false, women: true });
  assert.equal(fitsAudience(undefined, 'MEN', littlebox), false);
  assert.equal(fitsAudience(undefined, 'WOMEN', littlebox), true);
  // A store that marks both, or neither, keeps unmarked pieces under both.
  assert.deepEqual(labelFit([undefined], { MEN: 3, WOMEN: 5 }), { men: true, women: true });
  assert.deepEqual(labelFit([undefined], { MEN: 0, WOMEN: 0 }), { men: true, women: true });
  assert.deepEqual(labelFit([undefined], null), { men: true, women: true });
});
