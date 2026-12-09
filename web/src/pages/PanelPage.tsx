import { useCallback, useState } from "react";
import Alerts from "../components/Alerts";
import ChatPanel from "../components/ChatPanel";
import MobileSheet from "../components/MobileSheet";
import NetworkMap from "../components/NetworkMap";
import NodeCard from "../components/NodeCard";
import { useChat } from "../hooks/useChat";
import { usePoll } from "../hooks/usePoll";
import { api } from "../lib/api";
import type { NodeId } from "../lib/nodes";

interface Props { online: boolean; model: string; onRetryServer: () => void; onOpenSettings: () => void }

export default function PanelPage({ online, model, onRetryServer, onOpenSettings }: Props) {
  const [selected, setSelected] = useState<NodeId>("pc");
  const [sheetOpen, setSheetOpen] = useState(false);
  const pc = usePoll(api.pcStatus, 5000);
  const approvals = usePoll(api.pendingApprovals, 10000);
  const chat = useChat(model);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_minmax(380px,520px)]">
      <section className="flex min-h-0 min-w-0 flex-col md:border-r md:border-rule">
        <div className="border-b border-rule md:hidden">
          <NetworkMap variant="strip" selected={selected} online={online}
            onSelect={(id) => { setSelected(id); setSheetOpen(true); }} />
        </div>
        <Alerts actions={approvals.data?.actions ?? []} onDecided={approvals.refresh} />
        <ChatPanel chat={chat} online={online} onRetryServer={onRetryServer} onOpenSettings={onOpenSettings} />
      </section>
      <aside className="hidden min-h-0 flex-col gap-6 overflow-y-auto p-7 md:flex">
        <p className="label">Red de dispositivos</p>
        <NetworkMap variant="map" selected={selected} online={online} onSelect={setSelected} />
        <NodeCard id={selected} pc={pc} model={model} online={online} />
      </aside>
      <MobileSheet open={sheetOpen} onClose={closeSheet} labelledBy={`sheet-node-${selected}`}>
        <NodeCard id={selected} pc={pc} model={model} online={online} headingId={`sheet-node-${selected}`} />
      </MobileSheet>
    </div>
  );
}
