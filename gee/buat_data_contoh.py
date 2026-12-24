"""Membuat backend/data/riwayat_contoh.tif: data KARANGAN untuk mencoba tampilan.

Susunan band-nya sama persis dengan hasil riwayat_genangan.js, jadi aplikasi bisa
dicoba sebelum citra satelit diolah. Jalankan: pip install numpy rasterio
"""
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_bounds

BARAT, SELATAN, TIMUR, UTARA = 112.28, -7.16, 112.52, -6.98
UKURAN = 0.00072  # sekitar 80 m, sengaja kasar supaya jelas ini bukan hasil asli
TAHUN = range(2014, 2027)
BASAH = dict(zip(TAHUN, [0, 0, 1.0, .9, 0, .8, 1.5, 1.6, .9, .3, .8, 1.5, .9]))

acak = np.random.default_rng(7)
w, h = round((TIMUR - BARAT) / UKURAN), round((UTARA - SELATAN) / UKURAN)
lon = np.linspace(BARAT, TIMUR, w)[None, :]
lat = np.linspace(UTARA, SELATAN, h)[:, None]
kolam = np.zeros((h, w))
for x, y, r, kuat in [(112.352, -7.066, .030, 1.1), (112.39, -7.05, .035, .9), (112.43, -7.075, .028, .8),
                      (112.32, -7.09, .022, .7), (112.46, -7.03, .022, .5), (112.37, -7.11, .018, .5)]:
    kolam += kuat * np.exp(-(((lon - x) ** 2 + ((lat - y) * 1.4) ** 2) / r ** 2))
kolam += (acak.random((h, w)) - .5) * .22

band = {f"y{t}": np.where(kolam > .35, np.round(kolam * BASAH[t] * 1.05), 0) for t in TAHUN}
band["citra"] = np.full((h, w), 310)
band["beda_cm"] = np.round(60 - kolam * 170)
band["sawah"] = (np.sin(lon * 900) * np.cos(lat * 700) > .55).astype(float)

keluar = Path(__file__).parent.parent / "backend/data/riwayat_contoh.tif"
with rasterio.open(keluar, "w", driver="GTiff", width=w, height=h, count=len(band), dtype="int16", crs="EPSG:4326",
                   transform=from_bounds(BARAT, SELATAN, TIMUR, UTARA, w, h), compress="deflate") as f:
    for i, (nama, isi) in enumerate(band.items(), 1):
        f.write(isi.astype("int16"), i)
        f.set_band_description(i, nama)
print(keluar, w, h)
