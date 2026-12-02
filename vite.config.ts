// The page. Development serves it on 127.0.0.1:5181; the build is a static site for GitHub Pages, served under
// /gw2-achievement-hunter/ on andrewbrooke.github.io. There is no server: the page calls the APIs itself.
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const BASE = "/gw2-achievement-hunter/";
const LOOPBACK = ["127.0.0.1", "localhost", "::1"];

/** Refuses `--host`, which would override the pinned host below and publish the dev server to the network. */
function loopbackOnly(): Plugin {
  return {
    name: "loopback-only",
    configResolved({ server, preview }) {
      for (const host of [server.host, preview.host]) {
        if (host === true || (typeof host === "string" && !LOOPBACK.includes(host))) {
          throw new Error(
            `Refusing to listen on ${host === true ? "every address" : host}: this only serves 127.0.0.1.`,
          );
        }
      }
    },
  };
}

/**
 * The built page's Content-Security-Policy, as a meta tag since Pages can't send headers. The page reads two APIs
 * and the game's icon server, nothing else. The API key sits in localStorage, so refusing injected scripts and
 * unknown hosts is what keeps it here. Build only: Vite's dev server injects inline scripts this would refuse.
 */
function csp(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' https://render.guildwars2.com",
    "connect-src https://api.guildwars2.com https://edge.gw2efficiency.com",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  return {
    name: "csp",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: policy }, injectTo: "head-prepend" },
    ],
  };
}

export default defineConfig(({ command }) => ({
  base: command === "build" ? BASE : "/",
  plugins: [react(), tailwindcss(), loopbackOnly(), csp()],
  server: { host: "127.0.0.1", port: 5181, strictPort: true },
  preview: { host: "127.0.0.1", port: 5182, strictPort: true },
}));
