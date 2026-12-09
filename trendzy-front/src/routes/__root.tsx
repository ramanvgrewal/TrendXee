import { useTabTitle } from "@/lib/useTabTitle";
import { WeeklyPickProvider } from "@/components/WeeklyBrandPick";
import { indiaDateKey } from "@/lib/daily-board";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  retainSearchParams,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { MotionProvider } from "@/motion/MotionProvider";
import { SmoothScroll } from "@/motion/SmoothScroll";
import { ctaClass } from "@/components/Cta";
import { normalizeAudienceFilter, type AudienceFilter } from "@/lib/audience";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { pageSeo, notFoundSeo, siteSchema, jsonLd } from "@/lib/seo";
import { GOOGLE_ANALYTICS_ID, googleAnalyticsBootstrap } from "@/lib/google-analytics";
import { validateProductSearch, type ProductSearch } from "@/lib/product-view";

// The product view (gallery, outfits, ratings) is its own download, fetched as the page starts, so the
// first screen of every page doesn't wait for it. Every product on the site opens in it.
const ProductViewHost = lazy(() => import("@/components/product/ProductView").then((m) => ({ default: m.ProductViewHost })));

function NotFoundComponent() {
  return (
    <div className="mx-auto flex min-h-[70svh] w-full max-w-[1440px] flex-col justify-center px-5 py-24 sm:px-8">
      <p className="hand text-xl text-clay-ink">this page slipped off the board</p>
      <h1 className="mt-3 font-display text-[clamp(5rem,16vw,13rem)] leading-[0.85] tracking-[-0.05em]">
        4<em className="italic text-clay">0</em>4
      </h1>
      <p className="mt-6 max-w-md text-[17px] leading-relaxed text-ink/70">
        The page you're looking for doesn't exist or has moved. The lanes are still here, though.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Link to="/" className={ctaClass("primary", "lg")}>
          Back to the board
        </Link>
        <Link to="/lanes" className={ctaClass("outline", "lg")}>
          Browse lanes
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-[70svh] w-full max-w-[1440px] flex-col justify-center px-5 py-24 sm:px-8">
      <h1 className="max-w-2xl font-display text-[clamp(2.6rem,6vw,5rem)] leading-[1] tracking-[-0.03em]">
        This page didn't load.
      </h1>
      <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/70">
        It's on our side, not yours. Try again, or head back to the board.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className={ctaClass("primary", "lg")}
        >
          Try again
        </button>
        <a href="/" className={ctaClass("outline", "lg")}>
          Back to the board
        </a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: () => ({ indiaDay: indiaDateKey() }),
  // ?trend= and ?piece=&by= open the product view over any page (see ProductViewHost).
  validateSearch: (search: Record<string, unknown>): { audience?: AudienceFilter } & ProductSearch => {
    const audience = normalizeAudienceFilter(search.audience);
    return { ...(audience === "ALL" ? {} : { audience }), ...validateProductSearch(search) };
  },
  search: { middlewares: [retainSearchParams(["audience"])] },
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      // Always dark: the phone browser bar and form controls match the page.
      { name: "theme-color", content: "#0c0b0a" },
      { name: "color-scheme", content: "dark" },
      ...pageSeo({ title: "TrendXee â€” Indian indie fashion discovery", description: "Independent Indian fashion labels in one place: every piece from their own stores, ranked every week by how much creators post about them." }).meta,
      ...(matches.some(match => match.status === "notFound" || match._notFound) ? notFoundSeo().meta : []),
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Eczar:wght@400..800&family=Mukta:wght@300;400;500;600;700;800&display=swap",
      },
      { rel: "icon", type: "image/x-icon", sizes: "16x16 32x32 48x48", href: "/favicon.ico?v=3" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png?v=3" },
      { rel: "icon", type: "image/svg+xml", sizes: "any", href: "/favicon.svg?v=3" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=3" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* One Google tag for full page loads and enhanced SPA measurement. */}
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`} />
        <script dangerouslySetInnerHTML={{ __html: googleAnalyticsBootstrap }} />
        {/* The site is always dark (the server already sends class="dark"); this only sets the palette and drops the old saved theme. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.documentElement;d.classList.add('dark');d.setAttribute('data-palette','ink');try{localStorage.removeItem('trendxee-theme');}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(siteSchema)
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

import { Toaster } from "@/components/ui/sonner";

function RootComponent() {
  const { indiaDay } = Route.useLoaderData();
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useTabTitle();

  useEffect(() => {
    // Handle back/forward cache (bfcache) restoration
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        router.invalidate();
      }
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [router]);

  return (
    <WeeklyPickProvider initialDay={indiaDay}>
      <QueryClientProvider client={queryClient}>
        {/* Mounted once at the root so the cursor and pointer state persist across routes. */}
        <MotionProvider>
          <SmoothScroll />
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <main id="main-content" className="flex-1">
              <Breadcrumbs />
              <Outlet />
            </main>
            <SiteFooter />
          </div>
          <Toaster />
          {/* Every product on the site opens here, over the page it was found on. */}
          <Suspense fallback={null}>
            <ProductViewHost />
          </Suspense>
          {/* Soft edge light over the whole board (static, pointer-transparent). */}
          <div aria-hidden className="page-vignette" />
        </MotionProvider>
      </QueryClientProvider>
    </WeeklyPickProvider>
  );
}
