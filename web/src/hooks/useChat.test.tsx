import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ServerDown } from "../lib/api";
import { useChat } from "./useChat";

afterEach(() => vi.restoreAllMocks());

describe("useChat", () => {
  it("manda el historial y guarda la respuesta con su recorrido", async () => {
    const spy = vi.spyOn(api, "chat").mockResolvedValue({
      model: "m",
      choices: [{ message: { content: "Volumen al 50 %." } }],
      jarvis: { route: "fastpath", tool: "system_volume", duration_ms: 300 },
    });
    const { result } = renderHook(() => useChat("m"));
    await act(() => result.current.send("sube el volumen a 50"));
    expect(spy).toHaveBeenCalledWith("m", [{ role: "user", content: "sube el volumen a 50" }]);
    const reply = result.current.turns[1];
    expect(reply).toMatchObject({ role: "jarvis", status: "done", text: "Volumen al 50 %." });
    expect(reply.meta?.route).toBe("fastpath");
  });

  it("marca error y permite reintentar", async () => {
    const spy = vi.spyOn(api, "chat")
      .mockRejectedValueOnce(new ServerDown())
      .mockResolvedValueOnce({ model: "m", choices: [{ message: { content: "ok" } }] });
    const { result } = renderHook(() => useChat("m"));
    await act(() => result.current.send("hola"));
    expect(result.current.turns[1]).toMatchObject({ status: "error", error: "El servidor no responde." });
    await act(() => result.current.retry(result.current.turns[1].id));
    await waitFor(() => expect(result.current.turns.at(-1)?.status).toBe("done"));
    expect(result.current.turns).toHaveLength(2);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
