// Fase 99 — contraste das Pautas/Corte Maior: cartão com fundo
// claro + texto claro era ilegível no iPhone (22/12/2026).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const tribunal = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const tema = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
function luminance(hex) {
  const c = hex.replace("#", "").match(/../g).map((h) => parseInt(h, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
describe("Fase 99 — contraste Pautas", () => {
  it("cartão da pauta sem fundo claro, texto claro legível", () => {
    expect(tribunal).not.toMatch(/\.tribunal-corte-pauta-item \{[^}]*#fdf6dd/);
    expect(tribunal).toContain(".tribunal-corte-pauta-item {");
    expect(tribunal).toContain("background: #101d33; color: #eef2f8;");
    expect(ratio("#101d33", "#eef2f8")).toBeGreaterThan(7);
    expect(ratio("#101d33", "#ffd75e")).toBeGreaterThan(7);
  });
  it("tema escuro cobre pauta, placar, versões e botões", () => {
    for (const cls of [".tribunal-pauta-item", ".tribunal-corte-versions-score",
      ".tribunal-corte-version", ".tribunal-pauta-decision-status",
      ".tribunal-pauta-appeal", ".tribunal-pauta-veto", ".tribunal-corte-veto-item"]) {
      expect(tema).toContain(cls);
    }
    expect(tema).toContain("background: var(--tema-cartao-2)");
    expect(sw).toContain("meus-estudos-v88");
  });
});
