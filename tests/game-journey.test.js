// Runtime validation coverage for Phase 5: the system as a game — journey map
// phases, study-as-play progress, and the instant one-tap Bem-estar check-in.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const gameStyles = readFileSync(new URL("../game-journey.css", import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const triggerTags = app.match(/const BEMESTAR_TRIGGER_TAGS = \[[^\]]*\];/)?.[0];
expect(triggerTags).toBeTruthy();
const dailyTaskPool = app.match(/const BEMESTAR_DAILY_TASK_POOL = \[[\s\S]*?\n\];/)?.[0];
expect(dailyTaskPool).toBeTruthy();
const phasesSource = app.match(/const GAME_PHASES = \[[\s\S]*?\n\];/)?.[0];
expect(phasesSource).toBeTruthy();
const gamePhaseFor = new Function(
  `${phasesSource}; ${extractFunction(app, "gamePhaseFor")}; return gamePhaseFor;`
)();
const validateQuickCheckin = new Function(
  `${triggerTags}; ${extractFunction(app, "validateQuickCheckin")}; return validateQuickCheckin;`
)();
const quickCheckinEntry = new Function(
  `${extractFunction(app, "quickCheckinEntry")}; return quickCheckinEntry;`
)();

describe("game journey phases", () => {
  it("defines five phases driven only by total answers", () => {
    const phases = new Function(`${phasesSource}; return GAME_PHASES;`)();
    expect(phases.map((phase) => phase.title)).toEqual(["Aquecimento", "Ritmo", "Foco", "Constância", "Lenda"]);
    expect(phases.map((phase) => phase.start)).toEqual([0, 10, 25, 50, 100]);
  });

  it("advances through phases at 10 / 25 / 50 / 100 answers", () => {
    expect(gamePhaseFor(0).phase.title).toBe("Aquecimento");
    expect(gamePhaseFor(0).progress).toBe(0);
    expect(gamePhaseFor(9).phase.title).toBe("Aquecimento");
    expect(gamePhaseFor(9).progress).toBeCloseTo(0.9);
    expect(gamePhaseFor(10).phase.title).toBe("Ritmo");
    expect(gamePhaseFor(10).progress).toBe(0);
    expect(gamePhaseFor(10).nextPhase.title).toBe("Foco");
    expect(gamePhaseFor(10).totalToNext).toBe(15);
    expect(gamePhaseFor(24).phase.title).toBe("Ritmo");
    expect(gamePhaseFor(25).phase.title).toBe("Foco");
    expect(gamePhaseFor(49).phase.title).toBe("Foco");
    expect(gamePhaseFor(50).phase.title).toBe("Constância");
    expect(gamePhaseFor(99).phase.title).toBe("Constância");
    expect(gamePhaseFor(100).phase.title).toBe("Lenda");
    expect(gamePhaseFor(100).nextPhase).toBeNull();
    expect(gamePhaseFor(149).progress).toBeCloseTo(0.98);
    expect(gamePhaseFor(150).progress).toBe(1);
    expect(gamePhaseFor(150).isMax).toBe(true);
  });

  it("treats invalid answer counts as zero, never negative", () => {
    for (const bad of [-3, 2.5, Number.NaN, "12", null, undefined]) {
      const state = gamePhaseFor(bad);
      expect(state.answered).toBe(0);
      expect(state.phase.title).toBe("Aquecimento");
      expect(state.progress).toBe(0);
    }
  });

  it("renders the map on Central and the phase bar in Estudos", () => {
    for (const id of ["game-journey", "game-phase-steps", "game-phase-label", "game-phase-count", "game-phase-progress", "game-phase-next", "game-play-now", "game-quick-checkin-open", "game-quick-status", "study-phase-label", "study-phase-count", "study-phase-progress", "study-phase-next"]) {
      expect(page).toContain(`id="${id}"`);
    }
    expect(page).toContain("Mapa do jogo");
    expect(page).toContain("Pular um dia não tira ponto nenhum");
    expect(app).toContain("function renderGameJourney()");
    expect(app).toContain("renderGameJourney();");
  });

  it("refreshes the journey after every answer and on every render", () => {
    expect(app).toContain("renderAchievementGallery(newlyUnlocked ? newlyUnlocked.id : undefined); saveStudyProgress(); renderGameJourney();");
    expect(app).toMatch(/function renderStudy\(\) \{\n  renderAchievementGallery\(\);\n  renderGameJourney\(\);/);
  });

  it("keeps the points formula exactly as before", () => {
    expect(app).toContain("const pointsAwarded = correct ? (/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2) : 0;");
    expect(app).not.toContain("studyPointBalance -=");
    expect(migrations.filter((name) => /game-journey|jornada|quick-checkin|phase5/i.test(name))).toEqual([]);
  });
});

describe("instant Bem-estar quick check-in", () => {
  it("accepts a partial check-in — everything is optional", () => {
    expect(validateQuickCheckin({})).toEqual({ mood: null, trigger: null, alcohol: null });
    expect(validateQuickCheckin({ mood: 4 })).toEqual({ mood: 4, trigger: null, alcohol: null });
    expect(validateQuickCheckin({ mood: 2, trigger: "estresse", alcohol: "sim" })).toEqual({ mood: 2, trigger: "estresse", alcohol: "sim" });
    expect(validateQuickCheckin({ alcohol: "não" })).toEqual({ mood: null, trigger: null, alcohol: "não" });
  });

  it("rejects out-of-range values instead of guessing", () => {
    expect(validateQuickCheckin({ mood: 0 })).toBeNull();
    expect(validateQuickCheckin({ mood: 6 })).toBeNull();
    expect(validateQuickCheckin({ mood: "bom" })).toBeNull();
    expect(validateQuickCheckin({ trigger: "trabalho" })).toBeNull();
    expect(validateQuickCheckin({ alcohol: "um pouco" })).toBeNull();
    expect(validateQuickCheckin(null)).toBeNull();
    expect(validateQuickCheckin("ok")).toBeNull();
  });

  it("creates no record for an empty check-in or a bad date", () => {
    expect(quickCheckinEntry({ mood: null, trigger: null, alcohol: null }, "2026-12-07")).toBeNull();
    expect(quickCheckinEntry({ mood: 3, trigger: null, alcohol: null }, "07/12/2026")).toBeNull();
    expect(quickCheckinEntry({ mood: 3, trigger: null, alcohol: null }, "2026-12-07")).toEqual({ date: "2026-12-07", mood: 3, trigger: null, alcohol: null });
    expect(quickCheckinEntry(null, "2026-12-07")).toBeNull();
  });

  it("stores quick check-ins locally, in the same Bem-estar key, without Supabase", () => {
    const block = app.slice(app.indexOf("// Fase 5 — o sistema vira um jogo."), app.indexOf("// Fim da Fase 5."));
    expect(block.length).toBeGreaterThan(1000);
    expect(block).not.toContain("supabase");
    expect(block).not.toContain("fetch(");
    expect(app).toContain("quickCheckins: []");
    expect(page).toContain('id="quick-checkin-modal"');
    expect(page).toContain('id="quick-checkin-save"');
    expect(page).toContain('id="quick-checkin-skip"');
    expect(page).toContain("Agora não — sem problema");
    expect(page).toContain("pular não tira ponto nenhum");
    expect(app).toContain("function saveQuickCheckin()");
    expect(app).toContain("function openQuickCheckin()");
    expect(app).toContain("function closeQuickCheckin()");
  });

  it("normalizes quick check-ins and drops empty or invalid ones", () => {
    const initial = extractFunction(app, "initialBemestarData");
    const normalize = extractFunction(app, "normalizeBemestarData");
    const normalizeBemestarData = new Function(`${triggerTags}; ${dailyTaskPool}; ${initial}; ${normalize}; return normalizeBemestarData;`)();
    const kept = normalizeBemestarData({
      quickCheckins: [
        { date: "2026-12-07", mood: 4, trigger: "estresse", alcohol: "não" },
        { date: "2026-12-06", mood: null, trigger: null, alcohol: "sim" },
        { date: "2026-12-05", mood: "alto", trigger: "trabalho", alcohol: "um pouco" },
        { date: "ontem", mood: 3, trigger: null, alcohol: null }
      ]
    });
    expect(kept.quickCheckins).toEqual([
      { date: "2026-12-07", mood: 4, trigger: "estresse", alcohol: "não" },
      { date: "2026-12-06", mood: null, trigger: null, alcohol: "sim" }
    ]);
    // Humor fora da escala é limitado a 1–5, como no check-in completo.
    expect(normalizeBemestarData({ quickCheckins: [{ date: "2026-12-07", mood: 9, trigger: null, alcohol: null }] }).quickCheckins).toEqual([
      { date: "2026-12-07", mood: 5, trigger: null, alcohol: null }
    ]);
    const legacy = normalizeBemestarData({ checkins: [] });
    expect(legacy.quickCheckins).toEqual([]);
    expect(legacy.checkins).toEqual([]);
  });
});

describe("mobile-first game UI", () => {
  it("loads the game stylesheet and uses large touch targets", () => {
    expect(page).toContain('href="game-journey.css"');
    expect(gameStyles).toContain(".game-touch-button");
    expect(gameStyles).toContain("min-height: 48px");
    expect(gameStyles).toContain(".quick-checkin-option");
    expect(gameStyles).toContain("@media (max-width: 560px)");
  });

  it("respects reduced motion and never overflows the phone screen", () => {
    expect(gameStyles).toContain("@media (prefers-reduced-motion: reduce)");
    expect(gameStyles).toContain("overflow-x: hidden");
    expect(gameStyles).toContain("flex-wrap: wrap");
  });
});
