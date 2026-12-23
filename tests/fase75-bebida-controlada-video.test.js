// Fase 75 (pedido dele em 2026-12-17): bebida controlada sem
// utilizar veículo + vídeo de riscos de pelo menos 5 minutos antes,
// por exceção aberta com a concordância da Ministra Malaca, mesmo
// com a canetada anterior da Lei nº 001 ainda em votação.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const dark = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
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
const riskVideo = app.match(/const TRIBUNAL_RISK_VIDEO = \{[\s\S]*?\n\};/)?.[0];
const controlledArticles = app.match(/const TRIBUNAL_CONTROLLED_DRINK_ARTICLES = \[[\s\S]*?\n\];/)?.[0];
expect(categories && riskVideo && controlledArticles).toBeTruthy();

const t = new Function(
  categories + ";" + riskVideo + ";" + controlledArticles + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  "const TRIBUNAL_NEW_LAW_MIN_DAYS = 20;" +
  ["tribunalFormatDate", "tribunalIsValidDate", "tribunalLawNumberLabel",
   "tribunalLawPowerLabel", "tribunalLawNextPower", "tribunalLawVote",
   "tribunalUid", "tribunalLawReviewOpen", "tribunalDecreeCategory",
   "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate",
   "tribunalPresidentDecreeOpen", "tribunalPresidentDecreeWaitingAppeal",
   "tribunalDecreeAppealAvailable", "tribunalDecreeStatusLine",
   "tribunalRiskVideoWatchedOn", "tribunalRegisterRiskVideo",
   "tribunalLawSnapshot", "tribunalPresidentCleanPatch",
   "tribunalPresidentDecree", "tribunalLawExtinctionOpen",
   "tribunalVisibleLaws", "tribunalLawCreatedDate", "tribunalNewLawGate",
   "tribunalCondenacaoStatus", "tribunalActiveCondenacoes",
   "tribunalSentencaPagamentos", "tribunalSentencaProgresso",
   "tribunalAdvogadoNormalize", "tribunalAdvogadoLawText",
   "tribunalAdvogadoCiteArticles", "tribunalAdvogadoLawSummary",
   "tribunalAdvogadoDecreeNote", "tribunalAdvogadoConsultar"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { TRIBUNAL_RISK_VIDEO, TRIBUNAL_CONTROLLED_DRINK_ARTICLES, tribunalPresidentDecree, tribunalPresidentDecreeOpen, tribunalPresidentDecreeWaitingAppeal, tribunalDecreeStatusLine, tribunalRiskVideoWatchedOn, tribunalRegisterRiskVideo, tribunalAdvogadoConsultar };"
)();

const openDecree = {
  id: "canetada-anterior", category: "bronze", status: "aguardando-revisao",
  reason: "Controle é o foco.", requestedAt: "2026-12-15T22:00:00.000Z",
  effectiveDate: "2026-12-15", appeal: null, votes: {
    religiao: { decision: "derrubar", reason: "Não.", date: "2026-12-16" },
    malaca: { decision: "derrubar", reason: "Não.", date: "2026-12-16" }
  },
  patch: {}, before: {}, after: {}
};
const lei = (extra = {}) => ({
  id: "lei-alcool-zero-1ano", number: 1, title: "Lei do álcool zero", status: "ativa",
  text: "Art. 1º — Nenhuma bebida.", descricao: "Sem bebida.", validade: "1 ano",
  punicao: "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.",
  quotaDosesPerMonth: 1, riskVideoWatchHistory: [],
  articles: [
    { number: 6, text: "Cota mensal: no máximo 1 vinho por mês." },
    { number: 7, text: "Por dia: uma taça no dia." },
    { number: 8, text: "Tempo de festa: qualquer bebida é proibida — zero." },
    { number: 13, text: t.TRIBUNAL_CONTROLLED_DRINK_ARTICLES[0] },
    { number: 14, text: t.TRIBUNAL_CONTROLLED_DRINK_ARTICLES[1] },
    { number: 15, text: t.TRIBUNAL_CONTROLLED_DRINK_ARTICLES[2] }
  ],
  pendingChange: null, reviewRequests: [], presidentDecrees: [openDecree],
  extinctionRequests: [], history: [],
  approval: { proposedAt: "2026-12-07T12:00:00Z", votes: {} },
  ...extra
});

describe("Fase 75 — bebida controlada + vídeo de riscos", () => {
  it("vídeo real em português, sobre riscos, com pelo menos 5 minutos", () => {
    expect(t.TRIBUNAL_RISK_VIDEO.title).toContain("PARAR DE BEBER");
    expect(t.TRIBUNAL_RISK_VIDEO.channel).toContain("Olá, Ciência!");
    expect(t.TRIBUNAL_RISK_VIDEO.url).toBe("https://www.youtube.com/watch?v=UW2iQvkLr1k");
    expect(t.TRIBUNAL_RISK_VIDEO.durationSeconds).toBeGreaterThanOrEqual(300);
    expect(t.TRIBUNAL_RISK_VIDEO.durationLabel).toBe("13min22");
  });

  it("regra escrita: taça controlada, sem veículo, vídeo antes, sentença se passar", () => {
    const texto = t.TRIBUNAL_CONTROLLED_DRINK_ARTICLES.join(" ");
    expect(texto).toContain("uma taça em data especial, dentro da cota e no nível 1, sem utilizar veículo");
    expect(texto).toContain("vídeo sobre bebidas e riscos de pelo menos 5 minutos");
    expect(texto).toContain("só depois disso a taça está liberada");
    expect(texto).toContain("sentença na hora, sem julgamento");
    for (const artigo of t.TRIBUNAL_CONTROLLED_DRINK_ARTICLES) {
      expect(artigo.length).toBeLessThanOrEqual(140);
    }
  });

  it("exceção da Malaca: ouro entra mesmo com votação aberta, sem cancelá-la", () => {
    const patch = { articles: lei().articles };
    const semExcecao = t.tribunalPresidentDecree(lei(), patch, "Esclarecer.", new Date("2026-12-17T14:36:47Z"), "2026-12-17", "ouro");
    expect(semExcecao.ok).toBe(false);
    expect(semExcecao.error).toBe("canetada-em-revisao");
    const comExcecao = t.tribunalPresidentDecree(lei(), { descricao: "Bebida controlada dentro da cota, sem veículo, com vídeo de riscos antes." },
      "Esclarecer a bebida controlada.", new Date("2026-12-17T14:36:47Z"), "2026-12-17", "ouro",
      { exceptionMalaca: true, exceptionReason: "Exceção aberta com a concordância da Ministra Malaca." });
    expect(comExcecao.ok).toBe(true);
    expect(comExcecao.decree.category).toBe("ouro");
    expect(comExcecao.decree.status).toBe("valendo-sem-votacao");
    expect(comExcecao.decree.appealAvailableDate).toBe("2027-01-16");
    expect(comExcecao.decree.exception.by).toBe("malaca");
    // A votação anterior continua aberta e intacta.
    const aberta = t.tribunalPresidentDecreeOpen(comExcecao.law);
    expect(aberta.id).toBe("canetada-anterior");
    expect(aberta.votes.religiao.decision).toBe("derrubar");
    expect(aberta.votes.malaca.decision).toBe("derrubar");
    expect(t.tribunalPresidentDecreeWaitingAppeal(comExcecao.law).id).toBe(comExcecao.decree.id);
    expect(t.tribunalDecreeStatusLine(comExcecao.decree, "2026-12-17")).toContain("Exceção aberta com a concordância da Ministra Malaca");
    expect(t.tribunalDecreeStatusLine(comExcecao.decree, "2026-12-17")).toContain("liberado a partir de 16/01/2027");
    // Exceção não vale para bronze.
    const bronze = t.tribunalPresidentDecree(lei(), { descricao: "Outra." }, "x", new Date(), "2026-12-17", "bronze", { exceptionMalaca: true });
    expect(bronze.ok).toBe(false);
  });

  it("registro do vídeo assistido fica no histórico, sem duplicar no dia", () => {
    const r = t.tribunalRegisterRiskVideo(lei(), "2026-12-17", new Date("2026-12-17T15:00:00Z"));
    expect(r.ok).toBe(true);
    expect(t.tribunalRiskVideoWatchedOn(r.law, "2026-12-17")).toBe(true);
    expect(r.law.riskVideoWatchHistory[0].videoUrl).toContain("UW2iQvkLr1k");
    const deNovo = t.tribunalRegisterRiskVideo(r.law, "2026-12-17", new Date());
    expect(deNovo.outcome).toBe("ja-registrado");
    expect(deNovo.law.riskVideoWatchHistory).toHaveLength(1);
  });

  it("advogado lembra da condição do vídeo sem registro, e libera com registro hoje", () => {
    const sem = t.tribunalAdvogadoConsultar({ laws: [lei()], cases: [] }, { question: "Posso beber uma taça no Natal?" }, "2026-12-17");
    expect(sem.answer).toContain("sem utilizar veículo");
    expect(sem.answer).toContain("obrigatório assistir ao vídeo");
    expect(sem.answer).toContain("Assisti ao vídeo");
    const comRegistro = lei({ riskVideoWatchHistory: [{ date: "2026-12-17", videoTitle: "x", videoUrl: "y" }] });
    const com = t.tribunalAdvogadoConsultar({ laws: [comRegistro], cases: [] }, { question: "Posso beber uma taça no Natal?" }, "2026-12-17");
    expect(com.answer).toContain("Condição do vídeo cumprida hoje");
    expect(com.answer).toContain("liberada dentro da cota");
  });

  it("regra entra na Lei nº 001 por backfill uma vez, como ouro por exceção", () => {
    expect(app).toContain("canetada-ouro-bebida-controlada-2026-12-17");
    expect(app).toContain("bebidaControladaVideo");
    expect(app).toContain("Exceção aberta com a concordância da Ministra Malaca: a regra de esperar a votação é de cada dia");
    expect(app).toContain("▶️ Assistir ao vídeo de riscos (5+ min)");
    expect(app).toContain("✅ Assisti ao vídeo");
    expect(css).toContain(".tribunal-risk-video");
    expect(dark).toContain(".tribunal-risk-video");
  });

  it("as duas frentes ficam abertas e visíveis na Pauta, sem fechar nenhuma", () => {
    expect(app).toContain("as duas frentes ficam abertas, sem fechar nenhuma");
    // Votação anterior (bronze) e ouro por exceção coexistem na lei.
    const comExcecao = t.tribunalPresidentDecree(lei(), { descricao: "Bebida controlada dentro da cota, sem veículo, com vídeo de riscos antes." },
      "Esclarecer a bebida controlada.", new Date("2026-12-17T14:36:47Z"), "2026-12-17", "ouro",
      { exceptionMalaca: true });
    expect(comExcecao.law.presidentDecrees).toHaveLength(2);
    expect(comExcecao.law.presidentDecrees[0].status).toBe("aguardando-revisao");
    expect(comExcecao.law.presidentDecrees[1].status).toBe("valendo-sem-votacao");
  });

  it("cache sobe para v57", () => {
    expect(sw).toContain("meus-estudos-v81");
  });
});
