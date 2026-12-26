import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { app } from "../src/app.js";
import { berkasData } from "../src/berkas.js";

const server = app.listen(0);
await once(server, "listening");
after(() => { server.close(); delete process.env.DATA_CONTOH; });
const minta = (jalur: string) => fetch(`http://localhost:${(server.address() as AddressInfo).port}${jalur}`);
const LAMONGAN = "/api/riwayat?lat=-7.0697&lon=112.351", lewati = existsSync(berkasData("riwayat.tif")) && "data satelit asli sudah ada";

// Urutannya penting: data contoh tetap dipakai sampai prosesnya selesai.
test("tanpa data asli, satelit dijawab belum tersedia, bukan tidak pernah tergenang", { skip: lewati }, async () => {
  for (const isi of [undefined, "", "0", "true"]) {
    if (isi === undefined) delete process.env.DATA_CONTOH; else process.env.DATA_CONTOH = isi;
    for (const jalur of [LAMONGAN, "/api/riwayat?lat=-7.38&lon=112.65", "/api/genangan"]) assert.deepEqual(await (await minta(jalur)).json(), { tersedia: false, alasan: "belum-tersedia" }, `${jalur} DATA_CONTOH=${isi}`);
    assert.equal((await minta("/api/genangan.png")).status, 404);
  }
});
test("DATA_CONTOH=1 memakai data contoh, dan selalu ditandai contoh", { skip: lewati }, async () => {
  process.env.DATA_CONTOH = "1";
  const [riwayat, peta] = await Promise.all([LAMONGAN, "/api/genangan"].map(async (j) => (await minta(j)).json()));
  assert.deepEqual([riwayat.tersedia, riwayat.contoh, peta.tersedia, peta.contoh], [true, true, true, true]);
  assert.ok(riwayat.total > 0 && riwayat.tahun.length === 13);
  assert.equal((await minta(peta.gambar)).headers.get("content-type"), "image/png");
  for (const luar of ["lat=-7.38&lon=112.65", "lat=-7.26&lon=112.75"]) assert.deepEqual(await (await minta(`/api/riwayat?${luar}`)).json(), { tersedia: false, alasan: "di-luar-area" });
});
