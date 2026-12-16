// Cobertura da Fase 53 — "estou colocando valores do combustível
// e não está contabilizando na cota" (2026-12-15).
//
// Diagnóstico no servidor (só leitura, custom.supabase3): a conta
// somava R$ 260 em dezembro (película R$ 160 em 03/12 +
// combustível R$ 100 em 04/12, cota mensal R$ 250) e não tinha
// registro novo do carro; Finanças tinha um lançamento vivo
// "[Carro] Combustível" de R$ 50, pago, data 07/12, criado em
// 15/12 às 07:58, origem vehicle:<id> sem registro em
// vehicle_records. Causa: combustível manual sem descrição
// (campo opcional) e vehicle_records.description continua NOT
// NULL na nuvem (migração de descrição opcional nunca aplicada
// lá; schema do PostgREST lista description em "required").
// Salvar sincroniza Finanças primeiro e depois sobe o registro,
// que era rejeitado: preso num aparelho só e podendo sumir da
// tela/cota numa atualização concorrente.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const pure51 = app.match(/\/\/ Fase 51 — a cota do carro[\s\S]*?\/\/ Fim do bloco puro da Fase 51\./)?.[0];
const pure53 = app.match(/\/\/ Fase 53 — "estou colocando[\s\S]*?\/\/ Fim do bloco puro da Fase 53\./)?.[0];
if (!pure51 || !pure53) throw new Error("Blocos puros das Fases 51/53 não encontrados em app.js");
const fase = new Function(`${pure51}\n${pure53}\n; return {
  carRecordsToUpload, carMonthPaidCents,
  carRecordCloudDescription, carRecordCloudCategory,
  carRecordCloudType, carRecordCloudStatus,
  carOrphanFinanceCarRecords, carVehicleSaveSignature
};`)();

const MONTH = "2026-12";
// Conta real dele em 2026-12-15 (valores/datas do servidor).
const pelicula = { id: "72b330ea-c0e2-4fb2-b627-e7346ea5b9db", type: "maintenance", expenseCategory: "Manutenção", description: "Película de vidro", amountCents: 16000, date: "2026-12-03", status: "paid" };
const jatauba = { id: "17918cc5-9191-4ddd-9ed7-d5139535e580", type: "expense", expenseCategory: "Combustível", description: "2 viagem a Jataúba", amountCents: 10000, date: "2026-12-04", status: "paid" };
const cloudRecords = [pelicula, jatauba];
// O combustível que ele lançou sem descrição: só o lançamento de
// Finanças chegou à conta (R$ 50, pago, 07/12, criado 15/12).
const orfaoFinanceiro = {
  id: "5a3dbb7d-59aa-4a6a-b583-ab9a7a1bb261",
  type: "expense", amountCents: 5000, date: "2026-12-07", status: "paid",
  description: "[Carro] Combustível", notes: "Registro do veículo: Combustível",
  categoryName: "Carro", sourceSystem: "vehicle",
  sourceRecordId: "a19bbfad-e148-4fd2-8fcf-f51f4fc55fb6",
  idempotencyKey: "vehicle:a19bbfad-e148-4fd2-8fcf-f51f4fc55fb6"
};

describe("Fase 53 — combustível sem descrição conta na cota", () => {
  it("reproduz o caso: conta soma 260 e o órfão de Finanças não contava", () => {
    expect(fase.carMonthPaidCents(cloudRecords, MONTH)).toBe(26000);
  });

  it("descrição nunca vai nula para a nuvem: sem descrição vai a categoria", () => {
    const semDescricao = { type: "expense", expenseCategory: "Combustível", description: null, amountCents: 5000, date: "2026-12-07", status: "paid" };
    expect(fase.carRecordCloudDescription(semDescricao)).toBe("Combustível");
    expect(fase.carRecordCloudDescription({ ...semDescricao, description: "  " })).toBe("Combustível");
    expect(fase.carRecordCloudDescription({ ...semDescricao, description: "Gasolina" })).toBe("Gasolina");
    expect(fase.carRecordCloudDescription({ type: "maintenance", expenseCategory: "", description: null })).toBe("Manutenção");
    expect(fase.carRecordCloudDescription({ ...semDescricao, description: "x".repeat(200) })).toHaveLength(120);
    expect(fase.carRecordCloudCategory({ ...semDescricao, expenseCategory: "y".repeat(80) })).toHaveLength(40);
    expect(fase.carRecordCloudType({ type: "banana" })).toBe("expense");
    expect(fase.carRecordCloudStatus({ status: "paid" })).toBe("paid");
    expect(fase.carRecordCloudStatus({ status: "banana" })).toBe("pending");
  });

  it("o cliente Supabase também nunca manda descrição nula", () => {
    const upsert = client.match(/async upsertVehicleRecord\(values\) \{[\s\S]*?\n    \},/)?.[0];
    expect(upsert).toContain("values.description.trim()");
    expect(upsert).toContain(": category).slice(0, 120)");
    expect(upsert).not.toContain("description: values.description || null");
  });

  it("recupera o registro órfão de Finanças com mesmo id/valor/data/status", () => {
    const [recovered] = fase.carOrphanFinanceCarRecords([orfaoFinanceiro], cloudRecords, [], cloudRecords);
    expect(recovered).toMatchObject({
      id: orfaoFinanceiro.sourceRecordId,
      type: "expense",
      expenseCategory: "Combustível",
      description: null,
      amountCents: 5000,
      date: "2026-12-07",
      status: "paid",
      financeTransactionId: orfaoFinanceiro.id,
      sentToFinance: true
    });
    // Depois de recuperado/subido, a cota de dezembro soma 310.
    expect(fase.carMonthPaidCents([...cloudRecords, recovered], MONTH)).toBe(31000);
    // E a descrição que sobe é a categoria, nunca nula.
    expect(fase.carRecordCloudDescription(recovered)).toBe("Combustível");
  });

  it("não duplica nem ressuscita: já na conta, já local ou com túmulo não recupera", () => {
    const jaNaConta = { ...pelicula, id: orfaoFinanceiro.sourceRecordId };
    expect(fase.carOrphanFinanceCarRecords([orfaoFinanceiro], [...cloudRecords, jaNaConta], [], [])).toEqual([]);
    expect(fase.carOrphanFinanceCarRecords([orfaoFinanceiro], cloudRecords, [], [jaNaConta])).toEqual([]);
    expect(fase.carOrphanFinanceCarRecords([orfaoFinanceiro], cloudRecords, [orfaoFinanceiro.sourceRecordId], [])).toEqual([]);
    // Lançamento que não é do carro, receita ou status estranho não vira registro.
    expect(fase.carOrphanFinanceCarRecords([{ ...orfaoFinanceiro, sourceSystem: "local" }], cloudRecords, [], [])).toEqual([]);
    expect(fase.carOrphanFinanceCarRecords([{ ...orfaoFinanceiro, type: "income" }], cloudRecords, [], [])).toEqual([]);
    expect(fase.carOrphanFinanceCarRecords([{ ...orfaoFinanceiro, status: "cancelled" }], cloudRecords, [], [])).toEqual([]);
  });

  it("descrição real do lançamento é preservada na recuperação", () => {
    const gasolina = { ...orfaoFinanceiro, description: "[Carro] Gasolina" };
    const [recovered] = fase.carOrphanFinanceCarRecords([gasolina], cloudRecords, [], []);
    expect(recovered.description).toBe("Gasolina");
    expect(recovered.expenseCategory).toBe("Combustível");
  });

  it("registro só local sem marca (em voo) é preservado pela foto da conta", () => {
    const emVoo = { id: "aaaaaaaa-1111-4111-8111-111111111111", type: "expense", expenseCategory: "Combustível", description: null, amountCents: 5000, date: "2026-12-15", status: "paid" };
    // É esta lista que applyCarCloudRecords mantém visível.
    const keep = fase.carRecordsToUpload([...cloudRecords, emVoo], cloudRecords, [], new Set(cloudRecords.map((r) => r.id)));
    expect(keep.map((r) => r.id)).toEqual([emVoo.id]);
    expect(app).toContain("carRecordsToUpload(carData.records, cloud.records, deletedRecordIds, seen)");
  });

  it("salvar marca pendente antes de esperar e já recalcula a tela/cota", () => {
    const fuel = app.match(/async function saveCarFuelFromModal\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(fuel.indexOf("record.syncPending = true")).toBeLessThan(fuel.indexOf("await syncCarRecordFinance"));
    expect(fuel).toContain("description: carRecordCloudDescription(record)");
    const manual = app.match(/byId\("car-record-form"\)\.addEventListener\("submit"[\s\S]*?\n\}\);/)?.[0];
    expect(manual.indexOf("record.syncPending = true")).toBeLessThan(manual.indexOf("await syncCarRecordFinance"));
    expect(manual).toContain("description: carRecordCloudDescription(record)");
  });

  it("subida que falha volta para a lista da tela; órfão entra nos candidatos", () => {
    const upload = app.match(/async function uploadLocalCarRecords\(ownerId, cloud\) \{[\s\S]*?\n\}/)?.[0];
    expect(upload).toContain("carOrphanFinanceCarRecords(");
    expect(upload).toContain("if (!carData.records.some((item) => item.id === record.id))");
    expect(upload).toContain("carData.records.push(record)");
    expect(upload).toContain("description: carRecordCloudDescription(record)");
  });

  it("veículo sem mudança não é regravado (sem loop de realtime por cima do lançamento)", () => {
    const values = { id: "v1", ownerId: "u1", model: "Volkswagen Gol G5 2011", plate: "PER4G45", monthlyBudgetCents: 25000, expenseTypes: ["Combustível"] };
    expect(fase.carVehicleSaveSignature(values)).toBe(fase.carVehicleSaveSignature({ ...values }));
    expect(fase.carVehicleSaveSignature({ ...values, monthlyBudgetCents: 30000 })).not.toBe(fase.carVehicleSaveSignature(values));
    const ensure = app.match(/async function ensureCarCloudVehicle\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(ensure).toContain("signature === lastCarVehicleSaveSignature");
  });

  it("service worker atualizado para v38", () => {
    expect(sw).toContain("meus-estudos-v39");
  });
});
