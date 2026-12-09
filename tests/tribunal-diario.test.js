import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" +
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
  extractFunction(app, "tribunalDuelInitial") + ";" +
  extractFunction(app, "tribunalBattleGameInitial") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalBenchJudge, tribunalDevilsAdvocate, tribunalAngelDefense, tribunalDiaryAdd, tribunalDiarySearch, tribunalDiaryFindRelevant, tribunalDiaryTriggerSummary, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalBenchJudge, tribunalDevilsAdvocate,
  tribunalAngelDefense, tribunalDiaryAdd, tribunalDiarySearch,
  tribunalDiaryFindRelevant, tribunalDiaryTriggerSummary,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const carContext = { today: "2026-12-07", laws, carMonthSpentCents: 0, carMonthlyBudgetCents: 100000 };

const diary = [
  { id: "d1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "diabo", kind: "vontade", text: "Na festa de ontem senti muita vontade de beber cerveja" },
  { id: "d2", date: "2026-12-06", createdAt: "2026-12-06T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa de aniversário, cerveja na mesa o tempo todo" },
  { id: "d3", date: "2026-12-07", createdAt: "2026-12-07T20:00:00.000Z", persona: "anjo", kind: "vitoria", text: "Fiquei 30 dias sem beber cerveja e me sinto ótimo" },
  { id: "d4", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "anjo", kind: "vitoria", text: "Estudei 2 horas e guardei dinheiro para a reserva" }
];

describe("diário do tribunal — salvar (Fase 15b)", () => {
  it("guarda a anotação com data, persona e tipo", () => {
    const result = tribunalDiaryAdd([], { text: "  Na festa senti vontade, mas saí mais cedo. ", persona: "anjo", kind: "vitoria", date: "2026-12-08" }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.text).toBe("Na festa senti vontade, mas saí mais cedo.");
    expect(result.entry.persona).toBe("anjo");
    expect(result.entry.kind).toBe("vitoria");
    expect(result.entry.date).toBe("2026-12-08");
    expect(result.entry.id.startsWith("diario-")).toBe(true);
    expect(result.entries).toHaveLength(1);
  });

  it("anotação vazia não vale, e persona ou tipo inválido vira o padrão", () => {
    expect(tribunalDiaryAdd([], { text: "   ", persona: "anjo", kind: "vitoria" }, "2026-12-08")).toEqual({ ok: false, error: "texto-vazio" });
    const result = tribunalDiaryAdd([], { text: "Estudei hoje.", persona: "fantasma", kind: "nada", date: "não-é-data" }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.persona).toBe("todas");
    expect(result.entry.kind).toBe("outro");
    expect(result.entry.date).toBe("2026-12-08");
  });

  it("cada persona tem seu lugar: diabo, anjo, juiz, psicólogo e consultor", () => {
    for (const persona of ["diabo", "anjo", "juiz", "psicologo", "consultor", "todas"]) {
      const result = tribunalDiaryAdd([], { text: "Anotação.", persona, kind: "outro", date: "2026-12-08" }, "2026-12-08");
      expect(result.entry.persona).toBe(persona);
    }
  });
});

describe("diário do tribunal — buscar por palavra-chave e data (Fase 15b)", () => {
  it("busca por palavra-chave acha as anotações, das mais novas para as mais antigas", () => {
    const found = tribunalDiarySearch(diary, "festa");
    expect(found.map((item) => item.id)).toEqual(["d2", "d1"]);
    expect(tribunalDiarySearch(diary, "cerveja").map((item) => item.id)).toEqual(["d3", "d2", "d1"]);
    expect(tribunalDiarySearch(diary, "reserva").map((item) => item.id)).toEqual(["d4"]);
  });

  it("busca por data acha só o dia, e busca vazia lista tudo", () => {
    expect(tribunalDiarySearch(diary, "2026-12-07").map((item) => item.id)).toEqual(["d3"]);
    expect(tribunalDiarySearch(diary, "2026-12-09")).toEqual([]);
    expect(tribunalDiarySearch(diary, "").map((item) => item.id)).toEqual(["d4", "d3", "d2", "d1"]);
    expect(tribunalDiarySearch(diary, "palavra-que-nao-existe")).toEqual([]);
  });

  it("o julgamento encontra as anotações relevantes para o caso", () => {
    const relevant = tribunalDiaryFindRelevant(diary, { type: "alcool", description: "Beber uma cerveja na festa" });
    expect(relevant.map((item) => item.id)).toEqual(["d1", "d3", "d2"]);
    expect(tribunalDiaryFindRelevant(diary, { type: "carro", description: "Comprar um livro de história" })).toEqual([]);
  });
});

describe("diário do tribunal — cada advogado cita o próprio histórico (Fase 15b/15c)", () => {
  it("o diabo cita as tentações que ele guardou, não as vitórias do anjo", () => {
    const result = tribunalDevilsAdvocate(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { pastCases: [], breaches: [], diary }
    );
    expect(result.text).toContain("Você mesmo me contou no dia 05/12/2026");
    expect(result.text).toContain("Na festa de ontem senti muita vontade de beber cerveja");
    expect(result.text).not.toContain("Fiquei 30 dias sem beber");
  });

  it("o anjo cita as vitórias e os motivos para resistir que ele guardou, não as tentações do diabo", () => {
    const devil = tribunalDevilsAdvocate({ type: "alcool", description: "Beber uma cerveja na festa" }, { pastCases: [], breaches: [], diary });
    const result = tribunalAngelDefense(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary },
      devil.points
    );
    expect(result.text).toContain("você escreveu para o anjo");
    expect(result.text).toContain("Fiquei 30 dias sem beber cerveja e me sinto ótimo");
    expect(result.text).not.toContain("Na festa de ontem senti muita vontade");
  });
});

describe("diário do tribunal — o psicólogo aponta o gatilho repetido (Fase 15b)", () => {
  const triggerDiary = [
    { id: "t1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa na casa do João, muita cerveja por perto" },
    { id: "t2", date: "2026-12-06", createdAt: "2026-12-06T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa de aniversário, cerveja na mesa o tempo todo" },
    { id: "t3", date: "2026-12-07", createdAt: "2026-12-07T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa no trabalho, todo mundo bebendo" }
  ];

  it("o resumo aponta a palavra de gatilho que se repetiu e quantas vezes", () => {
    const summary = tribunalDiaryTriggerSummary(triggerDiary);
    expect(summary.total).toBe(3);
    expect(summary.byKind).toEqual({ gatilho: 3 });
    expect(summary.topTrigger).toEqual({ word: "festa", count: 3 });
  });

  it("sem repetição não há padrão apontado", () => {
    expect(tribunalDiaryTriggerSummary([{ id: "s1", date: "2026-12-05", persona: "todas", kind: "gatilho", text: "Briga no trabalho me deixou tenso" }]).topTrigger).toBeNull();
    expect(tribunalDiaryTriggerSummary([])).toEqual({ total: 0, byKind: {}, topTrigger: null });
  });

  it("o voto do psicólogo na banca traz o padrão do diário", () => {
    const result = tribunalBenchJudge(
      { type: "saude", description: "Fazer uma caminhada longa hoje", criteria: { saude: 0, custo: 0, gatilho: 0, urgencia: 0 } },
      { ...carContext, diary: triggerDiary }
    );
    const psych = result.votes.find((vote) => vote.member === "psicologo");
    expect(psych.reason).toContain('No diário, "festa" apareceu 3 vezes como gatilho');
    expect(psych.reason).toContain("é um padrão, não um dia isolado");
  });
});

describe("diário do tribunal — funciona só local, sem Supabase (Fase 15b)", () => {
  it("o diário nasce vazio e viaja na mesma chave do Tribunal, sem migração nova", () => {
    expect(initialTribunalData().diary).toEqual([]);
    expect(app).toContain("sem migração nova");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
  });

  it("normaliza e preserva o diário, sem quebrar com dados antigos sem diário", () => {
    const data = normalizeTribunalData({ laws, cases: [], breaches: [], hearings: [], diary });
    expect(data.diary).toHaveLength(4);
    expect(data.diary[0].persona).toBe("diabo");
    expect(data.diary[2].persona).toBe("anjo");
    const legacy = normalizeTribunalData({ laws, cases: [{ id: "x", type: "carro", description: "Caso antigo", verdict: "negado" }], breaches: [], hearings: [] });
    expect(legacy.diary).toEqual([]);
    expect(legacy.cases[0].diaryCitations).toEqual([]);
  });

  it("persona inválida no diário salvo vira 'todas', sem perder a anotação", () => {
    const data = normalizeTribunalData({
      laws, cases: [], breaches: [], hearings: [],
      diary: [{ id: "d9", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "fantasma", kind: "vitoria", text: "Vitória antiga." }]
    });
    expect(data.diary[0].persona).toBe("todas");
    expect(data.diary[0].text).toBe("Vitória antiga.");
  });
});

describe("a página do diário (Fase 15b)", () => {
  it("o formulário do diário pede o texto, a data, a persona e o tipo, e tem busca", () => {
    expect(page).toContain('id="tribunal-diary-form"');
    expect(page).toContain('id="tribunal-diary-text"');
    expect(page).toContain('id="tribunal-diary-date"');
    expect(page).toContain('id="tribunal-diary-persona"');
    expect(page).toContain('value="anjo"');
    expect(page).toContain("Advogado anjo");
    expect(page).toContain('id="tribunal-diary-kind"');
    expect(page).toContain('id="tribunal-diary-search"');
    expect(page).toContain('id="tribunal-diary-search-button"');
    expect(page).toContain('id="tribunal-diary-list"');
    expect(page).toContain("DIÁRIO DO TRIBUNAL");
    expect(app).toContain("function submitTribunalDiary(");
    expect(app).toContain("function tribunalDiaryAdd(");
    expect(app).toContain("function tribunalDiarySearch(");
    expect(app).toContain("function tribunalDiaryTriggerSummary(");
  });

  it("a tela deixa claro que o diário sincroniza pelo login dele e que o Bem-estar não entra nele", () => {
    expect(page).toContain("tribunal_sync");
    expect(page).toContain("Os registros de Bem-estar continuam somente neste dispositivo e nunca entram no diário.");
    expect(page).toContain("o anjo guarda as vitórias e os motivos para resistir");
    expect(page).toContain("O diabo guarda as tentações");
  });
});
