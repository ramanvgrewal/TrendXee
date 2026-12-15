import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

// Set by scripts/build-static.mjs: every page is rendered once at build time, for a host that only serves files.
const staticPages: string[] | undefined = process.env.STATIC_PAGES ? JSON.parse(process.env.STATIC_PAGES) : undefined;

export default defineConfig({
  envDir: "..",
  server: {
    port: 3000,
    strictPort: false,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      srcDirectory: "src",
      ...(staticPages && {
        // The shell loads any page that was not rendered at build time (a label added since, for example).
        spa: { enabled: true, maskPath: "/about?shell", prerender: { outputPath: "/404", crawlLinks: false } },
        prerender: { enabled: true, crawlLinks: false, autoStaticPathsDiscovery: false, autoSubfolderIndex: false, concurrency: 2, retryCount: 2, retryDelay: 2000, failOnError: false },
        pages: staticPages.map((path) => ({ path })),
      }),
    }),
    viteReact(),
    // The server build; a static build has no server.
    ...(staticPages ? [] : [nitro()]),
  ],
});
