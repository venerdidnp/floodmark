// Perantara ke penyedia AI, supaya pengunjung bisa bertanya tanpa kunci. Kuncinya ditambahkan di sini dan tidak pernah sampai ke browser.
import { pipeline } from "node:stream/promises";
import { setTimeout as jeda } from "node:timers/promises";
import express from "express";

const PER_IP = 30, JENDELA = 10 * 60_000, UKURAN = 200 * 1024, JEDA_ULANG = 500;
// Kuota gpt-oss di Groq 8.000 token per menit. Dibuat jauh di bawah itu, supaya tetap muat kalau jatah jawaban ikut dihitung.
const MAKS_TOKEN = 2048;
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

/** Dibaca tiap permintaan. Selain AI_KEY, yang kosong memakai nilai yang sama dengan .env.example. */
function pengaturan() {
  const { AI_KEY, AI_URL, AI_MODEL, AI_MODEL_CADANGAN, AI_BATAS_HARIAN } = process.env, batas = Number(AI_BATAS_HARIAN?.trim() || 300);
  return {
    kunci: AI_KEY?.trim() ?? "",
    url: (AI_URL?.trim() || "https://api.groq.com/openai/v1").replace(/\/+$/, ""),
    model: [...new Set([AI_MODEL?.trim() || "openai/gpt-oss-120b", ...(AI_MODEL_CADANGAN ?? "openai/gpt-oss-20b").split(",").map((m) => m.trim()).filter(Boolean)])],
    batas: Number.isFinite(batas) ? batas : 300,
  };
}

/** Permintaan dari web lain ditolak. Skrip di luar browser bisa memalsukan ini, jadi batas pemakaian tetap perlu. */
function asalSendiri(req: express.Request) {
  const situs = req.get("Sec-Fetch-Site");
  if (situs) return situs === "same-origin";
  try { return new URL(req.get("Origin") ?? "").host === req.host; } catch { return false; } // browser tidak mengirim Sec-Fetch-Site di http biasa
}

// Hanya terpakai kalau AI_URL diarahkan ke Gemini. Gemini menandatangani tool call dan menolak panggilan berikutnya kalau tandanya hilang. Tanda dari model lain belum tentu
// diterima, jadi pertanyaan yang sama dilanjutkan model yang sama. Kalau terpaksa pindah, dipakai nilai pengganti resmi dari Google:
// https://ai.google.dev/gemini-api/docs/thought-signatures
const PENGGANTI = "skip_thought_signature_validator";
type Panggilan = { extra_content?: { google?: { thought_signature?: string } } };
type Pesan = { role?: string; tool_calls?: Panggilan[] };
const tanda = (p: Panggilan) => p?.extra_content?.google?.thought_signature;

export function perantaraAi({ batasWaktu = 60_000 } = {}) {
  // Semua hitungan hanya di memori, jadi mulai dari nol lagi kalau server dinyalakan ulang.
  const kunjungan = new Map<string, number[]>(), pembuat = new Map<string, string>();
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
  function catatTanda(aliran: string, model: string) {
    for (const baris of aliran.split("\n")) {
      if (!baris.includes("thought_signature")) continue;
      try { for (const p of JSON.parse(baris.replace(/^data:/, "")).choices[0].delta.tool_calls ?? []) { const t = tanda(p); if (t) pembuat.set(t, model); } } catch { /* bukan potongan tool call */ }
    }
    for (const t of pembuat.keys()) { if (pembuat.size <= 500) break; pembuat.delete(t); }
  }
  function urutanModel(model: string[], pesan: Pesan[]) {
    const akhir = pesan.at(-1)?.role === "tool" ? pesan.flatMap((p) => p?.tool_calls ?? []).map(tanda).filter((t) => t !== undefined).at(-1) : undefined;
    const asal = akhir && pembuat.get(akhir), utama = asal && model.includes(asal) ? asal : model[0]!;
    return [utama, utama, ...model.filter((m) => m !== utama)];
  }
  const untukModel = (pesan: Pesan[], model: string) => pesan.map((p) => !Array.isArray(p?.tool_calls) ? p : { ...p, tool_calls: p.tool_calls.map((c) => {
    const asal = pembuat.get(tanda(c) ?? "");
    return !asal || asal === model ? c : { ...c, extra_content: { ...c.extra_content, google: { ...c.extra_content!.google, thought_signature: PENGGANTI } } };
  }) });

  const ai = express.Router();
  ai.post("/chat/completions", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!asalSendiri(req)) tolak(res, "asal"); else if (!pengaturan().kunci) tolak(res, "mati"); else if (!bolehIp(req.ip ?? "")) tolak(res, "sering"); else next();
  }, express.json({ limit: UKURAN }), async (req, res) => {
    const { messages, tools = [], n = 1 } = req.body ?? {};
    if (!Array.isArray(messages) || !messages.length || !Array.isArray(tools) || n !== 1) return tolak(res, "bentuk");
    const { kunci, url, model, batas } = pengaturan(), batal = new AbortController(), { signal } = batal;
    let habisWaktu = false;
    const jam = setTimeout(() => { habisWaktu = true; batal.abort(); }, batasWaktu);
    res.on("close", () => { clearTimeout(jam); batal.abort(); });

    for (const [i, nama] of urutanModel(model, messages).entries()) {
      if (i === 1) await jeda(JEDA_ULANG, undefined, { signal }).catch(() => {});
      if (signal.aborted) break;
      if (!ambilJatah(batas)) return tolak(res, "habis");
      const mulai = Date.now();
      // Hanya ini yang dicatat. Isi percakapan, IP, kunci, dan pesan galat penyedia jangan pernah masuk log.
      const catat = (status: number | string) => console.log(`${new Date().toISOString()} AI ${nama} ${status} ${Date.now() - mulai} ms`);
      let balasan: Response, pembaca: ReadableStreamDefaultReader<Uint8Array>, potongan: Awaited<ReturnType<typeof pembaca.read>>;
      try {
        balasan = await fetch(`${url}/chat/completions`, {
          method: "POST", signal, redirect: "error", headers: { "Content-Type": "application/json", Authorization: `Bearer ${kunci}` },
          body: JSON.stringify({ model: nama, messages: untukModel(messages, nama), ...(tools.length ? { tools, tool_choice: "auto" } : {}), stream: true, max_tokens: MAKS_TOKEN,
            ...(nama.includes("gpt-oss") ? { reasoning_effort: "low" } : {}) }), // berpikir singkat, supaya hemat kuota
        });
        if (!balasan.ok) {
          // Groq menjawab 400 kalau modelnya salah menulis tool call, dan itu boleh diulang. Isi galatnya hanya dicocokkan di sini.
          const salahTulis = balasan.status === 400 && (await balasan.text()).includes('"failed_generation"');
          catat(balasan.status);
          if (!balasan.bodyUsed) balasan.body?.cancel().catch(() => {});
          if (salahTulis || SEMENTARA.has(balasan.status)) continue;
          return tolak(res, balasan.status === 413 ? "besar" : "gagal");
        }
        pembaca = balasan.body!.getReader();
        potongan = await pembaca.read(); // selama belum ada isi, masih boleh diulang atau dijawab dengan pesan
      } catch { catat(habisWaktu ? "habis-waktu" : signal.aborted ? "dibatalkan" : "tidak-tersambung"); continue; }
      res.set({ "Content-Type": "text/event-stream; charset=utf-8", "X-Accel-Buffering": "no" });
      const aliran = async function* () {
        const dekode = new TextDecoder(); let teks = "";
        for (; !potongan.done; potongan = await pembaca.read()) { teks += dekode.decode(potongan.value, { stream: true }); yield potongan.value; }
        catatTanda(teks, nama);
      };
      // Yang terputus di tengah sengaja diputus juga ke browser, supaya jawaban separuh tidak terlihat utuh.
      try { await pipeline(aliran, res); catat(balasan.status); }
      catch { catat(habisWaktu ? "habis-waktu" : "terputus"); }
      return;
    }
    if (habisWaktu) tolak(res, "lama"); else if (!signal.aborted) tolak(res, "sibuk");
  });
  ai.use((_req, res) => { tolak(res, "alamat"); });
  // Galat pembaca JSON membawa isi permintaannya, jadi jangan sampai ke pencatat galat di app.ts.
  ai.use(((err, _req, res, _next) => { if (res.headersSent) res.destroy(); else tolak(res, err?.status === 413 ? "besar" : err?.status < 500 ? "bentuk" : "gagal"); }) as express.ErrorRequestHandler);
  return ai;
}
