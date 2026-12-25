import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { perantaraAi } from "./ai.js";
import { ambilCuaca, ambilPeringatan } from "./bmkg.js";
import { berkasData } from "./berkas.js";
import { kejadianDesa } from "./kejadian.js";
import { cariDesa, cariKode } from "./lokasi.js";
import { petaGenangan, riwayatDiTitik } from "./riwayat.js";
import { hitungStatus } from "./status.js";
import { sajikanWeb } from "./web.js";

export const app = express();
app.disable("x-powered-by");
// IP pengunjung diambil dari X-Forwarded-For hanya kalau yang tersambung itu proxy di jaringan yang sama, seperti di server hosting.
app.set("trust proxy", "loopback, linklocal, uniquelocal");

const coba = <T>(janji: Promise<T>) => janji.catch((e) => { console.error(String(e)); return null; });

app.get("/api/lokasi", (req, res) => { res.json(cariDesa(String(req.query.q ?? ""))); });

app.get("/api/status/:adm4", async (req, res) => {
  const desa = cariKode(req.params.adm4);
  if (!desa) { res.status(404).json({ pesan: "Desa tidak ditemukan." }); return; }
  const [cuaca, peringatan] = await Promise.all([coba(ambilCuaca(desa.adm4)), coba(ambilPeringatan("Jawa Timur"))]);
  res.set("Cache-Control", "no-store").json(hitungStatus(cuaca, peringatan, desa.kecamatan));
});

app.get("/api/kejadian/:adm4", (req, res) => {
  const desa = cariKode(req.params.adm4);
  if (!desa) { res.status(404).json({ pesan: "Desa tidak ditemukan." }); return; }
  res.json(kejadianDesa(desa));
});

app.get("/api/riwayat", async (req, res) => {
  const lat = Number(req.query.lat ?? NaN), lon = Number(req.query.lon ?? NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) { res.status(400).json({ pesan: "lat dan lon wajib berupa angka." }); return; }
  res.json(await riwayatDiTitik(lat, lon));
});

app.get("/api/genangan", async (_req, res) => {
  const p = await petaGenangan();
  res.json(p ? { tersedia: true, kotak: p.kotak, contoh: p.contoh, gambar: "/api/genangan.png" } : { tersedia: false });
});
app.get("/api/genangan.png", async (_req, res) => {
  const p = await petaGenangan();
  if (!p) { res.sendStatus(404); return; }
  res.type("png").set("Cache-Control", "public, max-age=3600").send(p.png);
});

// Titik evakuasi sengaja kosong sampai ada data resmi dari BPBD atau pemerintah desa.
app.get("/api/evakuasi", (_req, res) => { res.json(JSON.parse(readFileSync(berkasData("evakuasi.json"), "utf8"))); });

app.use("/api/ai/v1", perantaraAi());

app.use("/api", (_req, res) => { res.status(404).json({ pesan: "Alamat API tidak ada." }); });

// Setelah frontend di-build, satu server ini cukup untuk semuanya.
const web = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
if (existsSync(web)) app.use(sajikanWeb(web));

app.use(((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ pesan: "Ada yang salah di server." });
}) as express.ErrorRequestHandler);
