import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const src = readFileSync(new URL("../tribunal-historia-bebida.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
describe("Fase 110 réplica Malaca debate", () => {
  it("registra réplica exata somente-leitura", () => {
    expect(src).toContain("Réplica de Malaca");
    expect(src).toContain("trava de 20 dias pra lei nova e 30 dias pra alterar lei em vigor");
    expect(src).toContain("Lei só muda pelo caminho da lei: canetada ou voto");
    expect(src).toContain("Malaca, Ministra do Presidente e Presidente da Corte Maior, 25/12/2026");
    expect(src).toContain("Não altera leis, votos ou decisões");
    expect(src).not.toContain("Ainda não há resposta de Malaca");
  });
  it("cache v93", () => { expect(sw).toContain("meus-estudos-v93"); });
});
