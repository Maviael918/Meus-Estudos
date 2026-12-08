// Runtime validation coverage for Phase 10: one notification sound per
// situation, all synthesized with Web Audio (no files), wired to the
// matching moment and silenced by the existing sound toggle. Telegram has
// no per-message sound, so these sounds are in-app only.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractSequences() {
  const definition = app.match(/const FEEDBACK_SOUND_SEQUENCES = \{[\s\S]*?\n\};/)?.[0];
  expect(definition).toBeTruthy();
  const situationDefinition = app.match(/const SITUATION_SOUNDS = \{[\s\S]*?\n\};/)?.[0];
  expect(situationDefinition).toBeTruthy();
  return { definition, situationDefinition };
}

function loadRegistry() {
  const { definition, situationDefinition } = extractSequences();
  const sequenceFn = extractFunction(app, "feedbackSoundSequence");
  const totalDuration = extractFunction(app, "feedbackSoundTotalDuration");
  const situationFn = extractFunction(app, "situationSound");
  return new Function(
    `${definition}; ${situationDefinition}; ${sequenceFn}; ${totalDuration}; ${situationFn}; return { FEEDBACK_SOUND_SEQUENCES, SITUATION_SOUNDS, feedbackSoundSequence, feedbackSoundTotalDuration, situationSound };`
  )();
}

describe("one sound per situation", () => {
  it("maps each of the five situations to a distinct defined sound", () => {
    const { SITUATION_SOUNDS, FEEDBACK_SOUND_SEQUENCES } = loadRegistry();
    expect(Object.keys(SITUATION_SOUNDS).sort()).toEqual(["bemestar", "bomdia", "estudos", "financas", "tribunal"]);
    expect(SITUATION_SOUNDS.tribunal).toBe("siren");
    expect(SITUATION_SOUNDS.financas).toBe("cashregister");
    expect(SITUATION_SOUNDS.estudos).toBe("pageflip");
    expect(SITUATION_SOUNDS.bemestar).toBe("calmchime");
    expect(SITUATION_SOUNDS.bomdia).toBe("morning");
    const names = Object.values(SITUATION_SOUNDS);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(FEEDBACK_SOUND_SEQUENCES[name]).toBeDefined();
      expect(FEEDBACK_SOUND_SEQUENCES[name].length).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps every situation sound under 1.5 seconds and within safe limits", () => {
    const { SITUATION_SOUNDS, FEEDBACK_SOUND_SEQUENCES, feedbackSoundTotalDuration } = loadRegistry();
    for (const name of Object.values(SITUATION_SOUNDS)) {
      expect(feedbackSoundTotalDuration(name)).toBeGreaterThan(0);
      expect(feedbackSoundTotalDuration(name)).toBeLessThanOrEqual(1.5);
      for (const note of FEEDBACK_SOUND_SEQUENCES[name]) {
        expect(note.duration).toBeGreaterThan(0);
        expect(note.duration).toBeLessThanOrEqual(0.5);
        if (note.kind === "noise") {
          expect(note.filterFrequency).toBeGreaterThanOrEqual(500);
          expect(note.filterFrequency).toBeLessThanOrEqual(6000);
          expect(note.gain).toBeGreaterThan(0);
          expect(note.gain).toBeLessThanOrEqual(1);
        } else {
          expect(note.frequency).toBeGreaterThanOrEqual(100);
          expect(note.frequency).toBeLessThanOrEqual(2500);
        }
      }
    }
  });

  it("gives each sound a shape that matches its situation", () => {
    const { FEEDBACK_SOUND_SEQUENCES } = loadRegistry();
    const siren = FEEDBACK_SOUND_SEQUENCES.siren;
    expect(siren.length).toBeGreaterThanOrEqual(4);
    expect(new Set(siren.map((note) => note.frequency)).size).toBe(2);
    expect(siren[0].frequency).not.toBe(siren[1].frequency);
    const register = FEEDBACK_SOUND_SEQUENCES.cashregister;
    expect(Math.max(...register.map((note) => note.frequency))).toBeGreaterThan(1200);
    expect(Math.min(...register.map((note) => note.frequency))).toBeLessThan(300);
    const flip = FEEDBACK_SOUND_SEQUENCES.pageflip;
    expect(flip.length).toBeGreaterThanOrEqual(1);
    expect(flip.every((note) => note.kind === "noise")).toBe(true);
    for (const name of ["calmchime", "morning"]) {
      const notes = FEEDBACK_SOUND_SEQUENCES[name];
      expect(notes[notes.length - 1].frequency).toBeGreaterThan(notes[0].frequency);
      expect(notes.every((note) => note.type === "sine")).toBe(true);
    }
  });

  it("keeps the old generic sound names working", () => {
    const { FEEDBACK_SOUND_SEQUENCES } = loadRegistry();
    for (const name of ["correct", "wrong", "badge", "mission", "payment", "income", "expense", "reward", "checkin", "tap"]) {
      expect(FEEDBACK_SOUND_SEQUENCES[name]).toBeDefined();
    }
  });
});

describe("each sound plays in its moment", () => {
  it("plays the siren when a tribunal verdict is shown", () => {
    expect(app).toContain('playFeedback("siren", [40, 60, 40]);');
    expect(app).toContain("function submitTribunalCase(event)");
  });

  it("plays the page flip when a new study question opens", () => {
    expect(app).toContain('playFeedbackSound("pageflip");');
    expect(app).toContain("function startAdminPractice()");
  });

  it("plays the cash register for money in and keeps the low sound for money out", () => {
    expect(app).toContain('playFeedbackSound(type === "income" || status === "paid" ? "cashregister" : "expense");');
    expect(app).toContain('if (form.dataset.financeDebtPayment) playFeedbackSound("cashregister");');
  });

  it("plays the calm chime for health check-ins instead of the generic check-in sound", () => {
    expect(app.match(/playFeedbackSound\("calmchime"\);/g).length).toBeGreaterThanOrEqual(3);
    expect(app).not.toContain('playFeedbackSound("checkin");');
  });

  it("offers an in-app morning preview that plays the wake-up arpeggio", () => {
    expect(page).toContain('id="morning-preview-play"');
    expect(page).toContain('id="morning-preview-text"');
    expect(app).toContain('byId("morning-preview-play").addEventListener("click", () => { playFeedbackSound("morning"); });');
    expect(app).toContain('setText("morning-preview-text", morningTelegramMessage(studyDateValue(), { hearings: tribunalData.hearings }));');
  });
});

function makePlayer(soundOn) {
  const created = { oscillators: [], sources: [], filters: [], gains: [] };
  const gainNode = () => {
    const node = {
      gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {}
    };
    created.gains.push(node);
    return node;
  };
  const context = {
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    state: "running",
    resume: () => Promise.resolve(),
    createGain: gainNode,
    createOscillator: () => {
      const node = { type: "", frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
      created.oscillators.push(node);
      return node;
    },
    createBufferSource: () => {
      const node = { buffer: null, connect() {}, start() {}, stop() {} };
      created.sources.push(node);
      return node;
    },
    createBiquadFilter: () => {
      const node = { type: "", frequency: { value: 0 }, Q: { value: 0 }, connect() {} };
      created.filters.push(node);
      return node;
    },
    createBuffer: (channels, length) => {
      const buffer = { length, getChannelData: () => new Float32Array(length) };
      return buffer;
    }
  };
  const fakeWindow = { AudioContext: function () { return context; } };
  const { definition, situationDefinition } = extractSequences();
  const sequenceFn = extractFunction(app, "feedbackSoundSequence");
  const noiseFn = extractFunction(app, "getFeedbackNoiseBuffer");
  const contextFn = extractFunction(app, "getFeedbackAudioContext");
  const playerFn = extractFunction(app, "playFeedbackSound");
  const situationFn = extractFunction(app, "situationSound");
  const playSituationFn = extractFunction(app, "playSituationSound");
  const player = new Function(
    "window",
    `${definition}; ${situationDefinition}; const FEEDBACK_SOUND_VOLUME = 0.14; let feedbackAudioContext = null; let feedbackNoiseBuffer = null; let feedbackSoundOn = ${soundOn}; ${sequenceFn}; ${noiseFn}; ${contextFn}; ${playerFn}; ${situationFn}; ${playSituationFn}; return { playFeedbackSound, playSituationSound, situationSound };`
  )(fakeWindow);
  return { player, created };
}

describe("the player schedules the sounds and respects the toggle", () => {
  it("plays the siren as alternating oscillators and the page flip as filtered noise", () => {
    const { player, created } = makePlayer(true);
    expect(player.playFeedbackSound("siren")).toBe(true);
    expect(created.oscillators.length).toBe(6);
    expect(created.oscillators.map((node) => node.frequency.value)).toEqual([660, 880, 660, 880, 660, 880]);
    expect(player.playFeedbackSound("pageflip")).toBe(true);
    expect(created.sources.length).toBe(2);
    expect(created.filters.length).toBe(2);
    expect(created.filters.map((node) => node.type)).toEqual(["bandpass", "bandpass"]);
    expect(created.filters.map((node) => node.frequency.value)).toEqual([1800, 3200]);
  });

  it("plays every situation through the registry with one call", () => {
    const { player, created } = makePlayer(true);
    for (const situation of ["tribunal", "financas", "estudos", "bemestar", "bomdia"]) {
      expect(player.playSituationSound(situation)).toBe(true);
    }
    expect(player.playSituationSound("inexistente")).toBe(false);
    expect(created.oscillators.length).toBeGreaterThan(0);
    expect(created.sources.length).toBe(2);
  });

  it("stays silent and schedules nothing when the sound toggle is off", () => {
    const { player, created } = makePlayer(false);
    expect(player.playFeedbackSound("siren")).toBe(false);
    expect(player.playSituationSound("tribunal")).toBe(false);
    expect(player.playFeedbackSound("morning")).toBe(false);
    expect(created.oscillators.length).toBe(0);
    expect(created.sources.length).toBe(0);
  });

  it("returns false for an unknown sound name", () => {
    const { player, created } = makePlayer(true);
    expect(player.playFeedbackSound("nao-existe")).toBe(false);
    expect(created.oscillators.length).toBe(0);
  });
});
