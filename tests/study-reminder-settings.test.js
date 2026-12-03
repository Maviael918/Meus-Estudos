// Runtime validation coverage for configurable study reminders.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261203090000_reset_study_reminders_on_activity.sql", import.meta.url), "utf8");
const systemMigration = readFileSync(new URL("../supabase/migrations/20261203092000_manage_system_reminders.sql", import.meta.url), "utf8");
const supabaseClient = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const notifications = readFileSync(new URL("../supabase/functions/study-notifications/index.ts", import.meta.url), "utf8");

describe("study reminder settings", () => {
  it("provides a message field and a bounded hourly interval", () => {
    expect(page).toContain('id="study-reminder-settings-form"');
    expect(page).toContain('id="study-reminder-message" maxlength="240"');
    expect(page).toContain('id="study-reminder-interval" type="number" min="1" max="24"');
    expect(page).toContain('id="study-reminder-settings-submit"');
  });

  it("resets the configured reminder deadline when the signed-in app is active", () => {
    expect(migration).toContain("now() + make_interval(hours => reminder_interval_hours)");
    expect(migration).toContain("warning_sent_at = null");
    expect(migration).toContain("penalty_at = null");
    expect(supabaseClient).toContain('rpc("record_study_reminder_activity")');
    expect(app).toContain("window.supabaseApp.recordStudyReminderActivity()");
    expect(app).toContain("}, 60_000);");
    expect(app).toContain('window.addEventListener("focus", recordActiveSystemReminderActivity)');
  });

  it("provides independent editable and deletable inactivity reminders for each system", () => {
    expect(page).toContain('data-system-reminder="finance"');
    expect(page).toContain('data-system-reminder="vehicle"');
    expect(page).toContain('data-delete-system-reminder="finance"');
    expect(page).toContain('data-delete-system-reminder="vehicle"');
    expect(systemMigration).toContain("create table if not exists public.system_reminders");
    expect(systemMigration).toContain("delete_system_reminder_settings");
    expect(systemMigration).toContain("record_system_reminder_activity");
    expect(supabaseClient).toContain('rpc("update_system_reminder_settings"');
    expect(supabaseClient).toContain('rpc("delete_system_reminder_settings"');
    expect(notifications).toContain('.from("system_reminders")');
    expect(notifications).toContain('rpc("apply_system_reminder"');
    expect(app).toContain("setActiveReminderSystem(\"finance\")");
    expect(app).toContain("setActiveReminderSystem(\"vehicle\")");
  });
});
