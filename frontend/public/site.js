// Memasang asisten di panel Tanya yang ada di index.html. Buka dan tutup panelnya diurus src/tanya.ts.
const SAPAAN = "Aku bisa mengecek catatan banjir dan peringatan hujan di satu desa atau kecamatan, atau memberi langkah siaga banjir. Tulis nama tempatnya.\n\nI can check flood records and rain warnings for one village or district, or give flood preparedness steps. Type the place name.";

export async function pasang() {
  const tulis = (teks) => { document.getElementById("assistant-status").textContent = teks; };
  try {
    // Dimuat di sini, supaya runtime yang hilang atau rusak tidak ikut merusak halaman.
    const { boot } = await import("./runtime/index.js"), { randomUuid } = await import("./runtime/web-crypto.js");
    // Browser tidak menyediakan ini di http biasa, misalnya saat HP membuka alamat Network. Tanpa ini runtime gagal menjalankan aksi.
    if (!crypto.randomUUID) crypto.randomUUID = () => randomUuid({ getRandomValues: (b) => crypto.getRandomValues(b) });
    const { engine } = await boot("#agent-app", { originUrl: new URL("./", import.meta.url).href, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", import.meta.url).href });
    document.getElementById("ns-input").setAttribute("aria-label", "Pertanyaanmu / Your question");
    const bawaan = engine.publisherFundedLLM; // false kalau pengunjung memakai kuncinya sendiri
    for (const p of document.querySelectorAll("#assistant [data-ai]")) p.hidden = (p.dataset.ai === "bawaan") !== bawaan;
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
