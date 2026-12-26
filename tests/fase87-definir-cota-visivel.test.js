import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

// Fase 87 — relato dele (2026-12-19): falaram da cota vazia da
// Lei nº 001, mas ele não via opção para colocar a cota. Estado real
// conferido no servidor: quotaDosesPerMonth = null (vale zero),
// vídeo de riscos sem registro, duas canetadas de ouro valendo
// (recurso a partir de 16/01/2027 e 18/01/2027), sentença encerrada
// pela canetada retroativa. A opção existia escondida no formulário
// da canetada em Ações — e, com ouro valendo, salvar uma nova
// canetada é recusado pela regra atual.
describe("Fase 87 — opção de definir a cota visível na página da lei", () => {
  it("botão grande Definir cota logo abaixo da linha da cota", () => {
    expect(app).toContain('"🎯 Definir cota da lei"');
    expect(app).toContain('"🎯 Ajustar cota da lei"');
    expect(app).toContain("tribunal-law-quota-define");
    const quotaPos = app.indexOf("lawSectionWhat.append(quotaLine);");
    const buttonPos = app.indexOf("lawSectionWhat.append(quotaButton);");
    expect(quotaPos).toBeGreaterThan(-1);
    expect(buttonPos).toBeGreaterThan(quotaPos);
    expect(css).toContain(".tribunal-law-quota-define");
    expect(css).toContain("min-height: 56px");
  });

  it("botão abre a canetada já no campo da cota", () => {
    expect(app).toContain('document.querySelector(".tribunal-president-quota")');
    expect(app).toContain("quotaInput.focus()");
  });

  it("avisa na tela quando ouro valendo recusa nova canetada", () => {
    expect(app).toContain("tribunal-law-quota-blocked");
    // Fase 88: ele decidiu abrir a exceção de esclarecimento para
    // cota vazia; mudar cota definida/texto continua recusado.
    expect(app).toContain("Exceção de esclarecimento aberta pelo Presidente");
    expect(app).toContain('if (tribunalPresidentDecreeWaitingAppeal(law) && !quotaClarification) return { ok: false, error: "canetada-aguardando-recurso" };');
  });

  it("nenhum valor de cota é inventado ou preenchido sozinho", () => {
    expect(app).not.toContain("quotaDosesPerMonth: 1, // Fase 87");
    expect(app).toContain("Cota: não definida — vale zero até você ajustar na canetada, em Ações.");
  });

  it("cache atualizado para v70", () => {
    expect(sw).toContain("meus-estudos-v93");
  });
});
