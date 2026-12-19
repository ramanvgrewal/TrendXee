import { EPISODES } from "@/lib/before-trending";
import { liveEdits } from "@/lib/edits";
import { createFileRoute } from "@tanstack/react-router";
import { aesthetics } from "@/lib/mock-data";
import { getBrandDirectory } from "@/lib/edit";
import { absoluteUrl } from "@/lib/seo";

const escapeXml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const paths = ["/", "/brands", "/trending-streetwear", "/before-it-was-trending", ...EPISODES.map((ep) => `/before-it-was-trending/${ep.slug}`), "/edits", ...liveEdits().map((edit) => `/edits/${edit.slug}`), "/partners", "/about", "/contact", "/privacy", "/terms", ...aesthetics.map((lane) => `/aesthetic/${lane.id}`)];
        // Every label with a brand page: they are what people search for ("WTFlex jackets"). If the API is slow
        // the sitemap still answers, without them, rather than failing.
        const brands = await getBrandDirectory().then((d) => d.brands.map((b) => b.brand)).catch(() => [] as string[]);
        const brandUrls = brands.map((name) => `<url><loc>${escapeXml(absoluteUrl(`/brand/${encodeURIComponent(name)}`))}</loc></url>`).join("");
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<url><loc>${absoluteUrl(path)}</loc></url>`).join("")}${brandUrls}</urlset>`;
        return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
      },
    },
  },
});
