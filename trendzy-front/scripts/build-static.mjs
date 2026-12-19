/**
 * Builds the site as plain files (dist/client) for Cloudflare Pages: every page is rendered once, here.
 * It reads the live API for the list of labels and for each page's data, and stops without output to
 * publish when the API is down, so a bad build never replaces a good site.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "dist/client");
const api = process.env.VITE_API_BASE_URL || "https://api.trendxee.com";
const ORIGIN = "https://www.trendxee.com";
const LANES = ["tees", "outerwear", "jeans", "bottoms", "sportswear", "caps", "shirts", "sneakers"];
// Before It Was Trending: the series page and one page per episode (src/lib/before-trending.ts).
const SERIES = ["/before-it-was-trending", "/before-it-was-trending/shah-rukh-khan"];
// Edits: the index and one page per edit, read from src/lib/edits.ts so a new edit is pre-rendered without a change here.
const EDIT_SLUGS = [...readFileSync(join(root, "src/lib/edits.ts"), "utf8").matchAll(/^\s{4}slug: "([a-z0-9-]+)",\r?$/gm)].map((m) => m[1]);
const EDITS = ["/edits", ...EDIT_SLUGS.map((slug) => `/edits/${slug}`)];
const STATIC = ["/", "/brands", "/trending-streetwear", ...SERIES, ...EDITS, "/partners", "/about", "/contact", "/privacy", "/terms", ...LANES.map((id) => `/aesthetic/${id}`)];
// Rendered, but not for search engines.
const PRIVATE = ["/archive", "/search", "/auth/callback"];

async function brandNames() {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${api}/api/v2/edit/brands`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const names = ((await response.json()).brands ?? []).map((b) => b?.brand).filter(Boolean);
      if (!names.length) throw new Error("no labels");
      return [...new Set(names)];
    } catch (error) {
      if (attempt === 4) throw new Error(`The API did not list the labels: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 10_000));
    }
  }
}

const fail = (message) => { rmSync(join(root, "dist"), { recursive: true, force: true }); console.error(message); process.exit(1); };

const brands = (await brandNames().catch((error) => fail(error.message)))
  // A slash cannot be part of a file name: the shell loads that label instead.
  .filter((name) => !/[/\\]/.test(name));
const brandPaths = brands.map((name) => `/brand/${encodeURIComponent(name)}`);

rmSync(join(root, "dist"), { recursive: true, force: true });
const build = spawnSync("npx", ["vite", "build"], {
  cwd: root, stdio: "inherit",
  env: { ...process.env, VITE_STATIC_SITE: "1", STATIC_PAGES: JSON.stringify([...STATIC, ...PRIVATE, ...brandPaths]) },
});
if (build.status !== 0) fail("The build failed.");

const fileOf = (path) => join(out, path === "/" ? "index.html" : `${decodeURIComponent(path)}.html`);
const missing = [...STATIC, ...PRIVATE].filter((path) => !existsSync(fileOf(path)));
if (missing.length || !existsSync(join(out, "404.html"))) fail(`Pages not rendered: ${missing.join(", ") || "404"}`);
// The home page renders without its feeds when the API is slow; never publish it empty.
if ((readFileSync(fileOf("/"), "utf8").match(/\/brand\//g) ?? []).length < 10) fail("The home page came out without its labels.");
const rendered = brandPaths.filter((path) => existsSync(fileOf(path)));
if (rendered.length < brandPaths.length * 0.9) fail(`Only ${rendered.length} of ${brandPaths.length} label pages were rendered.`);

const escapeXml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...STATIC, ...rendered].map((path) => `<url><loc>${escapeXml(ORIGIN + path)}</loc></url>`).join("")}</urlset>`);

// Same renamed lanes as src/lib/redirects.ts. Query strings are kept by the host.
const aliases = { shoes: "sneakers", footwear: "sneakers", accessories: "caps", "polos-and-regular": "tees", polos: "tees", upper: "tees" };
writeFileSync(join(out, "_redirects"), [...Object.entries(aliases).map(([from, to]) => `/aesthetic/${from} /aesthetic/${to} 301`), "/lanes /#lanes 301", ""].join("\n"));
writeFileSync(join(out, "_headers"), "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n");

console.log(`Static site ready: ${rendered.length} of ${brandPaths.length} label pages, ${readdirSync(out).length} entries in dist/client.`);
