// Memasang asisten di panel Tanya yang ada di index.html. Buka dan tutup panelnya diurus src/tanya.ts.
import { isiKartu, kenaliBahaya } from "./agent/bahaya.js";

const SAPAAN = "Aku bisa mengecek catatan banjir dan peringatan hujan di satu desa atau kecamatan, atau memberi langkah siaga banjir. Tulis nama tempatnya.\n\nI can check flood records and rain warnings for one village or district, or give flood preparedness steps. Type the place name.";

const LAMBAT = "AI-nya sedang lambat, masih ditunggu. / The AI is slow, still waiting.";
const YAKIN = "Hapus semua kunci dan pengaturan AI yang tersimpan di browser ini, lalu pakai AI bawaan floodmark? Obrolan ini dimulai dari awal lagi.\n\nDelete every AI key and setup saved in this browser and use floodmark's built-in AI? This chat starts over.";

/** AI yang benar-benar dipakai obrolan ini, diambil dari runtime setelah siap: [Indonesia, Inggris]. */
export function namaAi(engine, namaPenyedia) {
  if (engine.publisherFundedLLM) return ["bawaan floodmark", "floodmark's built-in AI"];
  if (!engine.byokKey || engine.byokKey === "demo") return ["belum ada, kuncimu belum diisi", "none, your key is missing"];
  const nama = namaPenyedia(engine.top.llm.baseUrl);
  return [`${nama}, kuncimu sendiri`, `${nama}, your own key`];
}
/** Menghapus semua setup AI milik pengunjung dengan fungsi dari runtime. Hasilnya true kalau tidak ada yang tersisa. */
export function hapusKunci(byok) {
  for (const { id } of byok.loadByokStore().profiles) byok.deleteByokProfile(id);
  byok.saveTabByokSetup(null); // salinan di tab ini, termasuk kunci lepas dari versi lama
  return !byok.loadByokStore().profiles.length && !byok.loadTabByokSetup().key;
}
/** Memberi tahu kalau satu jawaban ditunggu lebih dari 15 detik, supaya tidak terlihat macet. */
function awasiLambat(batas = 15_000) {
  const bilah = document.querySelector("#agent-app .ns-inputbar"), info = document.createElement("p"); let jam;
  info.id = "ai-lambat"; info.setAttribute("role", "status"); bilah.before(info); // tepat di atas kolom tulis, supaya tetap terlihat saat panel digulir
  new MutationObserver(() => {
    clearTimeout(jam); info.textContent = "";
    if (bilah.dataset.turnActive === "true") jam = setTimeout(() => { info.textContent = LAMBAT; document.getElementById("ns-msgs").scrollTop += info.offsetHeight; }, batas);
  }).observe(bilah, { attributes: true, attributeFilter: ["data-turn-active"] });
}
/** Kartu darurat di atas kolom tulis. Muncul saat pesan dikirim, jadi tidak menunggu AI dan tetap ada kalau AI-nya mati. Pesannya tetap diteruskan. */
function awasiBahaya(EnterKey) {
  const bilah = document.querySelector("#agent-app .ns-inputbar"), kolom = document.getElementById("ns-input"), wadah = document.createElement("div");
  const buat = (nama, isi, ...anak) => { const e = Object.assign(document.createElement(nama), isi); e.append(...anak); return e; };
  wadah.id = "kartu-bahaya"; wadah.setAttribute("role", "alert"); bilah.before(wadah); // sudah ada sejak awal, supaya pembaca layar membacakan isinya begitu masuk
  const periksa = () => {
    const bahaya = kenaliBahaya(kolom.value);
    if (!bahaya) return;
    const k = isiKartu(bahaya), tutup = buat("button", { type: "button", textContent: "✕", ariaLabel: k.tutup });
    tutup.addEventListener("click", () => { wadah.replaceChildren(); kolom.focus(); });
    wadah.replaceChildren(buat("section", { lang: k.bahasa },
      buat("header", {}, buat("h3", { textContent: k.judul }), tutup),
      buat("p", { className: "telepon" }, ...k.telepon.map(([nomor, textContent]) => buat("a", { className: "tombol darurat", href: `tel:${nomor}`, textContent }))),
      buat("h4", { textContent: k.bagian }),
      buat("ol", {}, ...k.langkah.map(([judul, isi]) => buat("li", {}, buat("b", { textContent: `${judul}.` }), ` ${isi}`))),
      buat("p", {}, buat("a", { href: k.url, target: "_blank", rel: "noopener", textContent: k.sumber }))));
  };
  // Lebih dulu dari runtime, yang mengosongkan kolomnya begitu pesan terkirim.
  bilah.addEventListener("keydown", (e) => { if (e.target === kolom && EnterKey.sendsMessage(e)) periksa(); }, true);
  bilah.addEventListener("click", (e) => { if (e.target.closest("#ns-send")) periksa(); }, true);
}

export async function pasang() {
  const tulis = (teks) => { document.getElementById("assistant-status").textContent = teks; };
  try {
    // Dimuat di sini, supaya runtime yang hilang atau rusak tidak ikut merusak halaman.
    const [{ boot }, { randomUuid }, byok, { InUseLine }, { API_KEY_PROVIDERS }, { EnterKey }] = await Promise.all([
      import("./runtime/index.js"), import("./runtime/web-crypto.js"), import("./runtime/byok.js"), import("./runtime/in-use-line.js"), import("./runtime/ui.js"), import("./runtime/enter-key.js")]);
    // Browser tidak menyediakan ini di http biasa, misalnya saat HP membuka alamat Network. Tanpa ini runtime gagal menjalankan aksi.
    if (!crypto.randomUUID) crypto.randomUUID = () => randomUuid({ getRandomValues: (b) => crypto.getRandomValues(b) });
    const { engine } = await boot("#agent-app", { originUrl: new URL("./", import.meta.url).href, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", import.meta.url).href });
    document.getElementById("ns-input").setAttribute("aria-label", "Pertanyaanmu / Your question");
    awasiBahaya(EnterKey);
    const bawaan = engine.publisherFundedLLM; // false kalau pengunjung memakai kuncinya sendiri
    for (const p of document.querySelectorAll("#assistant [data-ai]")) p.hidden = (p.dataset.ai === "bawaan") !== bawaan;
    const [aktif, active] = namaAi(engine, (alamat) => InUseLine.providerLabel(alamat, API_KEY_PROVIDERS)), baris = document.getElementById("ai-aktif"), tombol = document.getElementById("ai-bawaan");
    baris.querySelector("b").textContent = `AI aktif: ${aktif}`; baris.querySelector("[lang]").textContent = `Active AI: ${active}`;
    baris.hidden = false; tombol.hidden = bawaan;
    // Tab floodmark lain ikut membuang salinan kuncinya. Obrolan yang sedang jalan di sana tidak diputus.
    const tabLain = globalThis.BroadcastChannel && new BroadcastChannel("floodmark-hapus-kunci");
    tabLain?.addEventListener("message", () => byok.saveTabByokSetup(null));
    tombol.addEventListener("click", () => {
      if (!confirm(YAKIN)) return;
      if (!hapusKunci(byok)) return tulis("Kuncinya tidak bisa dihapus. Hapus data situs ini lewat pengaturan browser. / The key could not be deleted. Clear this site's data in your browser settings.");
      tabLain?.postMessage("hapus"); location.reload();
    });
    awasiLambat();
    // Runtime menulis nama model dari floodmark.network.json, padahal AI bawaan memakai model yang diatur di server.
    if (bawaan) document.getElementById("ns-in-use").textContent = "Dipakai sekarang: AI bawaan floodmark, tidak perlu kunci. / In use: floodmark's built-in AI, no key needed.";
    else if (!engine.byokKey || engine.byokKey === "demo") return tulis("Isi dulu kunci dari penyedia AI di bawah ini. / First add a key from an AI provider below.");
    document.querySelector("#ns-msgs .ns-msg.bot").textContent = SAPAAN;
    tulis("");
  } catch (galat) {
    console.error("Tanya floodmark gagal dimuat", galat);
    tulis("Tanya floodmark gagal dimuat. Bagian lain tetap bisa dipakai. / The assistant could not load. The rest of the page still works.");
  }
}

// Menunggu halamannya selesai dulu, karena status banjir lebih penting. Di Node hanya diimpor untuk tes.
if (typeof window !== "undefined") {
  if (document.readyState === "complete") pasang(); else addEventListener("load", pasang, { once: true });
}
