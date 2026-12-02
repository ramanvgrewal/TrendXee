/** Pages that differ per visitor. Sign-in lives on auth.trendxee.com, so every other page renders the same for everyone. */
const PERSONAL_PAGES = /^\/(archive|auth)(\/|$)/;

/** A minute fresh on Vercel's CDN, then that copy is served while a new one renders, for up to ten minutes. */
export const EDGE_CACHE = "max-age=60, stale-while-revalidate=600";

/**
 * A rendered page goes out through Vercel's CDN, which keeps it, so a visitor almost never waits for the
 * server and the API. Only complete pages (200, HTML) that are the same for everyone; a new deployment
 * starts with an empty cache, so a cached page never points at an old build.
 */
export function withEdgeCache(request: Request, response: Response): Response {
  if (request.method !== "GET" || response.status !== 200) return response;
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;
  if (PERSONAL_PAGES.test(new URL(request.url).pathname)) return response;
  if (response.headers.has("vercel-cdn-cache-control") || /no-store|private/.test(response.headers.get("cache-control") ?? "")) return response;
  const headers = new Headers(response.headers);
  headers.set("Vercel-CDN-Cache-Control", EDGE_CACHE);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
