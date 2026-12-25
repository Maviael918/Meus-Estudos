// Fase 103 — ele rejeitou a caixa da Fase 102 ("ficou horrível...
// cadeiras tipo pizza igual a do Supremo mesmo e o martelo da
// justiça e não de construção"): plenário em semicírculo SVG e
// malhete de juiz desenhado. Nenhuma regra de votação muda.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const tema = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") { depth -= 1; if (!depth) return source.slice(start, i + 1); }
  }
  throw new Error(name);
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_MINISTERS") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  "let tribunalSvgUid = 0;" +
  ["tribunalLawPowerLabel", "tribunalLawVoteLabel", "tribunalLawScoreboard",
   "tribunalVoteBoxState", "tribunalSvgEscape", "tribunalGavelSvgMarkup",
   "tribunalPlenarySeatMarkup", "tribunalPlenarySvgMarkup"]
    .map((n) => extractFunction(app, n)).join(";") +
  ";return { tribunalVoteBoxState, tribunalPlenarySvgMarkup, tribunalGavelSvgMarkup };"
)();
const seguro = {
  malaca: { decision: "ativar" },
  ciencia: { decision: "abstencao" }
};

describe("Fase 103 — plenário tipo Supremo e malhete da justiça", () => {
  it("plenário: 4 cadeiras em arco com nome, cargo e voto; aguardando apagado", () => {
    const state = t.tribunalVoteBoxState(seguro, "pauta");
    const svg = t.tribunalPlenarySvgMarkup(state);
    expect(svg).toContain('viewBox="0 0 362 330"');
    expect(svg).toContain("PLENÁRIO");
    expect(svg).toContain("MINISTÉRIO DOS 4 PODERES");
    for (const name of ["Rafael", "Leon", "Helena", "Malaca"]) expect(svg).toContain(name);
    for (const office of ["RELIGIÃO", "NEUROCIÊNCIA", "HISTÓRIA", "PRESIDENTE"]) expect(svg).toContain(office);
    expect(svg).toContain("● ATIVAR");
    expect(svg).toContain("● absteve-se");
    expect(svg.match(/○ aguardando/g)).toHaveLength(2);
    expect(svg.match(/tribunal-plenary-seat/g)).toHaveLength(4);
    expect(svg.match(/is-voted/g)).toHaveLength(2);
    // arco do semicírculo: pontas baixas, meio alto
    expect(svg).toContain("translate(9,96)");
    expect(svg).toContain("translate(100,20)");
    expect(svg).toContain("translate(186,20)");
    expect(svg).toContain("translate(277,96)");
    // mesa curva + microfones
    expect(svg).toContain("Q181 192 360 302");
  });
  it("malhete da justiça em SVG: cabeça cilíndrica, faixas douradas, base; sem emoji de construção na votação", () => {
    const svg = t.tribunalGavelSvgMarkup();
    expect(svg).toContain("tribunal-gavel-swing");
    expect(svg).toContain('viewBox="0 0 220 175"');
    expect(app).toContain("gavel.innerHTML = tribunalGavelSvgMarkup();");
    expect(app).toContain("chairs.innerHTML = tribunalPlenarySvgMarkup(state);");
    // nenhum botão/legenda de voto com martelo de construção
    expect(app).not.toContain("🔨 Registrar voto");
    expect(app).not.toContain('gavel.textContent = "🔨"');
    expect(app).not.toContain('"🪑"');
  });
  it("animação bate na base (giro anti-horário) e fechamento mantém 3 batidas + fogos", () => {
    expect(tema).toContain("transform-origin: 152px 128px");
    expect(tema).toContain("rotate(-19deg)");
    expect(tema).toContain("@keyframes tribunal-gavel-bang3");
    expect(tema).toContain(".tribunal-plenary-svg");
    expect(app).toContain('playFeedbackSound(closed ? "gavel3" : "gavel")');
    expect(app).toContain("celebrationFireworks()");
    expect(sw).toContain("meus-estudos-v91");
  });
});
