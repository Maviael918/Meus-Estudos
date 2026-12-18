// Fase 83 — só a cota de manutenção divide: gasto de manutenção em
// parcelas mensais na cota; combustível conta inteiro; total uma
// vez em Finanças; marcador invisível sincroniza as parcelas.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const dark = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const block82 = app.match(/const CAR_MAINTENANCE_BUDGET_MARKER[\s\S]*?\/\/ Fim do bloco puro da Fase 82\./)?.[0];
const block83 = app.match(/const CAR_INSTALLMENTS_MARKER[\s\S]*?\/\/ Fim do bloco puro da Fase 83\./)?.[0];
if (!block82 || !block83) throw new Error("Blocos das Fases 82/83 não encontrados");
const fase = new Function(`${block82}\n${block83}\n; return {
  carRecordInstallments, carInstallmentAmountCents, carRecordInstallmentForMonth,
  carMonthMaintenanceInstallments, carMonthQuotaByKindCents,
  carEncodeInstallmentsDescription, carDecodeInstallmentsDescription
};`)();

const manutencao600 = {
  id: "m1", date: "2026-12-10", status: "paid", amountCents: 60000,
  type: "maintenance", expenseCategory: "Manutenção", description: "Suspensão",
  installments: 3
};
const gasolina = {
  id: "g1", date: "2026-12-04", status: "paid", amountCents: 10000,
  type: "expense", expenseCategory: "Combustível", installments: 3
};

describe("Fase 83 — parcelas só na manutenção", () => {
  it("R$ 600 em 3x entra R$ 200/mês na cota por 3 meses", () => {
    expect(fase.carMonthQuotaByKindCents([manutencao600], "2026-12", "maintenance")).toBe(20000);
    expect(fase.carMonthQuotaByKindCents([manutencao600], "2027-01", "maintenance")).toBe(20000);
    expect(fase.carMonthQuotaByKindCents([manutencao600], "2027-02", "maintenance")).toBe(20000);
    expect(fase.carMonthQuotaByKindCents([manutencao600], "2027-03", "maintenance")).toBe(0);
    expect(fase.carMonthQuotaByKindCents([manutencao600], "2026-11", "maintenance")).toBe(0);
  });

  it("combustível nunca divide, mesmo com parcelas gravadas", () => {
    expect(fase.carRecordInstallments(gasolina)).toBe(1);
    expect(fase.carMonthQuotaByKindCents([gasolina], "2026-12", "fuel")).toBe(10000);
    expect(fase.carMonthQuotaByKindCents([gasolina], "2027-01", "fuel")).toBe(0);
  });

  it("à vista e pendente seguem como antes; centavos fecham o total", () => {
    const aVista = { ...manutencao600, installments: 1 };
    expect(fase.carMonthQuotaByKindCents([aVista], "2026-12", "maintenance")).toBe(60000);
    expect(fase.carMonthQuotaByKindCents([{ ...manutencao600, status: "pending" }], "2026-12", "maintenance")).toBe(0);
    const partes = [0, 1, 2].map((i) => fase.carInstallmentAmountCents(10000, 3, i));
    expect(partes).toEqual([3334, 3333, 3333]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(10000);
  });

  it("parcela do mês é identificada: X de Y, de qual gasto", () => {
    const [parcela] = fase.carMonthMaintenanceInstallments([manutencao600], "2027-01");
    expect(parcela.index).toBe(2);
    expect(parcela.count).toBe(3);
    expect(parcela.amountCents).toBe(20000);
    expect(parcela.record.description).toBe("Suspensão");
    expect(app).toContain("Parcela ${parcel.index} de ${parcel.count} de");
    expect(app).toContain("dividido em ${recordParcels}x de");
  });

  it("editar valor/data/parcelas recalcula; excluir tira as parcelas", () => {
    const editado = { ...manutencao600, amountCents: 90000, installments: 3 };
    expect(fase.carMonthQuotaByKindCents([editado], "2027-01", "maintenance")).toBe(30000);
    const adiado = { ...manutencao600, date: "2027-01-10" };
    expect(fase.carMonthQuotaByKindCents([adiado], "2026-12", "maintenance")).toBe(0);
    expect(fase.carMonthQuotaByKindCents([], "2026-12", "maintenance")).toBe(0);
  });

  it("marcador sincroniza sem aparecer e sem migração", () => {
    const cloud = fase.carEncodeInstallmentsDescription("Suspensão", manutencao600);
    expect(cloud).toBe("Suspensão [parcelas:3]");
    expect(fase.carDecodeInstallmentsDescription(cloud, "Manutenção"))
      .toEqual({ description: "Suspensão", installments: 3 });
    // Aparelho antigo sem marcador = à vista (backfill).
    expect(fase.carDecodeInstallmentsDescription("Suspensão", "Manutenção"))
      .toEqual({ description: "Suspensão", installments: 1 });
    // Descrição longa continua cabendo nos 120 da nuvem.
    const longa = fase.carEncodeInstallmentsDescription("x".repeat(200), manutencao600);
    expect(longa.length).toBeLessThanOrEqual(120);
    expect(longa.endsWith("[parcelas:3]")).toBe(true);
    // Combustível nunca ganha marcador.
    expect(fase.carEncodeInstallmentsDescription("Gasolina", gasolina)).toBe("Gasolina");
    expect(app).toContain("carEncodeInstallmentsDescription(");
    expect(app).toContain("carDecodeInstallmentsDescription(");
  });

  it("Finanças recebe o total uma vez só, com a divisão na nota", () => {
    expect(app).toContain("amountCents: record.amountCents,");
    expect(app).toContain("dividido em ${carRecordInstallments(record)}x na cota de manutenção");
    expect(app).toContain('syncFinanceEntryFromSource("vehicle", record.id');
  });

  it("formulário tem botões grandes de parcelas e prévia por mês", () => {
    for (const n of [1, 2, 3, 4, 6, 10, 12]) {
      expect(page).toContain(`data-car-installments="${n}"`);
    }
    expect(page).toContain('id="car-record-installments-custom"');
    expect(page).toContain('id="car-record-installments-preview"');
    expect(page).toContain("Só a manutenção divide");
    expect(app).toContain("function updateCarInstallmentsField()");
    expect(app).toContain("carRecordFormIsMaintenance()");
    expect(styles).toContain(".car-installments-buttons button");
    expect(styles).toMatch(/\.car-installments-buttons button \{[^}]*min-height: 52px/);
    expect(dark).toContain(".car-installments-buttons button.is-selected");
    expect(sw).toContain("meus-estudos-v65");
  });
});
