import { Map as PetaGL, Marker, NavigationControl, setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import alamatWorker from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";
import { ambilEvakuasi, ambilGenangan, type Titik } from "../api";

setWorkerUrl(alamatWorker);
const GAYA: string | StyleSpecification = import.meta.env.VITE_GAYA_PETA ?? "https://tiles.openfreemap.org/styles/positron";

function penanda(nama: string, jenis: "pilih" | "evakuasi") {
  const el = document.createElement("div");
  el.className = `penanda ${jenis}`;
  el.append(Object.assign(document.createElement("i")), Object.assign(document.createElement("span"), { textContent: nama }));
  return el;
}

/** `tepiKanan`: lebar kartu yang menutupi sisi kanan peta, supaya titiknya tetap di tengah bagian yang terlihat. */
interface Props { titik: Titik | null; onPilih?: (t: Titik) => void; diam?: boolean; zoom?: number; tepiKanan?: number }

export function Peta({ titik, onPilih, diam = false, zoom = 12.6, tepiKanan = 0 }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  const peta = useRef<PetaGL | null>(null);
  const tanda = useRef<Marker | null>(null);
  const pilih = useRef(onPilih); pilih.current = onPilih;
  const [gagal, setGagal] = useState(false);
  const [contoh, setContoh] = useState(false);

  useEffect(() => {
    const p = new PetaGL({
      container: wadah.current!, style: GAYA, center: [titik?.lon ?? 112.74, titik?.lat ?? -7.50], zoom,
      interactive: !diam, attributionControl: { compact: false }, dragRotate: false, pitchWithRotate: false,
    });
    peta.current = p;
    if (tepiKanan) p.setPadding({ right: tepiKanan });
    if (!diam) p.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    let siap = false;
    p.on("error", () => { if (!siap) setGagal(true); });
    p.on("load", async () => {
      siap = true; setGagal(false);
      const [g, evakuasi] = await Promise.all([ambilGenangan().catch(() => null), diam ? [] : ambilEvakuasi().catch(() => [])]);
      if (peta.current !== p) return;
      if (g?.tersedia) {
        const [b, s, t, u] = g.kotak;
        p.addSource("genangan", { type: "image", url: g.gambar, coordinates: [[b, u], [t, u], [t, s], [b, s]] });
        // Di bawah nama tempat dan jalan, supaya petanya tetap terbaca.
        const sebelum = p.getStyle().layers.find((l) => l.type === "line" && /highway|road/.test(l.id))?.id;
        p.addLayer({ id: "genangan", type: "raster", source: "genangan", paint: { "raster-resampling": "nearest", "raster-fade-duration": 0 } }, sebelum);
        // Labelnya mengikuti layar: hanya ada selama area data contoh ikut terlihat.
        const cek = () => { const l = p.getBounds(); setContoh(g.contoh && l.getWest() < t && l.getEast() > b && l.getSouth() < u && l.getNorth() > s); };
        cek(); p.on("move", cek);
      }
      for (const e of evakuasi) new Marker({ element: penanda(e.nama, "evakuasi"), anchor: "left", offset: [-17, 0] }).setLngLat([e.lon, e.lat]).addTo(p);
    });
    p.on("click", (e) => pilih.current?.({ nama: "Titik pilihanmu", lat: +e.lngLat.lat.toFixed(5), lon: +e.lngLat.lng.toFixed(5) }));
    return () => { peta.current = null; tanda.current = null; p.remove(); };
  }, []);

  useEffect(() => {
    const p = peta.current;
    if (!p || !titik) return;
    tanda.current?.remove();
    tanda.current = new Marker({ element: penanda(titik.nama, "pilih"), anchor: "left", offset: [-17, 0] }).setLngLat([titik.lon, titik.lat]).addTo(p);
    if (!p.getBounds().contains([titik.lon, titik.lat]) || diam) p.jumpTo({ center: [titik.lon, titik.lat] });
  }, [titik?.lat, titik?.lon, titik?.nama]);

  return (
    <div className="peta">
      <div ref={wadah} className="peta-gl" />
      {gagal && <p className="peta-pesan" role="status">Peta dasar gagal dimuat. Cek koneksi internetmu.</p>}
      {contoh && !diam && <span className="lencana peta-contoh">Data contoh, bukan data asli</span>}
    </div>
  );
}
