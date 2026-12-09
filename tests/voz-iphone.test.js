// Runtime validation coverage for Phase 16b: iPhone voice fix.
//
// On iPhone 14 the Phase 16 voice never spoke at all. The causes fixed
// here, each covered below:
//  (a) speakVoice() called cancel() right before every speak() — on iOS
//      Safari that can cancel the utterance that follows. Now it only
//      cancels when something is actually speaking.
//  (b) getVoices() returns empty on first load on iOS; voices only arrive
//      via voiceschanged. The list is now warmed up on voiceschanged and
//      speaking never depends on a picked voice (lang pt-BR is always set).
//  (c) Toggle and "Ouvir" clicks spoke without guaranteeing the voice was
//      unlocked. Every gesture entry point now unlocks first.
//  (d) A failed or swallowed first attempt used to fail silently. Now it
//      retries once shortly after and, if that fails too, shows a visible
//      toast instead of silence.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

const VOICE_FAILURE_TOAST = "Não consegui falar neste aparelho. Toque no microfone para tentar de novo.";

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0]
    || source.match(new RegExp(`const ${name} = \\d+;`))?.[0]
    || source.match(new RegExp(`const ${name} = [\\s\\S]*?\\n\\};`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

class FakeUtterance {
  constructor(text) {
    this.text = text;
    this.lang = "";
    this.rate = 1;
    this.volume = 1;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
  }
}

function makeSynth(options = {}) {
  const listeners = {};
  const synth = {
    speaking: false,
    pending: false,
    voices: options.voices || [],
    speakCalls: [],
    cancelCalls: 0,
    getVoicesCalls: 0,
    throwOnSpeak: options.throwOnSpeak || false,
    getVoices() { this.getVoicesCalls++; return this.voices; },
    addEventListener(event, fn) { (listeners[event] ||= []).push(fn); },
    cancel() { this.cancelCalls++; this.speaking = false; this.pending = false; },
    speak(utterance) {
      this.speakCalls.push(utterance);
      if (this.throwOnSpeak) throw new Error("speak falhou");
      this.pending = true;
    },
    __fire(event) { (listeners[event] || []).forEach((fn) => fn()); },
    __last() { return this.speakCalls[this.speakCalls.length - 1]; },
    __startLast() {
      const last = this.__last();
      this.speaking = true; this.pending = false;
      if (last && last.onstart) last.onstart();
      return last;
    },
    __endLast() {
      const last = this.__last();
      this.speaking = false; this.pending = false;
      if (last && last.onend) last.onend();
      return last;
    },
    __errorLast() {
      const last = this.__last();
      this.speaking = false; this.pending = false;
      if (last && last.onerror) last.onerror(new Error("erro de fala"));
      return last;
    },
  };
  return synth;
}

function makeFakeWindow(synth) {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    speechSynthesis: synth,
    setTimeout(fn, ms) { const id = nextId++; timers.set(id, { fn, at: now + (ms || 0) }); return id; },
    clearTimeout(id) { timers.delete(id); },
    __advance(ms) {
      const target = now + ms;
      for (let guard = 0; guard < 100; guard++) {
        let next = null;
        for (const [id, timer] of timers) {
          if (timer.at <= target && (!next || timer.at < next.timer.at)) next = { id, timer };
        }
        if (!next) break;
        timers.delete(next.id);
        now = next.timer.at;
        next.timer.fn();
      }
      now = target;
    },
  };
}

function loadVoiceRuntime(synth, toastCalls) {
  const src = [
    "let voiceOn = true;",
    "let voiceUnlocked = false;",
    "let voiceUnlockAttempted = false;",
    "let voiceUnlockUtterancePending = false;",
    "let voiceGreetingSpoken = false;",
    "let voiceCurrentKind = \"\";",
    "let voiceUtteranceToken = 0;",
    "let voiceWatchdogTimer = null;",
    "const voiceSpokenSections = new Set();",
    extractConst(app, "VOICE_FAILURE_TOAST"),
    extractConst(app, "VOICE_RETRY_DELAY_MS"),
    extractConst(app, "VOICE_SPEAK_WATCHDOG_MS"),
    extractConst(app, "VOICE_REPLAY_DELAY_MS"),
    extractConst(app, "VOICE_TIPS"),
    extractFunction(app, "voiceAvailable"),
    extractFunction(app, "voicePickPtBrVoice"),
    extractFunction(app, "voiceWarmUpVoices"),
    extractFunction(app, "voiceUnlockSpeech"),
    extractFunction(app, "voiceShowFailureToast"),
    extractFunction(app, "voiceHandleSpeakFailure"),
    extractFunction(app, "speakVoice"),
    extractFunction(app, "voiceSpeakAttempt"),
    extractFunction(app, "stopVoice"),
    extractFunction(app, "voiceTip"),
    extractFunction(app, "speakVoiceTip"),
    extractFunction(app, "speakVoiceTipAgain"),
    `return { speakVoice, voiceSpeakAttempt, voiceUnlockSpeech, voiceWarmUpVoices, voicePickPtBrVoice, speakVoiceTip, speakVoiceTipAgain, stopVoice,
      get voiceUnlocked() { return voiceUnlocked; },
      get voiceUnlockAttempted() { return voiceUnlockAttempted; },
      get voiceCurrentKind() { return voiceCurrentKind; },
      get voiceUtteranceToken() { return voiceUtteranceToken; } };`,
  ].join("\n");
  const win = makeFakeWindow(synth);
  const factory = new Function("window", "SpeechSynthesisUtterance", "showToast", src);
  const api = factory(win, FakeUtterance, (message, type) => toastCalls.push({ message, type }));
  return { api, win, synth };
}

function unlockedHarness(synth, toastCalls) {
  const harness = loadVoiceRuntime(synth, toastCalls);
  harness.api.voiceUnlockSpeech();
  return harness;
}

describe("cancel() só quando algo está falando (bug do iOS)", () => {
  it("não chama cancel() quando nada está falando", () => {
    const synth = makeSynth();
    const { api } = unlockedHarness(synth, []);
    const before = synth.speakCalls.length;
    expect(api.speakVoice("Olá, vamos estudar.", "tip")).toBe(true);
    expect(synth.cancelCalls).toBe(0);
    expect(synth.speakCalls.length).toBe(before + 1);
    expect(synth.__last().lang).toBe("pt-BR");
  });

  it("não tem mais o cancel() incondicional antes do speak()", () => {
    expect(app).not.toContain("    window.speechSynthesis.cancel();\n    const utterance");
    expect(app).toContain("if (window.speechSynthesis.speaking || window.speechSynthesis.pending)");
  });

  it("cancela quando algo já está falando", () => {
    const synth = makeSynth();
    const { api, win } = unlockedHarness(synth, []);
    win.__advance(1000);
    synth.speaking = true;
    synth.pending = false;
    expect(api.speakVoice("Nova dica.", "tip")).toBe(true);
    expect(synth.cancelCalls).toBe(1);
    expect(synth.__last().text).toBe("Nova dica.");
  });
});

describe("aquecimento das vozes no iOS (voiceschanged)", () => {
  it("registra o voiceschanged e aquece a lista com getVoices()", () => {
    expect(app).toContain('addEventListener("voiceschanged", voiceWarmUpVoices)');
    expect(app).toContain("function voiceWarmUpVoices");
    const synth = makeSynth();
    const { api } = loadVoiceRuntime(synth, []);
    expect(api.voiceWarmUpVoices()).toBe(true);
    expect(synth.getVoicesCalls).toBe(1);
  });

  it("fala mesmo sem nenhuma voz carregada, com lang pt-BR", () => {
    const synth = makeSynth({ voices: [] });
    const { api } = unlockedHarness(synth, []);
    expect(api.voicePickPtBrVoice()).toBeNull();
    expect(api.speakVoice("Teste sem voz carregada.", "tip")).toBe(true);
    const spoken = synth.__last();
    expect(spoken.lang).toBe("pt-BR");
    expect(spoken.voice).toBeNull();
  });

  it("prefere a voz pt-BR quando as vozes já chegaram", () => {
    const synth = makeSynth({ voices: [{ lang: "en-US" }, { lang: "pt-PT" }, { lang: "pt-BR" }] });
    const { api } = unlockedHarness(synth, []);
    expect(api.voicePickPtBrVoice().lang).toBe("pt-BR");
    api.speakVoice("Teste com voz.", "tip");
    expect(synth.__last().voice.lang).toBe("pt-BR");
  });
});

describe("desbloqueio em todo gesto de voz", () => {
  it("o desbloqueio fala uma frase mínima e silenciosa no primeiro gesto", () => {
    const synth = makeSynth();
    const { api } = loadVoiceRuntime(synth, []);
    expect(api.voiceUnlocked).toBe(false);
    expect(api.voiceUnlockSpeech()).toBe(true);
    expect(api.voiceUnlocked).toBe(true);
    expect(api.voiceUnlockAttempted).toBe(true);
    const unlock = synth.__last();
    expect(unlock.volume).toBe(0);
    expect(unlock.lang).toBe("pt-BR");
  });

  it("o botão do microfone desbloqueia a voz antes de ligar", () => {
    expect(app).toContain("byId(\"voice-toggle\").addEventListener(\"click\", () => {\n  voiceUnlockSpeech();");
  });

  it("o primeiro toque desbloqueia a voz antes da saudação", () => {
    expect(app).toContain("voiceUnlockSpeech();\n  if (!speakVoiceGreeting()) speakVoiceTip(currentSection);");
  });

  it("o botão Ouvir desbloqueia a voz e fala a dica de novo", () => {
    const synth = makeSynth();
    const { api } = loadVoiceRuntime(synth, []);
    expect(api.voiceUnlocked).toBe(false);
    expect(api.speakVoiceTipAgain("estudos")).toBe(true);
    expect(api.voiceUnlocked).toBe(true);
    expect(synth.__last().text).toContain("jogo");
  });

  it("o Ouvir adia a fala quando algo está falando, em vez de cancelar e falar junto", () => {
    const synth = makeSynth();
    const toastCalls = [];
    const { api, win } = unlockedHarness(synth, toastCalls);
    win.__advance(1000);
    synth.speaking = true;
    synth.pending = false;
    const callsBefore = synth.speakCalls.length;
    expect(api.speakVoiceTipAgain("central")).toBe(true);
    expect(synth.cancelCalls).toBe(1);
    expect(synth.speakCalls.length).toBe(callsBefore);
    win.__advance(120);
    expect(synth.speakCalls.length).toBe(callsBefore + 1);
    expect(synth.__last().text).toContain("Aqui fica tudo");
  });
});

describe("tentativa e aviso quando a fala falha", () => {
  it("tenta de novo uma vez quando o speak() lança erro e avisa no fim", () => {
    const synth = makeSynth({ throwOnSpeak: true });
    const toastCalls = [];
    const { api, win } = unlockedHarness(synth, toastCalls);
    expect(api.speakVoice("Olá.", "tip")).toBe(false);
    expect(toastCalls.length).toBe(0);
    win.__advance(600);
    expect(synth.speakCalls.length).toBeGreaterThanOrEqual(3);
    expect(toastCalls.length).toBe(1);
    expect(toastCalls[0].message).toBe(VOICE_FAILURE_TOAST);
    expect(toastCalls[0].type).toBe("error");
  });

  it("tenta de novo uma vez quando a fala dá erro e avisa se falhar de novo", () => {
    const synth = makeSynth();
    const toastCalls = [];
    const { api, win } = unlockedHarness(synth, toastCalls);
    expect(api.speakVoice("Olá.", "tip")).toBe(true);
    synth.__errorLast();
    expect(toastCalls.length).toBe(0);
    win.__advance(600);
    expect(synth.speakCalls.length).toBe(3);
    synth.__errorLast();
    expect(toastCalls.length).toBe(1);
    expect(toastCalls[0].message).toBe(VOICE_FAILURE_TOAST);
  });

  it("não avisa quando a segunda tentativa funciona", () => {
    const synth = makeSynth();
    const toastCalls = [];
    const { api, win } = unlockedHarness(synth, toastCalls);
    expect(api.speakVoice("Olá.", "tip")).toBe(true);
    synth.__errorLast();
    win.__advance(600);
    synth.__startLast();
    expect(toastCalls.length).toBe(0);
  });

  it("tenta de novo quando a fala é engolida sem começar e sem erro", () => {
    const synth = makeSynth();
    const toastCalls = [];
    const { api, win } = unlockedHarness(synth, toastCalls);
    expect(api.speakVoice("Olá.", "tip")).toBe(true);
    // iOS engoliu a frase: nem onstart, nem erro, nem speaking/pending.
    synth.speaking = false;
    synth.pending = false;
    win.__advance(1500);
    win.__advance(600);
    expect(synth.speakCalls.length).toBe(3);
    synth.__startLast();
    expect(toastCalls.length).toBe(0);
  });

  it("avisa quando a tentativa também é engolida", () => {
    const synth = makeSynth();
    const toastCalls = [];
    const { api, win } = unlockedHarness(synth, toastCalls);
    expect(api.speakVoice("Olá.", "tip")).toBe(true);
    synth.speaking = false;
    synth.pending = false;
    win.__advance(1500);
    win.__advance(600);
    synth.speaking = false;
    synth.pending = false;
    win.__advance(1500);
    expect(toastCalls.length).toBe(1);
    expect(toastCalls[0].message).toBe(VOICE_FAILURE_TOAST);
  });

  it("o texto do aviso existe no app e é mostrado como erro", () => {
    expect(app).toContain(`const VOICE_FAILURE_TOAST = "${VOICE_FAILURE_TOAST}";`);
    expect(app).toContain('showToast(VOICE_FAILURE_TOAST, "error")');
  });
});
