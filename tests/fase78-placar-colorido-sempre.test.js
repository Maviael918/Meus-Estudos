// Fase 78 (2026-12-17): ele sentiu falta do placar colorido
// (verde/vermelho) depois que a votação encerrou. O placar dos 4
// ministros fica sempre na página da lei e no modal, mesmo com a
// votação decidida.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

describe("Fase 78 — placar colorido sempre visível", () => {
  it("página da lei mostra resultado colorido da canetada decidida", () => {
    expect(app).toContain("Resultado da votação da canetada");
    expect(app).toContain('tribunalLawScoreboardElement(lastDecree.votes, "canetada")');
    expect(app).toContain("Resultado da votação da extinção");
  });
  it("modal mostra placar de toda canetada/revisão com votos, não só aberta", () => {
    expect(app).not.toContain('const openDecree = data.presidentDecrees.find((entry) => entry.status === "aguardando-revisao");');
    expect(app).toContain('body.append(tribunalLawScoreboardElement(entry.votes, "canetada"))');
    expect(app).toContain('body.append(tribunalLawScoreboardElement(entry.votes, "revisao"))');
  });
  it("chips verde/vermelho/cinza existem no estilo", () => {
    expect(css).toContain(".tribunal-law-score-chip.is-favoravel");
    expect(css).toContain(".tribunal-law-score-chip.is-contra");
  });
  it("cache v62", () => {
    expect(sw).toContain("meus-estudos-v74");
  });
});
