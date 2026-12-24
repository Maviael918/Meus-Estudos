import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal-veredito.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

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
const ranksSource = app.match(/const TRIBUNAL_VEREDITO_RANKS = \[[\s\S]*?\];/)?.[0];
expect(ranksSource).toBeTruthy();
const xpSource = app.match(/const TRIBUNAL_VEREDITO_XP = \{[^}]+\};/)?.[0];
expect(xpSource).toBeTruthy();
const coinsSource = app.match(/const TRIBUNAL_VEREDITO_COINS = \{[^}]+\};/)?.[0];
expect(coinsSource).toBeTruthy();
const dailyXpSource = app.match(/const TRIBUNAL_VEREDITO_DAILY_BONUS_XP = \d+;/)?.[0];
expect(dailyXpSource).toBeTruthy();
const dailyCoinsSource = app.match(/const TRIBUNAL_VEREDITO_DAILY_BONUS_COINS = \d+;/)?.[0];
expect(dailyCoinsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + situationLabelsSource + ";" +
  ranksSource + ";" + xpSource + ";" + coinsSource + ";" + dailyXpSource + ";" + dailyCoinsSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalTypeLabel") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "tribunalAdvogadoAnalise") + ";" +
  extractFunction(app, "tribunalVereditoDefault") + ";" +
  extractFunction(app, "tribunalVereditoClean") + ";" +
  extractFunction(app, "tribunalVereditoRank") + ";" +
  extractFunction(app, "tribunalVereditoEndingLabel") + ";" +
  extractFunction(app, "tribunalVereditoCredibility") + ";" +
  extractFunction(app, "tribunalVereditoDayOfYear") + ";" +
  extractFunction(app, "tribunalVereditoYesterday") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalPendingHearing") + ";" +
  extractFunction(app, "tribunalHasPendingHearing") + ";" +
  extractFunction(app, "tribunalIsArchived") + ";" +
  extractFunction(app, "tribunalVereditoDailyCase") + ";" +
  extractFunction(app, "tribunalVereditoIsDailyDone") + ";" +
  extractFunction(app, "tribunalVereditoEvidenceForCase") + ";" +
  extractFunction(app, "tribunalVereditoProtestoEvidenceId") + ";" +
  extractFunction(app, "tribunalVereditoBuildDrama") + ";" +
  extractFunction(app, "tribunalVereditoScorePlay") + ";" +
  extractFunction(app, "tribunalVereditoApplyEnding") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalVereditoDefault, tribunalVereditoClean, tribunalVereditoRank, tribunalVereditoEndingLabel, tribunalVereditoCredibility, tribunalVereditoDayOfYear, tribunalVereditoYesterday, tribunalVereditoDailyCase, tribunalVereditoIsDailyDone, tribunalVereditoEvidenceForCase, tribunalVereditoProtestoEvidenceId, tribunalVereditoBuildDrama, tribunalVereditoScorePlay, tribunalVereditoApplyEnding, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalVereditoDefault, tribunalVereditoClean, tribunalVereditoRank,
  tribunalVereditoEndingLabel, tribunalVereditoCredibility, tribunalVereditoDayOfYear,
  tribunalVereditoYesterday, tribunalVereditoDailyCase, tribunalVereditoIsDailyDone,
  tribunalVereditoEvidenceForCase, tribunalVereditoProtestoEvidenceId,
  tribunalVereditoBuildDrama, tribunalVereditoScorePlay, tribunalVereditoApplyEnding,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = [{ id: "lei-alcool-zero-1ano", title: "Lei do álcool zero — 1 ano", text: "Álcool zero, de qualquer tipo.", reason: "Decisão com a cabeça fria.", startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null, history: [] }];
const TODAY = "2026-12-10";

const diary = [
  { id: "h1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "historia", forAdvogado: true, situation: "festa", text: "Na festa de sábado, todo mundo estava bebendo e eu fiquei com vontade forte, mas saí mais cedo.", caseId: "caso-1" },
  { id: "r1", date: "2026-12-09", createdAt: "2026-12-09T20:00:00.000Z", persona: "todas", kind: "relato", postSituation: true, situation: "festa", outcome: "resisti", text: "Festa, resisti e fui embora cedo", temptationSaid: "Só uma", resolveSaid: "Lembrei da lei", caseId: "caso-1", where: "" },
  { id: "g1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "gatilho", text: "Festa de aniversário, cerveja na mesa" },
  { id: "g2", date: "2026-12-06", createdAt: "2026-12-06T20:00:00.000Z", persona: "todas", kind: "vontade", text: "Festa no fim de semana, vontade de cerveja" }
];
const caso = {
  id: "caso-1", type: "alcool", description: "Beber uma cerveja na festa",
  amountCents: null, verdict: "negado", reason: "Negado pela lei do álcool zero.",
  createdAt: "2026-12-08T20:00:00.000Z", voteDate: "2026-12-12",
  archived: false, archivedAt: "", instance: 1, instances: [], transitoEmJulgado: false
};

describe("Tribunal estilo Veredito — a prova sai dos registros de verdade (Fase 26)", () => {
  it("a prova traz a história, a última vitória, a lei e o padrão do diário", () => {
    const evidence = tribunalVereditoEvidenceForCase(caso, { diary, laws, today: TODAY });
    expect(evidence.map((item) => item.id)).toEqual(["historia", "vitoria", "lei", "padrao"]);
    expect(evidence[0].text).toContain("saí mais cedo");
    expect(evidence[1].text).toContain("09/12/2026");
    expect(evidence[2].text).toContain("Álcool zero");
    expect(evidence[3].text).toContain("festa");
  });

  it("sem registros, a prova é a história — e o jogo avisa que contar a história fortalece a defesa", () => {
    const evidence = tribunalVereditoEvidenceForCase(caso, { diary: [], laws: [], today: TODAY });
    expect(evidence).toHaveLength(1);
    expect(evidence[0].id).toBe("historia");
    expect(evidence[0].text).toContain("conte a sua história");
  });

  it("o PROTESTO! acerta com a última vitória; sem vitória, vale a história", () => {
    const evidence = tribunalVereditoEvidenceForCase(caso, { diary, laws, today: TODAY });
    expect(tribunalVereditoProtestoEvidenceId(evidence)).toBe("vitoria");
    const noVictory = tribunalVereditoEvidenceForCase(caso, { diary: diary.filter((item) => item.kind !== "relato"), laws, today: TODAY });
    expect(tribunalVereditoProtestoEvidenceId(noVictory)).toBe("historia");
    expect(tribunalVereditoProtestoEvidenceId([])).toBe("");
  });

  it("o drama tem as 4 cenas: história, prova, audiência com 3 perguntas e PROTESTO!", () => {
    const drama = tribunalVereditoBuildDrama(caso, { diary, laws, today: TODAY });
    expect(drama.caseId).toBe("caso-1");
    expect(drama.title).toContain("Beber uma cerveja na festa");
    expect(drama.story).toContain("saí mais cedo");
    expect(drama.evidence).toHaveLength(4);
    expect(drama.questions).toHaveLength(3);
    expect(drama.questions.map((item) => item.correct)).toEqual(["b", "a", "c"]);
    expect(drama.questions[0].options).toHaveLength(3);
    expect(drama.questions[1].options[0].text).toContain("Álcool zero");
    expect(drama.questions[2].options[2].text).toContain("09/12/2026");
    expect(drama.protesto.statement).toContain("nunca resistiu");
    expect(drama.protesto.correctEvidenceId).toBe("vitoria");
  });
});

describe("Tribunal estilo Veredito — três desfechos e carreira (Fase 26)", () => {
  it("4 acertos é vitória total com 3 estrelas; 3 e 2 são vitória parcial; 0 e 1 são derrota", () => {
    expect(tribunalVereditoScorePlay({ interrogationCorrect: 3, protestoCorrect: true })).toMatchObject({ correct: 4, total: 4, ending: "total", stars: 3, xp: 100, coins: 30, credibility: 100 });
    expect(tribunalVereditoScorePlay({ interrogationCorrect: 2, protestoCorrect: true })).toMatchObject({ correct: 3, ending: "parcial", stars: 2, xp: 50, coins: 15, credibility: 75 });
    expect(tribunalVereditoScorePlay({ interrogationCorrect: 2, protestoCorrect: false })).toMatchObject({ correct: 2, ending: "parcial", stars: 1, xp: 50, coins: 15, credibility: 50 });
    expect(tribunalVereditoScorePlay({ interrogationCorrect: 1, protestoCorrect: false })).toMatchObject({ correct: 1, ending: "derrota", stars: 0, xp: 20, coins: 5, credibility: 25 });
    expect(tribunalVereditoScorePlay({ interrogationCorrect: 0, protestoCorrect: false })).toMatchObject({ correct: 0, ending: "derrota", stars: 0, credibility: 0 });
    expect(tribunalVereditoScorePlay({})).toMatchObject({ correct: 0, ending: "derrota" });
  });

  it("os rótulos dos três desfechos", () => {
    expect(tribunalVereditoEndingLabel("total")).toBe("Vitória total");
    expect(tribunalVereditoEndingLabel("parcial")).toBe("Vitória parcial");
    expect(tribunalVereditoEndingLabel("derrota")).toBe("Derrota");
  });

  it("a carreira vai de Estagiário a Lenda da Justiça com as vitórias totais", () => {
    expect(tribunalVereditoRank(0)).toMatchObject({ name: "Estagiário", level: 0, nextName: "Advogado Júnior", victoriesToNext: 3, maxed: false });
    expect(tribunalVereditoRank(2)).toMatchObject({ name: "Estagiário", victoriesToNext: 1 });
    expect(tribunalVereditoRank(3)).toMatchObject({ name: "Advogado Júnior", nextName: "Advogado Pleno", victoriesToNext: 4 });
    expect(tribunalVereditoRank(7)).toMatchObject({ name: "Advogado Pleno", nextName: "Lenda da Justiça", victoriesToNext: 8 });
    expect(tribunalVereditoRank(15)).toMatchObject({ name: "Lenda da Justiça", maxed: true, victoriesToNext: 0 });
    expect(tribunalVereditoRank(20)).toMatchObject({ name: "Lenda da Justiça", maxed: true });
    expect(tribunalVereditoRank(-1)).toMatchObject({ name: "Estagiário", victories: 0 });
  });

  it("a derrota soma XP e conta o caso, mas não soma vitória nem tira nada", () => {
    const next = tribunalVereditoApplyEnding(tribunalVereditoDefault(), { ending: "derrota", xp: 20, coins: 5, stars: 0 }, { today: TODAY });
    expect(next).toMatchObject({ xp: 20, coins: 5, casesPlayed: 1, defeats: 1, totalVictories: 0, stars: 0, streak: 0 });
  });
});

describe("Tribunal estilo Veredito — caso do dia e sequência (Fase 26)", () => {
  it("o dia do ano e o dia anterior", () => {
    expect(tribunalVereditoDayOfYear("2026-01-01")).toBe(0);
    expect(tribunalVereditoDayOfYear("2026-12-10")).toBe(343);
    expect(tribunalVereditoDayOfYear("2026-12-31")).toBe(364);
    expect(tribunalVereditoDayOfYear("não-data")).toBe(0);
    expect(tribunalVereditoYesterday("2026-12-10")).toBe("2026-12-09");
    expect(tribunalVereditoYesterday("2026-01-01")).toBe("2025-12-31");
  });

  it("o caso do dia gira entre os casos em andamento e ignora os arquivados", () => {
    const casoB = { ...caso, id: "caso-2", description: "Comprar um curso", createdAt: "2026-12-09T20:00:00.000Z" };
    const archived = { ...caso, id: "caso-3", archived: true, createdAt: "2026-12-07T20:00:00.000Z" };
    expect(tribunalVereditoDailyCase([caso, casoB, archived], "2026-12-10").id).toBe("caso-2");
    expect(tribunalVereditoDailyCase([caso, casoB, archived], "2026-12-11").id).toBe("caso-1");
    expect(tribunalVereditoDailyCase([caso, casoB, archived], "2026-12-10").id).toBe("caso-2");
    expect(tribunalVereditoDailyCase([], "2026-12-10")).toBeNull();
    expect(tribunalVereditoDailyCase([archived], "2026-12-10")).toBeNull();
  });

  it("o caso do dia dá bônus e alimenta a sequência; pular um dia zera a sequência sem tirar XP", () => {
    const total = { ending: "total", xp: 100, coins: 30, stars: 3 };
    const first = tribunalVereditoApplyEnding(tribunalVereditoDefault(), total, { isDaily: true, today: "2026-12-10" });
    expect(first).toMatchObject({ xp: 150, coins: 50, streak: 1, lastDailyDate: "2026-12-10", casesPlayed: 1, totalVictories: 1, stars: 3 });
    expect(tribunalVereditoIsDailyDone(first, "2026-12-10")).toBe(true);
    expect(tribunalVereditoIsDailyDone(first, "2026-12-11")).toBe(false);
    const second = tribunalVereditoApplyEnding(first, total, { isDaily: true, today: "2026-12-11" });
    expect(second.streak).toBe(2);
    expect(second.lastDailyDate).toBe("2026-12-11");
    const gap = tribunalVereditoApplyEnding(first, total, { isDaily: true, today: "2026-12-13" });
    expect(gap.streak).toBe(1);
    expect(gap.xp).toBe(300);
    const sameDay = tribunalVereditoApplyEnding(first, total, { isDaily: true, today: "2026-12-10" });
    expect(sameDay.streak).toBe(1);
    expect(sameDay.lastDailyDate).toBe("2026-12-10");
    const casual = tribunalVereditoApplyEnding(first, total, { today: "2026-12-11" });
    expect(casual.streak).toBe(1);
    expect(casual.xp).toBe(250);
    expect(casual.lastDailyDate).toBe("2026-12-10");
  });
});

describe("Tribunal estilo Veredito — o estado novo vive na mesma chave, sem migração (Fase 26)", () => {
  it("o estado novo nasce com o Veredito zerado", () => {
    const data = initialTribunalData();
    expect(data.veredito).toEqual(tribunalVereditoDefault());
    expect(data.veredito).toEqual({ xp: 0, coins: 0, streak: 0, lastDailyDate: "", casesPlayed: 0, totalVictories: 0, partialVictories: 0, defeats: 0, stars: 0 });
    expect(data).not.toHaveProperty("duel");
    expect(data).not.toHaveProperty("game");
  });

  it("estado antigo sem Veredito normaliza sem perder casos, diário e audiências", () => {
    const old = { laws, cases: [caso], hearings: [], diary };
    const data = normalizeTribunalData(old);
    expect(data.veredito).toEqual(tribunalVereditoDefault());
    expect(data.cases).toHaveLength(1);
    expect(data.cases[0].description).toBe("Beber uma cerveja na festa");
    expect(data.diary).toHaveLength(4);
  });

  it("valores estranhos no Veredito são limpos, sem quebrar", () => {
    const data = normalizeTribunalData({ laws, cases: [], diary: [], veredito: { xp: -5, coins: "muito", streak: 2.5, lastDailyDate: "ontem", casesPlayed: 3, totalVictories: 1, partialVictories: 0, defeats: 0, stars: 2 } });
    expect(data.veredito).toEqual({ xp: 0, coins: 0, streak: 0, lastDailyDate: "", casesPlayed: 3, totalVictories: 1, partialVictories: 0, defeats: 0, stars: 2 });
    expect(tribunalVereditoClean(null)).toEqual(tribunalVereditoDefault());
  });

  it("a credibilidade é a fração de contradições encontradas", () => {
    expect(tribunalVereditoCredibility(4, 4)).toBe(100);
    expect(tribunalVereditoCredibility(3, 4)).toBe(75);
    expect(tribunalVereditoCredibility(0, 4)).toBe(0);
    expect(tribunalVereditoCredibility(1, 0)).toBe(0);
  });
});

describe("Tribunal estilo Veredito — a tela e os retratos (Fase 26)", () => {
  it("o bloco do Veredito fica no Tribunal como div, sem virar um bloco panel a mais", () => {
    const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));
    expect(tribunalSection).toContain('id="tribunal-veredito"');
    expect(tribunalSection).toContain('id="tribunal-veredito-career"');
    expect(tribunalSection).toContain('id="tribunal-veredito-daily"');
    expect(tribunalSection).toContain('id="tribunal-veredito-case-select"');
    expect(tribunalSection).toContain('id="tribunal-veredito-play"');
    expect(tribunalSection).toContain('id="tribunal-veredito-stage"');
    expect(tribunalSection).toContain("Caso do dia");
    expect(tribunalSection).toContain("Jogar o caso");
    expect(tribunalSection).toContain("não tira ponto por descansar");
    // Quatro blocos panel: leis, causas, audiências (Fase 29) e Advogado —
    // o Veredito continua sendo um div, não um quinto bloco.
    expect(tribunalSection.match(/<section class="panel/g)?.length).toBe(12); // Fase 91: + Corte Maior; Fase 69: + Minha história; Fase 52: + Presidente; Fase 65: + Ministério; Fase 66: + Pauta do dia e Precedentes; Fase 67: + Sentenças
    expect(page).toContain('<link rel="stylesheet" href="tribunal-veredito.css">');
  });

  it("o drama tem PROTESTO!, barra de credibilidade, selo NOVA PROVA e os três retratos", () => {
    expect(app).toContain('textContent = "PROTESTO!"');
    expect(app).toContain("veredito-protesto");
    expect(app).toContain("veredito-credibility");
    expect(app).toContain("Credibilidade da testemunha");
    expect(app).toContain('textContent = "NOVA PROVA"');
    expect(app).toContain("tribunal-veredito-juiz.webp");
    expect(app).toContain("tribunal-veredito-advogado.webp");
    expect(app).toContain("tribunal-veredito-testemunha.webp");
    expect(app).toContain("function tribunalVereditoStart(");
    expect(app).toContain("function renderTribunalVeredito(");
    expect(app).toContain('textContent = "▶ Jogar o caso"');
    expect(app).toContain("tribunalVereditoDailyCase(tribunalData.cases, today, tribunalData.hearings)");
  });

  it("os três retratos existem, são webp pequenos e otimizados", () => {
    for (const file of ["tribunal-veredito-juiz.webp", "tribunal-veredito-advogado.webp", "tribunal-veredito-testemunha.webp"]) {
      const path = new URL(`../${file}`, import.meta.url);
      expect(existsSync(path)).toBe(true);
      const buffer = readFileSync(path);
      expect(buffer.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(buffer.subarray(8, 12).toString("ascii")).toBe("WEBP");
      expect(statSync(path).size).toBeLessThan(100 * 1024);
    }
  });

  it("o tema é azul-marinho escuro + dourado, com estrela vermelha, sem voz e sem anjo ou diabo", () => {
    expect(css).toContain("#0b1122");
    expect(css).toContain("#c9a227");
    expect(css).toContain(".veredito-dialogue");
    expect(css).toContain(".veredito-speaker");
    expect(css).toContain(".veredito-credibility-fill");
    expect(css).toContain(".veredito-protesto");
    expect(css).toContain("clip-path: polygon(");
    expect(css).toContain(".veredito-seal");
    expect(css).toContain(".veredito-stars");
    expect(css).toContain("min-height: 48px");
    expect(css.toLowerCase()).not.toContain("speechsynthesis");
    expect(css.toLowerCase()).not.toContain("diabo");
    expect(css.toLowerCase()).not.toContain("anjo");
    expect(app).not.toContain("speechSynthesis");
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
  });

  it("a cena 3D saiu do Tribunal (Fase 43) e o service worker guarda os arquivos novos", () => {
    expect(page).not.toContain('id="tribunal-icons-3d"');
    expect(app).not.toContain("tribunal3dEnsureStarted");
    expect(sw).toContain('"./tribunal-veredito.css"');
    expect(sw).toContain('"./tribunal-veredito-juiz.webp"');
    expect(sw).toContain('"./tribunal-veredito-advogado.webp"');
    expect(sw).toContain('"./tribunal-veredito-testemunha.webp"');
    expect(sw).toContain("meus-estudos-v86");
  });
});
