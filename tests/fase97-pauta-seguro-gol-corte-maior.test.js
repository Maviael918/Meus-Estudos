// Fase 97 — pauta/decisão real de 22/12/2026 registrada no
// Tribunal a pedido do Maviael (ele apontou que não estava no
// sistema): ativar o seguro do Gol antes da viagem de sábado
// para Caruaru. Malaca (Corte Maior) ATIVAR; Leon (Neurociência,
// outra IA) ABSTENÇÃO; aguardando o Presidente, que pode
// recorrer ou vetar. Backfill idempotente, sem duplicar.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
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
    || source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_HIERARCHY") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_BRECHA_LEI_001_ID") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_PAUTA_ID") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_DECISAO_ID") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_TITULO") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_CONTEXTO") + ";" +
  (app.match(/const TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_VERSOES = \[[\s\S]*?\n\];/)?.[0] || "") + ";" +
  (app.match(/const TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_VOTOS = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  (app.match(/const TRIBUNAL_VOTING_KIND_LABELS = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  (app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_DECISAO_LEI_001_ID") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_DECISAO_LEI_001_ARTICLES") + ";" +
  'const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool-zero-1ano";' +
  'let uid = 0; const tribunalUid = () => `teste-${++uid}`;' +
  ["tribunalLawPowerLabel", "tribunalIsValidDate", "tribunalCriteriaScore",
   "tribunalDefaultLaws", "initialTribunalData", "normalizeTribunalData",
   "tribunalCorteMaiorBrechaLei001", "tribunalCorteMaiorPautaSeguroGol", "tribunalCorteMaiorDecisaoSeguroGol", "tribunalCorteMaiorPautaOpen",
   "tribunalCorteMaiorPautaAdd", "tribunalCorteMaiorPautaDecide",
   "tribunalMalacaVetoDecree", "tribunalCorteMaiorDecisaoLei001", "tribunalCorteMaiorDecisionAdd", "tribunalCorteMaiorDecisionAppeal", "tribunalCorteMaiorDecisionVetoPresidente", "tribunalCorteMaiorDecisionVote", "tribunalCorteMaiorDecisionLaw", "tribunalLawVote", "tribunalVotePresidentDecree",
   "tribunalDecreeCategory", "tribunalDecreeCategoryLabel",
   "tribunalPresidentDecreeOpen", "tribunalLawExtinctionOpen",
   "tribunalVisibleLaws", "tribunalLawNumberLabel", "tribunalFormatDate",
   "tribunalDecreeAppealDate", "tribunalDecreeAppealAvailable",
   "tribunalPresidentDecreeWaitingAppeal", "tribunalDecreeStatusLine",
   "tribunalDecreeVigorBadge", "tribunalLawReviewOpen",
   "tribunalVotingExceptionsSorted", "tribunalVotingExceptionLock",
   "tribunalVotingExceptionStatusLine", "tribunalVotingExceptionOpenFor",
   "tribunalLawNextPower", "tribunalLawVoteLabel", "tribunalLawScoreboard",
   "tribunalCondenacaoStatus", "tribunalActiveCondenacoes",
   "tribunalOpenLawVotings", "tribunalVotingKindLabel", "tribunalDayAgenda"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { normalizeTribunalData, tribunalCorteMaiorPautaSeguroGol, tribunalCorteMaiorDecisaoSeguroGol, tribunalCorteMaiorPautaDecide, tribunalCorteMaiorDecisionVetoPresidente, tribunalCorteMaiorPautaAdd, tribunalCorteMaiorPautaDecide, tribunalMalacaVetoDecree, tribunalCorteMaiorDecisionAdd, tribunalCorteMaiorDecisionAppeal, tribunalCorteMaiorDecisionVetoPresidente, tribunalCorteMaiorDecisionVote, tribunalCorteMaiorDecisionLaw, tribunalVotePresidentDecree, tribunalDayAgenda, TRIBUNAL_CORTE_MAIOR_HIERARCHY };"
)();

// Estado real dele (servidor, só leitura, 2026-12-19): Lei nº 001
// ativa com dois ouros valendo; Lei nº 002 ativa; Lei nº 003 extinta.
const estadoReal = () => ({
  version: 1, updatedAt: "2026-12-19T13:00:00.000Z", cases: [], breaches: [],
  hearings: [], diary: [], accusations: [], lawDrafts: [], malacaStories: [],
  lawyerConsultations: [], votingExceptions: [],
  laws: [
    {
      id: "lei-alcool-zero-1ano", number: 1, title: "Lei do álcool zero", status: "ativa",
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
        { id: "ouro-1", category: "ouro", status: "valendo-sem-votacao", effectiveDate: "2026-12-17", appealAvailableDate: "2027-01-16", reason: "Bebida controlada.", requestedAt: "2026-12-17T14:36:47.000Z", votes: {}, patch: { articles: [{ number: 1, text: "Nenhuma bebida." }, { number: 2, text: "Bebida controlada: uma taça em data especial." }] }, before: { articles: [{ number: 1, text: "Nenhuma bebida." }] }, after: { articles: [{ number: 1, text: "Nenhuma bebida." }, { number: 2, text: "Bebida controlada: uma taça em data especial." }] } },
        { id: "ouro-2", category: "ouro", status: "valendo-sem-votacao", effectiveDate: "2026-12-18", appealAvailableDate: "2027-01-18", reason: "Retroativa.", retroactive: true, requestedAt: "2026-12-18T20:00:00.000Z", votes: {}, patch: {}, before: {}, after: {} }
      ],
      history: []
    },
    {
      id: "lei-2", number: 2, title: "Desorganização", status: "ativa",
      text: "Organização.", reason: "", descricao: "Organizar.", validade: "", punicao: "",
      startDate: "2026-12-11", endDate: "2027-12-11", stance: "condicoes",
      quotaDosesPerMonth: null, linkedLawIds: [], powers: null,
      pendingChange: null, reviewRequests: [], extinctionRequests: [],
      articles: [{ number: 1, text: "Organizar a casa." }],
      presidentDecrees: [], history: []
    }
  ]
});


describe("Fase 97 — seguro do Gol na Corte Maior", () => {
  const pautaSeguro = (data) => data.corteMaiorPauta.find((item) => item.id === "corte-maior-pauta-seguro-gol-caruaru-2026-12-22");
  const decisaoSeguro = (data) => data.corteMaiorDecisions.find((item) => item.id === "corte-maior-decisao-seguro-gol-caruaru-2026-12-22");

  it("pauta aguardando o Presidente, com contexto e placar", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const item = pautaSeguro(data);
    expect(item).toBeTruthy();
    expect(item.title).toBe("Ativar o seguro do Gol antes da viagem de sábado para Caruaru?");
    expect(item.status).toBe("aguardando-presidente");
    expect(item.text).toContain("R$ 120/mês, parado há ~2 meses");
    expect(item.text).toContain("~11 restantes");
    expect(item.text).toContain("sem alarme");
    expect(item.text).toContain("franquia de ~R$ 1.860");
    expect(item.text).toContain("Costura (~R$ 100/semana) ainda não começou");
    expect(item.proposal).toContain("Malaca (Corte Maior) ATIVAR");
    expect(item.proposal).toContain("Leon (Neurociência) ABSTENÇÃO");
    expect(item.proposal).toContain("Aguardando decisão do Presidente Maviael");
  });

  it("versões da Malaca e do Leon registradas com as palavras dele", () => {
    const data = t.normalizeTribunalData(estadoReal());
    for (const entry of [pautaSeguro(data), decisaoSeguro(data)]) {
      expect(entry.versions).toHaveLength(2);
      expect(entry.versions[0].byLabel).toContain("Malaca");
      expect(entry.versions[0].stance).toBe("ATIVAR");
      expect(entry.versions[1].byLabel).toContain("Leon — Ministro da Neurociência");
      expect(entry.versions[1].stance).toBe("ABSTENÇÃO");
      expect(entry.versions[1].text).toContain("risco real do carro, mas também aperto real no bolso");
      expect(entry.versions[1].text).toContain("não achei justo cravar 'sim'");
      expect(entry.versions[1].date).toBe("2026-12-22");
    }
  });

  it("decisão da Corte Maior valendo, com recorrer/vetar do Presidente", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const decision = decisaoSeguro(data);
    expect(decision).toBeTruthy();
    expect(decision.status).toBe("valendo");
    expect(decision.text).toContain("ATIVAR o seguro do Gol antes da viagem de sábado para Caruaru");
    expect(decision.text).toContain("recorrer aos ministros ou vetar");
    expect(decision.decidedBy).toContain("Presidente da Corte Maior");
    // Sem lei/artigos: não mexe em nenhuma lei dele.
    expect(decision.lawId).toBe("");
    expect(decision.articleTexts).toEqual([]);
  });

  it("aparece na Pauta do dia (pauta e decisão)", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const agenda = t.tribunalDayAgenda(data, "2026-12-22");
    const pauta = agenda.items.find((i) => i.kind === "corte-maior-pauta" && i.title.includes("seguro do Gol"));
    expect(pauta).toBeTruthy();
    expect(pauta.page).toBe("corte");
    const decisao = agenda.items.find((i) => i.kind === "corte-maior-decisao" && i.title.includes("seguro do Gol"));
    expect(decisao).toBeTruthy();
    expect(decisao.page).toBe("corte");
  });

  it("idempotente: reler não duplica; decidir/vetar não ressuscita", () => {
    const once = t.normalizeTribunalData(estadoReal());
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(once)));
    expect(twice.corteMaiorPauta.filter((i) => i.title.includes("seguro do Gol"))).toHaveLength(1);
    expect(twice.corteMaiorDecisions.filter((i) => i.title.includes("seguro do Gol"))).toHaveLength(1);
    expect(pautaSeguro(twice).versions).toHaveLength(2);
    const decided = t.tribunalCorteMaiorPautaDecide(twice.corteMaiorPauta, pautaSeguro(twice).id, "Ativei.", new Date("2026-12-23T12:00:00Z"));
    const vetoed = t.tribunalCorteMaiorDecisionVetoPresidente(twice.corteMaiorDecisions, decisaoSeguro(twice).id, "Não vou ativar.", "2026-12-23", new Date("2026-12-23T12:00:00Z"));
    const reread = t.normalizeTribunalData(JSON.parse(JSON.stringify({ ...twice, corteMaiorPauta: decided.items, corteMaiorDecisions: vetoed.decisions })));
    expect(reread.corteMaiorPauta.filter((i) => i.title.includes("seguro do Gol"))).toHaveLength(1);
    expect(pautaSeguro(reread).status).toBe("decidida");
    expect(reread.corteMaiorDecisions.filter((i) => i.title.includes("seguro do Gol"))).toHaveLength(1);
    expect(decisaoSeguro(reread).status).toBe("derrubada-veto-presidente");
  });

  it("fábricas batem com o semeado e a tela mostra placar/versões", () => {
    const data = t.normalizeTribunalData(estadoReal());
    expect(t.tribunalCorteMaiorPautaSeguroGol().title).toBe(pautaSeguro(data).title);
    expect(t.tribunalCorteMaiorDecisaoSeguroGol().text).toBe(decisaoSeguro(data).text);
    expect(app).toContain("tribunalCorteMaiorPautaVotesElements(matchingPauta)");
    expect(app).toContain("tribunalCorteMaiorPautaVotesElements(entry)");
    expect(app).toContain("Placar das versões");
    expect(sw).toContain("meus-estudos-v85");
  });
});
