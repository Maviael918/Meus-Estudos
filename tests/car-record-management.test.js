import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const deletionMigration = readFileSync(new URL("../supabase/migrations/20261203100000_delete_vehicle_records.sql", import.meta.url), "utf8");
const optionalDescriptionMigration = readFileSync(new URL("../supabase/migrations/20261203102000_optional_vehicle_record_description.sql", import.meta.url), "utf8");
const softDeleteMigration = readFileSync(new URL("../supabase/migrations/20261203103000_vehicle_record_soft_delete.sql", import.meta.url), "utf8");

describe("vehicle record management", () => {
  it("supports editing and deleting records from the history and form", () => {
    expect(page).toContain('id="car-record-cancel-edit"');
    expect(app).toContain('edit.dataset.carRecordAction = "edit"');
    expect(app).toContain('remove.dataset.carRecordAction = "delete"');
    expect(app).toContain("byId(\"car-record-cancel-edit\").addEventListener(\"click\", resetCarRecordForm)");
    expect(app).toContain("syncCarRecordFinance(record, byId(\"car-send-finance\").checked)");
  });

  it("deletes the vehicle record and its linked finance entry atomically in the cloud", () => {
    expect(client).toContain('rpc("delete_vehicle_record", { p_record_id: id })');
    expect(deletionMigration).toContain("for update");
    expect(deletionMigration).toContain("set deleted_at = coalesce(deleted_at, now())");
    expect(deletionMigration).toContain("delete from public.vehicle_records");
  });

  it("allows saving vehicle records without a description", () => {
    expect(page).toContain("Descrição (opcional)");
    // Fase 90: valor lido com vírgula brasileira; inválido = null, não salva.
    expect(app).toContain('if (!date || amountCents === null)');
    expect(app).toContain("description: description || null");
    // Fase 53: a migração de descrição opcional nunca foi aplicada
    // na nuvem (description continua NOT NULL lá), então sem
    // descrição sobe a categoria — nunca null, senão a nuvem
    // rejeita e o gasto não conta na cota do carro.
    expect(app).toContain("description: carRecordCloudDescription(record)");
    expect(client).not.toContain("description: values.description || null");
    expect(client).toContain(": category).slice(0, 120)");
    expect(optionalDescriptionMigration).toContain("alter column description drop not null");
    expect(optionalDescriptionMigration).toContain("description is null or char_length(btrim(description)) between 1 and 120");
  });

  it("keeps locally saved records visible when the cloud upload fails", () => {
    expect(app).toContain("record.syncPending = true");
    expect(app).toContain("record.syncPendingVersion = CAR_RECORD_SYNC_VERSION");
    expect(app).toMatch(/saveCarData\(\);\s+renderCarSystem\(\);\s+setCarSyncStatus\("Não foi possível sincronizar\./);
    // Fase 51: pendente continua visível e o Atualizar tudo tenta
    // subir de novo (antes só preservava e a cota divergia).
    expect(app).toContain("record.syncPending === true && !deletedRecordIds.has(record.id)");
    expect(app).toContain("uploadLocalCarRecords(ownerId, cloud)");
  });

  it("only bypasses the new reminder-rules load when its schema is missing", () => {
    const helper = app.match(/function isMissingNotificationReminderSchema\(error\) \{[\s\S]*?\n\}/)?.[0];
    expect(helper).toBeTruthy();
    const isMissingNotificationReminderSchema = new Function(
      `${helper}; return isMissingNotificationReminderSchema;`
    )();

    expect(isMissingNotificationReminderSchema({
      code: "42P01",
      message: 'relation "public.notification_reminder_rules" does not exist'
    })).toBe(true);
    expect(isMissingNotificationReminderSchema({
      code: "PGRST205",
      message: "Could not find the table 'public.notification_reminder_rules' in the schema cache"
    })).toBe(true);
    expect(isMissingNotificationReminderSchema({
      code: "ECONNRESET",
      message: "Network connection was interrupted"
    })).toBe(false);
  });

  it("uses a Realtime-visible tombstone for vehicle deletions and ignores deleted rows", () => {
    expect(softDeleteMigration).toContain("add column if not exists deleted_at timestamptz");
    expect(softDeleteMigration).toContain("set deleted_at = coalesce(deleted_at, now())");
    expect(softDeleteMigration).not.toContain("delete from public.vehicle_records");
    expect(client).toContain('deletedRecordIds: records.filter((record) => record.deleted_at).map((record) => record.id)');
    expect(app).toContain("!deletedRecordIds.has(record.id)");
    // Fase 51: túmulo bloqueia a subida e tira o registro da tela.
    expect(app).toContain("if (pickedIds.has(record.id) || deleted.has(record.id)) continue;");
    expect(app).toContain("applyCarCloudRecords(freshCloud)");
  });

  it("uploads local-only records even without a pending flag (Fase 51)", () => {
    // Antes, registro sem a marca versionada era descartado no
    // refresh e a cota do carro ficava diferente em cada aparelho
    // (PC R$ 260 x iPhone R$ 350). Agora ele sobe para a conta;
    // excluído não volta por causa do túmulo/ids já sincronizados.
    expect(app).toContain("const CAR_RECORD_SYNC_VERSION = 2");
    expect(app).toContain("function carRecordsToUpload(");
    expect(app).not.toContain("record.syncPendingVersion === CAR_RECORD_SYNC_VERSION");
  });

  it("does not subscribe to optional reminder changes if that table is not installed", () => {
    expect(app).toContain("{ includeNotificationReminderRules: notificationReminderRulesAvailable }");
    expect(client).toContain("if (options.includeNotificationReminderRules) tables.push(\"notification_reminder_rules\")");
  });
});
