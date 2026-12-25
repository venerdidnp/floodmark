import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { muatEnv } from "../src/env.js";

const folder = mkdtempSync(join(tmpdir(), "floodmark-env-"));
after(() => { rmSync(folder, { recursive: true }); delete process.env.UJI_BARU; delete process.env.UJI_HOSTING; });

test(".env diisi ke process.env tanpa menimpa variabel dari server hosting", () => {
  const berkas = join(folder, ".env");
  writeFileSync(berkas, "UJI_BARU=dari-file\r\nUJI_HOSTING=dari-file\r\n");
  process.env.UJI_HOSTING = "dari-hosting";
  muatEnv(berkas);
  assert.deepEqual([process.env.UJI_BARU, process.env.UJI_HOSTING], ["dari-file", "dari-hosting"]);
});
test(".env boleh tidak ada", () => { muatEnv(join(folder, "tidak-ada")); });
test(".env.example tidak berisi kunci", () => {
  assert.match(readFileSync(new URL("../.env.example", import.meta.url), "utf8"), /^AI_KEY=\r?$/m);
});
