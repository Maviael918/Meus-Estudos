import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// Os textos exatos que o usuário aprovou: Izaquiel é o eu do bem (o que
// pensa antes de agir) e Cay é o eu do mal (o impulsivo). O Advogado
// defende Izaquiel; o réu do caso é Cay. São nomes dos dois eus dele,
// não personagens novos: nada de anjo/diabo, mascote, jogo ou voz.
const ADVOGADO_ROLE = "O Advogado defende Izaquiel — o eu que pensa antes de agir e toma a melhor decisão.";
const REU_CAY = "Réu: Cay — o eu impulsivo";
const RECURSO_CAY = "pedido de Cay, o eu impulsivo";

describe("Fase 34 — os dois eus têm nome: Izaquiel e Cay", () => {
  it("o painel do Advogado diz que ele defende Izaquiel, o eu que pensa", () => {
    expect(tribunalSection).toContain(ADVOGADO_ROLE);
    const titleAt = tribunalSection.indexOf('id="tribunal-advogado-title"');
    const roleAt = tribunalSection.indexOf(ADVOGADO_ROLE);
    const analysisAt = tribunalSection.indexOf('id="tribunal-advogado-analysis"');
    expect(titleAt).toBeGreaterThanOrEqual(0);
    expect(roleAt).toBeGreaterThan(titleAt);
    expect(analysisAt).toBeGreaterThan(roleAt);
  });

  it("o cartão do caso mostra o réu: Cay, o eu impulsivo", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain(REU_CAY);
    // O rótulo vem depois da descrição e antes da decisão do juiz.
    expect(card.indexOf(REU_CAY)).toBeGreaterThan(card.indexOf("caseRecord.description"));
    expect(card.indexOf(REU_CAY)).toBeLessThan(card.indexOf("Decisão do juiz:"));
  });

  it("o painel da audiência rotula o argumento do recurso como pedido de Cay", () => {
    const hearings = extractFunction(app, "renderTribunalHearings");
    expect(hearings).toContain("Argumento do recurso:");
    expect(hearings).toContain(RECURSO_CAY);
    // O texto antigo do recurso continua intacto (só ganhou o rótulo).
    expect(hearings).toContain("Argumento do recurso: ${hearing.argument}");
  });

  it("o rótulo do Advogado tem regra de margem no CSS, sem cor própria (herda o tema)", () => {
    expect(css).toContain(".tribunal-advogado-role");
    const rule = css.slice(css.indexOf(".tribunal-advogado-role"));
    expect(rule).toContain("margin: 0 0 12px;");
    expect(rule.slice(0, rule.indexOf("}"))).not.toContain("color:");
  });

  it("as regras de julgamento, audiência e sync continuam intactas", () => {
    for (const name of ["tribunalJudgeCase", "tribunalHoldHearing", "tribunalResolveSync", "tribunalAppeal", "tribunalMinimalCaseElement", "renderTribunalHearings", "tribunalAdvogadoAnalise"]) {
      expect(app).toContain(`function ${name}(`);
    }
  });

  it("nada de anjo, diabo, mascote, Phaser ou voz falada foi introduzido", () => {
    for (const word of ["anjo", "diabo", "mascote", "phaser", "speechsynthesis"]) {
      expect(app.toLowerCase()).not.toContain(word);
      expect(tribunalSection.toLowerCase()).not.toContain(word);
    }
    // Os três textos novos, por si, não trazem jogo, voz nem carinho.
    for (const text of [ADVOGADO_ROLE, REU_CAY, RECURSO_CAY]) {
      expect(text.toLowerCase()).not.toMatch(/anjo|diabo|jogo|voz|carinho|mascote/);
    }
  });
});
