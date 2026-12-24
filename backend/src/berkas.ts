import { fileURLToPath } from "node:url";
export const berkasData = (nama: string) => fileURLToPath(new URL(`../data/${nama}`, import.meta.url));
