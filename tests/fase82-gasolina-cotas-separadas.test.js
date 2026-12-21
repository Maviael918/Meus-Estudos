// Fase 82 — toque no ícone ⛽ abre Adicionar gasolina; cotas de
// combustível e manutenção separadas e configuráveis.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const block = app.match(/const CAR_MAINTENANCE_BUDGET_MARKER[\s\S]*?\/\/ Fim do bloco puro da Fase 82\./)?.[0];
if (!block) throw new Error("Bloco da Fase 82 não encontrado");
const fase = new Function(`${block}\n; return { carRecordBudgetKind, carMonthPaidByKindCents, carBudgetUsage, carDecodeExpenseTypes, carEncodeExpenseTypes };`)();

const records = [
  { date: "2026-12-04", status: "paid", amountCents: 10000, type: "expense", expenseCategory: "Combustível" },
  { date: "2026-12-07", status: "paid", amountCents: 5000, type: "expense", expenseCategory: "combustivel" },
  { date: "2026-12-10", status: "pending", amountCents: 99900, type: "expense", expenseCategory: "Combustível" },
  { date: "2026-12-03", status: "paid", amountCents: 16000, type: "maintenance", expenseCategory: "Manutenção" },
  { date: "2026-12-05", status: "paid", amountCents: 7000, type: "expense", expenseCategory: "Seguro" },
  { date: "2026-11-20", status: "paid", amountCents: 8000, type: "expense", expenseCategory: "Combustível" }
];

describe("Fase 82 — botão gasolina", () => {
  it("filhos do botão não interceptam o toque (ícone abre a janelinha)", () => {
    expect(styles).toMatch(/\.car-fuel-button > \* \{[^}]*pointer-events: none/);
    expect(app).toContain('byId("car-fuel-open").addEventListener("click", openCarFuelModal)');
    expect(page).toContain('class="car-fuel-button-icon"');
  });
});

describe("Fase 82 — cotas separadas", () => {
  it("cada cota conta só a sua categoria paga do mês", () => {
    expect(fase.carMonthPaidByKindCents(records, "2026-12", "fuel")).toBe(15000);
    expect(fase.carMonthPaidByKindCents(records, "2026-12", "maintenance")).toBe(16000);
    expect(fase.carRecordBudgetKind(records[4])).toBeNull();
  });

  it("alerta em 80% e ao passar; sem cota não inventa limite", () => {
    expect(fase.carBudgetUsage(20000, 25000).state).toBe("warn");
    expect(fase.carBudgetUsage(26000, 25000).state).toBe("over");
    expect(fase.carBudgetUsage(10000, 25000).state).toBe("ok");
    expect(fase.carBudgetUsage(10000, 0).state).toBe("none");
  });

  it("marcador sincroniza manutenção sem aparecer como tipo", () => {
    const encoded = fase.carEncodeExpenseTypes(["Combustível", "Manutenção"], 30000);
    const decoded = fase.carDecodeExpenseTypes(encoded);
    expect(decoded.types).toEqual(["Combustível", "Manutenção"]);
    expect(decoded.maintenanceBudgetCents).toBe(30000);
    // Aparelho antigo sem marcador: null = preservar local.
    expect(fase.carDecodeExpenseTypes(["Combustível"]).maintenanceBudgetCents).toBeNull();
    // Limpar a cota também sincroniza (marcador zero).
    expect(fase.carDecodeExpenseTypes(fase.carEncodeExpenseTypes([], 0)).maintenanceBudgetCents).toBe(0);
  });

  it("cota antiga vira combustível e telas têm as duas cotas", () => {
    expect(app).toContain("value.fuelMonthlyBudgetCents ?? value.monthlyBudgetCents");
    expect(page).toContain('id="car-fuel-budget-title"');
    expect(page).toContain('id="car-maintenance-budget-title"');
    expect(page).toContain('id="car-maintenance-budget-amount"');
    expect(page).toContain("Cota mensal de combustível");
    expect(page).toContain("Reserva mensal de manutenção");
    expect(app).toContain("setCarBudgets(fuelCents, maintenanceCents)");
    expect(sw).toContain("meus-estudos-v76");
  });
});
