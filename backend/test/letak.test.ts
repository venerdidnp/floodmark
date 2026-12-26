import assert from "node:assert/strict";
import { test } from "node:test";
import { bacaCatatan } from "../src/kejadian.js";
import { bacaLetak, masalahLetak, type Letak } from "../src/letak.js";

test("setiap desa di kejadian.json punya letak, dan tidak ada letak yang janggal", () => {
  const letak = bacaLetak(), kode = letak.map((l) => l.adm4);
  assert.deepEqual([...new Set(bacaCatatan().map((c) => c.adm4))].filter((k) => !kode.includes(k)), [], "belum punya letak, jalankan: npm --prefix backend run letak");
  assert.equal(new Set(kode).size, kode.length, "ada desa yang ditulis dua kali");
  assert.deepEqual(letak.flatMap((l) => masalahLetak(l, letak) ?? []), []);
});
test("letak yang salah nama, di luar Sidoarjo, tertukar lat dan lon, atau kembar ditolak", () => {
  const trosobo: Letak = { adm4: "35.15.13.2011", desa: "Trosobo", lat: -7.3746, lon: 112.635 }, taman: Letak = { ...trosobo, adm4: "35.15.13.2009", desa: "Sidodadi" };
  assert.equal(masalahLetak(trosobo, [trosobo]), null);
  assert.equal(masalahLetak({ ...trosobo, desa: "TROSOBO " }, []), null);
  assert.match(masalahLetak({ ...trosobo, desa: "Waru" }, [])!, /namanya Waru/);
  assert.match(masalahLetak({ ...trosobo, lat: -7.07, lon: 112.35 }, [])!, /di luar Sidoarjo/);
  assert.match(masalahLetak({ ...trosobo, lat: 112.635, lon: -7.3746 }, [])!, /di luar Sidoarjo/);
  assert.match(masalahLetak({ ...trosobo, lat: NaN }, [])!, /di luar Sidoarjo/);
  assert.match(masalahLetak(trosobo, [trosobo, taman])!, /sama dengan Sidodadi/);
  assert.match(masalahLetak({ ...trosobo, adm4: "35.15.99.9999" }, [])!, /tidak ada di lokasi\.json/);
});
