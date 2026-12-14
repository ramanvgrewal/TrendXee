import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/google-analytics.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { GOOGLE_ANALYTICS_ID, googleAnalyticsBootstrap, trackSearchResults, redactSearchTerm } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
function boot(hostname, preference) {
  const scope = { location: { hostname }, localStorage: { getItem: () => preference } };
  scope.window = scope;
  runInNewContext(googleAnalyticsBootstrap, scope);
  return scope;
}

test('the root tag configures the supplied GA4 property once', () => {
  const page = boot('www.trendxee.com', null);
  assert.equal(GOOGLE_ANALYTICS_ID, 'G-6RWGTJR8LM');
  assert.equal(page[`ga-disable-${GOOGLE_ANALYTICS_ID}`], false);
  const commands = page.dataLayer.map(args => Array.from(args));
  assert.equal(commands.length, 2);
  assert.equal(commands[0][0], 'js');
  assert.equal(commands[1][0], 'config');
  assert.equal(commands[1][1], GOOGLE_ANALYTICS_ID);
  assert.equal(commands[1][2].allow_google_signals, false);
  assert.equal(commands[1][2].allow_ad_personalization_signals, false);
});

test('development traffic and the existing analytics opt-out stay disabled', () => {
  for (const host of ['localhost', '127.0.0.1', 'preview.example.com']) {
    assert.equal(boot(host, null)[`ga-disable-${GOOGLE_ANALYTICS_ID}`], true);
  }
  assert.equal(boot('trendxee.com', 'off')[`ga-disable-${GOOGLE_ANALYTICS_ID}`], true);
  assert.equal(boot('trendxee.com', null)[`ga-disable-${GOOGLE_ANALYTICS_ID}`], false);
});

test('search results are reported once, as one event, only when gtag exists', () => {
  const search = { term: 'hoddie', totalPieces: 42, totalBrands: 7, relaxed: false, corrected: true, fallback: false, missing: false, notCarried: true };
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const before = globalThis.window;
  try {
    delete globalThis.window;
    assert.doesNotThrow(() => trackSearchResults(search), 'server rendering has no window');
    globalThis.window = {};
    assert.doesNotThrow(() => trackSearchResults(search), 'the tag may not have loaded');
    globalThis.window = { gtag: 'not a function' };
    assert.doesNotThrow(() => trackSearchResults(search));

    const calls = [];
    globalThis.window = { gtag: (...args) => calls.push(args) };
    trackSearchResults(search);
    assert.deepEqual(calls, [['event', 'search_results', {
      search_term: 'hoddie', total_pieces: 42, total_brands: 7,
      relaxed: false, corrected: true, fallback: false, missing: false, not_carried: true,
    }]]);
    assert.ok(!calls.some(([command, name]) => command === 'event' && name === 'page_view'), 'no second page_view');

    calls.length = 0;
    trackSearchResults({ ...search, term: 'call 98765 43210 or me@example.com' });
    assert.equal(calls[0][2].search_term, 'call [redacted] or [redacted]', 'contact details never reach GA');

    globalThis.window = { gtag: () => { throw new Error('blocked'); } };
    assert.doesNotThrow(() => trackSearchResults(search), 'a broken tag never breaks search');
  } finally {
    if (had) globalThis.window = before;
    else delete globalThis.window;
  }
});

test('search terms keep sizes and style numbers but not contact details', () => {
  assert.equal(redactSearchTerm('levis 511 slim 32'), 'levis 511 slim 32');
  assert.equal(redactSearchTerm('pack of 3 tees 2024'), 'pack of 3 tees 2024');
  assert.equal(redactSearchTerm('+91 98765-43210 hoodie'), '[redacted] hoodie');
  assert.equal(redactSearchTerm('4111 1111 1111 1111'), '[redacted]');
  assert.equal(redactSearchTerm('x'.repeat(150)).length, 100);
});
