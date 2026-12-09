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

function extractConstObject(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" +
  extractConstObject(app, "TRIBUNAL_DUEL_GREETINGS") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalDevilPoints") + ";" +
  extractFunction(app, "tribunalDevilsAdvocate") + ";" +
  extractFunction(app, "tribunalAngelDefense") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalDuelGreeting") + ";" +
  extractFunction(app, "tribunalDuelInitial") + ";" +
  extractFunction(app, "tribunalDuelInputType") + ";" +
  extractFunction(app, "tribunalDuelLatestDiary") + ";" +
  extractFunction(app, "tribunalDuelTap") + ";" +
  extractFunction(app, "tribunalDuelChoose") + ";" +
  extractFunction(app, "tribunalDuelStrength") + ";" +
  extractFunction(app, "tribunalBattleGameInitial") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalDuelGreeting, tribunalDuelInitial, tribunalDuelInputType, tribunalDuelLatestDiary, tribunalDuelTap, tribunalDuelChoose, tribunalDuelStrength, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalDuelGreeting, tribunalDuelInitial,
  tribunalDuelInputType, tribunalDuelLatestDiary, tribunalDuelTap,
  tribunalDuelChoose, tribunalDuelStrength,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const temptation = { id: "d1", date: "2026-12-07", persona: "diabo", kind: "vontade", text: "Na festa de ontem senti muita vontade de beber cerveja" };
const victory = { id: "d2", date: "2026-12-08", persona: "anjo", kind: "vitoria", text: "Fiquei 30 dias sem beber cerveja e me sinto ótimo" };
const baseContext = { pastCases: [], breaches: [], diary: [], laws, today: "2026-12-07" };

describe("toque no diabo — ele apresenta a tentação, com base no diário (Fase 18b)", () => {
  it("sem diário, o diabo tenta com os argumentos genéricos e a tentação vem marcada", () => {
    const result = tribunalDuelTap("diabo", baseContext);
    expect(result.ok).toBe(true);
    expect(result.persona).toBe("diabo");
    expect(result.role).toBe("tentacao");
    expect(result.basedOnDiary).toBe(false);
    expect(result.text).toContain("Advogado do diabo");
    expect(result.text).toContain("argumento a ser vencido, não recomendação");
    expect(result.text).toContain("Só dessa vez");
  });

  it("com uma tentação no diário, o diabo cita o que foi relatado", () => {
    const result = tribunalDuelTap("diabo", { ...baseContext, diary: [temptation] });
    expect(result.ok).toBe(true);
    expect(result.basedOnDiary).toBe(true);
    expect(result.text).toContain("Advogado do diabo");
    expect(result.text).toContain("Você mesmo me contou no dia 07/12/2026");
    expect(result.text).toContain("Na festa de ontem senti muita vontade de beber cerveja");
    expect(result.text).toContain("Só uma");
  });

  it("com descumprimentos, o diabo usa as quebras como tentação", () => {
    const result = tribunalDuelTap("diabo", { ...baseContext, diary: [temptation], breaches: [{ id: "b1" }, { id: "b2" }] });
    expect(result.text).toContain("Você já quebrou a lei 2 vezes");
  });

  it("o tipo do argumento sai do relato: álcool, carro, finanças ou outro", () => {
    expect(tribunalDuelInputType("Quero beber uma cerveja na festa")).toBe("alcool");
    expect(tribunalDuelInputType("Trocar os pneus do carro na oficina")).toBe("carro");
    expect(tribunalDuelInputType("Comprar um celular em 12 parcelas")).toBe("financas");
    expect(tribunalDuelInputType("")).toBe("outro");
    expect(tribunalDuelInputType("Só quero descansar hoje")).toBe("outro");
  });

  it("o último relato de tentação é o que vale, não um antigo", () => {
    const old = { id: "d0", date: "2026-12-01", persona: "diabo", kind: "vontade", text: "Vontade antiga de beber vinho no jantar" };
    expect(tribunalDuelLatestDiary([old, temptation], "diabo")).toBe(temptation);
    expect(tribunalDuelLatestDiary([temptation], "anjo")).toBeNull();
  });

  it("persona inválida não apresenta nada", () => {
    expect(tribunalDuelTap("juiz", baseContext)).toEqual({ ok: false, error: "persona-invalida" });
    expect(tribunalDuelTap("", baseContext)).toEqual({ ok: false, error: "persona-invalida" });
  });
});

describe("toque no anjo — ele rebate com a defesa (Fase 18b)", () => {
  it("sem diário, o anjo defende mesmo assim e rebate o diabo ponto a ponto", () => {
    const result = tribunalDuelTap("anjo", baseContext);
    expect(result.ok).toBe(true);
    expect(result.persona).toBe("anjo");
    expect(result.role).toBe("defesa");
    expect(result.basedOnDiary).toBe(false);
    expect(result.text).toContain("Advogado anjo");
    expect(result.text).toContain("rebate o diabo ponto a ponto");
    expect(result.text).toContain("Só dessa vez");
  });

  it("com uma vitória no diário, o anjo cita o motivo para resistir e a lei", () => {
    const result = tribunalDuelTap("anjo", { ...baseContext, diary: [victory] });
    expect(result.ok).toBe(true);
    expect(result.basedOnDiary).toBe(true);
    expect(result.text).toContain("Advogado anjo");
    expect(result.text).toContain("você escreveu para o anjo");
    expect(result.text).toContain("Fiquei 30 dias sem beber cerveja e me sinto ótimo");
    expect(result.text).toContain("Lei do álcool zero");
    expect(result.text).toContain("07/12/2027");
  });

  it("o último relato de vitória é o que vale", () => {
    const old = { id: "d0", date: "2026-12-01", persona: "anjo", kind: "vitoria", text: "Vitória antiga sem beber" };
    expect(tribunalDuelLatestDiary([old, victory], "anjo")).toBe(victory);
  });
});

describe("a escolha move a barra do duelo (Fase 18b)", () => {
  it("cada escolha soma exatamente 1 ao lado escolhido", () => {
    let duel = tribunalDuelInitial();
    expect(duel).toEqual({ resisted: 0, ceded: 0, greetedDate: "" });
    duel = tribunalDuelChoose(duel, "anjo").duel;
    expect(duel).toEqual({ resisted: 1, ceded: 0, greetedDate: "" });
    duel = tribunalDuelChoose(duel, "anjo").duel;
    expect(duel.resisted).toBe(2);
    duel = tribunalDuelChoose(duel, "diabo").duel;
    expect(duel).toEqual({ resisted: 2, ceded: 1, greetedDate: "" });
  });

  it("lado inválido não move nada e a data da saudação é preservada", () => {
    const duel = { resisted: 2, ceded: 1, greetedDate: "2026-12-09" };
    expect(tribunalDuelChoose(duel, "juiz")).toEqual({ ok: false, error: "lado-invalido" });
    expect(tribunalDuelChoose(duel, "")).toEqual({ ok: false, error: "lado-invalido" });
    expect(tribunalDuelChoose(duel, "anjo").duel.greetedDate).toBe("2026-12-09");
    expect(tribunalDuelChoose({}, "anjo").duel).toEqual({ resisted: 1, ceded: 0, greetedDate: "" });
  });
});

describe("a barra de força vem das escolhas e dos relatos reais (Fase 18b)", () => {
  it("sem nada registrado, o duelo começa empatado em 50% e o anjo é Aprendiz", () => {
    const strength = tribunalDuelStrength(initialTribunalData());
    expect(strength).toEqual(expect.objectContaining({ angel: 2, devil: 2, total: 4, angelPct: 50, devilPct: 50, resisted: 0, ceded: 0, angelLevel: 1, angelLevelTitle: "Aprendiz" }));
  });

  it("escolhas de resistir movem a barra para o anjo e sobem o nível", () => {
    const data = { ...initialTribunalData(), duel: { resisted: 3, ceded: 0, greetedDate: "" } };
    const strength = tribunalDuelStrength(data);
    expect(strength.angel).toBe(5);
    expect(strength.devil).toBe(2);
    expect(strength.angelPct).toBe(71);
    expect(strength.angelLevel).toBe(2);
    expect(strength.angelLevelTitle).toBe("Guardião");
  });

  it("escolhas de ceder movem a barra para o diabo", () => {
    const data = { ...initialTribunalData(), duel: { resisted: 0, ceded: 3, greetedDate: "" } };
    const strength = tribunalDuelStrength(data);
    expect(strength.angelPct).toBe(29);
    expect(strength.devilPct).toBe(71);
    expect(strength.angelLevel).toBe(1);
  });

  it("relatos reais pesam: vitórias e álcool negado para o anjo, deslize e descumprimento para o diabo", () => {
    const data = {
      ...initialTribunalData(),
      diary: [victory, { id: "d3", date: "2026-12-08", persona: "todas", kind: "vitoria", text: "Resisti na festa" }, { id: "d4", date: "2026-12-08", persona: "todas", kind: "deslize", text: "Bebi um gole" }],
      cases: [{ id: "c1", type: "alcool", verdict: "negado" }],
      breaches: [{ id: "b1" }]
    };
    const strength = tribunalDuelStrength(data);
    expect(strength.victories).toBe(2);
    expect(strength.slips).toBe(1);
    expect(strength.deniedAlcohol).toBe(1);
    expect(strength.breaches).toBe(1);
    expect(strength.angel).toBe(5);
    expect(strength.devil).toBe(4);
    expect(strength.angelPct).toBe(56);
  });

  it("só escolhas nunca zeram o diabo: a barra não chega a 100% sem relatos reais", () => {
    const data = { ...initialTribunalData(), duel: { resisted: 100, ceded: 0, greetedDate: "" } };
    const strength = tribunalDuelStrength(data);
    expect(strength.angelPct).toBeLessThan(100);
    expect(strength.devilPct).toBeGreaterThan(0);
  });

  it("o nível sobe com resistência real: 3, 6, 9 e 12 resistências", () => {
    const levelFor = (resisted) => tribunalDuelStrength({ ...initialTribunalData(), duel: { resisted, ceded: 0, greetedDate: "" } });
    expect(levelFor(0).angelLevelTitle).toBe("Aprendiz");
    expect(levelFor(3).angelLevelTitle).toBe("Guardião");
    expect(levelFor(6).angelLevelTitle).toBe("Sentinela");
    expect(levelFor(9).angelLevelTitle).toBe("Campeão");
    expect(levelFor(12).angelLevelTitle).toBe("Lenda");
  });
});

describe("saudação séria por horário, uma por dia (Fase 18b)", () => {
  it("manhã, tarde e noite têm linhas diferentes para o anjo e para o diabo", () => {
    const morning = tribunalDuelGreeting(8);
    const afternoon = tribunalDuelGreeting(14);
    const night = tribunalDuelGreeting(21);
    expect(morning.period).toBe("manha");
    expect(afternoon.period).toBe("tarde");
    expect(night.period).toBe("noite");
    for (const greeting of [morning, afternoon, night]) {
      expect(greeting.anjo.length).toBeGreaterThan(0);
      expect(greeting.diabo.length).toBeGreaterThan(0);
    }
    expect(new Set([morning.anjo, afternoon.anjo, night.anjo]).size).toBe(3);
    expect(new Set([morning.diabo, afternoon.diabo, night.diabo]).size).toBe(3);
  });

  it("as fronteiras de horário são 5h, 12h e 18h", () => {
    expect(tribunalDuelGreeting(4).period).toBe("noite");
    expect(tribunalDuelGreeting(5).period).toBe("manha");
    expect(tribunalDuelGreeting(11).period).toBe("manha");
    expect(tribunalDuelGreeting(12).period).toBe("tarde");
    expect(tribunalDuelGreeting(17).period).toBe("tarde");
    expect(tribunalDuelGreeting(18).period).toBe("noite");
    expect(tribunalDuelGreeting(23).period).toBe("noite");
  });

  it("a saudação do diabo é tentação, e a do anjo é controle", () => {
    for (const hour of [8, 14, 21]) {
      const greeting = tribunalDuelGreeting(hour);
      expect(greeting.diabo).toContain("Só uma");
      expect(greeting.anjo).not.toContain("Só uma");
    }
    expect(tribunalDuelGreeting(8).anjo).toContain("controle");
  });
});

describe("o duelo viaja na mesma chave do Tribunal, sem migração (Fase 18b)", () => {
  it("os dados novos começam zerados e a saudação sem data", () => {
    expect(initialTribunalData().duel).toEqual({ resisted: 0, ceded: 0, greetedDate: "" });
  });

  it("normaliza e preserva as escolhas e a data da saudação", () => {
    const data = normalizeTribunalData({
      laws, cases: [], breaches: [], hearings: [], diary: [],
      duel: { resisted: 4, ceded: 2, greetedDate: "2026-12-09" }
    });
    expect(data.duel).toEqual({ resisted: 4, ceded: 2, greetedDate: "2026-12-09" });
  });

  it("dados antigos sem o duelo ganham o padrão, sem quebrar", () => {
    const data = normalizeTribunalData({ laws, cases: [], breaches: [], hearings: [], diary: [] });
    expect(data.duel).toEqual({ resisted: 0, ceded: 0, greetedDate: "" });
  });

  it("valores inválidos no duelo viram zero", () => {
    const data = normalizeTribunalData({
      laws, cases: [], breaches: [], hearings: [], diary: [],
      duel: { resisted: -1, ceded: "três", greetedDate: "ontem" }
    });
    expect(data.duel).toEqual({ resisted: 0, ceded: 0, greetedDate: "" });
  });
});

describe("a página do duelo (Fase 18b)", () => {
  it("o painel tem os dois personagens tocáveis, a barra, o nível e os botões de escolha", () => {
    expect(page).toContain("O DUELO — ANJO X DIABO");
    expect(page).toContain('id="tribunal-duel-devil"');
    expect(page).toContain('id="tribunal-duel-angel"');
    expect(page).toContain('id="tribunal-duel-bar-angel"');
    expect(page).toContain('id="tribunal-duel-score"');
    expect(page).toContain('id="tribunal-duel-level"');
    expect(page).toContain('id="tribunal-duel-devil-bubble"');
    expect(page).toContain('id="tribunal-duel-angel-bubble"');
    expect(page).toContain('id="tribunal-duel-choose-angel"');
    expect(page).toContain('id="tribunal-duel-choose-devil"');
    expect(page).toContain("Resisti — fico com o anjo");
    expect(page).toContain("Cedi à tentação desta vez");
    expect(page).toContain("argumento a ser vencido, nunca como recomendação");
    expect(app).toContain("function tribunalDuelTap(");
    expect(app).toContain("function tribunalDuelChoose(");
    expect(app).toContain("function tribunalDuelStrength(");
    expect(app).toContain("function tribunalDuelGreeting(");
    expect(app).toContain("function tribunalDuelRender(");
    expect(app).toContain("function tribunalDuelGreetOnce(");
  });

  it("sem voz falada em lugar nenhum", () => {
    expect(app).not.toContain("speechSynthesis");
    expect(app).not.toContain("SpeechSynthesisUtterance");
    expect(page).not.toContain("speechSynthesis");
  });

  it("nenhuma interação de bichinho de estimação no código, no HTML ou no CSS", () => {
    for (const source of [app, page, css]) {
      expect(source).not.toContain("carinho");
      expect(source).not.toContain("lanche");
      expect(source).not.toContain("brincar");
      expect(source).not.toContain("affection");
    }
    expect(app).not.toContain("tribunalMascotCare");
    expect(app).not.toContain("Fazer carinho");
    expect(app).not.toContain("Dar um lanche");
  });

  it("as animações respeitam prefers-reduced-motion", () => {
    expect(app).toContain("prefers-reduced-motion");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("tribunal-duel-bounce");
    expect(css).toContain("tribunal-duel-float");
  });
});
