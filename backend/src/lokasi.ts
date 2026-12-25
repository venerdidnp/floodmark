import { readFileSync } from "node:fs";
import { berkasData } from "./berkas.js";

export interface Desa { adm4: string; desa: string; kecamatan: string; kotkab: string }
// Kode wilayah dari https://github.com/cahyadsn/wilayah (lisensi MIT)
const semua: Desa[] = (JSON.parse(readFileSync(berkasData("lokasi.json"), "utf8")) as string[][])
  .map(([adm4, desa, kecamatan, kotkab]) => ({ adm4: adm4!, desa: desa!, kecamatan: kecamatan!, kotkab: kotkab! }));

export const cariKode = (adm4: string) => semua.find((d) => d.adm4 === adm4);

export interface Kecamatan { kode: string; kecamatan: string; kotkab: string; desa: Desa[] }
const semuaKecamatan: Kecamatan[] = [];
for (const d of semua) {
  const kode = d.adm4.slice(0, d.adm4.lastIndexOf(".")), ada = semuaKecamatan.find((k) => k.kode === kode);
  if (ada) ada.desa.push(d); else semuaKecamatan.push({ kode, kecamatan: d.kecamatan, kotkab: d.kotkab, desa: [d] });
}
const rapat = (nama: string) => nama.toLowerCase().replace(/\b(kecamatan|kec|kabupaten|kab|kota)\b|[^a-z0-9]/g, "");

/** Kecamatan dengan nama persis. Bisa lebih dari satu kalau namanya dipakai di beberapa kabupaten. */
export function cariKecamatan(nama: string, kabupaten = ""): Kecamatan[] {
  return semuaKecamatan.filter((k) => rapat(k.kecamatan) === rapat(nama) && (!rapat(kabupaten) || rapat(k.kotkab) === rapat(kabupaten)));
}
/** Saran untuk nama yang salah ketik: dipendekkan dari belakang sampai ada yang awalannya sama. */
export function kecamatanMirip(nama: string): Kecamatan[] {
  for (let n = rapat(nama).length; n >= 3; n--) { const ada = semuaKecamatan.filter((k) => rapat(k.kecamatan).startsWith(rapat(nama).slice(0, n))); if (ada.length) return ada.slice(0, 5); }
  return [];
}
export const desaBernama = (nama: string) => semua.filter((d) => rapat(d.desa) === rapat(nama));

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
