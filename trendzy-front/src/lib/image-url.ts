// Only public image CDNs are accepted by our thumbnail endpoint.
export const IMAGE_HOSTS = new Set(["cdn.shopify.com", "static.wixstatic.com", "images.unsplash.com", "images.pexels.com", "assets.myntassets.com"]);
export const IMAGE_WIDTHS = [160, 320, 640, 960, 1440, 1920] as const;

/**
 * Shopify's CDN resizes on its own (`&width=`), so rows of small thumbnails can skip our
 * image service, which only works on a few images at a time. Null for any other host.
 */
export function cdnSizedSource(source: string | null | undefined, width: number) {
  if (!source) return null;
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hostname !== "cdn.shopify.com") return null;
    if (/\.svg$/i.test(url.pathname)) return null;
    url.searchParams.set("width", String(IMAGE_WIDTHS.find(value => value >= width) ?? 1920));
    return url.href;
  } catch { return null; }
}

export function thumbnailSource(source: string | null | undefined, width = 960) {
  if (!source) return "";
  // A static build has no image service: the photo comes straight from its own store.
  if (import.meta.env?.VITE_STATIC_SITE) return source;
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || url.username || url.password || url.port || !IMAGE_HOSTS.has(url.hostname)) return source;
    if (/\.svg(?:$|\?)/i.test(url.pathname)) return source;
    const size = IMAGE_WIDTHS.find(value => value >= width) ?? 1920;
    return `/image?${new URLSearchParams({ src: source, w: String(size) })}`;
  } catch { return source; }
}
