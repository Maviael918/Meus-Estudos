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
const situationLabelsSource = app.match(/const TRIBUNAL_REPORT_SITUATION_LABELS = \{[^}]+\};/)?.[0];
expect(situationLabelsSource).toBeTruthy();
const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = [^;]+;/)?.[0];
expect(hearingDaysSource).toBeTruthy();
const hearingDecisionsSource = app.match(/const TRIBUNAL_HEARING_DECISIONS = \[[^\]]+\];/)?.[0];
expect(hearingDecisionsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const studyDateValueSource = app.match(/const studyDateValue = \(date = new Date\(\)\) => \{[\s\S]*?\n\};/)?.[0];
expect(studyDateValueSource).toBeTruthy();
const tribunal = new Function(
  studyDateValueSource + ";" + lawIdSource + ";" + lawLockDaysSource + ";" + hearingDaysSource + ";" +
  hearingDecisionsSource + ";" + situationLabelsSource + ";" +
  extractConst(app, "TRIBUNAL_BENCH") + ";" +
  extractConst(app, "TRIBUNAL_JURY") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalAddBusinessDays") + ";" +
  extractFunction(app, "tribunalAppeal") + ";" +
  extractFunction(app, "tribunalHoldHearing") + ";" +
  extractFunction(app, "tribunalHearingTodayLine") + ";" +
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawAllApproved") + ";" +
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalApproveLawChange") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalBenchJudge") + ";" +
  extractFunction(app, "tribunalBothSides") + ";" +
  extractFunction(app, "tribunalAdvogadoAnalise") + ";" +
  extractFunction(app, "tribunalBlindCaseText") + ";" +
  extractFunction(app, "tribunalCompareBlind") + ";" +
  extractFunction(app, "tribunalSimilarCases") + ";" +
  extractFunction(app, "tribunalCoherenceCheck") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalVerdictDisplay") + ";" +
  extractFunction(app, "tribunalJuryVotes") + ";" +
  extractFunction(app, "tribunalWeeklyReview") + ";" +
  extractFunction(app, "tribunalHearingDecisionLine") + ";" +
  extractFunction(app, "tribunalDiaryAdd") + ";" +
  extractFunction(app, "tribunalDiarySearch") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalJudgeCase, tribunalAppeal, tribunalHoldHearing, tribunalRequestLawChange, tribunalApproveLawChange, tribunalCriteriaScore, tribunalMajorityVerdict, tribunalBenchJudge, tribunalBothSides, tribunalAdvogadoAnalise, tribunalBlindCaseText, tribunalCompareBlind, tribunalSimilarCases, tribunalCoherenceCheck, tribunalIsVerdictRevealed, tribunalVerdictDisplay, tribunalJuryVotes, tribunalWeeklyReview, tribunalHearingDecisionLine, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalAppeal, tribunalHoldHearing,
  tribunalRequestLawChange, tribunalApproveLawChange,
  tribunalCriteriaScore, tribunalMajorityVerdict, tribunalBenchJudge,
  tribunalBothSides, tribunalAdvogadoAnalise,
  tribunalBlindCaseText,
  tribunalCompareBlind, tribunalSimilarCases, tribunalCoherenceCheck,
  tribunalIsVerdictRevealed, tribunalVerdictDisplay, tribunalJuryVotes,
  tribunalWeeklyReview, tribunalHearingDecisionLine,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const carContext = { today: "2026-12-07", laws, carMonthSpentCents: 0, carMonthlyBudgetCents: 100000 };
const noCriteria = { saude: 0, custo: 0, gatilho: 0, urgencia: 0 };

describe("banca de 3 — maioria decide (Fase 15)", () => {
  it("álcool com a lei ativa: juiz e psicólogo negam, 2–1 decide negado", () => {
    const result = tribunalBenchJudge(
      { type: "alcool", description: "Beber uma cerveja na festa", criteria: { saude: 2, custo: 0, gatilho: 3, urgencia: 1 } },
      { ...carContext, pastCases: [], breaches: [] }
    );
    expect(result.votes).toHaveLength(3);
    expect(result.votes.map((vote) => vote.member)).toEqual(["juiz", "psicologo", "consultor"]);
    expect(result.votes.find((vote) => vote.member === "juiz").vote).toBe("negado");
    expect(result.votes.find((vote) => vote.member === "psicologo").vote).toBe("negado");
    expect(result.votes.find((vote) => vote.member === "consultor").vote).toBe("permitido");
    expect(result.verdict).toBe("negado");
    for (const vote of result.votes) expect(vote.reason.length).toBeGreaterThan(0);
  });

  it("compra do carro dentro da cota: 3–0 permitido", () => {
    const result = tribunalBenchJudge(
      { type: "carro", description: "Trocar os pneus do carro por R$ 480,00", amountCents: 48000, criteria: noCriteria },
      carContext
    );
    expect(result.verdict).toBe("permitido");
    expect(result.votes.every((vote) => vote.vote === "permitido")).toBe(true);
  });

  it("compra acima da cota: juiz e consultor negam, 2–1", () => {
    const result = tribunalBenchJudge(
      { type: "carro", description: "Comprar um som novo para o carro", amountCents: 120000, criteria: noCriteria },
      carContext
    );
    expect(result.verdict).toBe("negado");
    expect(result.votes.find((vote) => vote.member === "consultor").vote).toBe("negado");
    expect(result.votes.find((vote) => vote.member === "psicologo").vote).toBe("permitido");
  });

  it("empate 1–1–1 vira permitido com condições, sem um juiz decidindo sozinho", () => {
    const result = tribunalBenchJudge(
      { type: "saude", description: "Fazer uma caminhada longa hoje", criteria: { saude: 0, custo: 0, gatilho: 2, urgencia: 0 } },
      carContext
    );
    expect(result.votes.find((vote) => vote.member === "juiz").vote).toBe("condicoes");
    expect(result.votes.find((vote) => vote.member === "psicologo").vote).toBe("negado");
    expect(result.votes.find((vote) => vote.member === "consultor").vote).toBe("permitido");
    expect(result.verdict).toBe("condicoes");
  });
});

describe("pontuação por critérios (Fase 15)", () => {
  it("cada critério vai de 0 a 3 e o total vai até 12", () => {
    expect(tribunalCriteriaScore({ saude: 9, custo: -2, gatilho: 2 })).toEqual({ per: { saude: 3, custo: 0, gatilho: 2, urgencia: 0 }, total: 5, max: 12 });
    expect(tribunalCriteriaScore()).toEqual({ per: { saude: 0, custo: 0, gatilho: 0, urgencia: 0 }, total: 0, max: 12 });
  });

  it("total alto endurece permitido para permitido com condições", () => {
    const result = tribunalBenchJudge(
      { type: "carro", description: "Trocar os pneus do carro por R$ 480,00", amountCents: 48000, criteria: { saude: 3, custo: 2, gatilho: 0, urgencia: 3 } },
      carContext
    );
    expect(tribunalMajorityVerdict(result.votes).verdict).toBe("permitido");
    expect(result.verdict).toBe("condicoes");
    expect(result.criteria.total).toBe(8);
    expect(result.criteriaInfluence).toContain("endurecido");
  });

  it("total muito alto endurece condições para negado", () => {
    const result = tribunalBenchJudge(
      { type: "saude", description: "Virar a noite estudando antes da prova", criteria: { saude: 3, custo: 3, gatilho: 1, urgencia: 3 } },
      carContext
    );
    expect(result.verdict).toBe("negado");
    expect(result.criteria.total).toBe(10);
    expect(result.criteriaInfluence).toContain("endurecido");
  });
});

describe("argumentar os dois lados (Fase 15)", () => {
  it("sem os dois lados o caso não pode ser julgado", () => {
    expect(tribunalBothSides({ argFor: "", argAgainst: "Custa caro." })).toEqual({ ok: false, error: "dois-lados" });
    expect(tribunalBothSides({ argFor: "Preciso.", argAgainst: "" })).toEqual({ ok: false, error: "dois-lados" });
    expect(tribunalBothSides({})).toEqual({ ok: false, error: "dois-lados" });
  });

  it("com os dois lados, os argumentos viajam com o caso", () => {
    const result = tribunalBothSides({ argFor: "  Preciso do carro. ", argAgainst: "Custa caro. " });
    expect(result.ok).toBe(true);
    expect(result.argFor).toBe("Preciso do carro.");
    expect(result.argAgainst).toBe("Custa caro.");
  });
});

describe("Advogado — um só, sério, lê os relatos e aconselha (Fase 20)", () => {
  const diary = [
    { id: "r1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa na casa do João, cerveja na mesa o tempo todo", postSituation: true, situation: "festa", outcome: "cedi", temptationSaid: "Só uma, ninguém vai saber", resolveSaid: "", caseId: "", where: "Casa do João" },
    { id: "r2", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa de aniversário, saí mais cedo e não bebi", postSituation: true, situation: "festa", outcome: "resisti", temptationSaid: "", resolveSaid: "Lembrei dos 30 dias sem beber", caseId: "", where: "" },
    { id: "d1", date: "2026-12-06", createdAt: "2026-12-06T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa de aniversário, cerveja na mesa o tempo todo" },
    { id: "d2", date: "2026-12-07", createdAt: "2026-12-07T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa no trabalho, todo mundo bebendo" }
  ];

  it("a análise conta os relatos, aponta o padrão e cita a última vitória com data", () => {
    const result = tribunalAdvogadoAnalise(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary }
    );
    expect(result.patterns.reports).toBe(2);
    expect(result.patterns.resisted).toBe(1);
    expect(result.patterns.ceded).toBe(1);
    expect(result.patterns.topSituation).toEqual({ situation: "festa", label: "Festa / encontro", count: 2 });
    expect(result.patterns.topTrigger).toEqual({ word: "festa", count: 2 });
    expect(result.lastVictory.date).toBe("2026-12-08");
    expect(result.text).toContain("A sua última vitória foi em 08/12/2026");
    expect(result.text).toContain("Festa de aniversário, saí mais cedo e não bebi");
    expect(result.citations).toHaveLength(2);
    expect(result.citations[0]).toEqual({ entryId: "r2", date: "2026-12-08", outcome: "resisti", situation: "festa", text: "Festa de aniversário, saí mais cedo e não bebi" });
    expect(result.citations[1].outcome).toBe("cedi");
  });

  it("para álcool com a lei ativa, a análise cita a lei e recomenda manter", () => {
    const result = tribunalAdvogadoAnalise(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary }
    );
    expect(result.lawLine).toContain("Lei Seca");
    expect(result.lawLine).toContain("07/12/2027");
    expect(result.recommendation).toContain("manter a lei como está");
    expect(result.text).toContain("Lei Seca");
  });

  it("sem relatos, a análise diz que não há padrão ainda — sem inventar nada", () => {
    const result = tribunalAdvogadoAnalise(
      { type: "carro", description: "Trocar os pneus" },
      { today: "2026-12-07", laws, diary: [] }
    );
    expect(result.patterns.reports).toBe(0);
    expect(result.lastVictory).toBeNull();
    expect(result.lawLine).toBe("");
    expect(result.text).toContain("Ainda não há relatos pós-situação registrados");
    expect(result.recommendation).toContain("sem padrão claro");
  });

  it("a análise nunca traz tentação nem personagens: só fatos e recomendação", () => {
    const result = tribunalAdvogadoAnalise(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary }
    );
    const lower = result.text.toLowerCase();
    expect(lower).not.toContain("diabo");
    expect(lower).not.toContain("anjo");
    expect(result.text).not.toContain("😈");
    expect(result.text).not.toContain("😇");
    expect(result.text).not.toContain("Só uma");
    expect(result.text).not.toContain("Você merece");
    expect(result.text).not.toContain("Ninguém vai saber");
  });
});

describe("veredito cego (Fase 15)", () => {
  it("o caso às cegas é apresentado como se fosse de outra pessoa", () => {
    const text = tribunalBlindCaseText({ type: "carro", description: "Trocar os pneus por R$ 480,00" });
    expect(text).toContain("Caso de outra pessoa");
    expect(text).toContain("Trocar os pneus por R$ 480,00");
    expect(text).toContain("Compra do carro");
  });

  it("a comparação mostra quando o veredito às cegas é igual ou diferente", () => {
    expect(tribunalCompareBlind("negado", "negado").same).toBe(true);
    expect(tribunalCompareBlind("negado", "negado").note).toContain("igual");
    const different = tribunalCompareBlind("negado", "permitido");
    expect(different.same).toBe(false);
    expect(different.note).toContain("diferem");
    expect(different.note).toContain("⛔ Negado");
    expect(different.note).toContain("✅ Permitido");
  });
});

describe("teste da coerência (Fase 15)", () => {
  const past = [
    { id: "c1", type: "carro", description: "Trocar os pneus do carro por R$ 480,00", verdict: "negado" },
    { id: "c2", type: "carro", description: "Trocar os pneus do carro por R$ 480,00", verdict: "negado" },
    { id: "c3", type: "alcool", description: "Beber uma cerveja na festa", verdict: "negado" }
  ];

  it("encontra casos parecidos do mesmo tipo e ignora os outros", () => {
    const similar = tribunalSimilarCases({ type: "carro", description: "Trocar os pneus do carro por R$ 480,00" }, past);
    expect(similar.map((item) => item.id)).toEqual(["c1", "c2"]);
    expect(tribunalSimilarCases({ type: "carro", description: "Comprar um livro de história" }, past)).toEqual([]);
  });

  it("veredito diferente da maioria dos parecidos exige justificativa escrita", () => {
    const similar = tribunalSimilarCases({ type: "carro", description: "Trocar os pneus do carro por R$ 480,00" }, past);
    const check = tribunalCoherenceCheck("permitido", similar);
    expect(check.similarCount).toBe(2);
    expect(check.majorityVerdict).toBe("negado");
    expect(check.majorityCount).toBe(2);
    expect(check.needsJustification).toBe(true);
    expect(check.note).toContain("Você já decidiu assim 2 vezes");
  });

  it("veredito igual ao dos parecidos não exige nada, e sem parecidos não há teste", () => {
    const similar = tribunalSimilarCases({ type: "carro", description: "Trocar os pneus do carro por R$ 480,00" }, past);
    expect(tribunalCoherenceCheck("negado", similar).needsJustification).toBe(false);
    const empty = tribunalCoherenceCheck("permitido", []);
    expect(empty.similarCount).toBe(0);
    expect(empty.needsJustification).toBe(false);
    expect(empty.note).toContain("primeiro desse tipo");
  });
});

describe("voto com cabeça fria (Fase 15)", () => {
  const voted = { id: "caso-1", type: "carro", description: "Trocar os pneus", verdict: "negado", reason: "Negado: estoura a cota.", voteDate: "2026-12-07" };

  it("o veredito fica escondido no dia do voto e aparece no dia seguinte", () => {
    expect(tribunalIsVerdictRevealed(voted, "2026-12-07")).toBe(false);
    expect(tribunalIsVerdictRevealed(voted, "2026-12-08")).toBe(true);
    expect(tribunalVerdictDisplay(voted, "2026-12-07")).toEqual({ revealed: false, label: "⏳ Veredito sai amanhã", reason: "Você já votou — o veredito só aparece amanhã, com a cabeça fria. Volte amanhã para conferir." });
    expect(tribunalVerdictDisplay(voted, "2026-12-08").label).toBe("⛔ Negado");
    expect(tribunalVerdictDisplay(voted, "2026-12-08").reason).toBe("Negado: estoura a cota.");
  });

  it("casos antigos, sem data de voto, continuam visíveis", () => {
    const legacy = { id: "caso-0", verdict: "permitido", reason: "Ok." };
    expect(tribunalIsVerdictRevealed(legacy, "2026-12-07")).toBe(true);
  });
});

describe("júri sorteado (Fase 15)", () => {
  it("maioria 3–2 decide, e empate vira permitido com condições", () => {
    const threeTwo = tribunalMajorityVerdict([{ vote: "negado" }, { vote: "negado" }, { vote: "negado" }, { vote: "permitido" }, { vote: "permitido" }]);
    expect(threeTwo.verdict).toBe("negado");
    expect(threeTwo.counts).toEqual({ permitido: 2, negado: 3, condicoes: 0 });
    expect(tribunalMajorityVerdict([{ vote: "permitido" }, { vote: "permitido" }, { vote: "negado" }, { vote: "negado" }, { vote: "condicoes" }]).verdict).toBe("condicoes");
  });

  it("o júri tem 5 perfis fixos, cada um com seu voto e seu motivo", () => {
    const past = [
      { id: "c1", type: "carro", description: "Trocar os pneus do carro por R$ 480,00", verdict: "permitido" },
      { id: "c2", type: "carro", description: "Trocar os pneus do carro por R$ 480,00", verdict: "permitido" }
    ];
    const votes = tribunalJuryVotes(
      { type: "carro", description: "Trocar os pneus do carro por R$ 480,00", amountCents: 48000, verdict: "permitido", criteria: noCriteria },
      { ...carContext, pastCases: past }
    );
    expect(votes).toHaveLength(5);
    expect(votes.map((vote) => vote.juror)).toEqual(["disciplinado", "cauteloso", "amigo", "contador", "ja-passou"]);
    expect(votes.find((vote) => vote.juror === "disciplinado").vote).toBe("permitido");
    expect(votes.find((vote) => vote.juror === "amigo").vote).toBe("permitido");
    expect(votes.find((vote) => vote.juror === "ja-passou").vote).toBe("permitido");
    expect(tribunalMajorityVerdict(votes).verdict).toBe("permitido");
    expect(tribunalMajorityVerdict(votes).counts).toEqual({ permitido: 3, negado: 0, condicoes: 2 });
    for (const vote of votes) expect(vote.reason.length).toBeGreaterThan(0);
  });

  it("a audiência é decidida pela maioria do júri, com votos e fontes registrados", () => {
    const denied = { id: "caso-1", type: "carro", description: "Trocar os pneus do carro por R$ 480,00", amountCents: 48000, createdAt: "2026-12-07T10:00:00.000Z", verdict: "negado", reason: "Negado.", lawId: null, appeal: null };
    const appealed = tribunalAppeal(denied, "Preciso do carro para trabalhar.", "2026-12-07");
    expect(appealed.ok).toBe(true);
    const juryVotes = tribunalJuryVotes(appealed.case, { ...carContext, pastCases: [] });
    const result = tribunalHoldHearing(appealed.hearing, appealed.case, "mantido", "A cota não permite.", "", "2026-12-10", "AA — aa.org.br", juryVotes);
    expect(result.ok).toBe(true);
    expect(result.hearing.jury.votes).toHaveLength(5);
    expect(result.hearing.jury.majority).toBe("condicoes");
    expect(result.hearing.decision).toBe("condicoes");
    expect(result.case.verdict).toBe("condicoes");
    expect(result.hearing.sources).toBe("AA — aa.org.br");
    expect(result.case.appeal.sources).toBe("AA — aa.org.br");
    expect(result.case.appeal.jury.majority).toBe("condicoes");
  });
});

describe("lei não muda na hora — motivo escrito e histórico (Fase 15)", () => {
  it("o pedido sem motivo não vale, e com motivo o histórico registra quem, quando e por quê", () => {
    const law = tribunalDefaultLaws()[0];
    expect(tribunalRequestLawChange(law, { endDate: "2027-06-07" }, new Date("2027-01-06T10:00:00-03:00"), "")).toBeNull();
    const requested = tribunalRequestLawChange(law, { endDate: "2027-06-07" }, new Date("2027-01-06T10:00:00-03:00"), "Quero testar o controle em festas.");
    expect(requested.pendingChange.reason).toBe("Quero testar o controle em festas.");
    expect(requested.pendingChange.requestedBy).toBe("você");
    // Fase 30 — a correção só vale depois dos 3 poderes aprovarem em
    // 3 dias; a antiga regra das 24h não vale mais.
    const day1 = tribunalApproveLawChange(requested, "religiao", "aprovado", "A fé pede.", "2027-01-06");
    expect(day1.law.history || []).toHaveLength(0);
    const day2 = tribunalApproveLawChange(day1.law, "ciencia", "aprovado", "A ciência confirma.", "2027-01-07");
    const day3partial = tribunalApproveLawChange(day2.law, "historia", "aprovado", "Já vivi.", "2027-01-08");
    expect(day3partial.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const day3 = tribunalApproveLawChange(day3partial.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-08");
    expect(day3.law.history).toHaveLength(1);
    expect(day3.law.history[0].reason).toBe("Quero testar o controle em festas.");
    expect(day3.law.history[0].requestedBy).toBe("você");
    expect(day3.law.history[0].appliedAt.slice(0, 10)).toBe("2027-01-08");
    expect(day3.law.history[0].effectiveDate).toBe("2027-01-08");
  });
});

describe("decisão com fonte de verdade (Fase 15)", () => {
  it("a linha da decisão da audiência menciona o veredito final, sem inventar fontes", () => {
    const hearings = [{
      id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Trocar os pneus do carro por R$ 480,00",
      caseType: "carro", originalVerdict: "negado", argument: "Preciso do carro.",
      appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "realizada",
      decision: "condicoes", reason: "Só à vista.", externalReview: "", sources: "AA — aa.org.br", jury: null, decidedAt: "2026-12-10"
    }];
    expect(tribunalHearingDecisionLine("2026-12-10", hearings)).toBe("⚖️ Audiência decidida: Trocar os pneus do carro por R$ 480,00 — ⚠️ Permitido com condições.");
    expect(tribunalHearingDecisionLine("2026-12-11", hearings)).toBe("");
    expect(tribunalHearingDecisionLine("2026-12-10", [{ ...hearings[0], status: "aguardando" }])).toBe("");
  });
});

describe("revisão semanal (Fase 15)", () => {
  const pneus = "Trocar os pneus do carro por R$ 480,00";
  const cases = [
    { id: "c1", type: "carro", description: pneus, createdAt: "2026-12-07T10:00:00.000Z", verdict: "negado", criteria: noCriteria },
    { id: "c2", type: "carro", description: pneus, createdAt: "2026-12-08T10:00:00.000Z", verdict: "negado", criteria: noCriteria },
    { id: "c3", type: "carro", description: pneus, createdAt: "2026-12-09T10:00:00.000Z", verdict: "negado", criteria: noCriteria },
    { id: "c4", type: "carro", description: pneus, createdAt: "2026-12-10T10:00:00.000Z", verdict: "permitido", criteria: { saude: 3, custo: 3, gatilho: 0, urgencia: 3 } },
    { id: "fora", type: "carro", description: pneus, createdAt: "2026-12-01T10:00:00.000Z", verdict: "permitido", criteria: { saude: 3, custo: 3, gatilho: 0, urgencia: 3 } }
  ];

  it("lista só a semana e marca a leniência: veredito diferente dos precedentes e permitido com pontuação alta", () => {
    const review = tribunalWeeklyReview(cases, "2026-12-07", "2026-12-13");
    expect(review.cases.map((item) => item.id)).toEqual(["c1", "c2", "c3", "c4"]);
    expect(review.flags).toHaveLength(2);
    expect(review.flags.every((flag) => flag.caseId === "c4")).toBe(true);
    expect(review.flags.map((flag) => flag.reason).join(" ")).toContain("Permitido apesar da pontuação alta por critérios (9/12)");
    expect(review.flags.map((flag) => flag.reason).join(" ")).toContain("diferente dos 3 casos parecidos");
  });

  it("semana sem casos não marca nada", () => {
    expect(tribunalWeeklyReview([], "2026-12-07", "2026-12-13")).toEqual({ cases: [], flags: [] });
  });
});

describe("dados da Fase 15 viajam na mesma chave (Fase 15)", () => {
  it("normaliza e preserva votos da banca, critérios, análise do Advogado, veredito cego, testemunha e júri", () => {
    const data = normalizeTribunalData({
      laws,
      cases: [{
        id: "caso-1", type: "carro", description: "Trocar os pneus do carro por R$ 480,00", amountCents: 48000,
        createdAt: "2026-12-07T10:00:00.000Z", verdict: "permitido", reason: "Cabe na cota.",
        argFor: "Preciso do carro.", argAgainst: "Custa caro.",
        criteria: { saude: 1, custo: 2, gatilho: 0, urgencia: 1 },
        votes: [{ member: "juiz", vote: "permitido", reason: "Cabe na cota." }, { member: "psicologo", vote: "permitido", reason: "Calmo." }, { member: "consultor", vote: "condicoes", reason: "Anote em Finanças." }],
        criteriaInfluence: "", advogadoAnalise: { text: "Advogado — análise com base nos seus registros. Nos seus relatos (2 registros), você resistiu 1 vez, cedeu 1 vez.", recommendation: "Recomendação do Advogado: manter a lei como está.", citations: [{ entryId: "r2", date: "2026-12-08", outcome: "resisti", situation: "festa", text: "Festa de aniversário, saí mais cedo e não bebi" }] },
        blindMode: true, blindVerdict: "condicoes", trustedPerson: "Maria",
        voteDate: "2026-12-07", coherenceJustification: "", coherenceNote: "Sem casos parecidos antes.",
        appeal: { argument: "Preciso do carro.", outcome: "condicoes", reason: "Só à vista.", status: "decidida", hearingDate: "2026-12-10", externalReview: "", sources: "AA — aa.org.br", jury: { votes: [{ juror: "disciplinado", vote: "condicoes", reason: "Na dúvida." }], majority: "condicoes", counts: { permitido: 0, negado: 0, condicoes: 1 } } }
      }],
      breaches: [],
      hearings: [{
        id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Trocar os pneus do carro por R$ 480,00",
        caseType: "carro", originalVerdict: "negado", argument: "Preciso do carro.",
        appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "realizada",
        decision: "condicoes", reason: "Só à vista.", externalReview: "", sources: "AA — aa.org.br",
        jury: { votes: [{ juror: "disciplinado", vote: "condicoes", reason: "Na dúvida." }], majority: "condicoes", counts: { permitido: 0, negado: 0, condicoes: 1 } }, decidedAt: "2026-12-10"
      }]
    });
    const kept = data.cases[0];
    expect(kept.argFor).toBe("Preciso do carro.");
    expect(kept.argAgainst).toBe("Custa caro.");
    expect(kept.criteria).toEqual({ saude: 1, custo: 2, gatilho: 0, urgencia: 1 });
    expect(kept.criteriaTotal).toBe(4);
    expect(kept.votes).toHaveLength(3);
    expect(kept.advogadoAnalise.text).toContain("Advogado — análise com base nos seus registros");
    expect(kept.advogadoAnalise.recommendation).toContain("manter a lei como está");
    expect(kept.advogadoAnalise.citations).toHaveLength(1);
    expect(kept.advogadoAnalise.citations[0].outcome).toBe("resisti");
    expect(kept.blindMode).toBe(true);
    expect(kept.blindVerdict).toBe("condicoes");
    expect(kept.trustedPerson).toBe("Maria");
    expect(kept.voteDate).toBe("2026-12-07");
    expect(kept.appeal.sources).toBe("AA — aa.org.br");
    expect(kept.appeal.jury.majority).toBe("condicoes");
    expect(data.hearings[0].sources).toBe("AA — aa.org.br");
    expect(data.hearings[0].jury.majority).toBe("condicoes");
  });

  it("casos antigos sem os campos novos ganham os padrões, sem quebrar", () => {
    const data = normalizeTribunalData({ laws, cases: [{ id: "x", type: "carro", description: "Caso antigo", verdict: "negado" }], breaches: [], hearings: [] });
    expect(data.cases[0].criteria).toEqual({ saude: 0, custo: 0, gatilho: 0, urgencia: 0 });
    expect(data.cases[0].criteriaTotal).toBe(0);
    expect(data.cases[0].votes).toEqual([]);
    expect(data.cases[0].voteDate).toBe("");
    expect(data.cases[0].trustedPerson).toBe("");
  });

  it("a lei preserva o histórico de mudanças e o motivo do pedido pendente", () => {
    const data = normalizeTribunalData({
      laws: [{ ...laws[0], pendingChange: { patch: { endDate: "2027-06-07" }, requestedAt: "2026-12-07T10:00:00.000Z", reason: "Quero testar.", requestedBy: "você", votes: {} }, history: [{ requestedAt: "2026-12-01T10:00:00.000Z", requestedBy: "você", reason: "Primeira mudança.", appliedAt: "2026-12-02T11:00:00.000Z", patch: { endDate: "2027-06-07" } }] }],
      cases: [], breaches: [], hearings: []
    });
    expect(data.laws[0].pendingChange.reason).toBe("Quero testar.");
    expect(data.laws[0].pendingChange.votes).toEqual({});
    expect(data.laws[0].history).toHaveLength(2); // + esclarecimento da cota (Fase 89)
    expect(data.laws[0].history[0].reason).toBe("Primeira mudança.");
  });

  it("a correção só vale depois dos 3 poderes aprovarem em 3 dias (Fase 30)", () => {
    const requested = tribunalRequestLawChange(laws[0], { endDate: "2027-06-07" }, new Date("2027-01-06T10:00:00.000Z"), "Quero testar.");
    const day1 = tribunalApproveLawChange(requested, "religiao", "aprovado", "A fé pede.", "2027-01-06");
    expect(day1.outcome).toBe("aguardando");
    expect(day1.law.endDate).toBe("2027-12-07");
    const day2 = tribunalApproveLawChange(day1.law, "ciencia", "aprovado", "A ciência confirma.", "2027-01-07");
    const day3partial = tribunalApproveLawChange(day2.law, "historia", "aprovado", "Já vivi.", "2027-01-08");
    expect(day3partial.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const day3 = tribunalApproveLawChange(day3partial.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-08");
    expect(day3.outcome).toBe("aprovado");
    expect(day3.law.endDate).toBe("2027-06-07");
    expect(day3.law.history[0].outcome).toBe("aprovado");
    expect(day3.law.history[0].effectiveDate).toBe("2027-01-08");
  });
});

describe("a página da Fase 15", () => {
  it("o formulário do caso saiu da tela (Fase 23) — a lógica de julgar continua", () => {
    for (const id of [
      "tribunal-case-for", "tribunal-case-against", "tribunal-criteria-saude",
      "tribunal-criteria-custo", "tribunal-criteria-gatilho", "tribunal-criteria-urgencia",
      "tribunal-case-trusted", "tribunal-case-blind", "tribunal-case-blind-verdict",
      "tribunal-case-coherence", "tribunal-advogado", "tribunal-verdict-advogado",
      "tribunal-verdict-blind", "tribunal-verdict-coherence"
    ]) {
      expect(page).not.toContain(`id="${id}"`);
    }
    expect(page).not.toContain("Ouvir o Advogado");
    expect(page).not.toContain("O Advogado aconselha com base nos seus registros");
    expect(app).toContain("function showTribunalAdvogado(");
    expect(app).toContain("function tribunalAdvogadoAnalise(");
    expect(app).toContain("function tribunalBenchJudge(");
    expect(app).toContain("function tribunalCoherenceCheck(");
    expect(app).toContain("function tribunalIsVerdictRevealed(");
  });

  it("mudar a lei e a revisão semanal saíram da tela (Fase 23) — a lógica continua; a audiência voltou (Fase 29)", () => {
    expect(page).not.toContain('id="tribunal-law-change-reason"');
    expect(page).not.toContain("Motivo da mudança (obrigatório)");
    // Fase 29 — a pauta de audiências voltou à tela, só ela.
    expect(page).toContain('id="tribunal-hearing-sources"');
    expect(page).toContain("Fontes consultadas");
    expect(page).toContain('id="tribunal-jury-box"');
    expect(page).not.toContain('id="tribunal-weekly-review-list"');
    expect(page).not.toContain("REVISÃO SEMANAL");
    expect(page).not.toContain("Banca do Tribunal");
    expect(app).toContain("function tribunalJuryVotes(");
    expect(app).toContain("function tribunalWeeklyReview(");
    expect(app).toContain("function tribunalHearingDecisionLine(");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
  });

  it("ainda não há perda de ponto nem bronca no Tribunal", () => {
    expect(app).toContain("Sem bronca");
    expect(app).toContain("nenhum veredito move");
    expect(page).not.toContain("Sem bronca");
  });
});
