const WIB = "Asia/Jakarta";
const tanggalWib = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: WIB });

/** "2026-12-24T21:00:00+07:00" -> "21.00" */
export const jamWib = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", { timeZone: WIB, hour: "2-digit", minute: "2-digit" }).replace(":", ".");

/** "2026-12-25" -> "besok", "hari ini", atau nama hari */
export function sebutHari(tanggal: string, kini = new Date()): string {
  if (tanggal === tanggalWib(kini)) return "hari ini";
  if (tanggal === tanggalWib(new Date(kini.getTime() + 86_400_000))) return "besok";
  return namaHari(tanggal);
}
/** "2026-12-24" -> "24 Desember 2026" */
export const tanggalLengkap = (tanggal: string) =>
  new Date(`${tanggal}T12:00:00+07:00`).toLocaleDateString("id-ID", { timeZone: WIB, day: "numeric", month: "long", year: "numeric" });
/** Tercatat dalam 30 hari terakhir, dihitung dari hari ini di WIB. */
export const masihBaru = (tanggal: string, kini = new Date()) => (Date.parse(tanggalWib(kini)) - Date.parse(tanggal)) / 86_400_000 <= 30;
export const namaHari = (tanggal: string) => new Date(`${tanggal}T12:00:00+07:00`).toLocaleDateString("id-ID", { timeZone: WIB, weekday: "long" });
