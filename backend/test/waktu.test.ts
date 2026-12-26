import assert from "node:assert/strict";
import { test } from "node:test";
import { masihBaru } from "../../frontend/src/waktu.ts";

test("titik peta: 30 hari terakhir dihitung dari hari ini di WIB", () => {
  const kini = new Date("2026-12-26T10:00:00+07:00");
  assert.deepEqual(["2026-12-26", "2026-12-22", "2026-11-26", "2026-11-25", "2025-12-26"].map((t) => masihBaru(t, kini)), [true, true, true, false, false]);
  // Pukul 00.30 WIB masih tanggal sebelumnya menurut UTC.
  assert.equal(masihBaru("2026-11-26", new Date("2026-12-27T00:30:00+07:00")), false);
  assert.equal(masihBaru("2026-12-22", new Date("2027-02-01T10:00:00+07:00")), false);
});
