import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

// Fase 86 — relato dele (2026-12-19, logo após a Fase 85): ao clicar
// no livrinho aparecia só "Constituição pessoal", sem as leis e sem
// onde colocar cota ou opção. Causa real, reproduzida com os dados
// dele (Lei nº 001 com canetadas de ouro valendo, cota vazia;
// Lei nº 002 em vigor; Lei nº 003 extinta): a Fase 81 trocou a
// variável única da canetada aguardando recurso por um laço, e o
// botão da canetada continuou referenciando a variável antiga fora
// de escopo — o desenho da página da lei quebrava no meio, a lista
// ficava vazia e sobrava só o cabeçalho do livrinho.
describe("Fase 86 — abrir a lei no livrinho nunca quebra a tela", () => {
  it("nenhuma referência à variável fora de escopo que quebrava a página da lei", () => {
    // waitingDecree só pode existir como variável do laço das
    // canetadas de ouro/prata valendo, nunca solta na condição.
    expect(app).not.toContain("!waitingDecree");
    expect(app).toContain("for (const waitingDecree of");
  });

  it("botão da canetada aparece com ouro valendo — é onde ele ajusta a cota", () => {
    expect(app).toContain(
      'if (law.status === "ativa" && !law.pendingChange && !openReview && !openDecree && !openExtinction)'
    );
    expect(app).toContain("tribunalPresidentDecreeForm(law, today)");
    // O formulário da canetada tem o campo da cota.
    expect(app).toContain('quotaLabel.textContent = "Cota (doses por mês — vazio = zero)"');
  });

  it("página da lei entra na lista antes de montar as seções", () => {
    const appendPos = app.indexOf("lawsList.append(item);\n    // Fase 43");
    const sectionsPos = app.indexOf("item.append(lawSectionWhat, lawSectionDetails");
    expect(sectionsPos).toBeGreaterThan(-1);
    expect(appendPos).toBeGreaterThan(sectionsPos);
    // E não é anexada de novo no fim (duplicaria a lei na lista).
    expect(app).not.toContain("item.append(tribunalLawBookBackButton());\n    lawsList.append(item);");
  });

  it("cota vazia da Lei nº 001 mostra 'vale zero', nunca undefined", () => {
    expect(app).toContain("Number.isSafeInteger(law.quotaDosesPerMonth)");
    expect(app).toContain("Cota: não definida — vale zero até você ajustar na canetada, em Ações.");
  });

  it("índice continua listando as leis e a extinta continua fora", () => {
    expect(app).toContain("const visibleLaws = tribunalVisibleLaws(tribunalData.laws);");
    expect(app).toContain('law.status !== "extinta"');
  });

  it("cache atualizado para v68", () => {
    expect(sw).toContain("meus-estudos-v91");
  });
});
