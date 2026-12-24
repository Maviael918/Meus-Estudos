// Fase 71 (regra dele em 2026-12-17: "quando se comete um crime e
// ele é registrado deve se pagar sem ter o julgamento. O julgamento
// é caso o advogado queira recorrer, mas o crime deve ser cumprido
// ali na íntegra; caso o advogado recorra aí sim vai para o
// tribunal da primeira instância") — crime registrado gera sentença
// ativa imediata sem julgamento; recurso do Advogado abre a
// primeira instância sem suspender o cumprimento; a decisão mantém,
// reduz ou anula; registros antigos intactos.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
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
const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = [^;]+;/)?.[0];
const regraSource = app.match(/const TRIBUNAL_CRIME_REGISTRADO_REGRA = "[^"]+";/)?.[0];
expect(lawIdSource && lockDaysSource && recenteSource && seloSource && hearingDaysSource && regraSource).toBeTruthy();

const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const t = new Function(
  decreeCategoriesSource + ";" +
  [lawIdSource, lockDaysSource, recenteSource, seloSource, hearingDaysSource, regraSource].join(";") + ";" +
  extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_NIVEIS_EMBRIAGUEZ") + ";" +
  extractObjectConst(app, "TRIBUNAL_GRAVIDADE_LABELS") + ";" +
  extractObjectConst(app, "TRIBUNAL_VOTING_KIND_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_HEARING_DECISIONS") + ";" +
  [
    "tribunalDefaultLaws", "tribunalLawStanceLabel", "tribunalLawNumberLabel",
    "tribunalNextLawNumber", "tribunalFormatDate", "tribunalLawStatus",
    "tribunalNormalizeText", "bemestarDayNumber", "tribunalBreachMeasure",
    "tribunalAccusationAdd", "tribunalCreateLaw", "tribunalIsValidDate",
    "tribunalAddBusinessDays", "tribunalHearingDaysLeft", "tribunalAppeal",
    "tribunalMajorityVerdict", "tribunalHoldHearing",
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
    "tribunalCrimeRegistrado", "tribunalRegistrarCrimeSentenca",
    "tribunalAdvogadoRecorrerPrimeiraInstancia",
    "tribunalLawPowerLabel", "tribunalLawNextPower", "tribunalLawVoteLabel",
    "tribunalLawScoreboard", "tribunalPresidentDecreeOpen", "tribunalFormatDate", "tribunalIsValidDate", "tribunalDecreeCategory", "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate", "tribunalPresidentDecreeWaitingAppeal", "tribunalDecreeAppealAvailable", "tribunalDecreeStatusLine", "tribunalAdvogadoDecreeNote",
    "tribunalLawExtinctionOpen", "tribunalVisibleLaws",
    "tribunalOpenLawVotings", "tribunalVotingKindLabel", "tribunalDayAgenda",
    "tribunalLawMaintenanceLine", "tribunalSetLawMaintenance",
    "tribunalCriteriaScore", "tribunalUid", "initialTribunalData", "normalizeTribunalData"
  ].map((name) => extractFunction(app, name)).join(";") +
  ";return { TRIBUNAL_ALCOHOL_LAW_ID, TRIBUNAL_CRIME_REGISTRADO_REGRA, tribunalDefaultLaws, tribunalAccusationAdd, tribunalRegistrarCrimeSentenca, tribunalAdvogadoRecorrerPrimeiraInstancia, tribunalHoldHearing, tribunalCrimeRegistrado, tribunalCondenacaoStatus, tribunalSentencaProgresso, tribunalRegistrarPagamentoHoras, tribunalSentencas, tribunalDayAgenda, normalizeTribunalData };"
)();

const leiSeca = () => t.tribunalDefaultLaws()[0];
const acusacao = (extra = {}) => t.tribunalAccusationAdd([], {
  lawId: t.TRIBUNAL_ALCOHOL_LAW_ID, what: "bebi cerveja na festa",
  date: "2026-12-17", outcome: "cedi", nivelEmbriaguez: 1, ...extra
}, "2026-12-17").entry;
const crime = (extra = {}) => t.tribunalRegistrarCrimeSentenca(leiSeca(), acusacao(extra), "2026-12-17");

describe("Fase 71 — crime registrado = sentença na hora, sem julgamento", () => {
  it("registrar o crime gera sentença ativa imediata, sem caso de julgamento", () => {
    const result = crime();
    expect(result.ok).toBe(true);
    const caso = result.case;
    expect(t.tribunalCrimeRegistrado(caso)).toBe(true);
    expect(caso.julgamentoStatus).toBe("sem-julgamento");
    expect(caso.appeal).toBeNull();
    expect(caso.votes).toEqual([]);
    expect(caso.condenacao.origem).toBe("crime-registrado");
    expect(caso.condenacao.recursoAdvogado.status).toBe("nao-recorrido");
    expect(caso.condenacao.multaHoras).toBe(5);
    expect(t.tribunalCondenacaoStatus(caso.condenacao, "2026-12-17")).toBe("ativa");
    expect(caso.condenacao.fundamentacao).toContain("sem julgamento");
    // Já entra na lista de Sentenças para pagar.
    const sentencas = t.tribunalSentencas({ cases: [caso] }, "2026-12-17");
    expect(sentencas).toHaveLength(1);
    expect(sentencas[0].progresso.horasRestantes).toBe(5);
  });

  it("gravidade relatada define a pena (nível 3 = máximo da lei)", () => {
    const result = crime({ nivelEmbriaguez: 3, what: "bebi até apagar" });
    expect(result.condenacao.gravidade).toBe("grave");
    expect(result.condenacao.penaMeses).toBe(6);
    expect(result.condenacao.multaHoras).toBe(20);
  });

  it("resistir não é crime: sem sentença", () => {
    expect(crime({ outcome: "resisti" })).toEqual({ ok: false, error: "sem-crime" });
  });

  it("lei sem punição escrita: sentença nasce sem inventar pena", () => {
    const lei = { ...leiSeca(), id: "lei-x", punicao: "" };
    const acc = { ...acusacao(), lawId: "lei-x" };
    const result = t.tribunalRegistrarCrimeSentenca(lei, acc, "2026-12-17");
    expect(result.ok).toBe(true);
    expect(result.condenacao.multaHoras).toBeNull();
    expect(result.condenacao.penaTexto).toContain("ainda não escrita");
  });
});

describe("Fase 71 — recurso do Advogado abre a primeira instância", () => {
  it("recorrer agenda audiência e a sentença continua sendo cumprida", () => {
    let caso = crime().case;
    caso = t.tribunalRegistrarPagamentoHoras(caso, 2, "2026-12-17").case;
    const result = t.tribunalAdvogadoRecorrerPrimeiraInstancia(caso, "Foi dentro da cota da lei", "2026-12-17");
    expect(result.ok).toBe(true);
    expect(result.hearing.status).toBe("aguardando");
    expect(result.hearing.id).toContain("primeira-instancia");
    expect(result.case.julgamentoStatus).toBe("aguardando-primeira-instancia");
    expect(result.case.appeal.primeiraInstancia).toBe(true);
    // Cumprimento não para: continua ativa, com o já pago guardado.
    expect(t.tribunalCondenacaoStatus(result.case.condenacao, "2026-12-17")).toBe("ativa");
    expect(t.tribunalSentencaProgresso(result.case.condenacao, "2026-12-17").horasRestantes).toBe(3);
    const pagando = t.tribunalRegistrarPagamentoHoras(result.case, 1, "2026-12-18");
    expect(pagando.ok).toBe(true);
    // Não recorre duas vezes nem sem argumento.
    expect(t.tribunalAdvogadoRecorrerPrimeiraInstancia(result.case, "de novo", "2026-12-18").error).toBe("recurso-ja-aberto");
    expect(t.tribunalAdvogadoRecorrerPrimeiraInstancia(caso, "  ", "2026-12-17").error).toBe("argumento-vazio");
  });

  it("julgamento mantém, reduz ou anula a sentença", () => {
    const recorrer = () => {
      const caso = t.tribunalRegistrarPagamentoHoras(crime().case, 2, "2026-12-17").case;
      return t.tribunalAdvogadoRecorrerPrimeiraInstancia(caso, "Argumento do Advogado", "2026-12-17");
    };
    let r = recorrer();
    let julgado = t.tribunalHoldHearing(r.hearing, r.case, "mantido", "A lei foi descumprida.", "", "2026-12-22");
    expect(julgado.case.condenacao.recursoAdvogado.status).toBe("mantida");
    expect(julgado.case.condenacao.multaHoras).toBe(5);
    expect(t.tribunalCondenacaoStatus(julgado.case.condenacao, "2026-12-22")).toBe("ativa");

    r = recorrer();
    julgado = t.tribunalHoldHearing(r.hearing, r.case, "condicoes", "Reduzir pela metade.", "", "2026-12-22");
    expect(julgado.case.condenacao.recursoAdvogado.status).toBe("reduzida");
    expect(julgado.case.condenacao.multaHoras).toBe(3);
    expect(t.tribunalSentencaProgresso(julgado.case.condenacao, "2026-12-22").horasRestantes).toBe(1);

    r = recorrer();
    julgado = t.tribunalHoldHearing(r.hearing, r.case, "permitido", "Estava dentro da cota.", "", "2026-12-22");
    expect(julgado.case.condenacao.recursoAdvogado.status).toBe("anulada");
    expect(t.tribunalCondenacaoStatus(julgado.case.condenacao, "2026-12-22")).toBe("anulada");
    // Histórico de pagamentos não é apagado.
    expect(julgado.case.condenacao.pagamentosHoras).toEqual([{ date: "2026-12-17", horas: 2 }]);
  });

  it("pauta do dia mostra sentença sem julgamento e recurso em andamento", () => {
    const caso = crime().case;
    let agenda = t.tribunalDayAgenda({ laws: [leiSeca()], cases: [caso], hearings: [] }, "2026-12-17");
    let item = agenda.items.find((entry) => entry.kind === "condenacao");
    expect(item.text).toContain("sem julgamento");
    const recurso = t.tribunalAdvogadoRecorrerPrimeiraInstancia(caso, "Argumento", "2026-12-17");
    agenda = t.tribunalDayAgenda({ laws: [leiSeca()], cases: [recurso.case], hearings: [recurso.hearing] }, "2026-12-17");
    item = agenda.items.find((entry) => entry.kind === "condenacao");
    expect(item.text).toContain("primeira instância");
    expect(item.text).toContain("continua sendo cumprida");
  });

  it("sync/normalização preserva origem, recurso e julgamento", () => {
    const recurso = t.tribunalAdvogadoRecorrerPrimeiraInstancia(crime().case, "Argumento", "2026-12-17");
    const data = t.normalizeTribunalData({ laws: [leiSeca()], cases: [recurso.case], hearings: [recurso.hearing] });
    expect(data.cases[0].crimeRegistrado).toBe(true);
    expect(data.cases[0].julgamentoStatus).toBe("aguardando-primeira-instancia");
    expect(data.cases[0].condenacao.origem).toBe("crime-registrado");
    expect(data.cases[0].condenacao.recursoAdvogado.status).toBe("aguardando-julgamento");
    expect(data.cases[0].appeal.primeiraInstancia).toBe(true);
  });

  it("registro antigo julgado fica como está, sem recurso novo", () => {
    const antigo = {
      id: "caso-antigo", type: "alcool", description: "Caso antigo julgado",
      verdict: "negado", lawId: t.TRIBUNAL_ALCOHOL_LAW_ID, voteDate: "2026-12-10",
      archived: true, condenacao: { lawId: t.TRIBUNAL_ALCOHOL_LAW_ID, lawTitle: "Lei Seca", lawNumber: 1, multaHoras: 5, pagamentosHoras: [] }
    };
    expect(t.tribunalCrimeRegistrado(antigo)).toBe(false);
    expect(t.tribunalAdvogadoRecorrerPrimeiraInstancia(antigo, "Argumento", "2026-12-17").error).toBe("nao-e-crime-registrado");
    const data = t.normalizeTribunalData({ laws: [leiSeca()], cases: [antigo] });
    expect(data.cases[0].condenacao.origem).toBe("");
    expect(data.cases[0].julgamentoStatus).toBe("");
  });
});

describe("Fase 71 — tela", () => {
  it("regra escrita na tela, botão do Advogado e registro sem julgamento", () => {
    expect(html).toContain("Crime registrado = sentença na hora, sem julgamento");
    expect(html).toContain("Julgamento só se o Advogado recorrer à primeira instância");
    expect(app).toContain("⚖️ Advogado recorrer — levar à primeira instância");
    expect(app).toContain("tribunalRegistrarCrimeSentenca(law, accusation, today)");
    expect(app).toContain("Crime registrado — sentença na hora, sem julgamento");
    expect(app).toContain("tribunalAdvogadoRecursoElement(sentenceCase, today)");
    expect(css).toContain(".tribunal-advogado-recorrer-toggle");
  });

  it("cache sobe para v53", () => {
    expect(sw).toContain("meus-estudos-v87");
  });
});
