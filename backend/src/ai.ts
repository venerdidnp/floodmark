// Perantara ke penyedia AI, supaya pengunjung bisa bertanya tanpa kunci. Kuncinya ditambahkan di sini dan tidak pernah sampai ke browser.
import { pipeline } from "node:stream/promises";
import { setTimeout as jeda } from "node:timers/promises";
import express from "express";

const PER_IP = 30, JENDELA = 10 * 60_000, UKURAN = 200 * 1024, MAKS_TOKEN = 8192;
const JEDA_ULANG = 500, TUNGGU_MAKS = 8_000; // Retry-After yang lebih lama dari ini tidak ditunggu, langsung pindah model
const SEMENTARA = new Set([429, 500, 502, 503, 504]);

// Ditampilkan apa adanya di obrolan, paling panjang 300 huruf.
const PESAN = {
  bentuk: [400, "Permintaannya tidak bisa dibaca. Coba tulis ulang pertanyaanmu. / The request could not be read. Try asking again."],
  asal: [403, "AI bawaan hanya bisa dipakai dari halaman floodmark. / The built-in AI works only from the floodmark page."],
  alamat: [404, "Alamat ini tidak ada. / This address does not exist."],
  besar: [413, "Percakapannya terlalu panjang. Pilih New chat, lalu coba lagi. / This chat is too long. Select New chat and try again."],
  sering: [429, "Terlalu banyak pertanyaan dalam waktu singkat. Coba lagi dalam 10 menit, atau pakai kuncimu sendiri di AI model settings. / Too many questions in a short time. Try again in 10 minutes, or add your own key in AI model settings."],
  habis: [429, "Jatah tanya hari ini habis. Coba lagi besok, atau pakai kuncimu sendiri di AI model settings. / Today's free allowance is used up. Try tomorrow, or add your own key in AI model settings."],
  gagal: [502, "AI bawaan sedang bermasalah. Coba lagi nanti, atau pakai kuncimu sendiri di AI model settings. / The built-in AI has a problem. Try later, or add your own key in AI model settings."],
  mati: [503, "AI bawaan belum aktif. Kamu bisa memakai kuncimu sendiri di AI model settings. / The built-in AI is not active yet. You can add your own key in AI model settings."],
  sibuk: [503, "AI sedang ramai. Coba sebentar lagi, atau pakai kuncimu sendiri di AI model settings. / The AI is busy. Try again shortly, or add your own key in AI model settings."],
  lama: [504, "AI terlalu lama menjawab. Coba lagi. / The AI took too long to answer. Try again."],
} as const;

// Dipakai kalau variabelnya tidak ada di .env. Jatah gpt-oss di Groq cuma 8.000 token per menit, dan max_tokens mungkin ikut dihitung.
const GROQ = "api.groq.com", GOOGLE = "generativelanguage.googleapis.com";
const BAWAAN: Record<string, { model: string[]; maks: number }> = {
  [GROQ]: { model: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"], maks: 1500 },
  [GOOGLE]: { model: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"], maks: MAKS_TOKEN },
};

interface Penyedia { awalan: string; kunci: string; url: string; host: string; model: string[]; maks: number; berpikir?: string; suhu?: string }
/** Satu penyedia dari .env, dibaca tiap permintaan. Kosong kalau kuncinya tidak ada. */
function penyedia(awalan: "AI" | "AI2"): Penyedia[] {
  const isi = (nama: string) => process.env[`${awalan}_${nama}`]?.trim();
  const kunci = isi("KEY"), url = (isi("URL") || `https://${GROQ}/openai/v1`).replace(/\/+$/, ""), host = URL.canParse(url) ? new URL(url).host : "alamat-salah", bawaan = BAWAAN[host];
  const model = [isi("MODEL") || bawaan?.model[0] || "", ...(isi("MODEL_CADANGAN")?.split(",") ?? bawaan?.model.slice(1) ?? [])].map((m) => m.trim()).filter(Boolean), maks = Number(isi("MAKS_TOKEN"));
  return kunci && model.length ? [{ awalan, kunci, url, host, model: [...new Set(model)], maks: maks >= 1 ? Math.min(Math.floor(maks), MAKS_TOKEN) : bawaan?.maks ?? MAKS_TOKEN, berpikir: isi("BERPIKIR"), suhu: isi("SUHU") }] : [];
}
/** Usaha berpikir dan suhu untuk satu model. Nilai yang tidak didukung model itu dibalas 400 oleh penyedianya, jadi tidak dikirim. Di penyedia lain, isinya diteruskan apa adanya. */
function pengaturan({ host, dipakai, berpikir, suhu }: Pilihan) {
  const oss = dipakai.includes("gpt-oss"), angka = suhu ? Number(suhu.replace(",", ".")) : NaN;
  // https://console.groq.com/docs/reasoning dan https://ai.google.dev/gemini-api/docs/openai
  const bisa = oss || host === GOOGLE ? ["low", "medium", "high"] : host !== GROQ ? null : dipakai.includes("qwen3.8") ? ["none", "default", "low", "medium", "high"] : dipakai.includes("qwen3") ? ["none", "default"] : [];
  const usaha = berpikir && (!bisa || bisa.includes(berpikir)) ? berpikir : oss ? "medium" : undefined;
  const panas = host === GOOGLE ? undefined : angka >= 0 && angka <= 2 ? angka : oss ? 0.2 : undefined; // Google sudah tidak memakai suhu untuk Gemini, dan meminta supaya tidak dikirim
  return { ...(usaha && { reasoning_effort: usaha }), ...(panas !== undefined && { temperature: panas }) };
}
function batasHarian() { const batas = Number(process.env.AI_BATAS_HARIAN?.trim() || 300); return Number.isFinite(batas) ? batas : 300; }

/** Permintaan dari web lain ditolak. Skrip di luar browser bisa memalsukan ini, jadi batas pemakaian tetap perlu. */
function asalSendiri(req: express.Request) {
  const situs = req.get("Sec-Fetch-Site");
  if (situs) return situs === "same-origin";
  try { return new URL(req.get("Origin") ?? "").host === req.host; } catch { return false; } // browser tidak mengirim Sec-Fetch-Site di http biasa
}

// Gemini menandatangani tool call dan menolak panggilan berikutnya kalau tandanya hilang. Tanda dari model lain belum tentu diterima,
// jadi dipakai nilai pengganti resmi dari Google: https://ai.google.dev/gemini-api/docs/thought-signatures
const PENGGANTI = "skip_thought_signature_validator";
type Panggilan = { id?: string; thought_signature?: string; extra_content?: { google?: { thought_signature?: string } } };
type Pesan = { role?: string; tool_calls?: Panggilan[] };
type Pilihan = Penyedia & { nama: string; dipakai: string }; // satu model di satu penyedia. nama dipakai di log
const tanda = (p: Panggilan) => p?.extra_content?.google?.thought_signature;
const pengenal = (p: Panggilan) => p?.id || tanda(p) || "";

/** Kegagalan sebelum stream dimulai. Selain "tunggu", artinya pindah model. "lewati" berarti model lain di penyedia itu juga percuma. */
type Gagal = { sebab: "sibuk" | "besar" | "gagal" | "lama"; tunggu?: number; lewati?: boolean };
async function bacaGagal(balasan: Response, pertama: boolean): Promise<Gagal> {
  const { status } = balasan, ulang = pertama ? { tunggu: JEDA_ULANG } : {};
  // Isi galat hanya dicocokkan di sini, tidak pernah diteruskan atau dicatat.
  const isi = status === 400 ? await balasan.text() : "";
  if (!balasan.bodyUsed) balasan.body?.cancel().catch(() => {});
  if (status === 413 || /context_length|token.{0,80}(exceed|limit|too (long|large|many))|(exceed|limit|too (long|large|many)|reduce).{0,80}token|reduce the length/is.test(isi)) return { sebab: "besar" };
  if (isi.includes('"failed_generation"')) return { sebab: "sibuk", ...ulang }; // Groq: modelnya salah menulis tool call
  const nanti = status === 429 ? balasan.headers.get("Retry-After") : null;
  if (nanti) { const ms = Number(nanti) * 1000 || Date.parse(nanti) - Date.now(); return { sebab: "sibuk", ...(ms <= TUNGGU_MAKS ? { tunggu: Math.max(ms, 0) } : {}) }; }
  if (SEMENTARA.has(status)) return { sebab: "sibuk", ...ulang };
  return { sebab: "gagal", lewati: status !== 404 }; // 404: nama modelnya salah atau sudah dihapus
}

/** batasWaktu untuk seluruh panggilan, batasCoba untuk menunggu balasan pertama dari satu model. */
export function perantaraAi({ batasWaktu = 55_000, batasCoba = 20_000 } = {}) {
  // Semua hitungan hanya di memori, jadi mulai dari nol lagi kalau server dinyalakan ulang.
  const kunjungan = new Map<string, number[]>(), pembuat = new Map<string, string>(); // pengenal tool call -> model yang membuatnya
  let harian = { hari: "", jumlah: 0 };

  const tolak = (res: express.Response, alasan: keyof typeof PESAN) => { res.status(PESAN[alasan][0]).type("text/plain").send(PESAN[alasan][1]); };
  function bolehIp(ip: string) {
    const batas = Date.now() - JENDELA;
    for (const [k, v] of kunjungan) if (v.at(-1)! <= batas) kunjungan.delete(k);
    const lama = (kunjungan.get(ip) ?? []).filter((w) => w > batas);
    if (lama.length >= PER_IP) return false;
    kunjungan.set(ip, [...lama, Date.now()]);
    return true;
  }
  function ambilJatah(batas: number) {
    const hari = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10); // WIB
    if (harian.hari !== hari) harian = { hari, jumlah: 0 };
    return harian.jumlah < batas && ++harian.jumlah > 0;
  }
  /** Mencatat model pembuat tiap tool call, dan mengembalikan keterangan untuk log: jumlah token, dan apakah jawabannya terpotong oleh AI_MAKS_TOKEN. */
  function bacaAliran(teks: string, nama: string) {
    let token = "";
    for (const baris of teks.split("\n")) {
      if (!/"(tool_calls|usage)"/.test(baris)) continue;
      try {
        const j = JSON.parse(baris.replace(/^data:/, "")), u = j.usage ?? j.x_groq?.usage;
        for (const p of j.choices?.[0]?.delta?.tool_calls ?? []) if (pengenal(p)) pembuat.set(pengenal(p), nama);
        if (u) token = ` token ${Number(u.prompt_tokens)}+${Number(u.completion_tokens)}`;
      } catch { /* bukan potongan JSON */ }
    }
    for (const t of pembuat.keys()) { if (pembuat.size <= 500) break; pembuat.delete(t); }
    return token + (/"finish_reason":\s*"length"/.test(teks) ? " TERPOTONG" : "");
  }
  /** Lanjutan satu pertanyaan didahulukan ke model yang membuat tool call-nya, supaya tidak menunggu lagi model yang tadi lambat. */
  function urutan(semua: Pilihan[], pesan: Pesan[]) {
    const akhir = pesan.at(-1)?.role === "tool" ? pesan.filter((p) => p?.tool_calls?.length).at(-1)?.tool_calls?.at(-1) : undefined, asal = akhir && pembuat.get(pengenal(akhir));
    return [...semua.filter((c) => c.nama === asal), ...semua.filter((c) => c.nama !== asal)];
  }
  /** Tanda milik Gemini hanya dikirim ke Google. Tool call buatan model lain diberi nilai pengganti. Selain itu pesannya diteruskan apa adanya. */
  const untuk = ({ host, nama }: Pilihan, pesan: Pesan[]) => pesan.map((p) => {
    if (!Array.isArray(p?.tool_calls)) return p;
    if (host !== GOOGLE) return { ...p, tool_calls: p.tool_calls.map(({ extra_content: _isi, thought_signature: _tanda, ...c }) => c) };
    const asal = p.tool_calls.map((c) => pembuat.get(pengenal(c))).find(Boolean);
    if (asal ? asal === nama : p.tool_calls.some(tanda)) return p;
    return { ...p, tool_calls: p.tool_calls.map((c, i) => i && !tanda(c) ? c : { ...c, extra_content: { ...c.extra_content, google: { ...c.extra_content?.google, thought_signature: PENGGANTI } } }) };
  });

  const tersedia = () => [...penyedia("AI"), ...penyedia("AI2")]; // yang kedua dipakai kalau yang pertama gagal
  const ai = express.Router();
  ai.post("/chat/completions", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!asalSendiri(req)) tolak(res, "asal"); else if (!tersedia().length) tolak(res, "mati"); else if (!bolehIp(req.ip ?? "")) tolak(res, "sering"); else next();
  }, express.json({ limit: UKURAN }), async (req, res) => {
    const { messages, tools = [], n = 1 } = req.body ?? {};
    if (!Array.isArray(messages) || !messages.length || !Array.isArray(tools) || n !== 1) return tolak(res, "bentuk");
    const batas = batasHarian(), batal = new AbortController(), { signal } = batal, sebab = new Set<Gagal["sebab"]>(), dilewati = new Set<string>();
    let habisWaktu = false;
    const jam = setTimeout(() => { habisWaktu = true; batal.abort(); }, batasWaktu);
    res.on("close", () => { clearTimeout(jam); batal.abort(); });

    const pilihan = urutan(tersedia().flatMap((p) => p.model.map((dipakai) => ({ ...p, dipakai, nama: `${p.host} ${dipakai}` }))), messages);
    for (let i = 0, diulang = false; i < pilihan.length && !signal.aborted;) {
      const p = pilihan[i]!, lanjut = () => { i++; diulang = false; };
      if (dilewati.has(p.awalan)) { lanjut(); continue; }
      if (!ambilJatah(batas)) return tolak(res, "habis");
      const mulai = Date.now(), coba = new AbortController(), jamCoba = setTimeout(() => coba.abort(), batasCoba);
      // Hanya ini yang dicatat. Isi percakapan, IP, kunci, dan pesan galat penyedia jangan pernah masuk log.
      const catat = (status: number | string, token = "") => console.log(`${new Date().toISOString()} AI ${p.nama} ${status} ${Date.now() - mulai} ms${token}`);
      const gagal = async ({ sebab: s, tunggu, lewati }: Gagal) => {
        sebab.add(s); if (lewati) dilewati.add(p.awalan);
        if (tunggu === undefined || diulang) lanjut(); else { diulang = true; await jeda(tunggu, undefined, { signal }).catch(() => {}); }
      };
      let balasan: Response, pembaca: ReadableStreamDefaultReader<Uint8Array>, potongan: Awaited<ReturnType<typeof pembaca.read>>;
      try {
        balasan = await fetch(`${p.url}/chat/completions`, {
          method: "POST", signal: AbortSignal.any([signal, coba.signal]), redirect: "error", headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.kunci}` },
          body: JSON.stringify({ model: p.dipakai, messages: untuk(p, messages), ...(tools.length ? { tools, tool_choice: "auto" } : {}), stream: true, max_tokens: p.maks,
            ...(BAWAAN[p.host] ? { stream_options: { include_usage: true } } : {}), // supaya jumlah tokennya ikut dikirim
            ...pengaturan(p) }),
        });
        if (!balasan.ok) { const g = await bacaGagal(balasan, i === 0); catat(balasan.status); await gagal(g); continue; }
        pembaca = balasan.body!.getReader();
        potongan = await pembaca.read(); // selama belum ada isi, masih boleh diulang, pindah model, atau dijawab dengan pesan
      } catch {
        const lama = coba.signal.aborted && !signal.aborted;
        catat(habisWaktu || lama ? "habis-waktu" : signal.aborted ? "dibatalkan" : "tidak-tersambung");
        await gagal(lama ? { sebab: "lama" } : { sebab: "sibuk", ...(i === 0 ? { tunggu: JEDA_ULANG } : {}) });
        continue;
      } finally { clearTimeout(jamCoba); }
      res.set({ "Content-Type": "text/event-stream; charset=utf-8", "X-Accel-Buffering": "no" });
      let token = "";
      const aliran = async function* () {
        const dekode = new TextDecoder(); let teks = "";
        for (; !potongan.done; potongan = await pembaca.read()) { teks += dekode.decode(potongan.value, { stream: true }); yield potongan.value; }
        token = bacaAliran(teks, p.nama);
      };
      // Yang terputus di tengah sengaja diputus juga ke browser, supaya jawaban separuh tidak terlihat utuh.
      try { await pipeline(aliran, res); catat(balasan.status, token); }
      catch { catat(habisWaktu ? "habis-waktu" : "terputus"); }
      return;
    }
    if (signal.aborted && !habisWaktu) return;
    const satunya = (s: Gagal["sebab"]) => sebab.size === 1 && sebab.has(s);
    tolak(res, habisWaktu || satunya("lama") ? "lama" : satunya("besar") ? "besar" : sebab.has("sibuk") || sebab.has("lama") ? "sibuk" : "gagal");
  });
  ai.use((_req, res) => { tolak(res, "alamat"); });
  // Galat pembaca JSON membawa isi permintaannya, jadi jangan sampai ke pencatat galat di app.ts.
  ai.use(((err, _req, res, _next) => { if (res.headersSent) res.destroy(); else tolak(res, err?.status === 413 ? "besar" : err?.status < 500 ? "bentuk" : "gagal"); }) as express.ErrorRequestHandler);
  return ai;
}
