// Fase 73 (2026-12-17): ele não encontrou a opção consultar — a aba
// era a 10ª de 11, fora da primeira tela. Botão grande no Início e
// aba logo depois do Início.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

describe("Fase 73 — consultar advogado fácil de achar", () => {
  it("botão grande no Início, antes da Pauta do dia", () => {
    const btn = html.indexOf('id="tribunal-lawyer-open"');
    const pauta = html.indexOf("📋 Pauta do dia");
    const inicio = html.indexOf('id="tribunal-page-inicio"');
    expect(btn).toBeGreaterThan(inicio);
    expect(btn).toBeLessThan(pauta);
    expect(html).toContain("🧑‍⚖️ Consultar meu advogado");
    expect(css).toContain(".tribunal-lawyer-big-button");
    expect(css).toContain("width: 100%");
  });
  it("botão abre a página do advogado", () => {
    expect(app).toContain('byId("tribunal-lawyer-open")?.addEventListener("click", () => showTribunalPage("advogado"))');
    expect(html).toContain('id="tribunal-page-advogado"');
  });
  it("aba consultar é a segunda, logo depois do Início", () => {
    const tabs = [...html.matchAll(/data-tribunal-page="([a-z]+)"/g)].map((m) => m[1]);
    expect(tabs[0]).toBe("inicio");
    expect(tabs[1]).toBe("pautas"); // Fase 98: Pautas logo depois do Início
    expect(tabs[2]).toBe("advogado");
    expect(tabs).toHaveLength(12); // Fase 107: Jogar caso removido
  });
  it("cache sobe para v55", () => {
    expect(sw).toContain("meus-estudos-v92");
  });
});
