import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/edge-cache.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { withEdgeCache, EDGE_CACHE } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const html = (status = 200, headers = {}) => new Response('<!doctype html>', { status, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });
const get = (path, method = 'GET') => new Request(`https://www.trendxee.com${path}`, { method });

test('pages that are the same for everyone are kept on the CDN', async () => {
  for (const path of ['/', '/brand/SNITCH?audience=MEN', '/aesthetic/tees', '/journal/why-we-built-trendxee']) {
    const response = withEdgeCache(get(path), html());
    assert.equal(response.headers.get('vercel-cdn-cache-control'), EDGE_CACHE);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '<!doctype html>');
  }
});

test('personal pages, errors, non-HTML and explicit no-store are left alone', () => {
  for (const [request, response] of [
    [get('/archive'), html()],
    [get('/auth/callback'), html()],
    [get('/'), html(404)],
    [get('/'), html(500)],
    [get('/', 'POST'), html()],
    [get('/sitemap.xml'), new Response('<xml/>', { headers: { 'content-type': 'application/xml' } })],
    [get('/'), html(200, { 'cache-control': 'private, no-store' })],
  ]) {
    assert.equal(withEdgeCache(request, response).headers.get('vercel-cdn-cache-control'), null);
  }
});
