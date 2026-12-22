// Cobertura da Fase 63 (reporte dele 2026-12-16) — "na descrição da
// lei não consigo preencher ou adicionar, não tem esse botão".
// Causa: o botão "✏️ Escrever descrição, validade e punição" da
// Fase 48 só aparecia em lei em PROPOSTA; a Lei nº 003 entrou em
// vigor com a descrição em branco e ficou sem caminho óbvio.
// Correção: na página da lei em vigor, na seção "📌 Descrição,
// validade e punição", aparece botão grande de escrever (campo
// vazio) ou editar (preenchido). Completar lei em vigor passa pela
// canetada do Presidente (vale na hora, corte revisa depois) —
// regras do Tribunal intactas. Com votação em andamento, aviso
// explica em vez de botão.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

describe("Fase 63 — botão de descrição na lei em vigor", () => {
  it("botão aparece para lei ativa, não só proposta", () => {
    expect(app).toContain('if (law.status === "ativa") {');
    expect(app).toContain("tribunal-law-complete-active-toggle");
    expect(app).toContain('"✏️ Escrever descrição, validade e punição"');
    expect(app).toContain('"✏️ Editar descrição, validade e punição"');
    // O caminho da proposta (Fase 48) continua existindo.
    expect(app).toContain('if (law.status === "proposta" && (!descricaoText');
  });

  it("botão fica na seção da descrição e é grande", () => {
    expect(app).toContain("lawSectionDetails.append(activeToggle, activeBox);");
    expect(css).toContain(".tribunal-law-complete-active-toggle {");
    expect(css).toContain("min-height: 56px;");
    expect(css).toContain("width: 100%;");
  });

  it("salvar passa pela canetada, com motivo obrigatório e fluxo explicado", () => {
    expect(app).toContain("tribunalPresidentDecree(law, {");
    expect(app).toContain("completar passa pela 🖊️ canetada do Presidente: vale na hora");
    expect(app).toContain("Motivo da canetada (obrigatório — a corte lê antes de votar)");
    expect(app).toContain('"🖊️ Salvar com canetada — vale na hora"');
    // Nada é inventado: campos começam com o que ele já escreveu.
    expect(app).toContain('fieldInput.value = typeof law[field] === "string" ? law[field] : "";');
  });

  it("com votação em andamento, aviso explica em vez de botão", () => {
    expect(app).toContain("tribunal-law-complete-blocked");
    expect(app).toContain("o botão de completar aparece assim que a corte decidir");
    expect(app).toContain("tribunalLawReviewOpen(law)");
    expect(app).toContain("tribunalPresidentDecreeOpen(law)");
  });

  it("service worker atualizado para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v77");
  });
});
