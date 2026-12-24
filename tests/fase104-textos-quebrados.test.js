// Fase 104 — manutenção diária 2026-12-24: textos quebrados
// (mojibake) visíveis na tela: categoria "Água" das Finanças,
// botões de excluir "×" e o "QUESTÃO x DE y" dos Estudos.
// A categoria já salva (aparelho ou conta) é corrigida só no nome
// exato quebrado, pelo mesmo id — nada é apagado.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

// Ã seguido de byte de continuação = UTF-8 lido como Latin-1.
const MOJIBAKE = /Ã[\u0080-\u00bfÃ‚]|â€/;

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") { depth -= 1; if (!depth) return source.slice(start, i + 1); }
  }
  throw new Error(name);
}

const fixesConst = app.match(/const FINANCE_CATEGORY_NAME_FIXES = \{[^}]*\};/)?.[0];
expect(fixesConst).toBeTruthy();
const { financeCategoryNameFixed } = new Function(
  `${fixesConst};${extractFunction(app, "financeCategoryNameFixed")};return { financeCategoryNameFixed };`
)();

describe("Fase 104 — sem texto quebrado na tela", () => {
  it("app.js e index.html não têm mais mojibake visível", () => {
    expect(app).not.toMatch(MOJIBAKE);
    expect(index).not.toMatch(MOJIBAKE);
  });

  it("categoria padrão é Água e a já salva é corrigida pelo nome exato", () => {
    expect(app).toContain('"Água"');
    const broken = "\u00c3\u0081gua";
    expect(financeCategoryNameFixed(broken)).toBe("Água");
    // qualquer outro nome passa intacto, inclusive vazio/nulo
    expect(financeCategoryNameFixed("Alimentação")).toBe("Alimentação");
    expect(financeCategoryNameFixed("")).toBe("");
    expect(financeCategoryNameFixed(null)).toBe(null);
    expect(financeCategoryNameFixed(undefined)).toBe(undefined);
    // aplicada ao carregar do aparelho, da conta e nos lançamentos
    expect(app).toContain("name: financeCategoryNameFixed(item.name)");
    expect(app).toContain("name: financeCategoryNameFixed(category.name)");
    expect(app).toContain("categoryName: financeCategoryNameFixed(item.categoryName)");
    expect(app).toContain("categoryName: financeCategoryNameFixed(item.category_name)");
  });

  it("botões de excluir mostram × e Estudos mostra QUESTÃO", () => {
    expect(app.match(/textContent = "×"/g)).toHaveLength(3);
    expect(app).toContain("`QUESTÃO ${formatNumber(question.nextCursor)} DE ${formatNumber(question.poolSize)}`");
    expect(sw).toContain("meus-estudos-v88");
  });
});
