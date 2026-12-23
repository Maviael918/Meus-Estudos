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
  // Tenta primeiro a forma de uma linha (ex.: ["negado", ...]); se não
  // for de uma linha, cai na forma multi-linha terminada por "\n];".
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const lawLockDaysSource = app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = [^;]+;/)?.[0];
expect(lawLockDaysSource).toBeTruthy();
const measuresSource = extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES");
const measureTitles = [...measuresSource.matchAll(/title:\s*"([^"]+)"/g)].map((m) => m[1]);
expect(measureTitles.length).toBeGreaterThanOrEqual(3);

const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = [^;]+;/)?.[0];
expect(hearingDaysSource).toBeTruthy();
const hearingDecisionsSource = app.match(/const TRIBUNAL_HEARING_DECISIONS = \[[^\]]+\];/)?.[0];
expect(hearingDecisionsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const studyDateValueSource = app.match(/const studyDateValue = \(date = new Date\(\)\) => \{[\s\S]*?\n\};/)?.[0];
expect(studyDateValueSource).toBeTruthy();
const tribunal = new Function(
  studyDateValueSource + ";" + lawIdSource + ";" + lawLockDaysSource + ";" + measuresSource + ";" +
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
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawAllApproved") + ";" +
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalApproveLawChange") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalFormatDate, tribunalLawStatus, tribunalAlcoholLawReminder, tribunalJudgeCase, tribunalBreachMeasure, tribunalAppeal, tribunalAddBusinessDays, tribunalHoldHearing, tribunalHearingDaysLeft, tribunalHearingTodayLine, tribunalRequestLawChange, tribunalApproveLawChange, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalFormatDate, tribunalLawStatus, tribunalAlcoholLawReminder,
  tribunalJudgeCase, tribunalBreachMeasure, tribunalAppeal,
  tribunalAddBusinessDays, tribunalHoldHearing, tribunalHearingDaysLeft, tribunalHearingTodayLine,
  tribunalRequestLawChange, tribunalApproveLawChange,
  initialTribunalData, normalizeTribunalData
} = tribunal;

describe("leis do Tribunal (Fase 9)", () => {
  it("traz a Lei Seca pré-registrada, de 2026-12-07 a 2027-12-07", () => {
    const laws = tribunalDefaultLaws();
    expect(laws).toHaveLength(1);
    expect(laws[0].id).toBe("lei-alcool-zero-1ano");
    expect(laws[0].title).toBe("Lei Seca");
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
    expect(tribunalAlcoholLawReminder("2026-12-07")).toBe("⚖️ O tribunal lembra: Lei Seca valendo até 07/12/2027.");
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
    expect(result.reason).toContain("Lei Seca");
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

describe("mudança de lei: 3 poderes em 3 dias (Fase 30 — a regra das 24h da Fase 9 não vale mais; pedido depois da trava de 30 dias da Fase 40)", () => {
  it("o pedido fica pendente e só vale depois dos 3 poderes aprovarem, um por dia", () => {
    const law = tribunalDefaultLaws()[0];
    const requested = tribunalRequestLawChange(law, { endDate: "2027-06-07" }, new Date("2027-01-06T10:00:00-03:00"), "Quero testar se consigo me controlar em festas.");
    expect(requested.pendingChange).toBeTruthy();
    expect(requested.pendingChange.reason).toBe("Quero testar se consigo me controlar em festas.");
    expect(requested.pendingChange.requestedBy).toBe("você");
    expect(requested.endDate).toBe("2027-12-07");
    // A versão atual continua valendo enquanto a votação não termina.
    const day1 = tribunalApproveLawChange(requested, "religiao", "aprovado", "A fé pede domínio próprio.", "2027-01-06");
    expect(day1.outcome).toBe("aguardando");
    expect(day1.law.endDate).toBe("2027-12-07");
    expect(day1.law.pendingChange).toBeTruthy();
    const day2 = tribunalApproveLawChange(day1.law, "ciencia", "aprovado", "A psicologia confirma.", "2027-01-07");
    expect(day2.outcome).toBe("aguardando");
    expect(day2.law.endDate).toBe("2027-12-07");
    const day3partial = tribunalApproveLawChange(day2.law, "historia", "aprovado", "Já vi que funciona.", "2027-01-08");
    expect(day3partial.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const day3 = tribunalApproveLawChange(day3partial.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-08");
    expect(day3.outcome).toBe("aprovado");
    expect(day3.law.endDate).toBe("2027-06-07");
    expect(day3.law.pendingChange).toBeNull();
    expect(day3.law.history).toHaveLength(1);
    expect(day3.law.history[0].reason).toBe("Quero testar se consigo me controlar em festas.");
    expect(day3.law.history[0].requestedBy).toBe("você");
    expect(day3.law.history[0].outcome).toBe("aprovado");
    expect(day3.law.history[0].effectiveDate).toBe("2027-01-08");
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
  it("começa com a Lei Seca e listas vazias", () => {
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
    expect(page).not.toContain("Juiz do Controle");
    expect(app).toContain("Lei Seca");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
    expect(app).toContain("function renderTribunal()");
    expect(app).toContain('showSection("tribunal")');
    expect(app).toContain('sectionTitles = { central: "Central", estudos: "Estudos", financas: "Financas", carro: "Meu Carro", bemestar: "Saúde", tribunal: "Tribunal" }');
  });
});
