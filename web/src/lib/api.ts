import type {
  Approval, BrightnessState, ChatMessage, ChatResponse, PcStatus, ServerInfo, VolumeState,
} from "./types";

const KEY = "jarvis.apiKey";

export const getKey = (): string => localStorage.getItem(KEY) ?? "";
export const setKey = (key: string): void => {
  if (key) localStorage.setItem(KEY, key);
  else localStorage.removeItem(KEY);
};

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export class ServerDown extends Error {
  constructor() {
    super("El servidor no responde.");
  }
}

export function errorText(err: unknown): string {
  if (err instanceof ServerDown) return err.message;
  if (err instanceof ApiError) {
    if (err.status === 401) return "Falta la llave o no es válida. Ponla en Ajustes.";
    return `Error ${err.status}: ${err.message}`;
  }
  return "Algo salió mal.";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const key = getKey();
  if (key) headers.set("Authorization", `Bearer ${key}`);
  if (init.body) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ServerDown();
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* cuerpo sin JSON */
    }
    throw new ApiError(res.status, String(detail));
  }
  return (await res.json()) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  health: () => request<{ status: string }>("/health"),
  info: () => request<ServerInfo>("/v1/info"),
  models: () => request<{ data: { id: string }[] }>("/v1/models"),
  pcStatus: () => request<PcStatus>("/v1/pc/status"),
  setVolume: (level: number) => post<VolumeState>("/v1/pc/volume", { level }),
  setMute: (muted: boolean) => post<VolumeState>("/v1/pc/mute", { muted }),
  setBrightness: (level: number) => post<BrightnessState>("/v1/pc/brightness", { level }),
  chat: (model: string, messages: ChatMessage[]) =>
    post<ChatResponse>("/v1/chat/completions", { model, messages }),
  pendingApprovals: () => request<{ actions: Approval[]; count: number }>("/v1/approvals/pending"),
  approve: (id: string) => post(`/v1/approvals/${encodeURIComponent(id)}/approve`),
  deny: (id: string) => post(`/v1/approvals/${encodeURIComponent(id)}/deny`),
};
