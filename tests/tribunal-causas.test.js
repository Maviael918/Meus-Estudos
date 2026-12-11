import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  // Tenta primeiro a forma de uma linha (ex.: ["negado", ...]); se não
  // for de uma linha, cai na forma multi-linha terminada por "\n];".
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" +
  extractConst(app, "TRIBUNAL_CAUSES") + ";" +
  extractConst(app, "TRIBUNAL_GENERIC_KEYWORDS") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalParseAmountCents") + ";" +
  extractFunction(app, "tribunalCauseScore") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalAskJudge") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { TRIBUNAL_CAUSES, tribunalNormalizeText, tribunalParseAmountCents, tribunalAskJudge, initialTribunalData, normalizeTribunalData };"
)();

const { TRIBUNAL_CAUSES, tribunalNormalizeText, tribunalParseAmountCents, tribunalAskJudge, initialTribunalData, normalizeTribunalData } = tribunal;

const context = (overrides = {}) => ({
  today: "2027-01-15",
  laws,
  carMonthSpentCents: 10000,
  carMonthlyBudgetCents: 25000,
  precedents: [],
  ...overrides
});

// As leis padrão são recriadas aqui porque tribunalDefaultLaws só existe
// dentro do `new Function` acima, não no escopo deste módulo.
const laws = [{ id: "lei-alcool-zero-1ano", title: "Lei Seca", text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano.", reason: "Alto índice de descontrole com álcool.", startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null }];

describe("banco de causas do juiz (Fase 11)", () => {
  it("tem dezenas de entradas cobrindo bebidas, finanças e estudos", () => {
    expect(TRIBUNAL_CAUSES.length).toBeGreaterThanOrEqual(20);
    const areas = new Set(TRIBUNAL_CAUSES.map((entry) => entry.area));
    expect(areas.has("bebidas")).toBe(true);
    expect(areas.has("financas")).toBe(true);
    expect(areas.has("estudos")).toBe(true);
    expect(TRIBUNAL_CAUSES.filter((entry) => entry.area === "bebidas").length).toBeGreaterThanOrEqual(5);
    expect(TRIBUNAL_CAUSES.filter((entry) => entry.area === "financas").length).toBeGreaterThanOrEqual(5);
    expect(TRIBUNAL_CAUSES.filter((entry) => entry.area === "estudos").length).toBeGreaterThanOrEqual(5);
    for (const entry of TRIBUNAL_CAUSES) {
      expect(entry.id).toBeTruthy();
      expect(entry.keywords.length).toBeGreaterThan(0);
      expect(["permitido", "negado", "condicoes", "dinamico"]).toContain(entry.verdict);
      expect(entry.reason || entry.verdict === "dinamico").toBeTruthy();
    }
  });

  it("normaliza texto: minúsculas, sem acento e sem pontuação", () => {
    expect(tribunalNormalizeText("POSSO USAR VINHO COMO TEMPERO?")).toBe("posso usar vinho como tempero");
    expect(tribunalNormalizeText("Culinária, reunião, coração")).toBe("culinaria reuniao coracao");
    expect(tribunalNormalizeText("")).toBe("");
    expect(tribunalNormalizeText(null)).toBe("");
  });

  it("lê valores em reais da pergunta", () => {
    expect(tribunalParseAmountCents("Trocar os pneus por R$ 480,00")).toBe(48000);
    expect(tribunalParseAmountCents("custa 300 reais")).toBe(30000);
    expect(tribunalParseAmountCents("sem valor aqui")).toBeNull();
  });
});

describe("perguntar ao juiz: bebidas (Fase 11)", () => {
  it("vinho como tempero é negado, explicando a lei e sugerindo substitutos", () => {
    const result = tribunalAskJudge("Posso usar vinho como tempero?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.source).toBe("causa");
    expect(result.entryId).toBe("vinho-tempero");
    expect(result.verdict).toBe("negado");
    expect(result.reason).toContain("Lei Seca");
    expect(result.suggestion).toContain("suco de uva");
  });

  it("vinho como tempero sem acento e em maiúsculas também é negado", () => {
    const result = tribunalAskJudge("POSSO USAR VINHO COMO TEMPERO NA RECEITA?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("vinho-tempero");
    expect(result.verdict).toBe("negado");
  });

  it("a entrada mais específica vence: vinho + tempero ganha da causa genérica de bebida", () => {
    const result = tribunalAskJudge("Posso cozinhar com vinho para o molho?", context({ laws }));
    expect(result.entryId).toBe("vinho-tempero");
  });

  it("beber na festa é negado enquanto a lei está ativa", () => {
    const result = tribunalAskJudge("Posso beber uma cerveja na festa?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.verdict).toBe("negado");
    expect(result.reason).toContain("Lei Seca");
  });

  it("sinônimos caem no tema álcool: cerveja e beber levam ao veredito da festa", () => {
    const result = tribunalAskJudge("Posso beber no churrasco com os amigos?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("beber-festa");
    expect(result.verdict).toBe("negado");
  });

  it("cerveja sem álcool não é negada — vira permitido com condições", () => {
    const result = tribunalAskJudge("Posso tomar cerveja sem álcool?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("cerveja-sem-alcool");
    expect(result.verdict).toBe("condicoes");
    expect(result.reason).not.toContain("Negado pela Lei");
  });

  it("depois que a lei vence, o vinho como tempero deixa de ser negado", () => {
    const result = tribunalAskJudge("Posso usar vinho como tempero?", context({ laws, today: "2027-12-08" }));
    expect(result.matched).toBe(true);
    expect(result.verdict).toBe("condicoes");
    expect(result.reason).not.toContain("Negado pela Lei");
  });

  it("beber água não cai no tema álcool: palavra genérica sozinha não basta", () => {
    const result = tribunalAskJudge("Posso beber água durante o estudo?", context({ laws }));
    expect(result.matched).toBe(false);
  });
});

describe("perguntar ao juiz: finanças e estudos (Fase 11)", () => {
  it("compra do carro acima da cota é negada, citando a cota", () => {
    const result = tribunalAskJudge("Posso trocar os pneus do carro por R$ 200,00?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("carro-cota");
    expect(result.verdict).toBe("negado");
    expect(result.reason).toMatch(/R\$\s200,00/);
    expect(result.reason).toMatch(/R\$\s250,00/);
  });

  it("compra parcelada do carro vira permitido com condições sobre as parcelas", () => {
    const result = tribunalAskJudge("Posso parcelar o conserto do carro em 3 parcelas?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("carro-parcelado");
    expect(result.verdict).toBe("condicoes");
    expect(result.reason.toLowerCase()).toContain("parcela");
  });

  it("curso pago vira permitido com condições", () => {
    const result = tribunalAskJudge("Posso pagar um curso online de R$ 150?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("curso-pago");
    expect(result.verdict).toBe("condicoes");
  });

  it("material de estudo vira permitido com condições", () => {
    const result = tribunalAskJudge("Posso comprar uma apostila nova?", context({ laws }));
    expect(result.matched).toBe(true);
    expect(result.entryId).toBe("material-estudo");
    expect(result.verdict).toBe("condicoes");
  });
});

describe("perguntar ao juiz: sem resposta e aprendizado (Fase 11)", () => {
  it("pergunta sem entrada pede mais detalhes e devolve a pergunta para levar ao tribunal", () => {
    const question = "Posso pintar a casa de azul no fim de semana?";
    const result = tribunalAskJudge(question, context({ laws }));
    expect(result.matched).toBe(false);
    expect(result.verdict).toBeNull();
    expect(result.reason).toContain("mais detalhes");
    expect(result.prefill).toBe(question);
  });

  it("um caso julgado vira precedente e a segunda pergunta parecida usa esse precedente", () => {
    const precedent = { id: "caso-1", type: "outro", description: "Comprar uma bicicleta nova por R$ 400", amountCents: 40000, createdAt: "2027-01-15T10:00:00.000Z", verdict: "negado", reason: "Negado: não cabe no orçamento deste mês.", lawId: null, appeal: null };
    const result = tribunalAskJudge("Posso comprar uma bicicleta nova?", context({ laws, precedents: [precedent] }));
    expect(result.matched).toBe(true);
    expect(result.source).toBe("precedente");
    expect(result.verdict).toBe("negado");
    expect(result.reason).toContain("jurisprudência");
  });

  it("a pergunta vazia não casa com nada", () => {
    expect(tribunalAskJudge("   ", context({ laws })).matched).toBe(false);
    expect(tribunalAskJudge("", context({ laws })).matched).toBe(false);
  });
});

describe("banco de causas na página e nos dados (Fase 11)", () => {
  it("os dados do tribunal ganham a versão do banco de causas", () => {
    expect(initialTribunalData().causesVersion).toBe(1);
    expect(normalizeTribunalData({}).causesVersion).toBe(1);
    expect(normalizeTribunalData({ causesVersion: 1, laws: [], cases: [], breaches: [] }).causesVersion).toBe(1);
  });

  it("o avatar do juiz e o formulário de pergunta saíram da tela (Fase 23) — o banco de causas continua", () => {
    expect(page).not.toContain('src="tribunal-juiz-avatar.webp"');
    expect(page).not.toContain('alt="Avatar do Juiz do Controle');
    expect(page).not.toContain('id="tribunal-ask-form"');
    expect(page).not.toContain('id="tribunal-ask-question"');
    expect(page).not.toContain('id="tribunal-ask-answer"');
    expect(page).not.toContain('id="tribunal-ask-to-case"');
    expect(page).not.toContain("Perguntar ao juiz");
    expect(app).toContain("function submitTribunalAsk(");
    expect(app).toContain("function tribunalAskJudge(");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
  });
});
