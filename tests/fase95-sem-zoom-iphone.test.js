// Fase 95 — manutenção diária 2026-12-22: sem zoom do iPhone ao
// digitar. O Safari amplia a tela sozinho quando o campo tem fonte
// menor que 16px; vários formulários ainda estavam em 12–15px
// (Finanças, Meu Carro, Tribunal, Saúde, Estudos). Agora todo campo
// de digitar/escolher fica com pelo menos 16px, e os campos que já
// eram grandes (17/20px) continuam grandes.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const html = read("index.html");
const sw = read("service-worker.js");

// Ordem em que o index.html carrega os estilos: a última regra de
// cada seletor é a que vale na tela.
const cssOrder = [
  "style.css",
  "study-rewards.css",
  "game-journey.css",
  "saude-leve.css",
  "tribunal.css",
  "tribunal-veredito.css",
  "tema-escuro.css",
];

function finalFieldFontSizes() {
  const last = new Map();
  for (const file of cssOrder) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const font = match[2].match(/font(?:-size)?\s*:\s*(?:[^;]*?\b)?(\d+(?:\.\d+)?)px/);
      if (!font) continue;
      for (const raw of match[1].split(",")) {
        const selector = raw.trim().replace(/\s+/g, " ");
        if (/\b(input|select|textarea)\b/.test(selector)) {
          last.set(selector, Number(font[1]));
        }
      }
    }
  }
  return last;
}

describe("Fase 95 — sem zoom do iPhone ao digitar", () => {
  it("nenhum campo de digitar/escolher fica abaixo de 16px", () => {
    const sizes = finalFieldFontSizes();
    expect(sizes.size).toBeGreaterThan(30);
    const small = [...sizes.entries()].filter(([, px]) => px < 16);
    expect(small).toEqual([]);
  });

  it("base genérica de 16px cobre campo sem classe própria", () => {
    const sizes = finalFieldFontSizes();
    expect(sizes.get("input")).toBe(16);
    expect(sizes.get("select")).toBe(16);
    expect(sizes.get("textarea")).toBe(16);
  });

  it("campos que já eram grandes continuam grandes", () => {
    const sizes = finalFieldFontSizes();
    expect(sizes.get(".car-fuel-amount-input")).toBe(20);
    expect(sizes.get(".car-fuel-choice-grid input")).toBe(20);
    expect(sizes.get(".finance-quick-amount-input")).toBe(20);
    expect(sizes.get(".car-maintenance-km-form input")).toBe(17);
    expect(sizes.get(".tribunal-sentence-hours-input")).toBe(17);
  });

  it("tema navy/dourado é o último estilo e também traz a regra", () => {
    const links = [...html.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    expect(links).toEqual(cssOrder);
    expect(read("tema-escuro.css")).toContain("Fase 95");
    expect(read("style.css")).toContain("Fase 95");
  });

  it("cache v77", () => {
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v87"');
  });
});
