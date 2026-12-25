const JALUR = {
  beranda: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  peta: "m9 4-6 3v13l6-3 6 3 6-3V4l-6 3zM9 4v13M15 7v13",
  cari: "M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-4-4",
  panduan: "M12 6.5C10 5 7 4.500 3 5v14c4-.5 7 0 9 1.500 2-1.500 5-2 9-1.500V5c-4-.5-7 0-9 1.500zM12 6.500v14",
  lonceng: "M6 9a6 6 0 0 1 12 0c0 6 2.500 7 2.500 8h-17C3.500 16 6 15 6 9zM10 21h4",
  telepon: "M5 3h4l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z",
  suara: "M11 5 6 9H3v6h3l5 4zM15.500 9a4 4 0 0 1 0 6M18.500 6a8 8 0 0 1 0 12",
  berhenti: "M7 7h10v10H7z",
  kanan: "m9 6 6 6-6 6", bawah: "m6 9 6 6 6-6", tutup: "M6 6l12 12M18 6 6 18",
  hujan: "M7 15a4.500 4.500 0 0 1 0-9 6 6 0 0 1 11.300 1.500A3.800 3.800 0 0 1 17.500 15M8 18v3M12 16v3M16 18v3",
  awan: "M7 18a4.500 4.500 0 0 1 0-9 6 6 0 0 1 11.300 1.500A3.800 3.800 0 0 1 17.500 18z",
  cerah: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M19 5l-1.500 1.500M6.500 17.500 5 19",
  peringatan: "M12 3.500 2.500 20h19zM12 10v4.500M12 17.300v.2",
  tanya: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.2",
  obrolan: "M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5",
  centang: "m5 12.500 4.500 4.500L19 7",
  motor: "M8.500 16.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21.500 16.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM8.500 16.500h5l3-6H10l-2-2H5M14 6.500h2.500l2 7",
  listrik: "M13 3 6 13h5l-1 8 7-10h-5zM3 3l18 18",
  baterai: "M5 7h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM21 11v2M11 9l-2 3h3l-2 3",
  dokumen: "M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6",
  naik: "M3 20h5v-5h5v-5h5V5h3M5 9l4-4M5.500 5H9v3.500",
  arus: "M2 8c3-3 5 0 7 0s4-3 7 0 4 1 6 0M2 14c3-3 5 0 7 0s4-3 7 0 4 1 6 0M2 20c3-3 5 0 7 0s4-3 7 0 4 1 6 0",
  keluarga: "M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19.300 9.500a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0zM2.500 20c0-4 2.500-6 5.500-6s5.500 2 5.500 6M15.500 14.500c3-.3 6 1.300 6 5.500",
  titik: "M12 21c5-5.500 7-8.500 7-11.500a7 7 0 0 0-14 0C5 12.500 7 15.500 12 21zM14.500 9.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z",
  lapisan: "m12 3 9 5-9 5-9-5zM3 13l9 5 9-5",
  posisi: "M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM12 2v4M12 18v4M2 12h4M18 12h4",
  tas: "M5 9h14v12H5zM9 9V6a3 3 0 0 1 6 0v3M5 14h14",
  bagikan: "M12 15V4M8 7.500 12 3.500l4 4M5 12v8h14v-8",
};
export type NamaIkon = keyof typeof JALUR;
export function Ikon({ nama, ukuran = 24 }: { nama: NamaIkon; ukuran?: number }) {
  return (
    <svg className="ikon" width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={JALUR[nama]} />
    </svg>
  );
}
export const ikonCuaca = (k: string): NamaIkon => (/hujan|petir/i.test(k) ? "hujan" : /^cerah$/i.test(k) ? "cerah" : "awan");
