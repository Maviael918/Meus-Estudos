// Fase 105 — veto do Presidente na pauta do seguro do Gol,
// dado no WhatsApp em 24/12/2026 às 13:45 (Recife), depois de
// ver o placar fechado 2x1 ATIVAR: "Veto: não vou ativar".
// Backfill idempotente na normalização: pauta decidida e
// decisão da Corte Maior derrubada pelo veto, placar e versões
// dos ministros preservados, sem apagar nada.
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



// Estado real dele em 24/12/2026 ~13:42 (tribunal_sync, só
// leitura): pauta aguardando-presidente com placar fechado
// 2x1 ATIVAR; decisão em-recurso (ele recorreu em 23/12).
const estadoReal24 = () => {
  const base = estadoReal();
  base.corteMaiorPauta = [{
    id: "corte-maior-pauta-seguro-gol-caruaru-2026-12-22",
    title: "Ativar o seguro do Gol antes da viagem de sábado para Caruaru?",
    text: "Seguro do Gol R$ 120/mês, parado há ~2 meses. Parcela R$ 1.000/mês com ajuda do pai, ~11 restantes. Carro sem alarme, travas compradas e ainda não instaladas. Já bateu e pagou franquia de ~R$ 1.860. Costura (~R$ 100/semana) ainda não começou. Viagem sábado para Caruaru.",
    proposal: "Placar: Malaca (Corte Maior) ATIVAR · Leon (Neurociência) ABSTENÇÃO. Aguardando decisão do Presidente Maviael, que pode recorrer ou vetar.",
    versions: [
      { byLabel: "Malaca — Presidente da Corte Maior", stance: "ATIVAR", text: "Risco de perder o carro devendo 11 parcelas é maior que R$ 120; medo ligado mata o lazer.", date: "2026-12-22" },
      { byLabel: "Leon — Ministro da Neurociência", stance: "ABSTENÇÃO", text: "com os dados de hoje, tem risco real do carro, mas também aperto real no bolso. Então não achei justo cravar 'sim' — nem travar em 'não'.", date: "2026-12-22" }
    ],
    votes: {
      malaca: { decision: "ativar", reason: "Risco de perder o carro devendo 11 parcelas é maior que R$ 120; medo ligado mata o lazer.", date: "2026-12-22" },
      ciencia: { decision: "abstencao", reason: "com os dados de hoje, tem risco real do carro, mas também aperto real no bolso. Então não achei justo cravar 'sim' — nem travar em 'não'.", date: "2026-12-22" },
      religiao: { decision: "ativar", reason: "Motivo: Na fé, a verdadeira mordomia exige proteger um bem de R$ 30 mil que ainda custa o sacrifício do seu pai e viaja sem alarme neste sábado, mesmo que isso exija transformar a ideia da costura em atitude real para não sufocar o orçamento.", date: "2026-12-23" },
      historia: { decision: "nao-ativar", reason: "No Momento estou Gastando muito no carro praticamente trabalhando pra manter ele .  Por esse motivo ele não será utilizado muito até kitar a dívida dele ou ter mais ganhos", date: "2026-12-24" }
    },
    lawId: "", lawLabel: "", status: "aguardando-presidente",
    createdAt: "2026-12-22T22:18:00.000Z", createdBy: "Malaca — Presidente da Corte Maior",
    decidedAt: "", decision: ""
  }];
  base.corteMaiorDecisions = [{
    id: "corte-maior-decisao-seguro-gol-caruaru-2026-12-22",
    title: "Ativar o seguro do Gol antes da viagem de sábado para Caruaru?",
    text: "Decisão da Corte Maior (22/12/2026): ATIVAR o seguro do Gol antes da viagem de sábado para Caruaru. Aguardando a palavra final do Presidente Maviael, que pode recorrer aos ministros ou vetar esta decisão.",
    reason: "Risco de perder o carro devendo 11 parcelas de R$ 1.000 é maior que os R$ 120 do seguro; sem alarme e com batida já paga na franquia, viajar com o medo ligado mata o lazer. A costura ainda não começou, então este mês é ponte até ela pagar.",
    versions: [
      { byLabel: "Malaca — Presidente da Corte Maior", stance: "ATIVAR", text: "Risco de perder o carro devendo 11 parcelas é maior que R$ 120; medo ligado mata o lazer.", date: "2026-12-22" },
      { byLabel: "Leon — Ministro da Neurociência", stance: "ABSTENÇÃO", text: "com os dados de hoje, tem risco real do carro, mas também aperto real no bolso. Então não achei justo cravar 'sim' — nem travar em 'não'.", date: "2026-12-22" }
    ],
    lawId: "", lawLabel: "", articleTexts: [], status: "em-recurso",
    createdAt: "2026-12-22T22:18:00.000Z", decidedBy: "Malaca — Presidente da Corte Maior",
    notifiedPresident: true,
    appeal: { by: "presidente", byLabel: "Presidente Maviael", reason: "Recurso do Presidente pela página Pautas.", date: "2026-12-22", requestedAt: "2026-12-23T02:32:11.037Z" },
    vetoPresidente: null, votes: {}, decidedAt: "", outcome: ""
  }];
  return base;
};

describe("Fase 105 — veto do Presidente no seguro do Gol", () => {
  const pautaSeguro = (data) => data.corteMaiorPauta.find((item) => item.id === "corte-maior-pauta-seguro-gol-caruaru-2026-12-22");
  const decisaoSeguro = (data) => data.corteMaiorDecisions.find((item) => item.id === "corte-maior-decisao-seguro-gol-caruaru-2026-12-22");

  it("pauta decidida pelo veto, placar 2x1 e versões preservados", () => {
    const data = t.normalizeTribunalData(estadoReal24());
    const item = pautaSeguro(data);
    expect(item.status).toBe("decidida");
    expect(item.decidedAt).toBe("2026-12-24T16:45:00.000Z");
    expect(item.decision).toContain('Veto do Presidente Maviael em 24/12/2026: "não vou ativar"');
    expect(item.decision).toContain("2×1 ATIVAR");
    expect(item.decision).toContain("Seguro não ativado");
    expect(item.proposal).toContain("Placar final dos ministros: 2×1 ATIVAR");
    expect(item.votes.malaca.decision).toBe("ativar");
    expect(item.votes.religiao.decision).toBe("ativar");
    expect(item.votes.religiao.date).toBe("2026-12-23");
    expect(item.votes.historia.decision).toBe("nao-ativar");
    expect(item.votes.historia.date).toBe("2026-12-24");
    expect(item.votes.ciencia.decision).toBe("abstencao");
    expect(item.versions).toHaveLength(2);
  });

  it("decisão da Corte Maior derrubada pelo veto, recurso no histórico", () => {
    const data = t.normalizeTribunalData(estadoReal24());
    const decision = decisaoSeguro(data);
    expect(decision.status).toBe("derrubada-veto-presidente");
    expect(decision.outcome).toBe("derrubada");
    expect(decision.decidedAt).toBe("2026-12-24T16:45:00.000Z");
    expect(decision.vetoPresidente).toEqual({
      by: "presidente", byLabel: "Presidente Maviael",
      reason: "não vou ativar", date: "2026-12-24",
      requestedAt: "2026-12-24T16:45:00.000Z"
    });
    expect(decision.appeal.reason).toContain("Recurso do Presidente");
    expect(decision.versions).toHaveLength(2);
    expect(decision.lawId).toBe("");
    expect(decision.articleTexts).toEqual([]);
  });

  it("idempotente e não sobrescreve decisão/veto já registrados", () => {
    const once = t.normalizeTribunalData(estadoReal24());
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(once)));
    expect(twice.corteMaiorPauta.filter((i) => i.title.includes("seguro do Gol"))).toHaveLength(1);
    expect(twice.corteMaiorDecisions.filter((i) => i.title.includes("seguro do Gol"))).toHaveLength(1);
    expect(pautaSeguro(twice).status).toBe("decidida");
    expect(decisaoSeguro(twice).status).toBe("derrubada-veto-presidente");
    // Se ele já tivesse decidido diferente no aparelho, fica o dele.
    const dele = estadoReal24();
    dele.corteMaiorPauta[0].status = "decidida";
    dele.corteMaiorPauta[0].decision = "Ativei o seguro.";
    dele.corteMaiorDecisions[0].status = "mantida";
    dele.corteMaiorDecisions[0].outcome = "mantida";
    const reread = t.normalizeTribunalData(dele);
    expect(pautaSeguro(reread).decision).toBe("Ativei o seguro.");
    expect(decisaoSeguro(reread).status).toBe("mantida");
    expect(decisaoSeguro(reread).vetoPresidente).toBeNull();
  });

  it("sai da Pauta do dia e a tela mostra o veto; cache v93", () => {
    const data = t.normalizeTribunalData(estadoReal24());
    const agenda = t.tribunalDayAgenda(data, "2026-12-24");
    expect(agenda.items.some((i) => i.title.includes("seguro do Gol"))).toBe(false);
    expect(app).toContain("🚫 Decisão derrubada pelo veto do Presidente");
    expect(app).toContain("Veto do Presidente");
    expect(sw).toContain("meus-estudos-v93");
  });
});
