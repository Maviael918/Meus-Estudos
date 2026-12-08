import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Fase 14 — iPhone 14 (390x844): o rodapé fixo (barra inferior de navegação)
// não pode tapar botões nem informações no fim de nenhuma seção.
//
// Diagnóstico que motivou a fase:
// - A barra inferior tem 6 links. Regras conflitantes no CSS colocavam a grade
//   em 6 colunas (1 fileira, rótulos estourando a célula) e o respiro do
//   conteúdo assumia só 66px de barra.
// - Pior: `.study-shell .main-content` (40px) e
//   `.app-shell.finance-mode .main-content` (24px) venciam o respiro móvel
//   por especificidade, então o fim de TODAS as seções ficava escondido atrás
//   da barra (~91px no iPhone 14 com a área segura).
// A correção: barra em 3 colunas x 2 fileiras (2 x 52px + 4px de gap = 108px),
// respiro do conteúdo de 28px + 108px + área segura, e um bloco final que
// vence os paddings menores em todas as seções.

const style = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// Altura da barra acima da área segura: 2 fileiras de 52px + 4px de gap.
const NAV_ROWS_PX = 2 * 52 + 4; // 108
// Respiro extra entre o fim do conteúdo e a barra.
const BREATHING_ROOM_PX = 28;

function mobileBlock() {
  // O bloco móvel principal (max-width:560px) com a barra inferior.
  const found = style.match(
    /@media\(max-width:560px\)\{html,body\{min-height:100%;[\s\S]*?\n\}/,
  );
  expect(found, "bloco móvel principal (max-width:560px) existe").toBeTruthy();
  return found[0];
}

describe("Fase 14 — rodapé do iPhone 14 não tapa o conteúdo", () => {
  it("a viewport cobre a área do notch (viewport-fit=cover)", () => {
    expect(page).toContain('viewport-fit=cover');
  });

  it("a barra inferior é fixa embaixo e respeita a área segura do iPhone", () => {
    const block = mobileBlock();
    expect(block).toContain(".sidebar{inset:auto 0 0;");
    expect(block).toContain("env(safe-area-inset-bottom, 0px)");
  });

  it("a grade do menu inferior é 3 colunas (2 fileiras), sem regra de 4 ou 6 colunas", () => {
    const navGrids = [...style.matchAll(
      /\.main-nav\{[^}]*grid-template-columns:repeat\((\d+)/g,
    )].map((m) => Number(m[1]));
    expect(navGrids.length).toBeGreaterThan(0);
    expect(navGrids).toEqual([3]);
  });

  it("o respiro do conteúdo cobre a altura real da barra + área segura", () => {
    const block = mobileBlock();
    const padding = block.match(
      /\.main-content\{[^}]*padding:0 13px calc\((\d+)px \+ (\d+)px \+ env\(safe-area-inset-bottom, 0px\)\)/,
    );
    expect(padding, "padding-bottom móvel com 108px + safe-area").toBeTruthy();
    const [, breathing, navHeight] = padding.map(Number);
    expect(navHeight).toBe(NAV_ROWS_PX);
    expect(breathing).toBeGreaterThanOrEqual(BREATHING_ROOM_PX);
  });

  it("nenhuma seção perde o respiro: o bloco final vence study-shell e finance-mode", () => {
    // Os paddings antigos que escondiam o conteúdo.
    const studyShellAt = style.indexOf(
      ".study-shell .main-content{max-width:1500px;padding-bottom:40px}",
    );
    const financeModeAt = style.indexOf(
      ".app-shell.finance-mode .main-content{padding:22px 16px 24px}",
    );
    expect(studyShellAt).toBeGreaterThan(0);
    expect(financeModeAt).toBeGreaterThan(0);
    // O bloco final, depois de ambos, com os três seletores e o mesmo respiro.
    const finalAt = style.indexOf("Fase 14 — iPhone 14: o rodapé fixo nunca tapa o conteúdo");
    expect(finalAt).toBeGreaterThan(studyShellAt);
    expect(finalAt).toBeGreaterThan(financeModeAt);
    const finalBlock = style.slice(finalAt);
    expect(finalBlock).toContain(".study-shell .main-content,");
    expect(finalBlock).toContain(".app-shell.finance-mode .main-content {");
    expect(finalBlock).toContain(
      "padding-bottom: calc(28px + 108px + env(safe-area-inset-bottom, 0px));",
    );
  });

  it("o toast fica acima da barra inferior, não atrás dela", () => {
    const block = mobileBlock();
    const toast = block.match(
      /\.toast\{bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom, 0px\)\)/,
    );
    expect(toast, "toast móvel acima da barra").toBeTruthy();
    // Barra (108px) + respiro do topo da barra (6px) + folga (12px).
    expect(Number(toast[1])).toBeGreaterThanOrEqual(NAV_ROWS_PX + 6 + 12);
  });

  it("o app usa 100dvh no celular (sem salto com a barra do Safari)", () => {
    const block = mobileBlock();
    expect(block).toContain("min-height:100dvh");
  });

  it("os links do menu inferior têm alvo de toque de ao menos 48px", () => {
    const block = mobileBlock();
    const link = block.match(/\.nav-link[^{]*\{[^}]*height:(\d+)px/);
    expect(link, "altura do link do menu inferior").toBeTruthy();
    expect(Number(link[1])).toBeGreaterThanOrEqual(48);
  });

  it("todo elemento fixo na parte de baixo usa a área segura", () => {
    // No CSS minificado as declarações se dividem: a base fixa o elemento e
    // o bloco móvel sobrescreve a posição — então o teste olha o bloco móvel,
    // onde .sidebar (barra) e .toast (aviso) ganham a posição final embaixo.
    const block = mobileBlock();
    const sidebar = block.match(/\.sidebar\{[^}]*\}/);
    expect(sidebar, "regra móvel da barra inferior").toBeTruthy();
    expect(sidebar[0]).toContain("inset:auto 0 0");
    expect(sidebar[0]).toContain("safe-area-inset-bottom");
    const toast = block.match(/\.toast\{[^}]*\}/);
    expect(toast, "regra móvel do toast").toBeTruthy();
    expect(toast[0]).toContain("bottom:calc(");
    expect(toast[0]).toContain("safe-area-inset-bottom");
  });

  it("a conta fecha: respiro do conteúdo é maior que a altura da barra", () => {
    const navTotalAboveSafeArea = NAV_ROWS_PX + 6; // 2 fileiras + padding inferior
    const contentClearance = BREATHING_ROOM_PX + NAV_ROWS_PX;
    expect(contentClearance).toBeGreaterThan(navTotalAboveSafeArea);
  });
});
