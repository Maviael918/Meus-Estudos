// Fase 84 — cota de manutenção é reserva mensal (correção dele):
// R$ 50/mês reservados; gasto de R$ 160 consome a cota de 3 meses
// e parte do 4º, saldo negativo equilibra nos meses seguintes.
// Não é a forma que pagou; combustível segue cota simples.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const block82 = app.match(/const CAR_MAINTENANCE_BUDGET_MARKER[\s\S]*?\/\/ Fim do bloco puro da Fase 82\./)?.[0];
const block84 = app.match(/const CAR_INSTALLMENTS_MARKER[\s\S]*?\/\/ Fim do bloco puro da Fase 84\./)?.[0];
if (!block82 || !block84) throw new Error("Blocos das Fases 82/84 não encontrados");
const fase = new Function(`${block82}\n${block84}\n; return {
  carMaintenanceReserve, carMaintenanceExpenseMonths, carAddMonths,
  carMonthQuotaByKindCents, carEncodeInstallmentsDescription,
  carDecodeInstallmentsDescription
};`)();

const peca160 = {
  id: "m1", date: "2026-12-10", status: "paid", amountCents: 16000,
  type: "maintenance", expenseCategory: "Manutenção", description: "Peça"
};
const peca200 = { ...peca160, id: "m2", amountCents: 20000 };
const gasolina = {
  id: "g1", date: "2026-12-04", status: "paid", amountCents: 10000,
  type: "expense", expenseCategory: "Combustível"
};

describe("Fase 84 — reserva mensal de manutenção", () => {
  it("exemplo dele: R$ 50/mês, gasto R$ 160 consome 3 meses e parte do 4º", () => {
    const meses = fase.carMaintenanceExpenseMonths(16000, 5000);
    expect(meses.fullMonths).toBe(3);
    expect(meses.remainderCents).toBe(1000);
    expect(meses.months).toBeCloseTo(3.2);
    const reserva = fase.carMaintenanceReserve([peca160], "2026-12", 5000);
    expect(reserva.creditedCents).toBe(5000);
    expect(reserva.consumedCents).toBe(16000);
    expect(reserva.balanceCents).toBe(-11000);
    expect(reserva.state).toBe("over");
    // Jan -60, Fev -10, Mar +40: positivo em março, 3 créditos.
    expect(reserva.monthsToPositive).toBe(3);
    expect(reserva.positiveMonth).toBe("2027-03");
  });

  it("R$ 200 consome 4 meses exatos da reserva", () => {
    const meses = fase.carMaintenanceExpenseMonths(20000, 5000);
    expect(meses).toEqual({ fullMonths: 4, remainderCents: 0, months: 4 });
    const reserva = fase.carMaintenanceReserve([peca200], "2026-12", 5000);
    expect(reserva.balanceCents).toBe(-15000);
    expect(reserva.positiveMonth).toBe("2027-04");
  });

  it("meses seguintes creditam a reserva e equilibram o saldo", () => {
    expect(fase.carMaintenanceReserve([peca160], "2027-01", 5000).balanceCents).toBe(-6000);
    expect(fase.carMaintenanceReserve([peca160], "2027-02", 5000).balanceCents).toBe(-1000);
    const marco = fase.carMaintenanceReserve([peca160], "2027-03", 5000);
    expect(marco.balanceCents).toBe(4000);
    expect(marco.state).toBe("ok");
    expect(marco.monthsToPositive).toBe(0);
  });

  it("sem gasto, reserva acumula; pendente não debita; sem reserva definida não inventa", () => {
    const vazia = fase.carMaintenanceReserve([], "2026-12", 5000);
    expect(vazia.balanceCents).toBe(5000);
    expect(vazia.consumedCents).toBe(0);
    const pendente = fase.carMaintenanceReserve([{ ...peca160, status: "pending" }], "2026-12", 5000);
    expect(pendente.consumedCents).toBe(0);
    expect(fase.carMaintenanceReserve([peca160], "2026-12", 0).state).toBe("none");
  });

  it("combustível continua cota mensal simples, sem reserva", () => {
    expect(fase.carMonthQuotaByKindCents([gasolina], "2026-12", "fuel")).toBe(10000);
    expect(fase.carMonthQuotaByKindCents([gasolina], "2027-01", "fuel")).toBe(0);
    // Gasolina não debita da reserva de manutenção.
    expect(fase.carMaintenanceReserve([gasolina], "2026-12", 5000).consumedCents).toBe(0);
    // Manutenção conta inteira no mês da compra, sem parcelas.
    expect(fase.carMonthQuotaByKindCents([peca160], "2026-12", "maintenance")).toBe(16000);
    expect(fase.carMonthQuotaByKindCents([peca160], "2027-01", "maintenance")).toBe(0);
  });

  it("marcador antigo de parcelas só é retirado, nunca gravado de novo", () => {
    expect(fase.carEncodeInstallmentsDescription("Peça [parcelas:3]")).toBe("Peça");
    expect(fase.carDecodeInstallmentsDescription("Peça [parcelas:3]", "Manutenção"))
      .toEqual({ description: "Peça", installments: 1 });
  });

  it("tela mostra saldo da reserva e não tem mais botões de parcelas", () => {
    expect(page).not.toContain("data-car-installments");
    expect(page).not.toContain("Dividir na cota de manutenção");
    expect(page).toContain("Reserva de manutenção");
    expect(page).toContain("consome a reserva de 3 meses e parte do 4º");
    expect(app).toContain("Saldo da reserva:");
    expect(app).toContain("Reserva esgotada/adiantada");
    expect(app).toContain("volta ao positivo em");
    expect(app).toContain("consome ${expenseMonths.remainderCents");
    // Finanças: total uma vez só, sem nota de parcelas.
    expect(app).toContain("amountCents: record.amountCents,");
    expect(app).not.toContain("dividido em ${carRecordInstallments");
    expect(sw).toContain("meus-estudos-v80");
  });
});
