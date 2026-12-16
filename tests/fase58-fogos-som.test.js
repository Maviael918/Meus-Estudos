// Fase 58 — áudio alto dos fogos ao completar a missão (e nas outras
// conquistas que já disparam os fogos visuais). Som sintetizado por Web
// Audio, sem arquivo externo, respeitando o liga/desliga de sons; nunca
// em resposta certa isolada.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = [^;]+;`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// Contexto de áudio falso: registra nós, ganhos e fontes iniciadas.
function makeFakeAudio({ soundOn = true } = {}) {
  const started = [];
  const gains = [];
  const param = () => ({
    value: 0,
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; }
  });
  const node = (kind) => ({
    kind, type: "", buffer: null, frequency: param(), gain: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    Q: param(), onended: null,
    connect() {}, disconnect() {},
    start(at) { started.push({ kind, at }); },
    stop() { this.stopped = true; }
  });
  const context = {
    currentTime: 10, sampleRate: 44100, destination: {},
    createGain: () => { const g = node("gain"); gains.push(g); return g; },
    createOscillator: () => node("oscillator"),
    createBufferSource: () => node("buffer"),
    createBiquadFilter: () => node("filter"),
    createDynamicsCompressor: () => node("compressor"),
    createBuffer: (channels, length) => ({ length, getChannelData: () => new Float32Array(length) })
  };
  const api = new Function(
    "context",
    `let feedbackSoundOn = ${soundOn};` +
    "let feedbackNoiseBuffer = null;" +
    "function getFeedbackAudioContext() { return context; }" +
    extractFunction(app, "getFeedbackNoiseBuffer") + ";" +
    extractConst(app, "CELEBRATION_FIREWORKS_SOUND_VOLUME") + ";" +
    extractConst(app, "CELEBRATION_FIREWORKS_SOUND_BURSTS") + ";" +
    "let celebrationFireworksSoundActive = null;" +
    extractFunction(app, "celebrationFireworksSoundPlan") + ";" +
    extractFunction(app, "stopCelebrationFireworksSound") + ";" +
    extractFunction(app, "playCelebrationFireworksSound") + ";" +
    "return { playCelebrationFireworksSound, stopCelebrationFireworksSound, celebrationFireworksSoundPlan, CELEBRATION_FIREWORKS_SOUND_VOLUME, setSoundOn(v) { feedbackSoundOn = v; } };"
  )(context);
  return { api, started, gains };
}

describe("Fase 58 — som alto dos fogos", () => {
  it("o plano de explosões acompanha os ~5s do visual", () => {
    const { api } = makeFakeAudio();
    const plan = api.celebrationFireworksSoundPlan();
    expect(plan.length).toBeGreaterThanOrEqual(7);
    expect(plan[0].delay).toBeLessThan(0.3);
    const last = plan[plan.length - 1];
    expect(last.delay + last.boomDuration).toBeLessThanOrEqual(5.4);
    expect(plan.every((burst) => burst.crackles > 0)).toBe(true);
  });

  it("toca alto: volume mestre perto do máximo, com compressor anti-clipping", () => {
    const { api, started, gains } = makeFakeAudio();
    expect(api.CELEBRATION_FIREWORKS_SOUND_VOLUME).toBeGreaterThanOrEqual(0.9);
    expect(api.playCelebrationFireworksSound()).toBe(true);
    // explosões (oscilador grave + corpo de ruído) e muitos estalos
    expect(started.filter((s) => s.kind === "oscillator").length).toBe(api.celebrationFireworksSoundPlan().length);
    expect(started.filter((s) => s.kind === "buffer").length).toBeGreaterThan(50);
    expect(app).toContain("createDynamicsCompressor");
    expect(gains.some((g) => g.gain.value === api.CELEBRATION_FIREWORKS_SOUND_VOLUME)).toBe(true);
  });

  it("não empilha: segunda chamada com o som ativo não toca de novo", () => {
    const { api, started } = makeFakeAudio();
    expect(api.playCelebrationFireworksSound()).toBe(true);
    const count = started.length;
    expect(api.playCelebrationFireworksSound()).toBe(false);
    expect(started.length).toBe(count);
  });

  it("respeita o liga/desliga de sons e parar encerra as fontes", () => {
    const off = makeFakeAudio({ soundOn: false });
    expect(off.api.playCelebrationFireworksSound()).toBe(false);
    expect(off.started).toHaveLength(0);

    const on = makeFakeAudio();
    expect(on.api.playCelebrationFireworksSound()).toBe(true);
    on.api.stopCelebrationFireworksSound();
    // depois de parar, pode tocar de novo numa próxima conquista
    expect(on.api.playCelebrationFireworksSound()).toBe(true);
  });

  it("desligar os sons no botão também corta o som dos fogos", () => {
    const fn = extractFunction(app, "setFeedbackSoundEnabled");
    expect(fn).toContain("if (!feedbackSoundOn) stopCelebrationFireworksSound();");
  });

  it("o som dispara junto dos fogos da missão e das conquistas, nunca no acerto", () => {
    const fireworks = extractFunction(app, "celebrationFireworks");
    expect(fireworks).toContain("playCelebrationFireworksSound();");
    // missão concluída continua sendo um dos gatilhos dos fogos
    const mission = extractFunction(app, "announceCompletedDailyMissions");
    expect(mission).toContain("celebrationFireworks();");
    // resposta certa isolada não chama fogos nem o som
    const submit = extractFunction(app, "submitStudyAnswer");
    expect(submit).not.toContain("celebrationFireworks");
    expect(submit).not.toContain("playCelebrationFireworksSound");
    // nenhum outro lugar chama o som diretamente
    const calls = [...app.matchAll(/playCelebrationFireworksSound\(\);/g)];
    expect(calls).toHaveLength(1);
  });

  it("prefers-reduced-motion suprime só o visual: o som toca antes da guarda", () => {
    const fireworks = extractFunction(app, "celebrationFireworks");
    expect(fireworks.indexOf("playCelebrationFireworksSound();"))
      .toBeLessThan(fireworks.indexOf("celebrationFireworksShouldShow()"));
  });

  it("sem arquivo de áudio externo e sem voz robótica", () => {
    const block = app.slice(app.indexOf("// Fase 58"), app.indexOf("// Desafio relâmpago"));
    expect(block.length).toBeGreaterThan(500);
    for (const forbidden of [".mp3", ".wav", ".ogg", "speechSynthesis", "new Audio"]) {
      expect(block).not.toContain(forbidden);
    }
  });
});
