import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { ambilCuaca, ambilPeringatan } from "./bmkg.js";
import { cariDesa, cariKode } from "./lokasi.js";

export const app = express();
app.disable("x-powered-by");

const coba = <T>(janji: Promise<T>) => janji.catch((e) => { console.error(String(e)); return null; });

app.get("/api/lokasi", (req, res) => { res.json(cariDesa(String(req.query.q ?? ""))); });

// null berarti datanya gagal dibaca, bukan berarti tidak ada apa-apa.
app.get("/api/status/:adm4", async (req, res) => {
  const desa = cariKode(req.params.adm4);
  if (!desa) { res.status(404).json({ pesan: "Desa tidak ditemukan." }); return; }
  const [cuaca, peringatan] = await Promise.all([coba(ambilCuaca(desa.adm4)), coba(ambilPeringatan("Jawa Timur"))]);
  res.set("Cache-Control", "no-store").json({ cuaca, peringatan });
});

app.use("/api", (_req, res) => { res.status(404).json({ pesan: "Alamat API tidak ada." }); });

// Setelah frontend di-build, satu server ini cukup untuk semuanya.
const web = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
if (existsSync(web)) app.use(express.static(web));

app.use(((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ pesan: "Ada yang salah di server." });
}) as express.ErrorRequestHandler);
