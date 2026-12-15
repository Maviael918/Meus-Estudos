(function () {
  let clientPromise;
  let client;

  async function getClient() {
    if (clientPromise) return clientPromise;
    clientPromise = (async () => {
      const config = window.SUPABASE_CONFIG || {};
      if (!config.url || !config.anonKey) return null;

      const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
      client = createClient(config.url, config.anonKey);
      return client;
    })();
    return clientPromise;
  }

  // Fase 12: erro da tabela do Tribunal quando a migração
  // 20261207090000_create_tribunal_sync.sql ainda não foi aplicada no
  // Supabase (PGRST205 = tabela não encontrada). O app trata esse caso
  // como "sincronização indisponível" e continua só local, sem quebrar.
  function tribunalSyncError(error) {
    if (error && error.code === "PGRST205") {
      const wrapped = new Error("A tabela do Tribunal ainda não foi criada no Supabase. Aplique a migração 20261207090000_create_tribunal_sync.sql no painel do Supabase.");
      wrapped.code = "tribunal-sync-table-missing";
      return wrapped;
    }
    return error;
  }

  window.supabaseApp = {
    getClient,
    async loadPersonalFinance(ownerId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const results = await Promise.all([
        supabase.from("finance_accounts").select("id,name,account_type,opening_balance_cents,include_in_total,is_archived").eq("owner_id", ownerId).order("created_at"),
        supabase.from("finance_categories").select("id,name,category_type").eq("owner_id", ownerId).order("created_at"),
        supabase.from("finance_subcategories").select("id,category_id,name").eq("owner_id", ownerId).order("created_at"),
        supabase.from("finance_transactions").select("id,transaction_type,amount_cents,transaction_date,due_date,paid_at,description,category_id,subcategory_id,category_name,subcategory_name,account_id,source_account_id,destination_account_id,payment_method,expense_nature,income_nature,recurrence,recurring_parent_id,status,notes,debt_id,debt_installment_id,receipt_path,deleted_at,source_system,source_record_id,idempotency_key").eq("owner_id", ownerId).is("deleted_at", null).order("transaction_date", { ascending: false }),
        supabase.from("finance_debts").select("id,creditor,description,original_amount_cents,contracted_on,due_date,installment_count,installment_amount_cents,monthly_interest_bps,status,notes").eq("owner_id", ownerId).order("created_at", { ascending: false }),
        supabase.from("finance_debt_installments").select("id,debt_id,installment_number,due_date,amount_cents,amount_paid_cents,status").eq("owner_id", ownerId).order("due_date"),
        supabase.from("finance_debt_payments").select("id,debt_id,installment_id,transaction_id,amount_cents,paid_at,notes").eq("owner_id", ownerId).order("paid_at", { ascending: false }),
        supabase.from("finance_budgets").select("id,name,budget_type,category_id,subcategory_id,amount_cents,period_type,starts_on,ends_on,alert_thresholds,is_active").eq("owner_id", ownerId).eq("is_active", true).order("created_at", { ascending: false }),
        supabase.from("finance_goals").select("id,name,target_amount_cents,target_date,status,notes").eq("owner_id", ownerId).order("created_at", { ascending: false }),
        supabase.from("finance_goal_contributions").select("id,goal_id,account_id,amount_cents,contribution_date,notes").eq("owner_id", ownerId).order("contribution_date", { ascending: false })
      ]);
      const error = results.find((result) => result.error)?.error;
      if (error) throw error;
      return {
        accounts: results[0].data || [],
        categories: results[1].data || [],
        subcategories: results[2].data || [],
        transactions: results[3].data || [],
        debts: results[4].data || [], installments: results[5].data || [], payments: results[6].data || [],
        budgets: results[7].data || [], goals: results[8].data || [], contributions: results[9].data || []
      };
    },
    async insertPersonalFinanceRow(table, values) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      if (!["finance_accounts", "finance_categories", "finance_subcategories", "finance_transactions", "finance_debts", "finance_debt_installments", "finance_debt_payments", "finance_budgets", "finance_goals", "finance_goal_contributions"].includes(table)) throw new Error("Tabela de Finanças inválida.");
      const { data, error } = await supabase.from(table).insert(values).select().single();
      if (error) throw error;
      return data;
    },
    async insertPersonalFinanceRows(table, values) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      if (!["finance_debt_installments"].includes(table)) throw new Error("Tabela de Finanças inválida.");
      const { data, error } = await supabase.from(table).insert(values).select();
      if (error) throw error;
      return data || [];
    },
    async updatePersonalFinanceRow(table, id, values) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      if (!["finance_accounts", "finance_categories", "finance_subcategories", "finance_transactions", "finance_debts", "finance_debt_installments", "finance_debt_payments", "finance_budgets", "finance_goals", "finance_goal_contributions"].includes(table)) throw new Error("Tabela de Finanças inválida.");
      const { data, error } = await supabase.from(table).update(values).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    async getPersonalFinanceRow(table, id) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      if (!["finance_accounts", "finance_categories", "finance_subcategories", "finance_transactions", "finance_debts", "finance_debt_installments", "finance_debt_payments", "finance_budgets", "finance_goals", "finance_goal_contributions"].includes(table)) throw new Error("Tabela de Finanças inválida.");
      const { data, error } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async deletePersonalFinanceRow(table, id) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      if (!["finance_categories", "finance_subcategories", "finance_budgets", "finance_goals", "finance_debts"].includes(table)) throw new Error("Tabela de Finanças inválida.");
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
    },
    async uploadPersonalFinanceReceipt(ownerId, transactionId, file) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const safeName = String(file.name || "comprovante").normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(-100) || "comprovante";
      const nonce = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const path = `${ownerId}/${transactionId}/${nonce}-${safeName}`;
      const { error } = await supabase.storage.from("finance-receipts").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
      if (error) throw error;
      return path;
    },
    async getPersonalFinanceReceiptUrl(path) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.storage.from("finance-receipts").createSignedUrl(path, 60);
      if (error) throw error;
      return data.signedUrl;
    },
    async deletePersonalFinanceReceipt(path) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { error } = await supabase.storage.from("finance-receipts").remove([path]);
      if (error) throw error;
    },
    async registerPersonalFinanceDebtPayment(values) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("register_finance_debt_payment", {
        p_transaction_id: values.transactionId,
        p_payment_id: values.paymentId,
        p_debt_id: values.debtId,
        p_installment_id: values.installmentId,
        p_account_id: values.accountId,
        p_amount_cents: values.amountCents,
        p_paid_on: values.paidOn
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    },
    async askPersonalFinanceAI(question, period) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Configure o Supabase para usar a análise com IA.");
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error("Entre na sua conta para usar a análise com IA.");
      const { data, error } = await supabase.functions.invoke("finance-assistant", {
        body: { question, period },
      });
      if (error) {
        let message = error.message;
        try {
          const payload = await error.context?.json();
          if (typeof payload?.error === "string") message = payload.error;
        } catch { /* Mantém a mensagem padrão quando a resposta não contém JSON. */ }
        throw new Error(message);
      }
      if (!data || typeof data.answer !== "string" || !data.answer.trim()) {
        throw new Error(data?.error || "O assistente não retornou uma resposta.");
      }
      return data.answer.trim();
    },
    async signIn(email, password) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Configure a URL e a chave pública do Supabase em supabase-config.js.");
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data.user;
    },
    async signUp(email, password) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Configure a URL e a chave pública do Supabase em supabase-config.js.");
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      return data;
    },
    async signOut() {
      const supabase = await getClient();
      if (!supabase) return;
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    async getSession() {
      const supabase = await getClient();
      if (!supabase) return null;
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    },
    async subscribeRealtime(ownerId, callbacks, options = {}) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const tables = [
        "study_progress",
        "study_reminders",
        "finance_accounts", "finance_categories", "finance_subcategories", "finance_transactions",
        "finance_debts", "finance_debt_installments", "finance_debt_payments", "finance_budgets",
        "finance_goals", "finance_goal_contributions",
        "vehicles", "vehicle_records", "tribunal_sync"
      ];
      if (options.includeNotificationReminderRules) tables.push("notification_reminder_rules");
      let channel = supabase.channel(`meus-estudos-${ownerId}`);
      for (const table of tables) {
        channel = channel.on("postgres_changes", {
          event: "*",
          schema: "public",
          table,
          filter: `owner_id=eq.${ownerId}`
        }, () => callbacks.onChange(table));
      }
      return channel.subscribe((status, error) => callbacks.onStatus(status, error));
    },
    async unsubscribeRealtime(channel) {
      if (!channel) return;
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const status = await supabase.removeChannel(channel);
      if (status !== "ok") throw new Error(`Não foi possível encerrar o canal Realtime do Supabase: ${status}.`);
    },
    async loadVehicleManagement(ownerId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const [vehicleResult, recordsResult] = await Promise.all([
        supabase.from("vehicles").select("id,model,plate,monthly_budget_cents,expense_types").eq("owner_id", ownerId).order("created_at").limit(1),
        supabase.from("vehicle_records").select("id,vehicle_id,record_type,expense_category,description,amount_cents,due_date,status,finance_transaction_id,deleted_at").eq("owner_id", ownerId).order("due_date", { ascending: false })
      ]);
      if (vehicleResult.error) throw vehicleResult.error;
      if (recordsResult.error) throw recordsResult.error;
      const records = recordsResult.data || [];
      return {
        vehicle: vehicleResult.data?.[0] || null,
        records: records.filter((record) => !record.deleted_at),
        deletedRecordIds: records.filter((record) => record.deleted_at).map((record) => record.id)
      };
    },
    async saveVehicle(values) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const row = {
        id: values.id || undefined, owner_id: values.ownerId, model: values.model, plate: values.plate || null,
        odometer_km: values.odometer || null, monthly_budget_cents: values.monthlyBudgetCents || 0,
        expense_types: values.expenseTypes || []
      };
      const { data, error } = row.id
        ? await supabase.from("vehicles").update(row).eq("id", row.id).select().single()
        : await supabase.from("vehicles").insert(row).select().single();
      if (error) throw error;
      return data;
    },
    async upsertVehicleRecord(values) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      // Fase 53 — vehicle_records.description continua NOT NULL
      // na nuvem (a migração que a tornava opcional nunca foi
      // aplicada lá): registro sem descrição (ex.: combustível
      // lançado só com valor/categoria) era rejeitado na subida
      // e o gasto não contava na cota do carro nos outros
      // aparelhos. Sem descrição, vai a categoria — o mesmo
      // texto que a tela já mostra no lugar da descrição vazia.
      // Categoria/tipo/status também vão saneados para os
      // checks da tabela, sem mudar valor nem data.
      const category = (typeof values.expenseCategory === "string" && values.expenseCategory.trim()
        ? values.expenseCategory.trim() : "Outros").slice(0, 40);
      const description = (typeof values.description === "string" && values.description.trim()
        ? values.description.trim() : category).slice(0, 120);
      const { data, error } = await supabase.from("vehicle_records").upsert({
        id: values.id, owner_id: values.ownerId, vehicle_id: values.vehicleId,
        record_type: ["maintenance", "insurance", "expense", "loan"].includes(values.type) ? values.type : "expense",
        expense_category: category, description,
        amount_cents: values.amountCents, due_date: values.date,
        status: values.status === "paid" ? "paid" : "pending",
        finance_transaction_id: values.financeTransactionId || null
      }, { onConflict: "id" }).select().single();
      if (error) throw error;
      return data;
    },
    async deleteVehicleRecord(id) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("delete_vehicle_record", { p_record_id: id });
      if (error) throw error;
      return data;
    },
    async loadStudyProgress(ownerId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase
        .from("study_progress")
        .select("progress")
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async saveStudyProgress(ownerId, progress) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase
        .from("study_progress")
        .upsert({ owner_id: ownerId, progress }, { onConflict: "owner_id" })
        .select("progress")
        .single();
      if (error) throw error;
      return data;
    },
    async loadStudyReminderState(ownerId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.from("study_reminders")
        .select("points,reminders_enabled,study_seconds,study_remainder_seconds,reminder_interval_hours,reminder_message")
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (error) throw error;
      return data || {
        points: 0, reminders_enabled: false, study_seconds: 0, study_remainder_seconds: 0,
        reminder_interval_hours: 2, reminder_message: "Você tem metas de estudo para alcançar. Reserve um tempo para estudar agora e continue avançando!"
      };
    },
    async initializeStudyPoints(initialPoints, initialStudySeconds, initialStudyRemainderSeconds) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("initialize_study_points", {
        p_initial_points: initialPoints,
        p_initial_study_seconds: initialStudySeconds,
        p_initial_remainder_seconds: initialStudyRemainderSeconds
      });
      if (error) throw error;
      return data;
    },
    async recordStudyTime(sessionId, active) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("record_study_time", {
        p_session_id: sessionId,
        p_active: active
      });
      if (error) throw error;
      return data;
    },
    async recordStudyAnswer(points) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("record_study_answer", { p_points: points });
      if (error) throw error;
      return data;
    },
    async setStudyReminders(enabled) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("set_study_reminders", { p_enabled: enabled });
      if (error) throw error;
      return data;
    },
    async recordStudyReminderActivity() {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("record_study_reminder_activity");
      if (error) throw error;
      return data;
    },
    async deleteStudyReminderSettings() {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("delete_study_reminder_settings");
      if (error) throw error;
      return data;
    },
    async loadNotificationReminderRules(ownerId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.from("notification_reminder_rules")
        .select("id,system_key,condition_type,reminders_enabled,interval_hours,lead_days,reminder_message,next_reminder_at,last_triggered_at")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    async saveNotificationReminderRule(rule) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("save_notification_reminder_rule", {
        p_rule_id: rule.id || null,
        p_system_key: rule.systemKey,
        p_condition_type: rule.conditionType,
        p_interval_hours: rule.intervalHours,
        p_lead_days: rule.leadDays,
        p_enabled: rule.enabled,
        p_message: rule.message
      });
      if (error) throw error;
      return data;
    },
    async deleteNotificationReminderRule(ruleId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("delete_notification_reminder_rule", { p_rule_id: ruleId });
      if (error) throw error;
      return data;
    },
    async recordNotificationReminderActivity(systemKey) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("record_notification_reminder_activity", { p_system_key: systemKey });
      if (error) throw error;
      return data;
    },
    async recordAppActivity() {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("record_app_activity");
      if (error) throw error;
      return data;
    },
    // Fase 12: sincronização do Tribunal — uma linha por usuário na tabela
    // tribunal_sync, com o estado inteiro (leis, casos, descumprimentos e
    // recursos) em JSONB. Só o Tribunal vai para cá: nada de Bem-estar.
    async loadTribunalSync(ownerId) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.from("tribunal_sync").select("data,updated_at").eq("owner_id", ownerId).maybeSingle();
      if (error) throw tribunalSyncError(error);
      return data;
    },
    async saveTribunalSync(ownerId, data, updatedAt) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data: row, error } = await supabase.from("tribunal_sync").upsert(
        { owner_id: ownerId, data, updated_at: updatedAt || new Date().toISOString() },
        { onConflict: "owner_id" }
      ).select("updated_at").single();
      if (error) throw tribunalSyncError(error);
      return row;
    },
    async updateStudyReminderSettings(intervalHours, message) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.rpc("update_study_reminder_settings", {
        p_interval_hours: intervalHours,
        p_message: message
      });
      if (error) throw error;
      return data;
    },
    async saveStudyPushSubscription(ownerId, subscription) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { error } = await supabase.from("study_push_subscriptions").upsert({
        owner_id: ownerId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys?.p256dh,
        auth: subscription.keys?.auth
      }, { onConflict: "endpoint" });
      if (error) throw error;
    },
    async deleteStudyPushSubscription(endpoint) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { error } = await supabase.from("study_push_subscriptions").delete().eq("endpoint", endpoint);
      if (error) throw error;
    },
    async testStudyPushNotification(endpoint, message) {
      const supabase = await getClient();
      if (!supabase) throw new Error("Supabase não está configurado.");
      const { data, error } = await supabase.functions.invoke("study-notifications", {
        body: { action: "test", endpoint, message }
      });
      if (error) {
        if (error.name === "FunctionsFetchError") {
          throw new Error("A Edge Function está bloqueando a conexão do navegador. No Supabase, desative “Verify JWT with legacy secret” em study-notifications e reimplante a função com --no-verify-jwt.");
        }
        if (error.context instanceof Response) {
          const responseError = await error.context.json();
          if (typeof responseError?.error === "string") throw new Error(responseError.error);
        }
        throw error;
      }
      if (!data?.delivered) throw new Error(data?.error || "O servidor não confirmou o envio do teste.");
    }
  };
})();
