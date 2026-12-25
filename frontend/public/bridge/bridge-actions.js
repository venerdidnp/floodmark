// Aksi yang dibagikan ke agent web lain. Boleh dipanggil web mana pun karena isinya hanya data yang memang tampil untuk umum.
import { AKSI_BACA } from "../agent/data.js";

export function registerActions(actions) {
  for (const aksi of AKSI_BACA) actions.register({ ...aksi, availability: "bridge", callerOrigins: ["*"] });
}
