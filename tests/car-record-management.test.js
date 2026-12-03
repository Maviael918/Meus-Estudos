import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const deletionMigration = readFileSync(new URL("../supabase/migrations/20261203100000_delete_vehicle_records.sql", import.meta.url), "utf8");
const optionalDescriptionMigration = readFileSync(new URL("../supabase/migrations/20261203102000_optional_vehicle_record_description.sql", import.meta.url), "utf8");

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
    expect(app).toContain('if (!date || !Number.isSafeInteger(amountCents) || amountCents < 1)');
    expect(app).toContain("description: description || null");
    expect(client).toContain("description: values.description || null");
    expect(optionalDescriptionMigration).toContain("alter column description drop not null");
    expect(optionalDescriptionMigration).toContain("description is null or char_length(btrim(description)) between 1 and 120");
  });

  it("keeps locally saved records visible when the cloud upload fails", () => {
    expect(app).toContain("record.syncPending = true");
    expect(app).toContain("saveCarData();\n    renderCarSystem();\n    setCarSyncStatus(\"Não foi possível sincronizar.");
    expect(app).toContain("const pendingRecords = carData.records.filter((record) => record.syncPending)");
    expect(app).toContain("for (const record of pendingRecords) if (!recordsById.has(record.id)) recordsById.set(record.id, record)");
  });

  it("only bypasses the new reminder-settings load when its schema is missing", () => {
    const helper = app.match(/function isMissingSystemReminderSchema\(error\) \{[\s\S]*?\n\}/)?.[0];
    expect(helper).toBeTruthy();
    const isMissingSystemReminderSchema = new Function(
      `${helper}; return isMissingSystemReminderSchema;`
    )();

    expect(isMissingSystemReminderSchema({
      code: "42P01",
      message: 'relation "public.system_reminders" does not exist'
    })).toBe(true);
    expect(isMissingSystemReminderSchema({
      code: "PGRST205",
      message: "Could not find the table 'public.system_reminders' in the schema cache"
    })).toBe(true);
    expect(isMissingSystemReminderSchema({
      code: "ECONNRESET",
      message: "Network connection was interrupted"
    })).toBe(false);
  });
});
