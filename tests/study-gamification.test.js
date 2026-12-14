// Runtime validation coverage for Phase 2 gamification: XP/levels, day streak,
// daily missions, timed challenge, flashcards and badge celebration.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const rewards = readFileSync(new URL("../study-rewards.css", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

describe("study XP and levels", () => {
  it("derives the level purely from the point balance, 100 XP per level", () => {
    const helper = app.match(/const STUDY_XP_PER_LEVEL = 100;\nfunction studyLevel\(points\) \{[\s\S]*?\n\}/)?.[0];
    expect(helper).toBeTruthy();
    const studyLevel = new Function(`${helper}; return studyLevel;`)();
    expect(studyLevel(0)).toEqual({ level: 1, xpInLevel: 0, xpToNextLevel: 100, xpPerLevel: 100, totalPoints: 0 });
    expect(studyLevel(99)).toEqual({ level: 1, xpInLevel: 99, xpToNextLevel: 1, xpPerLevel: 100, totalPoints: 99 });
    expect(studyLevel(100)).toEqual({ level: 2, xpInLevel: 0, xpToNextLevel: 100, xpPerLevel: 100, totalPoints: 100 });
    expect(studyLevel(250)).toEqual({ level: 3, xpInLevel: 50, xpToNextLevel: 50, xpPerLevel: 100, totalPoints: 250 });
    expect(studyLevel(1000)).toEqual({ level: 11, xpInLevel: 0, xpToNextLevel: 100, xpPerLevel: 100, totalPoints: 1000 });
    expect(studyLevel(-5)).toEqual({ level: 1, xpInLevel: 0, xpToNextLevel: 100, xpPerLevel: 100, totalPoints: 0 });
  });

  it("renders the level bar in Estudos and refreshes it with the gallery", () => {
    expect(page).toContain('id="study-level-label"');
    expect(page).toContain('id="study-level-xp-text"');
    expect(page).toContain('id="study-level-progress"');
    expect(app).toContain("studyLevel(studyPointBalance)");
    expect(app).toContain('byId("study-level-label").textContent = `Nível ${formatNumber(level.level)}`');
    expect(app).toContain('byId("study-level-progress").style.width');
    expect(app).toContain("Nível ${formatNumber(level.level)}");
  });

  it("keeps points as the only level input, with no new state or migration", () => {
    expect(app).toContain("function studyLevel(points)");
    expect(migrations.filter((name) => /gamific|mission|desafio|flashcard|study_(xp|level)/i.test(name))).toEqual([]);
  });
});

describe("study day streak display", () => {
  it("shows the current and best day streak from the existing fields", () => {
    expect(page).toContain('id="study-day-streak"');
    expect(app).toContain('byId("study-day-streak").textContent');
    expect(app).toContain("studyProgress.achievements.activeDayStreak");
    expect(app).toContain("studyProgress.achievements.bestActiveDayStreak");
  });

  it("does not change how the streak advances", () => {
    expect(app).toContain("dayDistance(progress.lastActiveDate, today)");
    expect(app).toContain("if (elapsed === 1) progress.activeDayStreak++; else if (elapsed !== 0) progress.activeDayStreak = 1;");
  });
});

describe("daily missions", () => {
  it("defines three small missions tied to existing activity", () => {
    const definition = app.match(/const DAILY_MISSIONS = \[[\s\S]*?\n\];/)?.[0];
    expect(definition).toBeTruthy();
    const missions = new Function(`${definition}; return DAILY_MISSIONS;`)();
    expect(missions).toEqual([
      expect.objectContaining({ target: 5, kind: "answered" }),
      expect.objectContaining({ target: 3, kind: "correct" }),
      expect.objectContaining({ target: 10, kind: "minutes" })
    ]);
  });

  it("stores missions inside achievements and migrates old progress forward", () => {
    expect(app).toContain("missionDay: null, missionsToday: { answered: 0, correct: 0, minutes: 0 }");
    expect(app).toContain("missionsToday: {");
    const initial = extractFunction(app, "initialStudyProgress");
    const normalize = extractFunction(app, "normalizeStudyProgress");
    // Fase 37: normalizeStudyProgress agora normaliza também a fila de
    // revisão (errorReview); o teste precisa avaliar o auxiliar junto.
    const normalizeErrorReview = extractFunction(app, "normalizeStudyErrorReview");
    // Fase 44: idem para a marcação "com ajuda" (helpRequests).
    const normalizeHelpRequests = extractFunction(app, "normalizeStudyHelpRequests");
    // Fase 46: idem para a agenda de manutenção do carro
    // (carMaintenance), que viaja no mesmo JSON sincronizado.
    const carMaintenanceBlock = app.match(/const CAR_MAINTENANCE_SOON_DAYS[\s\S]*?\/\/ Fim do bloco puro da Fase 46\./)?.[0];
    expect(carMaintenanceBlock).toBeTruthy();
    const normalizeStudyProgress = new Function(`const STUDY_HELP_REQUESTS_MAX = 100; ${carMaintenanceBlock}\n; ${initial}; ${normalizeErrorReview}; ${normalizeHelpRequests}; ${normalize}; return normalizeStudyProgress;`)();
    const kept = normalizeStudyProgress({
      version: 1,
      adminCursor: 3,
      achievements: { totalAnswered: 10, points: 250, missionDay: "2026-12-06", missionsToday: { answered: 5, correct: 3, minutes: 10 } }
    });
    expect(kept.achievements.points).toBe(250);
    expect(kept.achievements.totalAnswered).toBe(10);
    expect(kept.achievements.missionDay).toBe("2026-12-06");
    expect(kept.achievements.missionsToday).toEqual({ answered: 5, correct: 3, minutes: 10 });
    expect(kept.errorReview).toEqual([]);
    expect(kept.helpRequests).toEqual([]);
    expect(kept.carMaintenance).toEqual({ initialized: false, currentKm: null, items: [], updatedAt: null });
    const legacy = normalizeStudyProgress({ version: 1, adminCursor: 0, achievements: { totalAnswered: 40, points: 120 } });
    expect(legacy.achievements.points).toBe(120);
    expect(legacy.achievements.totalAnswered).toBe(40);
    expect(legacy.achievements.missionDay).toBeNull();
    expect(legacy.achievements.missionsToday).toEqual({ answered: 0, correct: 0, minutes: 0 });
    const invalid = normalizeStudyProgress({ achievements: { missionDay: "ontem", missionsToday: { answered: -2, correct: "x", minutes: 4 } } });
    expect(invalid.achievements.missionDay).toBeNull();
    expect(invalid.achievements.missionsToday).toEqual({ answered: 0, correct: 0, minutes: 4 });
  });

  it("resets missions on day rollover and counts answers without awarding points", () => {
    expect(app).toContain("function ensureDailyMissions()");
    expect(app).toContain("if (achievements.missionDay !== today)");
    expect(app).toContain("recordDailyMissionAnswer(correct);");
    const recorder = extractFunction(app, "recordDailyMissionAnswer");
    expect(recorder).not.toContain("studyPointBalance");
    expect(recorder).not.toContain("points");
    expect(app).toContain("addDailyMissionMinutes(elapsed)");
    expect(app).toContain("addDailyMissionMinutes(1)");
  });

  it("renders the mission list under the existing mission card, keeping its ids", () => {
    for (const id of ["mission-icon", "mission-count", "mission-title", "mission-description", "mission-progress-text", "mission-progress", "mission-reward-label", "mission-reward"]) {
      expect(page).toContain(`id="${id}"`);
    }
    expect(page).toContain('id="daily-missions-list"');
    expect(page).toContain("As missões não dão pontos extras");
    expect(app).toContain("function renderDailyMissions()");
    expect(app).toContain("renderDailyMissions();");
  });
});

describe("timed study challenge", () => {
  it("offers a 5-minute, 10-question challenge reusing the question modal", () => {
    expect(page).toContain('id="start-study-challenge"');
    expect(app).toContain("const STUDY_CHALLENGE_DURATION_SECONDS = 300;");
    expect(app).toContain("const STUDY_CHALLENGE_TOTAL_QUESTIONS = 10;");
    expect(app).toContain("function startStudyChallenge()");
    expect(app).toContain("function endStudyChallenge(reason)");
    expect(app).toContain("function startChallengeQuestion()");
    expect(app).toContain("function advanceStudyQuestion()");
    expect(app).toContain("DESAFIO · ${formatStudyDuration(studyChallenge.remainingSeconds)}");
    const loader = extractFunction(app, "startChallengeQuestion");
    expect(loader).toContain("startAdminPractice();");
  });

  it("awards points only through the existing per-answer flow, with no bonus", () => {
    expect(app).toContain("studyChallenge.points += pointsAwarded;");
    expect(app).not.toContain("challengeBonus");
    expect(app.match(/recordStudyAnswer\(/g).length).toBe(1);
    expect(app).toContain("const pointsAwarded = recordStudyResponse(question, correct);");
  });

  it("counts each challenge question once and ends with a summary", () => {
    expect(app).toContain("studyChallenge.lastCountedQuestionId !== question.id");
    expect(app).toContain('byId("study-next-question").textContent = "Ver resultado →"');
    expect(app).toContain("Pontos ganhos: ${formatNumber(result.points)}.");
    expect(app).toContain('nextButton.textContent = "Fechar desafio"');
    expect(app).toContain('byId("start-study-challenge").addEventListener("click", startStudyChallenge)');
  });
});

describe("study flashcards", () => {
  it("opens a flashcard modal with front, answer and explanation", () => {
    expect(page).toContain('id="study-flashcard-modal"');
    expect(page).toContain('id="study-flashcard-front"');
    expect(page).toContain('id="study-flashcard-back"');
    expect(page).toContain('id="study-flashcard-answer"');
    expect(page).toContain('id="study-flashcard-explanation"');
    expect(page).toContain('id="study-flashcard-flip"');
    expect(page).toContain('id="study-flashcard-next"');
    expect(app).toContain("function openStudyFlashcards()");
    expect(app).toContain("function loadNextStudyFlashcard()");
    expect(app).toContain("function flipStudyFlashcard()");
    expect(app).toContain("function closeStudyFlashcards()");
  });

  it("draws cards statelessly from the question bank without spaced repetition", () => {
    const loader = extractFunction(app, "loadNextStudyFlashcard");
    expect(loader).toContain("window.pernambucoQuestionBank.nextQuestion(studyFlashcardCursor, subjectFilter)");
    expect(loader).not.toContain("adminCursor");
    expect(app).not.toContain("spacedRepetition");
    expect(app).not.toContain("flashcardDue");
    expect(app).not.toContain("nextReview");
  });
});

describe("badge celebration", () => {
  it("celebrates a newly unlocked badge in its own modal while the toast still fires", () => {
    expect(page).toContain('id="study-badge-modal"');
    expect(page).toContain('id="study-badge-title"');
    expect(page).toContain('id="study-badge-description"');
    expect(page).toContain('id="close-study-badge"');
    expect(page).toContain('id="study-badge-done"');
    expect(app).toContain("function openStudyBadgeCelebration(badge)");
    expect(app).toContain("function closeStudyBadgeCelebration()");
    expect(app).toContain("openStudyBadgeCelebration(newlyUnlocked)");
    expect(app).toContain("if (newlyUnlocked) { showToast(`Novo selo conquistado: ${newlyUnlocked.title}!`, \"success\"); openStudyBadgeCelebration(newlyUnlocked); }");
    expect(app).toContain('byId("study-badge-modal").addEventListener("click"');
  });

  it("keeps the existing point and badge rules untouched", () => {
    expect(app).toContain("const pointsAwarded = correct ? (/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2) : 0;");
    expect(app).toContain("function getStudyAchievements()");
  });
});

describe("light moving icons", () => {
  it("animates icons with transform-only keyframes inside a small amplitude", () => {
    for (const name of ["study-float", "study-wiggle", "study-badge-pop"]) {
      expect(rewards).toContain(`@keyframes ${name}`);
    }
    const keyframes = rewards.slice(rewards.indexOf("@keyframes study-float"));
    expect(keyframes).toContain("transform: translateY(-3px)");
    expect(keyframes).toContain("transform: rotate(-3deg)");
    expect(keyframes).toContain("transform: scale(0.92)");
    const translations = [...rewards.matchAll(/translateY\((-?\d+)px\)/g)].map((match) => Math.abs(Number(match[1])));
    expect(Math.max(...translations)).toBeLessThanOrEqual(3);
    const rotations = [...rewards.matchAll(/rotate\((-?\d+)deg\)/g)].map((match) => Math.abs(Number(match[1])));
    expect(Math.max(...rotations)).toBeLessThanOrEqual(6);
    const keyframeBodies = [...rewards.matchAll(/@keyframes [^{]+\{([\s\S]*?)\n\}/g)].map((match) => match[1]);
    expect(keyframeBodies.length).toBeGreaterThanOrEqual(3);
    for (const body of keyframeBodies) {
      expect(body).not.toMatch(/background|color|opacity/);
    }
  });

  it("applies the motion to the study icons and suppresses it for reduced motion", () => {
    for (const selector of [".brand-icon", ".study-timer-icon", ".study-hub-icon", ".system-launcher-icon", ".achievement-seal-icon", ".study-icon"]) {
      expect(rewards).toContain(selector);
    }
    expect(rewards).toContain("animation: study-float 3.2s ease-in-out infinite;");
    expect(rewards).toContain("animation: study-wiggle 3.2s ease-in-out infinite;");
    expect(rewards).toContain("@media (prefers-reduced-motion: reduce)");
    expect(rewards).toContain("animation: none;");
    expect(styles).toContain("prefers-reduced-motion");
  });
});
