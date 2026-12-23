// Fase 39 — fogos de artifício nas conquistas: overlay de tela cheia por
// 5 segundos, só no momento da conquista (missão diária concluída, selo
// desbloqueado, subida de nível, subida de patente no Veredito). Nunca em
// resposta certa. Testes da física pura + do ciclo de vida do canvas num
// DOM falso + das ligações nos pontos de conquista.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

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

const fireworksConsts =
  extractConst(app, "CELEBRATION_FIREWORKS_DURATION_MS") + ";" +
  extractConst(app, "CELEBRATION_FIREWORKS_MAX_PARTICLES") + ";" +
  extractConst(app, "CELEBRATION_FIREWORKS_MAX_PIXEL_RATIO") + ";" +
  extractConst(app, "CELEBRATION_FIREWORKS_ROCKET_INTERVAL_MS") + ";" +
  extractConst(app, "CELEBRATION_FIREWORKS_SPARK_COUNT") + ";" +
  extractConst(app, "CELEBRATION_FIREWORKS_COLORS") + ";";

// Funções puras: física e duração, sem tocar em DOM.
const fireworksPure = new Function(
  fireworksConsts +
  extractFunction(app, "celebrationFireworksIsDone") + ";" +
  extractFunction(app, "celebrationFireworksCreateRocket") + ";" +
  extractFunction(app, "celebrationFireworksCreateBurst") + ";" +
  extractFunction(app, "celebrationFireworksStep") + ";" +
  "return { CELEBRATION_FIREWORKS_DURATION_MS, CELEBRATION_FIREWORKS_MAX_PARTICLES, CELEBRATION_FIREWORKS_MAX_PIXEL_RATIO, CELEBRATION_FIREWORKS_ROCKET_INTERVAL_MS, CELEBRATION_FIREWORKS_SPARK_COUNT, CELEBRATION_FIREWORKS_COLORS, celebrationFireworksIsDone, celebrationFireworksCreateRocket, celebrationFireworksCreateBurst, celebrationFireworksStep };"
)();

const {
  CELEBRATION_FIREWORKS_DURATION_MS, CELEBRATION_FIREWORKS_MAX_PARTICLES,
  CELEBRATION_FIREWORKS_MAX_PIXEL_RATIO, CELEBRATION_FIREWORKS_ROCKET_INTERVAL_MS,
  CELEBRATION_FIREWORKS_SPARK_COUNT, CELEBRATION_FIREWORKS_COLORS,
  celebrationFireworksIsDone, celebrationFireworksCreateRocket,
  celebrationFireworksCreateBurst, celebrationFireworksStep
} = fireworksPure;

// Aleatório com semente: os testes de física são determinísticos.
function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

// DOM falso mínimo: canvas com contexto 2d de mentira, relógio e timers
// controlados pelo teste (nada roda de verdade).
function makeFakeDom({ reducedMotion = false, devicePixelRatio = 2 } = {}) {
  let nextId = 1;
  let nowMs = 0;
  const bodyChildren = [];
  const listeners = {};
  const timeouts = new Map();
  const rafCallbacks = new Map();
  const drawCalls = { arc: 0, clearRect: 0 };
  const makeCanvas = () => {
    const canvas = {
      className: "", width: 0, height: 0, parentNode: null,
      setAttribute() {},
      getContext: () => ({
        setTransform() {},
        clearRect() { drawCalls.clearRect += 1; },
        beginPath() {},
        arc() { drawCalls.arc += 1; },
        fill() {},
        set globalAlpha(value) {},
        get globalAlpha() { return 1; },
        set fillStyle(value) {},
        get fillStyle() { return ""; }
      }),
      remove() {
        const index = bodyChildren.indexOf(canvas);
        if (index >= 0) bodyChildren.splice(index, 1);
        canvas.parentNode = null;
      }
    };
    return canvas;
  };
  const fakeDocument = {
    body: {
      appendChild(element) { bodyChildren.push(element); element.parentNode = fakeDocument.body; },
      removeChild(element) {
        const index = bodyChildren.indexOf(element);
        if (index >= 0) bodyChildren.splice(index, 1);
        element.parentNode = null;
      }
    },
    createElement: (tag) => (tag === "canvas" ? makeCanvas() : {})
  };
  const fakeWindow = {
    innerWidth: 390, innerHeight: 844, devicePixelRatio,
    matchMedia: () => ({ matches: reducedMotion, media: "(prefers-reduced-motion: reduce)" }),
    requestAnimationFrame: (callback) => { const id = nextId; nextId += 1; rafCallbacks.set(id, callback); return id; },
    cancelAnimationFrame: (id) => { rafCallbacks.delete(id); },
    setTimeout: (callback, ms) => { const id = nextId; nextId += 1; timeouts.set(id, { callback, ms }); return id; },
    clearTimeout: (id) => { timeouts.delete(id); },
    addEventListener: (type, callback) => { (listeners[type] ||= []).push(callback); },
    removeEventListener: (type, callback) => {
      const list = listeners[type] || [];
      const index = list.indexOf(callback);
      if (index >= 0) list.splice(index, 1);
    }
  };
  const fakePerformance = { now: () => nowMs };
  const fireworks = new Function(
    "window", "document", "performance",
    "let celebrationFireworksActive = null; let fireworksSoundPlays = 0; let fireworksSoundStops = 0;" +
    "function playCelebrationFireworksSound() { fireworksSoundPlays += 1; return true; }" +
    "function stopCelebrationFireworksSound() { fireworksSoundStops += 1; }" +
    fireworksConsts +
    extractFunction(app, "celebrationFireworksIsDone") + ";" +
    extractFunction(app, "celebrationFireworksShouldShow") + ";" +
    extractFunction(app, "celebrationFireworksCreateRocket") + ";" +
    extractFunction(app, "celebrationFireworksCreateBurst") + ";" +
    extractFunction(app, "celebrationFireworksStep") + ";" +
    extractFunction(app, "celebrationFireworksStop") + ";" +
    extractFunction(app, "celebrationFireworks") + ";" +
    "return { celebrationFireworks, celebrationFireworksStop, get soundPlays() { return fireworksSoundPlays; }, get soundStops() { return fireworksSoundStops; } };"
  )(fakeWindow, fakeDocument, fakePerformance);
  const runFrame = (advanceMs) => {
    nowMs += advanceMs;
    const entries = [...rafCallbacks.entries()];
    for (const [id, callback] of entries) {
      if (!rafCallbacks.has(id)) continue;
      rafCallbacks.delete(id);
      callback(nowMs);
    }
  };
  const runTimeout = (ms) => {
    for (const [id, entry] of [...timeouts.entries()]) {
      if (entry.ms === ms) {
        timeouts.delete(id);
        nowMs += ms;
        entry.callback();
      }
    }
  };
  const firePointerDown = () => {
    for (const callback of [...(listeners.pointerdown || [])]) callback();
  };
  return {
    fireworks, bodyChildren, drawCalls, timeouts, rafCallbacks, listeners,
    runFrame, runTimeout, firePointerDown,
    get nowMs() { return nowMs; }
  };
}

describe("Fogos de artifício — duração e física pura (Fase 39)", () => {
  it("dura exatamente 5 segundos", () => {
    expect(CELEBRATION_FIREWORKS_DURATION_MS).toBe(5000);
    expect(celebrationFireworksIsDone(4999)).toBe(false);
    expect(celebrationFireworksIsDone(5000)).toBe(true);
    expect(celebrationFireworksIsDone(5001)).toBe(true);
    expect(celebrationFireworksIsDone(NaN)).toBe(false);
  });

  it("o foguete nasce no chão, sobe e tem alvo no alto da tela", () => {
    const rocket = celebrationFireworksCreateRocket(390, 844, seededRandom(7));
    expect(rocket.kind).toBe("rocket");
    expect(rocket.x).toBeGreaterThanOrEqual(390 * 0.08);
    expect(rocket.x).toBeLessThanOrEqual(390 * 0.92);
    expect(rocket.y).toBe(848);
    expect(rocket.vy).toBeLessThan(0);
    expect(rocket.targetY).toBeGreaterThanOrEqual(844 * 0.15);
    expect(rocket.targetY).toBeLessThanOrEqual(844 * 0.5);
    expect(celebrationFireworksCreateRocket(390, 844, seededRandom(7))).toEqual(rocket);
  });

  it("a explosão solta faíscas douradas e brancas, com vida e tamanho limitados", () => {
    const sparks = celebrationFireworksCreateBurst(200, 300, seededRandom(11));
    expect(sparks).toHaveLength(CELEBRATION_FIREWORKS_SPARK_COUNT);
    for (const spark of sparks) {
      expect(spark.kind).toBe("spark");
      expect(CELEBRATION_FIREWORKS_COLORS).toContain(spark.color);
      expect(Math.hypot(spark.vx, spark.vy)).toBeGreaterThanOrEqual(60);
      expect(Math.hypot(spark.vx, spark.vy)).toBeLessThanOrEqual(320);
      expect(spark.maxLife).toBeGreaterThanOrEqual(0.9);
      expect(spark.maxLife).toBeLessThanOrEqual(1.5);
      expect(spark.size).toBeGreaterThanOrEqual(1.5);
      expect(spark.size).toBeLessThanOrEqual(3.5);
    }
    expect(celebrationFireworksCreateBurst(200, 300, seededRandom(11))).toEqual(sparks);
  });

  it("o foguete sobe, explode no alvo e as faíscas caem com gravidade e somem", () => {
    const random = seededRandom(3);
    let particles = [celebrationFireworksCreateRocket(390, 844, random)];
    let steps = 0;
    while (particles.length === 1 && particles[0].kind === "rocket" && steps < 200) {
      const before = particles[0].y;
      particles = celebrationFireworksStep(particles, 0.016, random);
      if (particles.length === 1) expect(particles[0].y).toBeLessThan(before);
      steps += 1;
    }
    expect(particles.length).toBe(CELEBRATION_FIREWORKS_SPARK_COUNT);
    expect(particles.every((spark) => spark.kind === "spark")).toBe(true);
    const falling = particles.map((spark) => spark.vy);
    particles = celebrationFireworksStep(particles, 0.1, random);
    particles.forEach((spark, index) => {
      expect(spark.vy).toBeGreaterThan(falling[index]);
    });
    let remaining = particles;
    for (let i = 0; i < 200 && remaining.length > 0; i += 1) {
      remaining = celebrationFireworksStep(remaining, 0.05, random);
    }
    expect(remaining).toHaveLength(0);
  });

  it("o orçamento de performance é limitado: poucas partículas e DPR cortado", () => {
    expect(CELEBRATION_FIREWORKS_MAX_PARTICLES).toBeLessThanOrEqual(200);
    expect(CELEBRATION_FIREWORKS_MAX_PIXEL_RATIO).toBeLessThanOrEqual(2);
    expect(CELEBRATION_FIREWORKS_ROCKET_INTERVAL_MS).toBeGreaterThanOrEqual(300);
  });
});

describe("Fogos de artifício — ciclo de vida do canvas (Fase 39)", () => {
  it("cria o canvas de tela cheia, não empilha um segundo e desenha", () => {
    const dom = makeFakeDom();
    expect(dom.fireworks.celebrationFireworks()).toBe(true);
    expect(dom.bodyChildren).toHaveLength(1);
    const canvas = dom.bodyChildren[0];
    expect(canvas.className).toBe("celebration-fireworks-canvas");
    expect(canvas.width).toBe(Math.floor(390 * 1.5));
    expect(canvas.height).toBe(Math.floor(844 * 1.5));
    expect(dom.fireworks.celebrationFireworks()).toBe(false);
    expect(dom.bodyChildren).toHaveLength(1);
    for (let i = 0; i < 100; i += 1) dom.runFrame(16);
    expect(dom.drawCalls.arc).toBeGreaterThan(0);
    expect(dom.drawCalls.clearRect).toBeGreaterThan(0);
  });

  it("some sozinho aos 5 segundos e libera tudo (canvas, loop e timer)", () => {
    const dom = makeFakeDom();
    expect(dom.fireworks.celebrationFireworks()).toBe(true);
    const timeout = [...dom.timeouts.values()].find((entry) => entry.ms === 5000);
    expect(timeout).toBeTruthy();
    dom.runTimeout(5000);
    expect(dom.bodyChildren).toHaveLength(0);
    expect(dom.rafCallbacks.size).toBe(0);
    expect(dom.timeouts.size).toBe(0);
    expect(dom.listeners.pointerdown?.length || 0).toBe(0);
    expect(dom.fireworks.celebrationFireworks()).toBe(true);
  });

  it("o relógio do loop também para aos 5 segundos, mesmo sem o timeout", () => {
    const dom = makeFakeDom();
    expect(dom.fireworks.celebrationFireworks()).toBe(true);
    for (const [id] of [...dom.timeouts.entries()]) dom.timeouts.delete(id);
    for (let i = 0; i < 400; i += 1) dom.runFrame(16);
    expect(dom.bodyChildren).toHaveLength(0);
    expect(dom.rafCallbacks.size).toBe(0);
  });

  it("um toque dispensa os fogos antes dos 5 segundos", () => {
    const dom = makeFakeDom();
    expect(dom.fireworks.celebrationFireworks()).toBe(true);
    dom.runFrame(16);
    dom.firePointerDown();
    expect(dom.bodyChildren).toHaveLength(0);
    expect(dom.rafCallbacks.size).toBe(0);
    expect(dom.timeouts.size).toBe(0);
  });

  it("com prefers-reduced-motion não cria canvas nenhum", () => {
    const dom = makeFakeDom({ reducedMotion: true });
    expect(dom.fireworks.celebrationFireworks()).toBe(false);
    expect(dom.bodyChildren).toHaveLength(0);
  });

  it("parar sem nada ativo não quebra", () => {
    const dom = makeFakeDom();
    expect(() => dom.fireworks.celebrationFireworksStop()).not.toThrow();
  });
});

describe("Fogos de artifício — onde dispara e onde não dispara (Fase 39)", () => {
  it("dispara na missão diária concluída, só quando ela vira concluída", () => {
    const fn = extractFunction(app, "announceCompletedDailyMissions");
    expect(fn).toContain("celebrationFireworks();");
    const branchAt = fn.indexOf("if (mission.done && !previousDone[index])");
    const callAt = fn.indexOf("celebrationFireworks();");
    expect(branchAt).toBeGreaterThanOrEqual(0);
    expect(callAt).toBeGreaterThan(branchAt);
  });

  it("dispara no selo desbloqueado, dentro da celebração que já existia", () => {
    const fn = extractFunction(app, "openStudyBadgeCelebration");
    expect(fn).toContain("celebrationFireworks();");
    expect(fn.indexOf("celebrationFireworks();")).toBeGreaterThan(fn.indexOf('playFeedback("badge"'));
  });

  it("dispara na subida de nível, local e logado, e não em qualquer resposta", () => {
    const response = extractFunction(app, "recordStudyResponse");
    expect(response).toContain("const levelBefore = studyLevel(studyPointBalance).level;");
    expect(response).toContain("if (studyLevel(studyPointBalance).level > levelBefore) celebrationFireworks();");
    const cloud = extractFunction(app, "saveCloudStudyAnswer");
    expect(cloud).toContain("const levelBefore = studyLevel(studyPointBalance).level;");
    expect(cloud).toContain("if (studyLevel(studyPointBalance).level > levelBefore) celebrationFireworks();");
    expect(cloud.indexOf("celebrationFireworks();")).toBeGreaterThan(cloud.indexOf("updateStudyPointState(state);"));
    const timer = extractFunction(app, "tickGuestStudyTimer");
    expect(timer).toContain("if (studyLevel(studyPointBalance).level > levelBefore) celebrationFireworks();");
    const submit = extractFunction(app, "submitStudyAnswer");
    expect(submit).not.toContain("celebrationFireworks");
    const challenge = extractFunction(app, "endStudyChallenge");
    expect(challenge).not.toContain("celebrationFireworks");
  });

  it("dispara na subida de patente do Veredito, só quando a patente muda", () => {
    const fn = extractFunction(app, "tribunalVereditoRenderScene");
    expect(fn).toContain("const rankBefore = tribunalVereditoRank(tribunalData.veredito.totalVictories).level;");
    expect(fn).toContain("if (tribunalVereditoRank(updated.totalVictories).level > rankBefore) celebrationFireworks();");
    expect(fn.indexOf("celebrationFireworks();")).toBeGreaterThan(fn.indexOf("if (!session.finished) {"));
  });

  it("nenhum outro lugar do app acende os fogos: a lista de chamadas é fechada", () => {
    const calls = [...app.matchAll(/celebrationFireworks\(\);/g)];
    expect(calls).toHaveLength(7); // Fase 102: + votação fechada (pedido dele)
    const callers = calls.map((call) => {
      const before = app.slice(0, call.index);
      const functions = [...before.matchAll(/function ([A-Za-z0-9_]+)\(/g)];
      return functions[functions.length - 1][1];
    });
    expect(new Set(callers)).toEqual(new Set([
      "announceCompletedDailyMissions",
      "openStudyBadgeCelebration",
      "recordStudyResponse",
      "saveCloudStudyAnswer",
      "tickGuestStudyTimer",
      "tribunalVereditoRenderScene",
      "showTribunalGavelVote"
    ]));
  });

  it("a celebração de selo continua existindo por baixo dos fogos", () => {
    expect(page).toContain('id="study-badge-modal"');
    expect(app).toContain("function openStudyBadgeCelebration(badge)");
    const fn = extractFunction(app, "openStudyBadgeCelebration");
    expect(fn).toContain('byId("study-badge-modal")');
  });
});

describe("Fogos de artifício — CSS e guardas (Fase 39)", () => {
  it("o canvas cobre a tela toda, por cima de tudo, sem bloquear toques", () => {
    expect(styles).toContain(".celebration-fireworks-canvas{");
    expect(styles).toMatch(/\.celebration-fireworks-canvas\{[^}]*position:\s*fixed;/);
    expect(styles).toMatch(/\.celebration-fireworks-canvas\{[^}]*inset:\s*0;/);
    expect(styles).toMatch(/\.celebration-fireworks-canvas\{[^}]*width:\s*100vw;/);
    expect(styles).toMatch(/\.celebration-fireworks-canvas\{[^}]*height:\s*100vh;/);
    expect(styles).toMatch(/\.celebration-fireworks-canvas\{[^}]*pointer-events:\s*none;/);
    expect(styles).toMatch(/\.celebration-fireworks-canvas\{[^}]*z-index:\s*999[;}]/);
  });

  it("o bloco não traz voz, anjo, diabo nem jogo (o áudio dos fogos é a Fase 58)", () => {
    const block = app.slice(app.indexOf("// Fase 39"), app.indexOf("// Desafio relâmpago"));
    expect(block.length).toBeGreaterThan(1000);
    for (const forbidden of ["speechSynthesis", "anjo", "diabo", ".mp3", ".wav", "supabase"]) {
      expect(block).not.toContain(forbidden);
    }
    expect(app).not.toContain("speechSynthesis");
  });

  it("as Fases 35–38 continuam intactas", () => {
    const bank = readFileSync(new URL("../pernambuco-question-bank.js", import.meta.url), "utf8");
    expect(bank).toContain("allSubjects[safeCursor % allSubjects.length]");
    expect(app).toContain("STUDY_ERROR_REVIEW_DELAY_MS");
    expect(page).toContain("study-lessons.js");
    expect(app).toContain("window.studyLessons");
    expect(bank).toContain("function nextQuestion");
  });
});
