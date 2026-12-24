const isi = new Map<string, { sampai: number; nilai: Promise<unknown> }>();

/** Simpan hasil `ambil` selama `umur` milidetik. Kegagalan tidak ikut disimpan. */
export function denganCache<T>(kunci: string, umur: number, ambil: () => Promise<T>): Promise<T> {
  const ada = isi.get(kunci);
  if (ada && ada.sampai > Date.now()) return ada.nilai as Promise<T>;
  const nilai = ambil();
  isi.set(kunci, { sampai: Date.now() + umur, nilai });
  nilai.catch(() => { if (isi.get(kunci)?.nilai === nilai) isi.delete(kunci); });
  return nilai;
}
