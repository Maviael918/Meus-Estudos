import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sim = readFileSync(new URL("../simulador/simulador.js", import.meta.url), "utf8");
const simPage = readFileSync(new URL("../simulador/index.html", import.meta.url), "utf8");
const simCss = readFileSync(new URL("../simulador/simulador.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// Concatenação (não template literal): as funções usam crases e ${}.
const keySource = sim.match(/const JOGO_VIDA_STORAGE_KEY = "[^"]+";/)?.[0];
expect(keySource).toBeTruthy();
const lawStartSource = sim.match(/const JOGO_VIDA_ALCOHOL_LAW_START = "[^"]+";/)?.[0];
const lawEndSource = sim.match(/const JOGO_VIDA_ALCOHOL_LAW_END = "[^"]+";/)?.[0];
const quotaSource = sim.match(/const JOGO_VIDA_MONTHLY_QUOTA_CENTS = \d+;/)?.[0];
const bonusSource = sim.match(/const JOGO_VIDA_DAILY_BONUS_XP = \d+;/)?.[0];
const endingXpSource = sim.match(/const JOGO_VIDA_ENDING_XP = \{[^}]+\};/)?.[0];
const ranksSource = sim.match(/const JOGO_VIDA_RANKS = \[[\s\S]*?\];/)?.[0];
const turnsSource = sim.match(/const JOGO_VIDA_TURNS = \[[^\]]+\];/)?.[0];
const turnLabelsSource = sim.match(/const JOGO_VIDA_TURN_LABELS = \{[^}]+\};/)?.[0];
const actionsSource = sim.match(/const JOGO_VIDA_ACTIONS = \[[\s\S]*?\n\];/)?.[0];
const eventsSource = sim.match(/const JOGO_VIDA_EVENTS = \[[\s\S]*?\n\];/)?.[0];
const measuresSource = sim.match(/const JOGO_VIDA_CORRECTIVE_MEASURES = \[[\s\S]*?\];/)?.[0];
const jogo = new Function(
  keySource + ";" + lawStartSource + ";" + lawEndSource + ";" + quotaSource + ";" +
  bonusSource + ";" + endingXpSource + ";" + ranksSource + ";" + turnsSource + ";" +
  turnLabelsSource + ";" + actionsSource + ";" + eventsSource + ";" + measuresSource + ";" +
  extractFunction(sim, "jogoVidaClampStat") + ";" +
  extractFunction(sim, "jogoVidaDefaultState") + ";" +
  extractFunction(sim, "jogoVidaCleanState") + ";" +
  extractFunction(sim, "jogoVidaClone") + ";" +
  extractFunction(sim, "jogoVidaRank") + ";" +
  extractFunction(sim, "jogoVidaIsAlcoholLawActive") + ";" +
  extractFunction(sim, "jogoVidaActionById") + ";" +
  extractFunction(sim, "jogoVidaAddLog") + ";" +
  extractFunction(sim, "jogoVidaApplyAction") + ";" +
  extractFunction(sim, "jogoVidaPickEvent") + ";" +
  extractFunction(sim, "jogoVidaStartDayEvent") + ";" +
  extractFunction(sim, "jogoVidaOpenCase") + ";" +
  extractFunction(sim, "jogoVidaApplyEventChoice") + ";" +
  extractFunction(sim, "jogoVidaJudgeCase") + ";" +
  extractFunction(sim, "jogoVidaCheckin") + ";" +
  extractFunction(sim, "jogoVidaDayDifference") + ";" +
  extractFunction(sim, "jogoVidaEndDay") + ";" +
  extractFunction(sim, "jogoVidaStatusSummary") + ";" +
  "return { jogoVidaDefaultState, jogoVidaCleanState, jogoVidaRank, jogoVidaIsAlcoholLawActive, jogoVidaActionById, jogoVidaApplyAction, jogoVidaPickEvent, jogoVidaApplyEventChoice, jogoVidaJudgeCase, jogoVidaCheckin, jogoVidaEndDay, jogoVidaStatusSummary, JOGO_VIDA_STORAGE_KEY, JOGO_VIDA_ALCOHOL_LAW_START, JOGO_VIDA_ALCOHOL_LAW_END, JOGO_VIDA_MONTHLY_QUOTA_CENTS, JOGO_VIDA_ACTIONS, JOGO_VIDA_EVENTS };"
)();
const { jogoVidaDefaultState, jogoVidaCleanState, jogoVidaRank, jogoVidaIsAlcoholLawActive, jogoVidaActionById, jogoVidaApplyAction, jogoVidaPickEvent, jogoVidaApplyEventChoice, jogoVidaJudgeCase, jogoVidaCheckin, jogoVidaEndDay, jogoVidaStatusSummary } = jogo;
const { JOGO_VIDA_STORAGE_KEY, JOGO_VIDA_ALCOHOL_LAW_START, JOGO_VIDA_ALCOHOL_LAW_END, JOGO_VIDA_MONTHLY_QUOTA_CENTS, JOGO_VIDA_ACTIONS, JOGO_VIDA_EVENTS } = jogo;

const fallbackSource = app.match(/const JOGO_VIDA_STATUS_FALLBACK = "[^"]+";/)?.[0];
expect(fallbackSource).toBeTruthy();
const statusCard = new Function(
  fallbackSource + ";" + extractFunction(app, "jogoVidaStatusText") + ";" +
  "return { jogoVidaStatusText };"
)();
const { jogoVidaStatusText } = statusCard;

function playDay(state, today) {
  let current = jogoVidaCleanState(state);
  ["descansar", "descansar", "estudar"].forEach((actionId) => {
    const result = jogoVidaApplyAction(current, actionId, today);
    expect(result.ok).toBe(true);
    current = result.state;
  });
  return current;
}

describe("Jogo da Vida Real — estado inicial e patentes", () => {
  it("começa no dia 1, turno da manhã, com os 5 números e XP zerado", () => {
    const state = jogoVidaDefaultState();
    expect(state.day).toBe(1);
    expect(state.turnIndex).toBe(0);
    expect(state.xp).toBe(0);
    expect(state.streak).toBe(0);
    expect(Object.keys(state.stats).sort()).toEqual(["dinheiro", "disciplina", "energia", "foco", "saudeMental"]);
    expect(state.stats.energia).toBeGreaterThan(0);
    expect(state.stats.dinheiro).toBeGreaterThanOrEqual(0);
  });

  it("usa a mesma carreira do Tribunal: Estagiário → Lenda da Justiça", () => {
    expect(jogoVidaRank(0).name).toBe("Estagiário");
    expect(jogoVidaRank(99).name).toBe("Estagiário");
    expect(jogoVidaRank(100).name).toBe("Advogado Júnior");
    expect(jogoVidaRank(250).name).toBe("Advogado Pleno");
    expect(jogoVidaRank(500).name).toBe("Lenda da Justiça");
    expect(jogoVidaRank(500).maxed).toBe(true);
    expect(jogoVidaRank(100).xpToNext).toBe(150);
  });

  it("limpa estado salvo inválido e limita os números a 0–100", () => {
    const clean = jogoVidaCleanState({ day: "x", stats: { energia: 250, foco: -30, dinheiro: -5, saudeMental: 60, disciplina: 50 }, xp: -1 });
    expect(clean.day).toBe(1);
    expect(clean.stats.energia).toBe(100);
    expect(clean.stats.foco).toBe(0);
    expect(clean.stats.dinheiro).toBe(0);
    expect(jogoVidaCleanState(null).day).toBe(1);
    expect(jogoVidaCleanState("lixo").xp).toBe(0);
  });
});

describe("Jogo da Vida Real — ações e turnos", () => {
  it("tem as 6 ações: Estudar, Trabalhar, Descansar, Saúde, Social e Tribunal", () => {
    expect(JOGO_VIDA_ACTIONS.map((action) => action.id)).toEqual(["estudar", "trabalhar", "descansar", "saude", "social", "tribunal"]);
    expect(JOGO_VIDA_ACTIONS.every((action) => action.xp >= 0 && action.label && action.icon)).toBe(true);
  });

  it("estudar sobe foco e disciplina, gasta energia e dá XP", () => {
    const before = jogoVidaDefaultState();
    const result = jogoVidaApplyAction(before, "estudar", "2026-12-10");
    expect(result.ok).toBe(true);
    expect(result.state.stats.foco).toBe(before.stats.foco + 8);
    expect(result.state.stats.energia).toBe(before.stats.energia - 10);
    expect(result.state.stats.disciplina).toBe(before.stats.disciplina + 6);
    expect(result.state.xp).toBe(before.xp + 10);
    expect(result.state.turnIndex).toBe(1);
  });

  it("trabalhar paga R$ 80", () => {
    const before = jogoVidaDefaultState();
    const result = jogoVidaApplyAction(before, "trabalhar", "2026-12-10");
    expect(result.state.stats.dinheiro).toBe(before.stats.dinheiro + 80);
  });

  it("descansar nunca tira ponto nenhum: nenhum número cai e o XP não muda", () => {
    const before = jogoVidaDefaultState();
    const result = jogoVidaApplyAction(before, "descansar", "2026-12-10");
    expect(result.ok).toBe(true);
    Object.keys(before.stats).forEach((key) => {
      expect(result.state.stats[key]).toBeGreaterThanOrEqual(before.stats[key]);
    });
    expect(result.state.xp).toBe(before.xp);
    expect(result.state.stats.energia).toBeGreaterThan(before.stats.energia);
  });

  it("exausto não consegue estudar: pede descanso ou saúde primeiro", () => {
    const tired = jogoVidaDefaultState();
    tired.stats.energia = 5;
    const result = jogoVidaApplyAction(tired, "estudar", "2026-12-10");
    expect(result.ok).toBe(false);
    expect(result.state.turnIndex).toBe(0);
    expect(result.state.xp).toBe(0);
    const rest = jogoVidaApplyAction(tired, "descansar", "2026-12-10");
    expect(rest.ok).toBe(true);
  });

  it("o dia tem 3 turnos: a 4ª ação é bloqueada até encerrar o dia", () => {
    const done = playDay(jogoVidaDefaultState(), "2026-12-10");
    expect(done.turnIndex).toBe(3);
    const extra = jogoVidaApplyAction(done, "estudar", "2026-12-10");
    expect(extra.ok).toBe(false);
  });

  it("não dá para agir com evento pendente nem com caso aberto", () => {
    const withEvent = jogoVidaDefaultState();
    withEvent.event = { id: "festa", title: "Festa", text: "Convite" };
    withEvent.eventDay = 1;
    expect(jogoVidaApplyAction(withEvent, "estudar", "2026-12-10").ok).toBe(false);
    const withCase = jogoVidaDefaultState();
    withCase.tribunalCase = { id: "caso-1-alcool", kind: "alcool", amountCents: 0, status: "aberto", ending: "", measure: "", day: 1 };
    expect(jogoVidaApplyAction(withCase, "estudar", "2026-12-10").ok).toBe(false);
  });
});

describe("Jogo da Vida Real — fluxo do dia e sequência", () => {
  it("encerrar o dia antes dos 3 turnos é bloqueado", () => {
    expect(jogoVidaEndDay(jogoVidaDefaultState(), "2026-12-10").ok).toBe(false);
  });

  it("encerrar o dia dá bônus de XP, avança o dia e começa a sequência", () => {
    const done = playDay(jogoVidaDefaultState(), "2026-12-10");
    const result = jogoVidaEndDay(done, "2026-12-10");
    expect(result.ok).toBe(true);
    expect(result.state.day).toBe(2);
    expect(result.state.turnIndex).toBe(0);
    expect(result.state.xp).toBe(done.xp + 10);
    expect(result.state.streak).toBe(1);
    expect(result.state.lastPlayedDate).toBe("2026-12-10");
  });

  it("a sequência cresce no dia seguinte, não muda no mesmo dia e zera após falha", () => {
    let state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    expect(state.streak).toBe(1);
    state = jogoVidaApplyEventChoice(state, "recusar").state;
    state = jogoVidaEndDay(playDay(state, "2026-12-11"), "2026-12-11").state;
    expect(state.streak).toBe(2);
    state = jogoVidaApplyEventChoice(state, "pagar").state;
    state = jogoVidaEndDay(playDay(state, "2026-12-14"), "2026-12-14").state;
    expect(state.streak).toBe(1);
  });

  it("o dia 2 traz um evento e o dia 1 não tem evento", () => {
    expect(jogoVidaPickEvent(1)).toBeNull();
    expect(jogoVidaPickEvent(2)?.id).toBe("festa");
    expect(jogoVidaPickEvent(3)?.id).toBe("gasto");
    expect(jogoVidaPickEvent(4)?.id).toBe("oportunidade");
    expect(jogoVidaPickEvent(5)?.id).toBe("festa");
  });
});

describe("Jogo da Vida Real — eventos do dia", () => {
  it("recusar a festa dá disciplina e limpa o evento", () => {
    const state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    expect(state.event?.id).toBe("festa");
    const result = jogoVidaApplyEventChoice(state, "recusar");
    expect(result.ok).toBe(true);
    expect(result.state.event).toBeNull();
    expect(result.state.stats.disciplina).toBe(state.stats.disciplina + 5);
    expect(result.state.xp).toBe(state.xp + 5);
  });

  it("aceitar a festa abre um caso de álcool no Tribunal", () => {
    const state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    const result = jogoVidaApplyEventChoice(state, "aceitar");
    expect(result.ok).toBe(true);
    expect(result.state.tribunalCase?.kind).toBe("alcool");
    expect(result.state.tribunalCase?.status).toBe("aberto");
  });

  it("pagar o gasto inesperado tira R$ 50; ignorar abre caso de gasto", () => {
    let state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    state = jogoVidaApplyEventChoice(state, "recusar").state;
    state = jogoVidaEndDay(playDay(state, "2026-12-11"), "2026-12-11").state;
    expect(state.event?.id).toBe("gasto");
    const paid = jogoVidaApplyEventChoice(state, "pagar");
    expect(paid.state.stats.dinheiro).toBe(state.stats.dinheiro - 50);
    const ignored = jogoVidaApplyEventChoice(state, "ignorar");
    expect(ignored.state.tribunalCase?.kind).toBe("gasto");
  });

  it("aproveitar a oportunidade de estudo dá foco e XP", () => {
    let state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    state = jogoVidaApplyEventChoice(state, "recusar").state;
    state = jogoVidaEndDay(playDay(state, "2026-12-11"), "2026-12-11").state;
    state = jogoVidaApplyEventChoice(state, "pagar").state;
    state = jogoVidaEndDay(playDay(state, "2026-12-12"), "2026-12-12").state;
    expect(state.event?.id).toBe("oportunidade");
    const result = jogoVidaApplyEventChoice(state, "aproveitar");
    expect(result.state.stats.foco).toBe(state.stats.foco + 10);
    expect(result.state.xp).toBe(state.xp + 15);
  });

  it("sem evento pendente, escolher não faz nada", () => {
    expect(jogoVidaApplyEventChoice(jogoVidaDefaultState(), "recusar").ok).toBe(false);
  });
});

describe("Jogo da Vida Real — Tribunal e lei do álcool zero", () => {
  it("a lei do álcool zero vale de 07/12/2026 a 07/12/2027", () => {
    expect(JOGO_VIDA_ALCOHOL_LAW_START).toBe("2026-12-07");
    expect(JOGO_VIDA_ALCOHOL_LAW_END).toBe("2027-12-07");
    expect(jogoVidaIsAlcoholLawActive("2026-12-06")).toBe(false);
    expect(jogoVidaIsAlcoholLawActive("2026-12-07")).toBe(true);
    expect(jogoVidaIsAlcoholLawActive("2027-12-07")).toBe(true);
    expect(jogoVidaIsAlcoholLawActive("2027-12-08")).toBe(false);
  });

  it("resistir ao álcool com a lei valendo é vitória total (+30 XP)", () => {
    let state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    state = jogoVidaApplyEventChoice(state, "aceitar").state;
    const result = jogoVidaJudgeCase(state, "resistir", "2026-12-10");
    expect(result.ok).toBe(true);
    expect(result.ending).toBe("total");
    expect(result.state.xp).toBe(state.xp + 30);
    expect(result.state.victories).toBe(1);
    expect(result.state.tribunalCase.status).toBe("julgado");
    expect(result.verdict).toContain("07/12/2027");
  });

  it("meio-termo no álcool é vitória parcial (+15 XP) e ceder é derrota com medida corretiva", () => {
    let state = jogoVidaEndDay(playDay(jogoVidaDefaultState(), "2026-12-10"), "2026-12-10").state;
    state = jogoVidaApplyEventChoice(state, "aceitar").state;
    const partial = jogoVidaJudgeCase(state, "meio-termo", "2026-12-10");
    expect(partial.ending).toBe("parcial");
    expect(partial.state.xp).toBe(state.xp + 15);
    expect(partial.state.partialVictories).toBe(1);
    const defeat = jogoVidaJudgeCase(state, "ceder", "2026-12-10");
    expect(defeat.ending).toBe("derrota");
    expect(defeat.state.xp).toBe(state.xp + 5);
    expect(defeat.state.defeats).toBe(1);
    expect(defeat.measure.length).toBeGreaterThan(0);
    expect(defeat.state.tribunalCase.measure).toBe(defeat.measure);
  });

  it("gasto por impulso é julgado pela cota mensal de R$ 200", () => {
    expect(JOGO_VIDA_MONTHLY_QUOTA_CENTS).toBe(20000);
    let state = jogoVidaDefaultState();
    state.tribunalCase = { id: "caso-1-gasto", kind: "gasto", amountCents: 5000, status: "aberto", ending: "", measure: "", day: 1 };
    expect(jogoVidaJudgeCase(state, "resistir", "2026-12-10").ending).toBe("total");
    expect(jogoVidaJudgeCase(state, "meio-termo", "2026-12-10").ending).toBe("parcial");
    expect(jogoVidaJudgeCase(state, "ceder", "2026-12-10").ending).toBe("derrota");
  });

  it("sem caso aberto não há julgamento", () => {
    expect(jogoVidaJudgeCase(jogoVidaDefaultState(), "resistir", "2026-12-10").ok).toBe(false);
  });
});

describe("Jogo da Vida Real — check-in de saúde voluntário", () => {
  it("check-in dá saúde mental e XP, só uma vez por dia", () => {
    const state = jogoVidaDefaultState();
    const first = jogoVidaCheckin(state, "2026-12-10");
    expect(first.ok).toBe(true);
    expect(first.state.stats.saudeMental).toBe(state.stats.saudeMental + 5);
    expect(first.state.xp).toBe(state.xp + 5);
    expect(jogoVidaCheckin(first.state, "2026-12-10").ok).toBe(false);
    expect(jogoVidaCheckin(first.state, "2026-12-11").ok).toBe(true);
  });
});

describe("Jogo da Vida Real — página jogável e arquivos", () => {
  it("a página existe, carrega o JS e o CSS e tem todos os elementos da interface", () => {
    expect(existsSync(new URL("../simulador/index.html", import.meta.url))).toBe(true);
    expect(existsSync(new URL("../simulador/simulador.js", import.meta.url))).toBe(true);
    expect(existsSync(new URL("../simulador/simulador.css", import.meta.url))).toBe(true);
    expect(simPage).toContain("simulador.js");
    expect(simPage).toContain("simulador.css");
    expect(simPage).toContain("../index.html#central");
    ["jogo-day", "jogo-turn", "jogo-rank", "jogo-xp", "jogo-streak", "jogo-stats", "jogo-record", "jogo-last-verdict", "jogo-message", "jogo-event", "jogo-event-title", "jogo-event-text", "jogo-event-choices", "jogo-tribunal", "jogo-case-title", "jogo-case-text", "jogo-case-choices", "jogo-actions", "jogo-end-day", "jogo-checkin", "jogo-reset", "jogo-log"].forEach((id) => {
      expect(simPage).toContain(`id="${id}"`);
    });
  });

  it("o tema é azul-marinho e dourado, estilo Veredito, com alvos de toque de 48px", () => {
    expect(simCss).toContain("#0b1e3a");
    expect(simCss).toContain("#d4af37");
    expect(simCss).toContain("48px");
    expect(simCss).toContain("320px");
  });

  it("o simulador é local: sem Supabase, sem fetch, sem migração", () => {
    expect(sim.toLowerCase()).not.toContain("supabase");
    expect(sim).not.toContain("fetch(");
    expect(sim).toContain("localStorage");
    expect(sim).toContain(JOGO_VIDA_STORAGE_KEY);
  });

  it("o service worker inclui o simulador no cache", () => {
    expect(sw).toContain("./simulador/index.html");
    expect(sw).toContain("./simulador/simulador.js");
    expect(sw).toContain("./simulador/simulador.css");
    expect(sw).toContain("meus-estudos-v21");
  });

  it("o resumo de status traz patente, XP e sequência", () => {
    const state = jogoVidaDefaultState();
    state.xp = 120;
    state.streak = 3;
    const summary = jogoVidaStatusSummary(state);
    expect(summary).toContain("Advogado Júnior");
    expect(summary).toContain("120 XP");
    expect(summary).toContain("3 dias");
  });
});

describe("Jogo da Vida Real — Status do jogo na Central", () => {
  it("a Central tem o cartão com texto e link para o simulador", () => {
    expect(page).toContain("jogo-vida-status-card");
    expect(page).toContain("jogo-vida-status-text");
    expect(page).toContain("Status do jogo");
    expect(page).toContain("simulador/index.html");
  });

  it("o app lê a mesma chave do simulador e atualiza o cartão ao abrir a Central", () => {
    expect(app).toContain("meus-estudos-jogo-vida-v1");
    expect(app).toContain("updateJogoVidaStatusCard");
    expect(app).toContain("jogo-vida-status-text");
    expect(app).toContain("jogoVidaStatusText");
  });

  it("sem jogo salvo, o cartão convida a abrir o simulador", () => {
    expect(jogoVidaStatusText(null)).toContain("Abra o simulador");
    expect(jogoVidaStatusText(undefined)).toContain("Abra o simulador");
    expect(jogoVidaStatusText("lixo")).toContain("Abra o simulador");
  });

  it("com jogo salvo, o cartão mostra patente, XP, sequência e números", () => {
    const text = jogoVidaStatusText({ xp: 120, streak: 3, stats: { energia: 80, foco: 60, dinheiro: 200, saudeMental: 70, disciplina: 55 } });
    expect(text).toContain("Advogado Júnior");
    expect(text).toContain("120 XP");
    expect(text).toContain("3 dias");
    expect(text).toContain("Energia 80");
    expect(text).toContain("Foco 60");
  });

  it("a chave é a mesma no simulador e no app", () => {
    expect(JOGO_VIDA_STORAGE_KEY).toBe("meus-estudos-jogo-vida-v1");
    expect(app).toContain(`localStorage.getItem("${JOGO_VIDA_STORAGE_KEY}")`);
  });
});
