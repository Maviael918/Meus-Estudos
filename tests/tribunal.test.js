import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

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
const cooldownSource = app.match(/const TRIBUNAL_LAW_CHANGE_COOLDOWN_MS = [^;]+;/)?.[0];
expect(cooldownSource).toBeTruthy();
const measuresSource = extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES");
const measureTitles = [...measuresSource.matchAll(/title:\s*"([^"]+)"/g)].map((m) => m[1]);
expect(measureTitles.length).toBeGreaterThanOrEqual(3);

const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = [^;]+;/)?.[0];
expect(hearingDaysSource).toBeTruthy();
const hearingDecisionsSource = app.match(/const TRIBUNAL_HEARING_DECISIONS = \[[^\]]+\];/)?.[0];
expect(hearingDecisionsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + cooldownSource + ";" + measuresSource + ";" +
  hearingDaysSource + ";" + hearingDecisionsSource + ";" +
  extractFunction(app, "bemestarDayNumber") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalAlcoholLawReminder") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalBreachMeasure") + ";" +
  extractFunction(app, "tribunalAppeal") + ";" +
  extractFunction(app, "tribunalAddBusinessDays") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalHoldHearing") + ";" +
  extractFunction(app, "tribunalHearingDaysLeft") + ";" +
  extractFunction(app, "tribunalHearingTodayLine") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalApplyPendingLawChanges") + ";" +
  extractFunction(app, "tribunalDuelInitial") + ";" +
  extractFunction(app, "tribunalBattleGameInitial") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalFormatDate, tribunalLawStatus, tribunalAlcoholLawReminder, tribunalJudgeCase, tribunalBreachMeasure, tribunalAppeal, tribunalAddBusinessDays, tribunalHoldHearing, tribunalHearingDaysLeft, tribunalHearingTodayLine, tribunalRequestLawChange, tribunalApplyPendingLawChanges, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalFormatDate, tribunalLawStatus, tribunalAlcoholLawReminder,
  tribunalJudgeCase, tribunalBreachMeasure, tribunalAppeal,
  tribunalAddBusinessDays, tribunalHoldHearing, tribunalHearingDaysLeft, tribunalHearingTodayLine,
  tribunalRequestLawChange, tribunalApplyPendingLawChanges,
  initialTribunalData, normalizeTribunalData
} = tribunal;

describe("leis do Tribunal (Fase 9)", () => {
  it("traz a lei do álcool zero pré-registrada, de 2026-12-07 a 2027-12-07", () => {
    const laws = tribunalDefaultLaws();
    expect(laws).toHaveLength(1);
    expect(laws[0].id).toBe("lei-alcool-zero-1ano");
    expect(laws[0].title).toBe("Lei do álcool zero");
    expect(laws[0].text).toContain("nem para degustar");
    expect(laws[0].startDate).toBe("2026-12-07");
    expect(laws[0].endDate).toBe("2027-12-07");
    expect(tribunalFormatDate("2027-12-07")).toBe("07/12/2027");
  });

  it("calcula o status da lei pela data: futura, ativa e expirada", () => {
    const law = tribunalDefaultLaws()[0];
    expect(tribunalLawStatus(law, "2026-12-06")).toBe("futura");
    expect(tribunalLawStatus(law, "2026-12-07")).toBe("ativa");
    expect(tribunalLawStatus(law, "2027-06-01")).toBe("ativa");
    expect(tribunalLawStatus(law, "2027-12-07")).toBe("ativa");
    expect(tribunalLawStatus(law, "2027-12-08")).toBe("expirada");
  });

  it("lembra da lei do álcool no Telegram só enquanto ela está ativa", () => {
    expect(tribunalAlcoholLawReminder("2026-12-07")).toBe("⚖️ O tribunal lembra: lei do álcool zero valendo até 07/12/2027.");
    expect(tribunalAlcoholLawReminder("2027-12-08")).toBe("");
    expect(tribunalAlcoholLawReminder("não-é-data")).toBe("");
  });
});

describe("vereditos do juiz (Fase 9)", () => {
  it("nega qualquer caso de álcool enquanto a lei está ativa, citando a lei", () => {
    const result = tribunalJudgeCase(
      { type: "alcool", description: "Só um gole na festa?" },
      { today: "2027-01-15", laws: tribunalDefaultLaws() }
    );
    expect(result.verdict).toBe("negado");
    expect(result.lawId).toBe("lei-alcool-zero-1ano");
    expect(result.reason).toContain("Lei do álcool zero");
    expect(result.reason).toContain("07/12/2027");
  });

  it("não nega álcool depois que a lei vence — vira permitido com condições", () => {
    const result = tribunalJudgeCase(
      { type: "alcool", description: "Um brinde no ano novo?" },
      { today: "2027-12-08", laws: tribunalDefaultLaws() }
    );
    expect(result.verdict).toBe("condicoes");
    expect(result.reason).not.toContain("Negado");
  });

  it("nega compra do carro que estoura a cota do mês, mostrando os valores", () => {
    const result = tribunalJudgeCase(
      { type: "carro", description: "Trocar os pneus", amountCents: 20000 },
      { today: "2026-12-07", laws: tribunalDefaultLaws(), carMonthSpentCents: 10000, carMonthlyBudgetCents: 25000 }
    );
    expect(result.verdict).toBe("negado");
    expect(result.reason).toMatch(/R\$\s200,00/);
    expect(result.reason).toMatch(/R\$\s250,00/);
  });

  it("permite compra do carro que cabe na cota", () => {
    const result = tribunalJudgeCase(
      { type: "carro", description: "Troca de óleo", amountCents: 10000 },
      { today: "2026-12-07", laws: tribunalDefaultLaws(), carMonthSpentCents: 10000, carMonthlyBudgetCents: 25000 }
    );
    expect(result.verdict).toBe("permitido");
    expect(result.reason).toMatch(/R\$\s50,00/);
  });

  it("sem dados de Finanças, a compra do carro vira permitido com condições — nunca um sim cego", () => {
    const result = tribunalJudgeCase(
      { type: "carro", description: "Peça do carro", amountCents: 50000 },
      { today: "2026-12-07", laws: tribunalDefaultLaws(), carMonthSpentCents: null, carMonthlyBudgetCents: null }
    );
    expect(result.verdict).toBe("condicoes");
    expect(result.reason).toContain("Finanças");
  });

  it("outros casos viram permitido com condições e uma pergunta para refletir", () => {
    const result = tribunalJudgeCase(
      { type: "financas", description: "Comprar um celular novo?" },
      { today: "2026-12-07", laws: tribunalDefaultLaws() }
    );
    expect(result.verdict).toBe("condicoes");
    expect(result.reason).toContain("?");
  });
});

describe("descumprimento e recurso (Fase 9)", () => {
  it("o descumprimento recebe uma medida construtiva, com prazo de 3 dias e sem vergonha", () => {
    const measure = tribunalBreachMeasure("lei-alcool-zero-1ano", "2026-12-07");
    expect(measureTitles).toContain(measure.title);
    expect(measure.dueDate).toBe("2026-12-10");
    expect(measure.detail).toBeTruthy();
    expect(measure.title.toLowerCase()).not.toContain("vergonha");
    expect(measure.title.toLowerCase()).not.toContain("castigo");
  });

  it("o recurso suspende o veredito e marca a audiência em até 3 dias úteis, sem mudar nada na hora", () => {
    const caseRecord = { id: "caso-1", type: "carro", description: "Trocar os pneus por R$ 480,00", verdict: "negado", reason: "Negado.", appeal: null };
    const result = tribunalAppeal(caseRecord, "Preciso do carro para trabalhar.", "2026-12-07");
    expect(result.ok).toBe(true);
    expect(result.case.verdict).toBe("negado");
    expect(result.case.appeal.status).toBe("aguardando");
    expect(result.case.appeal.hearingDate).toBe("2026-12-10");
    expect(result.hearing.status).toBe("aguardando");
    expect(result.hearing.hearingDate).toBe("2026-12-10");
    expect(result.hearing.originalVerdict).toBe("negado");
    expect(result.hearing.argument).toBe("Preciso do carro para trabalhar.");
  });

  it("a audiência de um recurso de sexta-feira cai na quarta-feira seguinte", () => {
    const caseRecord = { id: "caso-1", type: "carro", description: "Peça do carro", verdict: "negado", reason: "Negado.", appeal: null };
    const result = tribunalAppeal(caseRecord, "Preciso muito.", "2026-12-11");
    expect(result.hearing.hearingDate).toBe("2026-12-16");
  });

  it("o segundo recurso no mesmo caso não é permitido", () => {
    const caseRecord = { id: "caso-1", verdict: "negado", reason: "Negado.", appeal: { argument: "Já recorri.", outcome: "condicoes", reason: "Ok." } };
    const result = tribunalAppeal(caseRecord, "Quero recorrer de novo.");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("recurso-ja-usado");
  });

  it("o recurso sem argumento não vale", () => {
    const caseRecord = { id: "caso-1", verdict: "negado", reason: "Negado.", appeal: null };
    expect(tribunalAppeal(caseRecord, "   ").ok).toBe(false);
  });
});

describe("mudança de lei com 24h de reflexão (Fase 9)", () => {
  it("o pedido fica pendente e só vale depois de 24h", () => {
    const law = tribunalDefaultLaws()[0];
    const requested = tribunalRequestLawChange(law, { endDate: "2027-06-07" }, new Date("2026-12-07T10:00:00-03:00"), "Quero testar se consigo me controlar em festas.");
    expect(requested.pendingChange).toBeTruthy();
    expect(requested.pendingChange.reason).toBe("Quero testar se consigo me controlar em festas.");
    expect(requested.pendingChange.requestedBy).toBe("você");
    expect(requested.endDate).toBe("2027-12-07");
    const tooSoon = tribunalApplyPendingLawChanges([requested], new Date("2026-12-08T09:00:00-03:00"));
    expect(tooSoon[0].endDate).toBe("2027-12-07");
    expect(tooSoon[0].pendingChange).toBeTruthy();
    const after = tribunalApplyPendingLawChanges([requested], new Date("2026-12-08T11:00:00-03:00"));
    expect(after[0].endDate).toBe("2027-06-07");
    expect(after[0].pendingChange).toBeNull();
    expect(after[0].history).toHaveLength(1);
    expect(after[0].history[0].reason).toBe("Quero testar se consigo me controlar em festas.");
    expect(after[0].history[0].requestedBy).toBe("você");
  });

  it("o pedido vazio não registra nada", () => {
    const law = tribunalDefaultLaws()[0];
    expect(tribunalRequestLawChange(law, {}, new Date())).toBeNull();
  });

  it("o pedido sem motivo escrito não vale (Fase 15)", () => {
    const law = tribunalDefaultLaws()[0];
    expect(tribunalRequestLawChange(law, { endDate: "2027-06-07" }, new Date(), "   ")).toBeNull();
    expect(tribunalRequestLawChange(law, { endDate: "2027-06-07" }, new Date())).toBeNull();
  });
});

describe("dados do Tribunal (Fase 9)", () => {
  it("começa com a lei do álcool zero e listas vazias", () => {
    const data = initialTribunalData();
    expect(data.laws).toHaveLength(1);
    expect(data.cases).toEqual([]);
    expect(data.breaches).toEqual([]);
  });

  it("normaliza dados ruins de volta para a lei padrão, sem quebrar", () => {
    const data = normalizeTribunalData({ laws: "lixo", cases: [{ id: "x", type: "invalido", verdict: "invalido" }] });
    expect(data.laws).toHaveLength(1);
    expect(data.laws[0].id).toBe("lei-alcool-zero-1ano");
    expect(data.cases[0].type).toBe("outro");
    expect(data.cases[0].verdict).toBe("condicoes");
  });

  it("a seção existe na página, é local e não cria registro de Finanças", () => {
    expect(page).toContain('id="tribunal"');
    expect(page).toContain('href="#tribunal"');
    expect(page).toContain('id="open-tribunal"');
    expect(page).toContain("Juiz do Controle");
    expect(page).toContain("Lei do álcool zero");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
    expect(app).toContain("function renderTribunal()");
    expect(app).toContain('showSection("tribunal")');
    expect(app).toContain('sectionTitles = { central: "Central", estudos: "Estudos", financas: "Financas", carro: "Meu Carro", bemestar: "Bem-estar", tribunal: "Tribunal" }');
  });
});
