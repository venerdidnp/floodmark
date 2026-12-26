import { fileURLToPath } from "node:url";
import { app } from "./app.js";
import { muatEnv } from "./env.js";
import { pakaiContoh } from "./riwayat.js";

// Hanya di sini, supaya tes yang mengimpor app.ts tidak pernah memakai kunci sungguhan.
muatEnv(fileURLToPath(new URL("../.env", import.meta.url)));

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => {
  console.log(`Backend jalan di http://localhost:${port}`);
  if (pakaiContoh()) console.log("Riwayat genangan memakai DATA CONTOH, karena DATA_CONTOH=1.");
});
