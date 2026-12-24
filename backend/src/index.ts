import { app } from "./app.js";
import { pakaiContoh } from "./riwayat.js";

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => {
  console.log(`Backend jalan di http://localhost:${port}`);
  if (pakaiContoh) console.log("Riwayat genangan masih DATA CONTOH. Taruh hasil Earth Engine di data/riwayat.tif.");
});
