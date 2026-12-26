import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ambilStatus, cariDesa, type Desa, type Titik } from "./api";
import { letakDesa, simulasi, titikDesa, useDesa, useDesaTercatat, useKejadian, useLayarLebar, useRiwayat, useStatus } from "./data";
import { Bagian, RiwayatSatelit } from "./komponen/Bagian";
import { CariDesa } from "./komponen/CariDesa";
import { CatatanBanjir } from "./komponen/CatatanBanjir";
import { Keterangan } from "./komponen/DesaTercatat";
import { Dialog, DialogBantuan } from "./komponen/Dialog";
import { Ikon, type NamaIkon } from "./komponen/Ikon";
import { Legenda } from "./komponen/Legenda";
import { Peta } from "./komponen/Peta";
import { Beranda } from "./layar/Beranda";
import { CekLokasi } from "./layar/CekLokasi";
import { LayarPeta } from "./layar/LayarPeta";
import { Panduan } from "./layar/Panduan";
import { useTanya } from "./tanya";

const MENU: { id: string; nama: string; ikon: NamaIkon }[] = [
  { id: "beranda", nama: "Beranda", ikon: "beranda" }, { id: "peta", nama: "Peta", ikon: "peta" },
  { id: "cek", nama: "Cek lokasi", ikon: "cari" }, { id: "panduan", nama: "Panduan", ikon: "panduan" },
];
const dariAlamat = () => MENU.find((m) => `#${m.id}` === location.hash.split("/")[0])?.id ?? "beranda";

declare global {
  /** Dipakai site-actions.js, yang tidak bisa mengimpor kode React. */
  interface Window { floodmark?: { bacaLayar(): { layar: string; desaDibuka: Desa | null; tertutupPanel: boolean }; bukaDesa(adm4: string): Promise<Desa | null> } }
}

export function App() {
  const [layar, setLayar] = useState(dariAlamat);
  const [desa, simpanDesa, dipilihSendiri] = useDesa();
  const [titik, setTitik] = useState<Titik | null>(null);
  const [dipilih, setDipilih] = useState<Desa | null>(null); // desa yang dibuka di Cek lokasi, bukan lokasi tersimpan
  const [pilihGagal, setPilihGagal] = useState(false);
  const terakhir = useRef("");
  const [dialog, setDialog] = useState<"bantuan" | "desa" | "notif" | null>(null);
  const lebar = useLayarLebar();
  const tanya = useTanya(lebar, () => setDialog("bantuan"));
  const { status, gagal } = useStatus(desa);
  const letak = letakDesa(desa, status);
  const rumah: Titik | null = letak && { nama: desa.desa, lat: letak.lat, lon: letak.lon, desa };
  const { kejadian, gagal: kejadianGagal } = useKejadian(desa.adm4);
  const { riwayat, gagal: gagalMuat } = useRiwayat(rumah);
  const tercatat = useDesaTercatat(layar === "peta" || (lebar && layar === "beranda"));
  const letakGagal = !rumah && (gagal || !!status);
  const riwayatGagal = gagalMuat || letakGagal;
  const tingkat = status?.tingkat ?? "tidak-diketahui";

  const buka = (id: string) => { location.hash = id; };
  const pindahTitik = (t: Titik | null) => { terakhir.current = ""; setDipilih(null); setTitik(t); };
  const gantiDesa = (d: Desa) => { simpanDesa(d); pindahTitik(null); setDialog(null); buka("beranda"); };
  const pilihDesa = async (d: Desa) => {
    terakhir.current = d.adm4; setPilihGagal(false); setDipilih(d);
    const l = (await ambilStatus(d.adm4).catch(() => null))?.lokasi;
    if (terakhir.current !== d.adm4) return; // sudah pindah ke desa lain
    if (l) setTitik({ nama: d.desa, lat: l.lat, lon: l.lon, desa: d }); else setPilihGagal(true);
  };
  const bukaDesa = async (adm4: string) => {
    const d = (await cariDesa(adm4).catch(() => [])).find((x) => x.adm4 === adm4);
    if (!d) return null;
    flushSync(() => { pilihDesa(d); });
    buka("cek");
    return d;
  };

  useEffect(() => { window.floodmark = { bukaDesa, bacaLayar: () => ({ layar: dariAlamat(), desaDibuka: dipilih, tertutupPanel: tanya.buka && !lebar }) }; });
  useEffect(() => {
    // #cek/<adm4> adalah tautan ke satu desa. Setelah dibuka, alamatnya kembali ke #cek.
    const tautan = () => { const adm4 = /^#cek\/(.+)/.exec(location.hash)?.[1]; if (adm4) { history.replaceState(null, "", "#cek"); bukaDesa(adm4); } };
    const f = () => { setLayar(dariAlamat()); scrollTo(0, 0); tautan(); };
    tautan(); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f);
  }, []);

  const bilah = (
    <div className="bilah">
      <button className="pilih-lokasi" onClick={() => setDialog("desa")}><Ikon nama="titik" /><span>{desa.desa}, {desa.kecamatan}</span><Ikon nama="bawah" ukuran={20} /></button>
      <button className="ikon-tombol" aria-label="Atur notifikasi" onClick={() => setDialog("notif")}><Ikon nama="lonceng" /></button>
    </div>
  );
  const beranda = <Beranda {...{ status, gagal, kejadian, kejadianGagal, riwayat, riwayatGagal, lebar }} onBantuan={() => setDialog("bantuan")} onPeta={() => { pindahTitik(rumah); buka("peta"); }} />;
  const menu = <>
    {MENU.map((m) => <a key={m.id} href={`#${m.id}`} aria-current={layar === m.id ? "page" : undefined}><span><Ikon nama={m.ikon} /></span>{m.nama}</a>)}
    <button ref={tanya.tombol} type="button" aria-label="Ask floodmark" aria-controls="assistant" aria-expanded={tanya.buka} onClick={() => tanya.ganti(!tanya.buka)}><span><Ikon nama="obrolan" /></span>Tanya</button>
  </>;
  const tertutup = tanya.buka && !lebar; // di HP panelnya menutupi seluruh layar

  return (
    <div className="app" data-tingkat={tingkat} data-layar={layar} data-tanya={tanya.buka || undefined}>
      {simulasi && <p className="simulasi">Mode simulasi. Status ini bukan keadaan sebenarnya. <a href={location.pathname}>Keluar</a></p>}
      {lebar && <header className="kepala"><a className="merek" href="#beranda">Siaga Banjir</a><nav aria-label="Menu utama">{menu}</nav><button className="tombol darurat" onClick={() => setDialog("bantuan")}><Ikon nama="telepon" ukuran={20} />Minta bantuan</button></header>}
      <main inert={tertutup}>
        {layar === "beranda" && (lebar
          ? <div className="belah">
              <div className="kiri">{bilah}{beranda}</div>
              <div className="kanan">
                <aside className="kartu apung">
                  <CatatanBanjir adaDesa kejadian={kejadian} gagal={kejadianGagal} />
                  <Bagian judul="Riwayat genangan dari satelit"><RiwayatSatelit riwayat={riwayat} gagal={riwayatGagal} />{riwayat?.tersedia && <Legenda />}</Bagian>
                </aside>
                <Peta key={desa.adm4 + !!rumah} titik={rumah} tepi={{ right: 352 }} daftar={tercatat.daftar} onDesa={(d) => { pindahTitik(titikDesa(d)); buka("peta"); }} />
                <div className="peta-keterangan"><Keterangan {...tercatat} /></div>
              </div>
            </div>
          : <>{bilah}{beranda}</>)}
        {layar === "peta" && <LayarPeta titik={titik ?? (dipilihSendiri ? rumah : null)} tercatat={tercatat} lebar={lebar} onPilih={pindahTitik} onRinci={() => { pindahTitik(titik ?? rumah); buka("cek"); }} />}
        {layar === "cek" && <CekLokasi key={desa.adm4} titik={titik ?? rumah} desa={desa} dipilih={dipilih} letakGagal={dipilih ? pilihGagal : letakGagal} onPilih={pilihDesa} onSimpan={gantiDesa} />}
        {layar === "panduan" && <Panduan />}
      </main>
      {!lebar && <nav className="bawah" aria-label="Menu utama" inert={tertutup}>{menu}</nav>}
      {dialog === "bantuan" && <DialogBantuan onTutup={() => setDialog(null)} />}
      {dialog === "desa" && <Dialog judul="Pilih lokasimu" onTutup={() => setDialog(null)}><div className="ruang-cari"><CariDesa onPilih={gantiDesa} /></div></Dialog>}
      {dialog === "notif" && <DialogNotif onTutup={() => setDialog(null)} />}
    </div>
  );
}

function DialogNotif({ onTutup }: { onTutup: () => void }) {
  const [izin, setIzin] = useState(() => ("Notification" in window ? Notification.permission : "tidak-ada"));
  return (
    <Dialog judul="Notifikasi" onTutup={onTutup}>
      <p>Kamu diberi tahu kalau status siaga di lokasimu naik.</p>
      <p className="redup">Di versi web ini, notifikasi hanya jalan selama halaman masih terbuka. Jangan jadikan satu-satunya andalan.</p>
      {izin === "default" && <button className="tombol utama" onClick={async () => setIzin(await Notification.requestPermission())}>Nyalakan notifikasi</button>}
      {izin === "granted" && <p role="status"><strong>Notifikasi sudah menyala.</strong></p>}
      {izin === "denied" && <p role="status">Notifikasi diblokir. Buka pengaturan situs di browser untuk mengizinkannya.</p>}
      {izin === "tidak-ada" && <p role="status">Browser ini tidak mendukung notifikasi.</p>}
    </Dialog>
  );
}
