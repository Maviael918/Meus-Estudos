// Fase 59 — pedido dele (2026-12-16): alertas/conquistas estavam com
// som baixo; agora bem alto para sensação de recompensa. Ganho mestre dos
// sons de feedback saiu de 0,14 para 0,95 com limitador, fogos no
// máximo (1) e destravamento de áudio persistente no iOS.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}
function constValue(name) {
  const found = app.match(new RegExp(`const ${name} = ([0-9.]+);`));
  expect(found).toBeTruthy();
  return Number(found[1]);
}

describe("Fase 59 — sons de alerta/conquista bem altos", () => {
  it("ganho mestre dos feedbacks perto do máximo (não mais 0,14)", () => {
    expect(constValue("FEEDBACK_SOUND_VOLUME")).toBeGreaterThanOrEqual(0.9);
    expect(app).not.toContain("FEEDBACK_SOUND_VOLUME = 0.14");
  });

  it("fogos no volume máximo, estalos e corpo reforçados", () => {
    expect(constValue("CELEBRATION_FIREWORKS_SOUND_VOLUME")).toBe(1);
    expect(app).toContain("popGain.gain.setValueAtTime(0.65, popAt);");
    expect(app).toContain("bodyGain.gain.linearRampToValueAtTime(1, at + 0.02);");
  });

  it("playFeedbackSound passa por limitador anti-clipping", () => {
    const fn = extractFunction(app, "playFeedbackSound");
    expect(fn).toContain("createDynamicsCompressor");
    expect(fn).toContain("limiter.ratio.value = 20;");
    expect(fn).toContain("master.gain.value = FEEDBACK_SOUND_VOLUME;");
    expect(fn).toContain("master.connect(limiter);");
  });

  it("todos os sons de conquista/alerta usam o mesmo ganho alto", () => {
    for (const name of ["mission", "badge", "reward", "correct", "wrong", "siren", "cashregister", "calmchime", "morning", "pageflip"]) {
      expect(app).toContain(`${name}: [`);
    }
    // nenhum ganho mestre baixo sobrando no código de áudio
    expect(app).not.toMatch(/master\.gain\.value = 0\.[0-4]/);
  });

  it("destravamento de áudio persistente no iOS (sem once)", () => {
    expect(app).toContain('["pointerdown", "touchend", "keydown"]');
    expect(app).not.toContain("{ once: true }));\nstartBrasiliaClock");
    const ctx = extractFunction(app, "getFeedbackAudioContext");
    expect(ctx).toContain('state === "suspended"');
    expect(ctx).toContain("resume()");
  });

  it("respeita o liga/desliga de sons", () => {
    expect(extractFunction(app, "playFeedbackSound")).toContain("if (!feedbackSoundOn) return false;");
    expect(extractFunction(app, "playCelebrationFireworksSound")).toContain("if (!feedbackSoundOn) return false;");
  });

  it("cache bump v41", () => {
    expect(sw).toContain("meus-estudos-v57");
  });
});
