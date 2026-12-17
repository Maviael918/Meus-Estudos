// Cobertura da Fase 49 — diagnóstico "não está sincronizando"
// (2026-12-14 à noite, logo após a Fase 48; depois ele esclareceu:
// "não é só nas Finanças, é em todo sistema").
//
// Causa 1 (Finanças): no servidor, finance_transactions.idempotency_key
// é coluna GERADA (source_system || ':' || source_record_id). A subida
// da Fase 48 inseria idempotency_key: "local:<id>" explicitamente e o
// Postgres rejeitava — nenhum lançamento só local subia, e o erro
// travava também as cotas. Correção: origem local:<id> via
// source_system/source_record_id (a chave é gerada), valores saneados
// e um lançamento com problema não trava os outros.
//
// Causa 2 (sistema inteiro): ao voltar para o app/aba só as Finanças
// buscavam a versão nova; Estudos, Meu Carro e Tribunal dependiam do
// login ou do Realtime (que morre em segundo plano no iPhone), e o
// Tribunal nem estava no Realtime. Correção: syncAllSystems ao abrir/
// voltar/focar/ficar online, com o canal refeito e o pendente local
// subindo antes de buscar a conta. Bem-estar continua local/privado.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const pureBlock = app.match(/\/\/ Fase 48 — sincronização[\s\S]*?\/\/ Fim do bloco puro da Fase 48\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 48/49 não encontrado em app.js");
const fase49 = new Function(`${pureBlock}\n; return { financeUploadValues };`)();

const localId = "123e4567-e89b-42d3-a456-426614174000";
const accounts = { accountId: "conta-1", sourceAccountId: null, destinationAccountId: null };

describe("Fase 49 — subida das Finanças sem escrever na coluna gerada", () => {
  it("lançamento só local sobe com origem local:<id> e sem idempotency_key", () => {
    const values = fase49.financeUploadValues({
      id: localId, type: "expense", status: "paid", amountCents: 5000,
      date: "2026-12-14", description: "Gasolina", categoryName: "Combustível"
    }, "dono-1", "categoria-1", accounts);
    expect(values).not.toHaveProperty("idempotency_key");
    expect(values.source_system).toBe("local");
    expect(values.source_record_id).toBe(localId);
    expect(values.owner_id).toBe("dono-1");
    expect(values.amount_cents).toBe(5000);
  });

  it("lançamento do carro mantém a origem vehicle:<registro>", () => {
    const recordId = "223e4567-e89b-42d3-a456-426614174001";
    const values = fase49.financeUploadValues({
      id: localId, type: "expense", status: "paid", amountCents: 10000,
      date: "2026-12-13", description: "Gasolina",
      sourceSystem: "vehicle", sourceRecordId: recordId
    }, "dono-1", null, accounts);
    expect(values.source_system).toBe("vehicle");
    expect(values.source_record_id).toBe(recordId);
    expect(values).not.toHaveProperty("idempotency_key");
  });

  it("valores fora das listas do banco são saneados, não rejeitados", () => {
    const values = fase49.financeUploadValues({
      id: localId, type: "expense", status: "qualquer", amountCents: -2500,
      date: "2026-12-14", description: "x".repeat(900),
      paymentMethod: "cheque", expenseNature: "outra", recurrence: "diaria",
      notes: "y".repeat(3000)
    }, "dono-1", null, accounts);
    expect(values.status).toBe("paid");
    expect(values.amount_cents).toBe(2500);
    expect(values.payment_method).toBeNull();
    expect(values.expense_nature).toBe("variable");
    expect(values.recurrence).toBe("once");
    expect(values.description).toHaveLength(500);
    expect(values.notes).toHaveLength(2000);
  });

  it("nenhum insert em finance_transactions escreve idempotency_key", () => {
    expect(app).not.toMatch(/idempotency_key:\s*item\.idempotencyKey/);
    expect(app).not.toMatch(/idempotency_key:\s*idempotencyKey/);
    expect(app).toContain("financeUploadValues(item, ownerId, categoryId");
  });

  it("um lançamento com problema não trava os outros nem as cotas", () => {
    expect(app).toContain("failedIds.add(item.id)");
    expect(app).toContain("failedBudgetIds.add(budget.id)");
    expect(app).toContain("return { uploaded, failed: failedIds.size + failedBudgetIds.size }");
    // Quem falhou não é marcado como sincronizado: tenta de novo depois.
    expect(app).toContain("if (!failedIds.has(item.id)) seen.transactions.add(item.id)");
  });
});

describe("Fase 49 — sistema inteiro sincroniza ao abrir/voltar/online", () => {
  it("syncAllSystems cobre Estudos, Finanças, Carro e Tribunal", () => {
    expect(app).toContain("async function syncAllSystems");
    expect(app).toContain('"study_progress", "study_reminders"');
    expect(app).toContain('"vehicles", "vehicle_records"');
    expect(app).toContain("tribunalSyncNow()");
    expect(app).toContain("await startRealtimeSync(ownerId)");
  });

  it("voltar para a tela, focar, pageshow e ficar online sincronizam tudo", () => {
    expect(app).toContain('syncAllSystems("visible")');
    expect(app).toContain('syncAllSystems("focus")');
    expect(app).toContain('syncAllSystems("pageshow")');
    expect(app).toContain('syncAllSystems("online", { force: true })');
  });

  it("pendente local sobe antes de buscar a versão da conta", () => {
    const block = app.match(/async function syncAllSystems[\s\S]*?\n\}/)?.[0] || "";
    expect(block.indexOf("flushStudyProgress")).toBeGreaterThan(-1);
    expect(block.indexOf("flushStudyProgress")).toBeLessThan(block.indexOf("refreshRealtimeChanges"));
    // Fase 50: aguarda a subida do pendente (antes era tribunalSyncFlush
    // sem esperar, e o download seguinte via "em voo" e marcava erro).
    expect(block).toContain("await tribunalSyncUploadNow()");
  });

  it("Tribunal entrou no Realtime", () => {
    expect(client).toContain('"tribunal_sync"');
    expect(app).toContain('if (tables.has("tribunal_sync"))');
  });

  it("falha nos Estudos não bloqueia Finanças/Carro no login", () => {
    expect(app).toContain("Não foi possível carregar o progresso de estudos da conta.");
    expect(app).toContain("Não foi possível ativar as Finanças da conta.");
    expect(app).toContain("Não foi possível ativar o Meu Carro da conta.");
  });

  it("cache novo para o aparelho pegar a correção", () => {
    expect(sw).toContain("meus-estudos-v52");
  });
});
