// Cobertura da Fase 51 — divergência da cota do carro entre
// aparelhos (2026-12-14 ~22:51: PC R$ 260, iPhone R$ 350, mesmo
// depois do 🔄 Atualizar tudo da Central).
//
// Diagnóstico no servidor (leitura): vehicles.monthly_budget_cents
// = 25000 (cota R$ 250); vehicle_records pagos de dezembro vivos =
// película R$ 160 (03/12) + combustível R$ 100 (04/12) = R$ 260.
// finance_budgets vazio e nenhum lançamento de dezembro nas
// Finanças: a "cota do carro" é o uso da cota mensal do Meu Carro.
// O PC estava certo em relação à conta; os R$ 90 a mais existiam
// só no iPhone (registro local cuja subida falhou/não aconteceu).
//
// Causa: refreshCarFromCloud (caminho do Atualizar tudo) só
// preservava o registro pendente neste aparelho e nunca tentava
// subir de novo — e o selo do Meu Carro dizia "atualizado".
// Correção: Atualizar tudo e login sobem todo registro do carro
// que só existe neste aparelho (com ou sem marca de pendente) e a
// edição pendente, sem duplicar (upsert pelo mesmo id), sem
// ressuscitar excluído (túmulo deletedRecordIds + ids já
// sincronizados) e com selo honesto quando algo não sobe.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const pureBlock = app.match(/\/\/ Fase 51 — a cota do carro[\s\S]*?\/\/ Fim do bloco puro da Fase 51\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 51 não encontrado em app.js");
const fase51 = new Function(`${pureBlock}\n; return {
  carRecordsToUpload, carConvergedRecords, carMonthPaidCents
};`)();

const MONTH = "2026-12";
// Conta real dele em 2026-12-14 (valores/datas do servidor).
const pelicula = { id: "72b330ea-c0e2-4fb2-b627-e7346ea5b9db", type: "maintenance", expenseCategory: "Manutenção", description: "Película de vidro", amountCents: 16000, date: "2026-12-03", status: "paid" };
const jatauba = { id: "17918cc5-9191-4ddd-9ed7-d5139535e580", type: "expense", expenseCategory: "Combustível", description: "2 viagem a Jataúba", amountCents: 10000, date: "2026-12-04", status: "paid" };
const cloudRecords = [pelicula, jatauba];
// Os R$ 90 que só existiam no iPhone (id local, subida falhou).
const soNoIphone = { id: "aaaaaaaa-1111-4111-8111-111111111111", type: "expense", expenseCategory: "Combustível", description: "Gasolina", amountCents: 9000, date: "2026-12-14", status: "paid", syncPending: true, syncPendingVersion: 2 };

describe("Fase 51 — cota do carro igual nos dois aparelhos", () => {
  it("reproduz o caso: conta soma 260, iPhone com registro só local soma 350", () => {
    expect(fase51.carMonthPaidCents(cloudRecords, MONTH)).toBe(26000);
    expect(fase51.carMonthPaidCents([...cloudRecords, soNoIphone], MONTH)).toBe(35000);
  });

  it("registro só local sobe no Atualizar tudo, com ou sem marca de pendente", () => {
    const semMarca = { ...soNoIphone };
    delete semMarca.syncPending;
    delete semMarca.syncPendingVersion;
    for (const local of [soNoIphone, semMarca]) {
      const upload = fase51.carRecordsToUpload(
        [...cloudRecords, local], cloudRecords, [], new Set(cloudRecords.map((r) => r.id)));
      expect(upload.map((r) => r.id)).toEqual([soNoIphone.id]);
    }
  });

  it("depois de subir, PC e iPhone convergem para o mesmo valor (350)", () => {
    // iPhone: sobe os 90 e baixa a conta nova.
    const contaDepois = [...cloudRecords, soNoIphone];
    const iphone = fase51.carConvergedRecords(
      [...cloudRecords, soNoIphone], contaDepois, [], new Set());
    // PC: só baixa a conta nova, nada local para subir.
    const pc = fase51.carConvergedRecords(cloudRecords, contaDepois, [], new Set());
    expect(fase51.carMonthPaidCents(iphone, MONTH)).toBe(35000);
    expect(fase51.carMonthPaidCents(pc, MONTH)).toBe(35000);
    expect(pc.map((r) => r.id).sort()).toEqual(iphone.map((r) => r.id).sort());
  });

  it("não duplica: registro já na conta sem edição pendente não sobe de novo", () => {
    const upload = fase51.carRecordsToUpload(
      cloudRecords, cloudRecords, [], new Set(cloudRecords.map((r) => r.id)));
    expect(upload).toEqual([]);
  });

  it("edição pendente de registro da conta sobe por cima, sem duplicar", () => {
    const editado = { ...jatauba, amountCents: 9000, syncPending: true, syncPendingVersion: 2 };
    const upload = fase51.carRecordsToUpload(
      [pelicula, editado], cloudRecords, [], new Set(cloudRecords.map((r) => r.id)));
    expect(upload).toEqual([editado]);
    const converged = fase51.carConvergedRecords([pelicula, editado], cloudRecords, [], new Set());
    expect(converged).toHaveLength(2);
    expect(fase51.carMonthPaidCents(converged, MONTH)).toBe(25000);
  });

  it("cópia velha sem marca nunca sobrescreve a conta", () => {
    const velho = { ...jatauba, amountCents: 1 };
    expect(fase51.carRecordsToUpload([velho], cloudRecords, [], new Set())).toEqual([]);
    const converged = fase51.carConvergedRecords([pelicula, velho], cloudRecords, [], new Set());
    expect(fase51.carMonthPaidCents(converged, MONTH)).toBe(26000);
  });

  it("exclusão propaga sem ressuscitar: túmulo no servidor tira dos dois", () => {
    // Ele excluiu os 90 no outro aparelho: vira túmulo na conta.
    const iphone = fase51.carConvergedRecords(
      [...cloudRecords, soNoIphone], cloudRecords, [soNoIphone.id], new Set());
    expect(fase51.carMonthPaidCents(iphone, MONTH)).toBe(26000);
    expect(fase51.carRecordsToUpload(
      [...cloudRecords, soNoIphone], cloudRecords, [soNoIphone.id], new Set())).toEqual([]);
  });

  it("já sincronizado que sumiu da conta não ressuscita da cópia velha", () => {
    const seen = new Set([...cloudRecords.map((r) => r.id), soNoIphone.id]);
    expect(fase51.carRecordsToUpload(
      [...cloudRecords, soNoIphone], cloudRecords, [], seen)).toEqual([]);
    const converged = fase51.carConvergedRecords(
      [...cloudRecords, soNoIphone], cloudRecords, [], seen);
    expect(fase51.carMonthPaidCents(converged, MONTH)).toBe(26000);
  });

  it("pendente não conta como excluído nem some: inválido não sobe", () => {
    const invalido = { id: "bbbbbbbb-2222-4222-8222-222222222222", amountCents: 0, date: "2026-12-14", status: "paid" };
    const semData = { id: "cccccccc-3333-4333-8333-333333333333", amountCents: 9000, date: "", status: "paid" };
    expect(fase51.carRecordsToUpload([invalido, semData], cloudRecords, [], new Set())).toEqual([]);
  });

  it("só gasto pago do mês conta na cota", () => {
    const pendente = { ...soNoIphone, id: "dddddddd-4444-4444-8444-444444444444", status: "pending" };
    const novembro = { ...soNoIphone, id: "eeeeeeee-5555-4555-8555-555555555555", date: "2026-11-30" };
    expect(fase51.carMonthPaidCents([...cloudRecords, pendente, novembro], MONTH)).toBe(26000);
  });
});

describe("Fase 51 — ligação no Atualizar tudo e no login", () => {
  it("refresh do carro sobe o que só existe neste aparelho antes de baixar", () => {
    const refresh = app.match(/async function refreshCarFromCloud[\s\S]*?\n}\n/)?.[0] || "";
    expect(refresh).toContain("uploadLocalCarRecords(ownerId, cloud)");
    expect(refresh).toContain("applyCarCloudRecords(freshCloud)");
    // Selo honesto: se algo não subiu, a área não finge sucesso.
    expect(refresh).toContain("return failed === 0");
    expect(refresh).not.toContain("syncPendingVersion === CAR_RECORD_SYNC_VERSION");
  });

  it("login também sobe registro só local (conta ou visitante)", () => {
    const setUser = app.match(/async function setCarUser[\s\S]*?\n}\n/)?.[0] || "";
    expect(setUser).toContain("uploadLocalCarRecords(user.id, cloud)");
  });

  it("subida não aponta para lançamento de Finanças que a conta não conhece", () => {
    const upload = app.match(/async function uploadLocalCarRecords[\s\S]*?\n}\n/)?.[0] || "";
    expect(upload).toContain("knownFinanceId");
    expect(upload).toContain("financeTransactionId: knownFinanceId");
    // Vínculo com Finanças pelo caminho idempotente de sempre.
    expect(upload).toContain("syncCarRecordFinance(record, true)");
    // Um registro com problema não trava os outros.
    expect(upload).toContain("failed += 1");
    expect(upload).toContain("carRecordsToUpload(");
    expect(upload).toContain("loadCarData(carStorageBaseKey).records");
  });

  it("tela da cota usa a mesma soma testada", () => {
    expect(app).toContain("const monthCost = carMonthPaidCents(carData.records, month);");
  });

  it("cache atualizado para o iPhone baixar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v33");
  });
});
