import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";

export const app = express();
app.disable("x-powered-by");

app.use("/api", (_req, res) => { res.status(404).json({ pesan: "Alamat API tidak ada." }); });

// Setelah frontend di-build, satu server ini cukup untuk semuanya.
const web = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
if (existsSync(web)) app.use(express.static(web));

app.use(((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ pesan: "Ada yang salah di server." });
}) as express.ErrorRequestHandler);
