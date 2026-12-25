// Aksi yang bisa dipakai agent di halaman ini. Dibaca runtime lewat "actions.module" di agent-manifest.json.
import { AKSI_BACA } from "./agent/data.js";

const BUKA_DESA = {
  name: "open_village_on_page", effect: "write",
  description: "Show one village on this page's Cek lokasi screen. Call it only when the visitor asks to open or see a village on the page. It does not change the visitor's saved location.",
  inputSchema: { type: "object", additionalProperties: false, required: ["adm4"], properties: { adm4: { type: "string", minLength: 13, maxLength: 13, description: "The village's adm4 from website_check_village." } } },
  async execute({ adm4 }) {
    // Objek ini dipasang App.tsx. bukaDesa memakai fungsi yang sama dengan tombol di halaman.
    if (!window.floodmark) return { ok: false, reason: "The page is still loading. Try again in a moment." };
    const desa = await window.floodmark.bukaDesa(adm4);
    if (!desa) return { ok: false, reason: "The page could not open that village. Use the adm4 from website_check_village." };
    const { layar, desaDibuka, tertutupPanel } = window.floodmark.bacaLayar();
    if (layar !== "cek" || desaDibuka?.adm4 !== adm4) return { ok: false, reason: "Something else was opened on the page at the same moment. Ask whether to try again." };
    return {
      ok: true, village: desa.desa, district: desa.kecamatan, screen: "Cek lokasi",
      note: tertutupPanel ? "The chat covers the page on this small screen. Tell the visitor to close the chat to see it." : "The visitor can see it beside the chat.",
    };
  },
};

export function registerActions(actions) {
  for (const aksi of [...AKSI_BACA, BUKA_DESA]) actions.register(aksi);
}
