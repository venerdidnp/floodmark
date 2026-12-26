// Penyedia AI diganti server tiruan, jadi tes ini tidak butuh kunci dan tidak memakai jatah.
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer, request, type IncomingHttpHeaders, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, beforeEach, test, type TestContext } from "node:test";
import { setTimeout as jeda } from "node:timers/promises";
import express from "express";
import { perantaraAi } from "../src/ai.js";
import { app } from "../src/app.js";

const KUNCI = "kunci-rahasia-uji-123", ISI_GALAT = "rincian galat penyedia";
type Panggilan = { headers: IncomingHttpHeaders; isi: any; putus: boolean; alamat: string };
let panggilan: Panggilan[] = [], jawab: (res: ServerResponse, p: Panggilan) => void, log: string[] = [];
const penyedia = createServer(async (req, res) => {
  let teks = ""; for await (const c of req) teks += c;
  const p = { headers: req.headers, isi: JSON.parse(teks), putus: false, alamat: String(req.headers["x-tujuan"] ?? req.url) }; panggilan.push(p);
  res.on("close", () => { p.putus = !res.writableFinished; });
  jawab(res, p);
}).listen(0);
await once(penyedia, "listening");
const potong = (delta: object) => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`;
const lancar = (res: ServerResponse, ...delta: object[]) => { res.writeHead(200, { "Content-Type": "text/event-stream", "X-Penyedia": "rahasia" }); for (const d of delta) res.write(potong(d)); res.end("data: [DONE]\n\n"); };
const galat = (res: ServerResponse, status: number, header = {}, isi: object = {}) => { res.writeHead(status, { "Content-Type": "application/json", ...header }); res.end(JSON.stringify({ error: { message: ISI_GALAT, ...isi }, kunci: KUNCI })); };
const port = (s: { address(): unknown }) => (s.address() as AddressInfo).port;

const server: ReturnType<express.Express["listen"]>[] = [], asli = { ...process.env };
const GROQ = "https://api.groq.com/openai/v1", GOOGLE = "https://generativelanguage.googleapis.com/v1beta/openai";
/** Alamat Groq dan Google dibelokkan ke penyedia tiruan, jadi tidak ada yang benar-benar terkirim ke sana. */
function belokkan(t: TestContext) {
  const asliFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", ((url: string, init: RequestInit) => url.startsWith("https://") ? asliFetch(`http://127.0.0.1:${port(penyedia)}/`, { ...init, headers: { ...init.headers as Record<string, string>, "X-Tujuan": url } }) : asliFetch(url, init)) as typeof fetch);
}
/** Tiap tes memakai perantara baru, jadi hitungan batasnya mulai dari nol. */
async function pasang(atur: Record<string, string> = {}, opsi = {}) {
  for (const nama of Object.keys(process.env)) if (/^AI2?_/.test(nama)) delete process.env[nama];
  Object.assign(process.env, { AI_KEY: KUNCI, AI_URL: `http://127.0.0.1:${port(penyedia)}/v1/`, AI_MODEL: "utama", AI_MODEL_CADANGAN: "cadangan-1, cadangan-2", AI_BATAS_HARIAN: "300" }, atur);
  const web = express().set("trust proxy", "loopback"); web.use("/api/ai/v1", perantaraAi(opsi));
  const s = web.listen(0); server.push(s); await once(s, "listening");
  const dasar = `http://127.0.0.1:${port(s)}/api/ai/v1`;
  return (isi: unknown = { messages: [{ role: "user", content: "isi percakapan rahasia" }] }, headers: Record<string, string> = {}, jalur = "/chat/completions", init: RequestInit = {}) =>
    fetch(dasar + jalur, { method: "POST", headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin", ...headers }, body: typeof isi === "string" ? isi : JSON.stringify(isi), ...init });
}
async function galatRapi(r: Response, status: number, isi: RegExp) {
  const teks = await r.text();
  assert.equal(r.status, status, teks);
  assert.match(r.headers.get("content-type") ?? "", /^text\/plain/);
  assert.match(teks, isi); assert.match(teks, / \/ [A-Z]/); assert.ok(teks.length <= 300, "obrolan memotong pesan di 300 huruf");
  assert.ok(!teks.includes(ISI_GALAT) && !teks.includes(KUNCI));
}
const consoleLog = console.log, consoleError = console.error;
const model = () => panggilan.map((p) => p.isi.model as string);
beforeEach(() => { panggilan = []; log = []; jawab = (res) => lancar(res, { content: "Halo" }); console.log = console.error = (...a) => { log.push(a.join(" ")); }; });
afterEach(() => { console.log = consoleLog; console.error = consoleError; assert.doesNotMatch(log.join("\n").replaceAll(`AI 127.0.0.1:${port(penyedia)} `, ""), /rahasia|127\.0\.0\.1|10\.0\.0|rincian/); });
after(() => { penyedia.close(); penyedia.closeAllConnections(); for (const s of server) { s.close(); s.closeAllConnections(); } process.env = asli; });

test("kunci ditambahkan di server, model dan field lain dari browser diabaikan, dan stream-nya utuh", async () => {
  const minta = await pasang(), messages = [{ role: "user", content: "hai" }], tools = [{ type: "function", function: { name: "cek", parameters: { type: "object" } } }];
  jawab = (res) => lancar(res, { content: "Banjir " }, { content: "é 🌧" });
  const r = await minta({ model: "mahal", messages, tools, stream: false, max_tokens: 999_999, temperature: 2, user: "x", n: 1 }, { Authorization: "Bearer kunci-pengunjung", Cookie: "sesi=1" });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type")!, /^text\/event-stream/);
  assert.equal(await r.text(), potong({ content: "Banjir " }) + potong({ content: "é 🌧" }) + "data: [DONE]\n\n");
  assert.deepEqual(panggilan[0]!.isi, { model: "utama", messages, tools, tool_choice: "auto", stream: true, max_tokens: 8192 });
  assert.equal(panggilan[0]!.headers.authorization, `Bearer ${KUNCI}`);
  assert.equal(panggilan[0]!.headers.cookie, undefined);
  assert.ok(!JSON.stringify([...r.headers]).includes("rahasia"), "header penyedia ikut terkirim");
  assert.equal(r.headers.get("access-control-allow-origin"), null);
  await jeda(20);
  assert.match(log.join("\n"), /^\S+Z AI 127\.0\.0\.1:\d+ utama 200 \d+ ms$/);
});
test("potongan dikirim saat datang, tidak ditunggu sampai selesai", async () => {
  let lanjut = () => {};
  jawab = (res) => { res.writeHead(200); res.write(potong({ content: "satu" })); lanjut = () => res.end(potong({ content: "dua" })); };
  const pembaca = (await (await pasang())()).body!.getReader();
  assert.match(new TextDecoder().decode((await pembaca.read()).value), /satu/);
  lanjut();
  assert.match(new TextDecoder().decode((await pembaca.read()).value), /dua/);
});
test("penyedia sibuk: diulang sekali, lalu pindah ke cadangan berurutan", async () => {
  const minta = await pasang();
  jawab = (res, p) => p.isi.model === "cadangan-2" ? lancar(res, { content: "ok" }) : galat(res, p.isi.model === "utama" ? 503 : 429);
  assert.match(await (await minta()).text(), /ok/);
  assert.deepEqual(panggilan.map((p) => p.isi.model), ["utama", "utama", "cadangan-1", "cadangan-2"]);
  jawab = (res) => galat(res, 500);
  await galatRapi(await minta(), 503, /AI sedang ramai/);
});
test("kunci atau permintaan yang ditolak tidak diulang, dan isi galatnya tidak diteruskan", async () => {
  const minta = await pasang();
  for (const status of [400, 401, 403]) { panggilan = []; jawab = (res) => galat(res, status); await galatRapi(await minta(), 502, /AI bawaan sedang bermasalah/); assert.equal(panggilan.length, 1); }
  // 404 berarti nama modelnya salah atau sudah dihapus, jadi model lain masih bisa dicoba.
  panggilan = []; jawab = (res, p) => p.isi.model === "utama" ? galat(res, 404) : lancar(res, { content: "ok" });
  assert.match(await (await minta()).text(), /ok/);
  assert.deepEqual(model(), ["utama", "cadangan-1"]);
});
test("penyedia kedua dipakai setelah yang pertama gagal, dengan kunci dan pengaturannya sendiri", async (t) => {
  belokkan(t);
  const minta = await pasang({ AI_URL: GOOGLE, AI_MODEL: "gemini-3.8-flash", AI_MODEL_CADANGAN: "gemini-3.6-flash", AI2_KEY: "kunci-rahasia-kedua", AI2_URL: GROQ, AI2_MODEL: "openai/gpt-oss-120b", AI2_MODEL_CADANGAN: "", AI2_MAKS_TOKEN: "1200" });
  for (const [status, urutan] of [[503, ["gemini-3.8-flash", "gemini-3.8-flash", "gemini-3.6-flash"]], [401, ["gemini-3.8-flash"]]] as const) {
    panggilan = []; jawab = (res, p) => p.alamat.startsWith(GOOGLE) ? galat(res, status) : lancar(res, { content: "ok" });
    assert.match(await (await minta()).text(), /ok/);
    assert.deepEqual(model(), [...urutan, "openai/gpt-oss-120b"]);
    assert.deepEqual(panggilan.map((p) => p.headers.authorization), [...urutan.map(() => `Bearer ${KUNCI}`), "Bearer kunci-rahasia-kedua"]);
    assert.deepEqual([panggilan[0]!.isi.max_tokens, panggilan.at(-1)!.isi.max_tokens, panggilan[0]!.isi.reasoning_effort, panggilan.at(-1)!.isi.reasoning_effort], [8192, 1200, undefined, "medium"]);
  }
  // Hanya yang kedua yang punya kunci.
  panggilan = []; jawab = (res) => lancar(res, { content: "ok" });
  await (await (await pasang({ AI_KEY: "", AI2_KEY: "kunci-rahasia-kedua", AI2_URL: GROQ, AI2_MODEL: "satu" }))()).text();
  assert.deepEqual(model(), ["satu"]);
});
test("usaha berpikir dan suhu: ada bawaannya untuk gpt-oss, dan untuk model lain hanya kalau diisi dan didukung", async (t) => {
  belokkan(t);
  const kirim = async (atur: Record<string, string>) => { panggilan = []; jawab = (res) => lancar(res, { content: "ok" }); await (await (await pasang({ AI_MODEL_CADANGAN: "", ...atur }))()).text(); const { reasoning_effort, temperature } = panggilan[0]!.isi; return [reasoning_effort, temperature]; };
  const OSS = { AI_URL: GROQ, AI_MODEL: "openai/gpt-oss-120b" }, QWEN = { AI_URL: GROQ, AI_MODEL: "qwen/qwen3.8-27b" }, GEMINI = { AI_URL: GOOGLE, AI_MODEL: "gemini-3.8-flash" }, isi = (AI_BERPIKIR: string, AI_SUHU: string) => ({ AI_BERPIKIR, AI_SUHU });
  for (const [atur, hasil] of [[OSS, ["medium", 0.2]], [{ ...OSS, ...isi("", "") }, ["medium", 0.2]], [{ ...OSS, ...isi("high", "0") }, ["high", 0]], [{ ...OSS, ...isi("low", "0,5") }, ["low", 0.5]], [{ ...OSS, ...isi("none", "panas") }, ["medium", 0.2]], [{ ...OSS, ...isi("medium", "3") }, ["medium", 0.2]],
    [QWEN, [undefined, undefined]], [{ ...QWEN, ...isi("none", "0.7") }, ["none", 0.7]], [{ ...QWEN, AI_MODEL: "qwen/qwen3-32b", ...isi("medium", "") }, [undefined, undefined]], [{ ...QWEN, AI_MODEL: "llama-lain", ...isi("medium", "0.3") }, [undefined, 0.3]],
    [GEMINI, [undefined, undefined]], [{ ...GEMINI, ...isi("low", "0.2") }, ["low", undefined]], [{ ...GEMINI, ...isi("none", "0.2") }, [undefined, undefined]], [{ AI_MODEL: "model-lain" }, [undefined, undefined]], [{ AI_MODEL: "model-lain", ...isi("tinggi", "1.5") }, ["tinggi", 1.5]]] as const) assert.deepEqual(await kirim(atur), hasil, JSON.stringify(atur));
  // Penyedia kedua punya pengaturannya sendiri.
  const minta = await pasang({ ...OSS, AI_MODEL_CADANGAN: "", ...isi("high", "1"), AI2_KEY: "k", AI2_URL: GROQ, AI2_MODEL: "openai/gpt-oss-20b", AI2_MODEL_CADANGAN: "", AI2_BERPIKIR: "low", AI2_SUHU: "0.4" });
  panggilan = []; jawab = (res, p) => p.isi.model.endsWith("120b") ? galat(res, 413) : lancar(res, { content: "ok" }); await (await minta()).text();
  assert.deepEqual(panggilan.map((p) => [p.isi.reasoning_effort, p.isi.temperature]), [["high", 1], ["low", 0.4]]);
});
test("nilai bawaan sama dengan contoh di .env.example, dan .env lama tanpa AI_MAKS_TOKEN tetap jalan", async (t) => {
  belokkan(t);
  const contoh = (await readFile(new URL("../.env.example", import.meta.url), "utf8")).split("\n\n").filter((b) => /^# Contoh/.test(b)).map((b) => Object.fromEntries([...b.matchAll(/^# (AI_\w+)=(.*)$/gm)].map(([, k, v]) => [k, v])));
  assert.deepEqual(contoh.map((c) => c.AI_URL), [GROQ, GOOGLE]);
  jawab = (res) => galat(res, 429, { "Retry-After": "60" });
  for (const c of contoh) {
    const minta = await pasang({ AI_URL: c.AI_URL! }); delete process.env.AI_MODEL; delete process.env.AI_MODEL_CADANGAN;
    panggilan = []; await galatRapi(await minta(), 503, /AI sedang ramai/);
    assert.deepEqual(model(), [c.AI_MODEL, ...c.AI_MODEL_CADANGAN!.split(",")]);
    assert.ok(panggilan.every((p) => p.alamat === `${c.AI_URL}/chat/completions` && String(p.isi.max_tokens) === c.AI_MAKS_TOKEN && p.isi.stream_options.include_usage));
    // Bawaan gpt-oss di contoh sama dengan yang dipakai kalau barisnya tidak ada.
    if (c.AI_BERPIKIR) assert.deepEqual([panggilan[0]!.isi.reasoning_effort, String(panggilan[0]!.isi.temperature)], [c.AI_BERPIKIR, c.AI_SUHU]);
  }
  for (const [isi, hasil] of [["500", 500], ["99999", 8192], ["", 8192], ["abc", 8192]] as const) { const minta = await pasang({ AI_MAKS_TOKEN: isi }); panggilan = []; await (await minta()).text(); assert.equal(panggilan[0]!.isi.max_tokens, hasil, isi); }
});
test("429: Retry-After yang sebentar ditunggu sekali, yang lama langsung pindah model", async () => {
  const minta = await pasang();
  jawab = (res, p) => p.isi.model === "utama" ? galat(res, 429, { "Retry-After": "0.3" }) : lancar(res, { content: "ok" });
  const mulai = Date.now(); assert.match(await (await minta()).text(), /ok/);
  assert.ok(Date.now() - mulai >= 300); assert.deepEqual(model(), ["utama", "utama", "cadangan-1"]);
  for (const nanti of ["9", new Date(Date.now() + 60_000).toUTCString(), "entah"]) {
    panggilan = []; jawab = (res, p) => p.isi.model === "utama" ? galat(res, 429, { "Retry-After": nanti }) : lancar(res, { content: "ok" });
    assert.match(await (await minta()).text(), /ok/); assert.deepEqual(model(), ["utama", "cadangan-1"], nanti);
  }
});
test("permintaan melebihi jatah token: pindah model, dan kalau semuanya menolak pengunjung diminta memulai obrolan baru", async () => {
  const minta = await pasang();
  for (const [status, isi] of [[413, {}], [400, { message: "Please reduce the length of the messages" }], [400, { code: "context_length_exceeded" }], [400, { message: "The input token count exceeds the maximum" }]] as const) {
    panggilan = []; jawab = (res, p) => p.isi.model === "utama" ? galat(res, status, {}, isi) : lancar(res, { content: "ok" });
    assert.match(await (await minta()).text(), /ok/); assert.deepEqual(model(), ["utama", "cadangan-1"], JSON.stringify(isi));
  }
  panggilan = []; jawab = (res) => galat(res, 413);
  await galatRapi(await minta(), 413, /terlalu panjang/); assert.equal(panggilan.length, 3);
});
test("Groq: tool call yang salah tulis diulang", async () => {
  jawab = (res) => panggilan.length > 1 ? lancar(res, { content: "ok" }) : galat(res, 400, {}, { failed_generation: "rahasia" });
  assert.match(await (await (await pasang())()).text(), /ok/);
  assert.deepEqual(model(), ["utama", "utama"]);
});
test("model yang diam ditinggalkan, lanjutannya langsung ke model yang menjawab, dan total waktunya dibatasi", async () => {
  const alat = { index: 0, id: "c9", type: "function", function: { name: "cek", arguments: "{}" } }, minta = await pasang({}, { batasCoba: 60, batasWaktu: 1000 });
  jawab = (res, p) => { if (p.isi.model !== "utama") lancar(res, { tool_calls: [alat] }); };
  await (await minta()).text(); assert.deepEqual(model(), ["utama", "cadangan-1"]); assert.equal(panggilan[0]!.putus, true);
  panggilan = []; await (await minta({ messages: [{ role: "user", content: "hai" }, { role: "assistant", content: null, tool_calls: [alat] }, { role: "tool", tool_call_id: "c9", content: "{}" }] })).text();
  assert.deepEqual(model(), ["cadangan-1"]);
  // Setelah balasan pertama datang, stream yang panjang tidak diputus oleh batas per model.
  jawab = (res) => { res.writeHead(200); res.write(potong({ content: "awal" })); setTimeout(() => res.end(potong({ content: "akhir" })), 150); };
  assert.match(await (await minta()).text(), /akhir/);
  panggilan = []; jawab = () => {}; await galatRapi(await minta(), 504, /terlalu lama/); assert.equal(panggilan.length, 3);
});
test("log mencatat host dan jumlah token kalau penyedia mengirimnya", async (t) => {
  belokkan(t);
  for (const [url, usage] of [[GROQ, { x_groq: { usage: { prompt_tokens: 900, completion_tokens: 40 } } }], [GOOGLE, { choices: [], usage: { prompt_tokens: 900, completion_tokens: 40 } }]] as const) {
    log = []; jawab = (res) => { res.writeHead(200); res.write(potong({ content: "rahasia" })); res.end(`data: ${JSON.stringify(usage)}\n\ndata: [DONE]\n\n`); };
    await (await (await pasang({ AI_URL: url }))()).text(); await jeda(20);
    assert.match(log.join("\n"), new RegExp(`^\\S+Z AI ${new URL(url).host} utama 200 \\d+ ms token 900\\+40$`));
  }
});
test("jawaban yang terpotong oleh batas token tercatat di log", async () => {
  for (const [alasan, akhir] of [["length", " TERPOTONG"], ["stop", ""]] as const) {
    log = []; jawab = (res) => { res.writeHead(200); res.write(potong({ content: 'rahasia "finish_reason":"length"' })); res.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: alasan }], usage: { prompt_tokens: 9, completion_tokens: 1500 } })}\n\ndata: [DONE]\n\n`); };
    await (await (await pasang())()).text(); await jeda(20);
    assert.match(log.join("\n"), new RegExp(`utama 200 \\d+ ms token 9\\+1500${akhir}$`));
  }
});
test("setelah stream dimulai tidak diulang, dan putusnya sampai ke browser", async () => {
  jawab = (res) => { res.writeHead(200); res.write(potong({ content: "separuh" })); setTimeout(() => res.destroy(), 30); };
  await assert.rejects((await (await pasang())()).text());
  assert.equal(panggilan.length, 1);
});
test("tanda Gemini hanya dikirim ke Google, dan tool call buatan model lain diberi nilai pengganti", async (t) => {
  belokkan(t);
  const minta = await pasang({ AI_URL: GOOGLE, AI2_KEY: "k", AI2_URL: GROQ, AI2_MODEL: "groq-1" }), alat = { index: 0, id: "c1", type: "function", function: { name: "cek", arguments: "{}" }, extra_content: { google: { thought_signature: "tanda+/=" } } };
  const lanjutan = { messages: [{ role: "user", content: "hai" }, { role: "assistant", content: "", tool_calls: [alat] }, { role: "tool", tool_call_id: "c1", content: "{}" }] };
  jawab = (res, p) => p.isi.model === "utama" ? galat(res, 503) : lancar(res, { tool_calls: [alat] });
  await (await minta()).text();
  panggilan = []; jawab = (res) => lancar(res, { content: "ok" });
  await (await minta(lanjutan)).text();
  assert.deepEqual(panggilan.map((p) => p.isi.model), ["cadangan-1"]);
  assert.deepEqual(panggilan[0]!.isi.messages, lanjutan.messages);
  // Model itu ikut sibuk: model lain menerima nilai pengganti, bukan tanda milik model lain.
  panggilan = []; jawab = (res, p) => p.isi.model === "cadangan-1" ? galat(res, 503) : lancar(res, { content: "ok" });
  await (await minta(lanjutan)).text();
  assert.deepEqual(panggilan.map((p) => [p.isi.model, p.isi.messages[1].tool_calls[0].extra_content.google.thought_signature]), [["cadangan-1", "tanda+/="], ["cadangan-1", "tanda+/="], ["utama", "skip_thought_signature_validator"]]);
  // Semua model Google sibuk: Groq menerima tool call yang sama tanpa field milik Gemini.
  panggilan = []; jawab = (res, p) => p.alamat.startsWith(GOOGLE) ? galat(res, 503) : lancar(res, { content: "ok" });
  await (await minta(lanjutan)).text();
  const { extra_content: _, ...polos } = alat;
  assert.deepEqual([model().at(-1), panggilan.at(-1)!.isi.messages[1].tool_calls], ["groq-1", [polos]]);
  // Tool call buatan Groq tidak punya tanda, jadi Google diberi nilai pengganti.
  const milikGroq = { ...polos, id: "g1" }; jawab = (res, p) => p.alamat.startsWith(GOOGLE) ? galat(res, 503) : lancar(res, { tool_calls: [milikGroq] });
  await (await minta()).text();
  panggilan = []; jawab = (res, p) => p.isi.model === "groq-1" ? galat(res, 413) : lancar(res, { content: "ok" });
  await (await minta({ messages: [lanjutan.messages[0], { role: "assistant", content: null, tool_calls: [milikGroq] }, { role: "tool", tool_call_id: "g1", content: "{}" }] })).text();
  assert.deepEqual(model(), ["groq-1", "utama"]);
  assert.deepEqual(panggilan.map((p) => p.isi.messages[1].tool_calls[0].extra_content), [undefined, { google: { thought_signature: "skip_thought_signature_validator" } }]);
  // Pertanyaan baru kembali ke model utama.
  panggilan = []; await (await minta({ messages: [...lanjutan.messages, { role: "assistant", content: "ok" }, { role: "user", content: "lagi" }] })).text();
  assert.equal(panggilan[0]!.isi.model, "utama");
});
test("pengunjung menutup halaman: panggilan ke penyedia dibatalkan", async () => {
  jawab = (res) => { res.writeHead(200); res.write(potong({ content: "a" })); };
  const batal = new AbortController(), r = await (await pasang())(undefined, {}, undefined, { signal: batal.signal });
  await r.body!.getReader().read(); batal.abort();
  for (let i = 0; i < 50 && !panggilan[0]!.putus; i++) await jeda(10);
  assert.equal(panggilan[0]!.putus, true);
});
test("penyedia yang diam terlalu lama dijawab 504", async () => {
  jawab = () => {}; const minta = await pasang({}, { batasWaktu: 80 });
  await galatRapi(await minta(), 504, /terlalu lama/);
  jawab = (res) => { res.writeHead(200); res.flushHeaders(); };
  await galatRapi(await minta(), 504, /terlalu lama/);
  assert.equal(panggilan.length, 2);
});
test("hanya halaman floodmark sendiri yang diterima", async () => {
  const minta = await pasang();
  for (const situs of ["cross-site", "same-site", "none"]) await galatRapi(await minta(undefined, { "Sec-Fetch-Site": situs }), 403, /halaman floodmark/);
  // Browser di http biasa tidak mengirim Sec-Fetch-Site, jadi Origin dicocokkan dengan Host. fetch() bawaan Node selalu mengisinya sendiri.
  const lewat = (headers: Record<string, string>) => new Promise<number>((ok) => { request(`http://127.0.0.1:${port(server.at(-1)!)}/api/ai/v1/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json", Host: "192.168.1.5:5173", ...headers } }, (r) => { r.resume(); ok(r.statusCode!); }).end('{"messages":[{}]}'); });
  assert.deepEqual([await lewat({ Origin: "http://192.168.1.5:5173" }), await lewat({ Origin: "https://web-lain.example" }), await lewat({ Origin: "null" }), await lewat({})], [200, 403, 403, 403]);
  assert.equal(panggilan.length, 1);
});
test("30 panggilan per 10 menit per IP", async (t) => {
  const minta = await pasang(), dari = (ip: string) => minta(undefined, { "X-Forwarded-For": ip });
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  for (let i = 0; i < 30; i++) assert.equal((await dari("10.0.0.1")).status, 200);
  await galatRapi(await dari("10.0.0.1"), 429, /waktu singkat/);
  assert.equal((await dari("10.0.0.2")).status, 200);
  t.mock.timers.tick(10 * 60_000 + 1);
  assert.equal((await dari("10.0.0.1")).status, 200);
});
test("batas harian untuk seluruh server, percobaan ulang ikut dihitung, dan mulai lagi tengah malam WIB", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-25T23:59:00+07:00") });
  const minta = await pasang({ AI_BATAS_HARIAN: "3" });
  jawab = (res, p) => p.isi.model === "cadangan-1" ? lancar(res, { content: "ok" }) : galat(res, 503);
  assert.equal((await minta()).status, 200);
  await galatRapi(await minta(), 429, /^Jatah tanya hari ini habis\. Coba lagi besok/);
  assert.equal(panggilan.length, 3);
  t.mock.timers.tick(60_000);
  assert.equal((await minta()).status, 200);
  for (const [isi, jumlah] of [["0", 0], ["bukan angka", 1], ["", 1]] as const) { panggilan = []; jawab = (res) => lancar(res, { content: "ok" }); await (await (await pasang({ AI_BATAS_HARIAN: isi }))()).text(); assert.equal(panggilan.length, jumlah, isi); }
});
test("permintaan yang terlalu besar atau salah bentuk ditolak sebelum memakai jatah", async () => {
  const minta = await pasang(), messages = [{ role: "user", content: "hai" }];
  await galatRapi(await minta({ messages: [{ role: "user", content: "rahasia".repeat(30_000) }] }), 413, /terlalu panjang/);
  for (const isi of ["{rahasia", "[]", {}, { messages: [] }, { messages: "hai" }, { messages, tools: "x" }, { messages, n: 2 }]) await galatRapi(await minta(isi), 400, /tidak bisa dibaca/);
  await galatRapi(await minta({ messages }, {}, "/models"), 404, /tidak ada/);
  assert.equal(panggilan.length, 0);
});
test("AI_KEY kosong: 503 dengan saran memakai kunci sendiri, dan API lain tetap jalan", async () => {
  await galatRapi(await (await pasang({ AI_KEY: " " }))(), 503, /belum aktif.*kuncimu sendiri/);
  const s = app.listen(0); server.push(s); await once(s, "listening");
  await galatRapi(await fetch(`http://127.0.0.1:${port(s)}/api/ai/v1/chat/completions`, { method: "POST", headers: { "Sec-Fetch-Site": "same-origin" } }), 503, /belum aktif/);
  assert.equal((await fetch(`http://127.0.0.1:${port(s)}/api/kejadian/35.15.06.2010`)).status, 200);
  assert.equal(panggilan.length, 0);
});
