import tailwind from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { VitePWA } from "vite-plugin-pwa";
export default {
  base: "./",
  plugins: [
    tailwind(),
    viteSingleFile(),
    VitePWA({
      injectRegister: false,
      registerType: "autoUpdate",
      workbox: {
        inlineWorkboxRuntime: true,
        dontCacheBustURLsMatching: /nevermatch$/,
        globPatterns: ["**/*.html"],
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        name: "Tavla Trainer",
        short_name: "Tavla",
        lang: "fr",
        start_url: "./",
        display: "standalone",
        theme_color: "#101315",
        background_color: "#101315",
        icons: [192, 512].map((n) => ({
          src: "icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
};
