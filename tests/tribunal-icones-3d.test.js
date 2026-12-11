import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const icons3d = readFileSync(new URL("../tribunal-icons-3d.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const cdnUrlSource = icons3d.match(/const TRIBUNAL_3D_CDN_URL = "[^"]+";/)?.[0];
expect(cdnUrlSource).toBeTruthy();
const storageKeySource = icons3d.match(/const TRIBUNAL_3D_STORAGE_KEY = "[^"]+";/)?.[0];
expect(storageKeySource).toBeTruthy();
const spinDurationSource = icons3d.match(/const TRIBUNAL_3D_SPIN_DURATION_MS = \d+;/)?.[0];
expect(spinDurationSource).toBeTruthy();
const maxPixelRatioSource = icons3d.match(/const TRIBUNAL_3D_MAX_PIXEL_RATIO = [\d.]+;/)?.[0];
expect(maxPixelRatioSource).toBeTruthy();
const rotationSpeedSource = icons3d.match(/const TRIBUNAL_3D_ROTATION_SPEED = [\d.]+;/)?.[0];
expect(rotationSpeedSource).toBeTruthy();

const tribunal3d = new Function(
  cdnUrlSource + ";" + storageKeySource + ";" + spinDurationSource + ";" +
  maxPixelRatioSource + ";" + rotationSpeedSource + ";" +
  extractFunction(icons3d, "tribunal3dIconDefinitions") + ";" +
  extractFunction(icons3d, "tribunal3dRotationAt") + ";" +
  extractFunction(icons3d, "tribunal3dFloatOffset") + ";" +
  extractFunction(icons3d, "tribunal3dShouldUse3d") + ";" +
  extractFunction(icons3d, "tribunal3dShouldAnimate") + ";" +
  extractFunction(icons3d, "tribunal3dParallaxFromDrag") + ";" +
  extractFunction(icons3d, "tribunal3dSpinProgress") + ";" +
  extractFunction(icons3d, "tribunal3dSpinAngle") + ";" +
  extractFunction(icons3d, "tribunal3dPreferenceFromStored") + ";" +
  extractFunction(icons3d, "tribunal3dTogglePreference") + ";" +
  "return { TRIBUNAL_3D_CDN_URL, TRIBUNAL_3D_STORAGE_KEY, TRIBUNAL_3D_SPIN_DURATION_MS, TRIBUNAL_3D_MAX_PIXEL_RATIO, TRIBUNAL_3D_ROTATION_SPEED, tribunal3dIconDefinitions, tribunal3dRotationAt, tribunal3dFloatOffset, tribunal3dShouldUse3d, tribunal3dShouldAnimate, tribunal3dParallaxFromDrag, tribunal3dSpinProgress, tribunal3dSpinAngle, tribunal3dPreferenceFromStored, tribunal3dTogglePreference };"
)();

const {
  TRIBUNAL_3D_CDN_URL, TRIBUNAL_3D_STORAGE_KEY, TRIBUNAL_3D_SPIN_DURATION_MS,
  TRIBUNAL_3D_MAX_PIXEL_RATIO, TRIBUNAL_3D_ROTATION_SPEED,
  tribunal3dIconDefinitions, tribunal3dRotationAt, tribunal3dFloatOffset,
  tribunal3dShouldUse3d, tribunal3dShouldAnimate, tribunal3dParallaxFromDrag,
  tribunal3dSpinProgress, tribunal3dSpinAngle, tribunal3dPreferenceFromStored,
  tribunal3dTogglePreference
} = tribunal3d;

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

describe("Ícones 3D no Tribunal — definições dos ícones (Fase 24)", () => {
  it("são três símbolos do tribunal, sem personagens", () => {
    const icons = tribunal3dIconDefinitions();
    expect(icons).toHaveLength(3);
    expect(icons.map((icon) => icon.id)).toEqual(["balanca", "martelo", "livro"]);
    expect(icons.map((icon) => icon.label)).toEqual(["Balança da justiça", "Martelo do juiz", "Livro de leis"]);
    // Posições distintas, lado a lado na cena.
    const positions = icons.map((icon) => icon.position[0]);
    expect(new Set(positions).size).toBe(3);
    expect(positions[0]).toBeLessThan(positions[1]);
    expect(positions[1]).toBeLessThan(positions[2]);
  });

  it("cada ícone é só geometria simples com cor, sem textura nem modelo externo", () => {
    const allowedShapes = new Set(["box", "cylinder", "torus", "sphere"]);
    for (const icon of tribunal3dIconDefinitions()) {
      expect(icon.parts.length).toBeGreaterThan(0);
      for (const part of icon.parts) {
        expect(allowedShapes.has(part.shape)).toBe(true);
        expect(part.size.every((value) => Number.isFinite(value) && value > 0)).toBe(true);
        expect(part.position).toHaveLength(3);
        expect(part.color).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });
});

describe("Ícones 3D no Tribunal — matemática pura (Fase 24)", () => {
  it("rotação contínua: começa em 0, avança com o tempo e dá a volta completa", () => {
    expect(tribunal3dRotationAt(0, TRIBUNAL_3D_ROTATION_SPEED)).toBe(0);
    expect(tribunal3dRotationAt(1000, 1)).toBeCloseTo(1, 10);
    expect(tribunal3dRotationAt(2000, 0.5)).toBeCloseTo(1, 10);
    expect(tribunal3dRotationAt(6284, 1)).toBeCloseTo(0, 2);
    expect(tribunal3dRotationAt(1000, 1)).toBeGreaterThanOrEqual(0);
    expect(tribunal3dRotationAt(1000, 1)).toBeLessThan(Math.PI * 2);
    expect(tribunal3dRotationAt(NaN, 1)).toBe(0);
    expect(tribunal3dRotationAt(1000, NaN)).toBe(0);
  });

  it("flutuação: senóide limitada pela amplitude e deslocada pela fase", () => {
    expect(tribunal3dFloatOffset(0, 0.12, 0)).toBe(0);
    expect(Math.abs(tribunal3dFloatOffset(1234, 0.12, 0))).toBeLessThanOrEqual(0.12);
    expect(tribunal3dFloatOffset(1000, 0.12, 0)).not.toBe(tribunal3dFloatOffset(1000, 0.12, 2.1));
    expect(tribunal3dFloatOffset(1000, 0, 0)).toBe(0);
    expect(tribunal3dFloatOffset(NaN, 0.12, 0)).toBe(0);
  });

  it("parallax do arrastar: proporcional e limitado", () => {
    expect(tribunal3dParallaxFromDrag(0, 0)).toEqual({ rotationY: 0, rotationX: 0 });
    expect(tribunal3dParallaxFromDrag(50, 0).rotationY).toBeCloseTo(0.2, 10);
    expect(tribunal3dParallaxFromDrag(0, 50).rotationX).toBeCloseTo(-0.2, 10);
    expect(tribunal3dParallaxFromDrag(10000, 0).rotationY).toBe(0.6);
    expect(tribunal3dParallaxFromDrag(-10000, 0).rotationY).toBe(-0.6);
    expect(tribunal3dParallaxFromDrag(0, 10000).rotationX).toBe(-0.4);
    expect(tribunal3dParallaxFromDrag(0, -10000).rotationX).toBe(0.4);
  });

  it("giro do toque: 0 no início, 1 no fim, com easing (meio passa da metade)", () => {
    expect(tribunal3dSpinProgress(0, TRIBUNAL_3D_SPIN_DURATION_MS)).toBe(0);
    expect(tribunal3dSpinProgress(TRIBUNAL_3D_SPIN_DURATION_MS, TRIBUNAL_3D_SPIN_DURATION_MS)).toBe(1);
    expect(tribunal3dSpinProgress(TRIBUNAL_3D_SPIN_DURATION_MS / 2, TRIBUNAL_3D_SPIN_DURATION_MS)).toBeGreaterThan(0.5);
    expect(tribunal3dSpinProgress(TRIBUNAL_3D_SPIN_DURATION_MS * 2, TRIBUNAL_3D_SPIN_DURATION_MS)).toBe(1);
    expect(tribunal3dSpinProgress(-100, TRIBUNAL_3D_SPIN_DURATION_MS)).toBe(0);
    expect(tribunal3dSpinAngle(0)).toBe(0);
    expect(tribunal3dSpinAngle(1)).toBeCloseTo(Math.PI * 2, 10);
    expect(tribunal3dSpinAngle(0.5)).toBeCloseTo(Math.PI, 10);
  });
});

describe("Ícones 3D no Tribunal — decisão de ligar e animar (Fase 24)", () => {
  it("o 3D só liga com Three.js carregado, WebGL disponível e preferência ligada", () => {
    const ok = { threeLoaded: true, webglAvailable: true, preferenceOn: true };
    expect(tribunal3dShouldUse3d(ok)).toBe(true);
    expect(tribunal3dShouldUse3d({ ...ok, threeLoaded: false })).toBe(false);
    expect(tribunal3dShouldUse3d({ ...ok, webglAvailable: false })).toBe(false);
    expect(tribunal3dShouldUse3d({ ...ok, preferenceOn: false })).toBe(false);
    expect(tribunal3dShouldUse3d(null)).toBe(false);
    expect(tribunal3dShouldUse3d({})).toBe(false);
  });

  it("a animação para com movimento reduzido, aba oculta ou Tribunal fora de vista", () => {
    const ok = { prefersReducedMotion: false, tabVisible: true, tribunalVisible: true };
    expect(tribunal3dShouldAnimate(ok)).toBe(true);
    expect(tribunal3dShouldAnimate({ ...ok, prefersReducedMotion: true })).toBe(false);
    expect(tribunal3dShouldAnimate({ ...ok, tabVisible: false })).toBe(false);
    expect(tribunal3dShouldAnimate({ ...ok, tribunalVisible: false })).toBe(false);
    expect(tribunal3dShouldAnimate(null)).toBe(false);
  });

  it("a preferência é local, padrão ligada, e o botão só inverte", () => {
    expect(TRIBUNAL_3D_STORAGE_KEY).toBe("tribunal3d");
    expect(tribunal3dPreferenceFromStored("off")).toBe(false);
    expect(tribunal3dPreferenceFromStored("on")).toBe(true);
    expect(tribunal3dPreferenceFromStored(null)).toBe(true);
    expect(tribunal3dPreferenceFromStored(undefined)).toBe(true);
    expect(tribunal3dTogglePreference(true)).toBe(false);
    expect(tribunal3dTogglePreference(false)).toBe(true);
  });
});

describe("Ícones 3D no Tribunal — carregamento e fallback (Fase 24)", () => {
  it("o Three.js vem do jsdelivr, versão 0.160.0, e só é baixado quando o Tribunal abre", () => {
    expect(TRIBUNAL_3D_CDN_URL).toBe("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js");
    expect(TRIBUNAL_3D_MAX_PIXEL_RATIO).toBeLessThanOrEqual(2);
    // Nenhum script do Three.js no HTML: o carregamento é lazy, por JS.
    expect(page).not.toContain("three@");
    expect(page).not.toContain("three.min.js");
    expect(icons3d).toContain('document.createElement("script")');
    expect(icons3d).toContain("TRIBUNAL_3D_CDN_URL");
    expect(icons3d).toContain("script.onerror");
  });

  it("a cena é leve: um canvas, pixel ratio limitado, pausa fora de vista", () => {
    expect(icons3d).toContain("new THREE.WebGLRenderer");
    expect(icons3d).toContain("Math.min(window.devicePixelRatio || 1, TRIBUNAL_3D_MAX_PIXEL_RATIO)");
    expect(icons3d).toContain("requestAnimationFrame");
    expect(icons3d).toContain("cancelAnimationFrame");
    expect(icons3d).toContain('document.addEventListener("visibilitychange"');
    expect(icons3d).toContain("tribunal3dShouldAnimate");
    expect(icons3d).toContain("prefers-reduced-motion");
  });

  it("qualquer falha cai para os ícones estáticos, nunca tela em branco", () => {
    expect(icons3d).toContain("function tribunal3dShowFallback(");
    expect(icons3d).toContain("function tribunal3dShouldUse3d(");
    expect(tribunalSection).toContain('id="tribunal-icons-3d"');
    expect(tribunalSection).toContain('id="tribunal-icons-3d-fallback"');
    expect(tribunalSection).toContain("⚖️");
    expect(tribunalSection).toContain("🔨");
    expect(tribunalSection).toContain("📖");
    expect(tribunalSection).toContain('id="tribunal-icons-3d-toggle"');
    expect(tribunalSection).toContain("Ícones 3D: ligados");
    expect(page).toContain('<script src="tribunal-icons-3d.js"></script>');
  });

  it("o Tribunal abre o 3D e sair dele pausa a cena", () => {
    expect(app).toContain("tribunal3dEnsureStarted()");
    expect(app).toContain("tribunal3dPause()");
    expect(app).toContain('typeof tribunal3dEnsureStarted === "function"');
    expect(app).toContain("if (normalized === \"tribunal\") tribunal3dEnsureStarted();");
  });

  it("tocar em um ícone dá o giro e o som de toque já existente (Web Audio)", () => {
    expect(icons3d).toContain('playFeedbackSound("tap")');
    expect(app).toContain("tap: [");
    expect(icons3d).toContain("raycaster");
    expect(icons3d).toContain("tribunal3dSpinProgress");
  });

  it("o botão liga/desliga salva só localmente e o CSS/HTML da cena existe", () => {
    expect(icons3d).toContain("TRIBUNAL_3D_STORAGE_KEY");
    expect(icons3d).toContain("window.localStorage");
    expect(icons3d).not.toContain("supabase");
    expect(css).toContain(".tribunal-icons-3d");
    expect(css).toContain(".tribunal-icons-3d-fallback");
    expect(css).toContain(".tribunal-icons-3d-toggle");
    expect(sw).toContain('"./tribunal-icons-3d.js"');
    // A cena é um div no topo: a Fase 23 tinha só três blocos; a Fase 29
    // trouxe a pauta de audiências de volta como quarto bloco.
    expect(tribunalSection.match(/<section class="panel/g)?.length).toBe(4);
    expect(tribunalSection.indexOf('id="tribunal-icons-3d"')).toBeLessThan(tribunalSection.indexOf('id="tribunal-laws-list"'));
  });
});

describe("Ícones 3D no Tribunal — nada de jogo, voz ou personagens (Fase 24)", () => {
  it("o novo código não tem voz falada, anjo/diabo nem lógica de jogo", () => {
    for (const forbidden of [
      "speechSynthesis", "anjo", "diabo", "😈", "😇", "batalha",
      "XP", "coins", "shop", "recompensa", "nivel", "missao"
    ]) {
      expect(icons3d).not.toContain(forbidden);
    }
    expect(app).not.toContain("speechSynthesis");
    expect(page).not.toContain("speechSynthesis");
    // O Three.js só aparece no módulo novo e guardado (sem THREE global = fallback).
    expect(icons3d).toContain("window.THREE");
    expect(app).not.toContain("THREE");
  });
});
