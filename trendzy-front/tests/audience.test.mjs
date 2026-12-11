import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/audience.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { matchesAudience, statedAudience, audiencePossessive } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('only MEN, WOMEN and UNISEX are stated audiences', () => {
  assert.equal(statedAudience(' women '), 'WOMEN');
  assert.equal(statedAudience('Unisex'), 'UNISEX');
  for (const value of ['', 'kids', null, undefined, 3]) assert.equal(statedAudience(value), undefined);
});

test("store labels cannot fill missing product evidence", () => {
  for (const fit of ["MEN", "WOMEN"]) {
    assert.equal(matchesAudience(undefined, fit), false);
    assert.equal(matchesAudience("UNISEX", fit), true);
    assert.equal(matchesAudience(fit, fit), true);
  }
});

test('fits read naturally in a sentence', () => {
  assert.equal(audiencePossessive('MEN'), "men's");
  assert.equal(audiencePossessive('WOMEN'), "women's");
  assert.equal(audiencePossessive('ALL'), '');
});
