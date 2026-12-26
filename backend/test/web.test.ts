import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import express from "express";
import { app } from "../src/app.js";
import { sajikanWeb } from "../src/web.js";

const TERBUKA = ["agent-manifest.json", "floodmark.network.json", "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json"];
const AGENT = ["site.js", "site-actions.js", "agent/data.js", "bridge/action-bridge.html", "bridge/agent-manifest.json", "runtime/index.js", "runtime/sandbox-worker.js"];
const folder = mkdtempSync(join(tmpdir(), "floodmark-"));
for (const nama of [...TERBUKA, ...AGENT, "index.html", "sw.js", ".rahasia", ".well-known/lain.json"]) {
  mkdirSync(dirname(join(folder, nama)), { recursive: true });
  writeFileSync(join(folder, nama), nama.endsWith(".json") ? "{}" : "isi");
}
const web = express().use(sajikanWeb(folder)).listen(0), api = app.listen(0);
await Promise.all([once(web, "listening"), once(api, "listening")]);
after(() => { web.close(); api.close(); rmSync(folder, { recursive: true }); });
const minta = (server: typeof web, jalur: string) => fetch(`http://localhost:${(server.address() as AddressInfo).port}/${jalur}`, { headers: { Origin: "https://web-lain.example" } });

test("enam file penemuan agent, termasuk .well-known, bisa dibaca web lain", async () => {
  for (const nama of TERBUKA) {
    const r = await minta(web, nama);
    assert.equal(r.status, 200, nama);
    assert.equal(r.headers.get("access-control-allow-origin"), "*", nama);
    assert.match(r.headers.get("content-type") ?? "", /^application\/json/, nama);
  }
});
test("file lain dan /api tidak terbuka untuk web lain", async () => {
  for (const nama of [...AGENT, "", "sw.js", ".well-known/lain.json"]) {
    const r = await minta(web, nama);
    assert.equal(r.status, 200, nama);
    assert.equal(r.headers.get("access-control-allow-origin"), null, nama);
  }
  for (const jalur of ["api/evakuasi", "api/lokasi?q=waru", "api/kejadian", "api/kejadian/35.15.06.2010", "api/tidak-ada"]) assert.equal((await minta(api, jalur)).headers.get("access-control-allow-origin"), null, jalur);
  assert.equal((await minta(web, ".rahasia")).status, 404);
});
test("file agent selalu ditanyakan ulang, dan bridge boleh dibuka lewat iframe", async () => {
  for (const nama of [...TERBUKA, ...AGENT]) assert.equal((await minta(web, nama)).headers.get("cache-control"), "no-cache", nama);
  const { headers } = await minta(web, "bridge/action-bridge.html");
  assert.equal(headers.get("x-frame-options"), null);
  assert.equal(headers.get("content-security-policy"), null);
});
test("sandbox-worker.js memakai Content-Security-Policy yang mengunci jaringan", async () => {
  assert.equal((await minta(web, "runtime/sandbox-worker.js")).headers.get("content-security-policy"), "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'");
});
