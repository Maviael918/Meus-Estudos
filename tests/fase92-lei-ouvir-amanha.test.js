// Fase 92 — lei proposta pela Malaca a pedido expresso do
// Presidente em 19/12/2026 ("Quero que ela entre agora"), com
// exceção dele à trava de criação só para esta lei. Entra como
// proposta em votação dos 4 ministros, com o 4º voto da Malaca
// já registrado aprovando; só vigora se a maioria aprovar.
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
    || source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0]
    || source.match(new RegExp(`const ${name} = \\d+;`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_NEW_LAW_MIN_DAYS") + ";" +
  (app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = \d+;/)?.[0] || "const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = 30;") + ";" +
  extractConst(app, "TRIBUNAL_LEI_OUVIR_AMANHA_ID") + ";" +
  extractConst(app, "TRIBUNAL_LEI_OUVIR_AMANHA_TITLE") + ";" +
  'const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool-zero-1ano";' +
  'let uid = 0; const tribunalUid = () => `teste-${++uid}`;' +
  ["tribunalLawPowerLabel", "tribunalIsValidDate", "tribunalCriteriaScore",
   "tribunalDefaultLaws", "initialTribunalData", "normalizeTribunalData",
   "tribunalLeiOuvirAmanhaProposal", "tribunalCreateLaw", "tribunalNextLawNumber",
   "tribunalLawVote", "tribunalLawVoteTally", "tribunalApproveLawCreation",
   "tribunalLawNextPower", "tribunalLawVoteLabel", "tribunalLawScoreboard",
   "tribunalLawNumberLabel", "tribunalFormatDate", "tribunalVisibleLaws",
   "tribunalLawReviewOpen", "tribunalPresidentDecreeOpen",
   "tribunalLawExtinctionOpen", "tribunalLawCreatedDate", "tribunalNewLawGate",
   "tribunalLawWrittenLines", "tribunalLawBookBadge", "tribunalLawBookShortLine",
   "tribunalLawStatus", "tribunalLawStanceLabel", "tribunalLawModalData",
   "tribunalVotingExceptionsSorted", "tribunalVotingExceptionLock",
   "tribunalVotingExceptionStatusLine", "tribunalVotingExceptionOpenFor",
   "tribunalOpenLawVotings", "tribunalVotingKindLabel", "tribunalDayAgenda",
   "tribunalCondenacaoStatus", "tribunalActiveCondenacoes",
   "tribunalDecreeAppealDate", "tribunalDecreeAppealAvailable",
   "tribunalPresidentDecreeWaitingAppeal", "tribunalDecreeCategory",
   "tribunalDecreeCategoryLabel", "tribunalDecreeVigorBadge", "tribunalDecreeStatusLine", "tribunalLawChangeLock"]
    .map((name) => extractFunction(app, name)).join(";") +
  (app.match(/const TRIBUNAL_LAW_STANCE_LABELS = \{[^}]*\};/)?.[0] || "") + ";" +
  (app.match(/const TRIBUNAL_VOTING_KIND_LABELS = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  (app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  ";return { normalizeTribunalData, tribunalLeiOuvirAmanhaProposal, tribunalCreateLaw, tribunalApproveLawCreation, tribunalNewLawGate, tribunalLawWrittenLines, tribunalLawBookBadge, tribunalLawBookShortLine, tribunalLawModalData, tribunalLawScoreboard, tribunalDayAgenda };"
)();

// Estado real dele (servidor, só leitura, 19/12/2026): Lei nº 001
// ativa, Lei nº 002 ativa, Lei nº 003 extinta, nenhum processo
// aberto; a trava era só os 20 dias desde 11/12/2026.
const estadoReal = () => ({
  version: 1, updatedAt: "2026-12-18T16:59:58.262309Z", cases: [], breaches: [],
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
      articles: [{ number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 mês" }],
      presidentDecrees: [], history: []
    },
    {
      id: "lei-2", number: 2, title: "Desorganização", status: "ativa",
      text: "Organização.", reason: "", descricao: "Organizar.", validade: "12/12/2027", punicao: "Limpar.",
      startDate: "2026-12-10", endDate: "2027-12-10", stance: "condicoes",
      quotaDosesPerMonth: null, linkedLawIds: [], powers: null,
      pendingChange: null, reviewRequests: [], extinctionRequests: [],
      articles: [{ number: 1, text: "Organizar a casa." }],
      presidentDecrees: [], history: [],
      approval: { proposedAt: "2026-12-10T12:00:00Z", votes: {}, effectiveDate: "2026-12-12" }
    },
    {
      id: "lei-3", number: 3, title: "Lei Mastubação", status: "extinta",
      text: "Texto.", reason: "", descricao: "", validade: "", punicao: "",
      startDate: "2026-12-11", endDate: "2027-12-11", stance: "permitido",
      quotaDosesPerMonth: null, linkedLawIds: [], powers: null,
      pendingChange: null, reviewRequests: [], extinctionRequests: [],
      articles: [{ number: 1, text: "Artigo." }],
      presidentDecrees: [], history: [],
      approval: { proposedAt: "2026-12-11T12:00:00Z", votes: {}, effectiveDate: "2026-12-15" }
    }
  ]
});

const ARTIGOS = [
  "Diante de vontade forte, raiva, compra fora do plano, mensagem no impulso ou vontade de mudar uma regra na hora, nenhuma decisão é executada sem pausa.",
  "Na pausa, o Presidente responde 3 perguntas, nem que seja por áudio: 1) Quem está pedindo isso agora? 2) Qual é a intenção dessa versão? 3) O que o Maviael de amanhã vai achar disso?",
  "A pausa é proporcional: coisa pequena, 10 minutos. Coisa grande ou que mexe com dinheiro, bebida ou outra pessoa, dorme uma noite.",
  "O livre-arbítrio continua do Presidente. Se depois da pausa ele decidir fazer, faz sabendo a consequência. A lei não prende; garante que quem decide é ele inteiro, não só a versão daquele momento."
];

describe("Fase 92 — Lei de ouvir amanhã antes de agir hoje", () => {
  it("entra agora como proposta Lei nº 004, com conteúdo exato e voto da Malaca", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const law = data.laws.find((entry) => entry.title === "Lei de ouvir amanhã antes de agir hoje");
    expect(law).toBeTruthy();
    expect(law.number).toBe(4);
    expect(law.status).toBe("proposta");
    expect(law.proposedBy).toBe("Malaca — Ministra do Presidente/Presidente da Corte Maior");
    expect(law.descricao).toContain("encenando os próprios pensamentos (framing dele, não ficção)");
    expect(law.validade).toBe("a partir da aprovação na votação, até revisão/extinção pelo processo do Tribunal");
    expect(law.punicao).toContain("sem punição pesada");
    expect(law.punicao).toContain("aprendizado registrado, não culpa");
    expect(law.articles.map((a) => a.text)).toEqual(ARTIGOS);
    expect(law.approval.proposedAt).toBe("2026-12-19T13:37:00.000Z");
    expect(law.approval.votes.malaca.decision).toBe("aprovado");
    expect(law.approval.votes.malaca.date).toBe("2026-12-19");
    expect(law.approval.votes.malaca.reason).toContain("Pausa proporcional protege o livre-arbítrio");
    expect(law.history[0].reason).toContain("Quero que ela entre agora");
    expect(law.history[0].reason).toContain("Exceção à trava de criação só para esta lei");
    expect(data.leiOuvirAmanhaRegistrada20261219).toBe(true);
    // Leis anteriores intactas.
    expect(data.laws.filter((entry) => entry.status === "ativa").map((entry) => entry.number)).toEqual([1, 2]);
  });

  it("não duplica ao reler/sincronizar e os artigos longos não truncam", () => {
    const once = t.normalizeTribunalData(estadoReal());
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(once)));
    const laws = twice.laws.filter((entry) => entry.title === "Lei de ouvir amanhã antes de agir hoje");
    expect(laws).toHaveLength(1);
    expect(laws[0].articles.map((a) => a.text)).toEqual(ARTIGOS);
    expect(Math.max(...ARTIGOS.map((a) => a.length))).toBeGreaterThan(140);
    const created = t.tribunalCreateLaw([], {
      title: "Teste", reason: "x", descricao: "x", validade: "x", punicao: "x",
      startDate: "2026-12-19", endDate: "2027-12-19", articles: ARTIGOS, proposedBy: "malaca"
    }, "2026-12-19");
    expect(created.ok).toBe(true);
    expect(created.law.articles.map((a) => a.text)).toEqual(ARTIGOS);
  });

  it("placar 1 a 0, Rafael vota hoje (Dia 1) e a pauta mostra isso", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const law = data.laws.find((entry) => entry.number === 4);
    const board = t.tribunalLawScoreboard(law.approval.votes, "criacao");
    expect(board.score).toBe("1 a 0");
    expect(board.aguardando).toBe(3);
    expect(t.tribunalLawBookBadge(law, "2026-12-19").label).toContain("Proposta");
    expect(t.tribunalLawBookShortLine(law, "2026-12-19")).toContain("Rafael");
    const agenda = t.tribunalDayAgenda(data, "2026-12-19");
    const item = agenda.items.find((entry) => entry.lawId === law.id && entry.kind === "votacao");
    expect(item.title).toContain("Hoje vota Rafael");
    expect(item.text).toContain("Lei nº 004");
    expect(item.text).toContain("placar 1 a 0");
    // Sem item pedindo o 4º voto: a Malaca já votou.
    expect(agenda.items.some((entry) => entry.lawId === law.id && entry.kind === "voto-malaca")).toBe(false);
    const lines = t.tribunalLawWrittenLines(law, "criacao").join("\n");
    for (const artigo of ARTIGOS) expect(lines).toContain(artigo);
    const modal = t.tribunalLawModalData(law, data.laws, [], "2026-12-19", []);
    expect(modal.articles.map((a) => a.text)).toEqual(ARTIGOS);
    expect(modal.creationVotes.malaca.decision).toBe("aprovado");
  });

  it("votação normal: um ministro por dia e maioria decide no 4º voto", () => {
    const data = t.normalizeTribunalData(estadoReal());
    let law = data.laws.find((entry) => entry.number === 4);
    // Leon não pode passar na frente do Rafael.
    expect(t.tribunalApproveLawCreation(law, "ciencia", "aprovado", "Cedo.", "2026-12-19").ok).toBe(false);
    let result = t.tribunalApproveLawCreation(law, "religiao", "aprovado", "Pausa protege.", "2026-12-19");
    expect(result.outcome).toBe("aguardando");
    law = result.law;
    // Leon só no dia seguinte.
    expect(t.tribunalApproveLawCreation(law, "ciencia", "aprovado", "Mesmo dia.", "2026-12-19").ok).toBe(false);
    law = t.tribunalApproveLawCreation(law, "ciencia", "aprovado", "Impulso cai com o tempo.", "2026-12-20").law;
    result = t.tribunalApproveLawCreation(law, "historia", "reprovado", "Discordo.", "2026-12-21");
    expect(result.outcome).toBe("aprovado");
    expect(result.law.status).toBe("ativa");
    expect(result.law.approval.effectiveDate).toBe("2026-12-21");
    expect(result.law.history.at(-1).reason).toContain("aprovada por maioria (3 a 1)");
  });

  it("se rejeitada, vira rascunho e não ressuscita na leitura seguinte", () => {
    const data = t.normalizeTribunalData(estadoReal());
    let law = data.laws.find((entry) => entry.number === 4);
    law = t.tribunalApproveLawCreation(law, "religiao", "reprovado", "Não.", "2026-12-19").law;
    law = t.tribunalApproveLawCreation(law, "ciencia", "reprovado", "Não.", "2026-12-20").law;
    const result = t.tribunalApproveLawCreation(law, "historia", "reprovado", "Não.", "2026-12-21");
    expect(result.outcome).toBe("reprovado");
    expect(result.law).toBeNull();
    const after = { ...data, laws: data.laws.filter((entry) => entry.number !== 4), lawDrafts: [result.draft] };
    const reread = t.normalizeTribunalData(JSON.parse(JSON.stringify(after)));
    expect(reread.laws.some((entry) => entry.title === "Lei de ouvir amanhã antes de agir hoje")).toBe(false);
    // Mesmo apagando o rascunho, o marcador impede ressuscitar.
    const semRascunho = t.normalizeTribunalData(JSON.parse(JSON.stringify({ ...after, lawDrafts: [] })));
    expect(semRascunho.laws.some((entry) => entry.title === "Lei de ouvir amanhã antes de agir hoje")).toBe(false);
  });

  it("a trava geral continua: com a proposta aberta, outra lei nova segue bloqueada", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const gate = t.tribunalNewLawGate(data.laws, "2026-12-19");
    expect(gate.allowed).toBe(false);
    expect(gate.open.some((entry) => entry.kind === "criacao" && entry.label.includes("Lei nº 004"))).toBe(true);
    expect(gate.message).toContain("pra não bagunçar a mente");
  });

  it("tela: artigos aceitam 280 caracteres; cache v74", () => {
    expect(html).toContain('class="tribunal-law-article" type="text" maxlength="280"');
    expect(app).toContain("leiOuvirAmanhaRegistrada20261219");
    expect(app).toContain("Lei de ouvir amanhã antes de agir hoje");
    expect(sw).toContain("meus-estudos-v91");
  });
});
