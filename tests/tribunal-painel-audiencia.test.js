import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = [^;]+;/)?.[0];
expect(hearingDaysSource).toBeTruthy();
const hearingDecisionsSource = app.match(/const TRIBUNAL_HEARING_DECISIONS = \[[^\]]+\];/)?.[0];
expect(hearingDecisionsSource).toBeTruthy();
const genericKeywordsSource = app.match(/const TRIBUNAL_GENERIC_KEYWORDS = \[[^\]]+\];/)?.[0];
expect(genericKeywordsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + hearingDaysSource + ";" +
  hearingDecisionsSource + ";" +
  extractConst(app, "TRIBUNAL_CAUSES") + ";" +
  genericKeywordsSource + ";" +
  extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES") + ";" +
  extractConst(app, "TRIBUNAL_JURY") + ";" +
  extractFunction(app, "bemestarDayNumber") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalAlcoholLawReminder") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalParseAmountCents") + ";" +
  extractFunction(app, "tribunalCauseScore") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalAskJudge") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalAddBusinessDays") + ";" +
  extractFunction(app, "tribunalHearingDaysLeft") + ";" +
  extractFunction(app, "tribunalAppeal") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalHoldHearing") + ";" +
  extractFunction(app, "tribunalSimilarCases") + ";" +
  extractFunction(app, "tribunalCoherenceCheck") + ";" +
  extractFunction(app, "tribunalJuryVotes") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalPendingHearing") + ";" +
  extractFunction(app, "tribunalHasPendingHearing") + ";" +
  extractFunction(app, "tribunalIsArchived") + ";" +
  "return { tribunalHearingDaysLeft, tribunalAppeal, tribunalHoldHearing, tribunalMajorityVerdict, tribunalJuryVotes, tribunalAskJudge, tribunalIsArchived };"
)();

const {
  tribunalHearingDaysLeft, tribunalAppeal, tribunalHoldHearing,
  tribunalMajorityVerdict, tribunalJuryVotes, tribunalAskJudge, tribunalIsArchived
} = tribunal;

const laws = [{ id: "lei-alcool-zero-1ano", title: "Lei do álcool zero", text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano.", reason: "Alto índice de descontrole com álcool.", startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null }];
const TODAY = "2026-12-10";
const HEARING_DAY = "2026-12-11"; // sexta-feira: a audiência real do usuário

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

const judgedCase = {
  id: "caso-audiencia", type: "alcool", description: "Beber uma cerveja na festa",
  amountCents: null, verdict: "negado", reason: "Negado pela lei do álcool zero.",
  createdAt: "2026-12-08T20:00:00.000Z", voteDate: "2026-12-09",
  archived: false, archivedAt: "", instance: 1, instances: [], transitoEmJulgado: false
};

// A audiência real do usuário: recorreu pedindo que vinho conte como
// degustação, contra a lei do álcool zero; audiência na sexta 11/12.
const pendingHearing = (overrides = {}) => ({
  id: "audiencia-caso-audiencia", caseId: "caso-audiencia",
  caseDescription: "Beber uma cerveja na festa", caseType: "alcool",
  originalVerdict: "negado", argument: "Quero que vinho conte como degustação.",
  appealDate: "2026-12-08", hearingDate: HEARING_DAY, status: "aguardando",
  decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: "",
  ...overrides
});

// --- DOM falso mínimo, só o que renderTribunalHearings usa: criar
// elementos, append/replaceChildren, classList, addEventListener e os
// campos do formulário (value, disabled, scrollIntoView, focus). ---
class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.disabled = false;
    this.handlers = {};
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        const next = force !== undefined ? force : !classes.has(name);
        if (next) classes.add(name); else classes.delete(name);
        return next;
      }
    };
    this._classes = classes;
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  setAttribute(name, value) { this[name] = String(value); }
  scrollIntoView() {}
  focus() {}
}

function allText(el) {
  let out = el.textContent || "";
  for (const child of el.children || []) out += " " + allText(child);
  return out;
}

function findButton(el) {
  if (el.tagName === "BUTTON") return el;
  for (const child of el.children || []) {
    const found = findButton(child);
    if (found) return found;
  }
  return null;
}

function findByClass(el, className) {
  if (el.className && el.className.split(" ").includes(className)) return el;
  for (const child of el.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

function makeHarness(data) {
  const registry = {};
  for (const id of ["tribunal-hearings-list", "tribunal-hearings-decided-list", "tribunal-hearing-id", "tribunal-jury-box", "tribunal-hearing-decision", "tribunal-hearing-form", "tribunal-hearing-reason", "tribunal-hearing-form-box"]) {
    registry[id] = new FakeElement(id.includes("form") && !id.includes("box") ? "form" : "div");
  }
  registry["tribunal-jury-box"].classList.add("hidden");
  registry["tribunal-hearing-form-box"].classList.add("hidden");
  const document = { createElement: (tag) => new FakeElement(tag) };
  const byId = (id) => registry[id] || null;
  const carData = { records: [], monthlyBudgetCents: 0 };
  const render = new Function(
    "tribunalData", "carData", "document", "byId",
    "let tribunalCurrentJury = [];" +
    extractConst(app, "TRIBUNAL_JURY") + ";" +
    extractFunction(app, "tribunalIsValidDate") + ";" +
    extractFunction(app, "tribunalFormatDate") + ";" +
    extractFunction(app, "tribunalVerdictLabel") + ";" +
    extractFunction(app, "tribunalHearingDaysLeft") + ";" +
    extractFunction(app, "tribunalNormalizeText") + ";" +
    extractFunction(app, "tribunalPrecedentScore") + ";" +
    extractFunction(app, "tribunalSimilarCases") + ";" +
    extractFunction(app, "tribunalCoherenceCheck") + ";" +
    extractFunction(app, "tribunalMajorityVerdict") + ";" +
    extractFunction(app, "tribunalJuryVotes") + ";" +
    extractFunction(app, "tribunalCarContext") + ";" +
    extractFunction(app, "tribunalJuryVotesElement") + ";" +
    extractFunction(app, "renderTribunalHearings") + ";" +
    "return { renderTribunalHearings, getJury: () => tribunalCurrentJury };"
  )(data, carData, document, byId);
  return { ...render, registry };
}

describe("Fase 29 — painel da audiência de volta (só a pauta)", () => {
  it("a pauta está na página, entre Causas e Advogado, com lista e formulário", () => {
    expect(tribunalSection).toContain('id="tribunal-hearings-list"');
    expect(tribunalSection).toContain('id="tribunal-hearings-decided-list"');
    expect(tribunalSection).toContain("Audiências julgadas");
    expect(tribunalSection).toContain('id="tribunal-hearing-form"');
    expect(tribunalSection).toContain('id="tribunal-hearing-id"');
    expect(tribunalSection).toContain('id="tribunal-hearing-decision"');
    expect(tribunalSection).toContain('id="tribunal-hearing-reason"');
    expect(tribunalSection).toContain('id="tribunal-hearing-sources"');
    expect(tribunalSection).toContain('id="tribunal-hearing-status"');
    expect(tribunalSection).toContain('id="tribunal-jury-box"');
    expect(tribunalSection).toContain("PAUTA DE AUDIÊNCIAS");
    expect(tribunalSection).toContain("Audiências marcadas");
    const order = ["tribunal-archive-list", "tribunal-hearings-list", "tribunal-advogado-analysis"];
    const positions = order.map((id) => tribunalSection.indexOf(`id="${id}"`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // O formulário está ligado de novo ao handler que já existia.
    expect(app).toContain("function submitTribunalHearing(");
    expect(app).toContain('addEventListener("submit", submitTribunalHearing)');
    expect(app).toContain("function renderTribunalHearings(");
  });

  it("audiência pendente aparece com data, contagem regressiva, veredito e argumento", () => {
    const { renderTribunalHearings, registry } = makeHarness({ laws, cases: [judgedCase], hearings: [pendingHearing()] });
    renderTribunalHearings(TODAY);
    const list = registry["tribunal-hearings-list"];
    expect(list.children).toHaveLength(1);
    const text = allText(list);
    expect(text).toContain("11/12/2026");
    expect(text).toContain("falta 1 dia");
    expect(text).toContain("Beber uma cerveja na festa");
    expect(text).toContain("Veredito em julgamento: ⛔ Negado");
    expect(text).toContain("Argumento do recurso: Quero que vinho conte como degustação.");
    expect(tribunalHearingDaysLeft(HEARING_DAY, TODAY)).toBe(1);
    expect(tribunalHearingDaysLeft(HEARING_DAY, HEARING_DAY)).toBe(0);
  });

  it("o botão fica desativado antes da data e ativo no dia (e depois, atrasado)", () => {
    const before = makeHarness({ laws, cases: [judgedCase], hearings: [pendingHearing()] });
    before.renderTribunalHearings(TODAY);
    const buttonBefore = findButton(before.registry["tribunal-hearings-list"]);
    expect(buttonBefore).toBeTruthy();
    expect(buttonBefore.textContent).toBe("Realizar audiência");
    expect(buttonBefore.disabled).toBe(true);

    const onDay = makeHarness({ laws, cases: [judgedCase], hearings: [pendingHearing()] });
    onDay.renderTribunalHearings(HEARING_DAY);
    expect(allText(onDay.registry["tribunal-hearings-list"])).toContain("hoje");
    expect(findButton(onDay.registry["tribunal-hearings-list"]).disabled).toBe(false);

    const late = makeHarness({ laws, cases: [judgedCase], hearings: [pendingHearing()] });
    late.renderTribunalHearings("2026-12-12");
    expect(allText(late.registry["tribunal-hearings-list"])).toContain("atrasada há 1 dia");
    expect(findButton(late.registry["tribunal-hearings-list"]).disabled).toBe(false);
  });

  it("clicar em Realizar audiência no dia abre o formulário com o júri de 5 e a decisão da maioria", () => {
    const { renderTribunalHearings, registry, getJury } = makeHarness({ laws, cases: [judgedCase], hearings: [pendingHearing()] });
    renderTribunalHearings(HEARING_DAY);
    const button = findButton(registry["tribunal-hearings-list"]);
    expect(button.disabled).toBe(false);
    button.handlers.click[0]();
    expect(registry["tribunal-hearing-id"].value).toBe("audiencia-caso-audiencia");
    expect(registry["tribunal-hearing-form-box"].classList.contains("hidden")).toBe(false);
    expect(registry["tribunal-hearing-decision"].disabled).toBe(true);
    expect(["mantido", "condicoes", "permitido"]).toContain(registry["tribunal-hearing-decision"].value);
    const jury = getJury();
    expect(jury).toHaveLength(5);
    expect(jury.map((vote) => vote.juror)).toEqual(["disciplinado", "cauteloso", "amigo", "contador", "ja-passou"]);
    const juryBox = registry["tribunal-jury-box"];
    expect(juryBox.classList.contains("hidden")).toBe(false);
    const juryText = allText(juryBox);
    expect(juryText).toContain("Júri sorteado — decisão por maioria:");
    for (const title of ["O disciplinado", "O cauteloso", "O amigo", "O contador", "Quem já passou pelo mesmo"]) {
      expect(juryText).toContain(title);
    }
    const majority = tribunalMajorityVerdict(jury);
    const expectedDecision = majority.verdict === "negado" ? "mantido" : majority.verdict;
    expect(registry["tribunal-hearing-decision"].value).toBe(expectedDecision);
  });

  it("sem audiência, a pauta mostra só as linhas curtas", () => {
    const { renderTribunalHearings, registry } = makeHarness({ laws, cases: [judgedCase], hearings: [] });
    renderTribunalHearings(TODAY);
    const list = registry["tribunal-hearings-list"];
    expect(list.children).toHaveLength(1);
    expect(list.children[0].tagName).toBe("P");
    expect(list.children[0].className).toBe("tribunal-empty");
    expect(list.children[0].textContent).toBe("Nenhuma audiência marcada.");
    const decidedList = registry["tribunal-hearings-decided-list"];
    expect(decidedList.children).toHaveLength(1);
    expect(decidedList.children[0].textContent).toBe("Nenhuma audiência julgada.");
  });

  it("audiência realizada vai para a lista de julgadas, com a data da decisão — sem botão", () => {
    const juryVotes = tribunalJuryVotes(judgedCase, { pastCases: [judgedCase] });
    const held = {
      ...pendingHearing(), status: "realizada", decision: "mantido",
      reason: "A lei do álcool zero não abre exceção para degustação.",
      externalReview: "", sources: "AA — aa.org.br", jury: { votes: juryVotes, majority: tribunalMajorityVerdict(juryVotes).verdict, counts: tribunalMajorityVerdict(juryVotes).counts },
      decidedAt: HEARING_DAY
    };
    const { renderTribunalHearings, registry } = makeHarness({ laws, cases: [judgedCase], hearings: [held] });
    renderTribunalHearings(HEARING_DAY);
    // A lista de marcadas fica só com a linha curta: a decidida não
    // se mistura com as pendentes.
    const list = registry["tribunal-hearings-list"];
    expect(list.children).toHaveLength(1);
    expect(list.children[0].textContent).toBe("Nenhuma audiência marcada.");
    const decidedList = registry["tribunal-hearings-decided-list"];
    const text = allText(decidedList);
    expect(text).toContain("Julgada em 11/12/2026 — decisão: ⛔ Negado");
    expect(text).toContain("Decisão da audiência: ⛔ Negado. A lei do álcool zero não abre exceção para degustação.");
    expect(text).toContain("Fontes consultadas: AA — aa.org.br");
    expect(text).toContain("O disciplinado");
    expect(findButton(decidedList)).toBeNull();
    expect(findButton(list)).toBeNull();
  });
});

describe("Fase 29 — realizar a audiência registra tudo e vira precedente", () => {
  it("a decisão final guarda motivo, fontes consultadas e os 5 votos do júri", () => {
    const appealed = tribunalAppeal({ ...judgedCase, appeal: null }, "Quero que vinho conte como degustação.", "2026-12-08");
    expect(appealed.ok).toBe(true);
    const juryVotes = tribunalJuryVotes(appealed.case, { pastCases: [judgedCase] });
    expect(juryVotes).toHaveLength(5);
    const result = tribunalHoldHearing(
      appealed.hearing, appealed.case, "mantido",
      "A lei do álcool zero não abre exceção para degustação.",
      "", HEARING_DAY, "AA — aa.org.br", juryVotes
    );
    expect(result.ok).toBe(true);
    expect(result.hearing.status).toBe("realizada");
    expect(result.hearing.decision).toBe("mantido");
    expect(result.hearing.reason).toBe("A lei do álcool zero não abre exceção para degustação.");
    expect(result.hearing.sources).toBe("AA — aa.org.br");
    expect(result.hearing.jury.votes).toHaveLength(5);
    expect(result.hearing.jury.votes.map((vote) => vote.juror)).toEqual(["disciplinado", "cauteloso", "amigo", "contador", "ja-passou"]);
    expect(result.hearing.jury.majority).toBe(tribunalMajorityVerdict(juryVotes).verdict);
    expect(result.hearing.decidedAt).toBe(HEARING_DAY);
    expect(result.case.verdict).toBe("negado");
    expect(result.case.appeal.status).toBe("decidida");
    expect(result.case.appeal.outcome).toBe("mantido");
    expect(result.case.appeal.sources).toBe("AA — aa.org.br");
    expect(result.case.appeal.jury.votes).toHaveLength(5);
  });

  it("sem motivo escrito a audiência não é registrada", () => {
    const appealed = tribunalAppeal({ ...judgedCase, appeal: null }, "Quero que vinho conte como degustação.", "2026-12-08");
    expect(tribunalHoldHearing(appealed.hearing, appealed.case, "mantido", "   ", "", HEARING_DAY, "", [])).toEqual({ ok: false, error: "motivo-vazio" });
  });

  it("a decisão da audiência vira precedente: uma pergunta parecida usa o veredito final", () => {
    const appealed = tribunalAppeal({ ...judgedCase, appeal: null }, "Quero que vinho conte como degustação.", "2026-12-08");
    const decided = tribunalHoldHearing(appealed.hearing, appealed.case, "mantido", "A lei não abre exceção.", "", HEARING_DAY, "AA — aa.org.br", []).case;
    const answer = tribunalAskJudge("Posso beber uma cerveja na festa?", {
      today: "2026-12-12", laws, carMonthSpentCents: 0, carMonthlyBudgetCents: 0, precedents: [decided]
    });
    expect(answer.matched).toBe(true);
    expect(answer.source).toBe("precedente");
    expect(answer.verdict).toBe("negado");
    expect(answer.reason).toContain("jurisprudência");
  });
});

describe("Fase 29 — o caso com audiência continua em andamento (Fase 27 não quebra)", () => {
  it("veredito revelado + audiência pendente para sexta: não é arquivo", () => {
    expect(tribunalIsArchived(judgedCase, TODAY, [pendingHearing()])).toBe(false);
    expect(tribunalIsArchived(judgedCase, HEARING_DAY, [pendingHearing()])).toBe(false);
    expect(tribunalIsArchived(judgedCase, TODAY, [])).toBe(true);
  });

  it("depois que a audiência é realizada, o caso volta a ser arquivo", () => {
    const held = { ...pendingHearing(), status: "realizada", decision: "mantido", reason: "Mantido.", decidedAt: HEARING_DAY };
    expect(tribunalIsArchived(judgedCase, HEARING_DAY, [held])).toBe(true);
  });
});

describe("Fase 29 — só a pauta voltou, o resto da Fase 23 continua fora", () => {
  it("nenhum outro painel removido volta à tela", () => {
    for (const gone of [
      'id="tribunal-ask-form"', 'id="tribunal-case-form"', 'id="tribunal-diary-form"',
      'id="tribunal-report-form"', 'id="tribunal-breach-form"',
      'id="tribunal-law-change-form"', 'id="tribunal-laws-details"',
      'id="tribunal-weekly-review-list"',
      'id="tribunal-diary-list"', 'id="tribunal-reports-list"', 'id="tribunal-breaches-list"',
      'id="tribunal-advogado-report-button"', 'id="tribunal-advogado-case-button"',
      "DIÁRIO DO TRIBUNAL", "REVISÃO SEMANAL", "Banca do Tribunal",
      "Relatar o que aconteceu", "Perguntar ao juiz"
    ]) {
      expect(tribunalSection).not.toContain(gone);
    }
    // A pauta não trouxe de volta os botões "Ver mais" nem "Detalhes".
    expect(tribunalSection).not.toContain("Ver mais");
    expect(tribunalSection).not.toContain("Detalhes");
    expect(app).not.toContain("function tribunalCaseDetailsElement(");
  });

  it("alvo de toque de 48px no botão da audiência, sem voz, sem anjo/diabo e sem perda de ponto", () => {
    expect(css).toContain(".tribunal-hearing-hold");
    expect(css).toContain("min-height: 48px");
    expect(css).toContain(".tribunal-votes");
    expect(app).not.toContain("speechSynthesis");
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
    expect(page.toLowerCase()).not.toContain("diabo");
    expect(page.toLowerCase()).not.toContain("anjo");
  });
});
