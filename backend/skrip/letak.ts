// Mengisi data/letak.json untuk desa yang punya catatan banjir. Jalankan dengan: npm --prefix backend run letak
// Desa yang sudah punya letak dilewati. Untuk mengambil ulang semuanya, tambahkan: -- --semua
import { writeFileSync } from "node:fs";
import { setTimeout as jeda } from "node:timers/promises";
import { berkasData } from "../src/berkas.js";
import { bacaCatatan } from "../src/kejadian.js";
import { bacaLetak, masalahLetak, type Letak } from "../src/letak.js";
import { cariKode } from "../src/lokasi.js";

const JEDA = 3000; // 20 permintaan per menit. Batas BMKG 60.
const lama = (() => { try { return process.argv.includes("--semua") ? [] : bacaLetak(); } catch { return []; } })();
const perlu = [...new Set(bacaCatatan().map((c) => c.adm4))].sort(), hasil: Letak[] = lama.filter((l) => perlu.includes(l.adm4)), gagal: string[] = [];

for (const [i, adm4] of perlu.filter((k) => !hasil.some((l) => l.adm4 === k)).entries()) {
  if (i) await jeda(JEDA);
  const nama = cariKode(adm4)?.desa ?? adm4;
  try {
    const r = await fetch(`https://www.bmkg.go.id/publik/cuaca/${adm4}`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`BMKG menjawab ${r.status}`);
    const { lokasi: l } = await r.json() as { lokasi: Record<string, unknown> };
    if (l.adm4 !== adm4 || typeof l.lat !== "number" || typeof l.lon !== "number") throw new Error("jawaban BMKG tidak berisi letak desa ini");
    if (!/sidoarjo/i.test(String(l.kotkab))) throw new Error(`menurut BMKG desa ini di ${l.kotkab}`);
    hasil.push({ adm4, desa: String(l.desa), lat: l.lat, lon: l.lon });
    console.log(`${adm4} ${l.desa}, ${l.kecamatan}: ${l.lat}, ${l.lon}`);
  } catch (e) { gagal.push(`${adm4} ${nama}: ${(e as Error).message}`); }
}

// Yang janggal tidak disimpan, supaya tidak ada titik yang salah tempat di peta.
const bagus = hasil.filter((l) => { const m = masalahLetak(l, hasil); if (m) gagal.push(`${l.adm4} ${l.desa}: ${m}`); return !m; }).sort((a, b) => a.adm4.localeCompare(b.adm4));
writeFileSync(berkasData("letak.json"), `[\n${bagus.map((l) => `  ${JSON.stringify(l)}`).join(",\n")}\n]\n`);
console.log(`${bagus.length} dari ${perlu.length} desa punya letak.`);
if (gagal.length) { console.error(`Tidak disimpan:\n${gagal.join("\n")}`); process.exitCode = 1; }
