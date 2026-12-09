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

const situationLabelsSource = app.match(/const TRIBUNAL_REPORT_SITUATION_LABELS = \{[^}]+\};/)?.[0];
expect(situationLabelsSource).toBeTruthy();
const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const stageNamesSource = app.match(/const TRIBUNAL_BATTLE_STAGE_NAMES = \[[^\]]+\];/)?.[0];
expect(stageNamesSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const battle = new Function(
  lawIdSource + ";" +
  situationLabelsSource + ";" +
  stageNamesSource + ";" +
  app.match(/const TRIBUNAL_BATTLE_PHASER_VERSION = "[^"]+";/)?.[0] + ";" +
  app.match(/const TRIBUNAL_BATTLE_PHASER_CDN_URL = "[^"]+";/)?.[0] + ";" +
  extractConstObject(app, "TRIBUNAL_BATTLE_MOVES") + ";" +
  extractConstObject(app, "TRIBUNAL_BATTLE_SHOP_ITEMS") + ";" +
  extractFunction(app, "tribunalBattleGameInitial") + ";" +
  extractFunction(app, "tribunalBattleXpLevel") + ";" +
  extractFunction(app, "tribunalBattleAngelStats") + ";" +
  extractFunction(app, "tribunalBattleStage") + ";" +
  extractFunction(app, "tribunalBattleStrongestTemptation") + ";" +
  extractFunction(app, "tribunalBattleVariance") + ";" +
  extractFunction(app, "tribunalBattleDamage") + ";" +
  extractFunction(app, "tribunalBattleStart") + ";" +
  extractFunction(app, "tribunalBattlePlayerMove") + ";" +
  extractFunction(app, "tribunalBattleUseItem") + ";" +
  extractFunction(app, "tribunalBattleFinish") + ";" +
  extractFunction(app, "tribunalBattleShopBuy") + ";" +
  extractFunction(app, "tribunalBattleMissions") + ";" +
  extractFunction(app, "tribunalBattleClaimMission") + ";" +
  extractFunction(app, "tribunalBattleShouldUsePhaser") + ";" +
  extractFunction(app, "tribunalDuelInitial") + ";" +
  extractFunction(app, "tribunalDuelStrength") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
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
  extractFunction(app, "tribunalDuelWinner") + ";" +
  extractFunction(app, "tribunalRpgMissions") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalBattleGameInitial, tribunalBattleXpLevel, tribunalBattleAngelStats, tribunalBattleStage, tribunalBattleStrongestTemptation, tribunalBattleVariance, tribunalBattleDamage, tribunalBattleStart, tribunalBattlePlayerMove, tribunalBattleUseItem, tribunalBattleFinish, tribunalBattleShopBuy, tribunalBattleMissions, tribunalBattleClaimMission, tribunalBattleShouldUsePhaser, initialTribunalData, normalizeTribunalData, TRIBUNAL_BATTLE_PHASER_VERSION, TRIBUNAL_BATTLE_PHASER_CDN_URL, TRIBUNAL_BATTLE_MOVES, TRIBUNAL_BATTLE_SHOP_ITEMS };"
)();

const {
  tribunalBattleGameInitial, tribunalBattleXpLevel, tribunalBattleAngelStats,
  tribunalBattleStage, tribunalBattleStrongestTemptation, tribunalBattleVariance,
  tribunalBattleDamage, tribunalBattleStart, tribunalBattlePlayerMove,
  tribunalBattleUseItem, tribunalBattleFinish, tribunalBattleShopBuy,
  tribunalBattleMissions, tribunalBattleClaimMission, tribunalBattleShouldUsePhaser,
  initialTribunalData, normalizeTribunalData,
  TRIBUNAL_BATTLE_PHASER_VERSION, TRIBUNAL_BATTLE_PHASER_CDN_URL,
  TRIBUNAL_BATTLE_MOVES, TRIBUNAL_BATTLE_SHOP_ITEMS
} = battle;

function cededReport(id, situation, date) {
  return { id, date, createdAt: `${date}T21:00:00.000Z`, persona: "todas", kind: "relato", text: "Festa", postSituation: true, situation, outcome: "cedi", devilSaid: "", angelSaid: "", caseId: "", where: "" };
}

function freshBattle(game) {
  const started = tribunalBattleStart(game || tribunalBattleGameInitial(), []);
  expect(started.ok).toBe(true);
  return started.battle;
}

describe("motor Phaser — carregamento preguiçoso e reserva sem ele (Fase 19)", () => {
  it("o Phaser vem do CDN jsdelivr, versão 3.80.1, e só carrega quando o Tribunal abre", () => {
    expect(TRIBUNAL_BATTLE_PHASER_VERSION).toBe("3.80.1");
    expect(TRIBUNAL_BATTLE_PHASER_CDN_URL).toBe("https://cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js");
    expect(app).toContain("function tribunalBattleLoadPhaser(");
    expect(app).toContain("TRIBUNAL_BATTLE_PHASER_CDN_URL");
    expect(app).toContain("script.onerror");
    expect(app).toContain("function tribunalBattleInitArena(");
    expect(app).toContain("function tribunalBattleCreateGame(");
    expect(page).not.toContain("phaser");
  });

  it("sem o Phaser, o guarda manda usar o DOM — nunca tela em branco", () => {
    expect(tribunalBattleShouldUsePhaser({ hasPhaser: false })).toEqual({ usePhaser: false, reason: "phaser-indisponivel", fallback: "dom", reducedMotion: false });
    expect(tribunalBattleShouldUsePhaser({})).toMatchObject({ usePhaser: false, fallback: "dom" });
    expect(tribunalBattleShouldUsePhaser(null)).toMatchObject({ usePhaser: false, fallback: "dom" });
    expect(app).toContain('typeof Phaser === "undefined"');
    expect(app).toContain("A batalha continua nos botões abaixo, do mesmo jeito");
    expect(page).toContain('id="tribunal-battle-fallback"');
  });

  it("com o Phaser, o jogo usa o motor — e o movimento reduzido é respeitado", () => {
    expect(tribunalBattleShouldUsePhaser({ hasPhaser: true })).toEqual({ usePhaser: true, reason: "phaser-disponivel", fallback: null, reducedMotion: false });
    expect(tribunalBattleShouldUsePhaser({ hasPhaser: true, reducedMotion: true })).toMatchObject({ usePhaser: true, reducedMotion: true });
    expect(app).toContain("tribunalDuelPrefersReducedMotion()");
    expect(app).toContain("new Phaser.Game(");
    expect(app).toContain("ArenaScene");
    expect(app).toContain("this.tweens.add");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});

describe("batalha por turnos — fórmula de dano (Fase 19)", () => {
  it("dano é ataque menos defesa, com variação pequena e determinística", () => {
    expect(tribunalBattleDamage(12, 2, 2)).toBe(10);
    expect(tribunalBattleDamage(12, 2, 0)).toBe(8);
    expect(tribunalBattleDamage(12, 2, 4)).toBe(12);
    expect(tribunalBattleDamage(12, 2, 2)).toBe(tribunalBattleDamage(12, 2, 2));
  });

  it("a variação fica sempre entre -2 e +2, e o dano mínimo é 1", () => {
    for (let seed = -10; seed <= 10; seed += 1) {
      expect(tribunalBattleVariance(seed)).toBeGreaterThanOrEqual(-2);
      expect(tribunalBattleVariance(seed)).toBeLessThanOrEqual(2);
    }
    expect(tribunalBattleDamage(1, 10, 0)).toBe(1);
    expect(tribunalBattleDamage(0, 0, 0)).toBe(1);
  });

  it("os três golpes existem, com ataque e texto próprios", () => {
    expect(Object.keys(TRIBUNAL_BATTLE_MOVES).sort()).toEqual(["anjo", "calma", "lei"]);
    expect(TRIBUNAL_BATTLE_MOVES.calma.label).toBe("Argumento da calma");
    expect(TRIBUNAL_BATTLE_MOVES.lei.label).toBe("Lembrar a lei");
    expect(TRIBUNAL_BATTLE_MOVES.anjo.label).toBe("Chamar o anjo");
    expect(TRIBUNAL_BATTLE_MOVES.lei.attack).toBeGreaterThan(TRIBUNAL_BATTLE_MOVES.anjo.attack);
  });
});

describe("batalha por turnos — ordem dos turnos e fim (Fase 19)", () => {
  it("começa na Fase 1, com o anjo cheio e o diabo com 40 de HP", () => {
    const started = tribunalBattleStart(tribunalBattleGameInitial(), []);
    expect(started.battle).toMatchObject({
      stage: 1, stageName: "Primeira tentação", isBoss: false,
      angelHp: 60, angelMaxHp: 60, devilHp: 40, devilMaxHp: 40,
      turn: "anjo", status: "em-andamento", result: null, movesUsed: 0, shield: false
    });
    expect(started.battle.log[0]).toContain("Primeira tentação");
  });

  it("o jogador ataca primeiro e o diabo contra-ataca no mesmo turno", () => {
    const result = tribunalBattlePlayerMove(freshBattle(), "calma");
    expect(result.ok).toBe(true);
    expect(result.battle.movesUsed).toBe(1);
    expect(result.battle.devilHp).toBeLessThan(40);
    expect(result.battle.angelHp).toBeLessThan(60);
    expect(result.battle.status).toBe("em-andamento");
    expect(result.events).toHaveLength(2);
    expect(result.events[0]).toContain("Argumento da calma");
    expect(result.events[1]).toContain("contra-ataca");
  });

  it("golpe inválido e batalha encerrada não movem nada", () => {
    expect(tribunalBattlePlayerMove(freshBattle(), "chute")).toEqual({ ok: false, error: "golpe-invalido" });
    expect(tribunalBattlePlayerMove(freshBattle(), "")).toEqual({ ok: false, error: "golpe-invalido" });
    const ended = { ...freshBattle(), status: "vitoria", result: "vitoria" };
    expect(tribunalBattlePlayerMove(ended, "calma")).toEqual({ ok: false, error: "batalha-encerrada" });
    expect(tribunalBattlePlayerMove(null, "calma")).toEqual({ ok: false, error: "batalha-encerrada" });
  });

  it("zerar o HP do diabo é vitória do anjo — sem contra-ataque depois", () => {
    const weak = { ...freshBattle(), devilHp: 1 };
    const result = tribunalBattlePlayerMove(weak, "lei");
    expect(result.battle).toMatchObject({ devilHp: 0, status: "vitoria", result: "vitoria" });
    expect(result.battle.angelHp).toBe(60);
    expect(result.events).toHaveLength(2);
  });

  it("zerar o HP do anjo é derrota — e a derrota não apaga nada", () => {
    const doomed = { ...freshBattle(), angelHp: 1, devilHp: 40 };
    const result = tribunalBattlePlayerMove(doomed, "calma");
    expect(result.battle).toMatchObject({ angelHp: 0, status: "derrota", result: "derrota" });
    expect(result.events[result.events.length - 1]).toContain("nada se perde");
  });
});

describe("batalha por turnos — XP, moedas e fases (Fase 19)", () => {
  it("vencer a Fase 1 dá 20 moedas e 25 de XP, e avança para a Fase 2", () => {
    const game = tribunalBattleGameInitial();
    const won = { ...freshBattle(game), status: "vitoria", result: "vitoria" };
    const finished = tribunalBattleFinish(won, game, "2026-12-09");
    expect(finished).toMatchObject({ ok: true, won: true, rewards: { coins: 20, xp: 25 } });
    expect(finished.game).toMatchObject({ coins: 20, xp: 25, stage: 2, battlesWon: 1, battlesLost: 0 });
    expect(finished.game.lastBattle).toMatchObject({ stage: 1, result: "vitoria", date: "2026-12-09" });
  });

  it("perder não tira moeda, XP nem fase — só conta a derrota", () => {
    const game = { ...tribunalBattleGameInitial(), coins: 40, xp: 90, stage: 3 };
    const lost = { ...freshBattle(game), status: "derrota", result: "derrota" };
    const finished = tribunalBattleFinish(lost, game, "2026-12-09");
    expect(finished).toMatchObject({ ok: true, won: false, rewards: { coins: 0, xp: 0 } });
    expect(finished.game).toMatchObject({ coins: 40, xp: 90, stage: 3, battlesWon: 0, battlesLost: 1 });
  });

  it("batalha em andamento não pode ser finalizada", () => {
    expect(tribunalBattleFinish(freshBattle(), tribunalBattleGameInitial(), "2026-12-09")).toEqual({ ok: false, error: "batalha-em-andamento" });
  });

  it("o Nível do Anjo sobe a cada 100 de XP, com os títulos da Fase 18", () => {
    expect(tribunalBattleXpLevel(0)).toMatchObject({ level: 1, title: "Aprendiz", xpIntoLevel: 0, xpForNext: 100 });
    expect(tribunalBattleXpLevel(99).level).toBe(1);
    expect(tribunalBattleXpLevel(100)).toMatchObject({ level: 2, title: "Guardião", xpIntoLevel: 0 });
    expect(tribunalBattleXpLevel(250)).toMatchObject({ level: 3, title: "Sentinela", xpIntoLevel: 50 });
    expect(tribunalBattleXpLevel(400).title).toBe("Lenda");
    expect(tribunalBattleXpLevel(-5)).toMatchObject({ level: 1, xp: 0 });
  });

  it("o anjo fica mais forte com o nível: mais HP, ataque e defesa", () => {
    expect(tribunalBattleAngelStats(tribunalBattleGameInitial())).toMatchObject({ hp: 60, attack: 12, defense: 3, level: 1 });
    expect(tribunalBattleAngelStats({ ...tribunalBattleGameInitial(), xp: 100 })).toMatchObject({ hp: 70, attack: 14, defense: 4, level: 2 });
    expect(tribunalBattleAngelStats({ ...tribunalBattleGameInitial(), xp: 200 }).hp).toBe(80);
  });
});

describe("fases — o diabo fica mais forte e o chefe usa a sua história (Fase 19)", () => {
  it("cada fase aumenta o HP, o ataque e a recompensa do diabo", () => {
    expect(tribunalBattleStage(1)).toMatchObject({ stage: 1, name: "Primeira tentação", devilHp: 40, devilAttack: 8, devilDefense: 2, rewardCoins: 20, rewardXp: 25, isBoss: false });
    expect(tribunalBattleStage(2)).toMatchObject({ devilHp: 55, devilAttack: 10, rewardCoins: 25, rewardXp: 30 });
    expect(tribunalBattleStage(3)).toMatchObject({ devilHp: 70, devilAttack: 12 });
    expect(tribunalBattleStage(4)).toMatchObject({ name: "O mês aperta", devilHp: 85 });
    expect(tribunalBattleStage(0)).toMatchObject({ stage: 1 });
    expect(tribunalBattleStage("três")).toMatchObject({ stage: 1 });
  });

  it("a Fase 5 é o chefe, com a maior tentação, e a Fase 6 volta a subir", () => {
    expect(tribunalBattleStage(5)).toMatchObject({ stage: 5, name: "Chefe: a maior tentação", isBoss: true, devilHp: 120, devilAttack: 16, devilDefense: 5, rewardCoins: 50, rewardXp: 50 });
    expect(tribunalBattleStage(6)).toMatchObject({ stage: 6, isBoss: false, devilHp: 115 });
    expect(tribunalBattleStage(10).isBoss).toBe(true);
  });

  it("a tentação mais forte é a situação que mais aparece nos relatos em que cedeu", () => {
    const diary = [cededReport("r1", "festa", "2026-12-05"), cededReport("r2", "festa", "2026-12-06"), cededReport("r3", "gasto", "2026-12-07")];
    const strongest = tribunalBattleStrongestTemptation(diary);
    expect(strongest).toMatchObject({ situation: "festa", count: 2 });
    expect(strongest.text).toContain("Festa / encontro");
    expect(tribunalBattleStrongestTemptation([])).toBeNull();
    expect(tribunalBattleStrongestTemptation(null)).toBeNull();
  });

  it("relatos em que resistiu não contam como tentação do chefe", () => {
    const diary = [{ ...cededReport("r1", "festa", "2026-12-05"), outcome: "resisti" }];
    expect(tribunalBattleStrongestTemptation(diary)).toBeNull();
  });

  it("a batalha do chefe traz a tentação mais forte no texto de abertura", () => {
    const game = { ...tribunalBattleGameInitial(), stage: 5 };
    const diary = [cededReport("r1", "festa", "2026-12-05"), cededReport("r2", "festa", "2026-12-06")];
    const started = tribunalBattleStart(game, diary);
    expect(started.battle.isBoss).toBe(true);
    expect(started.battle.temptation).toContain("Festa / encontro");
    expect(started.battle.log[0]).toContain("Chefe: a maior tentação");
  });
});

describe("loja e inventário — itens de uso único comprados com moedas (Fase 19)", () => {
  it("a loja tem escudo e poção, com preço e efeito", () => {
    expect(TRIBUNAL_BATTLE_SHOP_ITEMS.escudo).toMatchObject({ label: "Escudo da calma", price: 30, effect: "escudo" });
    expect(TRIBUNAL_BATTLE_SHOP_ITEMS.pocao).toMatchObject({ label: "Poção de foco", price: 20, effect: "cura", heal: 25 });
  });

  it("comprar tira as moedas e guarda o item no inventário", () => {
    const game = { ...tribunalBattleGameInitial(), coins: 50 };
    const bought = tribunalBattleShopBuy(game, "pocao");
    expect(bought).toMatchObject({ ok: true });
    expect(bought.game.coins).toBe(30);
    expect(bought.game.inventory.pocao).toBe(1);
    const second = tribunalBattleShopBuy(bought.game, "escudo");
    expect(second.game).toMatchObject({ coins: 0, inventory: { escudo: 1, pocao: 1 } });
  });

  it("sem moedas não compra, e item inválido não existe", () => {
    expect(tribunalBattleShopBuy(tribunalBattleGameInitial(), "pocao")).toEqual({ ok: false, error: "sem-moedas" });
    expect(tribunalBattleShopBuy({ ...tribunalBattleGameInitial(), coins: 100 }, "espada")).toEqual({ ok: false, error: "item-invalido" });
  });

  it("o escudo gasta 1 item, ativa a proteção e bloqueia o próximo golpe", () => {
    const game = { ...tribunalBattleGameInitial(), coins: 30 };
    const bought = tribunalBattleShopBuy(game, "escudo").game;
    const battle = { ...freshBattle(bought), angelHp: 40 };
    const used = tribunalBattleUseItem(battle, bought, "escudo");
    expect(used).toMatchObject({ ok: true });
    expect(used.battle.shield).toBe(true);
    expect(used.game.inventory.escudo).toBe(0);
    const after = tribunalBattlePlayerMove(used.battle, "calma", used.game);
    expect(after.battle.angelHp).toBe(40);
    expect(after.battle.shield).toBe(false);
    expect(after.events).toContain("O Escudo da calma bloqueou o golpe do diabo!");
  });

  it("sem o item não dá para usar, e o escudo não acumula", () => {
    expect(tribunalBattleUseItem(freshBattle(), tribunalBattleGameInitial(), "escudo")).toEqual({ ok: false, error: "sem-item" });
    const game = { ...tribunalBattleGameInitial(), inventory: { escudo: 2, pocao: 0 } };
    const once = tribunalBattleUseItem(freshBattle(), game, "escudo");
    expect(tribunalBattleUseItem(once.battle, once.game, "escudo")).toEqual({ ok: false, error: "escudo-ativo" });
    expect(tribunalBattleUseItem(freshBattle(), game, "espada")).toEqual({ ok: false, error: "item-invalido" });
  });

  it("a poção cura 25 de HP, sem passar do máximo, e não vale com o HP cheio", () => {
    const game = { ...tribunalBattleGameInitial(), inventory: { escudo: 0, pocao: 1 } };
    const hurt = { ...freshBattle(), angelHp: 30 };
    const healed = tribunalBattleUseItem(hurt, game, "pocao");
    expect(healed.battle.angelHp).toBe(55);
    expect(healed.game.inventory.pocao).toBe(0);
    const almostFull = { ...freshBattle(), angelHp: 50 };
    expect(tribunalBattleUseItem(almostFull, game, "pocao").battle.angelHp).toBe(60);
    expect(tribunalBattleUseItem(freshBattle(), game, "pocao")).toEqual({ ok: false, error: "hp-cheio" });
  });
});

describe("missões da arena — recompensa por vencer, relatar e resistir (Fase 19)", () => {
  const missionData = {
    diary: [
      { id: "m1", date: "2026-12-09", createdAt: "2026-12-09T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa", postSituation: true, situation: "festa", outcome: "resisti", devilSaid: "", angelSaid: "", caseId: "", where: "" }
    ]
  };

  it("as três missões têm recompensa em moedas e XP", () => {
    const game = { ...tribunalBattleGameInitial(), lastBattle: { stage: 1, result: "vitoria", date: "2026-12-09", rewardCoins: 20, rewardXp: 25 } };
    const missions = tribunalBattleMissions(game, missionData, "2026-12-09");
    expect(missions.map((item) => item.id)).toEqual(["batalha-hoje", "relato-hoje", "resistir-hoje"]);
    expect(missions.every((item) => item.done)).toBe(true);
    expect(missions.every((item) => item.rewardCoins > 0 && item.rewardXp > 0)).toBe(true);
  });

  it("sem vitória hoje, a missão da batalha fica aberta — e no dia seguinte tudo recomeça", () => {
    const missions = tribunalBattleMissions(tribunalBattleGameInitial(), missionData, "2026-12-09");
    expect(missions[0].done).toBe(false);
    expect(missions[1].done).toBe(true);
    expect(missions[2].done).toBe(true);
    expect(tribunalBattleMissions(tribunalBattleGameInitial(), missionData, "2026-12-10").every((item) => !item.done)).toBe(true);
  });

  it("resgatar paga a recompensa uma vez por dia — a segunda vez é recusada", () => {
    const game = { ...tribunalBattleGameInitial(), lastBattle: { stage: 1, result: "vitoria", date: "2026-12-09", rewardCoins: 20, rewardXp: 25 } };
    const claimed = tribunalBattleClaimMission(game, "batalha-hoje", missionData, "2026-12-09");
    expect(claimed).toMatchObject({ ok: true, rewards: { coins: 10, xp: 10 } });
    expect(claimed.game).toMatchObject({ coins: 10, xp: 10 });
    expect(claimed.game.missionsClaimed["2026-12-09:batalha-hoje"]).toBe(true);
    expect(tribunalBattleClaimMission(claimed.game, "batalha-hoje", missionData, "2026-12-09")).toEqual({ ok: false, error: "ja-resgatada" });
  });

  it("missão incompleta ou inválida não paga nada", () => {
    expect(tribunalBattleClaimMission(tribunalBattleGameInitial(), "batalha-hoje", missionData, "2026-12-09")).toEqual({ ok: false, error: "missao-incompleta" });
    expect(tribunalBattleClaimMission(tribunalBattleGameInitial(), "voar", missionData, "2026-12-09")).toEqual({ ok: false, error: "missao-invalida" });
  });
});

describe("o jogo viaja na mesma chave do Tribunal, sem migração (Fase 19)", () => {
  it("o jogo novo começa zerado, na Fase 1", () => {
    expect(initialTribunalData().game).toEqual({ coins: 0, xp: 0, stage: 1, inventory: { escudo: 0, pocao: 0 }, missionsClaimed: {}, battlesWon: 0, battlesLost: 0, lastBattle: null });
  });

  it("normaliza e preserva moedas, XP, fase, inventário e batalhas", () => {
    const data = normalizeTribunalData({
      laws: [], cases: [], breaches: [], hearings: [], diary: [],
      duel: { resisted: 0, ceded: 0, greetedDate: "" },
      game: { coins: 45, xp: 130, stage: 3, inventory: { escudo: 1, pocao: 2 }, missionsClaimed: { "2026-12-09:batalha-hoje": true }, battlesWon: 2, battlesLost: 1, lastBattle: { stage: 2, result: "vitoria", date: "2026-12-09", rewardCoins: 25, rewardXp: 30 } }
    });
    expect(data.game).toMatchObject({ coins: 45, xp: 130, stage: 3, inventory: { escudo: 1, pocao: 2 }, battlesWon: 2, battlesLost: 1 });
    expect(data.game.missionsClaimed["2026-12-09:batalha-hoje"]).toBe(true);
    expect(data.game.lastBattle).toMatchObject({ stage: 2, result: "vitoria", date: "2026-12-09" });
  });

  it("dados antigos sem o jogo ganham o padrão, e valores inválidos viram zero", () => {
    expect(normalizeTribunalData({ laws: [], cases: [], breaches: [], hearings: [], diary: [] }).game).toEqual(tribunalBattleGameInitial());
    const dirty = normalizeTribunalData({
      laws: [], cases: [], breaches: [], hearings: [], diary: [],
      game: { coins: -5, xp: "muito", stage: 0, inventory: { escudo: -1, pocao: "dois" }, missionsClaimed: {}, battlesWon: -2, battlesLost: null, lastBattle: { stage: 1, result: "empate", date: "ontem" } }
    });
    expect(dirty.game).toMatchObject({ coins: 0, xp: 0, stage: 1, inventory: { escudo: 0, pocao: 0 }, battlesWon: 0, battlesLost: 0, lastBattle: null });
  });
});

describe("a arena do jogo na página (Fase 19)", () => {
  it("a arena tem o canvas do Phaser, os golpes, os itens, a loja e as missões", () => {
    expect(page).toContain('id="tribunal-battle"');
    expect(page).toContain('id="tribunal-battle-canvas"');
    expect(page).toContain('id="tribunal-battle-wallet"');
    expect(page).toContain('id="tribunal-battle-status"');
    expect(page).toContain('id="tribunal-battle-hp"');
    expect(page).toContain('id="tribunal-battle-start"');
    expect(page).toContain('id="tribunal-battle-move-calma"');
    expect(page).toContain('id="tribunal-battle-move-lei"');
    expect(page).toContain('id="tribunal-battle-move-anjo"');
    expect(page).toContain('id="tribunal-battle-item-escudo"');
    expect(page).toContain('id="tribunal-battle-item-pocao"');
    expect(page).toContain('id="tribunal-battle-buy-escudo"');
    expect(page).toContain('id="tribunal-battle-buy-pocao"');
    expect(page).toContain('id="tribunal-battle-missions"');
    expect(page).toContain("Batalha da arena");
    expect(app).toContain("function tribunalBattleStart(");
    expect(app).toContain("function tribunalBattlePlayerMove(");
    expect(app).toContain("function tribunalBattleFinish(");
    expect(app).toContain("function tribunalBattleShopBuy(");
    expect(app).toContain("function tribunalBattleMissions(");
    expect(app).toContain("function tribunalBattleRender(");
  });

  it("a página deixa claro que a batalha não decide o caso e que perder não tira nada", () => {
    expect(page).toContain("não decide o caso na hora");
    expect(page).toContain("só no dia seguinte, com a cabeça fria");
    expect(page).toContain("Perder não tira ponto, moeda nem fase");
    expect(page).toContain("Não é obrigatório");
    expect(page).toContain("tribunal_sync");
  });

  it("o CSS dá palco ao canvas e respeita quem prefere menos movimento", () => {
    expect(css).toContain("tribunal-battle-canvas");
    expect(css).toContain("tribunal-battle-wallet");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("sem voz falada em lugar nenhum e sem tabela nova no Supabase", () => {
    expect(app).not.toContain("speechSynthesis");
    expect(app).not.toContain("SpeechSynthesisUtterance");
    expect(page).not.toContain("speechSynthesis");
    expect(app).not.toContain("tribunal_battle_sync");
    expect(app).toContain("meus-estudos-tribunal-v1");
  });
});
