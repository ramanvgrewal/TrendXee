import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source = (await readFile(new URL('../src/lib/search.ts', import.meta.url), 'utf8')).replace(/^import .*@\/lib\/api.*$/m,
  'const apiUrl = p => "https://api.test" + p; class CatalogRequestError extends Error { constructor(status) { super(); this.status = status; } }');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { normalizeSearchQuery, isSearchable, brandSearchQuery, brandPreviewQuery, leadingRetailerGroup, SearchWarmingUp, searchNotes } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

const answer = body => async () => ({ ok: true, json: async () => ({ ready: true, totalPieces: 4, totalBrands: 1, offset: 0,
  brands: [{ brand: 'Offduty', count: 4, pieces: [{ title: 'Hoodie', imageUrl: 'https://i', shopUrl: 'https://s/products/a' }] }], ...body }) });
const firstPage = query => brandSearchQuery(query, 'ALL').queryFn({ pageParam: 0, signal: new AbortController().signal });
const page = notes => ({ totalPieces: 4, relaxed: false, corrections: [], fallbacks: [], missing: [], notCarried: null, ...notes });

test('queries are trimmed, bounded and survive numeric URL parsing', () => {
  assert.equal(normalizeSearchQuery('  baggy   jeans '), 'baggy jeans');
  assert.equal(normalizeSearchQuery(710), '710');
  assert.equal(normalizeSearchQuery({}), '');
  assert.equal(normalizeSearchQuery('a'.repeat(200)).length, 80);
  assert.equal(isSearchable('a'), false);
  assert.equal(brandSearchQuery('a', 'ALL').enabled, false);
  assert.equal(brandPreviewQuery('a', 'ALL').enabled, false);
});

test('the search link uses the matching retailer tab and ignores old subcategory fields', () => {
  const hoodie = { subcategory: 'Hoodies & Sweatshirts' };
  assert.equal(leadingRetailerGroup([hoodie]), undefined);
  assert.equal(leadingRetailerGroup([
    { ...hoodie, retailerGroup: 'Men Hoodies' },
    { ...hoodie, retailerGroup: 'MEN HOODIES' },
    { ...hoodie, retailerGroup: 'Women Hoodies' },
  ]), 'Men Hoodies');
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

test('how a search was read is parsed defensively', async t => {
  t.mock.method(globalThis, 'fetch', answer({
    corrections: [{ word: ' hoddie ', to: ['hoodie', 'hoodies', 'hoodie', 'hood', 'hooded'] }, { word: 'blak' }, { word: 'x', to: [7, ''] }, null, 'hoddie'],
    fallbacks: [{ word: 'superman', concept: 'superhero' }, { word: 'batman' }, { concept: 'superhero' }, 3],
    missing: ['batman', ' batman ', '', 42, 'x'.repeat(200), 'say “hi”'],
    notCarried: { brand: 'The Souled Store', similar: 'graphic tshirt' },
  }));
  const result = await firstPage('hoddie superman');
  assert.deepEqual(result.corrections, [{ word: 'hoddie', to: ['hoodie', 'hoodies', 'hood'] }]);
  assert.deepEqual(result.fallbacks, [{ word: 'superman', concept: 'superhero' }]);
  assert.deepEqual(result.missing, ['batman', 'x'.repeat(60), 'say hi']);
  assert.deepEqual(result.notCarried, { brand: 'The Souled Store', similar: 'graphic tshirt' });

  t.mock.method(globalThis, 'fetch', answer({ corrections: 'hoodie', fallbacks: {}, missing: null, notCarried: { brand: 'The Souled Store' } }));
  const malformed = await firstPage('souled store');
  assert.deepEqual([malformed.corrections, malformed.fallbacks, malformed.missing, malformed.notCarried], [[], [], [], null]);
});

test('an older API answer, without these fields, still works and says only what it knows', async t => {
  t.mock.method(globalThis, 'fetch', answer({}));
  const plain = await firstPage('hoodie');
  assert.deepEqual([plain.corrections, plain.fallbacks, plain.missing, plain.notCarried], [[], [], [], null]);
  assert.deepEqual(searchNotes(plain, 'hoodie'), []);
  t.mock.method(globalThis, 'fetch', answer({ relaxed: true }));
  const relaxed = await firstPage('black waffle hoodie');
  assert.deepEqual(searchNotes(relaxed, 'black waffle hoodie'),
    ['No piece has every word of “black waffle hoodie”, so these are the closest: each matches all but one word.']);
});

test('search notes use the agreed copy, one line each, in order', () => {
  assert.deepEqual(searchNotes(undefined, 'hoodie'), []);
  assert.deepEqual(searchNotes(page({}), 'hoodie'), []);
  assert.deepEqual(searchNotes(page({ notCarried: { brand: 'The Souled Store', similar: 'graphic tshirt' } }), 'souled store'),
    ['The Souled Store isn’t on TrendXee yet. Here are labels with similar pieces.']);
  assert.deepEqual(searchNotes(page({ fallbacks: [{ word: 'superman', concept: 'superhero' }] }), 'superman'),
    ['No “superman” pieces on TrendXee yet. Showing other superhero pieces.']);
  assert.deepEqual(searchNotes(page({ corrections: [{ word: 'hoddie', to: ['hoodie', 'hoodies'] }] }), 'hoddie'),
    ['Showing results for “hoodie”. (You searched “hoddie”.)']);
  assert.deepEqual(searchNotes(page({ relaxed: true, missing: ['batman'] }), 'batman hoodie'),
    ['Nothing on TrendXee matches “batman” yet, so these match the rest of your search.'],
    'the specific line replaces the generic relaxed one');

  assert.deepEqual(searchNotes(page({
    relaxed: true,
    missing: ['batman', 'joker'],
    corrections: [{ word: 'hoddie', to: ['hoodie'] }],
    fallbacks: [{ word: 'superman', concept: 'superhero' }, { word: 'spiderman', concept: 'superhero' }],
    notCarried: { brand: 'The Souled Store', similar: 'graphic tshirt' },
  }), 'souled store superman spiderman batman joker hoddie'), [
    'The Souled Store isn’t on TrendXee yet. Here are labels with similar pieces.',
    'No “superman” or “spiderman” pieces on TrendXee yet. Showing other superhero pieces.',
    'Showing results for “hoodie”. (You searched “hoddie”.)',
    'Nothing on TrendXee matches “batman” or “joker” yet, so these match the rest of your search.',
  ]);
});

test('with nothing to show, notes never promise results', () => {
  const none = notes => page({ totalPieces: 0, ...notes });
  assert.deepEqual(searchNotes(none({ notCarried: { brand: 'The Souled Store', similar: 'graphic tshirt' }, fallbacks: [{ word: 'superman', concept: 'superhero' }] }), 'souled store superman'),
    ['The Souled Store isn’t on TrendXee yet.', 'No “superman” pieces on TrendXee yet.']);
  assert.deepEqual(searchNotes(none({ corrections: [{ word: 'hoddie', to: ['hoodie'] }] }), 'hoddie'), []);
  assert.deepEqual(searchNotes(none({ missing: ['batman'] }), 'batman'), [], 'a one-word miss is already the heading');
  assert.deepEqual(searchNotes(none({ missing: ['batman', 'joker'] }), 'batman joker oversized hoodie'), ['Nothing on TrendXee matches “batman” or “joker” yet.']);
  assert.deepEqual(searchNotes(none({ relaxed: true }), 'black hoodie'), []);
});
