import { useState } from "react";
import BottomNav from "./components/BottomNav";
import TopBar, { type Page } from "./components/TopBar";
import type { Service } from "./components/ServicePill";
import { usePoll } from "./hooks/usePoll";
import { api } from "./lib/api";
import PanelPage from "./pages/PanelPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [page, setPage] = useState<Page>("panel");
  const health = usePoll(api.health, 15000);
  const info = usePoll(api.info, 60000);
  // Tres estados: hasta la primera respuesta no se afirma ninguna avería.
  const service: Service = health.data?.status === "ok" ? "online" : health.error || health.data ? "down" : "checking";
  const online = service !== "down";
  const model = info.data?.model ?? "";

  return (
    <div className="flex h-dvh flex-col">
      <TopBar service={service} model={model} page={page} onNavigate={setPage} />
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
