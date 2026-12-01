import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source = (await readFile(new URL('../src/lib/search.ts', import.meta.url), 'utf8')).replace(/^import .*@\/lib\/api.*$/m,
  'const apiUrl = p => "https://api.test" + p; class CatalogRequestError extends Error { constructor(status) { super(); this.status = status; } }');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { normalizeSearchQuery, isSearchable, brandSearchQuery, brandPreviewQuery, SearchWarmingUp } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('queries are trimmed, bounded and survive numeric URL parsing', () => {
  assert.equal(normalizeSearchQuery('  baggy   jeans '), 'baggy jeans');
  assert.equal(normalizeSearchQuery(710), '710');
  assert.equal(normalizeSearchQuery({}), '');
  assert.equal(normalizeSearchQuery('a'.repeat(200)).length, 80);
  assert.equal(isSearchable('a'), false);
  assert.equal(brandSearchQuery('a', 'ALL').enabled, false);
  assert.equal(brandPreviewQuery('a', 'ALL').enabled, false);
});

test('brand search pages through labels with the fit, and stops at the last one', async t => {
  let url;
  t.mock.method(globalThis, 'fetch', async u => {
    url = new URL(u);
    return { ok: true, json: async () => ({ ready: true, totalPieces: 30, totalBrands: 13, offset: 12,
      brands: [{ brand: 'Offduty', score: 72, count: 3, pieces: [{ title: 'Baggy', imageUrl: 'https://i', shopUrl: 'https://s/products/a', subcategory: 'Baggy Jeans' }, { title: 'No image', shopUrl: 'https://s/products/b' }] }] }) };
  });
  const options = brandSearchQuery('baggy jeans', 'MEN');
  const page = await options.queryFn({ pageParam: 12, signal: new AbortController().signal });
  assert.equal(url.pathname, '/api/v2/search/brands');
  assert.equal(url.searchParams.get('audience'), 'MEN');
  assert.equal(url.searchParams.get('offset'), '12');
  assert.equal(page.brands[0].pieces.length, 1, 'pieces without an image are dropped');
  assert.equal(options.getNextPageParam(page), undefined);
  assert.equal(options.getNextPageParam({ ...page, offset: 0 }), 1);
});

test('a warming index is retried; client errors are not', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ ready: false, brands: [] }) }));
  const options = brandSearchQuery('hoodie', 'ALL');
  const warming = await options.queryFn({ pageParam: 0, signal: new AbortController().signal }).catch(e => e);
  assert.ok(warming instanceof SearchWarmingUp);
  assert.equal(options.retry(3, warming), true);
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 429 }));
  const error = await options.queryFn({ pageParam: 0, signal: new AbortController().signal }).catch(e => e);
  assert.equal(options.retry(0, error), false);
  assert.equal(options.retry(0, new Error('network')), true);
});
