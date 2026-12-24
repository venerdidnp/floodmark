import { useState } from "react";
import type { Riwayat, Status } from "../api";
import { Bagian, DaftarLangkah, GrafikTahun, LencanaContoh, TanpaRiwayat } from "../komponen/Bagian";
import { kabari } from "../komponen/Dialog";
import { Ikon, ikonCuaca } from "../komponen/Ikon";
import { PanelStatus } from "../komponen/PanelStatus";
import { LANGKAH } from "../teks";
import { namaHari } from "../waktu";

interface Props { status: Status | null; gagal: boolean; riwayat: Riwayat | null; riwayatGagal: boolean; lebar: boolean; onBantuan: () => void; onPeta: () => void }

export function Beranda({ status, gagal, riwayat, riwayatGagal, lebar, onBantuan, onPeta }: Props) {
  const [pesan, setPesan] = useState("");
  const tingkat = status?.tingkat ?? "tidak-diketahui";
  const langkah = LANGKAH[tingkat];
  const bahaya = tingkat === "bahaya";
  return (
    <>
      <PanelStatus status={status} riwayat={riwayat} gagal={gagal} />
      {bahaya && <div className="aksi-bahaya">
        <button className="tombol terang" onClick={onBantuan}><Ikon nama="telepon" ukuran={20} />Minta bantuan</button>
        <button className="tombol garis" onClick={async () => setPesan(await kabari("Aku aman."))}><Ikon nama="centang" ukuran={20} />Kabari keluarga: aku aman</button>
        {pesan && <p role="status">{pesan}</p>}
      </div>}
      <div className="isi">
        {langkah && <Bagian judul={langkah.judul}><div className="kartu rapat"><DaftarLangkah langkah={langkah.langkah} /></div></Bagian>}
        {!bahaya && !!status?.hari.length && <Bagian judul="3 hari ke depan">
          <ul className="kartu hari">{status.hari.map((h) => <li key={h.tanggal}><strong>{namaHari(h.tanggal)}</strong><Ikon nama={ikonCuaca(h.keterangan)} ukuran={28} /><span>{h.keterangan}</span>{h.lebat && <em>Lebat</em>}</li>)}</ul>
        </Bagian>}
        {!bahaya && !lebar && <Bagian judul="Riwayat genangan di sini">
          <div className="kartu">
            {riwayat?.tersedia ? <>
              {riwayat.contoh && <LencanaContoh />}
              <h3>{riwayat.total ? `${riwayat.total} kali sejak ${riwayat.tahun[0]!.tahun}` : "Belum ada yang terdeteksi"}</h3>
              <GrafikTahun riwayat={riwayat} />
            </> : <TanpaRiwayat riwayat={riwayat} gagal={riwayatGagal} />}
            <button className="tombol sekunder" onClick={onPeta}><Ikon nama="peta" ukuran={20} />Lihat di peta</button>
          </div>
        </Bagian>}
        {!bahaya && !lebar && <button className={`tombol ${tingkat === "waspada" ? "darurat" : "sekunder"}`} onClick={onBantuan}><Ikon nama="telepon" ukuran={20} />Minta bantuan</button>}
      </div>
    </>
  );
}
