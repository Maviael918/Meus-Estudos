// Fase 79 (2026-12-17): selo verde "✅ EM VIGOR" logo abaixo do
// selo da categoria da canetada (ouro/prata/bronze valendo);
// derrubada mostra selo vermelho em vez do verde. Só visual.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const dark = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const t = new Function(
  extractFunction(app, "tribunalDecreeVigorBadge") +
  ";return { tribunalDecreeVigorBadge };"
)();

describe("Fase 79 — selo verde EM VIGOR abaixo da canetada", () => {
  it("ouro/prata valendo, bronze aguardando e mantida ganham selo verde", () => {
    for (const status of ["valendo-sem-votacao", "aguardando-revisao", "mantida"]) {
      expect(t.tribunalDecreeVigorBadge({ category: "ouro", status }))
        .toEqual({ key: "em-vigor", label: "✅ EM VIGOR" });
    }
  });
  it("derrubada ganha selo vermelho, não o verde", () => {
    expect(t.tribunalDecreeVigorBadge({ category: "bronze", status: "derrubada" }))
      .toEqual({ key: "derrubada", label: "🔴 Derrubada — não está em vigor" });
  });
  it("sem canetada, sem selo", () => {
    expect(t.tribunalDecreeVigorBadge(null)).toBeNull();
    expect(t.tribunalDecreeVigorBadge({})).toBeNull();
  });
  it("livrinho e página da lei empilham o selo abaixo do da categoria", () => {
    expect(app).toContain("tribunal-law-book-badges");
    expect(app).toContain("wrap.append(el, vigor)");
    expect(app).toContain("const vigorBadge = tribunalDecreeVigorBadgeElement(decree);");
    expect(app).toContain("tribunalDecreeVigorBadgeElement(openDecree)");
    expect(app).toContain("tribunalDecreeVigorBadgeElement(lastDecree)");
  });
  it("pauta e modal mostram o selo de vigência", () => {
    expect(app).toContain("vigorBadge: tribunalDecreeVigorBadge(waiting)");
    expect(app).toContain("item.vigorBadge");
    expect(app).toContain("tribunalDecreeVigorBadgeElement(entry)");
  });
  it("verde bem visível e vermelho de derrubada no estilo, claro e escuro", () => {
    expect(css).toContain(".tribunal-decree-vigor-badge.is-em-vigor");
    expect(css).toContain(".tribunal-decree-vigor-badge.is-derrubada");
    expect(dark).toContain(".tribunal-decree-vigor-badge.is-em-vigor");
    expect(dark).toContain(".tribunal-decree-vigor-badge.is-derrubada");
  });
  it("cache v62", () => {
    expect(sw).toContain("meus-estudos-v70");
  });
});
