import { useState } from "react";
import type { Desa } from "./api";
import { letakDesa, useDesa, useRiwayat, useStatus } from "./data";
import { CariDesa } from "./komponen/CariDesa";
import { Dialog, DialogBantuan } from "./komponen/Dialog";
import { Ikon } from "./komponen/Ikon";
import { Beranda } from "./layar/Beranda";

export function App() {
  const [desa, simpanDesa] = useDesa();
  const [dialog, setDialog] = useState<"bantuan" | "desa" | null>(null);
  const { status, gagal } = useStatus(desa);
  const letak = letakDesa(desa, status);
  const { riwayat, gagal: gagalMuat } = useRiwayat(letak);
  const riwayatGagal = gagalMuat || (!letak && (gagal || !!status));
  const gantiDesa = (d: Desa) => { simpanDesa(d); setDialog(null); };

  return (
    <div className="app" data-tingkat={status?.tingkat ?? "tidak-diketahui"}>
      <main>
        <div className="bilah">
          <button className="pilih-lokasi" onClick={() => setDialog("desa")}><Ikon nama="titik" /><span>{desa.desa}, {desa.kecamatan}</span><Ikon nama="bawah" ukuran={20} /></button>
        </div>
        <Beranda {...{ status, gagal, riwayat, riwayatGagal }} onBantuan={() => setDialog("bantuan")} />
      </main>
      {dialog === "bantuan" && <DialogBantuan onTutup={() => setDialog(null)} />}
      {dialog === "desa" && <Dialog judul="Pilih lokasimu" onTutup={() => setDialog(null)}><div className="ruang-cari"><CariDesa onPilih={gantiDesa} /></div></Dialog>}
    </div>
  );
}
