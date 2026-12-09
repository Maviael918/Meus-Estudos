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

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const situationLabelsSource = app.match(/const TRIBUNAL_REPORT_SITUATION_LABELS = \{[^}]+\};/)?.[0];
expect(situationLabelsSource).toBeTruthy();
const outcomeLabelsSource = app.match(/const TRIBUNAL_REPORT_OUTCOME_LABELS = \{[^}]+\};/)?.[0];
expect(outcomeLabelsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" +
  situationLabelsSource + ";" +
  outcomeLabelsSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalBenchJudge") + ";" +
  extractFunction(app, "tribunalDevilPoints") + ";" +
  extractFunction(app, "tribunalDevilsAdvocate") + ";" +
  extractFunction(app, "tribunalAngelDefense") + ";" +
  extractFunction(app, "tribunalDiaryAdd") + ";" +
  extractFunction(app, "tribunalDiarySearch") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "tribunalReportAdd") + ";" +
  extractFunction(app, "tribunalDuelStrength") + ";" +
  extractFunction(app, "tribunalDuelWinner") + ";" +
  extractFunction(app, "tribunalRpgMissions") + ";" +
  extractFunction(app, "tribunalDuelInitial") + ";" +
  extractFunction(app, "tribunalBattleGameInitial") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalBenchJudge, tribunalDevilsAdvocate, tribunalAngelDefense, tribunalDiaryAdd, tribunalDiarySearch, tribunalReportAdd, tribunalDuelStrength, tribunalDuelWinner, tribunalRpgMissions, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalBenchJudge, tribunalDevilsAdvocate,
  tribunalAngelDefense, tribunalDiaryAdd, tribunalDiarySearch,
  tribunalReportAdd, tribunalDuelStrength, tribunalDuelWinner,
  tribunalRpgMissions, initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const carContext = { today: "2026-12-07", laws, carMonthSpentCents: 0, carMonthlyBudgetCents: 100000 };

function resistedReport(id, date) {
  return { id, date, createdAt: `${date}T21:00:00.000Z`, persona: "todas", kind: "relato", text: "Festa na casa do João, cerveja na mesa", postSituation: true, situation: "festa", outcome: "resisti", devilSaid: "só uma, ninguém vai saber", angelSaid: "você está há 30 dias sem beber", caseId: "", where: "Casa do João" };
}

describe("relato pós-situação — salvar em poucos toques (Fase 18)", () => {
  it("guarda o relato como diário do Tribunal, com resultado, falas dos advogados e caso ligado", () => {
    const result = tribunalReportAdd([], {
      situation: "festa", outcome: "resisti",
      what: "Festa na casa do João, cerveja na mesa o tempo todo.",
      where: "Casa do João",
      devilSaid: "Só uma, ninguém vai saber.",
      angelSaid: "Você está há 30 dias sem beber.",
      caseId: "caso-123", date: "2026-12-08"
    }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.id.startsWith("relato-")).toBe(true);
    expect(result.entry.kind).toBe("relato");
    expect(result.entry.persona).toBe("todas");
    expect(result.entry.postSituation).toBe(true);
    expect(result.entry.situation).toBe("festa");
    expect(result.entry.outcome).toBe("resisti");
    expect(result.entry.text).toBe("Festa na casa do João, cerveja na mesa o tempo todo. (Casa do João)");
    expect(result.entry.devilSaid).toBe("Só uma, ninguém vai saber.");
    expect(result.entry.angelSaid).toBe("Você está há 30 dias sem beber.");
    expect(result.entry.caseId).toBe("caso-123");
    expect(result.entry.date).toBe("2026-12-08");
    expect(result.entries).toHaveLength(1);
  });

  it("sem texto, o relato se descreve sozinho com o tipo, o lugar e o resultado", () => {
    const result = tribunalReportAdd([], { situation: "festa", outcome: "resisti", where: "Casa do João", date: "2026-12-08" }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.text).toBe("Festa / encontro em Casa do João — resistiu");
    const plain = tribunalReportAdd([], { situation: "gasto", outcome: "cedi", date: "2026-12-08" }, "2026-12-08");
    expect(plain.entry.text).toBe("Gasto por impulso — cedeu");
  });

  it("sem o tipo ou sem o resultado, o relato não vale — e a data inválida vira hoje", () => {
    expect(tribunalReportAdd([], { outcome: "resisti" }, "2026-12-08")).toEqual({ ok: false, error: "situacao-obrigatoria" });
    expect(tribunalReportAdd([], { situation: "festa" }, "2026-12-08")).toEqual({ ok: false, error: "resultado-obrigatorio" });
    expect(tribunalReportAdd([], { situation: "festa", outcome: "meio-termo", date: "não-é-data" }, "2026-12-08").entry.date).toBe("2026-12-08");
    expect(tribunalReportAdd([], { situation: "festa", outcome: "fugiu", date: "2026-12-08" }, "2026-12-08")).toEqual({ ok: false, error: "resultado-obrigatorio" });
  });

  it("o relato aparece na busca do diário, como qualquer anotação", () => {
    const result = tribunalReportAdd([], { situation: "festa", outcome: "resisti", what: "Festa na casa do João, cerveja na mesa", date: "2026-12-08" }, "2026-12-08");
    expect(tribunalDiarySearch(result.entries, "festa")).toHaveLength(1);
    expect(tribunalDiarySearch(result.entries, "cerveja")[0].kind).toBe("relato");
  });
});

describe("relato pós-situação — os advogados citam os relatos (Fase 18)", () => {
  const cededDiary = [
    { id: "r1", date: "2026-12-05", createdAt: "2026-12-05T21:00:00.000Z", persona: "todas", kind: "relato", text: "Festa na casa do João, cerveja na mesa o tempo todo", postSituation: true, situation: "festa", outcome: "cedi", devilSaid: "só uma, ninguém vai saber", angelSaid: "você está há 30 dias sem beber", caseId: "", where: "Casa do João" },
    { id: "d1", date: "2026-12-04", createdAt: "2026-12-04T20:00:00.000Z", persona: "diabo", kind: "vontade", text: "Senti vontade de beber cerveja no churrasco" }
  ];
  const resistedDiary = [
    resistedReport("r2", "2026-12-06"),
    { id: "d3", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "anjo", kind: "vitoria", text: "Fiquei 30 dias sem beber cerveja e me sinto ótimo" }
  ];

  it("o diabo cita o relato em que você cedeu, com as palavras dele na hora", () => {
    const result = tribunalDevilsAdvocate(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { pastCases: [], breaches: [], diary: cededDiary }
    );
    expect(result.text).toContain("Você mesmo me contou no dia 05/12/2026");
    expect(result.text).toContain('eu disse "só uma, ninguém vai saber" e você cedeu');
  });

  it("o anjo cita o relato em que você resistiu, com o que o diabo disse e o que ele respondeu", () => {
    const devil = tribunalDevilsAdvocate({ type: "alcool", description: "Beber uma cerveja na festa" }, { pastCases: [], breaches: [], diary: resistedDiary });
    const result = tribunalAngelDefense(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary: resistedDiary },
      devil.points
    );
    expect(result.text).toContain("No dia 06/12/2026 você resistiu quando o diabo disse");
    expect(result.text).toContain("só uma, ninguém vai saber");
    expect(result.text).toContain("você está há 30 dias sem beber");
    expect(result.text).toContain("você consegue de novo");
    expect(result.text).not.toContain("Fiquei 30 dias sem beber cerveja e me sinto ótimo");
  });

  it("cada um cita só o seu lado: o diabo não usa resistência, o anjo não usa deslize", () => {
    const devilOnResisted = tribunalDevilsAdvocate(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { pastCases: [], breaches: [], diary: resistedDiary }
    );
    expect(devilOnResisted.text).not.toContain("só uma, ninguém vai saber");
    const devil = tribunalDevilsAdvocate({ type: "alcool", description: "Beber uma cerveja na festa" }, { pastCases: [], breaches: [], diary: cededDiary });
    const angelOnCeded = tribunalAngelDefense(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary: cededDiary },
      devil.points
    );
    expect(angelOnCeded.text).not.toContain("só uma, ninguém vai saber");
  });
});

describe("Tribunal RPG — a barra de força vem de contagem real (Fase 18)", () => {
  const rpgData = {
    diary: [
      resistedReport("r1", "2026-12-05"),
      resistedReport("r2", "2026-12-06"),
      { id: "r3", date: "2026-12-07", createdAt: "2026-12-07T21:00:00.000Z", persona: "todas", kind: "relato", text: "Festa", postSituation: true, situation: "festa", outcome: "cedi", devilSaid: "", angelSaid: "", caseId: "", where: "" },
      { id: "r4", date: "2026-12-07", createdAt: "2026-12-07T22:00:00.000Z", persona: "todas", kind: "relato", text: "Gasto", postSituation: true, situation: "gasto", outcome: "meio-termo", devilSaid: "", angelSaid: "", caseId: "", where: "" },
      { id: "d1", date: "2026-12-07", createdAt: "2026-12-07T20:00:00.000Z", persona: "todas", kind: "vitoria", text: "Estudei 2 horas" }
    ],
    cases: [
      { id: "c1", type: "carro", verdict: "condicoes" },
      { id: "c2", type: "alcool", verdict: "negado" }
    ],
    breaches: [{ id: "b1" }]
  };

  it("a contagem unificada (Fases 18 + 18b): resistências e álcool negado para o anjo; ceder e descumprir para o diabo", () => {
    const strength = tribunalDuelStrength(rpgData);
    expect(strength.angel).toBe(7);
    expect(strength.devil).toBe(4);
    expect(strength.total).toBe(11);
    expect(strength.angelPct).toBe(64);
    expect(strength.devilPct).toBe(36);
    expect(strength.resisted).toBe(3);
    expect(strength.ceded).toBe(2);
  });

  it("meio-termo não conta para nenhum dos dois lados", () => {
    const onlyHalf = tribunalDuelStrength({ diary: [rpgData.diary[3]], cases: [], breaches: [] });
    expect(onlyHalf).toMatchObject({ angel: 2, devil: 2, total: 4, angelPct: 50, devilPct: 50 });
  });

  it("sem nada registrado, a barra começa empatada e o anjo no nível 1", () => {
    expect(tribunalDuelStrength({ diary: [], cases: [], breaches: [] })).toMatchObject({ angel: 2, devil: 2, angelLevel: 1, angelLevelTitle: "Aprendiz" });
    expect(tribunalDuelStrength(null)).toMatchObject({ angel: 2, devil: 2, angelLevel: 1 });
  });

  it("o Nível do Anjo sobe a cada 3 resistências", () => {
    const withResisted = (count) => tribunalDuelStrength({ diary: Array.from({ length: count }, (_, i) => resistedReport(`r${i}`, "2026-12-05")), cases: [], breaches: [] });
    expect(withResisted(0).angelLevel).toBe(1);
    expect(withResisted(2).angelLevel).toBe(1);
    expect(withResisted(3).angelLevel).toBe(2);
    expect(withResisted(3).angelLevelTitle).toBe("Guardião");
    expect(withResisted(6).angelLevel).toBe(3);
    expect(withResisted(9).angelLevel).toBe(4);
    expect(withResisted(12).angelLevel).toBe(5);
    expect(withResisted(12).angelLevelTitle).toBe("Lenda");
  });
});

describe("Tribunal RPG — quem vence o duelo é a maioria da banca (Fase 18)", () => {
  it("maioria negada é vitória do anjo; maioria permitida é vitória do diabo", () => {
    expect(tribunalDuelWinner([
      { member: "juiz", vote: "negado" }, { member: "psicologo", vote: "negado" }, { member: "consultor", vote: "permitido" }
    ])).toMatchObject({ winner: "anjo", verdict: "negado", tied: false });
    expect(tribunalDuelWinner([
      { member: "juiz", vote: "permitido" }, { member: "psicologo", vote: "permitido" }, { member: "consultor", vote: "negado" }
    ])).toMatchObject({ winner: "diabo", verdict: "permitido", tied: false });
  });

  it("permitido com condições é vitória do anjo segurando a vontade com uma regra", () => {
    expect(tribunalDuelWinner([
      { member: "juiz", vote: "condicoes" }, { member: "psicologo", vote: "condicoes" }, { member: "consultor", vote: "permitido" }
    ])).toMatchObject({ winner: "anjo", verdict: "condicoes", tied: false });
  });

  it("empate e votação vazia não têm vencedor", () => {
    expect(tribunalDuelWinner([
      { member: "juiz", vote: "permitido" }, { member: "psicologo", vote: "negado" }, { member: "consultor", vote: "condicoes" }
    ])).toMatchObject({ winner: "empate", tied: true });
    expect(tribunalDuelWinner([])).toMatchObject({ winner: "empate", tied: true });
  });

  it("a banca de um caso de álcool decide negado — o anjo vence o duelo", () => {
    const judged = tribunalBenchJudge(
      { type: "alcool", description: "Beber uma cerveja na festa", criteria: { saude: 3, custo: 0, gatilho: 3, urgencia: 1 } },
      { ...carContext, pastCases: [], breaches: [], diary: [] }
    );
    expect(tribunalDuelWinner(judged.votes)).toMatchObject({ winner: "anjo", verdict: "negado" });
  });
});

describe("Tribunal RPG — missões pequenas, uma por dia (Fase 18)", () => {
  const missionData = {
    diary: [
      { id: "m1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "vontade", text: "Vontade forte à noite" },
      resistedReport("m2", "2026-12-08"),
      resistedReport("m3", "2026-12-07")
    ]
  };

  it("as três missões são as do dia: linha no diário, relato e resistência", () => {
    const missions = tribunalRpgMissions(missionData, "2026-12-08");
    expect(missions.map((item) => item.id)).toEqual(["diario-hoje", "relato-hoje", "resistir-hoje"]);
    expect(missions.map((item) => item.text)).toEqual([
      "Escreva 1 linha no diário hoje",
      "Relate 1 situação que já aconteceu",
      "Resista 1 vez e conte para o anjo"
    ]);
    expect(missions.every((item) => item.done)).toBe(true);
  });

  it("no dia seguinte nada está feito — e ceder cumpre o relato, mas não a resistência", () => {
    expect(tribunalRpgMissions(missionData, "2026-12-09").every((item) => !item.done)).toBe(true);
    const ceded = tribunalRpgMissions({ diary: [{ id: "c1", date: "2026-12-08", kind: "relato", outcome: "cedi", text: "Festa" }] }, "2026-12-08");
    expect(ceded).toEqual([
      { id: "diario-hoje", text: "Escreva 1 linha no diário hoje", done: true },
      { id: "relato-hoje", text: "Relate 1 situação que já aconteceu", done: true },
      { id: "resistir-hoje", text: "Resista 1 vez e conte para o anjo", done: false }
    ]);
  });
});

describe("relato pós-situação — viaja na mesma chave, sem migração (Fase 18)", () => {
  it("o relato nasce dentro do diário do Tribunal e os campos extras sobrevivem à normalização", () => {
    expect(initialTribunalData().diary).toEqual([]);
    const entry = resistedReport("r9", "2026-12-08");
    entry.caseId = "caso-123";
    const data = normalizeTribunalData({ laws, cases: [], breaches: [], hearings: [], diary: [entry] });
    expect(data.diary).toHaveLength(1);
    expect(data.diary[0]).toMatchObject({
      kind: "relato", postSituation: true, situation: "festa", outcome: "resisti",
      devilSaid: "só uma, ninguém vai saber", angelSaid: "você está há 30 dias sem beber",
      caseId: "caso-123", where: "Casa do João"
    });
  });

  it("anotação antiga sem relato continua válida, com os campos novos vazios", () => {
    const data = normalizeTribunalData({
      laws, cases: [], breaches: [], hearings: [],
      diary: [{ id: "d9", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "anjo", kind: "vitoria", text: "Vitória antiga." }]
    });
    expect(data.diary[0]).toMatchObject({ postSituation: false, situation: "", outcome: "", devilSaid: "", angelSaid: "", caseId: "", where: "" });
  });
});

describe("a arena e o relato na página (Fase 18)", () => {
  it("a arena tem os dois personagens, a barra de força, o nível e as missões", () => {
    expect(page).toContain('id="tribunal-rpg-title"');
    expect(page).toContain("Arena");
    expect(page).toContain('id="tribunal-rpg-angel-bar"');
    expect(page).toContain('id="tribunal-rpg-devil-bar"');
    expect(page).toContain('id="tribunal-rpg-score"');
    expect(page).toContain('id="tribunal-rpg-level"');
    expect(page).toContain('id="tribunal-rpg-missions"');
    expect(page).toContain('id="tribunal-rpg-report-button"');
    expect(page).toContain("Relatar o que aconteceu");
    expect(page).toContain('id="tribunal-rpg-case-button"');
    expect(page).toContain("Missões de hoje");
  });

  it("o duelo aparece quando o caso é julgado, com os dois advogados e o vencedor", () => {
    expect(page).toContain('id="tribunal-duel"');
    expect(page).toContain('id="tribunal-duel-winner"');
    expect(page).toContain("tribunal-duelist-devil");
    expect(page).toContain("tribunal-duelist-angel");
    expect(app).toContain("function tribunalShowDuel(");
    expect(app).toContain("function tribunalDuelWinner(");
    expect(app).toContain("o vencedor aparece amanhã, junto com o veredito");
  });

  it("o formulário do relato é poucos toques: tipo, resultado em botões, texto opcional e caso ligado", () => {
    expect(page).toContain('id="tribunal-report-form"');
    expect(page).toContain('id="tribunal-report-type"');
    expect(page).toContain('id="tribunal-report-date"');
    expect(page).toContain('id="tribunal-report-what"');
    expect(page).toContain('id="tribunal-report-where"');
    expect(page).toContain('id="tribunal-report-devil"');
    expect(page).toContain('id="tribunal-report-angel"');
    expect(page).toContain('id="tribunal-report-outcome-resisti"');
    expect(page).toContain('id="tribunal-report-outcome-cedi"');
    expect(page).toContain('id="tribunal-report-outcome-meio-termo"');
    expect(page).toContain('id="tribunal-report-case"');
    expect(page).toContain('id="tribunal-reports-list"');
    expect(page).toContain("Relatos recentes");
    expect(app).toContain("function submitTribunalReport(");
    expect(app).toContain("function tribunalReportAdd(");
    expect(app).toContain("function tribunalDuelStrength(");
    expect(app).toContain("function tribunalRpgMissions(");
  });

  it("a tela deixa claro que não é obrigatório, não tira ponto e que o Bem-estar nunca entra no relato", () => {
    expect(page).toContain("Não é obrigatório, não tira ponto");
    expect(page).toContain("nunca entram aqui");
    expect(page).toContain("tribunal_sync");
  });

  it("o CSS anima os personagens e o duelo, e respeita quem prefere menos movimento", () => {
    expect(css).toContain("@keyframes tribunal-rpg-float");
    expect(css).toContain("@keyframes tribunal-rpg-shake");
    expect(css).toContain("@keyframes tribunal-rpg-winner-pop");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("tribunal-rpg-bar-angel");
    expect(css).toContain("tribunal-report-chip");
  });
});
