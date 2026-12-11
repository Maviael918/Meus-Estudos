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
const situationLabelsSource = app.match(/const TRIBUNAL_REPORT_SITUATION_LABELS = \{[^}]+\};/)?.[0];
expect(situationLabelsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + situationLabelsSource + ";" +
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
  extractFunction(app, "tribunalAdvogadoAnalise") + ";" +
  extractFunction(app, "tribunalDiaryAdd") + ";" +
  extractFunction(app, "tribunalDiarySearch") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalBenchJudge, tribunalAdvogadoAnalise, tribunalDiaryAdd, tribunalDiarySearch, tribunalDiaryFindRelevant, tribunalDiaryTriggerSummary, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalBenchJudge, tribunalAdvogadoAnalise,
  tribunalDiaryAdd, tribunalDiarySearch,
  tribunalDiaryFindRelevant, tribunalDiaryTriggerSummary,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const carContext = { today: "2026-12-07", laws, carMonthSpentCents: 0, carMonthlyBudgetCents: 100000 };

const diary = [
  { id: "d1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "vontade", text: "Na festa de ontem senti muita vontade de beber cerveja" },
  { id: "d2", date: "2026-12-06", createdAt: "2026-12-06T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa de aniversário, cerveja na mesa o tempo todo" },
  { id: "d3", date: "2026-12-07", createdAt: "2026-12-07T20:00:00.000Z", persona: "todas", kind: "vitoria", text: "Fiquei 30 dias sem beber cerveja e me sinto ótimo" },
  { id: "d4", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "vitoria", text: "Estudei 2 horas e guardei dinheiro para a reserva" }
];

describe("diário do tribunal — salvar (Fase 15b)", () => {
  it("guarda a anotação com data, persona e tipo", () => {
    const result = tribunalDiaryAdd([], { text: "  Na festa senti vontade, mas saí mais cedo. ", persona: "juiz", kind: "vitoria", date: "2026-12-08" }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.text).toBe("Na festa senti vontade, mas saí mais cedo.");
    expect(result.entry.persona).toBe("juiz");
    expect(result.entry.kind).toBe("vitoria");
    expect(result.entry.date).toBe("2026-12-08");
    expect(result.entry.id.startsWith("diario-")).toBe(true);
    expect(result.entries).toHaveLength(1);
  });

  it("anotação vazia não vale, e persona ou tipo inválido vira o padrão", () => {
    expect(tribunalDiaryAdd([], { text: "   ", persona: "juiz", kind: "vitoria" }, "2026-12-08")).toEqual({ ok: false, error: "texto-vazio" });
    const result = tribunalDiaryAdd([], { text: "Estudei hoje.", persona: "fantasma", kind: "nada", date: "não-é-data" }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.persona).toBe("todas");
    expect(result.entry.kind).toBe("outro");
    expect(result.entry.date).toBe("2026-12-08");
  });

  it("cada destinatário tem seu lugar: juiz, psicólogo, consultor e o Tribunal", () => {
    for (const persona of ["juiz", "psicologo", "consultor", "todas"]) {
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

describe("diário do tribunal — o Advogado cita os relatos (Fase 15b/20)", () => {
  it("o Advogado cita os relatos por data e resultado, com a última vitória", () => {
    const reports = [
      { id: "r1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "relato", text: "Na festa de ontem senti muita vontade de beber cerveja", postSituation: true, situation: "festa", outcome: "cedi", temptationSaid: "Só uma", resolveSaid: "", caseId: "", where: "" },
      { id: "r2", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "relato", text: "Fiquei 30 dias sem beber cerveja e me sinto ótimo", postSituation: true, situation: "festa", outcome: "resisti", temptationSaid: "", resolveSaid: "Lembrei da lei", caseId: "", where: "" }
    ];
    const result = tribunalAdvogadoAnalise(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary: reports }
    );
    expect(result.citations.map((item) => item.entryId)).toEqual(["r2", "r1"]);
    expect(result.lastVictory.date).toBe("2026-12-08");
    expect(result.text).toContain("08/12/2026");
    expect(result.text).toContain("Fiquei 30 dias sem beber cerveja e me sinto ótimo");
    expect(result.text).not.toContain("Só uma");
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
    expect(data.diary[0].persona).toBe("todas");
    expect(data.diary[2].persona).toBe("todas");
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
  it("o formulário do diário saiu da tela (Fase 23) — a lógica do diário continua", () => {
    expect(page).not.toContain('id="tribunal-diary-form"');
    expect(page).not.toContain('id="tribunal-diary-text"');
    expect(page).not.toContain('id="tribunal-diary-date"');
    expect(page).not.toContain('id="tribunal-diary-persona"');
    expect(page).not.toContain('id="tribunal-diary-kind"');
    expect(page).not.toContain('id="tribunal-diary-search"');
    expect(page).not.toContain('id="tribunal-diary-search-button"');
    expect(page).not.toContain('id="tribunal-diary-list"');
    expect(page).not.toContain("DIÁRIO DO TRIBUNAL");
    expect(app).toContain("function submitTribunalDiary(");
    expect(app).toContain("function tribunalDiaryAdd(");
    expect(app).toContain("function tribunalDiarySearch(");
    expect(app).toContain("function tribunalDiaryTriggerSummary(");
  });

  it("o diário continua sincronizando pelo login, sem expor o Bem-estar (Fase 23)", () => {
    expect(page).toContain('id="tribunal-sync-status"');
    expect(page).not.toContain("tribunal_sync");
    expect(page).not.toContain("Os registros de Bem-estar continuam somente neste dispositivo e nunca entram no diário.");
    expect(page).not.toContain("O Advogado usa o diário na hora de julgar");
    expect(page).not.toContain("O Advogado cita o relato depois");
    expect(app).toContain("tribunal_sync");
  });
});
