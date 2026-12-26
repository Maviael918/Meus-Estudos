// Fase 98 — opção clara 📋 Pautas no Tribunal: ele não
// encontrava a pauta do seguro enterrada na Corte Maior.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
describe("Fase 98 — Pautas visível", () => {
  it("aba Pautas logo depois do Início e botão grande no Início", () => {
    expect(html.indexOf('data-tribunal-page="pautas"')).toBeGreaterThan(html.indexOf('data-tribunal-page="inicio"'));
    expect(html.indexOf('data-tribunal-page="pautas"')).toBeLessThan(html.indexOf('data-tribunal-page="advogado"'));
    expect(html).toContain('id="tribunal-pautas-open"');
    expect(html).toContain('id="tribunal-page-pautas"');
    expect(html).toContain('id="tribunal-pautas-list"');
  });
  it("página registrada e renderizada com paginação", () => {
    expect(app).toContain('"inicio", "pautas"');
    expect(app).toContain("function renderTribunalPautas(today)");
    expect(app).toContain("renderTribunalPautas(today)");
    expect(app).toContain('applyListPagination(list, `tribunal-pautas-${estado}`, 3)'); // Fase 107: paginação por grupo
    expect(app).toContain('showTribunalPage("pautas")');
  });
  it("pauta do seguro com placar, versões e Recorrer/Vetar", () => {
    expect(app).toContain("tribunalCorteMaiorPautaVotesElements(entry)");
    expect(app).toContain("tribunal-pauta-appeal");
    expect(app).toContain("tribunal-pauta-veto");
    expect(app).toContain("Aguardando o Presidente");
    expect(sw).toContain("meus-estudos-v93");
  });
});
