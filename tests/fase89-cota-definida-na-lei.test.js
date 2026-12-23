// Fase 89 — palavras do Presidente em 2026-12-19: a cota é
// definida NA LEI, não editada na cota solta. Bebidas permitidas
// apenas cerveja e vinho; 1 litro de vinho no mês OU 5 latinhas
// de cerveja no mês; no máximo 3 taças ou 3 latinhas no dia.
// Estado real conferido no servidor (só leitura): Lei nº 001 com
// 4 artigos, cota vazia, dois ouros valendo, vídeo sem registro.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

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
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0]
    || source.match(new RegExp(`const ${name} = "[^"]*"`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_QUOTA_RULE_TEXT") + ";" +
  extractConst(app, "TRIBUNAL_QUOTA_RULE_ARTICLES") + ";" +
  'const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool";' +
  ["tribunalLawPowerLabel", "tribunalCriteriaScore", "tribunalDefaultLaws",
   "initialTribunalData", "normalizeTribunalData", "tribunalLawQuotaLine",
   "tribunalLawQuotaDefined"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { normalizeTribunalData, tribunalLawQuotaLine, tribunalLawQuotaDefined, TRIBUNAL_QUOTA_RULE_TEXT };"
)();

// Lei nº 001 no formato real dele (servidor, 2026-12-19).
const estadoReal = () => ({
  version: 1, updatedAt: "2026-12-19T11:00:00.000Z", cases: [], breaches: [],
  hearings: [], diary: [], accusations: [], lawDrafts: [], malacaStories: [],
  lawyerConsultations: [], votingExceptions: [],
  laws: [{
    id: "lei-alcool", number: 1, title: "Lei do álcool zero", status: "ativa",
    text: "Art. 1º — Nenhuma bebida.", reason: "Controle.",
    descricao: "Controle.", validade: "De 07/12/2026 a 07/12/2027.",
    punicao: "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.",
    startDate: "2026-12-07", endDate: "2027-12-07", stance: "negado",
    quotaDosesPerMonth: null, bebidaControladaVideo: true, niveisEmbriaguez: true,
    emManutencao: true, riskVideoWatchHistory: [], linkedLawIds: [], powers: null,
    pendingChange: null, reviewRequests: [], extinctionRequests: [],
    articles: [
      { number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 mês" },
      { number: 2, text: "Bebida controlada: uma taça em data especial, dentro da cota e no nível 1, sem utilizar veículo, pelo risco — dirigir depois é crime." },
      { number: 3, text: "Antes da taça, assistir a vídeo sobre bebidas e riscos de pelo menos 5 minutos e registrar; só depois disso a taça está liberada." },
      { number: 4, text: "Passou do controle ou da cota, ou pegou veículo: crime, com sentença na hora, sem julgamento." }
    ],
    presidentDecrees: [
      { id: "ouro-1", category: "ouro", status: "valendo-sem-votacao", effectiveDate: "2026-12-17", appealAvailableDate: "2027-01-16", reason: "Bebida controlada.", requestedAt: "2026-12-17T14:36:47.000Z", votes: {}, patch: {}, before: {}, after: {} },
      { id: "ouro-2", category: "ouro", status: "valendo-sem-votacao", effectiveDate: "2026-12-18", appealAvailableDate: "2027-01-18", reason: "Retroativa.", retroactive: true, requestedAt: "2026-12-18T20:00:00.000Z", votes: {}, patch: {}, before: {}, after: {} }
    ],
    history: [{ kind: "canetada", requestedAt: "2026-12-17T14:36:47.000Z", requestedBy: "Presidente Maviael", reason: "Bebida controlada.", appliedAt: "2026-12-17T14:36:47.000Z", patch: {}, votes: {}, effectiveDate: "2026-12-17", outcome: "aprovado", decidedAt: "2026-12-17T14:36:47.000Z" }]
  }]
});

describe("Fase 89 — cota definida na lei: cerveja e vinho", () => {
  it("regra entra como artigos da Lei nº 001, nas palavras dele", () => {
    const law = t.normalizeTribunalData(estadoReal()).laws[0];
    const texts = law.articles.map((a) => a.text);
    expect(texts).toContain("Bebidas permitidas: apenas cerveja e vinho. Cota mensal: 1 litro de vinho OU 5 latinhas de cerveja no mês.");
    expect(texts).toContain("Teto diário: no máximo 3 taças de vinho ou 3 latinhas de cerveja no dia, dentro da cota mensal e das demais condições desta lei.");
    // Condições antigas intactas: data especial, vídeo, sem veículo, crime.
    expect(texts.some((x) => x.includes("data especial") && x.includes("sem utilizar veículo"))).toBe(true);
    expect(texts.some((x) => x.includes("vídeo sobre bebidas e riscos de pelo menos 5 minutos"))).toBe(true);
    expect(texts.some((x) => x.includes("crime, com sentença na hora"))).toBe(true);
  });

  it("cota não fica vazia/zero e a linha mostra a regra completa, sem dose solta", () => {
    const law = t.normalizeTribunalData(estadoReal()).laws[0];
    expect(law.quotaRule).toBe(t.TRIBUNAL_QUOTA_RULE_TEXT);
    expect(law.quotaDosesPerMonth).toBe(5);
    expect(t.tribunalLawQuotaDefined(law)).toBe(true);
    const line = t.tribunalLawQuotaLine(law);
    expect(line).toContain("1 litro de vinho OU 5 latinhas de cerveja no mês");
    expect(line).toContain("no máximo 3 taças de vinho ou 3 latinhas de cerveja no dia");
    expect(line).not.toContain("vale zero");
  });

  it("histórico e canetada de esclarecimento registrados; ouros anteriores intactos", () => {
    const law = t.normalizeTribunalData(estadoReal()).laws[0];
    const decree = law.presidentDecrees.find((d) => d.id === "canetada-esclarecimento-cota-2026-12-19");
    expect(decree.category).toBe("ouro");
    expect(decree.status).toBe("valendo-sem-votacao");
    expect(decree.clarificationException.by).toBe("presidente");
    expect(decree.reason).toContain("1 litro de vinho no mês ou 5 latinhas de cerveja no mês");
    expect(law.history.at(-1).reason).toContain("cota definida na lei em 19/12/2026");
    expect(law.presidentDecrees[0].status).toBe("valendo-sem-votacao");
    expect(law.presidentDecrees[1].status).toBe("valendo-sem-votacao");
  });

  it("não duplica ao reler o estado já com a regra (sync)", () => {
    const once = t.normalizeTribunalData(estadoReal());
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(once)));
    const law = twice.laws[0];
    expect(law.articles.filter((a) => a.text.includes("Bebidas permitidas"))).toHaveLength(1);
    expect(law.presidentDecrees.filter((d) => d.id === "canetada-esclarecimento-cota-2026-12-19")).toHaveLength(1);
    expect(law.quotaRule).toBe(t.TRIBUNAL_QUOTA_RULE_TEXT);
  });

  it("Advogado e tela leem a cota definida na lei; cache v71", () => {
    expect(app).toContain("Cota definida na lei: ${law.quotaRule.trim()}");
    expect(app).toContain("quotaLine.textContent = tribunalLawQuotaLine(law);");
    expect(app).toContain('addSection("Cota", [tribunalLawQuotaLine(data)]);');
    expect(sw).toContain("meus-estudos-v81");
  });
});
