import { describe, expect, it } from "vitest";
import { linkPath, NODES } from "./nodes";

describe("nodes", () => {
  it("el servidor es el único intercambio", () => {
    expect(NODES.filter((n) => n.interchange).map((n) => n.id)).toEqual(["server"]);
  });
  it("las fases futuras coinciden con el roadmap", () => {
    const future = Object.fromEntries(NODES.filter((n) => n.phase).map((n) => [n.id, n.phase]));
    expect(future).toEqual({ voice: 2, pi: 3, esp32: 5 });
  });
  it("linkPath dobla solo a 45 grados", () => {
    expect(linkPath({ x: 50, y: 45 }, { x: 84, y: 72 })).toBe("M50 45 H57 L84 72");
    expect(linkPath({ x: 50, y: 45 }, { x: 50, y: 92 })).toBe("M50 45 V92 L50 92");
  });
});
