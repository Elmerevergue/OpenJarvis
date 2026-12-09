export interface PcStatus {
  ram: { percent: number; used_gb: number; total_gb: number };
  cpu: { percent: number };
  disk: { percent: number } | null;
  battery: { percent: number; plugged: boolean } | null;
  volume: VolumeState | null;
  brightness: BrightnessState | null;
}
export interface VolumeState { level: number; muted: boolean }
export interface BrightnessState { level: number }

export interface ToolUse { name: string; ok: boolean }
export interface JarvisMeta {
  route: "fastpath" | "model";
  tool?: string;
  model?: string;
  tools?: ToolUse[];
  duration_ms: number;
}

export interface ChatMessage { role: "user" | "assistant"; content: string }
export interface ChatResponse {
  model: string;
  choices: { message: { content: string | null } }[];
  jarvis?: JarvisMeta;
}

export interface ServerInfo { model: string; agent: string; engine: string }
export interface Approval {
  id: string;
  action_type: string;
  description: string;
  status: string;
  created_at: number;
  expires_at: number | null;
}
