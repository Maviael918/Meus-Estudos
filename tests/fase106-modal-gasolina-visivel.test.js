// Fase 106 — relato dele em 24/12/2026: no Meu Carro, ao tocar em
// "⛽ Adicionar gasolina" para colocar o valor fixo, o modal abria
// "em outra tela" e ele só conseguia visualizar voltando para o
// Início. Causa: o modal era filho direto do .main-content, e a
// regra .main-content.car-view>:not(#carro){display:none} escondia
// tudo que não fosse a seção do carro — inclusive o modal, mesmo
// depois de tirar a classe hidden. Ao voltar ao Início a classe
// car-view saía e o modal "aparecia". Correção: os modais do Meu
// Carro (gasolina e marcar manutenção como feita, mesmo defeito)
// moram fora do .main-content, junto dos outros modais, e a regra
// de esconder as outras seções não alcança .modal-backdrop.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

describe("Fase 106 — modal da gasolina visível na tela do Meu Carro", () => {
  it("o modal da gasolina fica fora do .main-content (depois do </main>)", () => {
    const mainEnd = page.indexOf("</main>");
    const fuelModal = page.indexOf('id="car-fuel-modal"');
    expect(mainEnd).toBeGreaterThan(-1);
    expect(fuelModal).toBeGreaterThan(mainEnd);
  });

  it("o modal de marcar manutenção como feita também fica fora (mesmo defeito)", () => {
    const mainEnd = page.indexOf("</main>");
    const doneModal = page.indexOf('id="car-maintenance-done-modal"');
    expect(doneModal).toBeGreaterThan(mainEnd);
  });

  it("a regra que esconde as outras seções não esconde modal nenhum", () => {
    expect(styles).toContain(".main-content.car-view>:not(#carro):not(.modal-backdrop){display:none}");
    expect(styles).toContain(".main-content.finance-view>:not(#financas):not(.modal-backdrop){display:none}");
    expect(styles).not.toContain(".main-content.car-view>:not(#carro){display:none}");
  });

  it("o botão continua na tela do carro e abre o modal tirando o hidden", () => {
    const carSection = page.indexOf('id="carro"');
    const fuelButton = page.indexOf('id="car-fuel-open"');
    const mainEnd = page.indexOf("</main>");
    expect(fuelButton).toBeGreaterThan(carSection);
    expect(fuelButton).toBeLessThan(mainEnd);
    expect(app).toContain('byId("car-fuel-open").addEventListener("click", openCarFuelModal)');
    const open = app.match(/function openCarFuelModal\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(open).toContain('modal.classList.remove("hidden")');
  });

  it("valores fixos, valor livre, cancelar e fechar continuam no modal", () => {
    for (const amount of ["4000", "5000", "10000"]) {
      expect(page).toContain(`data-car-fuel-amount="${amount}"`);
    }
    expect(page).toContain('id="car-fuel-amount"');
    expect(page).toContain('id="car-fuel-confirm"');
    expect(page).toContain('id="car-fuel-cancel"');
    expect(page).toContain('id="car-fuel-close"');
  });

  it("cache v88", () => {
    expect(sw).toContain("meus-estudos-v88");
  });
});
