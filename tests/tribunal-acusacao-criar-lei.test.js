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
  // Tenta primeiro a forma de uma linha (ex.: ["negado", ...]); se não
  // for de uma linha, cai na forma multi-linha terminada por "\n];".
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractObjectConst(source, name) {
  // Mesmo cuidado da extractConst: objeto de uma linha primeiro.
  const single = source.match(new RegExp(`const ${name} = \\{[^}]*\\};`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const lawLockDaysSource = app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = [^;]+;/)?.[0];
expect(lawLockDaysSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const studyDateValueSource = app.match(/const studyDateValue = \(date = new Date\(\)\) => \{[\s\S]*?\n\};/)?.[0];
expect(studyDateValueSource).toBeTruthy();
const tribunal = new Function(
  studyDateValueSource + ";" + lawIdSource + ";" + lawLockDaysSource + ";" +
  extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_CAUSES") + ";" +
  extractConst(app, "TRIBUNAL_BENCH") + ";" +
  extractConst(app, "TRIBUNAL_JURY") + ";" +
  extractObjectConst(app, "TRIBUNAL_REPORT_SITUATION_LABELS") + ";" +
  extractObjectConst(app, "TRIBUNAL_REPORT_OUTCOME_LABELS") + ";" +
  extractFunction(app, "bemestarDayNumber") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalLawStanceLabel") + ";" +
  extractFunction(app, "tribunalLawNumberLabel") + ";" +
  extractFunction(app, "tribunalNextLawNumber") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawAllApproved") + ";" +
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalApproveLawCreation") + ";" +
  extractFunction(app, "tribunalApproveLawChange") + ";" +
  extractFunction(app, "tribunalAlcoholLawReminder") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalParseAmountCents") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalBreachMeasure") + ";" +
  extractFunction(app, "tribunalAccusationAdd") + ";" +
  extractFunction(app, "tribunalLinkedLawConflict") + ";" +
  extractFunction(app, "tribunalCreateLaw") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalBenchJudge") + ";" +
  extractFunction(app, "tribunalSimilarCases") + ";" +
  extractFunction(app, "tribunalCoherenceCheck") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalAdvogadoAnalise") + ";" +
  extractFunction(app, "tribunalAccusationOpenCase") + ";" +
  extractFunction(app, "tribunalReportAdd") + ";" +
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  extractFunction(app, "tribunalSyncStateHasContent") + ";" +
  "return { tribunalDefaultLaws, tribunalLawStatus, tribunalLawNumberLabel, tribunalNextLawNumber, tribunalLawPowerLabel, tribunalLawNextPower, tribunalLawAllApproved, tribunalLawVoteTally, tribunalLawVote, tribunalApproveLawCreation, tribunalApproveLawChange, tribunalAlcoholLawReminder, tribunalJudgeCase, tribunalAccusationAdd, tribunalLinkedLawConflict, tribunalCreateLaw, tribunalAccusationOpenCase, tribunalReportAdd, tribunalAdvogadoAnalise, tribunalRequestLawChange, initialTribunalData, normalizeTribunalData, tribunalSyncStateHasContent };"
)();

const {
  tribunalDefaultLaws, tribunalLawStatus, tribunalLawNumberLabel, tribunalNextLawNumber,
  tribunalLawPowerLabel, tribunalLawNextPower, tribunalLawAllApproved, tribunalLawVoteTally, tribunalLawVote,
  tribunalApproveLawCreation, tribunalApproveLawChange,
  tribunalAlcoholLawReminder, tribunalJudgeCase, tribunalAccusationAdd, tribunalLinkedLawConflict,
  tribunalCreateLaw, tribunalAccusationOpenCase, tribunalReportAdd, tribunalAdvogadoAnalise,
  tribunalRequestLawChange, initialTribunalData,
  normalizeTribunalData, tribunalSyncStateHasContent
} = tribunal;

const TODAY = "2026-12-10";
const leiSeca = () => tribunalDefaultLaws()[0];
const newLawInput = (overrides = {}) => ({
  title: "Lei do estresse",
  reason: "O estresse me faz buscar alívio no álcool.",
  startDate: "2026-12-10",
  endDate: "2027-12-10",
  stance: "condicoes",
  articles: ["Em dia de estresse, pare 1 minuto e respire antes de decidir.", "Se a vontade for forte, ligue para alguém de confiança."],
  linkedLawIds: ["lei-alcool-zero-1ano"],
  quotaDosesPerMonth: null,
  ...overrides
});
// Votos dos 3 poderes, um por dia, em 3 dias: Dia 1 Religião, Dia 2
// Ciência, Dia 3 História. Cada voto com motivo escrito.
const proposeLaw = (overrides = {}) => {
  const result = tribunalCreateLaw(tribunalDefaultLaws(), newLawInput(overrides), TODAY);
  expect(result.ok).toBe(true);
  return result.law;
};
// Fase 33 — com a maioria, um voto contrário não encerra a votação:
// só a decisão no 3º voto (aprovado, reprovado ou empatado) encerra.
const voteLaw = (law, votes) => {
  let current = law;
  for (const [powerId, decision, reason, date] of votes) {
    const result = tribunalApproveLawCreation(current, powerId, decision, reason, date);
    expect(result.ok).toBe(true);
    if (result.outcome !== "aguardando") return result;
    current = result.law;
  }
  return { ok: true, outcome: tribunalLawVoteTally(current.approval.votes).decided ? tribunalLawVoteTally(current.approval.votes).outcome : "aguardando", law: current };
};

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

describe("Fase 30 — Lei Seca: lei, não sentença", () => {
  it("a lei pré-registrada é a Lei Seca, nº 001, válida até 07/12/2027", () => {
    const law = leiSeca();
    expect(law.id).toBe("lei-alcool-zero-1ano");
    expect(law.number).toBe(1);
    expect(law.title).toBe("Lei Seca");
    expect(law.startDate).toBe("2026-12-07");
    expect(law.endDate).toBe("2027-12-07");
    expect(tribunalLawStatus(law, TODAY)).toBe("ativa");
    expect(law.stance).toBe("negado");
    expect(law.linkedLawIds).toEqual([]);
    // Lei anterior aos 3 poderes: vale como está, sem bloquear nada.
    expect(law.powers).toBeNull();
  });

  it("a Lei Seca é escrita em artigos com as regras, não como uma sentença", () => {
    const law = leiSeca();
    // 9 artigos das regras + 3 dos níveis (Fase 43) + 3 da bebida controlada (Fase 75).
    expect(law.articles).toHaveLength(15);
    const texts = law.articles.map((article) => article.text);
    expect(texts[0]).toContain("Nenhuma bebida alcoólica");
    expect(texts[0]).toContain("nem para degustar");
    expect(texts[1]).toContain("deslize");
    expect(texts[1]).toContain("medida corretiva severa");
    expect(texts[2]).toContain("dirigir");
    expect(texts[2]).toContain("penalidade");
    expect(texts[3]).toContain("toda semana");
    expect(texts[4]).toContain("cota de doses");
    // Quantidades que ele mesmo definiu, pré-preenchidas e editáveis.
    expect(texts[5]).toContain("1 vinho por mês");
    expect(texts[6]).toContain("uma taça no dia");
    expect(texts[7]).toContain("Tempo de festa");
    expect(texts[7]).toContain("zero");
    expect(texts[8]).toContain("2 taças em 2 horas");
    expect(texts[8]).toContain("uma por hora");
    expect(texts[9]).toContain("Nível 1");
    expect(texts[10]).toContain("Nível 2");
    expect(texts[11]).toContain("Nível 3");
    expect(law.articles.map((article) => article.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    // O texto curto da lei é um resumo das regras, não uma sentença.
    expect(law.text).toContain("Nenhuma bebida alcoólica");
    expect(law.text).not.toContain("por 1 ano");
  });

  it("a cota mensal vem pré-preenchida com 1 (vinho por mês), editável depois", () => {
    expect(leiSeca().quotaDosesPerMonth).toBe(1);
    // Não é constante fixa: é um campo da lei, que a correção edita.
    expect(app).toContain("tribunal-law-edit-quota");
    expect(app).toContain("quotaDosesPerMonth");
  });

  it("no encontro com família, a regra dos 2 copos é a exceção do dia", () => {
    const law = leiSeca();
    const familyArticle = law.articles.find((article) => article.number === 9);
    expect(familyArticle.text).toContain("2 taças em 2 horas");
    expect(familyArticle.text).toContain("uma por hora");
    // Exceção confirmada: nesse dia vale esta regra, não a de 1 taça.
    expect(familyArticle.text).toContain("exceção");
    expect(familyArticle.text).toContain("nesse dia vale esta regra");
  });

  it("a tensão entre os artigos de quantidade fica como ele disse — o juiz aplica o mais rígido", () => {
    const law = leiSeca();
    const texts = law.articles.map((article) => article.text);
    // 1 taça no dia e 2 taças em 2h no encontro com família convivem;
    // a família é a exceção do dia, e nada no código resolve o resto
    // por ele: o zero continua sendo o mais rígido.
    expect(texts.some((text) => text.includes("uma taça no dia"))).toBe(true);
    expect(texts.some((text) => text.includes("2 taças em 2 horas"))).toBe(true);
    // Na hora de julgar, vale o mais rígido: álcool continua negado.
    const judged = tribunalJudgeCase({ type: "alcool" }, { today: TODAY, laws: tribunalDefaultLaws() });
    expect(judged.verdict).toBe("negado");
    expect(judged.reason).toContain("Lei Seca");
  });

  it("o juiz continua negando álcool pela Lei Seca, e o lembrete usa o novo nome", () => {
    const judged = tribunalJudgeCase({ type: "alcool" }, { today: TODAY, laws: tribunalDefaultLaws() });
    expect(judged.verdict).toBe("negado");
    expect(judged.lawId).toBe("lei-alcool-zero-1ano");
    expect(judged.reason).toContain("Lei Seca");
    expect(judged.reason).toContain("07/12/2027");
    expect(tribunalAlcoholLawReminder("2026-12-07")).toBe("⚖️ O tribunal lembra: Lei Seca valendo até 07/12/2027.");
  });
});

describe("Fase 30 — numeração automática da lei", () => {
  it("o rótulo é Lei nº 001, 002, ... com 3 dígitos", () => {
    expect(tribunalLawNumberLabel(1)).toBe("Lei nº 001");
    expect(tribunalLawNumberLabel(2)).toBe("Lei nº 002");
    expect(tribunalLawNumberLabel(12)).toBe("Lei nº 012");
    expect(tribunalLawNumberLabel(123)).toBe("Lei nº 123");
  });

  it("a próxima é sempre o maior número que já existe + 1", () => {
    expect(tribunalNextLawNumber([])).toBe(1);
    expect(tribunalNextLawNumber([{ number: 1 }])).toBe(2);
    expect(tribunalNextLawNumber([{ number: 1 }, { number: 3 }])).toBe(4);
    expect(tribunalNextLawNumber([{ number: undefined }, { number: 2 }])).toBe(3);
  });

  it("criar leis dá números sequenciais, sem digitar à mão", () => {
    const laws = tribunalDefaultLaws();
    const first = tribunalCreateLaw(laws, newLawInput());
    expect(first.ok).toBe(true);
    expect(first.law.number).toBe(2);
    const second = tribunalCreateLaw([...laws, first.law], newLawInput({ title: "Lei do sono" }));
    expect(second.ok).toBe(true);
    expect(second.law.number).toBe(3);
    expect(first.law.id).not.toBe(second.law.id);
  });
});

describe("Fase 30 — acusação ligada à lei", () => {
  it("acusar registra o que aconteceu, quando, o resultado e a medida corretiva", () => {
    const result = tribunalAccusationAdd([], { lawId: "lei-alcool-zero-1ano", what: "Bebi cerveja na festa", date: "2026-12-09", outcome: "cedi" }, TODAY);
    expect(result.ok).toBe(true);
    expect(result.entry.lawId).toBe("lei-alcool-zero-1ano");
    expect(result.entry.what).toBe("Bebi cerveja na festa");
    expect(result.entry.date).toBe("2026-12-09");
    expect(result.entry.outcome).toBe("cedi");
    expect(result.entry.measureTitle).toBeTruthy();
    expect(result.entry.dueDate).toBe("2026-12-12");
    expect(result.entry.done).toBe(false);
    expect(result.entry.caseId).toBe("");
    expect(result.entries).toHaveLength(1);
  });

  it("sem o que aconteceu ou sem o resultado, a acusação não é registrada", () => {
    expect(tribunalAccusationAdd([], { lawId: "lei-alcool-zero-1ano", what: "   ", outcome: "cedi" }, TODAY)).toEqual({ ok: false, error: "o-que-aconteceu-obrigatorio" });
    expect(tribunalAccusationAdd([], { lawId: "lei-alcool-zero-1ano", what: "Bebi", outcome: "" }, TODAY)).toEqual({ ok: false, error: "resultado-obrigatorio" });
    expect(tribunalAccusationAdd([], { lawId: "", what: "Bebi", outcome: "cedi" }, TODAY)).toEqual({ ok: false, error: "lei-obrigatoria" });
  });

  it("a acusação abre um caso para o juiz, com banca de 3 e os dois lados escritos", () => {
    const accusation = tribunalAccusationAdd([], { lawId: "lei-alcool-zero-1ano", what: "Bebi cerveja na festa", date: "2026-12-09", outcome: "cedi" }, TODAY).entry;
    const caseRecord = tribunalAccusationOpenCase(leiSeca(), accusation, { today: TODAY, laws: tribunalDefaultLaws(), diary: [], cases: [], carMonthlyBudgetCents: 0, carMonthSpentCents: 0 });
    expect(caseRecord).not.toBeNull();
    expect(caseRecord.type).toBe("alcool");
    expect(caseRecord.verdict).toBe("negado");
    expect(caseRecord.lawId).toBe("lei-alcool-zero-1ano");
    expect(caseRecord.description).toContain("Acusação");
    expect(caseRecord.description).toContain("Bebi cerveja na festa");
    expect(caseRecord.argFor).toContain("por conta própria");
    expect(caseRecord.argAgainst).toContain("Lei Seca");
    expect(caseRecord.votes).toHaveLength(3);
    expect(caseRecord.votes.map((vote) => vote.member)).toEqual(["juiz", "psicologo", "consultor"]);
    expect(caseRecord.reason).toContain("Lei Seca");
    expect(caseRecord.coherenceJustification).toBe("");
    expect(caseRecord.voteDate).toBe(TODAY);
  });

  it("se o veredito difere dos casos parecidos, a justificativa é registrada na hora", () => {
    const past = { id: "caso-antigo", type: "alcool", description: "Acusação — Lei Seca: bebi cerveja na festa", verdict: "permitido" };
    const accusation = tribunalAccusationAdd([], { lawId: "lei-alcool-zero-1ano", what: "bebi vinho no jantar", date: "2026-12-09", outcome: "cedi" }, TODAY).entry;
    const caseRecord = tribunalAccusationOpenCase(leiSeca(), accusation, { today: TODAY, laws: tribunalDefaultLaws(), diary: [], cases: [past], carMonthlyBudgetCents: 0, carMonthSpentCents: 0 });
    expect(caseRecord.verdict).toBe("negado");
    expect(caseRecord.coherenceJustification).toContain("por conta própria");
  });

  it("a acusação vira relato no diário e o Advogado cita", () => {
    const report = tribunalReportAdd([], { situation: "vontade", outcome: "cedi", what: "Bebi cerveja na festa", caseId: "caso-acusacao", date: "2026-12-09" }, TODAY);
    expect(report.ok).toBe(true);
    const analysis = tribunalAdvogadoAnalise({}, { diary: report.entries, laws: tribunalDefaultLaws(), today: TODAY });
    expect(analysis.citations).toHaveLength(1);
    expect(analysis.citations[0].text).toContain("Bebi cerveja na festa");
    expect(analysis.text).toContain("cedeu 1 vez");
  });

  it("acusações contam como conteúdo na trava da sincronização", () => {
    expect(tribunalSyncStateHasContent({ cases: [], hearings: [], diary: [], accusations: [{ id: "a1" }] })).toBe(true);
    expect(tribunalSyncStateHasContent({ cases: [], hearings: [], diary: [], lawDrafts: [{ id: "d1" }] })).toBe(true);
    expect(tribunalSyncStateHasContent({ cases: [], hearings: [], diary: [], accusations: [], lawDrafts: [] })).toBe(false);
  });
});

describe("Fase 30 — conflito entre leis ligadas", () => {
  const stressLaw = { id: "lei-estresse", number: 2, title: "Lei do estresse", text: "Em dia de estresse, pare e respire.", startDate: "2026-12-10", endDate: "2027-12-10", status: "ativa", stance: "condicoes", linkedLawIds: [] };
  it("lei que proíbe ligada a lei que permite com controle: vale a mais rígida", () => {
    const laws = [{ ...leiSeca(), linkedLawIds: ["lei-estresse"] }, stressLaw];
    const conflict = tribunalLinkedLawConflict(laws, "lei-alcool-zero-1ano");
    expect(conflict).not.toBeNull();
    expect(conflict.stricterLawId).toBe("lei-alcool-zero-1ano");
    expect(conflict.linkedLawId).toBe("lei-estresse");
    expect(conflict.reason).toContain("mais rígida");
    expect(conflict.reason).toContain("Lei Seca");
    expect(conflict.reason).toContain("Lei do estresse");
  });

  it("sem ligação, com a mesma postura ou com a lei ligada ausente, não há conflito", () => {
    expect(tribunalLinkedLawConflict(tribunalDefaultLaws(), "lei-alcool-zero-1ano")).toBeNull();
    const sameStance = [{ ...leiSeca(), linkedLawIds: ["lei-estresse"] }, { ...stressLaw, stance: "negado" }];
    expect(tribunalLinkedLawConflict(sameStance, "lei-alcool-zero-1ano")).toBeNull();
    const missing = [{ ...leiSeca(), linkedLawIds: ["lei-que-nao-existe"] }];
    expect(tribunalLinkedLawConflict(missing, "lei-alcool-zero-1ano")).toBeNull();
  });

  it("a linha do conflito entra no raciocínio do veredito da acusação", () => {
    const laws = [{ ...leiSeca(), linkedLawIds: ["lei-estresse"] }, stressLaw];
    const accusation = tribunalAccusationAdd([], { lawId: "lei-alcool-zero-1ano", what: "Bebi cerveja na festa", date: "2026-12-09", outcome: "cedi" }, TODAY).entry;
    const caseRecord = tribunalAccusationOpenCase(laws[0], accusation, { today: TODAY, laws, diary: [], cases: [], carMonthlyBudgetCents: 0, carMonthSpentCents: 0 });
    expect(caseRecord.reason).toContain("Conflito entre leis");
    expect(caseRecord.reason).toContain("mais rígida");
  });
});

describe("Fase 30 — criar lei: nasce como proposta, não em vigor", () => {
  it("a lei nasce como proposta, com artigos, ligação, postura e cota — sem voto de poder no formulário", () => {
    const result = tribunalCreateLaw(tribunalDefaultLaws(), newLawInput({ quotaDosesPerMonth: 2 }), TODAY);
    expect(result.ok).toBe(true);
    expect(result.law.number).toBe(2);
    expect(result.law.title).toBe("Lei do estresse");
    expect(result.law.status).toBe("proposta");
    expect(result.law.articles).toHaveLength(2);
    expect(result.law.articles[0]).toEqual({ number: 1, text: "Em dia de estresse, pare 1 minuto e respire antes de decidir." });
    expect(result.law.linkedLawIds).toEqual(["lei-alcool-zero-1ano"]);
    expect(result.law.stance).toBe("condicoes");
    expect(result.law.quotaDosesPerMonth).toBe(2);
    expect(result.law.powers).toBeNull();
    expect(result.law.text).toContain("Art. 1º");
    // A proposta guarda quando foi feita e os votos (vazios no início).
    expect(result.law.approval.proposedAt.slice(0, 10)).toBe(TODAY);
    expect(result.law.approval.votes).toEqual({});
    expect(result.law.approval.effectiveDate).toBe("");
    // Proposta não está em vigor: o juiz não aplica a lei.
    expect(tribunalLawStatus(result.law, TODAY)).toBe("proposta");
    const judged = tribunalJudgeCase({ type: "alcool" }, { today: TODAY, laws: [{ ...leiSeca(), status: "proposta" }] });
    expect(judged.verdict).toBe("condicoes");
    expect(judged.reason).toContain("ainda é uma proposta");
  });

  it("sem cota informada, a cota fica vazia (zero até definir)", () => {
    const result = tribunalCreateLaw(tribunalDefaultLaws(), newLawInput(), TODAY);
    expect(result.ok).toBe(true);
    expect(result.law.quotaDosesPerMonth).toBeNull();
  });

  it("a ligação só vale para lei que existe", () => {
    const result = tribunalCreateLaw(tribunalDefaultLaws(), newLawInput({ linkedLawIds: ["lei-alcool-zero-1ano", "lei-que-nao-existe"] }), TODAY);
    expect(result.ok).toBe(true);
    expect(result.law.linkedLawIds).toEqual(["lei-alcool-zero-1ano"]);
  });

  it("sem título, sem datas válidas ou sem artigo, a lei não nasce", () => {
    expect(tribunalCreateLaw(tribunalDefaultLaws(), newLawInput({ title: "  " }), TODAY).error).toBe("titulo-obrigatorio");
    expect(tribunalCreateLaw(tribunalDefaultLaws(), newLawInput({ endDate: "2026-12-10" }), TODAY).error).toBe("datas-invalidas");
    expect(tribunalCreateLaw(tribunalDefaultLaws(), newLawInput({ articles: ["  ", ""] }), TODAY).error).toBe("artigo-obrigatorio");
  });
});

describe("Fase 30 — 3 poderes em 3 dias: a lei só vale depois dos 3 aprovarem", () => {
  it("Dia 1 Religião, Dia 2 Neurociência, Dia 3 História: só no 3º dia a lei entra em vigor", () => {
    const law = proposeLaw();
    expect(tribunalLawNextPower(law.approval.votes)).toBe("religiao");
    const day1 = tribunalApproveLawCreation(law, "religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10");
    expect(day1.ok).toBe(true);
    expect(day1.outcome).toBe("aguardando");
    expect(day1.law.status).toBe("proposta");
    expect(tribunalLawNextPower(day1.law.approval.votes)).toBe("ciencia");
    // No mesmo dia, o próximo poder não pode votar: um poder por dia.
    const sameDay = tribunalApproveLawCreation(day1.law, "ciencia", "aprovado", "A psicologia confirma.", "2026-12-10");
    expect(sameDay.ok).toBe(false);
    expect(sameDay.error).toBe("mesmo-dia");
    const day2 = tribunalApproveLawCreation(day1.law, "ciencia", "aprovado", "A psicologia confirma: regra clara ajuda o controle.", "2026-12-11");
    expect(day2.outcome).toBe("aguardando");
    expect(day2.law.status).toBe("proposta");
    const day3partial = tribunalApproveLawCreation(day2.law, "historia", "aprovado", "Já vi que sem regra eu cedo na festa.", "2026-12-12");
    expect(day3partial.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    expect(day3partial.law.status).toBe("proposta");
    const day3 = tribunalApproveLawCreation(day3partial.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12");
    expect(day3.outcome).toBe("aprovado");
    expect(day3.law.status).toBe("ativa");
    expect(day3.law.approval.effectiveDate).toBe("2026-12-12");
    expect(tribunalLawStatus(day3.law, "2026-12-12")).toBe("ativa");
    // O histórico guarda a proposta, cada voto e a data em que passou
    // a valer.
    expect(day3.law.history).toHaveLength(1);
    const entry = day3.law.history[0];
    expect(entry.reason).toContain("maioria");
    expect(entry.votes.religiao.decision).toBe("aprovado");
    expect(entry.votes.ciencia.date).toBe("2026-12-11");
    expect(entry.votes.historia.reason).toContain("festa");
    expect(entry.effectiveDate).toBe("2026-12-12");
    expect(entry.outcome).toBe("aprovado");
  });

  it("voto fora da ordem é recusado, e voto sem motivo também", () => {
    const law = proposeLaw();
    const outOfOrder = tribunalApproveLawCreation(law, "ciencia", "aprovado", "A psicologia confirma.", "2026-12-10");
    expect(outOfOrder.ok).toBe(false);
    expect(outOfOrder.error).toBe("poder-fora-da-ordem");
    expect(outOfOrder.expected).toBe("religiao");
    const noReason = tribunalApproveLawCreation(law, "religiao", "aprovado", "   ", "2026-12-10");
    expect(noReason.ok).toBe(false);
    expect(noReason.error).toBe("motivo-vazio");
    // Não dá para votar uma lei que já não é proposta.
    const active = voteLaw(law, [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "aprovado", "A psicologia confirma.", "2026-12-11"],
      ["historia", "aprovado", "Já vi que funciona.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(active.outcome).toBe("aprovado");
    expect(tribunalApproveLawCreation(active.law, "religiao", "aprovado", "De novo.", "2026-12-13").error).toBe("lei-nao-proposta");
  });

  it("se a maioria reprovar (1 a 2), a lei não entra em vigor e volta como rascunho com o motivo", () => {
    const law = proposeLaw();
    const result = voteLaw(law, [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "reprovado", "A psicologia não confirma essa regra.", "2026-12-11"],
      ["historia", "reprovado", "Meu passado mostra o contrário: essa regra não segurou na festa.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém: o placar 1 a 2 se mantém.", "2026-12-12"]
    ]);
    expect(result.ok).toBe(true);
    expect(result.outcome).toBe("reprovado");
    expect(result.law).toBeNull();
    expect(result.draft.title).toBe("Lei do estresse");
    expect(result.draft.rejectedPower).toBe("historia");
    expect(result.draft.rejectedReason).toContain("festa");
    expect(result.draft.articles).toHaveLength(2);
    expect(result.draft.votes.religiao.decision).toBe("aprovado");
    expect(result.draft.votes.historia.decision).toBe("reprovado");
  });

  it("reprovação no Dia 1 não barra sozinha — a votação continua e a maioria decide no 3º dia", () => {
    const law = proposeLaw();
    const day1 = tribunalApproveLawCreation(law, "religiao", "reprovado", "Contra os meus valores.", "2026-12-10");
    expect(day1.ok).toBe(true);
    expect(day1.outcome).toBe("aguardando");
    expect(day1.law.status).toBe("proposta");
    expect(tribunalLawNextPower(day1.law.approval.votes)).toBe("ciencia");
    const day2 = tribunalApproveLawCreation(day1.law, "ciencia", "reprovado", "A psicologia não confirma.", "2026-12-11");
    expect(day2.outcome).toBe("aguardando");
    const third = tribunalApproveLawCreation(day2.law, "historia", "aprovado", "Meu passado mostra que funciona.", "2026-12-12");
    expect(third.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const result = tribunalApproveLawCreation(third.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12");
    expect(result.ok).toBe(true);
    expect(result.outcome).toBe("reprovado");
    expect(result.draft.rejectedPower).toBe("ciencia");
    expect(result.draft.rejectedReason).toContain("psicologia");
    expect(result.draft.votes.religiao.decision).toBe("reprovado");
  });
});

describe("Fase 30 — corrigir a lei: trava e 3 poderes em 3 dias (a regra das 24h não vale mais; pedidos depois da trava de 30 dias da Fase 40)", () => {
  const correctionPatch = {
    title: "Lei Seca",
    articles: [{ number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar." }, { number: 2, text: "Todo deslize exige medida corretiva severa." }],
    quotaDosesPerMonth: 2
  };
  it("o pedido de correção aceita título, artigos e cota, com motivo obrigatório", () => {
    const requested = tribunalRequestLawChange(leiSeca(), correctionPatch, new Date("2027-01-10T10:00:00.000Z"), "Ajustar a cota para 2 doses por mês.");
    expect(requested).not.toBeNull();
    expect(requested.pendingChange.patch.quotaDosesPerMonth).toBe(2);
    expect(requested.pendingChange.patch.articles).toHaveLength(2);
    expect(requested.pendingChange.reason).toContain("cota");
    expect(requested.pendingChange.requestedBy).toBe("você");
    expect(requested.pendingChange.votes).toEqual({});
    // Sem motivo, sem pedido.
    expect(tribunalRequestLawChange(leiSeca(), { title: "Lei Seca" }, new Date(), "   ")).toBeNull();
    expect(tribunalRequestLawChange(leiSeca(), {}, new Date(), "Motivo")).toBeNull();
  });

  it("enquanto a correção está pendente, a lei é travada: outro pedido é recusado", () => {
    const requested = tribunalRequestLawChange(leiSeca(), correctionPatch, new Date("2027-01-10T10:00:00.000Z"), "Ajustar a cota.");
    expect(tribunalRequestLawChange(requested, { title: "Outra" }, new Date("2027-01-10T11:00:00.000Z"), "Outra correção.")).toBeNull();
    // Lei proposta também não aceita correção: ela ainda está sendo votada.
    expect(tribunalRequestLawChange(proposeLaw(), { title: "Outra" }, new Date(), "Corrigir a proposta.")).toBeNull();
  });

  it("a versão atual continua valendo até os 3 poderes aprovarem em 3 dias", () => {
    const requested = tribunalRequestLawChange(leiSeca(), correctionPatch, new Date("2027-01-10T10:00:00.000Z"), "Ajustar a cota para 2 doses por mês.");
    const day1 = tribunalApproveLawChange(requested, "religiao", "aprovado", "A fé pede domínio próprio.", "2027-01-10");
    expect(day1.ok).toBe(true);
    expect(day1.outcome).toBe("aguardando");
    expect(day1.law.title).toBe("Lei Seca");
    expect(day1.law.quotaDosesPerMonth).toBe(1);
    expect(day1.law.pendingChange).not.toBeNull();
    const day2 = tribunalApproveLawChange(day1.law, "ciencia", "aprovado", "A psicologia confirma.", "2027-01-11");
    expect(day2.outcome).toBe("aguardando");
    expect(day2.law.quotaDosesPerMonth).toBe(1);
    const day3partial = tribunalApproveLawChange(day2.law, "historia", "aprovado", "Já vi que funciona.", "2027-01-12");
    expect(day3partial.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const day3 = tribunalApproveLawChange(day3partial.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-12");
    expect(day3.outcome).toBe("aprovado");
    expect(day3.law.pendingChange).toBeNull();
    expect(day3.law.quotaDosesPerMonth).toBe(2);
    expect(day3.law.articles).toHaveLength(2);
    expect(day3.law.text).toContain("Art. 1º");
    expect(day3.law.text).toContain("Art. 2º");
    expect(day3.law.history).toHaveLength(1);
    expect(day3.law.history[0].requestedBy).toBe("você");
    expect(day3.law.history[0].reason).toContain("cota");
    expect(day3.law.history[0].appliedAt).toBeTruthy();
    expect(day3.law.history[0].patch.quotaDosesPerMonth).toBe(2);
    expect(day3.law.history[0].votes.ciencia.date).toBe("2027-01-11");
    expect(day3.law.history[0].effectiveDate).toBe("2027-01-12");
    expect(day3.law.history[0].outcome).toBe("aprovado");
  });

  it("se um poder reprovar a correção, ela cai, a lei continua como estava e a reprovação fica no histórico", () => {
    const requested = tribunalRequestLawChange(leiSeca(), correctionPatch, new Date("2027-01-10T10:00:00.000Z"), "Ajustar a cota para 2 doses por mês.");
    const day1 = tribunalApproveLawChange(requested, "religiao", "aprovado", "A fé pede domínio próprio.", "2027-01-10");
    expect(day1.outcome).toBe("aguardando");
    const day2 = tribunalApproveLawChange(day1.law, "ciencia", "reprovado", "A psicologia não confirma essa cota.", "2027-01-11");
    expect(day2.ok).toBe(true);
    expect(day2.outcome).toBe("aguardando");
    expect(day2.law.pendingChange).not.toBeNull();
    const day3partial = tribunalApproveLawChange(day2.law, "historia", "reprovado", "Meu passado mostra que a cota maior não segura.", "2027-01-12");
    expect(day3partial.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const day3 = tribunalApproveLawChange(day3partial.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-12");
    expect(day3.outcome).toBe("reprovado");
    expect(day3.law.pendingChange).toBeNull();
    expect(day3.law.quotaDosesPerMonth).toBe(1);
    expect(day3.law.title).toBe("Lei Seca");
    expect(day3.law.history).toHaveLength(1);
    expect(day3.law.history[0].outcome).toBe("reprovado");
    expect(day3.law.history[0].reason).toContain("Neurociência");
    expect(day3.law.history[0].reason).toContain("psicologia");
    expect(day3.law.history[0].votes.ciencia.decision).toBe("reprovado");
    expect(day3.law.history[0].votes.historia.decision).toBe("reprovado");
    // Sem correção pendente, não dá para votar correção nenhuma.
    expect(tribunalApproveLawChange(day3.law, "religiao", "aprovado", "Tarde demais.", "2027-01-13").error).toBe("sem-correcao-pendente");
  });

  it("lei antiga sem número, artigos, cota e poderes normaliza sem perder nada", () => {
    const legacy = normalizeTribunalData({
      version: 1, laws: [{
        id: "lei-alcool-zero-1ano", title: "Lei do álcool zero",
        text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano.",
        reason: "Alto índice de descontrole com álcool.",
        startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null, history: []
      }],
      cases: [], breaches: [], hearings: [], diary: []
    });
    const law = legacy.laws[0];
    expect(law.number).toBe(1);
    // O texto antigo vira o Art. 1º e a Fase 43 acrescenta os artigos
    // dos níveis de embriaguez (backfill), sem perder nada.
    expect(law.articles[0]).toEqual({ number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano." });
    expect(law.articles).toHaveLength(11); // + cota cerveja/vinho (Fase 89) + decisão Corte Maior (Fase 91)
    expect(law.articles[3].text).toContain("Nível 3");
    expect(law.emManutencao).toBe(true);
    expect(law.linkedLawIds).toEqual([]);
    expect(law.stance).toBe("negado");
    expect(law.quotaDosesPerMonth).toBe(5); // cota definida na lei (Fase 89)
    expect(law.powers).toBeNull();
  });

  it("acusações e rascunhos viajam no estado normalizado", () => {
    const data = normalizeTribunalData({
      version: 1, laws: tribunalDefaultLaws(), cases: [], breaches: [], hearings: [], diary: [],
      accusations: [{ id: "acusacao-1", lawId: "lei-alcool-zero-1ano", date: "2026-12-09", what: "Bebi", outcome: "cedi", measureTitle: "Ir a uma reunião do AA", dueDate: "2026-12-12", done: false, caseId: "caso-1" }],
      lawDrafts: [{ id: "rascunho-1", title: "Lei do estresse", reason: "", startDate: "2026-12-10", endDate: "2027-12-10", articles: [{ number: 1, text: "Respire antes de decidir." }], linkedLawIds: [], stance: "condicoes", quotaDosesPerMonth: null, votes: { religiao: { decision: "aprovado", reason: "Fé.", date: "2026-12-10" }, ciencia: { decision: "reprovado", reason: "Falta base.", date: "2026-12-11" } }, rejectedPower: "ciencia", rejectedReason: "Falta base.", createdAt: "2026-12-10T10:00:00.000Z" }]
    });
    expect(data.accusations).toHaveLength(1);
    expect(data.accusations[0].outcome).toBe("cedi");
    expect(data.lawDrafts).toHaveLength(1);
    expect(data.lawDrafts[0].rejectedPower).toBe("ciencia");
    expect(data.lawDrafts[0].votes.ciencia.decision).toBe("reprovado");
    expect(initialTribunalData().accusations).toEqual([]);
    expect(initialTribunalData().lawDrafts).toEqual([]);
  });

  it("lei proposta normaliza com os votos, a data da proposta e o status", () => {
    const data = normalizeTribunalData({
      version: 1, laws: [proposeLaw()], cases: [], breaches: [], hearings: [], diary: []
    });
    const law = data.laws[0];
    expect(law.status).toBe("proposta");
    expect(law.approval.proposedAt.slice(0, 10)).toBe(TODAY);
    expect(law.approval.votes).toEqual({});
    expect(law.approval.effectiveDate).toBe("");
    // Lei antiga sem approval: fica null (criada antes dos 3 poderes).
    const legacy = normalizeTribunalData({
      version: 1, laws: [{
        id: "lei-antiga", title: "Lei antiga",
        text: "Regra antiga.", reason: "Motivo antigo.",
        startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null, history: []
      }],
      cases: [], breaches: [], hearings: [], diary: []
    });
    expect(legacy.laws[0].approval).toBeNull();
    expect(legacy.laws[0].status).toBe("ativa");
  });
});

describe("Fase 30 — tela: só acusação + criar lei + corrigir lei", () => {
  it("o formulário de criar lei está na página, com artigos, cota e a regra dos 3 dias", () => {
    expect(tribunalSection).toContain('id="tribunal-law-form"');
    expect(tribunalSection).toContain('id="tribunal-law-title"');
    expect(tribunalSection).toContain('id="tribunal-law-reason"');
    expect(tribunalSection).toContain('id="tribunal-law-start"');
    expect(tribunalSection).toContain('id="tribunal-law-end"');
    expect(tribunalSection).toContain('id="tribunal-law-stance"');
    expect(tribunalSection).toContain('id="tribunal-law-quota"');
    expect(tribunalSection).toContain('id="tribunal-law-articles"');
    expect(tribunalSection).toContain('id="tribunal-law-add-article"');
    expect(tribunalSection).toContain('id="tribunal-law-link"');
    expect(tribunalSection).toContain('id="tribunal-law-drafts"');
    expect(tribunalSection).toContain('id="tribunal-law-status"');
    expect(tribunalSection).toContain("Criar nova lei");
    expect(tribunalSection).toContain("Propor lei");
    expect(tribunalSection).toContain("Religião");
    expect(tribunalSection).toContain("Neurociência");
    expect(tribunalSection).toContain("História");
    expect(tribunalSection).toContain("Dia 1 Religião");
    expect(tribunalSection).toContain("Cota (doses por mês");
    // O voto não é mais no formulário: é na proposta, um poder por dia.
    expect(tribunalSection).not.toContain('id="tribunal-law-power-religiao"');
    expect(tribunalSection).not.toContain('id="tribunal-law-apply"');
  });

  it("acusação e correção existem no código e estão ligadas aos handlers", () => {
    expect(app).toContain("Acusar descumprimento");
    expect(app).toContain("Editar/Corrigir lei");
    expect(app).toContain("function tribunalAccusationAdd(");
    expect(app).toContain("function tribunalAccusationOpenCase(");
    expect(app).toContain("function tribunalCreateLaw(");
    expect(app).toContain("function tribunalLinkedLawConflict(");
    expect(app).toContain("function tribunalLawNumberLabel(");
    expect(app).toContain("function tribunalNextLawNumber(");
    expect(app).toContain("function tribunalLawVoteBox(");
    expect(app).toContain("function tribunalLawVote(");
    expect(app).toContain("function tribunalApproveLawCreation(");
    expect(app).toContain("function tribunalApproveLawChange(");
    expect(app).toContain("function submitTribunalLaw(");
    expect(app).toContain("function tribunalFillLawForm(");
    expect(app).toContain('addEventListener("submit", submitTribunalLaw)');
    expect(app).toContain("Lei nº");
    expect(app).toContain("Cota: não definida");
    // A correção passa pelos 3 poderes em 3 dias — a antiga regra das
    // 24h não vale mais para leis, nem para criar nem para corrigir.
    expect(app).toContain("function tribunalRequestLawChange(");
    expect(app).not.toContain("TRIBUNAL_LAW_CHANGE_COOLDOWN_MS");
    expect(app).not.toContain("function tribunalApplyPendingLawChanges(");
    expect(app).not.toContain("applyTribunalPendingChanges");
    expect(app).not.toContain("Aplicar correções que completaram 24h");
    expect(app).not.toContain("vale após 24h de reflexão");
    expect(css).toContain(".tribunal-law-votes");
    expect(css).not.toContain("#tribunal-law-apply");
  });

  it("nenhum outro painel removido na Fase 23 volta à tela", () => {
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
    expect(tribunalSection).not.toContain("Ver mais");
    expect(tribunalSection).not.toContain("Detalhes");
  });

  it("toque de 48px nos botões novos, sem voz, sem anjo/diabo e sem perda de ponto", () => {
    expect(css).toContain(".tribunal-accusation-toggle");
    expect(css).toContain(".tribunal-law-edit-toggle");
    expect(css).toContain("min-height: 48px");
    expect(app).not.toContain("speechSynthesis");
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
    expect(page.toLowerCase()).not.toContain("diabo");
    expect(page.toLowerCase()).not.toContain("anjo");
  });
});
