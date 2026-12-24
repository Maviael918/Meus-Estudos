// Fase 91 — cargo dado pelo Presidente em 2026-12-19: Malaca é a
// Presidente da Corte Maior, autoridade maior abaixo dele. Analisa
// inconsistências, coloca em pauta, propõe edição de leis e pode
// vetar regra/canetada do Presidente para votação dos 4 ministros.
// O veto não apaga a decisão na hora; a maioria decide. Primeiro
// item real da pauta: brecha da Lei nº 001 (uma taça só em data
// especial x até 3 taças/latinhas no dia), aguardando o Presidente.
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
  (app.match(/const TRIBUNAL_VOTING_KIND_LABELS = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  (app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_DECISAO_LEI_001_ID") + ";" +
  extractConst(app, "TRIBUNAL_CORTE_MAIOR_DECISAO_LEI_001_ARTICLES") + ";" +
  'const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool-zero-1ano";' +
  'let uid = 0; const tribunalUid = () => `teste-${++uid}`;' +
  ["tribunalLawPowerLabel", "tribunalIsValidDate", "tribunalCriteriaScore",
   "tribunalDefaultLaws", "initialTribunalData", "normalizeTribunalData",
   "tribunalCorteMaiorBrechaLei001", "tribunalCorteMaiorPautaOpen",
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
  ";return { normalizeTribunalData, tribunalCorteMaiorPautaAdd, tribunalCorteMaiorPautaDecide, tribunalMalacaVetoDecree, tribunalCorteMaiorDecisionAdd, tribunalCorteMaiorDecisionAppeal, tribunalCorteMaiorDecisionVetoPresidente, tribunalCorteMaiorDecisionVote, tribunalCorteMaiorDecisionLaw, tribunalVotePresidentDecree, tribunalDayAgenda, TRIBUNAL_CORTE_MAIOR_HIERARCHY };"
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

describe("Fase 91 — Corte Maior: Malaca presidente", () => {
  it("hierarquia registrada na ordem dele", () => {
    const titles = t.TRIBUNAL_CORTE_MAIOR_HIERARCHY.map((l) => l.title);
    expect(titles[0]).toContain("Presidente Maviael");
    expect(titles[1]).toContain("Malaca — Presidente da Corte Maior");
    expect(titles[2]).toContain("Ministério dos 4 Poderes");
    expect(titles[3]).toContain("Juíza Aurora");
    expect(titles[4]).toContain("Advogado, Izaquiel e Cay");
    expect(t.TRIBUNAL_CORTE_MAIOR_HIERARCHY[1].role).toContain("vetar");
    expect(t.TRIBUNAL_CORTE_MAIOR_HIERARCHY[1].role).toContain("4º voto");
  });

  it("brecha da Lei nº 001 decidida pela Corte Maior, escrita na lei", () => {
    const data = t.normalizeTribunalData(estadoReal());
    expect(data.corteMaiorPauta).toHaveLength(4); // brecha Lei 001 + seguro do Gol (Fase 97) + 2 pautas aguardando trava (Fase 107)
    const item = data.corteMaiorPauta.find((entry) => entry.id.includes("brecha-lei-001"));
    expect(item.status).toBe("decidida");
    expect(item.title).toContain("uma taça só ou até 3");
    expect(item.text).toContain("uma taça só, em data especial");
    expect(item.text).toContain("até 3 taças de vinho ou 3 latinhas");
    expect(item.proposal).toContain("Presidente pode recorrer ou vetar");
    // Lei intacta: ouros valendo, artigos da cota da Fase 89 presentes.
    const law = data.laws[0];
    expect(law.presidentDecrees.filter((d) => d.status === "valendo-sem-votacao").length).toBeGreaterThanOrEqual(2);
    expect(law.articles.some((a) => a.text.includes("1 litro de vinho OU 5 latinhas"))).toBe(true);
  });

  it("não duplica a brecha ao reler; decidida continua decidida", () => {
    const once = t.normalizeTribunalData(estadoReal());
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(once)));
    expect(twice.corteMaiorPauta).toHaveLength(4);
    expect(twice.corteMaiorPauta.find((entry) => entry.id.includes("brecha-lei-001")).status).toBe("decidida");
    expect(twice.corteMaiorPauta.find((entry) => entry.id.includes("brecha-lei-001")).decision).toContain("vale 1 taça ou 1 latinha");
  });

  it("decisão da Corte Maior aparece na Pauta do dia", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const agenda = t.tribunalDayAgenda(data, "2026-12-19");
    const item = agenda.items.find((i) => i.kind === "corte-maior-decisao");
    expect(item).toBeTruthy();
    expect(item.page).toBe("corte");
    expect(item.title).toContain("Decisão da Corte Maior valendo");
    expect(item.text).toContain("recorrer aos ministros ou vetar");
  });

  it("registrar inconsistência exige título e texto; entra aguardando", () => {
    expect(t.tribunalCorteMaiorPautaAdd([], { title: "", text: "x" }).ok).toBe(false);
    const added = t.tribunalCorteMaiorPautaAdd([], { title: "Brecha X", text: "Contradição.", proposal: "Proposta.", lawId: "lei-2", lawLabel: "Lei nº 002" }, new Date("2026-12-19T14:00:00Z"));
    expect(added.ok).toBe(true);
    expect(added.item.status).toBe("aguardando-presidente");
    expect(added.item.createdBy).toContain("Presidente da Corte Maior");
  });

  it("veto abre votação a qualquer hora, sem apagar a canetada", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const law = data.laws[0];
    // Antes do prazo de recurso (16/01/2027): veto já vale.
    const veto = t.tribunalMalacaVetoDecree(law, "ouro-1", "Brecha: uma taça só x até 3 no dia.", "2026-12-19", new Date("2026-12-19T14:00:00Z"));
    expect(veto.ok).toBe(true);
    expect(veto.outcome).toBe("veto-aberto");
    const decree = veto.law.presidentDecrees.find((d) => d.id === "ouro-1");
    expect(decree.status).toBe("aguardando-revisao");
    expect(decree.appeal.veto).toBe(true);
    expect(decree.appeal.by).toBe("malaca");
    expect(decree.appeal.byLabel).toContain("Presidente da Corte Maior");
    // Artigos continuam valendo durante a votação.
    expect(veto.law.articles).toEqual(law.articles);
    // Sem motivo, não veta; vetar de novo, não.
    expect(t.tribunalMalacaVetoDecree(law, "ouro-1", "", "2026-12-19").error).toBe("motivo-vazio");
    expect(t.tribunalMalacaVetoDecree(veto.law, "ouro-1", "De novo.", "2026-12-19").error).toBe("veto-ja-em-votacao");
  });

  it("maioria derruba no veto e restaura; veto sobrevive à normalização", () => {
    const data = t.normalizeTribunalData(estadoReal());
    let law = t.tribunalMalacaVetoDecree(data.laws[0], "ouro-1", "Brecha.", "2026-12-19", new Date("2026-12-19T14:00:00Z")).law;
    law = t.tribunalVotePresidentDecree(law, "ouro-1", "religiao", "derrubar", "Brecha real.", "2026-12-20").law;
    law = t.tribunalVotePresidentDecree(law, "ouro-1", "ciencia", "derrubar", "Confunde.", "2026-12-21").law;
    law = t.tribunalVotePresidentDecree(law, "ouro-1", "historia", "manter", "Vale.", "2026-12-22").law;
    const final = t.tribunalVotePresidentDecree(law, "ouro-1", "malaca", "derrubar", "Veto mantido.", "2026-12-22");
    expect(final.outcome).toBe("derrubada");
    expect(final.law.history.at(-1).reason).toContain("Veto da Malaca, Presidente da Corte Maior");
    const reread = t.normalizeTribunalData(JSON.parse(JSON.stringify({ ...data, laws: [final.law, data.laws[1]] })));
    const decree = reread.laws[0].presidentDecrees.find((d) => d.id === "ouro-1");
    expect(decree.appeal.veto).toBe(true);
    expect(decree.status).toBe("derrubada");
  });


  it("primeira decisão vale na hora, com artigos na Lei nº 001 e motivo", () => {
    const data = t.normalizeTribunalData(estadoReal());
    expect(data.corteMaiorDecisions).toHaveLength(2); // Lei 001 + seguro do Gol (Fase 97)
    const decision = data.corteMaiorDecisions.find((entry) => entry.id.includes("decisao-lei-001"));
    expect(decision.status).toBe("valendo");
    expect(decision.text).toContain("1 taça de vinho OU 1 latinha de cerveja");
    expect(decision.text).toContain("não liberação para 3 na data especial");
    expect(decision.reason).toContain("Neurociência aplicada");
    const texts = data.laws[0].articles.map((a) => a.text);
    expect(texts.some((x) => x.startsWith("Corte Maior (19/12/2026)"))).toBe(true);
    expect(texts.some((x) => x.includes("limite absoluto"))).toBe(true);
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(data)));
    expect(twice.corteMaiorDecisions).toHaveLength(2);
    expect(twice.laws[0].articles.filter((a) => a.text.startsWith("Corte Maior"))).toHaveLength(1);
  });

  it("Presidente pode vetar a decisão: derruba e tira os artigos dela", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const veto = t.tribunalCorteMaiorDecisionVetoPresidente(data.corteMaiorDecisions, data.corteMaiorDecisions.find((entry) => entry.id.includes("decisao-lei-001")).id, "Não concordo.", "2026-12-20", new Date("2026-12-20T12:00:00Z"));
    expect(veto.ok).toBe(true);
    expect(veto.decision.status).toBe("derrubada-veto-presidente");
    const law = t.tribunalCorteMaiorDecisionLaw(data.laws[0], veto.decision);
    expect(law.articles.some((a) => a.text.startsWith("Corte Maior"))).toBe(false);
    const reread = t.normalizeTribunalData(JSON.parse(JSON.stringify({ ...data, corteMaiorDecisions: veto.decisions })));
    expect(reread.corteMaiorDecisions.find((entry) => entry.id.includes("decisao-lei-001")).status).toBe("derrubada-veto-presidente");
    expect(reread.laws[0].articles.some((a) => a.text.startsWith("Corte Maior"))).toBe(false);
  });

  it("Presidente pode recorrer: ministros votam, maioria decide, vale enquanto vota", () => {
    const data = t.normalizeTribunalData(estadoReal());
    let result = t.tribunalCorteMaiorDecisionAppeal(data.corteMaiorDecisions, data.corteMaiorDecisions.find((entry) => entry.id.includes("decisao-lei-001")).id, "Quero votação.", "2026-12-20", new Date("2026-12-20T12:00:00Z"));
    expect(result.decision.status).toBe("em-recurso");
    result = t.tribunalCorteMaiorDecisionVote(result.decisions, result.decision.id, "religiao", "manter", "Protege.", "2026-12-21");
    result = t.tribunalCorteMaiorDecisionVote(result.decisions, result.decision.id, "ciencia", "manter", "Clara.", "2026-12-22");
    result = t.tribunalCorteMaiorDecisionVote(result.decisions, result.decision.id, "historia", "derrubar", "Discordo.", "2026-12-23");
    result = t.tribunalCorteMaiorDecisionVote(result.decisions, result.decision.id, "malaca", "manter", "Sem brecha.", "2026-12-23");
    expect(result.outcome).toBe("mantida");
    expect(result.decision.votes.malaca.decision).toBe("manter");
  });

  it("registrar decisão nova vale na hora", () => {
    const added = t.tribunalCorteMaiorDecisionAdd([], { title: "X", text: "Fica assim.", reason: "Protege." }, new Date("2026-12-19T15:00:00Z"));
    expect(added.ok).toBe(true);
    expect(added.decision.status).toBe("valendo");
    expect(t.tribunalCorteMaiorDecisionAdd([], { title: "X", text: "", reason: "y" }).ok).toBe(false);
  });

  it("tela: aba Corte Maior, hierarquia, pauta, veto e regra da edição; cache v72", () => {
    expect(html).toContain('data-tribunal-page="corte"');
    expect(html).toContain("🏛️ Corte Maior — Malaca");
    expect(html).toContain("nunca alteração silenciosa");
    expect(app).toContain("Recorrer — levar à votação dos ministros");
    expect(app).toContain("Vetar decisão da Corte Maior");
    expect(app).toContain("renderTribunalCorteMaior(today)");
    expect(app).toContain("tribunalMalacaVetoForm(law, decree, today)");
    expect(app).toContain('"corte"');
    expect(sw).toContain("meus-estudos-v89");
  });
});
