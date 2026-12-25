// Fase 66 (aprovado por ele 2026-12-16: "Faça tudo que vc pensou
// gostei") — pauta do dia, livro de precedentes e ficha de cada
// ministro. Só leitura dos dados reais: nenhuma regra muda, lei
// extinta continua fora das telas.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const t = new Function(
  decreeCategoriesSource + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTERS") + ";" +
  extractConst(app, "TRIBUNAL_VOTING_KIND_LABELS") + ";" +
  extractFunction(app, "tribunalLawNumberLabel") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawVoteLabel") + ";" +
  extractFunction(app, "tribunalLawScoreboard") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalPresidentDecreeOpen") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalDecreeCategory") + ";" +
  extractFunction(app, "tribunalDecreeCategoryLabel") + ";" +
  extractFunction(app, "tribunalDecreeAppealDate") + ";" +
  extractFunction(app, "tribunalPresidentDecreeWaitingAppeal") + ";" +
  extractFunction(app, "tribunalDecreeAppealAvailable") + ";" +
  extractFunction(app, "tribunalDecreeStatusLine") + ";" +
  extractFunction(app, "tribunalAdvogadoDecreeNote") + ";" +
  extractFunction(app, "tribunalLawExtinctionOpen") + ";" +
  extractFunction(app, "tribunalVisibleLaws") + ";" +
  extractFunction(app, "tribunalCondenacaoStatus") + ";" +
  extractFunction(app, "tribunalActiveCondenacoes") + ";" +
  extractFunction(app, "tribunalOpenLawVotings") + ";" +
  "const TRIBUNAL_VOTING_EXCEPTION_LOCK_DAYS = 30;" +
  extractFunction(app, "tribunalVotingExceptionsSorted") + ";" +
  extractFunction(app, "tribunalVotingExceptionLock") + ";" +
  extractFunction(app, "tribunalVotingExceptionStatusLine") + ";" +
  extractFunction(app, "tribunalVotingExceptionOpenFor") + ";" +
  extractFunction(app, "tribunalVotingKindLabel") + ";" +
  extractFunction(app, "tribunalDayAgenda") + ";" +
  extractFunction(app, "tribunalPrecedents") + ";" +
  extractFunction(app, "tribunalMinisterRecord") + ";" +
  "return { tribunalDayAgenda, tribunalPrecedents, tribunalMinisterRecord };"
)();

const lawProposal = {
  id: "lei-4", number: 4, title: "Lei do estudo", status: "proposta",
  approval: { proposedAt: "2026-12-15T12:00:00Z", votes: {
    religiao: { decision: "aprovado", reason: "Fé no estudo", date: "2026-12-15" }
  }, effectiveDate: "" },
  history: [], reviewRequests: [], presidentDecrees: [], extinctionRequests: []
};
const lawActive = {
  id: "lei-1", number: 1, title: "Lei do álcool zero", status: "ativa",
  approval: { proposedAt: "2026-12-07T12:00:00Z", votes: {
    religiao: { decision: "aprovado", reason: "Valores", date: "2026-12-08" },
    ciencia: { decision: "aprovado", reason: "Saúde", date: "2026-12-09" },
    historia: { decision: "abstencao", reason: "Sem motivos", date: "2026-12-10" },
    malaca: { decision: "aprovado", reason: "Controle", date: "2026-12-10" }
  }, effectiveDate: "2026-12-10" },
  history: [{ kind: "canetada", reason: "x", votes: { ciencia: { decision: "manter", reason: "Manter", date: "2026-12-15" } }, outcome: "aprovado" }],
  reviewRequests: [],
  presidentDecrees: [{ id: "can-1", reason: "Controle é o foco", requestedAt: "2026-12-14T12:00:00Z", status: "mantida", decidedAt: "2026-12-15T12:00:00Z", votes: {
    religiao: { decision: "manter", reason: "Reconhece", date: "2026-12-15" },
    ciencia: { decision: "manter", reason: "Manter", date: "2026-12-15" },
    historia: { decision: "derrubar", reason: "Passado", date: "2026-12-15" },
    malaca: { decision: "manter", reason: "Livre-arbítrio", date: "2026-12-14" }
  } }],
  extinctionRequests: [{ id: "ext-1", reason: "Não serve mais", requestedAt: "2026-12-12T12:00:00Z", status: "rejeitada", decidedAt: "2026-12-13T12:00:00Z", votes: {
    ciencia: { decision: "manter", reason: "Ainda serve", date: "2026-12-13" }
  } }]
};
const lawExtinct = {
  id: "lei-9", number: 9, title: "Lei extinta", status: "extinta",
  approval: { votes: { ciencia: { decision: "aprovado", reason: "x", date: "2026-12-01" } } },
  history: [], reviewRequests: [],
  presidentDecrees: [{ id: "can-9", reason: "x", status: "mantida", decidedAt: "2026-12-02T12:00:00Z", votes: {} }],
  extinctionRequests: [{ id: "ext-9", reason: "x", status: "extinta", decidedAt: "2026-12-03T12:00:00Z", votes: {} }]
};
const data = {
  laws: [lawProposal, lawActive, lawExtinct],
  lawDrafts: [{ id: "rasc-1", title: "Lei reprovada", votes: { ciencia: { decision: "reprovado", reason: "Risco", date: "2026-12-11" } } }],
  hearings: [
    { id: "aud-1", caseId: "caso-1", hearingDate: "2026-12-17", status: "aguardando", decision: null },
    { id: "aud-2", caseId: "caso-2", hearingDate: "2026-12-12", status: "realizada", decision: "mantido", reason: "Vinho não é degustação fora da cota.", decidedAt: "2026-12-12" }
  ],
  cases: [
    { id: "caso-1", description: "Beber cerveja na festa", lawId: "lei-1" },
    { id: "caso-2", description: "Vinho como degustação", lawId: "lei-1",
      condenacao: { lawId: "lei-1", lawTitle: "Lei do álcool zero", lawNumber: 1, penaTexto: "Pena de 1 mês sem beber.", fundamentacao: "Descumpriu a lei.", pronunciadaEm: "2026-12-13", fimPrevisto: "2027-01-13", cumpridaEm: "" } }
  ]
};

describe("Fase 66 — pauta do dia", () => {
  it("mostra quem vota hoje, o 4º voto da Malaca, audiência e condenação", () => {
    const agenda = t.tribunalDayAgenda(data, "2026-12-16");
    expect(agenda.emDia).toBe(false);
    const titles = agenda.items.map((item) => item.title).join(" | ");
    expect(titles).toContain("Hoje vota Leon — Ministro da Neurociência");
    expect(titles).toContain("Falta o 4º voto da Malaca");
    expect(titles).toContain("Audiência em 17/12/2026");
    expect(titles).toContain("Sentença ativa");
    expect(agenda.items[0].lawId).toBe("lei-4");
    expect(html).toContain("📋 Pauta do dia");
    expect(app).toContain("renderTribunalAgenda");
  });

  it("sem pendência, Tribunal em dia", () => {
    const agenda = t.tribunalDayAgenda({ laws: [lawActive], hearings: [], cases: [] }, "2026-12-16");
    expect(agenda).toEqual({ emDia: true, items: [] });
    expect(app).toContain("Tribunal em dia");
  });

  it("ministro que votou hoje empurra o próximo para amanhã", () => {
    const agenda = t.tribunalDayAgenda(data, "2026-12-15");
    expect(agenda.items[0].title).toContain("Amanhã vota Leon");
  });
});

describe("Fase 66 — livro de precedentes", () => {
  it("lista decisões reais, mais recentes primeiro, sem lei extinta", () => {
    const precedents = t.tribunalPrecedents(data);
    const decisions = precedents.map((item) => item.decision);
    expect(decisions).toContain("Veredito mantido");
    expect(decisions).toContain("Condenação pronunciada com base na lei");
    expect(decisions).toContain("🥉 Canetada de bronze do Presidente mantida pela corte");
    expect(decisions).toContain("Extinção rejeitada — a lei continua em vigor");
    expect(precedents[0].date).toBe("2026-12-15");
    expect(precedents.some((item) => item.title.includes("Lei extinta"))).toBe(false);
    expect(html).toContain("📚 Livro de precedentes");
    expect(app).toContain("renderTribunalPrecedents");
    expect(app).toContain('"tribunal-precedents", 5');
  });
});

describe("Fase 66 — ficha de cada ministro", () => {
  it("Leon: placar e histórico com a versão escrita, sem duplicar voto", () => {
    const record = t.tribunalMinisterRecord(data, "ciencia");
    expect(record.minister.label).toBe("Leon — Ministro da Neurociência");
    // criação lei-1 + canetada + extinção + rascunho = 4 (histórico da
    // canetada não duplica; lei extinta fica fora)
    // a favor: criação + manter canetada; contra: manter na extinção
    // (favorável ali é extinguir) + reprovar o rascunho
    expect(record.tally).toEqual({ favor: 2, contra: 2, abstencao: 0, total: 4 });
    expect(record.votes[0].date).toBe("2026-12-15");
    expect(record.votes[0].reason).toBe("Manter");
    expect(record.votes.some((vote) => vote.lawLabel.includes("extinta"))).toBe(false);
  });

  it("Malaca e Helena também têm ficha; ministro inválido retorna null", () => {
    expect(t.tribunalMinisterRecord(data, "malaca").tally.total).toBe(2);
    const helena = t.tribunalMinisterRecord(data, "historia");
    expect(helena.tally).toEqual({ favor: 0, contra: 1, abstencao: 1, total: 2 });
    expect(t.tribunalMinisterRecord(data, "ninguem")).toBeNull();
    expect(app).toContain("renderTribunalMinisterDetail");
    expect(html).toContain("tribunal-minister-detail");
  });

  it("cache sobe para v49", () => {
    expect(sw).toContain("meus-estudos-v92");
  });
});
