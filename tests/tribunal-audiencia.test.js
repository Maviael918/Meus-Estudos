import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
  extractFunction(app, "tribunalHearingTodayLine") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalAddBusinessDays, tribunalHearingDaysLeft, tribunalAppeal, tribunalHoldHearing, tribunalHearingTodayLine, tribunalAskJudge, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalAddBusinessDays, tribunalHearingDaysLeft, tribunalAppeal,
  tribunalHoldHearing, tribunalHearingTodayLine, tribunalAskJudge,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = [{ id: "lei-alcool-zero-1ano", title: "Lei do álcool zero", text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano.", reason: "Alto índice de descontrole com álcool.", startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null }];

const deniedCase = (overrides = {}) => ({
  id: "caso-1", type: "carro", description: "Trocar os pneus do carro por R$ 480,00",
  amountCents: 48000, createdAt: "2026-12-07T10:00:00.000Z",
  verdict: "negado", reason: "Negado: estoura a cota do mês.", lawId: null, appeal: null,
  ...overrides
});

describe("audiência em até 3 dias úteis (Fase 13)", () => {
  it("segunda-feira + 3 dias úteis = quinta-feira", () => {
    expect(tribunalAddBusinessDays("2026-12-07", 3)).toBe("2026-12-10");
  });

  it("sexta-feira + 3 dias úteis = quarta-feira da semana seguinte", () => {
    expect(tribunalAddBusinessDays("2026-12-11", 3)).toBe("2026-12-16");
  });

  it("sábado + 3 dias úteis = quarta-feira, e domingo também — fim de semana nunca é audiência", () => {
    expect(tribunalAddBusinessDays("2026-12-12", 3)).toBe("2026-12-16");
    expect(tribunalAddBusinessDays("2026-12-13", 3)).toBe("2026-12-16");
    for (const date of ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]) {
      const hearing = tribunalAddBusinessDays(date, 3);
      expect([0, 6]).not.toContain(new Date(`${hearing}T12:00:00Z`).getUTCDay());
    }
  });

  it("0 dias úteis volta a mesma data, e data inválida volta vazio", () => {
    expect(tribunalAddBusinessDays("2026-12-07", 0)).toBe("2026-12-07");
    expect(tribunalAddBusinessDays("não-é-data", 3)).toBe("");
    expect(tribunalAddBusinessDays("2026-12-07", -1)).toBe("");
  });

  it("contagem regressiva: 3 dias antes, hoje é 0 e depois fica negativo", () => {
    expect(tribunalHearingDaysLeft("2026-12-10", "2026-12-07")).toBe(3);
    expect(tribunalHearingDaysLeft("2026-12-10", "2026-12-10")).toBe(0);
    expect(tribunalHearingDaysLeft("2026-12-10", "2026-12-11")).toBe(-1);
    expect(tribunalHearingDaysLeft("não-é-data", "2026-12-07")).toBeNull();
  });
});

describe("recurso suspende o veredito até a audiência (Fase 13)", () => {
  it("o recurso marca a audiência e não muda o veredito na hora", () => {
    const result = tribunalAppeal(deniedCase(), "Preciso do carro para trabalhar.", "2026-12-07");
    expect(result.ok).toBe(true);
    expect(result.case.verdict).toBe("negado");
    expect(result.case.appeal.status).toBe("aguardando");
    expect(result.case.appeal.outcome).toBeNull();
    expect(result.hearing.id).toBe("audiencia-caso-1");
    expect(result.hearing.caseId).toBe("caso-1");
    expect(result.hearing.originalVerdict).toBe("negado");
    expect(result.hearing.appealDate).toBe("2026-12-07");
    expect(result.hearing.hearingDate).toBe("2026-12-10");
  });

  it("o segundo recurso no mesmo caso continua proibido", () => {
    const appealed = tribunalAppeal(deniedCase(), "Primeiro recurso.", "2026-12-07").case;
    expect(tribunalAppeal(appealed, "Segundo recurso.", "2026-12-08")).toEqual({ ok: false, error: "recurso-ja-usado" });
  });

  it("o recurso sem argumento não vale", () => {
    expect(tribunalAppeal(deniedCase(), "   ", "2026-12-07").ok).toBe(false);
  });
});

describe("decisão da audiência (Fase 13)", () => {
  const appealed = () => {
    const result = tribunalAppeal(deniedCase(), "Preciso do carro para trabalhar.", "2026-12-07");
    return { caseRecord: result.case, hearing: result.hearing };
  };

  it("a audiência pode manter o veredito, com motivo e segunda opinião externa registrados", () => {
    const { caseRecord, hearing } = appealed();
    const result = tribunalHoldHearing(hearing, caseRecord, "mantido", "A cota do mês não permite, mesmo com o argumento.", "Segunda opinião externa consultada e de acordo.", "2026-12-10");
    expect(result.ok).toBe(true);
    expect(result.case.verdict).toBe("negado");
    expect(result.case.appeal.status).toBe("decidida");
    expect(result.case.appeal.outcome).toBe("mantido");
    expect(result.case.appeal.externalReview).toContain("Segunda opinião externa");
    expect(result.hearing.status).toBe("realizada");
    expect(result.hearing.decision).toBe("mantido");
    expect(result.hearing.decidedAt).toBe("2026-12-10");
  });

  it("a audiência pode mudar para permitido, e a decisão final vira o veredito do caso", () => {
    const { caseRecord, hearing } = appealed();
    const result = tribunalHoldHearing(hearing, caseRecord, "permitido", "O carro é ferramenta de trabalho e o valor foi renegociado.", "", "2026-12-10");
    expect(result.ok).toBe(true);
    expect(result.case.verdict).toBe("permitido");
    expect(result.case.appeal.outcome).toBe("permitido");
  });

  it("a audiência pode mudar para permitido com condições", () => {
    const { caseRecord, hearing } = appealed();
    const result = tribunalHoldHearing(hearing, caseRecord, "condicoes", "Só vale se pagar à vista e anotar em Finanças.", "", "2026-12-10");
    expect(result.case.verdict).toBe("condicoes");
  });

  it("audiência já realizada, decisão inválida ou motivo vazio não valem", () => {
    const { caseRecord, hearing } = appealed();
    const done = tribunalHoldHearing(hearing, caseRecord, "mantido", "Motivo.", "", "2026-12-10");
    expect(tribunalHoldHearing(done.hearing, done.case, "permitido", "De novo.", "", "2026-12-10")).toEqual({ ok: false, error: "audiencia-ja-realizada" });
    expect(tribunalHoldHearing(hearing, caseRecord, "invalida", "Motivo.", "", "2026-12-10").ok).toBe(false);
    expect(tribunalHoldHearing(hearing, caseRecord, "mantido", "   ", "", "2026-12-10").ok).toBe(false);
  });
});

describe("a decisão da audiência vira precedente e o tribunal aprende (Fase 13)", () => {
  it("depois da audiência permitir, uma pergunta parecida usa o precedente", () => {
    const { caseRecord, hearing } = (() => {
      const result = tribunalAppeal(deniedCase(), "Preciso do carro para trabalhar.", "2026-12-07");
      return { caseRecord: result.case, hearing: result.hearing };
    })();
    const decided = tribunalHoldHearing(hearing, caseRecord, "permitido", "Ferramenta de trabalho.", "", "2026-12-10").case;
    const answer = tribunalAskJudge("Posso trocar os pneus do carro?", {
      today: "2027-01-15", laws, carMonthSpentCents: 10000, carMonthlyBudgetCents: 25000, precedents: [decided]
    });
    expect(answer.matched).toBe(true);
    expect(answer.source).toBe("precedente");
    expect(answer.verdict).toBe("permitido");
    expect(answer.reason).toContain("jurisprudência");
  });

  it("a linha do bom-dia avisa da audiência só no dia dela", () => {
    const hearings = [{
      id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Trocar os pneus do carro por R$ 480,00",
      caseType: "carro", originalVerdict: "negado", argument: "Preciso do carro.",
      appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "aguardando",
      decision: null, reason: "", externalReview: "", decidedAt: ""
    }];
    expect(tribunalHearingTodayLine("2026-12-10", hearings)).toBe("⚖️ Hoje tem audiência do tribunal sobre: Trocar os pneus do carro por R$ 480,00.");
    expect(tribunalHearingTodayLine("2026-12-09", hearings)).toBe("");
    expect(tribunalHearingTodayLine("2026-12-10", [])).toBe("");
    expect(tribunalHearingTodayLine("2026-12-10", [{ ...hearings[0], status: "realizada" }])).toBe("");
  });
});

describe("dados das audiências (Fase 13)", () => {
  it("começa com a lista de audiências vazia e ela viaja junto na sincronização", () => {
    const data = initialTribunalData();
    expect(data.hearings).toEqual([]);
    expect(data.cases).toEqual([]);
  });

  it("normaliza audiências e recursos antigos sem quebrar", () => {
    const data = normalizeTribunalData({
      laws, cases: [{ id: "caso-1", type: "carro", description: "Caso antigo", verdict: "negado", appeal: { argument: "Recurso antigo.", outcome: "condicoes", reason: "Aceito." } }],
      breaches: [],
      hearings: [
        { id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Caso antigo", caseType: "carro", originalVerdict: "negado", argument: "Recurso antigo.", appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "aguardando", decision: null, reason: "", externalReview: "", decidedAt: "" },
        { id: "", hearingDate: "2026-12-10" },
        { id: "ruim", hearingDate: "não-é-data" }
      ]
    });
    expect(data.hearings).toHaveLength(1);
    expect(data.hearings[0].status).toBe("aguardando");
    expect(data.cases[0].appeal.status).toBe("decidida");
    expect(data.cases[0].appeal.outcome).toBe("condicoes");
  });

  it("a pauta e o formulário de audiência voltaram à tela (Fase 29) — os dados continuam", () => {
    expect(page).toContain('id="tribunal-hearings-list"');
    expect(page).toContain('id="tribunal-hearing-form"');
    expect(page).toContain('id="tribunal-hearing-id"');
    expect(page).toContain('id="tribunal-hearing-decision"');
    expect(page).toContain('id="tribunal-hearing-reason"');
    expect(page).toContain('id="tribunal-hearing-external"');
    expect(page).toContain("PAUTA DE AUDIÊNCIAS");
    expect(app).toContain("Realizar audiência");
    expect(app).toContain("function submitTribunalHearing(");
    expect(app).toContain('addEventListener("submit", submitTribunalHearing)');
  });
});

describe("telegram-audiencia.py (Fase 13)", () => {
  const script = "/home/hatch/workspace/goals/meus-estudos-system-improvement/hidden_files/telegram-audiencia.py";
  const hearing = {
    id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Trocar os pneus do carro por R$ 480,00",
    caseType: "carro", originalVerdict: "negado", argument: "Preciso do carro para trabalhar.",
    appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "aguardando",
    decision: null, reason: "", externalReview: "", decidedAt: ""
  };
  const run = (args, stateFile) => execFileSync("python3", [
    script, "--hearings-json", JSON.stringify([hearing]), "--state-file", stateFile, "--dry-run", ...args
  ], { encoding: "utf8" });

  it("avisa quando a audiência é marcada e lembra no dia — sem enviar nada em dry-run", () => {
    const dir = mkdtempSync(join(tmpdir(), "audiencia-"));
    const stateFile = join(dir, "state.json");
    const announced = run(["--now", "2026-12-07T10:00:00-03:00"], stateFile);
    expect(announced).toContain("Audiência marcada");
    expect(announced).toContain("10/12/2026");
    expect(announced).toContain("Trocar os pneus");
    expect(announced).not.toContain("Hoje tem audiência");
    expect(announced).toContain("[dry-run: nada enviado");
    expect(existsSync(stateFile)).toBe(false);
    const today = run(["--now", "2026-12-10T08:00:00-03:00"], stateFile);
    expect(today).toContain("Hoje tem audiência");
    expect(today).toContain("10/12/2026");
  });

  it("audiência de amanhã só anuncia, sem lembrete de hoje", () => {
    const dir = mkdtempSync(join(tmpdir(), "audiencia-"));
    const output = run(["--now", "2026-12-09T10:00:00-03:00"], join(dir, "state.json"));
    expect(output).toContain("Audiência marcada");
    expect(output).not.toContain("Hoje tem audiência");
  });

  it("já avisada não repete: nem o anúncio, nem o lembrete do dia", () => {
    const dir = mkdtempSync(join(tmpdir(), "audiencia-"));
    const stateFile = join(dir, "state.json");
    writeFileSync(stateFile, JSON.stringify({ announced: ["audiencia-caso-1"], reminded: { "audiencia-caso-1": "2026-12-10" } }));
    const output = run(["--now", "2026-12-10T08:00:00-03:00"], stateFile);
    expect(output).toContain("decisão: não mandar");
    expect(output).not.toContain("Audiência marcada");
    expect(output).not.toContain("Hoje tem audiência");
  });

  it("audiência já realizada nunca é avisada", () => {
    const dir = mkdtempSync(join(tmpdir(), "audiencia-"));
    const done = { ...hearing, status: "realizada", decision: "permitido" };
    const output = execFileSync("python3", [
      script, "--hearings-json", JSON.stringify([done]),
      "--state-file", join(dir, "state.json"), "--dry-run", "--now", "2026-12-10T08:00:00-03:00"
    ], { encoding: "utf8" });
    expect(output).toContain("decisão: não mandar");
  });
});
