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

function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = [^;]+;`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const tribunal3d = new Function(
  extractConst(icons3d, "TRIBUNAL_3D_LOCAL_URL") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_CDN_URL") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_STORAGE_KEY") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_SPIN_DURATION_MS") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_MAX_PIXEL_RATIO") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_ROTATION_SPEED") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_SCENE_HEIGHT") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_CAMERA_FOV") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_CAMERA_DISTANCE") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_TILT_MAX") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_STRIKE_DURATION_MS") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_BOOK_OPEN_DURATION_MS") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_DUST_COUNT") + ";" +
  extractConst(icons3d, "TRIBUNAL_3D_RETRY_DELAY_MS") + ";" +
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
  extractFunction(icons3d, "tribunal3dLatestOutcome") + ";" +
  extractFunction(icons3d, "tribunal3dTiltFromOutcome") + ";" +
  extractFunction(icons3d, "tribunal3dStrikeAngle") + ";" +
  extractFunction(icons3d, "tribunal3dBookOpenAngle") + ";" +
  extractFunction(icons3d, "tribunal3dCameraOrbitAt") + ";" +
  extractFunction(icons3d, "tribunal3dCameraShakeOffset") + ";" +
  extractFunction(icons3d, "tribunal3dDustPositions") + ";" +
  extractFunction(icons3d, "tribunal3dDustY") + ";" +
  extractFunction(icons3d, "tribunal3dSceneFitsWidth") + ";" +
  extractFunction(icons3d, "tribunal3dLoadSources") + ";" +
  "return { TRIBUNAL_3D_LOCAL_URL, TRIBUNAL_3D_CDN_URL, TRIBUNAL_3D_STORAGE_KEY, TRIBUNAL_3D_SPIN_DURATION_MS, TRIBUNAL_3D_MAX_PIXEL_RATIO, TRIBUNAL_3D_ROTATION_SPEED, TRIBUNAL_3D_SCENE_HEIGHT, TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE, TRIBUNAL_3D_TILT_MAX, TRIBUNAL_3D_STRIKE_DURATION_MS, TRIBUNAL_3D_BOOK_OPEN_DURATION_MS, TRIBUNAL_3D_DUST_COUNT, TRIBUNAL_3D_RETRY_DELAY_MS, tribunal3dIconDefinitions, tribunal3dRotationAt, tribunal3dFloatOffset, tribunal3dShouldUse3d, tribunal3dShouldAnimate, tribunal3dParallaxFromDrag, tribunal3dSpinProgress, tribunal3dSpinAngle, tribunal3dPreferenceFromStored, tribunal3dTogglePreference, tribunal3dLatestOutcome, tribunal3dTiltFromOutcome, tribunal3dStrikeAngle, tribunal3dBookOpenAngle, tribunal3dCameraOrbitAt, tribunal3dCameraShakeOffset, tribunal3dDustPositions, tribunal3dDustY, tribunal3dSceneFitsWidth, tribunal3dLoadSources };"
)();

const {
  TRIBUNAL_3D_LOCAL_URL, TRIBUNAL_3D_CDN_URL, TRIBUNAL_3D_SCENE_HEIGHT,
  TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE, TRIBUNAL_3D_TILT_MAX,
  TRIBUNAL_3D_STRIKE_DURATION_MS, TRIBUNAL_3D_BOOK_OPEN_DURATION_MS,
  TRIBUNAL_3D_DUST_COUNT, tribunal3dLatestOutcome, tribunal3dTiltFromOutcome,
  tribunal3dStrikeAngle, tribunal3dBookOpenAngle, tribunal3dCameraOrbitAt,
  tribunal3dCameraShakeOffset, tribunal3dDustPositions, tribunal3dDustY,
  tribunal3dSceneFitsWidth, tribunal3dLoadSources
} = tribunal3d;

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

describe("Ícones 3D de verdade — causa raiz da Fase 24 (Fase 25)", () => {
  it("o canvas é absoluto e cobre o container; o fallback some de verdade com hidden", () => {
    // Na Fase 24 o canvas era anexado no fluxo, depois dos ícones
    // estáticos, dentro de uma caixa de altura fixa com overflow:hidden:
    // ficava cortado para fora e a cena rodava invisível. E o
    // display:flex do fallback anulava o atributo hidden.
    expect(css).toContain(".tribunal-icons-3d canvas {");
    expect(css).toMatch(/\.tribunal-icons-3d canvas \{[^}]*position: absolute;[^}]*inset: 0;/);
    expect(css).toMatch(/\.tribunal-icons-3d-fallback \{[^}]*position: absolute;[^}]*inset: 0;/);
    expect(css).toContain(".tribunal-icons-3d-fallback[hidden] {");
    expect(css).toMatch(/\.tribunal-icons-3d-fallback\[hidden\] \{[^}]*display: none;/);
    expect(icons3d).toContain('renderer.domElement.style.position = "absolute"');
    expect(icons3d).toContain('renderer.domElement.style.inset = "0"');
    // O botão saiu de dentro do container (não empurra mais o canvas):
    // entre o início do container e o botão há dois </div> — o do
    // fallback e o do próprio container.
    const beforeToggle = tribunalSection.slice(
      tribunalSection.indexOf('id="tribunal-icons-3d"'),
      tribunalSection.indexOf('id="tribunal-icons-3d-toggle"')
    );
    expect(beforeToggle.match(/<\/div>/g)?.length).toBe(2);
  });

  it("o Three.js é um arquivo local do site, com o CDN só como reserva", () => {
    expect(TRIBUNAL_3D_LOCAL_URL).toBe("./three.min.js");
    expect(tribunal3dLoadSources()).toEqual(["./three.min.js", TRIBUNAL_3D_CDN_URL]);
    expect(TRIBUNAL_3D_CDN_URL).toBe("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js");
    expect(icons3d).toContain("function tribunal3dLoadScriptOnce(");
    expect(icons3d).toContain("function tribunal3dLoadSources(");
    // O service worker guarda o arquivo local no cache do app.
    expect(sw).toContain('"./three.min.js"');
    expect(sw).toContain("meus-estudos-v21");
  });

  it("a falha de carregamento não fica guardada: dá para tentar de novo", () => {
    expect(icons3d).toContain("tribunal3dThreePromise = null;");
    expect(icons3d).toContain("tribunal3dRetryCount");
    expect(icons3d).toContain("TRIBUNAL_3D_RETRY_DELAY_MS");
    expect(icons3d).toContain('setTimeout(() => { tribunal3dRetryCount = 0; tribunal3dEnsureStarted(); }');
  });

  it("depois de montar, confere se o canvas está mesmo no container", () => {
    expect(icons3d).toContain('if (!container.querySelector("canvas"))');
    expect(icons3d).toContain("tribunal3dSetStatus");
    expect(icons3d).toContain('tribunal3dSetStatus("3d")');
    expect(tribunalSection).toContain('id="tribunal-icons-3d-status"');
  });
});

describe("Ícones 3D de verdade — a cena reage aos dados reais (Fase 25)", () => {
  it("o último desfecho é o relato mais recente; sem relato, equilíbrio", () => {
    expect(tribunal3dLatestOutcome([])).toBe("");
    expect(tribunal3dLatestOutcome(null)).toBe("");
    expect(tribunal3dLatestOutcome([
      { kind: "relato", outcome: "cedi", date: "2026-12-08", createdAt: "2026-12-08T10:00:00Z" },
      { kind: "relato", outcome: "resisti", date: "2026-12-09", createdAt: "2026-12-09T10:00:00Z" }
    ])).toBe("resisti");
    expect(tribunal3dLatestOutcome([
      { kind: "historia", outcome: "resisti", date: "2026-12-09", createdAt: "2026-12-09T10:00:00Z" },
      { kind: "relato", outcome: "meio-termo", date: "2026-12-07", createdAt: "2026-12-07T10:00:00Z" }
    ])).toBe("meio-termo");
    expect(tribunal3dLatestOutcome([{ kind: "relato", outcome: "outro", date: "2026-12-09" }])).toBe("");
  });

  it("a balança inclina para o lado do último desfecho", () => {
    expect(tribunal3dTiltFromOutcome("resisti").tilt).toBe(-TRIBUNAL_3D_TILT_MAX);
    expect(tribunal3dTiltFromOutcome("cedi").tilt).toBe(TRIBUNAL_3D_TILT_MAX);
    expect(tribunal3dTiltFromOutcome("meio-termo").tilt).toBeGreaterThan(0);
    expect(tribunal3dTiltFromOutcome("meio-termo").tilt).toBeLessThan(TRIBUNAL_3D_TILT_MAX);
    expect(tribunal3dTiltFromOutcome("").tilt).toBe(0);
    expect(tribunal3dTiltFromOutcome("resisti").label).toContain("lei");
    expect(tribunal3dTiltFromOutcome("cedi").label).toContain("tentação");
    expect(icons3d).toContain("function tribunal3dSetOutcome(");
    expect(icons3d).toContain("tribunal3dTiltFromOutcome(tribunal3dOutcome).tilt");
    // O app passa o diário para a cena ao renderizar o Tribunal.
    expect(app).toContain("tribunal3dSetOutcome(tribunal3dLatestOutcome(tribunalData.diary))");
    expect(tribunalSection).toContain('id="tribunal-icons-3d-tilt"');
  });

  it("a batida do martelo desce rápido e volta devagar, com tremor que some", () => {
    expect(tribunal3dStrikeAngle(0)).toBe(0);
    expect(tribunal3dStrikeAngle(0.3)).toBeCloseTo(-0.85, 10);
    expect(tribunal3dStrikeAngle(0.15)).toBeLessThan(0);
    expect(tribunal3dStrikeAngle(0.15)).toBeGreaterThan(-0.85);
    expect(tribunal3dStrikeAngle(1)).toBeCloseTo(0, 10);
    expect(tribunal3dStrikeAngle(2)).toBeCloseTo(0, 10);
    const start = tribunal3dCameraShakeOffset(0, 0.12);
    const mid = tribunal3dCameraShakeOffset(0.5, 0.12);
    const end = tribunal3dCameraShakeOffset(1, 0.12);
    expect(Math.abs(start.x) + Math.abs(start.y)).toBeGreaterThan(0);
    expect(Math.abs(mid.x) + Math.abs(mid.y)).toBeLessThan(Math.abs(start.x) + Math.abs(start.y) + 0.13);
    expect(end.x).toBeCloseTo(0, 10);
    expect(end.y).toBeCloseTo(0, 10);
    expect(icons3d).toContain("strikeStartedAt");
    expect(icons3d).toContain("TRIBUNAL_3D_STRIKE_DURATION_MS");
    expect(icons3d).toContain("tribunal3dStrikeAngle(progress)");
    expect(icons3d).toContain("tribunal3dCameraShakeOffset(progress, 0.12)");
  });

  it("o livro abre no meio do gesto e fecha no fim", () => {
    expect(tribunal3dBookOpenAngle(0)).toBe(0);
    expect(tribunal3dBookOpenAngle(0.5)).toBeCloseTo(0.55, 10);
    expect(tribunal3dBookOpenAngle(1)).toBeCloseTo(0, 10);
    expect(tribunal3dBookOpenAngle(0.25)).toBeGreaterThan(0);
    expect(tribunal3dBookOpenAngle(0.25)).toBeLessThan(0.55);
    expect(icons3d).toContain("bookOpenStartedAt");
    expect(icons3d).toContain("coverPivot");
    expect(icons3d).toContain("TRIBUNAL_3D_BOOK_OPEN_DURATION_MS");
    expect(icons3d).toContain("tribunal3dBookOpenAngle(progress)");
  });

  it("a órbita da câmera é lenta e limitada; a poeira é determinística e sobe", () => {
    expect(Math.abs(tribunal3dCameraOrbitAt(0))).toBe(0);
    expect(Math.abs(tribunal3dCameraOrbitAt(123456))).toBeLessThanOrEqual(0.16);
    expect(tribunal3dCameraOrbitAt(4500)).toBeGreaterThan(0);
    const dust = tribunal3dDustPositions(TRIBUNAL_3D_DUST_COUNT, 7);
    expect(dust).toHaveLength(TRIBUNAL_3D_DUST_COUNT);
    expect(tribunal3dDustPositions(TRIBUNAL_3D_DUST_COUNT, 7)).toEqual(dust);
    expect(tribunal3dDustPositions(5, 8)).not.toEqual(tribunal3dDustPositions(5, 9));
    for (const point of dust) {
      expect(Math.abs(point.x)).toBeLessThanOrEqual(3.5);
      expect(Math.abs(point.y)).toBeLessThanOrEqual(1.2);
      expect(point.speed).toBeGreaterThan(0);
    }
    expect(tribunal3dDustY(0, 0, 0.1)).toBeCloseTo(0, 10);
    expect(tribunal3dDustY(0, 1000, 0.1)).toBeCloseTo(0.1, 10);
    expect(Math.abs(tribunal3dDustY(1.1, 10000, 0.5))).toBeLessThanOrEqual(1.2);
    expect(icons3d).toContain("new THREE.Points(");
    expect(icons3d).toContain("tribunal3dCameraOrbitAt(elapsed)");
  });
});

describe("Ícones 3D de verdade — cabem os três no celular (Fase 25)", () => {
  it("a cena cabe em 360px e 390px de largura, com os três ícones de uma vez", () => {
    expect(TRIBUNAL_3D_SCENE_HEIGHT).toBe(170);
    expect(tribunal3dSceneFitsWidth(390, 3.8, TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE)).toBe(true);
    expect(tribunal3dSceneFitsWidth(360, 3.8, TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE)).toBe(true);
    expect(tribunal3dSceneFitsWidth(320, 3.8, TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE)).toBe(true);
    expect(tribunal3dSceneFitsWidth(0, 3.8, TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE)).toBe(false);
    expect(tribunal3dSceneFitsWidth(360, 99, TRIBUNAL_3D_CAMERA_FOV, TRIBUNAL_3D_CAMERA_DISTANCE)).toBe(false);
    expect(css).toMatch(/\.tribunal-icons-3d \{[^}]*height: 170px;/);
    expect(css).toContain("overflow: hidden;");
  });

  it("o fallback mostra os três ícones com nome, sem estourar a tela", () => {
    expect(tribunalSection).toContain("<figcaption>Balança</figcaption>");
    expect(tribunalSection).toContain("<figcaption>Martelo</figcaption>");
    expect(tribunalSection).toContain("<figcaption>Livro de leis</figcaption>");
    expect(css).toContain(".tribunal-icons-3d-fallback figure");
    expect(css).toContain("min-width: 76px");
    expect(css).toContain("@media (max-width: 360px)");
    // Botão com alvo de toque de 48px.
    expect(css).toMatch(/\.tribunal-icons-3d-toggle \{[^}]*min-height: 48px;/);
  });

  it("a tela limpa da Fase 23 continua: só os blocos pedidos do Tribunal (a pauta voltou na Fase 29)", () => {
    expect(tribunalSection.match(/<section class="panel/g)?.length).toBe(4);
    expect(tribunalSection.indexOf('id="tribunal-icons-3d"')).toBeLessThan(tribunalSection.indexOf('id="tribunal-laws-list"'));
  });

  it("nada de jogo, voz ou personagens no código novo", () => {
    for (const forbidden of [
      "speechSynthesis", "anjo", "diabo", "😈", "😇", "batalha",
      "XP", "coins", "shop", "recompensa", "nivel", "missao"
    ]) {
      expect(icons3d).not.toContain(forbidden);
    }
    expect(app).not.toContain("speechSynthesis");
    expect(page).not.toContain("speechSynthesis");
    expect(icons3d).not.toContain("supabase");
  });
});
