// Fase 90 (manutenção diária 2026-12-19) — campos de valor em R$ que
// ainda eram type="number" (novo lançamento, registro do carro, saldo
// inicial, cotas do carro e os formulários dinâmicos de transferência,
// dívida, meta, aporte e edição) passam a aceitar o jeito brasileiro
// de digitar com vírgula, igual ao gasto rápido, à gasolina e ao limite
// da cota. Valor inválido não salva nada; saldo inicial continua
// podendo ser zero ou negativo e cota do carro vazia/zero continua
// significando "sem cota".
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const pureBlock = app.match(/\/\/ Fase 47 — Finanças[\s\S]*?\/\/ Fim do bloco puro da Fase 47\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 47 não encontrado em app.js");
const fin = new Function(`${pureBlock}\n; return { parseFinanceAmountCents };`)();

describe("Fase 90 — parser aceita vírgula, zero e negativo só quando pode", () => {
  it("lançamento continua exigindo valor maior que zero", () => {
    expect(fin.parseFinanceAmountCents("50,50")).toBe(5050);
    expect(fin.parseFinanceAmountCents("1.234,56")).toBe(123456);
    expect(fin.parseFinanceAmountCents("50.50")).toBe(5050);
    for (const bad of ["", "0", "0,00", "-50", "abc", "50,555", null, 50]) {
      expect(fin.parseFinanceAmountCents(bad)).toBeNull();
    }
  });

  it("cota do carro pode ser zero, mas não negativa nem texto", () => {
    expect(fin.parseFinanceAmountCents("0", { allowZero: true })).toBe(0);
    expect(fin.parseFinanceAmountCents("250,00", { allowZero: true })).toBe(25000);
    expect(fin.parseFinanceAmountCents("-10", { allowZero: true })).toBeNull();
    expect(fin.parseFinanceAmountCents("abc", { allowZero: true })).toBeNull();
  });

  it("saldo inicial pode ser zero ou negativo, com vírgula", () => {
    const opts = { allowZero: true, allowNegative: true };
    expect(fin.parseFinanceAmountCents("0", opts)).toBe(0);
    expect(fin.parseFinanceAmountCents("-123,45", opts)).toBe(-12345);
    expect(fin.parseFinanceAmountCents("-1.234,56", opts)).toBe(-123456);
    expect(fin.parseFinanceAmountCents("abc", opts)).toBeNull();
    expect(fin.parseFinanceAmountCents("-", opts)).toBeNull();
  });
});

describe("Fase 90 — campos da tela em texto com teclado decimal", () => {
  it("novo lançamento, registro do carro, saldo inicial e cotas do carro", () => {
    expect(page).toContain('id="personal-finance-amount" name="amount" type="text" inputmode="decimal"');
    expect(page).toContain('id="car-record-amount" type="text" inputmode="decimal"');
    expect(page).toContain('id="finance-account-opening" type="text" inputmode="decimal"');
    expect(page).toContain('id="car-budget-amount" type="text" inputmode="decimal"');
    expect(page).toContain('id="car-maintenance-budget-amount" type="text" inputmode="decimal"');
    // Nenhum campo de valor em R$ sobrou como type="number" na página.
    expect(page).not.toMatch(/id="(personal-finance-amount|car-record-amount|finance-account-opening|car-budget-amount|car-maintenance-budget-amount)"[^>]*type="number"/);
  });

  it("formulários dinâmicos: amount/installmentAmount/interest viram texto decimal", () => {
    expect(app).toContain('["amount", "installmentAmount", "interest"].includes(name)');
    expect(app).toContain('input.inputMode = "decimal"');
    // Parcelas continuam número inteiro com teclado numérico.
    expect(app).toContain('input.inputMode = "numeric"');
  });

  it("quem salva lê pelo parser brasileiro e barra valor inválido", () => {
    expect(app).toContain('parseFinanceAmountCents(byId("personal-finance-amount").value)');
    expect(app).toContain('parseFinanceAmountCents(byId("car-record-amount").value)');
    expect(app).toContain('parseFinanceAmountCents(String(values.get("amount") ?? ""))');
    expect(app).toContain("{ allowZero: true, allowNegative: true }");
    expect(app).toContain('fuelRaw ? parseFinanceAmountCents(fuelRaw, { allowZero: true }) : 0');
    expect(app).toContain("Informe cotas mensais válidas. Ex.: 250 ou 250,00. Vazio ou zero fica sem cota.");
    // Juros com vírgula e parcela inválida barrada antes de salvar.
    expect(app).toContain('Number(interestRaw.replace(",", "."))');
    expect(app).toContain("Informe o valor de cada parcela. Ex.: 50 ou 50,50.");
  });

  it("valor preenchido para editar já aparece com vírgula", () => {
    expect(app).toContain('byId("car-record-amount").value = (Number(record.amountCents) / 100).toFixed(2).replace(".", ",")');
    expect(app).toContain('amountInput.value = (item.amountCents / 100).toFixed(2).replace(".", ",")');
  });

  it("cache sobe para v72", () => {
    expect(sw).toContain("meus-estudos-v85");
  });
});
