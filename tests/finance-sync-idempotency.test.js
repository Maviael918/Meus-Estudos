import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261206010000_finance_entry_source_idempotency.sql", import.meta.url), "utf8");
const docs = readFileSync(new URL("../SUPABASE.md", import.meta.url), "utf8");

describe("central finance sync idempotency", () => {
  it("has one central sync function keyed by sourceSystem:sourceRecordId", () => {
    expect(app).toContain("async function syncFinanceEntryFromSource(sourceSystem, sourceRecordId, options = {})");
    expect(app).toContain("function financeEntryIdempotencyKey(sourceSystem, sourceRecordId) {");
    expect(app).toContain("return `${sourceSystem}:${sourceRecordId}`;");
    expect(app).toContain("const idempotencyKey = financeEntryIdempotencyKey(sourceSystem, sourceRecordId);");
  });

  it("prevents double-submit with an in-flight map keyed by the idempotency key", () => {
    expect(app).toContain("const financeSyncInflight = new Map();");
    expect(app).toContain("if (financeSyncInflight.has(idempotencyKey)) return financeSyncInflight.get(idempotencyKey);");
    expect(app).toContain("financeSyncInflight.set(idempotencyKey, task);");
    expect(app).toContain("financeSyncInflight.delete(idempotencyKey);");
  });

  it("creates only if no linked entry exists, updates in place, and revives soft-deleted entries", () => {
    expect(app).toContain("Cria somente se não houver lançamento vinculado");
    expect(app).toContain("Object.assign(linked, {");
    expect(app).toContain("deleted_at: null");
    expect(app).toContain('action === "void"');
    expect(app).toContain("deleted_at: new Date().toISOString()");
    expect(app).toContain('return { transactionId, state: "voided" };');
    expect(app).toContain('return { transactionId: linked.id, state: "active" };');
    expect(app).toContain('return { transactionId: created.id, state: "active" };');
  });

  it("does not clobber account or category fields on update", () => {
    const updateValues = app.match(/const updateValues = \{[\s\S]*?\n    \};/)?.[0];
    expect(updateValues).toBeTruthy();
    expect(updateValues).toContain("amount_cents");
    expect(updateValues).toContain("transaction_date");
    expect(updateValues).toContain("description");
    expect(updateValues).toContain("status");
    expect(updateValues).toContain("notes");
    expect(updateValues).not.toContain("account_id");
    expect(updateValues).not.toContain("category_id");
    expect(updateValues).not.toContain("subcategory_id");
    expect(updateValues).not.toContain("payment_method");
  });

  it("truncates descriptions to 80 characters including the prefix", () => {
    expect(app).toContain("function truncateFinanceEntryDescription(description) {");
    expect(app).toContain("return String(description).slice(0, 80);");
    const helper = app.match(/function truncateFinanceEntryDescription\(description\) \{[\s\S]*?\n\}/)?.[0];
    expect(helper).toBeTruthy();
    const truncateFinanceEntryDescription = new Function(
      `${helper}; return truncateFinanceEntryDescription;`
    )();
    expect(truncateFinanceEntryDescription("[Carro] " + "x".repeat(120)).length).toBe(80);
    expect(truncateFinanceEntryDescription("[Carro] Troca de óleo")).toBe("[Carro] Troca de óleo");
    expect(truncateFinanceEntryDescription(null)).toBe(null);
  });

  it("routes car records through the central function and removes the old sender", () => {
    expect(app).toContain('syncFinanceEntryFromSource("vehicle", record.id, {');
    expect(app).toContain('action: "upsert"');
    expect(app).toContain('action: "void"');
    expect(app).toContain("description: `[Carro] ${carRecordDescription(record)}`");
    expect(app).toContain("existingTransactionId: record.financeTransactionId || null");
    expect(app).not.toContain("function sendCarRecordToFinance");
    expect(app).not.toContain("sendCarRecordToFinance(record)");
  });

  it("disables the car submit button in flight and preserves the form when finance sync fails", () => {
    expect(app).toContain("submitButton.disabled = true;");
    expect(app).toContain("submitButton.disabled = false;");
    expect(app).toContain("let financeSyncFailed = false;");
    expect(app).toContain("if (financeSyncFailed) {");
    expect(app).toContain("não limpa o formulário nem activeCarRecordId");
    expect(app).toContain('byId("car-record-category").value = record.expenseCategory;');
  });

  it("only treats a cloud car record as sent when its finance entry actually exists", () => {
    expect(app).toContain("function carRecordFinanceLinkIsActive(cloudRecord) {");
    expect(app).toContain("sentToFinance: carRecordFinanceLinkIsActive(record)");
    expect(app).toContain('byId("car-send-finance").checked = Boolean(record.sentToFinance);');
  });

  it("can verify a linked cloud row before reviving it", () => {
    expect(client).toContain("async getPersonalFinanceRow(table, id) {");
    expect(app).toContain('getPersonalFinanceRow("finance_transactions", options.existingTransactionId)');
  });

  it("adds source columns, a generated idempotency key, a partial unique index and backfill", () => {
    expect(migration).toContain("add column if not exists source_system text null");
    expect(migration).toContain("add column if not exists source_record_id uuid null");
    expect(migration).toContain("source_system || ':' || source_record_id::text");
    expect(migration).toContain("create unique index if not exists finance_transactions_source_entry_unique");
    expect(migration).toContain("on public.finance_transactions (owner_id, idempotency_key)");
    expect(migration).toContain("where idempotency_key is not null and deleted_at is null");
    expect(migration).toContain("from public.vehicle_records as vr");
    expect(migration).toContain("vr.finance_transaction_id = tx.id");
  });

  it("provides an atomic SECURITY DEFINER RPC that truncates descriptions to 80 chars", () => {
    expect(migration).toContain("create or replace function public.sync_finance_entry_from_source(");
    expect(migration).toContain("security definer");
    expect(migration).toContain("auth.uid()");
    expect(migration).toContain("pg_catalog.left(p_description, 80)");
    expect(migration).toContain("deleted_at = null");
    expect(migration).toContain("grant execute on function public.sync_finance_entry_from_source");
  });

  it("loads source columns from the cloud so linked rows carry their origin", () => {
    const select = client.match(/from\("finance_transactions"\)\.select\("([^"]+)"\)/)?.[1];
    expect(select).toBeTruthy();
    expect(select).toContain("source_system");
    expect(select).toContain("source_record_id");
    expect(select).toContain("idempotency_key");
  });

  it("documents the migration as not yet applied to live Supabase", () => {
    expect(docs).toContain("20261206010000_finance_entry_source_idempotency.sql");
    expect(docs).toContain("Ainda NÃO aplicada na nuvem");
  });
});
