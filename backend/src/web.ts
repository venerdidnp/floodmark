import { join, relative, sep } from "node:path";
import express from "express";

// Dibaca web lain untuk menghubungi agent floodmark, jadi boleh lintas asal. /api tidak.
const TERBUKA = new Set(["agent-manifest.json", "floodmark.network.json", "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json"]);
// Nama file agent tidak berubah saat isinya berubah, jadi browser harus selalu bertanya ulang.
const AGENT = /^((runtime|bridge|agent|\.well-known)\/|(site|site-actions)\.js$|floodmark\.hocon$)/;
const CSP_SANDBOX = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";

/** Menyajikan hasil build frontend. bridge/ sengaja tanpa X-Frame-Options karena dibuka web lain lewat iframe. */
export function sajikanWeb(folder: string) {
  const web = express.Router();
  const setHeaders = (res: express.Response, berkas: string) => {
    const nama = relative(folder, berkas).split(sep).join("/");
    if (TERBUKA.has(nama)) res.set("Access-Control-Allow-Origin", "*");
    if (TERBUKA.has(nama) || AGENT.test(nama)) res.set("Cache-Control", "no-cache");
    if (nama === "runtime/sandbox-worker.js") res.set("Content-Security-Policy", CSP_SANDBOX);
  };
  web.use("/.well-known", express.static(join(folder, ".well-known"), { setHeaders })); // folder bertitik diabaikan express.static di bawah
  web.use(express.static(folder, { setHeaders }));
  return web;
}
