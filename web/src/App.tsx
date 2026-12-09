import { useState } from "react";
import BottomNav from "./components/BottomNav";
import TopBar, { type Page } from "./components/TopBar";
import { usePoll } from "./hooks/usePoll";
import { api } from "./lib/api";
import PanelPage from "./pages/PanelPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [page, setPage] = useState<Page>("panel");
  const health = usePoll(api.health, 15000);
  const info = usePoll(api.info, 60000);
  const online = !health.error && health.data?.status === "ok";
  const model = info.data?.model ?? "";

  return (
    <div className="flex h-dvh flex-col">
      <TopBar online={online} model={model} page={page} onNavigate={setPage} />
      <main className="min-h-0 flex-1">
        {page === "panel" ? (
          <PanelPage online={online} model={model}
            onRetryServer={() => { void health.refresh(); void info.refresh(); }}
            onOpenSettings={() => setPage("ajustes")} />
        ) : (
          <SettingsPage model={model} />
        )}
      </main>
      <BottomNav page={page} onNavigate={setPage} />
    </div>
  );
}
