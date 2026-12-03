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

type DueSystemReminder = {
  owner_id: string;
  system_key: "finance" | "vehicle";
  reminder_message: string;
};

Deno.serve(async (request) => {
  const secretKeys: Record<string, string> = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const serviceRoleKey = secretKeys.default;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("STUDY_VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("STUDY_VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("STUDY_VAPID_SUBJECT");

  if (!serviceRoleKey || !supabaseUrl || !publicKey || !privateKey || !subject) {
    console.error("Study notification secrets are incomplete.");
    return new Response("Notification service is not configured.", { status: 500 });
  }
  if (request.headers.get("apikey") !== serviceRoleKey) {
    return new Response("Unauthorized.", { status: 401 });
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const now = new Date().toISOString();
  const [warnings, penalties, systemReminders] = await Promise.all([
    supabase.from("study_reminders").select("owner_id,reminder_message")
      .eq("reminders_enabled", true).is("warning_sent_at", null).lte("next_reminder_at", now),
    supabase.from("study_reminders").select("owner_id")
      .eq("reminders_enabled", true).not("warning_sent_at", "is", null).lte("penalty_at", now),
    supabase.from("system_reminders").select("owner_id,system_key,reminder_message")
      .eq("reminders_enabled", true).lte("next_reminder_at", now)
  ]);
  if (warnings.error) throw warnings.error;
  if (penalties.error) throw penalties.error;
  if (systemReminders.error) throw systemReminders.error;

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

  for (const reminder of (systemReminders.data || []) as DueSystemReminder[]) {
    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from("study_push_subscriptions")
      .select("endpoint,p256dh,auth")
      .eq("owner_id", reminder.owner_id);
    if (subscriptionsError) throw subscriptionsError;

    if (!subscriptions?.length) {
      const { error } = await supabase.from("system_reminders").update({
        reminders_enabled: false,
        next_reminder_at: null,
        updated_at: new Date().toISOString()
      }).eq("owner_id", reminder.owner_id).eq("system_key", reminder.system_key);
      if (error) throw error;
      continue;
    }

    const { data, error } = await supabase.rpc("apply_system_reminder", {
      p_owner_id: reminder.owner_id,
      p_system_key: reminder.system_key
    });
    if (error) throw error;
    if (!data?.applied) continue;

    const title = reminder.system_key === "finance" ? "Lembrete de Finanças" : "Lembrete de Veículo";
    const url = reminder.system_key === "finance"
      ? "./?systemReminder=finance#financas"
      : "./?systemReminder=vehicle#carro";
    const payload = JSON.stringify({
      title,
      body: data.reminder_message?.trim() || reminder.reminder_message?.trim() || "Acesse este sistema para manter sua rotina em dia.",
      tag: `${reminder.system_key}-system-reminder`,
      url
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
          console.error("System reminder push delivery failed.", result.reason);
        }
      }
    }
    if (delivered) processed++;
  }

  return Response.json({ processed });
});
