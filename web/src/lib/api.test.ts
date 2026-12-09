import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorText, getKey, ServerDown, setKey } from "./api";

const ok = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

describe("api", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("manda la llave como Bearer cuando existe", async () => {
    setKey("secreta");
    const fetchMock = vi.fn(() => ok({ model: "m", agent: "a", engine: "e" }));
    vi.stubGlobal("fetch", fetchMock);
    await api.info();
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer secreta");
  });

  it("no manda Authorization sin llave", async () => {
    const fetchMock = vi.fn(() => ok({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    await api.health();
    expect((fetchMock.mock.calls[0][1].headers as Headers).has("Authorization")).toBe(false);
  });

  it("setKey vacío borra la llave", () => {
    setKey("x");
    setKey("");
    expect(getKey()).toBe("");
  });

  it("convierte 401 en ApiError con mensaje de llave", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 }))));
    const err = await api.info().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(401);
    expect(errorText(err)).toMatch(/llave/);
  });

  it("convierte un fallo de red en ServerDown", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    const err = await api.health().catch((e) => e);
    expect(err).toBeInstanceOf(ServerDown);
    expect(errorText(err)).toBe("El servidor no responde.");
  });

  it("setVolume manda el nivel como JSON", async () => {
    const fetchMock = vi.fn(() => ok({ level: 30, muted: false }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await api.setVolume(30)).toEqual({ level: 30, muted: false });
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/pc/volume");
    expect(fetchMock.mock.calls[0][1].body).toBe('{"level":30}');
  });
});
