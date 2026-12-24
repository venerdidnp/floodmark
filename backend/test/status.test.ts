import assert from "node:assert/strict";
import { test } from "node:test";
import { cariDesa } from "../src/lokasi.js";

test("pencarian desa", () => {
  assert.equal(cariDesa("geger turi")[0]?.adm4, "35.24.21.2001");
  assert.deepEqual(cariDesa(" "), []);
});
