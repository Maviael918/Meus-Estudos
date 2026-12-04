// Runtime validation coverage for configurable study reminders.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261203090000_reset_study_reminders_on_activity.sql", import.meta.url), "utf8");
const systemMigration = readFileSync(new URL("../supabase/migrations/20261203092000_manage_system_reminders.sql", import.meta.url), "utf8");
const multipleRuleMigration = readFileSync(new URL("../supabase/migrations/20261203120000_multiple_notification_reminder_rules.sql", import.meta.url), "utf8");
const supabaseClient = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const notifications = readFileSync(new URL("../supabase/functions/study-notifications/index.ts", import.meta.url), "utf8");

describe("study reminder settings", () => {
  it("provides a message field and a bounded hourly interval", () => {
    expect(page).toContain('id="study-reminder-settings-form"');
    expect(page).toContain('id="study-reminder-message" maxlength="240"');
    expect(page).toContain('id="study-reminder-interval" type="number" min="1" max="24"');
    expect(page).toContain('id="study-reminder-settings-submit"');
  });

  it("sends an authenticated push test to the current device using the edited message", () => {
    expect(page).toContain('id="study-reminder-settings-test" type="button">Testar notificação');
    expect(page.indexOf('id="study-reminder-settings-test"')).toBeLessThan(page.indexOf('id="study-reminder-settings"'));
    expect(app).toContain('byId("study-reminder-settings-test").addEventListener("click", testStudyReminderNotification)');
    expect(app).toContain("testStudyPushNotification(subscription.endpoint, message)");
    expect(supabaseClient).toContain('functions.invoke("study-notifications"');
    expect(supabaseClient).toContain('error.name === "FunctionsFetchError"');
    expect(supabaseClient).toContain("--no-verify-jwt");
    expect(notifications).toContain('action !== "test"');
    expect(notifications).toContain('.eq("owner_id", userData.user.id)');
    expect(notifications).toContain('title: "Teste de notificação"');
  });

  it("only records an additional reminder after at least one push is accepted", () => {
    const rulesDelivery = notifications.slice(
      notifications.indexOf("const rules = (notificationRules.data || [])"),
      notifications.indexOf("return jsonResponse({ processed })")
    );
    expect(rulesDelivery).toMatch(/if \(!await deliverPush\(subscriptions, payload\)\) continue;[\s\S]*?rpc\("apply_notification_reminder"/);
    expect(rulesDelivery).toMatch(/if \(!await deliverPush\(subscriptions, payload\)\) continue;[\s\S]*?rpc\("apply_notification_event_reminder"/);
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

  it("provides up to five configurable reminder rules per system", () => {
    expect(page).toContain('id="notification-rule-form"');
    expect(page).toContain('id="notification-rule-condition"');
    expect(app).toContain("NOTIFICATION_REMINDER_LIMITS = { study: 4, finance: 5, vehicle: 5 }");
    expect(multipleRuleMigration).toContain("create table if not exists public.notification_reminder_rules");
    expect(multipleRuleMigration).toContain("v_limit := case when p_system_key = 'study' then 4 else 5 end");
    expect(multipleRuleMigration).toContain("select count(*)");
    expect(multipleRuleMigration).toContain("from public.system_reminders as legacy");
    expect(multipleRuleMigration).toContain("set reminders_enabled = false");
    expect(supabaseClient).toContain('rpc("save_notification_reminder_rule"');
    expect(supabaseClient).toContain('rpc("delete_notification_reminder_rule"');
    expect(supabaseClient).toContain('rpc("record_notification_reminder_activity"');
    expect(app).toContain("Adicionar regra (${systemRules.length}/${system.cap})");
  });

  it("supports one-shot inactivity rules and event due-date conditions", () => {
    expect(systemMigration).toContain("create table if not exists public.system_reminders");
    expect(systemMigration).toContain("record_system_reminder_activity");
    expect(multipleRuleMigration).toContain("condition_type in ('finance_due', 'vehicle_due')");
    expect(multipleRuleMigration).toContain("set next_reminder_at = null");
    expect(multipleRuleMigration).toContain("last_triggered_at = now()");
    expect(notifications).toContain('.from("notification_reminder_rules")');
    expect(notifications).toContain('.from("finance_debt_installments")');
    expect(notifications).toContain('.from("vehicle_records")');
    expect(notifications).toContain('rpc("apply_notification_event_reminder"');
    expect(notifications).toContain('timeZone: "America/Sao_Paulo"');
    expect(app).toContain("setActiveReminderSystem(\"finance\")");
    expect(app).toContain("setActiveReminderSystem(\"vehicle\")");
  });

  it("shows each saved reminder and links to its matching settings", () => {
    expect(page).toContain('id="notification-reminder-list"');
    expect(page).toContain('id="notification-rule-dialog"');
    expect(page).toContain("Gerenciamento de notificações");
    expect(app).toContain("function renderNotificationReminderOverview()");
    expect(app).toContain("notificationReminderRules.filter((rule) => rule.system_key === system.key)");
    expect(app).toContain("configureStudy.dataset.configureStudyReminder = \"true\"");
    expect(app).toContain("openNotificationRuleDialog(button.dataset.addNotificationRule)");
    expect(app).toContain("O aviso dispara uma vez por período.");
  });

  it("explains how to resolve a missing notification table or stale API schema cache", () => {
    expect(app).toContain("20261203120000_multiple_notification_reminder_rules.sql");
    expect(app).toContain("NOTIFY pgrst, 'reload schema'");
    expect(multipleRuleMigration).toContain("create table if not exists public.notification_reminder_rules");
  });
});
