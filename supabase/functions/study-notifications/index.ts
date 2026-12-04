import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type DueReminder = {
  owner_id: string;
  reminder_message?: string | null;
};

type PushSubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type NotificationReminderRule = {
  id: string;
  owner_id: string;
  system_key: "study" | "finance" | "vehicle";
  condition_type: "inactivity" | "finance_due" | "vehicle_due";
  reminders_enabled: boolean;
  interval_hours: number | null;
  lead_days: number | null;
  reminder_message: string;
  next_reminder_at: string | null;
};

type DueEvent = {
  key: string;
  description: string | null;
};

function saoPauloDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDateDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const secretKeys: Record<string, string> = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const serviceRoleKey = secretKeys.default;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("STUDY_VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("STUDY_VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("STUDY_VAPID_SUBJECT");

  if (!serviceRoleKey || !supabaseUrl || !publicKey || !privateKey || !subject) {
    console.error("Study notification secrets are incomplete.");
    return jsonResponse({ error: "Notification service is not configured." }, 500);
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const isScheduledRequest = request.headers.get("apikey") === serviceRoleKey;
  if (!isScheduledRequest) {
    const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return jsonResponse({ error: "Entre na sua conta para testar as notificações." }, 401);
    const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
    if (userError || !userData.user) return jsonResponse({ error: "Sua sessão expirou. Entre novamente e tente o teste." }, 401);

    let testRequest: { action?: string; endpoint?: string; message?: string };
    try {
      testRequest = await request.json();
    } catch {
      return jsonResponse({ error: "Não foi possível ler os dados do teste." }, 400);
    }
    const endpoint = testRequest.endpoint?.trim();
    const message = testRequest.message?.trim();
    if (testRequest.action !== "test" || !endpoint || !message || message.length > 240) {
      return jsonResponse({ error: "Informe uma mensagem válida para testar." }, 400);
    }
    const { data: subscription, error: subscriptionError } = await supabase.from("study_push_subscriptions")
      .select("endpoint,p256dh,auth")
      .eq("owner_id", userData.user.id)
      .eq("endpoint", endpoint)
      .maybeSingle();
    if (subscriptionError) throw subscriptionError;
    if (!subscription) return jsonResponse({ error: "Este dispositivo não está registrado. Ative os lembretes e tente novamente." }, 404);

    try {
      await webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth }
      }, JSON.stringify({
        title: "Teste de notificação",
        body: message,
        tag: "study-reminder-test",
        url: "./#estudos"
      }), { TTL: 60 * 60, urgency: "high" });
    } catch (error) {
      const statusCode = Number((error as { statusCode?: number })?.statusCode);
      if (statusCode === 404 || statusCode === 410) {
        const { error: deleteError } = await supabase.from("study_push_subscriptions")
          .delete().eq("endpoint", subscription.endpoint).eq("owner_id", userData.user.id);
        if (deleteError) throw deleteError;
        return jsonResponse({ error: "O serviço de notificações recusou este dispositivo. Ative os lembretes novamente para renovar o cadastro." }, 410);
      }
      console.error("Test push delivery failed.", error);
      return jsonResponse({ error: "O serviço de notificações não aceitou o teste. Verifique as chaves VAPID do servidor." }, 502);
    }
    return jsonResponse({ delivered: true });
  }

  const now = new Date().toISOString();
  const [warnings, penalties, notificationRules] = await Promise.all([
    supabase.from("study_reminders").select("owner_id,reminder_message")
      .eq("reminders_enabled", true).is("warning_sent_at", null).lte("next_reminder_at", now),
    supabase.from("study_reminders").select("owner_id")
      .eq("reminders_enabled", true).not("warning_sent_at", "is", null).lte("penalty_at", now),
    supabase.from("notification_reminder_rules")
      .select("id,owner_id,system_key,condition_type,reminders_enabled,interval_hours,lead_days,reminder_message,next_reminder_at")
      .eq("reminders_enabled", true)
  ]);
  if (warnings.error) throw warnings.error;
  if (penalties.error) throw penalties.error;
  if (notificationRules.error) throw notificationRules.error;

  const due: Array<{ reminder: DueReminder; phase: "warning" | "penalty" }> = [
    ...(warnings.data || []).map((reminder) => ({ reminder, phase: "warning" as const })),
    ...(penalties.data || []).map((reminder) => ({ reminder, phase: "penalty" as const }))
  ];
  let processed = 0;

  for (const { reminder, phase } of due) {
    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from("study_push_subscriptions")
      .select("endpoint,p256dh,auth")
      .eq("owner_id", reminder.owner_id);
    if (subscriptionsError) throw subscriptionsError;

    if (!subscriptions?.length) {
      const { error } = await supabase.from("study_reminders").update({
        reminders_enabled: false,
        next_reminder_at: null,
        warning_sent_at: null,
        penalty_at: null,
        updated_at: new Date().toISOString()
      }).eq("owner_id", reminder.owner_id);
      if (error) throw error;
      continue;
    }

    if (phase === "penalty") {
      const { data, error } = await supabase.rpc("apply_study_reminder", {
        p_owner_id: reminder.owner_id,
        p_phase: phase
      });
      if (error) throw error;
      if (!data?.applied) continue;
    }

    const payload = JSON.stringify(phase === "warning"
      ? {
          title: "Hora de estudar!",
          body: reminder.reminder_message?.trim() || "Você tem metas de estudo para alcançar. Reserve um tempo para estudar agora e continue avançando!",
          tag: "study-reminder",
          url: "./?studyReminder=1#estudos"
        }
      : {
          title: "Pontos de estudo descontados",
          body: "Como não houve atividade em Estudos no prazo, até 4 pontos foram descontados. Acesse Estudos para reiniciar os lembretes.",
          tag: "study-penalty",
          url: "./?studyReminder=1#estudos"
        });
    const results = await Promise.allSettled(subscriptions.map((subscription: PushSubscriptionRow) =>
      webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth }
      }, payload, { TTL: 60 * 60, urgency: "high" })
    ));
    let delivered = false;
    for (let index = 0; index < results.length; index++) {
      const result = results[index];
      if (result.status === "fulfilled") {
        delivered = true;
      } else {
        const statusCode = Number((result.reason as { statusCode?: number })?.statusCode);
        if (statusCode === 404 || statusCode === 410) {
          const { error } = await supabase.from("study_push_subscriptions")
            .delete().eq("endpoint", subscriptions[index].endpoint);
          if (error) throw error;
        } else {
          console.error("Study push delivery failed.", result.reason);
        }
      }
    }

    if (phase === "warning" && delivered) {
      const { error } = await supabase.rpc("apply_study_reminder", {
        p_owner_id: reminder.owner_id,
        p_phase: phase
      });
      if (error) throw error;
    }
    if (delivered) processed++;
  }

  const subscriptionsByOwner = new Map<string, PushSubscriptionRow[]>();
  async function loadSubscriptions(ownerId: string): Promise<PushSubscriptionRow[]> {
    const cached = subscriptionsByOwner.get(ownerId);
    if (cached) return cached;
    const { data, error } = await supabase.from("study_push_subscriptions")
      .select("endpoint,p256dh,auth")
      .eq("owner_id", ownerId);
    if (error) throw error;
    const subscriptions = (data || []) as PushSubscriptionRow[];
    subscriptionsByOwner.set(ownerId, subscriptions);
    return subscriptions;
  }

  async function deliverPush(subscriptions: PushSubscriptionRow[], payload: string): Promise<boolean> {
    const results = await Promise.allSettled(subscriptions.map((subscription) =>
      webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth }
      }, payload, { TTL: 60 * 60, urgency: "high" })
    ));
    let delivered = false;
    for (let index = 0; index < results.length; index++) {
      const result = results[index];
      if (result.status === "fulfilled") {
        delivered = true;
      } else {
        const statusCode = Number((result.reason as { statusCode?: number })?.statusCode);
        if (statusCode === 404 || statusCode === 410) {
          const { error } = await supabase.from("study_push_subscriptions")
            .delete().eq("endpoint", subscriptions[index].endpoint);
          if (error) throw error;
        } else {
          console.error("Notification rule push delivery failed.", result.reason);
        }
      }
    }
    return delivered;
  }

  async function getDueEvents(rule: NotificationReminderRule): Promise<DueEvent[]> {
    const dueDate = addDateDays(saoPauloDate(new Date()), rule.lead_days || 0);
    if (rule.condition_type === "finance_due") {
      const [transactions, installments] = await Promise.all([
        supabase.from("finance_transactions")
          .select("id,description,due_date,transaction_date")
          .eq("owner_id", rule.owner_id)
          .in("status", ["pending", "forecast", "overdue"])
          .is("deleted_at", null)
          .or(`due_date.eq.${dueDate},and(due_date.is.null,transaction_date.eq.${dueDate})`),
        supabase.from("finance_debt_installments")
          .select("id,installment_number,due_date")
          .eq("owner_id", rule.owner_id)
          .in("status", ["pending", "partial"])
          .eq("due_date", dueDate)
      ]);
      if (transactions.error) throw transactions.error;
      if (installments.error) throw installments.error;
      return [
        ...(transactions.data || []).map((item) => ({
          key: `finance-transaction:${item.id}:${dueDate}`,
          description: item.description || "Conta financeira"
        })),
        ...(installments.data || []).map((item) => ({
          key: `finance-installment:${item.id}:${dueDate}`,
          description: `Parcela ${item.installment_number}`
        }))
      ];
    }
    if (rule.condition_type === "vehicle_due") {
      const { data, error } = await supabase.from("vehicle_records")
        .select("id,record_type,description,due_date")
        .eq("owner_id", rule.owner_id)
        .in("record_type", ["maintenance", "insurance"])
        .eq("status", "pending")
        .is("deleted_at", null)
        .eq("due_date", dueDate);
      if (error) throw error;
      return (data || []).map((item) => ({
        key: `vehicle-record:${item.id}:${dueDate}`,
        description: item.description || (item.record_type === "insurance" ? "Seguro do veículo" : "Manutenção do veículo")
      }));
    }
    return [];
  }

  const rules = (notificationRules.data || []) as NotificationReminderRule[];
  for (const rule of rules) {
    let dueEvents: DueEvent[] = [];
    if (rule.condition_type === "inactivity") {
      if (!rule.next_reminder_at || Date.parse(rule.next_reminder_at) > Date.parse(now)) continue;
    } else {
      dueEvents = await getDueEvents(rule);
      if (!dueEvents.length) continue;
    }

    const subscriptions = await loadSubscriptions(rule.owner_id);
    if (!subscriptions.length) continue;

    const title = rule.system_key === "study"
      ? "Lembrete de Estudos"
      : rule.system_key === "finance" ? "Lembrete de Finanças" : "Lembrete de Meu Carro";
    const url = rule.system_key === "study"
      ? "./#estudos"
      : rule.system_key === "finance" ? "./?systemReminder=finance#financas" : "./?systemReminder=vehicle#carro";

    if (rule.condition_type === "inactivity") {
      const payload = JSON.stringify({
        title,
        body: rule.reminder_message,
        tag: `notification-rule-${rule.id}`,
        url
      });
      if (!await deliverPush(subscriptions, payload)) continue;
      const { data, error } = await supabase.rpc("apply_notification_reminder", { p_rule_id: rule.id });
      if (error) throw error;
      if (data?.applied) processed++;
      continue;
    }

    const dueDate = addDateDays(saoPauloDate(new Date()), rule.lead_days || 0);
    for (const event of dueEvents) {
      const body = [rule.reminder_message, event.description, `Vencimento: ${dueDate}`]
        .filter(Boolean).join(" · ");
      const payload = JSON.stringify({
        title,
        body,
        tag: `notification-rule-${rule.id}-${event.key}`,
        url
      });
      if (!await deliverPush(subscriptions, payload)) continue;
      const { data, error } = await supabase.rpc("apply_notification_event_reminder", {
        p_rule_id: rule.id,
        p_event_key: event.key
      });
      if (error) throw error;
      if (data?.applied) processed++;
    }
  }

  return jsonResponse({ processed });
});
