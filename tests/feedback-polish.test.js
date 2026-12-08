// Runtime validation coverage for Phase 4 feedback polish: vibrant pulsing
// badges, typed alerts, Web Audio sounds (no files) with a persisted toggle,
// and wiring into the existing study, finance, car and well-being flows.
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

describe("feedback sounds are generated in code, with no audio files", () => {
  it("defines one sequence per feedback moment, all short and under one second", () => {
    const definition = app.match(/const FEEDBACK_SOUND_SEQUENCES = \{[\s\S]*?\n\};/)?.[0];
    expect(definition).toBeTruthy();
    const sequences = new Function(`${definition}; return FEEDBACK_SOUND_SEQUENCES;`)();
    for (const name of ["correct", "wrong", "badge", "mission", "payment", "expense", "tap"]) {
      expect(sequences[name]).toBeDefined();
      expect(sequences[name].length).toBeGreaterThanOrEqual(1);
    }
    const sequenceFn = extractFunction(app, "feedbackSoundSequence");
    const totalDuration = extractFunction(app, "feedbackSoundTotalDuration");
    const feedbackSoundTotalDuration = new Function(
      `${definition}; ${sequenceFn}; ${totalDuration}; return feedbackSoundTotalDuration;`
    )();
    for (const name of Object.keys(sequences)) {
      for (const note of sequences[name]) {
        if (note.kind === "noise") {
          expect(note.filterFrequency).toBeGreaterThanOrEqual(500);
          expect(note.filterFrequency).toBeLessThanOrEqual(6000);
        } else {
          expect(note.frequency).toBeGreaterThanOrEqual(100);
          expect(note.frequency).toBeLessThanOrEqual(2000);
        }
        expect(note.duration).toBeGreaterThan(0);
        expect(note.duration).toBeLessThanOrEqual(0.5);
      }
      expect(feedbackSoundTotalDuration(name)).toBeLessThan(1);
    }
    expect(sequences.badge.length).toBeGreaterThanOrEqual(3);
    expect(sequences.correct[1].frequency).toBeGreaterThan(sequences.correct[0].frequency);
    expect(sequences.wrong[1].frequency).toBeLessThan(sequences.wrong[0].frequency);
  });

  it("uses the Web Audio API with oscillators and no external audio", () => {
    expect(app).toContain("window.AudioContext || window.webkitAudioContext");
    expect(app).toContain("createOscillator()");
    expect(app).toContain("createGain()");
    expect(app).toContain("function playFeedbackSound(name)");
    expect(app).toContain("function getFeedbackAudioContext()");
    expect(app).not.toContain(".mp3");
    expect(app).not.toContain(".wav");
    expect(app).not.toContain(".ogg");
    expect(app).not.toContain("new Audio(");
    expect(app).not.toContain("Audio(");
    expect(app).toContain("FEEDBACK_SOUND_VOLUME = 0.14");
  });

  it("keeps the sound on by default, persists the choice and resumes audio on first interaction", () => {
    expect(page).toContain('id="sound-toggle"');
    expect(page).toContain('aria-pressed="true"');
    expect(app).toContain('const FEEDBACK_SOUND_STORAGE_KEY = "meus-estudos-sons-v1";');
    expect(app).toContain('localStorage.getItem(FEEDBACK_SOUND_STORAGE_KEY) !== "off"');
    expect(app).toContain("function applyFeedbackSoundPreference()");
    expect(app).toContain("function setFeedbackSoundEnabled(enabled)");
    expect(app).toContain('byId("sound-toggle").addEventListener("click"');
    expect(app).toContain('state === "suspended"');
    expect(app).toContain('"pointerdown", "keydown"');
    expect(app).toContain("getFeedbackAudioContext(); }, { once: true }");
  });

  it("offers an optional guarded haptic for mobile and never errors on desktop", () => {
    expect(app).toContain("function playFeedbackHaptic(pattern)");
    expect(app).toContain("navigator.vibrate");
    expect(app).toContain("function playFeedback(name, hapticPattern)");
  });
});

describe("typed alerts", () => {
  it("gives showToast a type with icon and color for success, error, warning and info", () => {
    expect(app).toContain("function showToast(message, type = \"info\")");
    expect(app).toContain("const FEEDBACK_TOAST_TYPES = {");
    for (const type of ["success", "error", "warning", "info"]) {
      expect(app).toContain(`${type}: { icon:`);
      expect(styles).toContain(`.toast[data-type="${type}"]`);
    }
    expect(app).toContain("toast.dataset.type = kind;");
    expect(app).toContain("kind === \"error\" ? 4200 : 2800");
    expect(styles).toContain(".toast-icon");
    expect(styles).toContain("pointer-events:none");
  });

  it("keeps the toast visible on mobile without blocking the next action", () => {
    expect(page).toContain('id="toast"');
    expect(page).toContain('role="status"');
    // Fase 14: a barra inferior passou a ter 2 fileiras (108px), então o
    // toast subiu para 126px + área segura para continuar visível acima dela.
    expect(styles).toContain("bottom:calc(126px + env(safe-area-inset-bottom, 0px))");
  });
});

describe("vibrant pulsing badges", () => {
  it("pulses unlocked seals with a glow and celebrates the newly unlocked one harder", () => {
    for (const name of ["study-badge-glow", "study-badge-celebrate"]) {
      expect(rewards).toContain(`@keyframes ${name}`);
    }
    expect(rewards).toContain(".achievement-card.is-unlocked .achievement-seal-icon");
    expect(rewards).toContain("animation: study-badge-glow 2.4s ease-in-out infinite;");
    expect(rewards).toContain(".achievement-card.is-newly-unlocked .achievement-seal-icon");
    expect(rewards).toContain("animation: study-badge-celebrate 0.9s ease-out 2");
    expect(rewards).toContain(".study-badge-card .study-badge-icon");
    expect(app).toContain("function renderAchievementGallery(highlightBadgeId)");
    expect(app).toContain('card.classList.add("is-newly-unlocked")');
    expect(app).toContain("renderAchievementGallery(newlyUnlocked ? newlyUnlocked.id : undefined)");
  });

  it("keeps the badge gallery layout and respects reduced motion", () => {
    expect(rewards).toContain("@media (prefers-reduced-motion: reduce)");
    expect(rewards).toContain(".achievement-card.is-newly-unlocked .achievement-seal-icon,");
    expect(rewards).toContain(".study-badge-card .study-badge-icon,");
    const keyframeBodies = [...rewards.matchAll(/@keyframes [^{]+\{([\s\S]*?)\n\}/g)].map((match) => match[1]);
    for (const body of keyframeBodies) {
      expect(body).not.toMatch(/background|color|opacity/);
    }
  });
});

describe("feedback wiring into the existing flows", () => {
  it("plays correct/wrong sounds and haptics when an answer is submitted", () => {
    expect(app).toContain('playFeedback("correct", [20]);');
    expect(app).toContain('playFeedback("wrong", [30, 50, 30]);');
    expect(app).toContain("const pointsAwarded = recordStudyResponse(question, correct);");
  });

  it("plays the badge fanfare from the celebration modal used by every unlock path", () => {
    expect(app).toContain("function openStudyBadgeCelebration(badge)");
    const celebration = extractFunction(app, "openStudyBadgeCelebration");
    expect(celebration).toContain('playFeedback("badge", [60, 60, 120]);');
  });

  it("announces a completed daily mission with sound instead of only rendering it", () => {
    expect(app).toContain("function announceCompletedDailyMissions(previousDone)");
    expect(app).toContain('showToast(`Missão concluída: ${mission.title}!`, "success");');
    expect(app).toContain('playFeedback("mission", [25, 40, 25]);');
    expect(app).toContain("announceCompletedDailyMissions(wasDone);");
  });

  it("plays payment/expense sounds when a finance transaction or debt payment is saved", () => {
    expect(app).toContain('playFeedbackSound(type === "income" || status === "paid" ? "cashregister" : "expense");');
    expect(app).toContain('if (form.dataset.financeDebtPayment) playFeedbackSound("cashregister");');
  });

  it("plays a soft sound when a car record, check-in or timer reward is saved", () => {
    expect(app).toContain('showToast("Check-in salvo.", "success");');
    expect(app).toContain('playFeedbackSound("calmchime");');
    expect(app).toContain('playFeedbackSound("reward");');
    expect(app).toContain('isEditing ? "Registro atualizado."');
  });

  it("changes no scoring, points or data rules", () => {
    expect(app).toContain("const pointsAwarded = correct ? (/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2) : 0;");
    expect(app).toContain("function getStudyAchievements()");
    expect(migrations.filter((name) => /feedback|sound|toast|badge/i.test(name))).toEqual([]);
  });
});
