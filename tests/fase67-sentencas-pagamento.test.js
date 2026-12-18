// Fase 67 (pedido dele em 2026-12-16 noite: "tá faltando a sentença
// acusatória onde tenho que pagar caso condenado") — página
// ⚖️ Sentenças com o que falta pagar, registro das horas da multa,
// histórico de pagamentos, pronúncia a partir da área e pauta do dia
// mostrando horas restantes e prazo.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractObjectConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\{[^}]*\\};`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
const lockDaysSource = app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = [^;]+;/)?.[0];
const recenteSource = app.match(/const TRIBUNAL_CONDENACAO_RECENTE_DIAS = [^;]+;/)?.[0];
const seloSource = app.match(/const TRIBUNAL_MANUTENCAO_SELO = "[^"]+";/)?.[0];
expect(lawIdSource && lockDaysSource && recenteSource && seloSource).toBeTruthy();

const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const t = new Function(
  decreeCategoriesSource + ";" +
  lawIdSource + ";" + lockDaysSource + ";" + recenteSource + ";" + seloSource + ";" +
  extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_NIVEIS_EMBRIAGUEZ") + ";" +
  extractObjectConst(app, "TRIBUNAL_GRAVIDADE_LABELS") + ";" +
  extractObjectConst(app, "TRIBUNAL_VOTING_KIND_LABELS") + ";" +
  [
    "tribunalDefaultLaws", "tribunalLawStanceLabel", "tribunalLawNumberLabel",
    "tribunalNextLawNumber", "tribunalFormatDate", "tribunalLawStatus",
    "tribunalNormalizeText", "bemestarDayNumber", "tribunalBreachMeasure",
    "tribunalAccusationAdd", "tribunalCreateLaw", "tribunalIsValidDate",
    "tribunalLawChangeLock", "tribunalLawReviewOpen", "tribunalLawModalData",
    "tribunalNivelEmbriaguezLabel", "tribunalGravidadeDoNivel",
    "tribunalDetectGravidade", "tribunalParsePunicao", "tribunalPenaDaLei",
    "tribunalAddMonths", "tribunalPronunciarCondenacao",
    "tribunalCondenacaoStatus", "tribunalCondenacaoLine",
    "tribunalIsVerdictRevealed", "tribunalPendingHearing",
    "tribunalDecidedHearing", "tribunalHasPendingHearing",
    "tribunalIsArchived", "tribunalCanCondenar", "tribunalActiveCondenacoes",
    "tribunalSentencaPagamentos", "tribunalSentencaProgresso",
    "tribunalRegistrarPagamentoHoras", "tribunalMarcarSentencaCumprida",
    "tribunalSentencas", "tribunalCasosAguardandoSentenca",
    "tribunalLawPowerLabel", "tribunalLawNextPower", "tribunalLawVoteLabel",
    "tribunalLawScoreboard", "tribunalPresidentDecreeOpen", "tribunalFormatDate", "tribunalIsValidDate", "tribunalDecreeCategory", "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate", "tribunalPresidentDecreeWaitingAppeal", "tribunalDecreeAppealAvailable", "tribunalDecreeStatusLine", "tribunalAdvogadoDecreeNote",
    "tribunalLawExtinctionOpen", "tribunalVisibleLaws",
    "tribunalOpenLawVotings", "tribunalVotingKindLabel", "tribunalDayAgenda",
    "tribunalLawMaintenanceLine", "tribunalSetLawMaintenance",
    "tribunalCriteriaScore", "initialTribunalData", "normalizeTribunalData"
  ].map((name) => extractFunction(app, name)).join(";") +
  ";return { TRIBUNAL_ALCOHOL_LAW_ID, tribunalDefaultLaws, tribunalPronunciarCondenacao, tribunalCondenacaoStatus, tribunalSentencaProgresso, tribunalRegistrarPagamentoHoras, tribunalMarcarSentencaCumprida, tribunalSentencas, tribunalCasosAguardandoSentenca, tribunalDayAgenda, normalizeTribunalData };"
)();

const leiSeca = () => t.tribunalDefaultLaws()[0];
const casoNegado = (extra = {}) => ({
  id: "caso-1", type: "alcool", description: "Acusação — Lei Seca: tomei uma cerveja na festa",
  verdict: "negado", lawId: t.TRIBUNAL_ALCOHOL_LAW_ID, voteDate: "2026-12-10",
  archived: false, condenacao: null, nivelEmbriaguez: 1, ...extra
});
const condenado = () => t.tribunalPronunciarCondenacao(casoNegado(), leiSeca(), {}, "2026-12-12").case;

describe("Fase 67 — progresso e pagamento da multa em horas", () => {
  it("sentença nova nasce sem pagamentos e com o total a pagar", () => {
    const caso = condenado();
    expect(caso.condenacao.pagamentosHoras).toEqual([]);
    const progresso = t.tribunalSentencaProgresso(caso.condenacao, "2026-12-16");
    expect(progresso).toMatchObject({ multaHoras: 5, horasPagas: 0, horasRestantes: 5, percentual: 0, status: "ativa" });
  });

  it("+1 hora e registrar horas entram no histórico com data", () => {
    let caso = condenado();
    let result = t.tribunalRegistrarPagamentoHoras(caso, 1, "2026-12-16");
    expect(result.ok).toBe(true);
    caso = result.case;
    result = t.tribunalRegistrarPagamentoHoras(caso, 2, "2026-12-17");
    caso = result.case;
    expect(caso.condenacao.pagamentosHoras).toEqual([
      { date: "2026-12-16", horas: 1 },
      { date: "2026-12-17", horas: 2 }
    ]);
    expect(t.tribunalSentencaProgresso(caso.condenacao, "2026-12-17"))
      .toMatchObject({ horasPagas: 3, horasRestantes: 2, percentual: 60, status: "ativa" });
  });

  it("não paga além do total nem aceita horas inválidas", () => {
    const caso = condenado();
    expect(t.tribunalRegistrarPagamentoHoras(caso, 0, "2026-12-16").ok).toBe(false);
    expect(t.tribunalRegistrarPagamentoHoras(casoNegado(), 1, "2026-12-16").error).toBe("sem-sentenca");
    const result = t.tribunalRegistrarPagamentoHoras(caso, 99, "2026-12-16");
    expect(result.registradas).toBe(5);
    expect(t.tribunalRegistrarPagamentoHoras(result.case, 1, "2026-12-17").error).toBe("multa-ja-paga");
  });

  it("cumprida só com prazo terminado E horas pagas, ou confirmação dele", () => {
    let caso = condenado();
    // Prazo terminou (fim 2027-01-12) mas faltam horas: continua ativa.
    expect(t.tribunalCondenacaoStatus(caso.condenacao, "2027-01-13")).toBe("ativa");
    // Pagou tudo depois do prazo: cumprida na hora do pagamento.
    const result = t.tribunalRegistrarPagamentoHoras(caso, 5, "2027-01-13");
    expect(result.condenacao.cumpridaEm).toBe("2027-01-13");
    expect(t.tribunalCondenacaoStatus(result.condenacao, "2027-01-13")).toBe("cumprida");
    // Pagou tudo antes do prazo: ainda ativa até o prazo ou confirmação.
    caso = t.tribunalRegistrarPagamentoHoras(caso, 5, "2026-12-20").case;
    expect(t.tribunalCondenacaoStatus(caso.condenacao, "2026-12-20")).toBe("ativa");
    const confirmada = t.tribunalMarcarSentencaCumprida(caso, "2026-12-21");
    expect(t.tribunalCondenacaoStatus(confirmada.condenacao, "2026-12-21")).toBe("cumprida");
  });

  it("pagamentos sobrevivem à normalização/sync", () => {
    const caso = t.tribunalRegistrarPagamentoHoras(condenado(), 2, "2026-12-16").case;
    const data = t.normalizeTribunalData({ laws: [leiSeca()], cases: [caso] });
    expect(data.cases[0].condenacao.pagamentosHoras).toEqual([{ date: "2026-12-16", horas: 2 }]);
  });
});

describe("Fase 67 — lista de sentenças e aguardando sentença", () => {
  it("ativas primeiro, com progresso; sem dados, lista vazia", () => {
    const ativa = condenado();
    const cumprida = t.tribunalMarcarSentencaCumprida(
      t.tribunalPronunciarCondenacao(casoNegado({ id: "caso-2" }), leiSeca(), {}, "2026-12-15").case,
      "2026-12-16"
    ).case;
    const sentencas = t.tribunalSentencas({ cases: [cumprida, ativa, casoNegado({ id: "caso-3" })] }, "2026-12-16");
    expect(sentencas).toHaveLength(2);
    expect(sentencas[0].caseId).toBe("caso-1");
    expect(sentencas[0].progresso.horasRestantes).toBe(5);
    expect(sentencas[1].progresso.status).toBe("cumprida");
    expect(t.tribunalSentencas({ cases: [] }, "2026-12-16")).toEqual([]);
    expect(t.tribunalSentencas({}, "2026-12-16")).toEqual([]);
  });

  it("caso julgado contra o Cay sem sentença aparece para pronunciar", () => {
    const data = { laws: [leiSeca()], cases: [casoNegado(), condenado()], hearings: [] };
    const aguardando = t.tribunalCasosAguardandoSentenca(data, "2026-12-16");
    expect(aguardando).toHaveLength(1);
    expect(aguardando[0].caseRecord.id).toBe("caso-1");
    expect(aguardando[0].law.id).toBe(t.TRIBUNAL_ALCOHOL_LAW_ID);
  });

  it("pauta do dia mostra sentença ativa com horas restantes e prazo", () => {
    const caso = t.tribunalRegistrarPagamentoHoras(condenado(), 2, "2026-12-16").case;
    const agenda = t.tribunalDayAgenda({ laws: [leiSeca()], cases: [caso], hearings: [] }, "2026-12-16");
    const item = agenda.items.find((entry) => entry.kind === "condenacao");
    expect(item.page).toBe("sentencas");
    expect(item.title).toContain("Sentença ativa");
    expect(item.text).toContain("Faltam pagar 3 de 5 horas alternadas");
    expect(item.text).toContain("Pena até 12/01/2027");
  });
});

describe("Fase 67 — tela de Sentenças", () => {
  it("aba, página, botões grandes e barra de progresso", () => {
    expect(html).toContain('data-tribunal-page="sentencas"');
    expect(html).toContain("⚖️ Sentenças");
    expect(html).toContain('id="tribunal-sentences-list"');
    expect(html).toContain('id="tribunal-sentences-pending-list"');
    expect(app).toContain('"sentencas"');
    expect(app).toContain("renderTribunalSentences(today)");
    expect(app).toContain("＋1 hora cumprida");
    expect(app).toContain("Registrar horas cumpridas");
    expect(app).toContain("Marcar sentença como cumprida");
    expect(app).toContain("⚖️ Pronunciar sentença");
    expect(app).toContain("Nenhuma sentença ativa");
    expect(app).toContain('"tribunal-sentences", 3');
    expect(css).toContain(".tribunal-sentence-bar");
    expect(darkCss).toContain(".tribunal-sentence");
  });

  it("cache sobe para v49", () => {
    expect(sw).toContain("meus-estudos-v66");
  });
});
