import { readFileSync } from "node:fs";
import { berkasData } from "./berkas.js";

export interface Desa { adm4: string; desa: string; kecamatan: string; kotkab: string }
// Kode wilayah dari https://github.com/cahyadsn/wilayah (lisensi MIT)
const semua: Desa[] = (JSON.parse(readFileSync(berkasData("lokasi.json"), "utf8")) as string[][])
  .map(([adm4, desa, kecamatan, kotkab]) => ({ adm4: adm4!, desa: desa!, kecamatan: kecamatan!, kotkab: kotkab! }));

export const cariKode = (adm4: string) => semua.find((d) => d.adm4 === adm4);

/** Cari desa. Setiap kata harus ada; nama desa yang cocok di awal ditaruh paling atas. Kode adm4 dan nama tanpa spasi juga ketemu. */
export function cariDesa(kata: string, batas = 8): Desa[] {
  const bagian = kata.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!bagian.length) return [];
  const nilai = (d: Desa) => (d.desa.toLowerCase().startsWith(bagian[0]!) ? 0 : d.kecamatan.toLowerCase().startsWith(bagian[0]!) ? 1 : 2);
  return semua
    .filter((d) => { const t = `${d.adm4} ${d.desa} ${d.desa.replace(/[^a-z]/gi, "")} ${d.kecamatan} ${d.kotkab}`.toLowerCase(); return bagian.every((b) => t.includes(b)); })
    .sort((a, b) => nilai(a) - nilai(b) || a.desa.localeCompare(b.desa))
    .slice(0, batas);
}
