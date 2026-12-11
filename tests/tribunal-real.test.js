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

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const situationLabelsSource = app.match(/const TRIBUNAL_REPORT_SITUATION_LABELS = \{[^}]+\};/)?.[0];
expect(situationLabelsSource).toBeTruthy();
const outcomeLabelsSource = app.match(/const TRIBUNAL_REPORT_OUTCOME_LABELS = \{[^}]+\};/)?.[0];
expect(outcomeLabelsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + situationLabelsSource + ";" + outcomeLabelsSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalDiaryAdd") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "tribunalReportAdd") + ";" +
  extractFunction(app, "tribunalAdvogadoAnalise") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalAdvogadoAnalise, tribunalDiaryAdd, tribunalReportAdd, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalAdvogadoAnalise, tribunalDiaryAdd,
  tribunalReportAdd, initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();

const diary = [
  { id: "r1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa na casa do João, cerveja na mesa o tempo todo", postSituation: true, situation: "festa", outcome: "cedi", temptationSaid: "Só uma, ninguém vai saber", resolveSaid: "", caseId: "", where: "Casa do João" },
  { id: "r2", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa de aniversário, saí mais cedo e não bebi", postSituation: true, situation: "festa", outcome: "resisti", temptationSaid: "", resolveSaid: "Lembrei dos 30 dias sem beber", caseId: "", where: "" },
  { id: "d1", date: "2026-12-06", createdAt: "2026-12-06T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa de aniversário, cerveja na mesa o tempo todo" },
  { id: "d2", date: "2026-12-07", createdAt: "2026-12-07T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa no trabalho, todo mundo bebendo" }
];

describe("Tribunal real — o jogo saiu (Fase 20)", () => {
  it("não há mais motor Phaser: nem CDN, nem cena, nem canvas de batalha", () => {
    expect(app).not.toContain("phaser");
    expect(app).not.toContain("Phaser");
    expect(app).not.toContain("cdn.jsdelivr.net");
    expect(app).not.toContain("ArenaScene");
    expect(app).not.toContain("tribunal-battle-canvas");
    expect(page).not.toContain("tribunal-battle-canvas");
    expect(page).not.toContain("Batalha da arena");
    expect(page).not.toContain("motor Phaser");
    expect(css).not.toContain("tribunal-battle");
  });

  it("não há mais batalha, loja, moedas, XP, fases, chefes nem missões no Tribunal", () => {
    for (const name of [
      "tribunalBattle", "TRIBUNAL_BATTLE", "tribunalRpgMissions",
      "tribunalDuelWinner", "tribunalDuelStrength", "tribunalDuelInitial",
      "tribunalBattleGameInitial", "tribunalBattleXpLevel", "tribunalBattleStage"
    ]) expect(app).not.toContain(name);
    expect(app).not.toContain("Escudo da calma");
    expect(app).not.toContain("Poção de foco");
    expect(app).not.toContain("Chefe: a maior tentação");
    expect(page).not.toContain("tribunal-rpg");
    expect(page).not.toContain("tribunal-battle");
    expect(page).not.toContain("Missões da arena");
    expect(page).not.toContain("Missões de hoje");
    expect(page).not.toContain("Arena");
    expect(css).not.toContain("tribunal-rpg");
    expect(css).not.toContain("tribunal-battle");
  });

  it("não há mais personagens: nem vozes opostas, nem duelo, nem barra de força, nem nível", () => {
    for (const name of [
      "tribunalDevilPoints", "tribunalDevilsAdvocate", "tribunalAngelDefense",
      "tribunalDuelGreeting", "tribunalDuelTap", "tribunalDuelChoose",
      "tribunalDuelRender", "tribunalDuelGreetOnce", "tribunalShowDuel",
      "showTribunalAdvogados", "TRIBUNAL_DUEL_GREETINGS"
    ]) expect(app).not.toContain(name);
    for (const text of ["😈", "😇", "Advogado do diabo", "Advogado anjo", "O DUELO", "O duelo", "Nível do Anjo", "Chamar o anjo", "Ouvir os dois advogados"]) {
      expect(app).not.toContain(text);
      expect(page).not.toContain(text);
      expect(css).not.toContain(text);
    }
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
    expect(page.toLowerCase()).not.toContain("diabo");
    expect(page.toLowerCase()).not.toContain("anjo");
    expect(css.toLowerCase()).not.toContain("diabo");
    expect(css.toLowerCase()).not.toContain("anjo");
    expect(page).not.toContain('id="tribunal-duel"');
    expect(page).not.toContain('id="tribunal-verdict-devil"');
    expect(page).not.toContain('id="tribunal-verdict-angel"');
    expect(page).not.toContain('id="tribunal-advogados"');
    expect(css).not.toContain("tribunal-duel");
    expect(css).not.toContain("tribunal-devil");
    expect(css).not.toContain("tribunal-angel");
  });

  it("não há voz falada no Tribunal", () => {
    expect(app).not.toContain("speechSynthesis");
  });
});

describe("Tribunal real — um só Advogado (Fase 20)", () => {
  it("o Advogado existe e a página mostra só o painel dele, sem atalhos (Fase 23)", () => {
    expect(app).toContain("function tribunalAdvogadoAnalise(");
    expect(app).toContain("function showTribunalAdvogado(");
    expect(page).toContain('id="tribunal-advogado-title"');
    expect(page).toContain("O Advogado");
    expect(page).toContain('id="tribunal-advogado-analysis"');
    expect(page).not.toContain('id="tribunal-advogado-report-button"');
    expect(page).not.toContain('id="tribunal-advogado-case-button"');
    expect(page).not.toContain('id="tribunal-advogado"');
    expect(page).not.toContain("Ouvir o Advogado");
    expect(page).not.toContain('id="tribunal-verdict-advogado"');
    expect(page).not.toContain("O Advogado aconselha com base nos seus registros");
    expect(app).toContain("function renderTribunal()");
    expect(app).toContain('byId("tribunal-advogado-analysis")');
    expect(css).toContain(".tribunal-advogado");
    expect(css).toContain(".tribunal-advogado-analysis");
  });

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
    expect(result.citations).toHaveLength(2);
    expect(result.citations[0]).toEqual({ entryId: "r2", date: "2026-12-08", outcome: "resisti", situation: "festa", text: "Festa de aniversário, saí mais cedo e não bebi" });
    expect(result.citations[1]).toMatchObject({ entryId: "r1", date: "2026-12-05", outcome: "cedi" });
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

  it("a análise é sóbria: sem tentação, sem personagens e sem inventar padrão", () => {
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
    const empty = tribunalAdvogadoAnalise(
      { type: "carro", description: "Trocar os pneus" },
      { today: "2026-12-07", laws, diary: [] }
    );
    expect(empty.patterns.reports).toBe(0);
    expect(empty.lastVictory).toBeNull();
    expect(empty.text).toContain("Ainda não há relatos pós-situação registrados");
  });

  it("o relato continua com os campos novos, sem os nomes antigos", () => {
    const result = tribunalReportAdd([], {
      situation: "festa", outcome: "resisti",
      what: "Festa na casa do João", where: "Casa do João",
      temptationSaid: "A vontade veio forte", resolveSaid: "Saí mais cedo",
      date: "2026-12-08"
    }, "2026-12-08");
    expect(result.ok).toBe(true);
    expect(result.entry.temptationSaid).toBe("A vontade veio forte");
    expect(result.entry.resolveSaid).toBe("Saí mais cedo");
    expect(result.entry).not.toHaveProperty("devilSaid");
    expect(result.entry).not.toHaveProperty("angelSaid");
    expect(page).not.toContain('id="tribunal-report-temptation"');
    expect(page).not.toContain('id="tribunal-report-resolve"');
    expect(page).not.toContain("O que a tentação dizia");
    expect(page).not.toContain("O que você pensou para resistir");
    expect(page).not.toContain('id="tribunal-report-devil"');
    expect(page).not.toContain('id="tribunal-report-angel"');
  });
});

describe("Tribunal real — os dados antigos sobrevivem (Fase 20)", () => {
  it("o estado novo nasce sem jogo nem duelo", () => {
    const data = initialTribunalData();
    expect(data).not.toHaveProperty("duel");
    expect(data).not.toHaveProperty("game");
    expect(data.laws).toHaveLength(1);
    expect(data.diary).toEqual([]);
    expect(data.cases).toEqual([]);
  });

  it("estado antigo com jogo, duelo e vozes normaliza sem quebrar, e o diário, os relatos e os casos sobrevivem", () => {
    const old = {
      laws,
      cases: [{
        id: "caso-1", type: "alcool", description: "Beber uma cerveja na festa", verdict: "negado", reason: "Negado.",
        devilTemptation: "Só uma — uma cerveja não é nada.",
        angelDefense: "“Só uma” já foi o começo das outras vezes."
      }],
      breaches: [],
      hearings: [],
      diary: [
        { id: "d1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "diabo", kind: "vontade", text: "Vontade forte na festa" },
        { id: "r1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "anjo", kind: "relato", text: "Festa, resisti", postSituation: true, situation: "festa", outcome: "resisti", devilSaid: "Só uma, ninguém vai saber", angelSaid: "Lembrei da lei", caseId: "", where: "" }
      ],
      duel: { resisted: 5, ceded: 3, greetedDate: "2026-12-08" },
      game: { coins: 100, xp: 250, stage: 3, inventory: { escudo: 1, pocao: 2 }, missionsClaimed: {}, battlesWon: 4, battlesLost: 1, lastBattle: { stage: 2, result: "vitoria", date: "2026-12-08", rewardCoins: 20, rewardXp: 25 } }
    };
    const data = normalizeTribunalData(old);
    expect(data).not.toHaveProperty("duel");
    expect(data).not.toHaveProperty("game");
    expect(data.cases).toHaveLength(1);
    expect(data.cases[0].description).toBe("Beber uma cerveja na festa");
    expect(data.cases[0].verdict).toBe("negado");
    expect(data.cases[0]).not.toHaveProperty("devilTemptation");
    expect(data.cases[0]).not.toHaveProperty("angelDefense");
    expect(data.diary).toHaveLength(2);
    expect(data.diary[0].persona).toBe("todas");
    expect(data.diary[0].text).toBe("Vontade forte na festa");
    expect(data.diary[1].kind).toBe("relato");
    expect(data.diary[1].outcome).toBe("resisti");
    expect(data.diary[1].temptationSaid).toBe("Só uma, ninguém vai saber");
    expect(data.diary[1].resolveSaid).toBe("Lembrei da lei");
  });

  it("o Tribunal sério continua: só leis, causas, audiências e Advogado na página (Fase 23 + Fase 29)", () => {
    expect(page).toContain('id="tribunal-laws-list"');
    expect(page).toContain('id="tribunal-history-list"');
    expect(page).toContain('id="tribunal-archive-list"');
    expect(page).toContain('id="tribunal-advogado-analysis"');
    expect(page).toContain('id="tribunal-story-form"');
    expect(page).not.toContain('id="tribunal-case-form"');
    // Fase 29 — só a pauta de audiências voltou; o resto continua fora.
    expect(page).toContain('id="tribunal-hearings-list"');
    expect(page).not.toContain('id="tribunal-weekly-review-list"');
    expect(page).not.toContain('id="tribunal-diary-list"');
    expect(page).not.toContain('id="tribunal-reports-list"');
    expect(page).not.toContain("Banca do Tribunal");
    expect(page).not.toContain("Relatar o que aconteceu");
    expect(app).toContain("Lei Seca");
    expect(app).toContain("function tribunalBenchJudge(");
    expect(app).toContain("function tribunalJuryVotes(");
    expect(app).toContain("function tribunalWeeklyReview(");
    expect(app).toContain("function tribunalDiaryAdd(");
    expect(app).toContain("function tribunalReportAdd(");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
  });
});
