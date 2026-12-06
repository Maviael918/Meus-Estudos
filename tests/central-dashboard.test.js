import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

describe("central finance dashboard", () => {
  it("has a dynamic finance summary element in the Central launcher", () => {
    expect(page).toContain('id="central-finance-summary"');
    expect(page).toContain('<small id="central-finance-summary">Organize contas, despesas, receitas e metas</small>');
  });

  it("extracts pure monthly totals with the same filters as the finance view", () => {
    expect(app).toContain("function computePersonalFinanceMonthlyTotals(month)");
    expect(app).toContain('item.type === "income" && item.status === "received"');
    expect(app).toContain('item.type === "expense" && item.status === "paid"');
    expect(app).toContain("balanceCents: incomeCents - expenseCents");
    expect(app).toContain("const { incomeCents, expenseCents, totalBalanceCents } = computePersonalFinanceMonthlyTotals(selectedMonth);");
  });

  it("computes monthly totals from in-memory data without double-counting car costs", () => {
    const helper = app.match(/function computePersonalFinanceMonthlyTotals\(month\) \{[\s\S]*?\n\}/)?.[0];
    expect(helper).toBeTruthy();
    const transactions = [
      { type: "income", status: "received", amountCents: 10000, date: "2026-12-05" },
      { type: "income", status: "pending", amountCents: 5000, date: "2026-12-06" },
      { type: "expense", status: "paid", amountCents: 3000, date: "2026-12-10" },
      { type: "expense", status: "pending", amountCents: 2000, date: "2026-12-11" },
      { type: "expense", status: "paid", amountCents: 7000, date: "2026-11-20" }
    ];
    const compute = new Function(
      "personalFinanceTransactions",
      "personalFinanceAccounts",
      "accountBalanceCents",
      `${helper}; return computePersonalFinanceMonthlyTotals("2026-12");`
    )(transactions, [{ id: "a1", archived: false, includeInTotal: true }], () => 4200);
    expect(compute).toEqual({
      month: "2026-12",
      incomeCents: 10000,
      expenseCents: 3000,
      balanceCents: 7000,
      totalBalanceCents: 4200
    });
  });

  it("updates the Central summary from the current month, with loading and fallback states", () => {
    expect(app).toContain("function updateCentralFinanceSummary()");
    expect(app).toContain("computePersonalFinanceMonthlyTotals(localDateInputValue().slice(0, 7))");
    expect(app).toContain('"Carregando dados financeiros..."');
    expect(app).toContain("if (financeCloudUserId && !financeCloudReady)");
    expect(app).toContain("Saldo do mês ${formatBRL(totals.balanceCents)} · Despesas ${formatBRL(totals.expenseCents)}");
    expect(app).toContain("CENTRAL_FINANCE_SUMMARY_FALLBACK");
    expect(app).toContain('byId("central-finance-summary")');
  });

  it("calls the summary update from renderPersonalFinance and once at boot", () => {
    expect(app).toContain("updateCentralFinanceSummary();");
    expect(app.match(/updateCentralFinanceSummary\(\);/g).length).toBeGreaterThanOrEqual(2);
    expect(app).toContain("setAccountButton();\nupdateCentralFinanceSummary();");
  });
});
