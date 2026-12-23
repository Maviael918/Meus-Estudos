// Fase 88 — decisão do Presidente em 2026-12-19: abrir exceção de
// esclarecimento para preencher a cota vazia da Lei nº 001 agora,
// sem esperar 16/01/2027. Estado real conferido no servidor (só
// leitura): quotaDosesPerMonth = null, duas canetadas de ouro
// valendo (recurso 16/01/2027 e 18/01/2027). Preencher campo vazio
// não muda regra existente; mudar cota já definida ou texto da lei
// continua recusado. Nenhum valor é preenchido por ele.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const categories = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
expect(categories).toBeTruthy();

const t = new Function(
  categories + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  ["tribunalFormatDate", "tribunalIsValidDate", "tribunalLawNumberLabel",
   "tribunalLawPowerLabel", "tribunalLawNextPower", "tribunalLawVote",
   "tribunalUid", "tribunalLawReviewOpen", "tribunalDecreeCategory",
   "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate",
   "tribunalPresidentDecreeOpen", "tribunalPresidentDecreeWaitingAppeal",
   "tribunalDecreeAppealAvailable", "tribunalDecreeStatusLine",
   "tribunalLawSnapshot", "tribunalPresidentCleanPatch",
   "tribunalPresidentDecree", "tribunalLawExtinctionOpen"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalPresidentDecree, tribunalDecreeStatusLine };"
)();

// Lei no formato real dele: cota vazia + dois ouros valendo.
const leiReal = (extra = {}) => ({
  id: "lei-alcool", number: 1, title: "Lei do álcool zero", status: "ativa",
  text: "Art. 1º — Bebida controlada.", descricao: "Controle.", validade: "1 ano",
  punicao: "Pena de 1 a 6 meses sem beber.", quotaDosesPerMonth: null,
  articles: [{ number: 1, text: "Bebida controlada: uma taça em data especial, dentro da cota e no nível 1, sem utilizar veículo." }],
  pendingChange: null, reviewRequests: [], extinctionRequests: [], history: [],
  presidentDecrees: [
    { id: "ouro-1", category: "ouro", status: "valendo-sem-votacao", effectiveDate: "2026-12-17", appealAvailableDate: "2027-01-16", reason: "Bebida controlada.", votes: {} },
    { id: "ouro-2", category: "ouro", status: "valendo-sem-votacao", effectiveDate: "2026-12-18", appealAvailableDate: "2027-01-18", reason: "Retroativa.", retroactive: true, votes: {} }
  ],
  ...extra
});
// Patch como o formulário manda: todos os campos, só a cota muda.
const patchFormulario = (law, quota) => ({
  title: law.title, articles: law.articles, quotaDosesPerMonth: quota,
  descricao: law.descricao, validade: law.validade, punicao: law.punicao
});
const motivo = "Exceção de esclarecimento aberta pelo Presidente: preencher a cota que estava vazia, sem mudar regra existente.";

describe("Fase 88 — exceção de esclarecimento para cota vazia", () => {
  it("preencher cota vazia salva mesmo com ouro valendo, em qualquer categoria", () => {
    for (const category of ["ouro", "prata", "bronze"]) {
      const law = leiReal();
      const result = t.tribunalPresidentDecree(law, patchFormulario(law, 1), motivo, new Date("2026-12-19T11:30:00Z"), "2026-12-19", category);
      expect(result.ok, category).toBe(true);
      expect(result.law.quotaDosesPerMonth).toBe(1);
      expect(result.decree.clarificationException.by).toBe("presidente");
      expect(result.decree.clarificationException.date).toBe("2026-12-19");
      expect(t.tribunalDecreeStatusLine(result.decree, "2026-12-19")).toContain("Exceção de esclarecimento aberta pelo Presidente");
      // Histórico da lei registra a exceção com data e motivo.
      const hist = result.law.history.at(-1);
      expect(hist.reason).toContain("Exceção de esclarecimento aberta pelo Presidente em 19/12/2026");
      expect(hist.reason).toContain("cota vazia");
      // Os ouros anteriores continuam valendo, intactos.
      expect(result.law.presidentDecrees[0].status).toBe("valendo-sem-votacao");
      expect(result.law.presidentDecrees[1].status).toBe("valendo-sem-votacao");
    }
  });

  it("mudar cota já definida continua recusado com ouro valendo", () => {
    const law = leiReal({ quotaDosesPerMonth: 1 });
    const result = t.tribunalPresidentDecree(law, patchFormulario(law, 2), "Aumentar a cota.", new Date(), "2026-12-19", "ouro");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("canetada-aguardando-recurso");
  });

  it("mudar texto/artigo junto com a cota vazia continua recusado", () => {
    const law = leiReal();
    const patch = { ...patchFormulario(law, 1), articles: [{ number: 1, text: "Regra nova qualquer." }] };
    const result = t.tribunalPresidentDecree(law, patch, motivo, new Date(), "2026-12-19", "ouro");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("canetada-aguardando-recurso");
    const soTexto = t.tribunalPresidentDecree(law, { descricao: "Outra descrição." }, "Mudar.", new Date(), "2026-12-19", "ouro");
    expect(soTexto.error).toBe("canetada-aguardando-recurso");
  });

  it("outras travas intactas: correção/revisão/extinção em andamento barram", () => {
    const law = leiReal();
    const comCorrecao = { ...law, pendingChange: { requestedAt: "2026-12-19T10:00:00Z", reason: "x", votes: {} } };
    expect(t.tribunalPresidentDecree(comCorrecao, patchFormulario(law, 1), motivo, new Date(), "2026-12-19", "ouro").error).toBe("correcao-em-andamento");
    const comRevisao = { ...law, reviewRequests: [{ id: "r1", status: "aguardando", reason: "x", votes: {} }] };
    expect(t.tribunalPresidentDecree(comRevisao, patchFormulario(law, 1), motivo, new Date(), "2026-12-19", "ouro").error).toBe("revisao-em-andamento");
    const comExtincao = { ...law, extinctionRequests: [{ id: "e1", status: "aguardando", reason: "x", votes: {} }] };
    expect(t.tribunalPresidentDecree(comExtincao, patchFormulario(law, 1), motivo, new Date(), "2026-12-19", "ouro").error).toBe("extincao-em-andamento");
  });

  it("tela: aviso da exceção aberta, botão e motivo pré-preenchido editável", () => {
    expect(app).toContain("tribunal-law-quota-clarification");
    expect(app).toContain("Exceção de esclarecimento aberta pelo Presidente: como a cota está vazia, você pode preencher agora");
    expect(app).toContain('"🎯 Definir cota da lei"');
    expect(app).toContain("reasonInput.value = \"Exceção de esclarecimento aberta pelo Presidente: preencher a cota que estava vazia");
    // Advogado lê a cota definida do campo da lei.
    expect(app).toContain("Cota escrita no campo da lei:");
    // Sincronização preserva o registro da exceção.
    expect(app).toContain("clarificationException: entry.clarificationException");
  });

  it("nenhum valor de cota preenchido sozinho; cache v70", () => {
    expect(app).not.toContain("quotaDosesPerMonth: 1, // Fase 88");
    expect(sw).toContain("meus-estudos-v83");
  });
});
