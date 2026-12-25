/** Membaca file .env kalau ada. Variabel yang sudah diisi server hosting tidak ditimpa. */
export function muatEnv(berkas: string) {
  try { process.loadEnvFile(berkas); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
}
