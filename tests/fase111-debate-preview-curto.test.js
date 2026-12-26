import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const src = readFileSync(new URL("../tribunal-historia-bebida.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
describe("Fase 111 debate: preview curto e instalação segura", () => {
  it("Início do Tribunal mostra só o resumo; textos inteiros ficam na página Debate", () => {
    expect(src).toContain("Leon propôs revisar as regras em 14 dias, sem punição automática. Malaca respondeu defendendo as travas de 20/30 dias: revisar o registro, não as leis.");
    // Preview não recebe mais proposta/réplica inteiras.
    expect(src).not.toContain("previewText.textContent = PROPOSAL");
    expect(src).not.toContain("previewReply.textContent = MALACA_REPLY");
    // Página Debate continua com os textos completos registrados.
    expect(src).toContain("text.textContent = PROPOSAL");
    expect(src).toContain("reply.textContent = MALACA_REPLY");
    expect(src).toContain("💬 Abrir debate");
  });
  it("instalar antes do app.js não quebra: espera DOMContentLoaded/load", () => {
    expect(src).toContain("catch (error)");
    expect(src).toContain('document.addEventListener("DOMContentLoaded", installReadOnlyDebateCard, { once: true })');
    expect(src).toContain('window.addEventListener("load", installReadOnlyDebateCard, { once: true })');
    // Continua somente-leitura: sem tocar dados/sync.
    expect(src).not.toContain("localStorage.setItem");
    expect(src).not.toContain("tribunalData.");
  });
  it("cache v93", () => { expect(sw).toContain("meus-estudos-v93"); });
});
