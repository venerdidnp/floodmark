// Mengenali pesan bahaya di panel Tanya dan menyiapkan isi kartu daruratnya, tanpa AI. Ditampilkan oleh site.js.
// Lebih baik kartunya muncul padahal tidak perlu daripada tidak muncul. Jadi kalau ragu, tampilkan.
import { PANDUAN, SUMBER } from "./panduan.js";

const pola = (...isi) => new RegExp(`\\b(?:${isi.join("|")})\\b`);
const TIDAK = "(?:nggak|enggak|engga|ngga|gak|gk|ga|g|tidak|tdk|tak|ndak|nda|kagak|gabisa|ora|susah|sulit)", AIR = "(?:air|aer|banyu|banjir)(?:nya|ne|e)?", RUMAH = "(?:rumah|kamar|dapur|kos|kost|kosan|kontrakan)";
const TERJEBAK = pola("(?:ter|ke)jebak\\w*", "terperangkap", "ter?kepung", "dikepung", "terkurung", "terisol\\w+", `${TIDAK}(?: (?:bisa|bs|isa|iso|dapat|dpt))? (?:keluar|kluar|metu|turun|lari|kabur|pergi|ke ?mana\\w*|gerak|bergerak|napas|nafas|bernapas|berenang|evakuasi|mengungsi|ngungsi)`, `${TIDAK} ada jalan keluar`,
  "hanyut", "(?:ke|ter)(?:bawa|seret) (?:arus|air|banjir)", "(?:ke|ter)seret", "kintir", "tenggelam", "kelelep", "di (?:atas )?(?:atap|genteng)", "(?:ini|lagi|keadaan|kondisi|situasi) darurat", "selamatkan", "(?:butuh|perlu|minta|mohon|kirim|kirimkan) (?:di)?(?:evakuasi|perahu|penyelamat\\w*|tim sar)",
  "trapped", "stuck (?:in|on|at|inside|here|upstairs)", "(?:am|i'm|im|are|we're|is) stuck", "(?:can'?t|cannot|can not|unable to|no way to) (?:get out|leave|escape|breathe|swim|evacuate)", "no way out", "swept away", "drown\\w*", "on (?:the|my|our) roof", "rescue (?:me|us)", "need (?:a )?(?:rescue|boat)", "be rescued", "an emergency", "save (?:me|us)", "sos");
const NAIK = pola(`${AIR}(?: \\w+){0,4} (?:masuk|mlebu|naik|munggah|meninggi|merembes|se(?:pinggang|dada|leher|lutut|dengkul|paha|perut|betis)|(?:makin|tambah|semakin|terus) (?:tinggi|besar|deras|dalam))`, `${AIR}(?: \\w+){0,3} setinggi (?!apa|berapa)\\w+`, `${AIR}(?: \\w+){0,2} (?:sampai|sampe|nyampe|nyampek)(?: (?:ke|di))? (?!mana|apa|berapa|kapan|jam|hari|bulan|tahun)\\w+`, "kemasukan (?:air|banjir)", "penuh air", "kesetrum", "tersetrum",
  "(?:water|flood\\w*)(?: \\w+){0,4} (?:com(?:es|ing) in\\w*|enter(?:s|ing|ed)|ris(?:es|ing)|getting (?:higher|deeper|in)|(?:in|inside|into) (?:my|our|the) (?:house|home|room|kitchen|bedroom)|(?:up to|reach\\w*) (?:my|our|the) \\w+|(?:knee|waist|chest|neck)[ -](?:deep|high))");
// Yang ini juga sering ditanyakan soal tempat lain, jadi harus jelas soal rumah pengirimnya.
const AKU = "(?:aku|saya|sy|gue|gua|gw|kami|kita|i|i'm|im|we|we're|my|our|me|us|(?:rumah|kamar|kos|kontrakan|keluarga|anak|ibu|bapak|tempat|kampung)ku)";
const KEBANJIRAN = pola(`(?:${AKU}(?: \\w+){0,4}|${RUMAH}(?: (?:udah|sudah|lagi|mulai))?) (?:banjir|kebanjiran|terendam|kerendam|kerendem)`, "kebanjiran nih", "^kebanjiran$", "(?:my|our)(?: \\w+){1,3} (?:flooded|flooding|underwater)", "(?:house|home) is (?:flooded|flooding|underwater)");
const TOLONG = pola("to+long(?:in)?", "tulung", "(?:butuh|perlu|minta|mohon|kirim|kirimkan)(?: segera)? (?:bantuan|pertolongan)", "help");
const MINTA_INFO = pola("(?:di)?(?:cek|cekin|cekkan|jelas(?:in|kan)|lihat(?:in|kan)?|liat(?:in)?|buka(?:in|kan)?|tampil(?:in|kan)|sebut(?:in|kan)|info(?:in|kan)?|jawab|terjemah\\w*|ulang(?:i)?|ringkas\\w*|rangkum\\w*|carikan|cariin|periksa\\w*)", "(?:kasih|beri|berikan) (?:tahu|tau|info\\w*|data|daftar|catatan)", "cari (?:info\\w*|data|catatan|desa|kecamatan)",
  "check", "find", "show", "tell", "explain", "understand", "prepare", "translate", "records?", "know (?:if|whether|about|which|how)");
// Pertanyaan umum, seperti "apa yang dilakukan kalau terjebak banjir?". Tetap dianggap bahaya kalau sesudahnya ada "aku" atau "sekarang".
const UMUM = pola("kalau", "kalo", "klo", "kl", "jika", "bila", "apabila", "(?:se)?andai\\w*", "misal\\w*", "saat(?! ini)", "ketika", "waktu", "sebelum", "setelah", "sesudah", "supaya", "agar", "biar", "cara", "langkah", "tips", "panduan", "catatan", "riwayat", "apakah", "kapan", "pernah", "sering", "berapa", "mana", "dulu", "kemarin", "tahun", "akan", "bakal",
  "if", "when", "whenever", "before", "after", "during", "in case", "how to", "how high", "how often", "which", "has", "did", "ever", "will", "would", "might", "whether", "records?");
const SEKARANG = pola(AKU, "sekarang", "saat ini", "udah", "udh", "sudah", "sdh", "nih", "barusan", "now", "already");

/** Kalimatnya menyebut keadaan itu sebagai kejadian, bukan pengandaian atau pertanyaan umum. */
function terjadi(re, klausa) {
  const m = re.exec(klausa);
  if (!m) return false;
  const umum = [...klausa.slice(0, m.index).matchAll(new RegExp(UMUM, "g"))].at(-1);
  return !umum || SEKARANG.test(klausa.slice(umum.index + umum[0].length));
}

/** Jumlah kata Indonesia dan Inggris yang paling umum di sebuah teks. */
export function hitungBahasa(teks) {
  const hitung = (re) => teks.toLowerCase().replace(/’/g, "'").match(re)?.length ?? 0;
  const en = hitung(/\b(?:the|a|an|is|are|am|was|were|i|i'm|im|we|we're|you|my|our|me|us|it|its|in|on|at|of|to|from|for|and|or|not|no|there|this|that|what|how|which|have|has|had|with|water|flood|floods|flooded|flooding|house|home|help|please|trapped|stuck|can't|cannot|out|coming|rising|rain|now|today|records?|village|district|warning|check|before|heavy|residents|need|rescue|leave|get|my|son|emergency|safe)\b/g);
  const id = hitung(/\b(?:yang|di|ke|dari|dan|atau|untuk|dengan|ini|itu|ada|tidak|nggak|enggak|gak|ga|belum|bukan|sudah|udah|aku|saya|kami|kita|kamu|anda|air|rumah|banjir|tolong|terjebak|kejebak|masuk|naik|keluar|bisa|hujan|lebat|ringan|sedang|petir|hari|catatan|desa|kecamatan|kabupaten|peringatan|sebelum|kondisi|terbaru|warga|sekitar|tinggi|sumber|cek|pada|akan|juga|karena|sekarang|dalam|bulan|pukul)\b/g);
  return { id, en };
}
/** Bahasa sebuah pesan. Kalau seri atau tidak ada yang dikenal, "id". */
export const bahasa = (teks) => { const { id, en } = hitungBahasa(teks); return en > id ? "en" : "id"; };

/** null kalau tidak terlihat seperti bahaya. keadaan adalah id bagian di panduan.js. */
export function kenaliBahaya(teks) {
  const rapi = teks.toLowerCase().replace(/[’`]/g, "'").replace(/([a-z])\1{2,}/g, "$1").replace(/[^\p{L}\p{N}'.,;:!?\n-]+/gu, " "), klausa = rapi.split(/\s*(?:[.,;:!?\n]+|\b(?:tapi|but)\b)\s*/).filter(Boolean);
  const ada = (re) => klausa.some((k) => terjadi(re, k));
  const keadaan = ada(TERJEBAK) ? "terjebak" : ada(NAIK) || ada(KEBANJIRAN) ? "naik" : ada(TOLONG) && !MINTA_INFO.test(rapi) ? "terjebak" : null;
  return keadaan && { keadaan, bahasa: bahasa(teks) };
}

// Terjemahan panduan.js untuk kartu berbahasa Inggris. Kuncinya teks asli, jadi tesnya gagal kalau panduannya berubah dan ini belum ikut diperiksa.
export const INGGRIS = {
  "Air mulai naik": "Water is rising",
  "Matikan listrik": "Turn off the electricity", "Jangan sentuh sakelar atau alat listrik kalau badan sudah kena air.": "Do not touch switches or electrical devices if your body is already wet.",
  "Dahulukan yang rentan": "Help the most vulnerable first", "Anak, lansia, ibu hamil, penyandang disabilitas, dan yang sakit.": "Children, older people, pregnant women, people with disabilities, and the sick.",
  "Bawa tas darurat": "Take your emergency bag", "Tinggalkan barang lain yang memperlambat.": "Leave anything else that slows you down.",
  "Terjebak di rumah": "Trapped at home",
  "Naik ke tempat tertinggi yang aman": "Go up to the highest safe place", "Bawa HP, senter, dan air minum.": "Bring your phone, a flashlight, and drinking water.",
  "Minta bantuan": "Ask for help", "Hubungi 112 atau 115, sebutkan alamat dan jumlah orang.": "Call 112 or 115, and give your address and the number of people.",
  "Beri tanda": "Signal for help", "Pakai senter, peluit, atau kain terang supaya mudah terlihat.": "Use a flashlight, a whistle, or a bright cloth so you are easy to see.",
};

/** Isi kartu dalam bahasa pesannya. Langkahnya dari panduan.js apa adanya. */
export function isiKartu({ keadaan, bahasa: b }) {
  const p = PANDUAN.find((x) => x.id === keadaan), t = b === "en" ? (teks) => INGGRIS[teks] : (teks) => teks;
  return {
    bahasa: b, bagian: t(p.judul), langkah: p.langkah.map((l) => [t(l.judul), t(l.isi)]), url: SUMBER,
    ...(b === "en" ? { judul: "If you are in danger, call 112 now", telepon: [["112", "Call 112"], ["115", "Call 115 (rescue)"]], tutup: "Close", sumber: "BNPB steps, translated by floodmark" }
      : { judul: "Kalau kamu dalam bahaya, hubungi 112 sekarang", telepon: [["112", "Telepon 112"], ["115", "Telepon 115 (Basarnas)"]], tutup: "Tutup", sumber: "Langkah dari Buku Saku BNPB" }),
  };
}
