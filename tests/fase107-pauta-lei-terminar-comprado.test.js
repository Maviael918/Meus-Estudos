// Fase 107 — ideia de lei da Malaca aprovada pelo Presidente
// em 24/12/2026 para a pauta, aguardando a trava de 20 dias
// (Lei nº 004 de 19/12/2026; próxima só a partir de
// 08/01/2027 e sem processo aberto). Não cria lei nem votação.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const tema = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");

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
  extractConst(app, "TRIBUNAL_PAUTA_LEI_TERMINAR_COMPRADO_ID") + ";" +
  extractConst(app, "TRIBUNAL_PAUTA_LEI_TERMINAR_COMPRADO_TITULO") + ";" +
  extractConst(app, "TRIBUNAL_PAUTA_LEI_FALAR_POUCO_ID") + ";" +
  extractConst(app, "TRIBUNAL_PAUTA_LEI_FALAR_POUCO_TITULO") + ";" +
  'const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool-zero-1ano";' +
  'let uid = 0; const tribunalUid = () => `teste-${++uid}`;' +
  ["tribunalLawPowerLabel", "tribunalIsValidDate", "tribunalCriteriaScore",
   "tribunalDefaultLaws", "initialTribunalData", "normalizeTribunalData",
   "tribunalCorteMaiorBrechaLei001", "tribunalCorteMaiorPautaSeguroGol", "tribunalPautaLeiTerminarComprado", "tribunalPautaLeiFalarPouco", "tribunalPautaEstado", "tribunalCorteMaiorPautaVote", "tribunalVoteBoxState", "tribunalCorteMaiorDecisaoSeguroGol", "tribunalCorteMaiorPautaOpen",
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
  ";return { normalizeTribunalData, tribunalPautaLeiTerminarComprado, tribunalPautaLeiFalarPouco, tribunalPautaEstado, tribunalCorteMaiorPautaVote, tribunalCorteMaiorPautaSeguroGol, tribunalCorteMaiorDecisaoSeguroGol, tribunalCorteMaiorPautaDecide, tribunalCorteMaiorDecisionVetoPresidente, tribunalCorteMaiorPautaAdd, tribunalCorteMaiorPautaDecide, tribunalMalacaVetoDecree, tribunalCorteMaiorDecisionAdd, tribunalCorteMaiorDecisionAppeal, tribunalCorteMaiorDecisionVetoPresidente, tribunalCorteMaiorDecisionVote, tribunalCorteMaiorDecisionLaw, tribunalVotePresidentDecree, tribunalDayAgenda, TRIBUNAL_CORTE_MAIOR_HIERARCHY };"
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




describe("Fase 107 — pauta da lei de terminar o que já comprou, aguardando a trava", () => {
  const pauta = (data) => data.corteMaiorPauta.filter((item) => item.title === "Lei de terminar o que já comprou antes de comprar o próximo");

  it("entra uma vez na pauta, aguardando a trava, sem virar lei nem votação", () => {
    const data = t.normalizeTribunalData(estadoReal());
    expect(pauta(data)).toHaveLength(1);
    const item = pauta(data)[0];
    expect(item.status).toBe("aguardando-trava");
    expect(item.votes).toEqual({});
    expect(item.createdBy).toContain("Malaca");
    expect(item.text).toContain("travas do carro compradas e ainda não instaladas");
    expect(item.text).toContain("costura ainda não começada");
    expect(item.text).toContain("Sem punição pesada");
    expect(item.proposal).toContain("08/01/2027");
    expect(item.proposal).toContain("Não é lei ainda e não está em votação");
    expect(data.laws.some((law) => law.title === item.title)).toBe(false);
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(data)));
    expect(pauta(twice)).toHaveLength(1);
    expect(pauta(twice)[0].status).toBe("aguardando-trava");
  });

  it("não aceita voto enquanto aguarda a trava e a tela não oferece votar/decidir", () => {
    const item = t.tribunalPautaLeiTerminarComprado();
    const result = t.tribunalCorteMaiorPautaVote([item], item.id, "malaca", "ativar", "versão", "2026-12-24");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("aguardando-trava");
    expect(app).toContain('entry.status !== "aguardando-presidente") return null');
    expect(app).toContain("⏳ Aguardando a trava de 20 dias");
    expect(app).toContain("Sem votação até lá");
  });

  it("segunda pauta guardada: ideia dele de falar pouco, também aguardando a trava", () => {
    const data = t.normalizeTribunalData(estadoReal());
    const items = data.corteMaiorPauta.filter((item) => item.title === "Lei de falar pouco e analisar antes de falar");
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("aguardando-trava");
    expect(items[0].createdBy).toBe("Presidente Maviael");
    expect(items[0].text).toContain("não sair falando bobagem");
    expect(items[0].proposal).toContain("Uma lei de cada vez");
    expect(items[0].votes).toEqual({});
    expect(data.laws.some((law) => law.title === items[0].title)).toBe(false);
    const twice = t.normalizeTribunalData(JSON.parse(JSON.stringify(data)));
    expect(twice.corteMaiorPauta.filter((item) => item.status === "aguardando-trava")).toHaveLength(2);
  });

  it("pedidos por estado: ativados, vetados, negados; Jogar caso fora da tela", () => {
    expect(t.tribunalPautaEstado({ status: "aguardando-trava" }, null)).toBe("ativado");
    expect(t.tribunalPautaEstado({ status: "decidida", decision: "Veto do Presidente" }, { status: "derrubada-veto-presidente" })).toBe("vetado");
    expect(t.tribunalPautaEstado({ status: "decidida" }, { status: "derrubada-votacao" })).toBe("negado");
    expect(app).toContain("✅ Pedidos ativados");
    expect(app).toContain("🚫 Pedidos vetados");
    expect(app).toContain("❌ Pedidos negados");
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html).not.toContain('data-tribunal-page="jogar"');
    expect(html).not.toContain('id="tribunal-page-jogar"');
    expect(app).not.toContain('"advogado", "jogar"');
  });

  it("cartão legível no tema escuro; cache v91", () => {
    expect(tema).toContain(".tribunal-pauta-item.is-aguardando-trava");
    expect(tema).toContain(".tribunal-pauta-trava");
    expect(sw).toContain("meus-estudos-v91");
  });
});
