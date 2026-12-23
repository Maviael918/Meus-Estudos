// Fase 94 — manutenção diária 2026-12-21: calculadora "Etanol ou
// gasolina?" no Meu Carro (preços dele no posto em 2026-12-20:
// etanol R$ 4,89 x gasolina R$ 6,69 — gasolina ganhou). Regra dos
// 70%, só conta na tela: nada salvo, nenhum registro muda.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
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

const run = new Function(
  extractFunction(app, "parseCarFuelPriceMilli") + ";" +
  extractFunction(app, "formatCarFuelPriceMilli") + ";" +
  extractFunction(app, "carFuelChoice") + ";" +
  "return { parseCarFuelPriceMilli, formatCarFuelPriceMilli, carFuelChoice };"
);
const { parseCarFuelPriceMilli, formatCarFuelPriceMilli, carFuelChoice } = run();

describe("Fase 94 — Etanol ou gasolina?", () => {
  it("aceita preço de posto com vírgula e até 3 casas", () => {
    expect(parseCarFuelPriceMilli("4,89")).toBe(4890);
    expect(parseCarFuelPriceMilli("4,899")).toBe(4899);
    expect(parseCarFuelPriceMilli("R$ 6,69")).toBe(6690);
    expect(parseCarFuelPriceMilli("6.69")).toBe(6690);
    expect(parseCarFuelPriceMilli("")).toBeNull();
    expect(parseCarFuelPriceMilli("0")).toBeNull();
    expect(parseCarFuelPriceMilli("-4,89")).toBeNull();
    expect(parseCarFuelPriceMilli("abc")).toBeNull();
  });

  it("caso real dele (4,89 x 6,69): compensa a gasolina, limite R$ 4,68", () => {
    const escolha = carFuelChoice(4890, 6690);
    expect(escolha.vencedor).toBe("gasolina");
    expect(escolha.percentual).toBe(73);
    expect(escolha.limiteEtanolMilli).toBe(4683);
    expect(formatCarFuelPriceMilli(escolha.limiteEtanolMilli)).toBe("R$ 4,68");
  });

  it("etanol barato compensa; exatamente 70% é empate", () => {
    expect(carFuelChoice(4000, 6690).vencedor).toBe("etanol");
    expect(carFuelChoice(4683, 6690).vencedor).toBe("empate");
    expect(carFuelChoice(4682, 6690).vencedor).toBe("etanol");
    expect(carFuelChoice(null, 6690)).toBeNull();
    expect(carFuelChoice(4890, 0)).toBeNull();
  });

  it("painel grande no Resumo do Meu Carro, logo depois de Adicionar gasolina", () => {
    const gasolina = html.indexOf('id="car-fuel-open"');
    const painel = html.indexOf('id="car-fuel-choice-title"');
    expect(gasolina).toBeGreaterThan(-1);
    expect(painel).toBeGreaterThan(gasolina);
    expect(html).toContain("⛽ Etanol ou gasolina?");
    expect(html).toContain('id="car-fuel-choice-etanol"');
    expect(html).toContain('id="car-fuel-choice-gasolina"');
    expect(html).toContain('id="car-fuel-choice-calculate"');
    expect(html).toContain('id="car-fuel-choice-result"');
    expect(html).toContain('inputmode="decimal"');
  });

  it("botão e digitação recalculam; nada é salvo nem sincronizado", () => {
    expect(app).toContain('byId("car-fuel-choice-calculate").addEventListener("click", renderCarFuelChoice)');
    expect(app).toContain('byId("car-fuel-choice-etanol").addEventListener("input", renderCarFuelChoice)');
    expect(app).toContain('byId("car-fuel-choice-gasolina").addEventListener("input", renderCarFuelChoice)');
    const render = extractFunction(app, "renderCarFuelChoice");
    expect(render).not.toContain("saveCarData");
    expect(render).not.toContain("localStorage");
    expect(render).toContain("Compensa a GASOLINA");
    expect(render).toContain("Compensa o ETANOL");
  });

  it("estilo grande no claro e no tema navy/dourado, cache v76", () => {
    expect(css).toContain(".car-fuel-choice-button");
    expect(css).toContain("min-height: 56px");
    expect(tema).toContain(".car-fuel-choice");
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v81"');
  });
});
