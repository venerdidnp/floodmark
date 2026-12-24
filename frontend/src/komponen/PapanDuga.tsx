import type { Tingkat } from "../api";
const TINGGI: Record<Tingkat, number> = { "tidak-diketahui": 0, normal: 14, info: 44, waspada: 82, bahaya: 124 };

/** Papan duga air: makin tinggi airnya, makin gawat statusnya. Bukan tinggi air sebenarnya. */
export function PapanDuga({ tingkat }: { tingkat: Tingkat }) {
  const t = TINGGI[tingkat];
  return (
    <svg className="duga" width="30" height="140" viewBox="0 0 30 140" aria-hidden="true">
      <defs><clipPath id="papan"><rect width="30" height="140" rx="4" /></clipPath></defs>
      <g clipPath="url(#papan)">
        <rect width="30" height="140" fill="#fff" />
        <rect className="air" y="0" width="30" height="140" style={{ transform: `translateY(${140 - t}px)` }} />
        {Array.from({ length: 9 }, (_, i) => i + 1).map((i) => <rect key={i} y={i * 14 - 2} width={i % 5 === 0 ? 20 : i % 2 ? 8 : 13} height="4" fill="#0F2A33" />)}
      </g>
      <rect x="1" y="1" width="28" height="138" rx="3" fill="none" stroke="#0F2A33" strokeWidth="2" />
    </svg>
  );
}
