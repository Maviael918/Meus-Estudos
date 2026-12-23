// Cobertura da Fase 45 — botão rápido "⛽ Adicionar gasolina" no Meu
// Carro. Um toque abre a janelinha, um toque escolhe o valor fixo
// (R$ 40, R$ 50 ou R$ 100) ou ele digita outro valor, e Salvar grava o
// abastecimento pelo caminho que já existia: registro do carro tipo
// "expense", categoria "Combustível", descrição "Gasolina", hoje, pago,
// enviado para Finanças pelo syncCarRecordFinance (idempotente por
// vehicle:<id do registro>). Sem litros/km/posto: o registro do carro
// não tem esses campos e nada aqui cria campo novo nem migração.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

// O bloco puro da Fase 45 (valores fixos, leitura do valor digitado e
// montagem do registro), avaliado sem DOM.
const fuelBlock = app.match(/const CAR_FUEL_FIXED_AMOUNTS_CENTS[\s\S]*?sentToFinance: false\n  \};\n\}/)?.[0];
if (!fuelBlock) throw new Error("Bloco da Fase 45 não encontrado em app.js");
const fuel = new Function(`${fuelBlock}; return { CAR_FUEL_FIXED_AMOUNTS_CENTS, CAR_FUEL_CATEGORY, CAR_FUEL_DESCRIPTION, CAR_FUEL_INVALID_MESSAGE, parseCarFuelAmountCents, buildCarFuelRecord };`)();

describe("Fase 45 — valores fixos e valor digitado", () => {
  it("os valores fixos são R$ 40, R$ 50 e R$ 100, em centavos", () => {
    expect(fuel.CAR_FUEL_FIXED_AMOUNTS_CENTS).toEqual([4000, 5000, 10000]);
  });

  it("a janelinha tem os três botões fixos de um toque", () => {
    expect(page).toContain('data-car-fuel-amount="4000"');
    expect(page).toContain('data-car-fuel-amount="5000"');
    expect(page).toContain('data-car-fuel-amount="10000"');
    expect(page).toContain(">R$ 40</button>");
    expect(page).toContain(">R$ 50</button>");
    expect(page).toContain(">R$ 100</button>");
  });

  it("tocar no valor fixo preenche o campo e marca o botão escolhido", () => {
    expect(app).toContain('byId("car-fuel-amount").value = (amountCents / 100).toFixed(2).replace(".", ",")');
    expect(app).toContain("selectCarFuelFixedButton(amountCents)");
    // O que o botão fixo escreve no campo volta como o mesmo valor.
    for (const cents of fuel.CAR_FUEL_FIXED_AMOUNTS_CENTS) {
      const written = (cents / 100).toFixed(2).replace(".", ",");
      expect(fuel.parseCarFuelAmountCents(written)).toBe(cents);
    }
  });

  it("aceita valor digitado do jeito brasileiro, com vírgula decimal", () => {
    expect(fuel.parseCarFuelAmountCents("50")).toBe(5000);
    expect(fuel.parseCarFuelAmountCents("50,50")).toBe(5050);
    expect(fuel.parseCarFuelAmountCents("50,5")).toBe(5050);
    expect(fuel.parseCarFuelAmountCents("50.50")).toBe(5050);
    expect(fuel.parseCarFuelAmountCents("R$ 75,90")).toBe(7590);
    expect(fuel.parseCarFuelAmountCents(" 30 ")).toBe(3000);
    expect(fuel.parseCarFuelAmountCents("1.234,56")).toBe(123456);
    expect(fuel.parseCarFuelAmountCents("1.000")).toBe(100000);
    expect(fuel.parseCarFuelAmountCents("0,01")).toBe(1);
  });

  it("o campo de outro valor abre o teclado numérico no iPhone", () => {
    expect(page).toContain('id="car-fuel-amount" type="text" inputmode="decimal"');
  });
});

describe("Fase 45 — valor inválido não salva", () => {
  it("vazio, zero, negativo e texto não viram valor", () => {
    for (const bad of ["", "   ", "0", "0,00", "-50", "abc", "50,555", "5,0,0", "R$", null, undefined, 50]) {
      expect(fuel.parseCarFuelAmountCents(bad)).toBeNull();
    }
  });

  it("salvar com valor inválido mostra o aviso e não cria registro", () => {
    const save = app.match(/async function saveCarFuelFromModal\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toBeTruthy();
    // O aviso vem antes de qualquer push no histórico.
    expect(save.indexOf("CAR_FUEL_INVALID_MESSAGE")).toBeLessThan(save.indexOf("carData.records.push(record)"));
    expect(save).toContain("if (amountCents === null)");
    expect(fuel.CAR_FUEL_INVALID_MESSAGE).toContain("maior que zero");
  });

  it("registro com valor, data ou id inválidos não é montado", () => {
    expect(fuel.buildCarFuelRecord(0, "2026-12-13", "id-1")).toBeNull();
    expect(fuel.buildCarFuelRecord(-5000, "2026-12-13", "id-1")).toBeNull();
    expect(fuel.buildCarFuelRecord(50.5, "2026-12-13", "id-1")).toBeNull();
    expect(fuel.buildCarFuelRecord(5000, "13/12/2026", "id-1")).toBeNull();
    expect(fuel.buildCarFuelRecord(5000, "2026-12-13", "")).toBeNull();
  });
});

describe("Fase 45 — o abastecimento entra pelo caminho que já existe", () => {
  it("monta o registro igual ao do formulário: Gasto, Combustível, hoje, pago", () => {
    expect(fuel.buildCarFuelRecord(5000, "2026-12-13", "id-1")).toEqual({
      id: "id-1",
      type: "expense",
      expenseCategory: "Combustível",
      description: "Gasolina",
      amountCents: 5000,
      date: "2026-12-13",
      status: "paid",
      sentToFinance: false
    });
    // "Combustível" é categoria padrão do carro, sempre presente.
    expect(app).toContain('const defaultCarExpenseTypes = ["Manutenção", "Seguro", "Combustível", "Documentação", "Outros"]');
  });

  it("salva no histórico do carro e envia para Finanças pelo sync de sempre", () => {
    const save = app.match(/async function saveCarFuelFromModal\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toContain("buildCarFuelRecord(amountCents, localDateInputValue(), createFinanceItemId())");
    expect(save).toContain("carData.records.push(record)");
    expect(save).toContain("await syncCarRecordFinance(record, true)");
    expect(save).toContain("await window.supabaseApp.upsertVehicleRecord({");
    expect(save).toContain("record.syncPendingVersion = CAR_RECORD_SYNC_VERSION");
    expect(save).toContain("renderCarSystem()");
    // Nada de criar lançamento financeiro por fora do caminho idempotente.
    expect(save).not.toContain("syncFinanceEntryFromSource");
    expect(save).not.toContain("personalFinanceTransactions.push");
  });

  it("não duplica: toque duplo é travado e a nova tentativa reusa o mesmo registro", () => {
    const save = app.match(/async function saveCarFuelFromModal\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toContain("if (carFuelSaving) return;");
    expect(save).toContain("setCarFuelSaving(true)");
    // Falha em Finanças guarda o registro; salvar de novo atualiza o
    // mesmo id (mesma chave vehicle:<id>), sem segundo abastecimento.
    expect(save).toContain("let record = carFuelPendingRecord;");
    expect(save).toContain("carFuelPendingRecord = record;");
    expect(save).toContain("não vai duplicar");
    // A chave de idempotência continua sendo a do sync central.
    expect(app).toContain('syncFinanceEntryFromSource("vehicle", record.id');
  });

  it("confirma com toast e som no padrão do sistema", () => {
    const save = app.match(/async function saveCarFuelFromModal\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toContain("salva e enviada para Finanças");
    expect(save).toContain('"success"');
    expect(save).toContain('playFeedbackSound("tap")');
    expect(save).toContain("formatBRL(record.amountCents)");
  });

  it("o histórico continua paginado como na Fase 42", () => {
    expect(app).toContain('applyListPagination(list, "car-records", 5)');
  });
});

describe("Fase 45 — botão e janelinha na tela Meu Carro", () => {
  it("o botão grande com a bomba fica no topo do Resumo do carro", () => {
    expect(page).toContain('id="car-fuel-open"');
    expect(page).toContain("⛽");
    expect(page).toContain("<strong>Adicionar gasolina</strong>");
    const dashboard = page.indexOf('id="car-dashboard-view"');
    const button = page.indexOf('id="car-fuel-open"');
    const summary = page.indexOf('class="car-summary-grid"');
    expect(dashboard).toBeLessThan(button);
    expect(button).toBeLessThan(summary);
  });

  it("abre, fecha no ×, no Cancelar, tocando fora e no Escape, sem salvar", () => {
    expect(app).toContain('byId("car-fuel-open").addEventListener("click", openCarFuelModal)');
    expect(app).toContain('byId("car-fuel-close").addEventListener("click", closeCarFuelModal)');
    expect(app).toContain('byId("car-fuel-cancel").addEventListener("click", closeCarFuelModal)');
    expect(app).toContain('if (event.target === byId("car-fuel-modal")) closeCarFuelModal()');
    expect(app).toContain('if (!byId("car-fuel-modal").classList.contains("hidden")) closeCarFuelModal()');
    expect(page).toContain('id="car-fuel-modal" role="dialog" aria-modal="true"');
  });

  it("alvos grandes e fontes grandes, no claro e no navy/dourado", () => {
    expect(styles).toContain(".car-fuel-button");
    expect(styles).toMatch(/\.car-fuel-button \{[^}]*min-height: 76px/);
    expect(styles).toMatch(/\.car-fuel-fixed-button \{[^}]*min-height: 64px/);
    expect(styles).toMatch(/\.car-fuel-amount-input \{[^}]*min-height: 56px/);
    expect(styles).toMatch(/\.car-fuel-confirm \{[^}]*min-height: 56px/);
    expect(darkStyles).toContain(".car-fuel-button");
    expect(darkStyles).toContain("var(--tema-ouro)");
  });

  it("service worker sobe para v30 para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v79");
  });
});
