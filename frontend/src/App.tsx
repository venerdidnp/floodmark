import { useDesa, useStatus } from "./data";
import { PanelStatus } from "./komponen/PanelStatus";

export function App() {
  const [desa] = useDesa();
  const { status, gagal } = useStatus(desa);
  return (
    <div className="app" data-tingkat={status?.tingkat ?? "tidak-diketahui"}>
      <main><PanelStatus status={status} riwayat={null} gagal={gagal} /></main>
    </div>
  );
}
