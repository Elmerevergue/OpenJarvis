import { describe, expect, it } from "vitest";
import { buildRoute, failedRoute, formatDuration, modelLabel } from "./route";

describe("buildRoute", () => {
  it("atajo: orden, atajo y la herramienta", () => {
    const r = buildRoute({ route: "fastpath", tool: "system_volume", duration_ms: 300 });
    expect(r.map((s) => [s.label, s.line])).toEqual([
      ["Tu orden", "fast"], ["Atajo", "fast"], ["Volumen", "pc"],
    ]);
  });

  it("modelo con herramientas de PC y una que falló", () => {
    const r = buildRoute({
      route: "model", model: "gemini-3.5-flash-lite", duration_ms: 1800,
      tools: [{ name: "screen_brightness", ok: true }, { name: "web_search", ok: false }],
    });
    expect(r.map((s) => [s.label, s.line, s.ok])).toEqual([
      ["Tu orden", "model", true], ["Gemini", "model", true],
      ["Brillo", "pc", true], ["Búsqueda web", "model", false],
    ]);
  });

  it("sin metadatos: orden y modelo genérico", () => {
    expect(buildRoute(undefined).map((s) => s.label)).toEqual(["Tu orden", "Modelo"]);
  });

  it("ids únicos aunque se repita una herramienta", () => {
    const r = buildRoute({ route: "model", duration_ms: 1,
      tools: [{ name: "think", ok: true }, { name: "think", ok: true }] });
    expect(new Set(r.map((s) => s.id)).size).toBe(r.length);
  });
});

describe("formatos", () => {
  it("duración en ms o segundos con coma", () => {
    expect(formatDuration(320)).toBe("320 ms");
    expect(formatDuration(1840)).toBe("1,8 s");
  });
  it("nombre corto del modelo", () => {
    expect(modelLabel("gemini-3.5-flash")).toBe("Gemini");
    expect(modelLabel("qwen3.5:4b-q4_K_M")).toBe("qwen3.5");
    expect(modelLabel("")).toBe("Modelo");
  });
});

describe("failedRoute", () => {
  it("marca la estación donde se cortó", () => {
    expect(failedRoute("Servidor").map((s) => [s.label, s.ok])).toEqual([
      ["Tu orden", true], ["Servidor", false],
    ]);
  });
});
