// Fase 96 (pedido dele 2026-12-22) — Leon vira Ministro da
// Neurociência (ele ama neurociência; outra IA fará esse papel).
// Só o nome do cargo muda: id interno "ciencia" e Dia 2 intactos,
// para não perder votos já registrados.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

describe("Fase 96 — Leon, Ministro da Neurociência", () => {
  it("cargo renomeado em app e index, sem sobrar o nome antigo", () => {
    expect(app).toContain('label: "Leon — Ministro da Neurociência"');
    expect(app).toContain('office: "Ministro da Neurociência"');
    expect(app).not.toContain("Ministro da Ciência");
    expect(html).not.toContain("Dia 2 Ciência");
    expect(html).toContain("Dia 2 Neurociência");
  });

  it("id interno e Dia 2 preservados (votos antigos não se perdem)", () => {
    expect(app).toContain('{ id: "ciencia", name: "Leon", office: "Ministro da Neurociência"');
    expect(app).toContain("vota no Dia 2");
  });

  it("cache atualizado", () => {
    expect(sw).toContain("meus-estudos-v90");
  });
});
