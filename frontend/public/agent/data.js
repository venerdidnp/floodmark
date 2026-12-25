// Data untuk agent. Dipakai halaman ini (site-actions.js) dan web lain (bridge/bridge-actions.js), jadi jawabannya pasti sama.
// Nama field dan penjelasannya berbahasa Inggris karena dibaca agent. Isi catatan, cuaca, dan panduan dibiarkan seperti aslinya.
// Field yang kosong tidak dikirim supaya hemat token. Yang gagal dibaca selalu punya keterangan, jadi tidak terlihat seperti kosong.
import { NOMOR, PANDUAN, SUMBER } from "./panduan.js";

const WIB = "Asia/Jakarta";
async function ambil(jalur) {
  const r = await fetch(new URL(`../api/${jalur}`, import.meta.url), { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`/api/${jalur} menjawab ${r.status}`);
  return r.json();
}
const cari = (kata) => ambil(`lokasi?q=${encodeURIComponent(kata)}`);
const tanpaSebutan = (nama) => nama.replace(/\b(desa|kelurahan|kecamatan)\b|[^a-z0-9]+/gi, " ").trim();
const rapat = (nama) => tanpaSebutan(nama).toLowerCase().replace(/[^a-z0-9]/g, "");

const tanggalWib = (d) => d.toLocaleDateString("en-CA", { timeZone: WIB });
const waktuWib = (iso) => { const d = new Date(iso); return `${tanggalWib(d)} ${d.toLocaleTimeString("en-GB", { timeZone: WIB, hour: "2-digit", minute: "2-digit" })} WIB`; };
const hari = (tanggal) => ({ date: tanggal, weekday: new Date(`${tanggal}T12:00:00+07:00`).toLocaleDateString("en-US", { timeZone: WIB, weekday: "long" }) });
const tempat = (d) => ({ village: d.desa, district: d.kecamatan, regency: d.kotkab });

/** Sama dengan tinggiAir() di teks.ts. Kosong kalau sumbernya tidak menyebut. Angka sekecamatan dikirim terpisah di district_range. */
function tinggiAir({ minCm, maksCm }) {
  if (minCm != null && maksCm != null) return minCm === maksCm ? `About ${minCm} cm` : `${minCm}–${maksCm} cm`;
  if (maksCm != null) return `Up to ${maksCm} cm`;
  if (minCm != null) return `From ${minCm} cm`;
}

const isiSaja = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && !v.length)));

const HUJAN = {
  normal: ["normal", "BMKG data was read: no active warning and no heavy rain in its 3-day forecast. This does not promise that no flood will happen."],
  info: ["info", "BMKG forecasts heavy rain or a thunderstorm here within 3 days. No BMKG warning is active here now."],
  waspada: ["warning", "A BMKG early warning for heavy weather is active here now."],
};
const TIDAK_TERBACA = ["unknown", "BMKG data could not be read in full, so the rain status is unknown. This does not mean it is normal."];

function hujan(s) {
  const [level, meaning] = (s && Object.hasOwn(HUJAN, s.tingkat) && HUJAN[s.tingkat]) || TIDAK_TERBACA;
  return isiSaja({
    level, meaning, source: "BMKG (bmkg.go.id)",
    active_warning: s?.peringatan && { title: s.peringatan.judul, from: waktuWib(s.peringatan.mulai), until: waktuWib(s.peringatan.sampai) },
    heavy_rain: s?.hujanLebat && { ...hari(s.hujanLebat.tanggal), time: `${s.hujanLebat.jam} WIB`, condition: s.hujanLebat.keterangan },
    forecast: (s?.hari ?? []).map((h) => ({ ...hari(h.tanggal), condition: h.keterangan, ...(h.lebat && { heavy_rain: true }) })),
    checked_at: s?.diperbarui && waktuWib(s.diperbarui),
  });
}

function catatanBanjir(k) {
  // Gagal dibaca tidak boleh terlihat seperti 0 catatan.
  if (!k) return { records_error: "The flood records could not be read. This does not mean there are none." };
  const jumlah = k.catatan.length;
  return isiSaja({
    covered: k.tercakup, record_count: jumlah,
    records_meaning: !k.tercakup ? "Floodmark has collected flood records only for Sidoarjo regency so far. Nothing has been collected for this village, so its flood history is unknown."
      : jumlah === 0 ? "No record found. This does not mean the village has never flooded."
      : `From news and BPBD reports. One flood can have several records, so this is not a number of floods.${jumlah > 10 ? " Only the 10 newest are listed." : ""}`,
    records: k.catatan.slice(0, 10).map((c) => isiSaja({ date: c.tanggal, water_height: tinggiAir(c), district_range: c.kisaranKecamatan, source: c.sumber, url: c.url, verified: c.dicek, note: c.catatan })),
    nearby_villages: k.sekitar.map((d) => ({ village: d.desa, record_count: d.jumlah })),
  });
}

/** Nama yang salah ketik dipendekkan dari belakang sampai ada yang mirip. */
async function mirip(kata) {
  for (let potong = 0; potong <= 8 && kata.length - potong >= 4; potong++) {
    const hasil = await cari(kata.slice(0, kata.length - potong));
    if (hasil.length) return hasil;
  }
  return [];
}

async function cekDesa({ village, district }) {
  const kata = tanpaSebutan(village);
  let desa;
  try {
    const persis = rapat(kata) ? (await cari(kata)).filter((d) => rapat(d.desa) === rapat(kata)) : [];
    const cocok = district ? persis.filter((d) => rapat(d.kecamatan) === rapat(district)) : persis;
    if (cocok.length > 1) return { status: "ambiguous", meaning: "Several villages have this name. Ask the visitor which one, then call again with its district.", options: cocok.map(tempat) };
    if (!cocok.length) {
      const similar = persis.length ? persis : await mirip(kata);
      return {
        status: "not_found", ...(similar.length && { similar: similar.map(tempat) }),
        meaning: persis.length ? "No village with this name in that district. The same name exists in the places in similar." : `No village with exactly this name. Floodmark knows villages in Lamongan, Sidoarjo and Surabaya only.${similar.length ? " Ask the visitor whether they meant one listed in similar." : ""}`,
      };
    }
    desa = cocok[0];
  } catch (e) {
    console.warn(e);
    return { status: "error", meaning: "Floodmark's village list could not be read, so nothing was checked. Try again in a moment." };
  }
  const jugaKecamatan = !district && rapat(desa.kecamatan) === rapat(desa.desa);
  const coba = (jalur) => ambil(jalur).catch((e) => { console.warn(e); return null; });
  const [kejadian, status] = await Promise.all([coba(`kejadian/${desa.adm4}`), coba(`status/${desa.adm4}`)]);
  return { status: "found", ...tempat(desa), adm4: desa.adm4, ...(jugaKecamatan && { note: `${desa.desa} is also a district. Unless the visitor meant only the village, call check_district and answer for the district first.` }), today: hari(tanggalWib(new Date())), page_url: new URL(`../#cek/${desa.adm4}`, import.meta.url).href, ...catatanBanjir(kejadian), rain: hujan(status) };
}

/** Sekecamatan tidak punya prakiraan hujan, karena prakiraan BMKG dibuat per desa. */
async function cekKecamatan({ district, regency = "" }) {
  let r;
  try { r = await ambil(`kecamatan?nama=${encodeURIComponent(district)}&kabupaten=${encodeURIComponent(regency)}`); } catch (e) {
    console.warn(e);
    return { status: "error", meaning: "Floodmark's district list could not be read, so nothing was checked. Try again in a moment." };
  }
  const daerah = (k) => ({ district: k.kecamatan, regency: k.kotkab }), [k] = r.cocok, senama = r.desaSenama.map((d) => `${d.desa} in ${d.kecamatan}`).join(", ");
  if (r.cocok.length > 1) return { status: "ambiguous", meaning: "Several regencies have a district with this name. Ask the visitor which one, then call again with its regency.", options: r.cocok.map(daerah) };
  if (!k) return {
    status: "not_found", ...(r.mirip.length && { similar: r.mirip.map(daerah) }),
    meaning: senama ? `No district has this name, but a village does: ${senama}. Call check_village.` : `No district with exactly this name. Floodmark knows districts in Lamongan, Sidoarjo and Surabaya only.${r.mirip.length ? " Ask the visitor whether they meant one listed in similar." : ""}`,
  };
  const jumlah = k.catatan?.reduce((n, d) => n + d.jumlah, 0) ?? null, { terbaca, aktif, diperbarui } = k.peringatan;
  return {
    status: "found", ...daerah(k), today: hari(tanggalWib(new Date())), villages: k.desa.map((d) => d.desa).join(", "),
    ...(senama && { also_village: `${senama}. After the district answer, offer to check that village.` }),
    ...(rapat(k.kotkab.replace(/^(Kabupaten|Kota) /, "")) === rapat(k.kecamatan) && { note: "The regency has the same name. This result is only for the district." }),
    ...(k.catatan === null ? { records_error: "The flood records could not be read. This does not mean there are none." } : {
      covered: k.tercakup, record_count: jumlah, ...(jumlah > 0 && { villages_with_records: k.catatan.map((d) => ({ village: d.desa, record_count: d.jumlah, newest: d.terbaru })) }),
      records_meaning: !k.tercakup ? "Floodmark has collected flood records only for Sidoarjo regency so far. Nothing has been collected for this district, so its flood history is unknown."
        : jumlah === 0 ? "No record found. This does not mean the district has never flooded." : "From news and BPBD reports. One flood can have several records, so this is not a number of floods. For sources, call check_village.",
    }),
    warning: {
      ...(!terbaca && !aktif ? { level: "unknown", meaning: "BMKG warnings could not be read. This does not mean there is none." }
        : aktif ? { level: "active", title: aktif.judul, from: waktuWib(aktif.mulai), until: waktuWib(aktif.sampai) }
        : { level: "none", meaning: "No BMKG early warning is active for this district now. This does not promise that no flood will happen." }),
      source: "BMKG (bmkg.go.id)", checked_at: waktuWib(diperbarui),
    },
    forecast: "BMKG forecasts are per village, so none is given for a district. For rain in the next 3 days, call check_village.",
  };
}

const KEADAAN = { before_rain: "siap", water_rising: "naik", evacuating: "mengungsi", trapped: "terjebak", after_flood: "surut" };
function ambilPanduan({ situation }) {
  const p = PANDUAN.find((x) => x.id === KEADAAN[situation]);
  return {
    situation, title: p.judul,
    steps: p.langkah.map((l) => ({ action: l.judul, detail: l.isi })),
    emergency_numbers: NOMOR.map((n) => ({ name: n.nama, number: n.nomor })),
    source: { name: "Buku Saku Tanggap Tangkas Tangguh Menghadapi Bencana, BNPB", url: SUMBER },
    meaning: "General steps from the BNPB pocket book. Instructions from officers on site come first.",
  };
}

const teks = (description) => ({ type: "string", minLength: 2, maxLength: 60, description });
export const AKSI_BACA = [
  {
    name: "check_village", effect: "read",
    description: "Flood records and BMKG rain status of one village in Sidoarjo, Lamongan or Surabaya, with today's date. Call it before saying anything about a village's floods or rain, and again when asked for the current rain. The name must match exactly: on ambiguous or not_found, ask the visitor instead of choosing.",
    inputSchema: { type: "object", additionalProperties: false, required: ["village"], properties: { village: teks("Village (desa or kelurahan) name only, such as Kedungbanteng."), district: teks("Its district (kecamatan), when the visitor gave it or chose it from the options.") } },
    execute: cekDesa,
  },
  {
    name: "check_district", effect: "read",
    description: "Active BMKG warnings for one district (kecamatan) in Sidoarjo, Lamongan or Surabaya, and which of its villages have flood records. Use it for \"daerah X\", \"kecamatan X\" or a name that is a district. The name must match exactly. Districts in Sidoarjo: Balongbendo, Buduran, Candi, Gedangan, Jabon, Krembung, Krian, Porong, Prambon, Sedati, Sidoarjo, Sukodono, Taman, Tanggulangin, Tarik, Tulangan, Waru, Wonoayu.",
    inputSchema: { type: "object", additionalProperties: false, required: ["district"], properties: { district: teks("District name only, such as Buduran."), regency: teks("Its regency or city, when the visitor gave it or chose it from the options.") } },
    execute: cekKecamatan,
  },
  {
    name: "get_preparedness_guide", effect: "read",
    description: "Read BNPB's flood steps for one situation, with Indonesia's emergency numbers. The text is in Indonesian.",
    inputSchema: { type: "object", additionalProperties: false, required: ["situation"], properties: { situation: { type: "string", enum: Object.keys(KEADAAN), description: "before_rain: heavy rain is expected. water_rising: water is coming in. evacuating: leaving home. trapped: cannot leave. after_flood: the water has gone down." } } },
    execute: ambilPanduan,
  },
];
