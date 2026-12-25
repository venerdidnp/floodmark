// Pengganti /api untuk tes. Isi tiap alamat bisa diganti, dan Error berarti alamat itu gagal dibaca.
const desa = (adm4, nama, kecamatan, kotkab = "Kabupaten Sidoarjo") => ({ adm4, desa: nama, kecamatan, kotkab });
export const KEDUNGBANTENG = desa("35.15.06.2010", "Kedungbanteng", "Tanggulangin");
const SEMUA = [
  KEDUNGBANTENG, desa("35.15.13.2009", "Sidodadi", "Taman"), desa("35.15.07.2018", "Sidodadi", "Candi"), desa("35.78.11.1003", "Sidodadi", "Simokerto", "Kota Surabaya"),
  desa("35.78.03.1002", "Kedung Baruk", "Rungkut", "Kota Surabaya"), desa("35.24.21.2001", "Geger", "Turi", "Kabupaten Lamongan"),
];
export const catatan = (tanggal, lain = {}) => ({ adm4: KEDUNGBANTENG.adm4, tanggal, minCm: null, maksCm: null, kisaranKecamatan: null, sumber: "Contoh", url: "https://contoh.example/berita", dicek: false, catatan: null, ...lain });
const NORMAL = {
  tingkat: "normal", peringatan: null, hujanLebat: null, masalah: [], diperbarui: "2026-12-25T01:05:00.000Z",
  hari: [{ tanggal: "2026-12-25", keterangan: "Hujan Ringan", lebat: false }, { tanggal: "2026-12-26", keterangan: "Berawan", lebat: false }, { tanggal: "2026-12-27", keterangan: "Cerah", lebat: false }],
};

export const kecamatan = (isi = {}) => ({ kode: "35.15.15", kecamatan: "Buduran", kotkab: "Kabupaten Sidoarjo", desa: [{ adm4: "35.15.15.2004", desa: "Buduran" }, { adm4: "35.15.15.2001", desa: "Entalsewu" }], tercakup: true, catatan: [], peringatan: { terbaca: true, aktif: null, diperbarui: "2026-12-25T01:05:00.000Z" }, ...isi });
export const jawabKecamatan = (...cocok) => ({ cocok, mirip: [], desaSenama: [] });

export const api = { lokasi: null, kejadian: null, status: null, kecamatan: null, diminta: [] };
export function atur(isi = {}) { Object.assign(api, { lokasi: null, kecamatan: jawabKecamatan(kecamatan()), kejadian: { tercakup: true, catatan: [], sekitar: [] }, status: NORMAL, diminta: [] }, isi); }
export const status = (isi) => ({ ...NORMAL, ...isi });
atur();

globalThis.fetch = async (url) => {
  const [, jenis, sisa] = /\/api\/(\w+)[/?](.*)$/.exec(String(url)) ?? [];
  if (!jenis) throw new Error(`Tes tidak boleh membuka ${url}`);
  api.diminta.push(`${jenis}/${sisa}`);
  const kata = decodeURIComponent(sisa.replace("q=", "")).toLowerCase().split(/\s+/);
  const isi = api[jenis] ?? SEMUA.filter((d) => kata.every((k) => `${d.desa} ${d.desa.replace(/\s/g, "")} ${d.kecamatan}`.toLowerCase().includes(k)));
  if (isi instanceof Error) throw isi;
  return typeof isi === "number" ? new Response("{}", { status: isi }) : Response.json(isi);
};
