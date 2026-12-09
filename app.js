let cloudUser = null;
let financeCloudUserId = null;
let financeCloudReady = false;
let personalFinanceDebts = [];
let personalFinanceInstallments = [];
let personalFinanceDebtPayments = [];
let personalFinanceBudgets = [];
let personalFinanceGoals = [];
let personalFinanceGoalContributions = [];
let financeCalendarMonth = "";
let activeFinanceEditId = null;
let financeHistoryFilterValues = {};
let financeReportFilterValues = {};
let financeSaveAlertTimer;
let toastTimer;
let authMode = "sign-in";
let studySaveTimer;
let studySaveChain = Promise.resolve();
let studyPointSaveChain = Promise.resolve();
let studyCloudReady = false;
let studyPointBalance = 0;
let studyRemindersEnabled = false;
const DEFAULT_STUDY_REMINDER_INTERVAL_HOURS = 2;
const DEFAULT_STUDY_REMINDER_MESSAGE = "Você tem metas de estudo para alcançar. Reserve um tempo para estudar agora e continue avançando!";
const DEFAULT_SYSTEM_REMINDER_INTERVAL_HOURS = 2;
const NOTIFICATION_REMINDER_LIMITS = { study: 4, finance: 5, vehicle: 5 };
const NOTIFICATION_REMINDER_SCHEMA_NOTICE = "O Supabase não encontrou a tabela de regras. Confirme se a migração 20261203120000_multiple_notification_reminder_rules.sql foi aplicada neste projeto; se já foi, atualize o cache da API com NOTIFY pgrst, 'reload schema'.";
let notificationReminderRules = [];
let notificationReminderRulesAvailable = true;
let notificationReminderActivitySyncing = false;
let activeReminderSystem = "study";
let studyReminderIntervalHours = DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
let studyReminderMessage = DEFAULT_STUDY_REMINDER_MESSAGE;
let studyReminderSettingsDirty = false;
let studyTimeSeconds = 0;
let studyTimeRemainderSeconds = 0;
let studyTimerActive = false;
let studyTimerSessionId = null;
let studyTimerStartedAt = 0;
let studyTimerInterval;
let studyTimerHeartbeat;
let studyReminderActivitySyncing = false;
let systemReminderActivityHeartbeat;
let appActivityRemoteSyncAt = 0;
let selectedAnswer = null;
let activeStudyQuestion = null;
let activeStudyModal = null;
let studyChallenge = null;
let studyChallengeTimer;
let studyFlashcardCursor = 0;
let activeStudyFlashcard = null;
let dailyMissionMinuteRemainderSeconds = 0;
let realtimeChannel = null;
let activeRealtimeUserId = null;
let realtimeRefreshTimer;
let realtimePendingTables = new Set();
let deferredInstallPrompt = null;
const byId = (id) => document.getElementById(id);
const studyStorageKey = "meus-estudos-progresso-v1";
function migrateLegacyFinanceStorage() {
  const keys = ["financas-v1", "financas-categorias-v1", "financas-contas-v1", "financas-extras-v1", "financas-lembretes-v1", "financas-lembrete-dias-v1", "financas-lembrete-enviado-v1", "financas-tema-v1"];
  for (const suffix of keys) {
    const oldKey = `cidade-em-construcao-${suffix}`;
    const newKey = `meus-estudos-${suffix}`;
    try {
      if (localStorage.getItem(newKey) === null && localStorage.getItem(oldKey) !== null) localStorage.setItem(newKey, localStorage.getItem(oldKey));
      if (localStorage.getItem(newKey) !== null) localStorage.removeItem(oldKey);
    } catch (error) { console.warn("Não foi possível migrar as preferências locais de Finanças.", error); }
  }
}
migrateLegacyFinanceStorage();
const studyDateValue = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
function initialStudyProgress() {
  return { version: 1, adminCursor: 0, achievements: { totalAnswered: 0, subjectResponses: {}, correctStreak: 0, bestCorrectStreak: 0, activeDayStreak: 0, bestActiveDayStreak: 0, lastActiveDate: null, lastResponseAt: null, returnedAfter24h: false, points: 0, studySeconds: 0, studyRemainderSeconds: 0, missionDay: null, missionsToday: { answered: 0, correct: 0, minutes: 0 } } };
}
function normalizeStudyProgress(value) {
  if (!value || typeof value !== "object") return initialStudyProgress();
  const achievements = value.achievements && typeof value.achievements === "object" ? value.achievements : {};
  const subjectResponses = achievements.subjectResponses && typeof achievements.subjectResponses === "object"
    ? Object.fromEntries(Object.entries(achievements.subjectResponses).filter(([subject, count]) => typeof subject === "string" && Number.isSafeInteger(count) && count >= 0).map(([subject, count]) => [subject.toLocaleUpperCase("pt-BR").slice(0, 80), count])) : {};
  const nonnegative = (number) => Number.isSafeInteger(number) && number >= 0 ? number : 0;
  return {
    version: 1,
    adminCursor: nonnegative(value.adminCursor),
    achievements: {
      totalAnswered: nonnegative(achievements.totalAnswered), subjectResponses,
      correctStreak: nonnegative(achievements.correctStreak), bestCorrectStreak: nonnegative(achievements.bestCorrectStreak),
      activeDayStreak: nonnegative(achievements.activeDayStreak), bestActiveDayStreak: nonnegative(achievements.bestActiveDayStreak),
      lastActiveDate: typeof achievements.lastActiveDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(achievements.lastActiveDate) ? achievements.lastActiveDate : null,
      lastResponseAt: typeof achievements.lastResponseAt === "string" && Number.isFinite(Date.parse(achievements.lastResponseAt)) ? achievements.lastResponseAt : null,
      returnedAfter24h: achievements.returnedAfter24h === true, points: nonnegative(achievements.points),
      studySeconds: nonnegative(achievements.studySeconds),
      missionDay: typeof achievements.missionDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(achievements.missionDay) ? achievements.missionDay : null,
      missionsToday: {
        answered: nonnegative(achievements.missionsToday?.answered),
        correct: nonnegative(achievements.missionsToday?.correct),
        minutes: nonnegative(achievements.missionsToday?.minutes)
      },
      studyRemainderSeconds: Number.isSafeInteger(achievements.studyRemainderSeconds) && achievements.studyRemainderSeconds >= 0 && achievements.studyRemainderSeconds < 1800
        ? achievements.studyRemainderSeconds
        : nonnegative(achievements.studySeconds) % 1800
    }
  };
}
function loadGuestStudyProgress() {
  try {
    const current = localStorage.getItem(studyStorageKey);
    if (current) {
      localStorage.removeItem("cidade-em-construcao-v1");
      return normalizeStudyProgress(JSON.parse(current));
    }
    // Migrate achievements from the previous local save format.
    const legacy = JSON.parse(localStorage.getItem("cidade-em-construcao-v1") || "null");
    if (legacy?.study) {
      const migrated = normalizeStudyProgress({ adminCursor: legacy.study.adminCursor, achievements: legacy.study.achievements });
      localStorage.setItem(studyStorageKey, JSON.stringify(migrated));
      localStorage.removeItem("cidade-em-construcao-v1");
      return migrated;
    }
  } catch (error) { console.warn("Não foi possível carregar o progresso de estudos deste dispositivo.", error); }
  return initialStudyProgress();
}
let studyProgress = loadGuestStudyProgress();
studyPointBalance = studyProgress.achievements.points;
studyTimeSeconds = studyProgress.achievements.studySeconds;
studyTimeRemainderSeconds = studyProgress.achievements.studyRemainderSeconds;

const personalFinanceStorageKey = "meus-estudos-financas-v1";
const personalFinanceCategoriesStorageKey = "meus-estudos-financas-categorias-v1";
const personalFinanceAccountsStorageKey = "meus-estudos-financas-contas-v1";
const personalFinanceExtrasStorageKey = "meus-estudos-financas-extras-v1";

function loadPersonalFinanceExtras() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalFinanceExtrasStorageKey) || "{}");
    return {
      debts: Array.isArray(saved.debts) ? saved.debts : [], installments: Array.isArray(saved.installments) ? saved.installments : [],
      payments: Array.isArray(saved.payments) ? saved.payments : [], budgets: Array.isArray(saved.budgets) ? saved.budgets : [],
      goals: Array.isArray(saved.goals) ? saved.goals : [], contributions: Array.isArray(saved.contributions) ? saved.contributions : []
    };
  } catch (error) {
    console.warn("Não foi possível carregar os dados complementares de Finanças.", error);
    return { debts: [], installments: [], payments: [], budgets: [], goals: [], contributions: [] };
  }
}

function savePersonalFinanceExtras() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceExtrasStorageKey, JSON.stringify({ debts: personalFinanceDebts, installments: personalFinanceInstallments, payments: personalFinanceDebtPayments, budgets: personalFinanceBudgets, goals: personalFinanceGoals, contributions: personalFinanceGoalContributions }));
    return true;
  } catch (error) {
    showToast("Não foi possível salvar os dados financeiros neste dispositivo.");
    return false;
  }
}

const guestFinanceExtras = loadPersonalFinanceExtras();
personalFinanceDebts = guestFinanceExtras.debts;
personalFinanceInstallments = guestFinanceExtras.installments;
personalFinanceDebtPayments = guestFinanceExtras.payments;
personalFinanceBudgets = guestFinanceExtras.budgets;
personalFinanceGoals = guestFinanceExtras.goals;
personalFinanceGoalContributions = guestFinanceExtras.contributions;

function createDefaultFinanceCategories() {
  const expenseNames = ["Alimentação", "Habitação", "Ãgua", "Energia elétrica", "Internet", "Telefone", "Transporte", "Combustível", "Saúde", "Educação", "Lazer", "Compras", "Assinaturas", "Impostos"];
  const incomeNames = ["Salário", "Trabalho extra", "Serviços", "Vendas", "Comissões", "Investimentos", "Rendimentos"];
  return [
    ...expenseNames.map((name) => ({ id: createFinanceItemId(), name, categoryType: "expense", subcategories: [] })),
    ...incomeNames.map((name) => ({ id: createFinanceItemId(), name, categoryType: "income", subcategories: [] })),
    { id: createFinanceItemId(), name: "Outros", categoryType: "both", subcategories: [] }
  ];
}

function localDateInputValue(date = new Date()) {
  return studyDateValue(date);
}

function startBrasiliaClock() {
  const timeFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "short" });
  const update = () => {
    const now = new Date();
    byId("brasilia-clock-time").textContent = timeFormatter.format(now);
    byId("brasilia-clock-date").textContent = dateFormatter.format(now);
  };
  update();
  window.setInterval(update, 30_000);
}

async function stopRealtimeSync() {
  activeRealtimeUserId = null;
  window.clearTimeout(realtimeRefreshTimer);
  realtimePendingTables.clear();
  const channel = realtimeChannel;
  realtimeChannel = null;
  if (channel) {
    try { await window.supabaseApp.unsubscribeRealtime(channel); }
    catch (error) { console.error("Não foi possível encerrar o canal Realtime anterior.", error); }
  }
}

async function refreshRealtimeChanges(ownerId, tables) {
  if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId) return;
  const tasks = [];
  if (tables.has("study_progress")) {
    tasks.push((async () => {
      const saved = await window.supabaseApp.loadStudyProgress(ownerId);
      if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId || !saved) return;
      studyProgress = normalizeStudyProgress(saved.progress);
      studyProgress.achievements.points = studyPointBalance;
      try { localStorage.setItem(studyStorageKey, JSON.stringify(studyProgress)); }
      catch (error) { console.warn("Não foi possível atualizar o progresso local de estudos.", error); }
      renderStudy();
    })());
  }
  if (tables.has("study_reminders")) {
    tasks.push((async () => {
      const state = await window.supabaseApp.loadStudyReminderState(ownerId);
      if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId || !state) return;
      updateStudyPointState(state);
    })());
  }
  if (tables.has("notification_reminder_rules")) {
    tasks.push((async () => {
      const rules = await window.supabaseApp.loadNotificationReminderRules(ownerId);
      if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId) return;
      const previousSettings = JSON.stringify(notificationReminderRules.map((rule) => [
        rule.id, rule.system_key, rule.condition_type, rule.reminders_enabled,
        rule.interval_hours, rule.lead_days, rule.reminder_message
      ]));
      notificationReminderRules = normalizeNotificationReminderRules(rules);
      const nextSettings = JSON.stringify(notificationReminderRules.map((rule) => [
        rule.id, rule.system_key, rule.condition_type, rule.reminders_enabled,
        rule.interval_hours, rule.lead_days, rule.reminder_message
      ]));
      if (previousSettings !== nextSettings) {
        syncSystemReminderActivityHeartbeat();
        renderNotificationReminderOverview();
      }
    })());
  }
  if ([...tables].some((table) => table.startsWith("finance_"))) {
    tasks.push(refreshPersonalFinanceFromCloud(ownerId));
  }
  if (tables.has("vehicles") || tables.has("vehicle_records")) {
    tasks.push(refreshCarFromCloud(ownerId));
  }
  const results = await Promise.allSettled(tasks);
  const failed = results.find((result) => result.status === "rejected");
  if (failed) {
    console.error("Não foi possível atualizar os dados recebidos pelo Supabase Realtime.", failed.reason);
    setRealtimeStatus("error", "Falha ao atualizar dados");
    return;
  }
  if (activeRealtimeUserId === ownerId) setRealtimeStatus("connected", "Sincronização em tempo real");
}

function queueRealtimeRefresh(ownerId, table) {
  realtimePendingTables.add(table);
  window.clearTimeout(realtimeRefreshTimer);
  realtimeRefreshTimer = window.setTimeout(() => {
    const tables = realtimePendingTables;
    realtimePendingTables = new Set();
    refreshRealtimeChanges(ownerId, tables);
  }, 300);
}

function setRealtimeStatus(state, message) {
  if (!navigator.onLine) {
    setRealtimeStatusDisplay("offline", "Sem conexão com a internet");
    return;
  }
  setRealtimeStatusDisplay(state, message);
}

function setRealtimeStatusDisplay(state, message) {
  const indicator = byId("sync-indicator");
  indicator.dataset.state = state;
  indicator.setAttribute("aria-label", message);
  byId("sync-status-label").textContent = message;
}

function isAppStandalone() {
  return Boolean(window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
}

async function startRealtimeSync(ownerId) {
  try {
    await stopRealtimeSync();
    activeRealtimeUserId = ownerId;
    setRealtimeStatus("connecting", "Conectando ao Supabase…");
    realtimeChannel = await window.supabaseApp.subscribeRealtime(ownerId, {
      onChange: (table) => {
        if (activeRealtimeUserId === ownerId) queueRealtimeRefresh(ownerId, table);
      },
      onStatus: (status, error) => {
        if (activeRealtimeUserId !== ownerId) return;
        if (status === "SUBSCRIBED") setRealtimeStatus("connected", "Sincronização em tempo real");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("A subscription Realtime do Supabase falhou.", error);
          setRealtimeStatus("error", "Sincronização em tempo real indisponível");
        } else if (status === "CLOSED") setRealtimeStatus("connecting", "Reconectando ao Supabase…");
      }
    }, { includeNotificationReminderRules: notificationReminderRulesAvailable });
  } catch (error) {
    console.error("Não foi possível iniciar a sincronização em tempo real.", error);
    setRealtimeStatus("error", "Sincronização em tempo real indisponível");
  }
}

function setupAppInstallation() {
  const button = byId("install-app-button");
  if (isAppStandalone()) {
    button.classList.add("hidden");
    return;
  }
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    button.classList.remove("hidden");
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    button.classList.add("hidden");
    showToast("Meus Estudos foi instalado neste dispositivo.");
  });
  button.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === "dismissed") showToast("Você pode instalar o app mais tarde por este botão.");
      } catch (error) {
        console.warn("Não foi possível iniciar a instalação do app.", error);
        showToast("Não foi possível iniciar a instalação. Use o menu do navegador.");
      } finally { deferredInstallPrompt = null; }
      return;
    }
    const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isAppleMobile) {
      showToast("No iPhone: abra no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início.");
    } else if (!window.isSecureContext) {
      showToast("Para instalar, abra o sistema por HTTPS.");
    } else {
      showToast("No PC, use o menu do Chrome ou Edge e escolha Instalar app ou Instalar esta página como app.");
    }
  });
}

async function registerAppServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./service-worker.js");
  } catch (error) {
    console.warn("Não foi possível registrar o service worker do app.", error);
  }
}

function loadPersonalFinanceTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalFinanceStorageKey) || "[]");
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.id === "string" && (typeof item.description === "string" || item.description === null) && ["income", "expense", "transfer"].includes(item.type) && Number.isInteger(item.amountCents) && typeof item.date === "string")
      .map((item) => ({
        ...item,
        status: item.status || (item.type === "income" ? "received" : item.type === "transfer" ? "completed" : "paid"),
        accountId: typeof item.accountId === "string" ? item.accountId : null
      })) : [];
  } catch (error) {
    console.warn("Não foi possível carregar os lançamentos de Finanças.", error);
    return [];
  }
}

let personalFinanceTransactions = loadPersonalFinanceTransactions();

function loadPersonalFinanceCategories() {
  try {
    const raw = localStorage.getItem(personalFinanceCategoriesStorageKey);
    if (raw === null) return createDefaultFinanceCategories();
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return createDefaultFinanceCategories();
    return saved.filter((item) => item && typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.subcategories))
      .map((item) => ({
        id: item.id,
        name: item.name,
        categoryType: ["income", "expense", "both"].includes(item.categoryType) ? item.categoryType : "expense",
        subcategories: item.subcategories.filter((child) => child && typeof child.id === "string" && typeof child.name === "string")
      }));
  } catch (error) {
    console.warn("Não foi possível carregar as categorias de Finanças.", error);
    return [];
  }
}

let personalFinanceCategories = loadPersonalFinanceCategories();

function loadPersonalFinanceAccounts() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalFinanceAccountsStorageKey) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) => item && typeof item.id === "string" && typeof item.name === "string"
      && ["cash", "bank", "savings", "wallet", "other"].includes(item.accountType)
      && Number.isSafeInteger(item.openingBalanceCents))
      .map((item) => ({ ...item, archived: item.archived === true, includeInTotal: item.includeInTotal !== false }));
  } catch (error) {
    console.warn("Não foi possível carregar as contas de Finanças.", error);
    return [];
  }
}

let personalFinanceAccounts = loadPersonalFinanceAccounts();
if (!personalFinanceAccounts.length) {
  personalFinanceAccounts = [{ id: createFinanceItemId(), name: "Carteira", accountType: "cash", openingBalanceCents: 0, archived: false, includeInTotal: true }];
}
for (const transaction of personalFinanceTransactions) {
  if (!transaction.accountId && transaction.type !== "transfer") transaction.accountId = personalFinanceAccounts[0]?.id || null;
}

function savePersonalFinanceAccounts() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceAccountsStorageKey, JSON.stringify(personalFinanceAccounts));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar as contas de Finanças.", error);
    showToast("Não foi possível salvar as contas neste dispositivo.");
    return false;
  }
}

function accountBalanceCents(accountId) {
  const account = personalFinanceAccounts.find((item) => item.id === accountId);
  if (!account) return 0;
  return personalFinanceTransactions.reduce((balance, item) => {
    if (item.status === "cancelled") return balance;
    if (item.type === "income" && item.accountId === accountId && item.status === "received") return balance + item.amountCents;
    if (item.type === "expense" && item.accountId === accountId && item.status === "paid") return balance - item.amountCents;
    if (item.type === "transfer" && item.status === "completed" && item.sourceAccountId === accountId) return balance - item.amountCents;
    if (item.type === "transfer" && item.status === "completed" && item.destinationAccountId === accountId) return balance + item.amountCents;
    return balance;
  }, account.openingBalanceCents);
}

function renderFinanceAccountOptions() {
  const select = byId("personal-finance-account");
  const selectedId = select.value;
  select.replaceChildren();
  const activeAccounts = personalFinanceAccounts.filter((item) => !item.archived);
  for (const account of activeAccounts) select.add(new Option(account.name, account.id));
  if (activeAccounts.some((item) => item.id === selectedId)) select.value = selectedId;
  else if (activeAccounts.length) select.value = activeAccounts[0].id;
  select.disabled = activeAccounts.length === 0;
}

function renderFinanceAccountList() {
  const list = byId("finance-account-list");
  list.replaceChildren();
  for (const account of personalFinanceAccounts) {
    const card = document.createElement("article");
    card.className = "finance-category-card";
    const header = document.createElement("div");
    header.className = "finance-category-card-heading";
    const name = document.createElement("div");
    name.className = "finance-category-title-copy";
    const title = document.createElement("h5");
    title.textContent = account.name;
    const type = document.createElement("small");
    type.className = "finance-category-type-label";
    type.textContent = ({ cash: "Dinheiro em espécie", bank: "Conta bancária", savings: "Poupança", wallet: "Carteira digital", other: "Outra conta" })[account.accountType];
    name.append(title, type);
    const balance = document.createElement("strong");
    balance.className = "finance-transaction-amount";
    balance.textContent = formatBRL(accountBalanceCents(account.id));
    header.append(name, balance);
    card.append(header);
    const action = document.createElement("button");
    action.className = "finance-subcategory-delete";
    action.type = "button";
    action.dataset.archiveAccount = account.id;
    action.textContent = account.archived ? "Conta arquivada" : "Arquivar conta";
    action.disabled = account.archived;
    card.append(action);
    list.append(card);
  }
  if (!personalFinanceAccounts.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Cadastre uma conta para registrar as movimentações.";
    list.append(empty);
  }
}

function savePersonalFinanceCategories() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceCategoriesStorageKey, JSON.stringify(personalFinanceCategories));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar as categorias de Finanças.", error);
    showToast("Não foi possível salvar as categorias neste dispositivo.");
    return false;
  }
}

function createFinanceItemId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    return (char === "x" ? random : (random & 3 | 8)).toString(16);
  });
}

function renderFinanceCategoryOptions() {
  const transactionCategory = byId("personal-finance-category");
  const parentCategory = byId("finance-subcategory-parent");
  const selectedCategoryId = transactionCategory.value;
  const selectedParentId = parentCategory.value;
  const transactionType = byId("personal-finance-type").value;
  const availableCategories = personalFinanceCategories.filter((item) => item.categoryType === "both" || item.categoryType === transactionType);
  transactionCategory.replaceChildren(new Option("Sem categoria", ""));
  parentCategory.replaceChildren(new Option("Selecione uma categoria", ""));
  for (const category of availableCategories) {
    transactionCategory.add(new Option(category.name, category.id));
  }
  for (const category of personalFinanceCategories) parentCategory.add(new Option(category.name, category.id));
  if (availableCategories.some((item) => item.id === selectedCategoryId)) transactionCategory.value = selectedCategoryId;
  if (personalFinanceCategories.some((item) => item.id === selectedParentId)) parentCategory.value = selectedParentId;
  renderFinanceSubcategoryOptions();
}

function renderFinanceSubcategoryOptions() {
  const category = personalFinanceCategories.find((item) => item.id === byId("personal-finance-category").value);
  const select = byId("personal-finance-subcategory");
  const selectedId = select.value;
  select.replaceChildren(new Option(category ? "Sem subcategoria" : "Selecione uma categoria", ""));
  select.disabled = !category || category.subcategories.length === 0;
  for (const item of category?.subcategories || []) select.add(new Option(item.name, item.id));
  if (category?.subcategories.some((item) => item.id === selectedId)) select.value = selectedId;
}

function renderFinanceTransactionTypeFields() {
  const type = byId("personal-finance-type").value;
  const status = byId("personal-finance-status");
  const previousStatus = status.value;
  const choices = type === "income"
    ? [["received", "Recebida"], ["forecast", "Prevista"]]
    : [["paid", "Paga"], ["pending", "Pendente"]];
  status.replaceChildren(...choices.map(([value, label]) => new Option(label, value)));
  status.value = choices.some(([value]) => value === previousStatus) ? previousStatus : choices[0][0];
  byId("finance-expense-options").classList.toggle("hidden", type !== "expense");
  byId("finance-income-options").classList.toggle("hidden", type !== "income");
  renderFinanceCategoryOptions();
}

function renderFinanceCategoryList() {
  const list = byId("finance-category-list");
  list.replaceChildren();
  if (!personalFinanceCategories.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Nenhuma categoria criada ainda. Adicione uma categoria acima, como Carro, Casa ou Alimentação.";
    list.append(empty);
    return;
  }
  for (const category of personalFinanceCategories) {
    const card = document.createElement("article");
    card.className = "finance-category-card";
    const header = document.createElement("div");
    header.className = "finance-category-card-heading";
    const title = document.createElement("h5");
    title.textContent = category.name;
    const typeLabel = document.createElement("small");
    typeLabel.className = "finance-category-type-label";
    typeLabel.textContent = category.categoryType === "both" ? "Receitas e despesas" : category.categoryType === "income" ? "Receitas" : "Despesas";
    const deleteCategory = document.createElement("button");
    deleteCategory.className = "finance-delete-button";
    deleteCategory.type = "button";
    deleteCategory.textContent = "Ã";
    deleteCategory.title = `Excluir categoria ${category.name}`;
    deleteCategory.setAttribute("aria-label", `Excluir categoria ${category.name}`);
    deleteCategory.dataset.deleteCategory = category.id;
    const headingCopy = document.createElement("div");
    headingCopy.className = "finance-category-title-copy";
    headingCopy.append(title, typeLabel);
    header.append(headingCopy, deleteCategory);
    card.append(header);
    if (!category.subcategories.length) {
      const empty = document.createElement("p");
      empty.className = "finance-category-no-subcategories";
      empty.textContent = "Sem subcategorias";
      card.append(empty);
    } else {
      const children = document.createElement("ul");
      children.className = "finance-subcategory-list";
      for (const subcategory of category.subcategories) {
        const row = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = subcategory.name;
        const remove = document.createElement("button");
        remove.className = "finance-subcategory-delete";
        remove.type = "button";
        remove.textContent = "Remover";
        remove.dataset.deleteSubcategory = subcategory.id;
        remove.dataset.categoryId = category.id;
        row.append(name, remove);
        children.append(row);
      }
      card.append(children);
    }
    list.append(card);
  }
}

function renderFinanceSettings() {
  renderFinanceAccountOptions();
  renderFinanceAccountList();
  renderFinanceCategoryOptions();
  renderFinanceCategoryList();
}

function savePersonalFinanceTransactions() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceStorageKey, JSON.stringify(personalFinanceTransactions));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar os lançamentos de Finanças.", error);
    showToast("Não foi possível salvar. Verifique o espaço disponível no navegador.");
    return false;
  }
}

// Totais puros de Finanças para um mês (mesmos filtros de renderPersonalFinance).
// Usado também pelo resumo da Central; não soma o gasto do carro por fora:
// os gastos do carro já estão dentro de personalFinanceTransactions.
function computePersonalFinanceMonthlyTotals(month) {
  const monthTransactions = personalFinanceTransactions.filter((item) => item.date.slice(0, 7) === month);
  const incomeCents = monthTransactions.filter((item) => item.type === "income" && item.status === "received").reduce((sum, item) => sum + item.amountCents, 0);
  const expenseCents = monthTransactions.filter((item) => item.type === "expense" && item.status === "paid").reduce((sum, item) => sum + item.amountCents, 0);
  const totalBalanceCents = personalFinanceAccounts.filter((item) => !item.archived && item.includeInTotal).reduce((sum, item) => sum + accountBalanceCents(item.id), 0);
  return { month, incomeCents, expenseCents, balanceCents: incomeCents - expenseCents, totalBalanceCents };
}

const CENTRAL_FINANCE_SUMMARY_FALLBACK = "Organize contas, despesas, receitas e metas";

function updateCentralFinanceSummary() {
  const summary = byId("central-finance-summary");
  if (!summary) return;
  if (financeCloudUserId && !financeCloudReady) {
    summary.textContent = "Carregando dados financeiros...";
    return;
  }
  // A Central sempre fixa o mês atual, independente do filtro #personal-finance-month.
  const totals = computePersonalFinanceMonthlyTotals(localDateInputValue().slice(0, 7));
  if (!totals.incomeCents && !totals.expenseCents) {
    summary.textContent = CENTRAL_FINANCE_SUMMARY_FALLBACK;
    return;
  }
  summary.textContent = `Saldo do mês ${formatBRL(totals.balanceCents)} · Despesas ${formatBRL(totals.expenseCents)}`;
}

function renderPersonalFinance() {
  const selectedMonth = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
  const monthTransactions = personalFinanceTransactions.filter((item) => item.date.slice(0, 7) === selectedMonth);
  const { incomeCents, expenseCents, totalBalanceCents } = computePersonalFinanceMonthlyTotals(selectedMonth);
  updateCentralFinanceSummary();
  byId("personal-finance-total-balance").textContent = formatBRL(totalBalanceCents);
  byId("personal-finance-income").textContent = formatBRL(incomeCents);
  byId("personal-finance-expense").textContent = formatBRL(expenseCents);
  byId("personal-finance-balance").textContent = formatBRL(incomeCents - expenseCents);
  const previousDate = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)) - 2, 1);
  const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
  const previousExpenses = personalFinanceTransactions.filter((item) => item.type === "expense" && item.status === "paid" && item.date.slice(0, 7) === previousMonth).reduce((sum, item) => sum + item.amountCents, 0);
  const comparison = previousExpenses ? `${Math.round((expenseCents - previousExpenses) / previousExpenses * 100)}%` : expenseCents ? "Novo" : "0%";
  byId("personal-finance-month-compare").textContent = comparison;
  const pendingPayables = personalFinanceTransactions.filter((item) => item.type === "expense" && ["pending", "overdue"].includes(financeTransactionState(item))).reduce((sum, item) => sum + item.amountCents, 0);
  byId("personal-finance-payable").textContent = formatBRL(pendingPayables);
  byId("personal-finance-paid-total").textContent = formatBRL(expenseCents);
  const debtTotal = personalFinanceDebts.filter((debt) => debt.status !== "archived").reduce((sum, debt) => sum + Math.max(0, Number(debt.original_amount_cents) - personalFinanceDebtPayments.filter((payment) => payment.debt_id === debt.id).reduce((paid, payment) => paid + Number(payment.amount_cents), 0)), 0);
  byId("personal-finance-debt-total").textContent = formatBRL(debtTotal);
  const chart = byId("finance-month-chart"); chart.replaceChildren();
  const maxChart = Math.max(incomeCents, expenseCents, 1);
  for (const [label, value, className] of [["Receitas", incomeCents, "income"], ["Despesas", expenseCents, "expense"]]) {
    const item = document.createElement("div"); item.className = `finance-chart-item ${className}`;
    const title = document.createElement("span"); title.textContent = `${label} · ${formatBRL(value)}`;
    const track = document.createElement("div"); track.className = "finance-chart-track";
    const bar = document.createElement("i"); bar.style.width = `${Math.max(1, value / maxChart * 100)}%`; track.append(bar); item.append(title, track); chart.append(item);
  }
  const categoryChart = byId("finance-category-chart"); categoryChart.replaceChildren();
  const expenseCategories = new Map();
  for (const item of monthTransactions.filter((entry) => entry.type === "expense" && entry.status === "paid")) { const name = item.categoryName || "Sem categoria"; expenseCategories.set(name, (expenseCategories.get(name) || 0) + item.amountCents); }
  const categoryTotal = [...expenseCategories.values()].reduce((sum, value) => sum + value, 0);
  for (const [name, value] of [...expenseCategories.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    const row = document.createElement("div"); row.className = "finance-report-row";
    const label = document.createElement("span"); label.textContent = name; const amount = document.createElement("strong"); amount.textContent = formatBRL(value);
    const track = document.createElement("div"); track.className = "finance-report-track"; const fill = document.createElement("i"); fill.style.width = `${Math.max(2, value / categoryTotal * 100)}%`; track.append(fill); row.append(label, amount, track); categoryChart.append(row);
  }
  if (!expenseCategories.size) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Sem despesas pagas neste mês."; categoryChart.append(empty); }
  const balanceHistory = byId("finance-balance-history"); balanceHistory.replaceChildren();
  const monthPoints = [];
  const selectedDate = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)) - 1, 1);
  for (let offset = 5; offset >= 0; offset--) {
    const pointDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - offset, 1);
    const key = `${pointDate.getFullYear()}-${String(pointDate.getMonth() + 1).padStart(2, "0")}`;
    const throughDate = `${key}-31`;
    const includedAccounts = personalFinanceAccounts.filter((account) => !account.archived && account.includeInTotal);
    const includedIds = new Set(includedAccounts.map((account) => account.id));
    const initialBalance = includedAccounts.reduce((sum, account) => sum + account.openingBalanceCents, 0);
    const value = personalFinanceTransactions.filter((item) => item.date <= throughDate).reduce((sum, item) => {
      if (item.status === "cancelled") return sum;
      if (item.type === "income" && item.status === "received" && includedIds.has(item.accountId)) return sum + item.amountCents;
      if (item.type === "expense" && item.status === "paid" && includedIds.has(item.accountId)) return sum - item.amountCents;
      if (item.type === "transfer" && item.status === "completed") {
        if (includedIds.has(item.sourceAccountId)) sum -= item.amountCents;
        if (includedIds.has(item.destinationAccountId)) sum += item.amountCents;
      }
      return sum;
    }, initialBalance);
    monthPoints.push({ key, value });
  }
  const maxTrend = Math.max(...monthPoints.map((point) => Math.abs(point.value)), 1);
  for (const point of monthPoints) {
    const bar = document.createElement("div"); bar.className = `finance-chart-item ${point.value < 0 ? "expense" : "income"}`;
    const label = document.createElement("span"); label.textContent = `${point.key} · ${formatBRL(point.value)}`;
    const track = document.createElement("div"); track.className = "finance-chart-track"; const fill = document.createElement("i"); fill.style.width = `${Math.max(2, Math.abs(point.value) / maxTrend * 100)}%`; track.append(fill); bar.append(label, track); balanceHistory.append(bar);
  }
  const upcomingList = byId("finance-upcoming-list"); upcomingList.replaceChildren();
  const transactionUpcoming = personalFinanceTransactions.filter((item) => ["pending", "forecast", "overdue"].includes(financeTransactionState(item))).map((item) => ({ ...item, dueDate: item.dueDate || item.date }));
  const debtUpcoming = personalFinanceInstallments.filter((item) => !["paid", "cancelled"].includes(item.status)).map((item) => ({ id: item.id, type: "expense", amountCents: Number(item.amount_cents) - Number(item.amount_paid_cents), date: item.due_date, dueDate: item.due_date, status: item.due_date < localDateInputValue() ? "overdue" : "pending", description: `Parcela ${item.installment_number} · ${personalFinanceDebts.find((debt) => debt.id === item.debt_id)?.creditor || "Dívida"}`, financeInstallment: true }));
  const upcoming = [...transactionUpcoming, ...debtUpcoming].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
  if (!upcoming.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhum vencimento pendente cadastrado."; upcomingList.append(empty); }
  else for (const item of upcoming) upcomingList.append(financeRouteTransactionRow(item));
  renderFinanceAccountOptions();

  const list = byId("personal-finance-transactions");
  list.replaceChildren();
  const ordered = [...monthTransactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (!ordered.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Nenhuma movimentação neste mês. Adicione sua primeira receita ou despesa.";
    list.append(empty);
    return;
  }

  for (const item of ordered) {
    const row = document.createElement("article");
    row.className = "finance-transaction";
    const copy = document.createElement("div");
    copy.className = "finance-transaction-copy";
    const description = document.createElement("strong");
    description.textContent = item.description || "Sem descrição";
    const date = document.createElement("small");
    const [year, month, day] = item.date.split("-");
    const typeLabel = item.type === "income" ? "Receita" : item.type === "expense" ? "Despesa" : "Transferência";
    const statusLabel = ({ paid: "Paga", received: "Recebida", pending: "Pendente", forecast: "Prevista", overdue: "Atrasada", completed: "Concluída", cancelled: "Cancelada" })[item.status] || "";
    const accountName = personalFinanceAccounts.find((account) => account.id === item.accountId)?.name;
    const details = [`${day}/${month}/${year}`, typeLabel, statusLabel].filter(Boolean);
    if (accountName) details.push(accountName);
    if (item.dueDate) {
      const [dueYear, dueMonth, dueDay] = item.dueDate.split("-");
      details.push(`Vence ${dueDay}/${dueMonth}/${dueYear}`);
    }
    if (item.categoryName) details.push(item.subcategoryName ? `${item.categoryName} · ${item.subcategoryName}` : item.categoryName);
    date.textContent = details.join(" · ");
    copy.append(description, date);
    const amount = document.createElement("strong");
    amount.className = `finance-transaction-amount ${item.type}`;
    amount.textContent = `${item.type === "income" ? "+" : "â"}${formatBRL(item.amountCents)}`;
    const remove = document.createElement("button");
    remove.className = "finance-delete-button";
    remove.type = "button";
    remove.setAttribute("aria-label", `Excluir movimentação: ${item.description || "Sem descrição"}`);
    remove.dataset.transactionId = item.id;
    remove.disabled = Boolean(item.debtId);
    if (item.debtId) remove.title = "Pagamentos de dívida devem ser corrigidos na área de dívidas para manter o saldo consistente.";
    remove.textContent = "Ã";
    row.append(copy, amount, remove);
    list.append(row);
  }
}

let currentSection = "central";
const sectionTitles = { central: "Central", estudos: "Estudos", financas: "Financas", carro: "Meu Carro", bemestar: "Bem-estar", tribunal: "Tribunal" };

// Roteador central de navegação (Fase 1): único ponto que troca de seção.
// Limpa finance-view/car-view/finance-mode antes de ativar a seção pedida,
// para que Carro -> Finanças não deixe as duas classes ativas ao mesmo tempo.
function showSection(section) {
  const normalized = ["central", "estudos", "financas", "carro", "bemestar", "tribunal"].includes(section) ? section : "central";
  const mainContent = document.querySelector(".main-content");
  const appShell = document.querySelector(".app-shell");
  mainContent.classList.remove("finance-view", "car-view", "bemestar-view", "tribunal-view");
  appShell.classList.remove("finance-mode");
  if (normalized === "financas") {
    mainContent.classList.add("finance-view");
    appShell.classList.add("finance-mode");
  } else if (normalized === "carro") {
    mainContent.classList.add("car-view");
  } else if (normalized === "bemestar") {
    mainContent.classList.add("bemestar-view");
  } else if (normalized === "tribunal") {
    mainContent.classList.add("tribunal-view");
  }
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.hash === `#${normalized}`));
  const breadcrumbTitle = document.querySelector(".breadcrumb strong");
  if (breadcrumbTitle) breadcrumbTitle.textContent = sectionTitles[normalized];
  if (normalized === "financas") setActiveReminderSystem("finance");
  else if (normalized === "carro") setActiveReminderSystem("vehicle");
  // Bem-estar NÃO conta como atividade de estudo: usa a chave própria
  // "bemestar", que não tem regras de lembrete, então
  // recordNotificationReminderActivity() retorna cedo e
  // recordStudyReminderActivity() não é chamado — abrir Bem-estar não
  // reinicia nem pausa o prazo dos lembretes de estudo.
  else if (normalized === "bemestar") setActiveReminderSystem("bemestar");
  else if (normalized === "tribunal") setActiveReminderSystem("tribunal");
  else setActiveReminderSystem("study");
  if (normalized === "financas") {
    renderFinanceSettings();
    showFinanceView("overview");
    renderPersonalFinance();
  } else if (normalized === "carro") {
    showCarView("dashboard");
    renderCarSystem();
  } else if (normalized === "bemestar") {
    renderBemestar();
  } else if (normalized === "tribunal") {
    renderTribunal();
  } else {
    renderStudy();
  }
  syncStudyTimerState();
  currentSection = normalized;
  // Só escreve o hash quando ele difere: o listener de hashchange ignora o
  // próprio hash que showSection acabou de definir (section === currentSection),
  // então não há loop de reentrada.
  if (window.location.hash !== `#${normalized}`) window.location.hash = normalized;
  if (normalized === "estudos") byId("estudos").scrollIntoView({ behavior: "smooth", block: "start" });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

function setFinanceDarkTheme(enabled) {
  const financeSection = byId("financas");
  financeSection.classList.toggle("finance-dark", enabled);
  byId("finance-theme-toggle").setAttribute("aria-pressed", String(enabled));
  byId("finance-theme-toggle").lastChild.textContent = enabled ? " Tema claro" : " Tema escuro";
  try { localStorage.setItem("meus-estudos-financas-tema-v1", enabled ? "dark" : "light"); }
  catch (error) { console.warn("Não foi possível salvar o tema de Finanças.", error); }
}

let activeFinanceView = "overview";

function showFinanceView(view) {
  if (activeFinanceView !== view) financeHistoryFilterValues = {};
  activeFinanceView = view;
  const settingsOpen = view === "settings";
  const dashboardOpen = view === "overview";
  const entryOpen = view === "new-expense" || view === "new-income";
  byId("finance-dashboard-view").classList.toggle("hidden", !dashboardOpen);
  byId("finance-settings-view").classList.toggle("hidden", !settingsOpen);
  byId("finance-entry-view").classList.toggle("hidden", !entryOpen);
  byId("finance-route-view").classList.toggle("hidden", dashboardOpen || settingsOpen || entryOpen);
  if (entryOpen) {
    const type = view === "new-expense" ? "expense" : "income";
    byId("personal-finance-type").value = type;
    byId("finance-entry-title").textContent = type === "expense" ? "Adicionar despesa" : "Adicionar receita";
    renderFinanceTransactionTypeFields();
    renderFinanceSubcategoryOptions();
  }
  document.querySelectorAll(".finance-side-link[data-finance-page]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.financePage === view);
  });
  if (!dashboardOpen && !settingsOpen && !entryOpen) renderFinanceRoutePage(view);
}

function ensureFinanceCloudReady() {
  if (financeCloudUserId && !financeCloudReady) throw new Error("Aguarde a conexão ou use âTentar sincronizar novamenteâ após executar as migrações Supabase.");
}

async function insertFinanceCloudRow(table, values) {
  ensureFinanceCloudReady();
  if (!financeCloudUserId) return { ...values, id: values.id || createFinanceItemId() };
  return window.supabaseApp.insertPersonalFinanceRow(table, { ...values, owner_id: financeCloudUserId });
}

async function insertFinanceCloudRows(table, rows) {
  ensureFinanceCloudReady();
  if (!financeCloudUserId) return rows;
  return window.supabaseApp.insertPersonalFinanceRows(table, rows.map((row) => ({ ...row, owner_id: financeCloudUserId })));
}

async function updateFinanceCloudRow(table, id, values) {
  ensureFinanceCloudReady();
  if (!financeCloudUserId) return { id, ...values };
  return window.supabaseApp.updatePersonalFinanceRow(table, id, values);
}

async function deleteFinanceCloudRow(table, id) {
  ensureFinanceCloudReady();
  if (financeCloudUserId) await window.supabaseApp.deletePersonalFinanceRow(table, id);
}

function addFinanceRecurrence(dateValue, recurrence) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const months = recurrence === "yearly" ? 12 : recurrence === "monthly" ? 1 : 0;
  if (recurrence === "weekly") {
    const next = new Date(year, month - 1, day + 7);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  }
  const targetMonth = month - 1 + months;
  const next = new Date(year, targetMonth, Math.min(day, new Date(year, targetMonth + 1, 0).getDate()));
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

async function ensureFinanceRecurringOccurrences() {
  const roots = personalFinanceTransactions.filter((item) => item.recurrence && item.recurrence !== "once" && !item.recurringParentId && item.status !== "cancelled");
  for (const parent of roots) {
    const latest = personalFinanceTransactions.filter((item) => item.recurringParentId === parent.id).sort((a, b) => b.date.localeCompare(a.date))[0] || parent;
    let latestOccurrence = latest;
    for (let count = 0; count < 120 && latestOccurrence.date <= localDateInputValue(); count++) {
      const date = addFinanceRecurrence(latestOccurrence.date, parent.recurrence);
      const dueDate = latestOccurrence.dueDate ? addFinanceRecurrence(latestOccurrence.dueDate, parent.recurrence) : null;
      const status = parent.type === "income" ? "forecast" : parent.type === "expense" ? "pending" : "completed";
      const id = createFinanceItemId();
      try {
        const row = await insertFinanceCloudRow("finance_transactions", {
          id, transaction_type: parent.type, amount_cents: parent.amountCents, transaction_date: date, due_date: dueDate,
          description: parent.description || null, category_id: parent.categoryId || null, subcategory_id: parent.subcategoryId || null,
          account_id: parent.accountId || null, payment_method: parent.paymentMethod || null, expense_nature: parent.expenseNature || null,
          income_nature: parent.incomeNature || null,
          recurrence: "once", recurring_parent_id: parent.id, status, notes: parent.notes || null
        });
        latestOccurrence = {
          id: row.id || id, type: row.transaction_type || parent.type, amountCents: Number(row.amount_cents ?? parent.amountCents), date: row.transaction_date || date,
          dueDate: row.due_date ?? dueDate, description: row.description ?? parent.description, categoryId: row.category_id ?? parent.categoryId,
          categoryName: row.category_name ?? parent.categoryName, subcategoryId: row.subcategory_id ?? parent.subcategoryId,
          subcategoryName: row.subcategory_name ?? parent.subcategoryName, accountId: row.account_id ?? parent.accountId,
          paymentMethod: row.payment_method ?? parent.paymentMethod, expenseNature: row.expense_nature ?? parent.expenseNature,
          incomeNature: row.income_nature ?? parent.incomeNature, recurrence: "once", recurringParentId: parent.id, status: row.status || status, notes: row.notes ?? parent.notes
        };
        personalFinanceTransactions.push(latestOccurrence);
      } catch (error) {
        if (error?.code !== "23505") throw error;
        break;
      }
    }
  }
  savePersonalFinanceTransactions();
}

function financeCloudErrorMessage(error) {
  if (error?.code === "23505") return "Já existe um item com esse nome.";
  if (error?.code === "23503" || error?.code === "23514") return error.message || "Confira a categoria, conta e dados relacionados.";
  if (error?.code === "PGRST205") return "As tabelas de Finanças não foram criadas. Execute as migrações indicadas no SUPABASE.md.";
  return error?.message || "Não foi possível salvar no Supabase. Tente novamente.";
}

function financeRouteTitle(route) {
  const titles = {
    expenses: "Despesas", income: "Receitas", debts: "Dívidas", "bills-payable": "Contas a pagar",
    "bills-receivable": "Contas a receber", accounts: "Minhas contas", transfers: "Transferências",
    planning: "Planejamento financeiro", calendar: "Calendário financeiro", history: "Histórico financeiro",
    reports: "Relatórios", assistant: "Assistente financeiro"
  };
  return titles[route] || "Finanças";
}

function financeTransactionState(item) {
  if (["pending", "forecast"].includes(item.status) && item.dueDate && item.dueDate < localDateInputValue()) return "overdue";
  return item.status;
}

function financeRouteTransactionRow(item) {
  const row = document.createElement("article");
  row.className = "finance-transaction";
  row.dataset.status = financeTransactionState(item);
  if (activeFinanceEditId === item.id) {
    const form = document.createElement("form"); form.className = "finance-edit-form"; form.dataset.financeEdit = item.id;
    const descriptionInput = financeInput("text", "description", "Descrição opcional"); descriptionInput.value = item.description || "";
    const amountInput = financeInput("number", "amount", "Valor", true); amountInput.value = (item.amountCents / 100).toFixed(2);
    const dateInput = financeInput("date", "date", "", true); dateInput.value = item.date;
    const dueInput = financeInput("date", "dueDate"); dueInput.value = item.dueDate || "";
    const options = item.type === "income" ? [["received", "Recebida"], ["forecast", "Prevista"], ["cancelled", "Cancelada"]] : item.type === "expense" ? [["paid", "Paga"], ["pending", "Pendente"], ["cancelled", "Cancelada"]] : [["completed", "Concluída"], ["pending", "Pendente"], ["cancelled", "Cancelada"]];
    const status = financeOptionSelect("status", options, "Estado"); status.value = item.status;
    form.append(financeFormField("Descrição", descriptionInput), financeFormField("Valor", amountInput), financeFormField("Data", dateInput), financeFormField("Vencimento", dueInput), financeFormField("Estado", status));
    if (item.type !== "transfer") {
      const accountSelect = financeOptionSelect("accountId", personalFinanceAccounts.filter((entry) => !entry.archived).map((entry) => [entry.id, entry.name]), "Conta"); accountSelect.value = item.accountId || "";
      const categoryOptions = personalFinanceCategories.filter((entry) => entry.categoryType === "both" || entry.categoryType === item.type).map((entry) => [entry.id, entry.name]);
      const categorySelect = financeOptionSelect("categoryId", categoryOptions, "Sem categoria"); categorySelect.value = item.categoryId || "";
      const selectedCategory = personalFinanceCategories.find((entry) => entry.id === item.categoryId);
      const subcategorySelect = financeOptionSelect("subcategoryId", (selectedCategory?.subcategories || []).map((entry) => [entry.id, entry.name]), "Sem subcategoria"); subcategorySelect.value = item.subcategoryId || "";
      form.append(financeFormField("Conta", accountSelect), financeFormField("Categoria", categorySelect), financeFormField("Subcategoria", subcategorySelect));
      const notes = financeInput("text", "notes", "Observações"); notes.value = item.notes || ""; form.append(financeFormField("Observações", notes));
      if (item.type === "expense") {
        const nature = financeOptionSelect("expenseNature", [["fixed", "Fixa"], ["variable", "Variável"]], "Natureza"); nature.value = item.expenseNature || "variable";
        const payment = financeOptionSelect("paymentMethod", [["cash", "Dinheiro"], ["debit_card", "Débito"], ["credit_card", "Crédito"], ["pix", "Pix"], ["transfer", "Transferência"], ["boleto", "Boleto"], ["other", "Outro"]], "Pagamento"); payment.value = item.paymentMethod || "";
        form.append(financeFormField("Natureza", nature), financeFormField("Pagamento", payment));
      } else {
        const nature = financeOptionSelect("incomeNature", [["fixed", "Fixa"], ["variable", "Variável"]], "Natureza"); nature.value = item.incomeNature || "variable"; form.append(financeFormField("Natureza", nature));
      }
    }
    const save = document.createElement("button"); save.type = "submit"; save.className = "primary-button"; save.textContent = "Salvar";
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "subtle-button"; cancel.dataset.financeCancelEdit = "true"; cancel.textContent = "Cancelar";
    form.append(save, cancel); row.append(form); return row;
  }
  const copy = document.createElement("div"); copy.className = "finance-transaction-copy";
  const description = document.createElement("strong"); description.textContent = item.description || "Sem descrição";
  const statusLabels = { paid: "Paga", received: "Recebida", pending: "Pendente", forecast: "Prevista", overdue: "Atrasada", completed: "Concluída", cancelled: "Cancelada" };
  const paymentLabels = { cash: "Dinheiro", debit_card: "Débito", credit_card: "Crédito", pix: "Pix", transfer: "Transferência", boleto: "Boleto", other: "Outro" };
  const account = personalFinanceAccounts.find((entry) => entry.id === item.accountId);
  const transferAccounts = item.type === "transfer" ? `${personalFinanceAccounts.find((entry) => entry.id === item.sourceAccountId)?.name || "Conta"} â ${personalFinanceAccounts.find((entry) => entry.id === item.destinationAccountId)?.name || "Conta"}` : "";
  const details = [item.date, item.type === "income" ? "Receita" : item.type === "expense" ? "Despesa" : "Transferência", statusLabels[financeTransactionState(item)] || "", transferAccounts || account?.name, item.categoryName, item.subcategoryName, paymentLabels[item.paymentMethod], item.notes ? `Obs.: ${item.notes}` : ""].filter(Boolean);
  const detail = document.createElement("small"); detail.textContent = details.join(" · ");
  copy.append(description, detail);
  if (item.receiptPath) {
    const receiptButton = document.createElement("button"); receiptButton.type = "button"; receiptButton.className = "finance-subcategory-delete"; receiptButton.dataset.financeReceipt = item.receiptPath; receiptButton.textContent = "Comprovante"; copy.append(receiptButton);
  }
  const amount = document.createElement("strong");
  amount.className = "finance-transaction-amount " + item.type;
  amount.textContent = (item.type === "income" ? "+" : item.type === "transfer" ? "↔" : "â") + formatBRL(item.amountCents);
  const remove = document.createElement("button");
  remove.type = "button"; remove.className = "finance-delete-button"; remove.textContent = "Ã";
  remove.dataset.routeTransactionId = item.id;
  remove.setAttribute("aria-label", "Excluir movimentação " + (item.description || "Sem descrição"));
  row.append(copy, amount);
  if (!item.financeInstallment && !item.debtId) {
    row.append(remove);
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "finance-subcategory-delete"; edit.dataset.financeEditId = item.id; edit.textContent = "Editar"; row.append(edit);
  }
  return row;
}

function getFinanceRouteTransactions(route, query = "", filters = {}) {
  const search = query.trim().toLocaleLowerCase("pt-BR");
  return personalFinanceTransactions.filter((item) => {
    if (route === "expenses" && item.type !== "expense") return false;
    if (route === "income" && item.type !== "income") return false;
    if (route === "bills-payable" && !(item.type === "expense" && ["pending", "overdue"].includes(financeTransactionState(item)))) return false;
    if (route === "bills-receivable" && !(item.type === "income" && ["forecast", "pending", "overdue"].includes(financeTransactionState(item)))) return false;
    if (filters.type && filters.type !== "all" && item.type !== filters.type) return false;
    if (filters.status && filters.status !== "all" && financeTransactionState(item) !== filters.status) return false;
    if (filters.account && item.accountId !== filters.account && item.sourceAccountId !== filters.account && item.destinationAccountId !== filters.account) return false;
    if (filters.category && item.categoryId !== filters.category) return false;
    if (filters.month && item.date.slice(0, 7) !== filters.month) return false;
    if (filters.from && item.date < filters.from) return false;
    if (filters.to && item.date > filters.to) return false;
    if (search && ![item.description, item.categoryName, item.subcategoryName, item.notes].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR").includes(search)) return false;
    return true;
  }).sort((a, b) => (b.dueDate || b.date).localeCompare(a.dueDate || a.date));
}

function financeFormField(labelText, input, className = "") {
  const label = document.createElement("label");
  label.textContent = labelText;
  if (className) label.className = className;
  label.append(input);
  return label;
}

function financeRouteForm(action, title, fields, submitText = "Salvar") {
  const form = document.createElement("form");
  form.className = "finance-settings-card panel finance-route-form";
  form.dataset.financeAction = action;
  const heading = document.createElement("h4"); heading.textContent = title; form.append(heading);
  for (const [label, input] of fields) form.append(financeFormField(label, input));
  const submit = document.createElement("button"); submit.type = "submit"; submit.className = "primary-button"; submit.textContent = submitText; form.append(submit);
  return form;
}

function financeInput(type, name, placeholder = "", required = false) {
  const input = document.createElement("input"); input.type = type; input.name = name;
  if (placeholder) input.placeholder = placeholder;
  if (required) input.required = true;
  if (type === "number") { input.min = "0.01"; input.step = "0.01"; }
  if (type === "date") input.value = localDateInputValue();
  return input;
}

function financeOptionSelect(name, options, placeholder = "Selecione") {
  const select = document.createElement("select"); select.name = name;
  const first = document.createElement("option"); first.value = ""; first.textContent = placeholder; select.append(first);
  for (const [value, label] of options) { const option = document.createElement("option"); option.value = value; option.textContent = label; select.append(option); }
  return select;
}

function financeAppendTransactionList(root, rows) {
  const list = document.createElement("div"); list.className = "finance-transactions-list finance-route-transactions";
  if (!rows.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhum registro encontrado."; list.append(empty); }
  else for (const row of rows) list.append(financeRouteTransactionRow(row));
  root.append(list);
}

function renderFinanceRoutePage(route, query = "") {
  const root = byId("finance-route-view"); root.replaceChildren();
  const heading = document.createElement("h3"); heading.textContent = financeRouteTitle(route); root.append(heading);
  const intro = document.createElement("p"); intro.className = "finance-settings-intro";
  intro.textContent = "Acompanhe os registros e valores do seu controle financeiro."; root.append(intro);

  if (route === "accounts") {
    const total = personalFinanceAccounts.filter((account) => !account.archived && account.includeInTotal).reduce((sum, account) => sum + accountBalanceCents(account.id), 0);
    const totalLabel = document.createElement("p"); totalLabel.className = "finance-route-total"; totalLabel.textContent = "Saldo disponível: " + formatBRL(total); root.append(totalLabel);
    const grid = document.createElement("div"); grid.className = "finance-category-list";
    for (const account of personalFinanceAccounts) {
      const card = document.createElement("article"); card.className = "finance-category-card";
      const name = document.createElement("h4"); name.textContent = account.name;
      const balance = document.createElement("strong"); balance.className = "finance-transaction-amount"; balance.textContent = formatBRL(accountBalanceCents(account.id));
      const state = document.createElement("small"); state.className = "finance-category-type-label"; state.textContent = account.archived ? "Arquivada" : "Ativa";
      card.append(name, balance, state); grid.append(card);
    }
    root.append(grid); return;
  }

  if (route === "transfers") {
    const accountOptions = personalFinanceAccounts.filter((account) => !account.archived).map((account) => [account.id, `${account.name} â ${formatBRL(accountBalanceCents(account.id))}`]);
    const source = financeOptionSelect("sourceAccountId", accountOptions, "Conta de origem"); source.required = true;
    const destination = financeOptionSelect("destinationAccountId", accountOptions, "Conta de destino"); destination.required = true;
    const fields = [financeInput("number", "amount", "Valor", true), financeInput("date", "date", "", true), source, destination, financeInput("text", "description", "Descrição (opcional)", false)];
    root.append(financeRouteForm("transfer", "Nova transferência", fields, "Transferir"));
    financeAppendTransactionList(root, personalFinanceTransactions.filter((item) => item.type === "transfer").sort((a, b) => b.date.localeCompare(a.date)));
    return;
  }

  if (route === "debts") {
    const debtForm = financeRouteForm("debt", "Cadastrar dívida", [
      ["Credor", financeInput("text", "creditor", "Banco ou pessoa", true)],
      ["Descrição (opcional)", financeInput("text", "description", "Ex.: financiamento do carro")],
      ["Valor original (R$)", financeInput("number", "amount", "Valor", true)],
      ["Data da contratação", financeInput("date", "contractedOn", "", true)],
      ["Vencimento da primeira parcela", financeInput("date", "dueDate", "", true)],
      ["Número de parcelas", (() => { const input = financeInput("number", "installments", "1", true); input.min = "1"; input.step = "1"; input.value = "1"; return input; })()],
      ["Valor de cada parcela (R$)", financeInput("number", "installmentAmount", "Opcional")],
      ["Juros mensais (%)", (() => { const input = financeInput("number", "interest", "0"); input.min = "0"; input.step = "0.01"; return input; })()],
      ["Observações", financeInput("text", "notes", "Opcional")]
    ], "Cadastrar dívida");
    root.append(debtForm);
    const activeDebts = personalFinanceDebts.filter((debt) => debt.status !== "archived");
    for (const debt of activeDebts) {
      const installments = personalFinanceInstallments.filter((item) => item.debt_id === debt.id);
      const payments = personalFinanceDebtPayments.filter((item) => item.debt_id === debt.id);
      const paid = payments.reduce((sum, item) => sum + Number(item.amount_cents), 0);
      const balance = Math.max(0, Number(debt.original_amount_cents) - paid);
      const nextInstallment = installments.find((item) => !["paid", "cancelled"].includes(item.status));
      const card = document.createElement("article"); card.className = "finance-category-card finance-debt-card";
      const title = document.createElement("h4"); title.textContent = debt.creditor;
      const description = document.createElement("small"); description.textContent = balance === 0 ? "Quitada" : `${debt.description || `${debt.installment_count} parcela(s)`}${nextInstallment ? ` · Próxima parcela ${nextInstallment.due_date}${nextInstallment.due_date < localDateInputValue() ? " · Atrasada" : ""}` : ""}`;
      const values = document.createElement("p"); values.className = "finance-route-total"; values.textContent = `Saldo devedor ${formatBRL(balance)} · Pago ${formatBRL(paid)}`;
      const progress = document.createElement("progress"); progress.max = Number(debt.original_amount_cents); progress.value = paid; progress.setAttribute("aria-label", `Progresso de quitação de ${debt.creditor}`);
      const simulate = document.createElement("button"); simulate.type = "button"; simulate.className = "subtle-button"; simulate.dataset.simulateDebt = debt.id; simulate.textContent = "Simular quitação antecipada";
      const simulation = document.createElement("small"); simulation.className = "finance-debt-simulation hidden"; simulation.dataset.debtSimulation = debt.id;
      card.append(title, description, values, progress, simulate, simulation);
      const paymentForm = document.createElement("form"); paymentForm.className = "finance-debt-payment-form"; paymentForm.dataset.financeDebtPayment = debt.id;
      const openInstallments = installments.filter((item) => item.status !== "paid" && item.status !== "cancelled");
      const installment = financeOptionSelect("installmentId", openInstallments.map((item) => [item.id, `Parcela ${item.installment_number} · ${item.due_date} · ${formatBRL(Number(item.amount_cents) - Number(item.amount_paid_cents))}`]), "Pagamento avulso / parcela");
      const paymentAmount = financeInput("number", "amount", "Valor pago", true);
      const paymentAccount = financeOptionSelect("accountId", personalFinanceAccounts.filter((item) => !item.archived).map((item) => [item.id, item.name]), "Conta utilizada"); paymentAccount.required = true;
      paymentForm.append(financeFormField("Parcela", installment), financeFormField("Valor (R$)", paymentAmount), financeFormField("Conta", paymentAccount));
      const payButton = document.createElement("button"); payButton.type = "submit"; payButton.className = "primary-button"; payButton.textContent = "Registrar pagamento"; paymentForm.append(payButton); card.append(paymentForm);
      if (balance <= 0) { paymentForm.querySelectorAll("input,select,button").forEach((control) => { control.disabled = true; }); }
      const paymentHistory = document.createElement("small"); paymentHistory.textContent = payments.length ? `Pagamentos: ${payments.map((payment) => `${payment.paid_at} · ${formatBRL(Number(payment.amount_cents))}`).join(" | ")}` : "Nenhum pagamento registrado."; card.append(paymentHistory); root.append(card);
    }
    return;
  }

  if (route === "planning") {
    const categoryOptions = personalFinanceCategories.filter((category) => ["expense", "both"].includes(category.categoryType)).map((category) => [category.id, category.name]);
    const budgetCategory = financeOptionSelect("categoryId", categoryOptions, "Todas as categorias");
    root.append(financeRouteForm("budget", "Criar orçamento mensal", [["Nome", financeInput("text", "name", "Ex.: Limite do mês", true)], ["Valor (R$)", financeInput("number", "amount", "Valor", true)], ["Categoria", budgetCategory]], "Criar orçamento"));
    root.append(financeRouteForm("goal", "Criar meta de poupança", [["Nome da meta", financeInput("text", "name", "Ex.: Viagem", true)], ["Valor desejado (R$)", financeInput("number", "amount", "Valor", true)], ["Data alvo", financeInput("date", "targetDate")]], "Criar meta"));
    const month = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
    for (const budget of personalFinanceBudgets) {
      const spent = personalFinanceTransactions.filter((item) => item.type === "expense" && item.status === "paid" && item.date.slice(0, 7) === month && (!budget.category_id || item.categoryId === budget.category_id)).reduce((sum, item) => sum + item.amountCents, 0);
      const percent = Math.round(spent / Number(budget.amount_cents) * 100);
      const card = document.createElement("article"); card.className = "finance-category-card";
      const title = document.createElement("h4"); title.textContent = budget.name;
      const status = document.createElement("p"); status.textContent = `${formatBRL(spent)} de ${formatBRL(Number(budget.amount_cents))} · ${percent}%`;
      const progress = document.createElement("progress"); progress.max = Number(budget.amount_cents); progress.value = spent;
      const alert = document.createElement("small"); alert.textContent = percent >= 100 ? "Limite ultrapassado" : percent >= 90 ? "Atenção: acima de 90%" : percent >= 70 ? "Atenção: acima de 70%" : "Dentro do limite";
      const archive = document.createElement("button"); archive.type = "button"; archive.className = "finance-subcategory-delete"; archive.dataset.archiveBudget = budget.id; archive.textContent = "Encerrar orçamento";
      card.append(title, status, progress, alert, archive); root.append(card);
    }
    for (const goal of personalFinanceGoals.filter((item) => item.status === "active")) {
      const amount = personalFinanceGoalContributions.filter((item) => item.goal_id === goal.id).reduce((sum, item) => sum + Number(item.amount_cents), 0);
      const card = document.createElement("article"); card.className = "finance-category-card";
      const title = document.createElement("h4"); title.textContent = goal.name;
      const status = document.createElement("p"); status.textContent = `${formatBRL(amount)} de ${formatBRL(Number(goal.target_amount_cents))}`;
      const progress = document.createElement("progress"); progress.max = Number(goal.target_amount_cents); progress.value = amount;
      const contributionForm = document.createElement("form"); contributionForm.dataset.financeContribution = goal.id;
      const account = financeOptionSelect("accountId", personalFinanceAccounts.filter((item) => !item.archived).map((item) => [item.id, item.name]), "Conta"); account.required = true;
      contributionForm.append(financeFormField("Aporte (R$)", financeInput("number", "amount", "Valor", true)), financeFormField("Conta associada", account));
      const button = document.createElement("button"); button.type = "submit"; button.className = "primary-button"; button.textContent = "Registrar aporte"; contributionForm.append(button);
      const archive = document.createElement("button"); archive.type = "button"; archive.className = "finance-subcategory-delete"; archive.dataset.archiveGoal = goal.id; archive.textContent = "Arquivar meta";
      card.append(title, status, progress, contributionForm, archive); root.append(card);
    }
    return;
  }

  if (route === "reports") {
    const month = financeReportFilterValues.month || byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
    const reportFilters = document.createElement("div"); reportFilters.className = "finance-history-filters";
    for (const [label, name, type] of [["Mês", "month", "month"], ["De", "from", "date"], ["Até", "to", "date"]]) {
      const input = financeInput(type, name); input.dataset.financeReportFilter = name;
      input.value = financeReportFilterValues[name] || (name === "month" && !financeReportFilterValues.year && !financeReportFilterValues.from && !financeReportFilterValues.to ? month : "");
      reportFilters.append(financeFormField(label, input));
    }
    const availableYears = new Set(personalFinanceTransactions.map((item) => item.date.slice(0, 4)));
    availableYears.add(localDateInputValue().slice(0, 4));
    const yearSelect = financeOptionSelect("year", [...availableYears].sort((a, b) => b.localeCompare(a)).map((year) => [year, year]), "Todos os anos");
    yearSelect.options[0].value = "all"; yearSelect.dataset.financeReportFilter = "year";
    yearSelect.value = financeReportFilterValues.year || "all"; reportFilters.append(financeFormField("Ano", yearSelect));
    const categorySelect = financeOptionSelect("category", personalFinanceCategories.map((category) => [category.id, category.name]), "Todas as categorias");
    categorySelect.options[0].value = "all"; categorySelect.dataset.financeReportFilter = "category"; categorySelect.value = financeReportFilterValues.category || "all"; reportFilters.append(financeFormField("Categoria", categorySelect)); root.append(reportFilters);
    const selectedReportTransactions = personalFinanceTransactions.filter((item) => {
      if (financeReportFilterValues.year && financeReportFilterValues.year !== "all" && item.date.slice(0, 4) !== financeReportFilterValues.year) return false;
      if (financeReportFilterValues.from && item.date < financeReportFilterValues.from) return false;
      if (financeReportFilterValues.to && item.date > financeReportFilterValues.to) return false;
      if (!financeReportFilterValues.year && !financeReportFilterValues.from && !financeReportFilterValues.to && item.date.slice(0, 7) !== month) return false;
      if (financeReportFilterValues.category && financeReportFilterValues.category !== "all" && item.categoryId !== financeReportFilterValues.category) return false;
      return true;
    });
    const paid = selectedReportTransactions.filter((item) => item.type === "expense" && item.status === "paid");
    const received = selectedReportTransactions.filter((item) => item.type === "income" && item.status === "received");
    const incomeTotal = received.reduce((sum, item) => sum + item.amountCents, 0);
    const totals = new Map();
    for (const item of paid) { const key = item.categoryName || "Sem categoria"; totals.set(key, (totals.get(key) || 0) + item.amountCents); }
    const incomeByCategory = new Map();
    for (const item of received) { const key = item.categoryName || "Sem categoria"; incomeByCategory.set(key, (incomeByCategory.get(key) || 0) + item.amountCents); }
    const sum = [...totals.values()].reduce((value, amount) => value + amount, 0);
    const summary = document.createElement("p"); summary.className = "finance-route-total"; summary.textContent = `Receitas ${formatBRL(incomeTotal)} · Despesas ${formatBRL(sum)} · Resultado ${formatBRL(incomeTotal - sum)} · Poupança ${incomeTotal ? Math.round((incomeTotal - sum) / incomeTotal * 100) : 0}%`; root.append(summary);
    const rows = document.createElement("div"); rows.className = "finance-report-bars";
    for (const [name, amount] of [...totals.entries()].sort((a, b) => b[1] - a[1])) {
      const row = document.createElement("div"); row.className = "finance-report-row";
      const label = document.createElement("span"); label.textContent = name;
      const value = document.createElement("strong"); value.textContent = formatBRL(amount);
      const track = document.createElement("div"); track.className = "finance-report-track";
      const fill = document.createElement("i"); fill.style.width = (sum ? Math.max(2, amount / sum * 100) : 0) + "%"; track.append(fill);
      row.append(label, value, track); rows.append(row);
    }
    root.append(rows);
    const incomeHeading = document.createElement("h4"); incomeHeading.textContent = "Receitas por categoria"; root.append(incomeHeading);
    const incomeRows = document.createElement("div"); incomeRows.className = "finance-report-bars";
    for (const [name, amount] of [...incomeByCategory.entries()].sort((a, b) => b[1] - a[1])) {
      const row = document.createElement("div"); row.className = "finance-report-row";
      const label = document.createElement("span"); label.textContent = name;
      const value = document.createElement("strong"); value.textContent = formatBRL(amount);
      const track = document.createElement("div"); track.className = "finance-report-track"; const fill = document.createElement("i"); fill.style.width = `${Math.max(2, amount / incomeTotal * 100)}%`; fill.style.background = "#4c995d"; track.append(fill); row.append(label, value, track); incomeRows.append(row);
    }
    if (!incomeByCategory.size) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Sem receitas recebidas neste período."; incomeRows.append(empty); }
    root.append(incomeRows);
    const exportButton = document.createElement("button"); exportButton.type = "button"; exportButton.className = "subtle-button"; exportButton.dataset.financeExport = "csv"; exportButton.textContent = "Exportar CSV"; root.append(exportButton);
    const printButton = document.createElement("button"); printButton.type = "button"; printButton.className = "subtle-button"; printButton.dataset.financePrint = "true"; printButton.textContent = "Imprimir / salvar como PDF"; root.append(printButton);
    const excelButton = document.createElement("button"); excelButton.type = "button"; excelButton.className = "subtle-button"; excelButton.dataset.financeExport = "excel"; excelButton.textContent = "Exportar para Excel"; root.append(excelButton);
    return;
  }

  if (route === "assistant") {
    const form = document.createElement("form"); form.id = "finance-assistant-form"; form.className = "finance-settings-card panel";
    const label = document.createElement("label"); label.textContent = "Pergunte sobre suas finanças";
    const input = document.createElement("input"); input.name = "question"; input.placeholder = "Quanto gastei este mês?"; input.required = true; label.append(input);
    const aiLabel = document.createElement("label"); aiLabel.className = "finance-ai-consent";
    const aiCheckbox = document.createElement("input"); aiCheckbox.type = "checkbox"; aiCheckbox.name = "useAI";
    const aiText = document.createElement("span"); aiText.textContent = "Usar IA externa nesta pergunta (opcional)";
    aiLabel.append(aiCheckbox, aiText);
    const privacy = document.createElement("small"); privacy.className = "finance-settings-intro";
    privacy.textContent = "Desmarcado: análise local. Marcado: sua pergunta, os totais do período e nomes de categorias com seus totais serão enviados ao Supabase e à OpenAI. Nomes de contas, credores e descrições dos lançamentos não são enviados. Limite de 20 consultas por dia.";
    const button = document.createElement("button"); button.type = "submit"; button.className = "primary-button"; button.textContent = "Analisar"; form.append(label, aiLabel, privacy, button);
    const answer = document.createElement("p"); answer.id = "finance-assistant-answer"; answer.className = "finance-assistant-answer hidden";
    root.append(form, answer); return;
  }

  if (route === "calendar") {
    const month = document.createElement("input"); month.type = "month"; month.value = financeCalendarMonth || byId("personal-finance-month").value || localDateInputValue().slice(0, 7); month.dataset.financeCalendarMonth = "true"; root.append(month);
    const transactions = personalFinanceTransactions.filter((item) => (item.dueDate || item.date).slice(0, 7) === month.value);
    const installments = personalFinanceInstallments.filter((item) => item.status !== "paid" && item.status !== "cancelled" && item.due_date.slice(0, 7) === month.value).map((item) => ({ id: item.id, type: "expense", amountCents: Number(item.amount_cents) - Number(item.amount_paid_cents), date: item.due_date, dueDate: item.due_date, status: item.due_date < localDateInputValue() ? "overdue" : "pending", description: `Parcela ${item.installment_number} · ${personalFinanceDebts.find((debt) => debt.id === item.debt_id)?.creditor || "Dívida"}`, financeInstallment: true }));
    const calendarItems = [...transactions, ...installments].sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date));
    const list = document.createElement("div"); list.className = "finance-transactions-list finance-route-transactions";
    if (!calendarItems.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhum compromisso neste mês."; list.append(empty); }
    else for (const item of calendarItems) list.append(financeRouteTransactionRow(item));
    root.append(list); return;
  }

  const searchLabel = document.createElement("label"); searchLabel.className = "finance-search-label"; searchLabel.textContent = "Pesquisar movimentações";
  const searchInput = document.createElement("input"); searchInput.type = "search"; searchInput.value = query; searchInput.placeholder = "Descrição, categoria ou observação"; searchInput.dataset.financeRouteSearch = "true"; searchLabel.append(searchInput); root.append(searchLabel);
  const filters = {};
  if (["history", "expenses", "income", "bills-payable", "bills-receivable"].includes(route)) {
    const filterWrap = document.createElement("div"); filterWrap.className = "finance-history-filters";
    const addFilter = (labelText, name, options) => { const select = financeOptionSelect(name, options, labelText); select.dataset.financeHistoryFilter = name; const all = select.options[0]; all.value = "all"; filterWrap.append(financeFormField(labelText, select)); };
    if (route === "history") addFilter("Tipo", "type", [["income", "Receita"], ["expense", "Despesa"], ["transfer", "Transferência"]]);
    addFilter("Estado", "status", [["paid", "Paga"], ["received", "Recebida"], ["pending", "Pendente"], ["forecast", "Prevista"], ["overdue", "Atrasada"], ["completed", "Concluída"], ["cancelled", "Cancelada"]]);
    addFilter("Conta", "account", personalFinanceAccounts.filter((account) => !account.archived).map((account) => [account.id, account.name]));
    addFilter("Categoria", "category", personalFinanceCategories.map((category) => [category.id, category.name]));
    for (const [label, name] of [["Mês", "month"], ["De", "from"], ["Até", "to"]]) { const input = financeInput(name === "month" ? "month" : "date", name); input.dataset.financeHistoryFilter = name; filterWrap.append(financeFormField(label, input)); }
    root.append(filterWrap);
    for (const control of filterWrap.querySelectorAll("[data-finance-history-filter]")) filters[control.dataset.financeHistoryFilter] = control.value;
    Object.assign(filters, financeHistoryFilterValues);
    for (const control of filterWrap.querySelectorAll("[data-finance-history-filter]")) control.value = financeHistoryFilterValues[control.dataset.financeHistoryFilter] || (control.tagName === "SELECT" ? "all" : "");
  }
  let rows = getFinanceRouteTransactions(route, query, filters);
  if (route === "history") rows = getFinanceRouteTransactions("history", query, filters).sort((a, b) => b.date.localeCompare(a.date));
  const list = document.createElement("div"); list.className = "finance-transactions-list finance-route-transactions";
  if (!rows.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhuma movimentação encontrada."; list.append(empty); }
  else for (const item of rows) list.append(financeRouteTransactionRow(item));
  root.append(list);
}

function setFinanceStorageNote(message, stateName = "") {
  const note = byId("finance-storage-note");
  note.textContent = message;
  note.dataset.state = stateName;
  byId("finance-retry-sync").classList.toggle("hidden", stateName !== "error");
}

function applyPersonalFinanceCloudData(data, accountRows = data.accounts, categoryRows = data.categories) {
  const subcategoriesByCategory = new Map();
  for (const subcategory of data.subcategories) {
    const children = subcategoriesByCategory.get(subcategory.category_id) || [];
    children.push({ id: subcategory.id, name: subcategory.name });
    subcategoriesByCategory.set(subcategory.category_id, children);
  }
  personalFinanceAccounts = accountRows.map((account) => ({
    id: account.id, name: account.name, accountType: account.account_type,
    openingBalanceCents: Number(account.opening_balance_cents),
    archived: account.is_archived, includeInTotal: account.include_in_total
  }));
  personalFinanceDebts = data.debts;
  personalFinanceInstallments = data.installments;
  personalFinanceDebtPayments = data.payments;
  personalFinanceBudgets = data.budgets;
  personalFinanceGoals = data.goals;
  personalFinanceGoalContributions = data.contributions;
  personalFinanceCategories = categoryRows.map((category) => ({
    id: category.id, name: category.name, categoryType: category.category_type,
    subcategories: subcategoriesByCategory.get(category.id) || []
  }));
  personalFinanceTransactions = data.transactions.map((item) => ({
    id: item.id,
    description: item.description,
    type: item.transaction_type,
    amountCents: Number(item.amount_cents),
    date: item.transaction_date,
    dueDate: item.due_date,
    status: item.status,
    accountId: item.account_id,
    sourceAccountId: item.source_account_id,
    destinationAccountId: item.destination_account_id,
    categoryId: item.category_id,
    categoryName: item.category_name,
    subcategoryId: item.subcategory_id,
    subcategoryName: item.subcategory_name,
    paymentMethod: item.payment_method,
    expenseNature: item.expense_nature,
    incomeNature: item.income_nature,
    recurrence: item.recurrence,
    recurringParentId: item.recurring_parent_id,
    sourceSystem: item.source_system || null,
    sourceRecordId: item.source_record_id || null,
    idempotencyKey: item.idempotency_key || null,
    receiptPath: item.receipt_path,
    notes: item.notes,
    debtId: item.debt_id,
    debtInstallmentId: item.debt_installment_id
  }));
}

async function refreshPersonalFinanceFromCloud(ownerId) {
  const data = await window.supabaseApp.loadPersonalFinance(ownerId);
  if (cloudUser?.id !== ownerId || financeCloudUserId !== ownerId) return;
  applyPersonalFinanceCloudData(data);
  financeCloudReady = true;
  renderFinanceSettings();
  renderPersonalFinance();
  if (!["overview", "settings", "new-expense", "new-income"].includes(activeFinanceView)) {
    const query = byId("finance-route-view").querySelector("[data-finance-route-search]")?.value || "";
    renderFinanceRoutePage(activeFinanceView, query);
  }
}

async function setPersonalFinanceUser(user) {
  if (!user) {
    financeCloudUserId = null;
    financeCloudReady = false;
    personalFinanceTransactions = loadPersonalFinanceTransactions();
    personalFinanceCategories = loadPersonalFinanceCategories();
    personalFinanceAccounts = loadPersonalFinanceAccounts();
    const guestExtras = loadPersonalFinanceExtras();
    personalFinanceDebts = guestExtras.debts;
    personalFinanceInstallments = guestExtras.installments;
    personalFinanceDebtPayments = guestExtras.payments;
    personalFinanceBudgets = guestExtras.budgets;
    personalFinanceGoals = guestExtras.goals;
    personalFinanceGoalContributions = guestExtras.contributions;
    if (!personalFinanceAccounts.length) personalFinanceAccounts = [{ id: createFinanceItemId(), name: "Carteira", accountType: "cash", openingBalanceCents: 0, archived: false, includeInTotal: true }];
    for (const transaction of personalFinanceTransactions) {
      if (!transaction.accountId && transaction.type !== "transfer") transaction.accountId = personalFinanceAccounts.find((account) => !account.archived)?.id || null;
    }
    setFinanceStorageNote("Seus lançamentos ficam salvos neste dispositivo.", "local");
    try { await ensureFinanceRecurringOccurrences(); } catch (error) { console.warn("Não foi possível atualizar a recorrência local de Finanças.", error); }
    renderFinanceSettings();
    renderPersonalFinance();
    return;
  }

  financeCloudUserId = user.id;
  financeCloudReady = false;
  personalFinanceTransactions = [];
  personalFinanceCategories = [];
  personalFinanceAccounts = [];
  personalFinanceDebts = [];
  personalFinanceInstallments = [];
  personalFinanceDebtPayments = [];
  personalFinanceBudgets = [];
  personalFinanceGoals = [];
  personalFinanceGoalContributions = [];
  setFinanceStorageNote("Carregando os dados financeiros da sua contaâ¦", "loading");
  renderFinanceSettings();
  renderPersonalFinance();

  try {
    const data = await window.supabaseApp.loadPersonalFinance(user.id);
    let accountRows = data.accounts;
    if (!accountRows.length) {
      accountRows = [await window.supabaseApp.insertPersonalFinanceRow("finance_accounts", {
        owner_id: user.id, name: "Carteira", account_type: "cash", opening_balance_cents: 0
      })];
    }
    let categoryRows = data.categories;
    if (!categoryRows.length) {
      const defaults = createDefaultFinanceCategories();
      const inserted = await Promise.all(defaults.map((category) => window.supabaseApp.insertPersonalFinanceRow("finance_categories", {
        owner_id: user.id, name: category.name, category_type: category.categoryType
      })));
      categoryRows = inserted;
    }
    applyPersonalFinanceCloudData(data, accountRows, categoryRows);
    financeCloudReady = true;
    await ensureFinanceRecurringOccurrences();
    setFinanceStorageNote("Sincronizado com sua conta Supabase. Seus dados ficam separados por usuário.", "cloud");
    renderFinanceSettings();
    renderPersonalFinance();
  } catch (error) {
    console.error("Não foi possível carregar Finanças do Supabase.", error);
    personalFinanceTransactions = [];
    personalFinanceCategories = [];
    personalFinanceAccounts = [];
    const schemaMissing = error?.code === "PGRST205" || /does not exist|schema cache|Could not find the table/i.test(error?.message || "");
    setFinanceStorageNote(schemaMissing
      ? "As tabelas de Finanças ainda não estão no Supabase. Execute as migrações listadas no SUPABASE.md."
      : "Não foi possível carregar seus dados do Supabase. Confira a conexão e tente novamente.", "error");
    renderFinanceSettings();
    renderPersonalFinance();
  }
}

function formatNumber(number) { return new Intl.NumberFormat("pt-BR").format(number); }
const STUDY_XP_PER_LEVEL = 100;
function studyLevel(points) {
  const safePoints = Number.isSafeInteger(points) && points >= 0 ? points : 0;
  const level = Math.floor(safePoints / STUDY_XP_PER_LEVEL) + 1;
  const xpInLevel = safePoints % STUDY_XP_PER_LEVEL;
  return { level, xpInLevel, xpToNextLevel: STUDY_XP_PER_LEVEL - xpInLevel, xpPerLevel: STUDY_XP_PER_LEVEL, totalPoints: safePoints };
}
// Fase 3 — Bem-estar: tudo local, só neste dispositivo.
// Chave única de armazenamento: meus-estudos-bemestar-v1. Nenhum dado daqui
// vai para o Supabase, para study_progress.achievements, para a exportação
// de Finanças ou para o Realtime. Não há migração nem tabela nova.
const bemestarStorageKey = "meus-estudos-bemestar-v1";
const BEMESTAR_TRIGGER_TAGS = ["estresse", "tédio", "noite", "festa", "briga", "solidão", "cansaço", "celular"];
// Fase 6 — saúde leve: tarefas diárias pequenas (3 por dia, sempre as
// mesmas naquele dia e girando nos outros) e frases curtas de motivação.
// As frases são originais, escritas para o app — nada de copiar trechos
// longos de literatura de AA; o livro e as reflexões ficam no link oficial.
const BEMESTAR_DAILY_TASK_POOL = [
  { id: "aa-reading", icon: "📖", title: "Ler uma página do livro de AA", detail: "Uma página só, no seu ritmo." },
  { id: "breathe-1min", icon: "🫁", title: "Respirar por 1 minuto", detail: "Inspire 4 s, expire 8 s. Uma vez só já vale." },
  { id: "note-trigger", icon: "✏️", title: "Anotar 1 gatilho", detail: "O que deu vontade, onde e como você se sentiu." },
  { id: "drink-water", icon: "💧", title: "Beber um copo de água", detail: "Antes de qualquer decisão, um copo de água." },
  { id: "walk-10min", icon: "🚶", title: "Caminhar 10 minutos", detail: "Devagar, sem meta de distância." },
  { id: "sun-10min", icon: "☀️", title: "Sol por 10 minutos", detail: "Na primeira hora do dia, se der." },
  { id: "phone-free-10min", icon: "📵", title: "10 minutos sem celular", detail: "Deixe longe e respire." },
  { id: "write-one-line", icon: "📝", title: "Escrever uma linha sobre hoje", detail: "Uma frase no check-in já basta." },
  { id: "talk-someone", icon: "💬", title: "Falar com alguém de confiança", detail: "Uma mensagem curta já conta." }
];
const BEMESTAR_MOTIVATION_LINES = [
  "Beber não traz felicidade. Pare sempre — um dia de cada vez.",
  "A vontade passa como uma onda. Respire e espere ela passar.",
  "Você não precisa resolver a semana. Só este momento.",
  "Um dia sem beber já é uma vitória. Conte ele.",
  "Quando a vontade apertar, mude de lugar, beba água e respire.",
  "Você já passou por vontades antes. Essa também passa.",
  "Cuidar da mente é um passo pequeno por vez, sem pressa.",
  "Beber não resolve o estresse. Respirar ajuda a atravessar.",
  "Hoje você escolhe por você. Amanhã, de novo, se quiser.",
  "Fome, raiva, solidão e cansaço pedem cuidado — não bebida.",
  "Um passo pequeno hoje vale mais que um plano perfeito amanhã.",
  "Você não está sozinho nisso. Pedir ajuda também é força."
];
let bemestarData = loadBemestarData();
let bemestarBreathingTimer;
let bemestarBreathingRemainingSeconds = 0;
let bemestarBreathingPhaseIndex = 0;
let bemestarBreathingPhaseSeconds = 0;
let bemestarFocusTimer;
let bemestarFocusRemainingSeconds = 1500;
let bemestarFocusElapsedSeconds = 0;
let bemestarUrgeTimer;
let bemestarUrgeRemainingSeconds = 0;
let bemestarUrgeMinute = 0;
let bemestarUrgeIntensities = [];
let bemestarGroundingStep = 0;
let bemestarStudyElapsedSeconds = 0;
let bemestarBreakDismissed = false;
function initialBemestarData() {
  return { version: 1, checkins: [], triggers: [], alcohol: [], intimacy: [], routines: {}, reviews: [], focusSessions: [], urges: [], healthyActivities: [], impulsiveOpens: [], alcoholGoal: 0, quickCheckins: [], dailyTasks: {} };
}
function normalizeBemestarData(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return initialBemestarData();
  const isDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const clampInt = (number, min, max) => Number.isSafeInteger(number) ? Math.min(max, Math.max(min, number)) : null;
  const cleanText = (text, max) => typeof text === "string" ? text.slice(0, max) : "";
  const cleanId = (item) => typeof item.id === "string" ? item.id.slice(0, 80) : "";
  const cleanList = (list, clean) => Array.isArray(list) ? list.filter((item) => item && typeof item === "object").map(clean).filter(Boolean) : [];
  const cleanRoutines = () => {
    const routines = value.routines && typeof value.routines === "object" && !Array.isArray(value.routines) ? value.routines : {};
    return Object.fromEntries(Object.entries(routines).filter(([date, day]) => isDate(date) && day && typeof day === "object").map(([date, day]) => [date, Object.fromEntries(Object.entries(day).filter(([, done]) => typeof done === "boolean"))]));
  };
  return {
    version: 1,
    checkins: cleanList(value.checkins, (item) => {
      if (!isDate(item.date)) return null;
      return { date: item.date, mood: clampInt(item.mood, 1, 5) ?? 3, energy: clampInt(item.energy, 1, 5) ?? 3, stress: clampInt(item.stress, 1, 5) ?? 3, sleepHours: typeof item.sleepHours === "number" && item.sleepHours >= 0 && item.sleepHours <= 14 ? item.sleepHours : null, sleepQuality: clampInt(item.sleepQuality, 1, 5), note: cleanText(item.note, 280) };
    }),
    triggers: cleanList(value.triggers, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, time: typeof item.time === "string" && /^\d{2}:\d{2}$/.test(item.time) ? item.time : "", what: cleanText(item.what, 140), where: cleanText(item.where, 80), feeling: cleanText(item.feeling, 60), tag: BEMESTAR_TRIGGER_TAGS.includes(item.tag) ? item.tag : "estresse", urge: clampInt(item.urge, 0, 10) ?? 0, wanted: cleanText(item.wanted, 80), instead: cleanText(item.instead, 80) };
    }),
    alcohol: cleanList(value.alcohol, (item) => {
      if (!isDate(item.date) || !Number.isSafeInteger(item.doses) || item.doses < 1) return null;
      return { id: cleanId(item), date: item.date, doses: Math.min(30, item.doses), type: ["cerveja", "vinho", "destilado"].includes(item.type) ? item.type : "cerveja", context: cleanText(item.context, 40) || "outro", sleepAfter: ["bem", "mal", "acordei"].includes(item.sleepAfter) ? item.sleepAfter : "" };
    }),
    intimacy: cleanList(value.intimacy, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, context: ["sozinho", "acompanhado", "tédio", "estresse", "conexão"].includes(item.context) ? item.context : "sozinho", choice: item.choice === "impulso" ? "impulso" : "escolha", after: ["calmo", "culpado", "energizado", "vazio", "conectado"].includes(item.after) ? item.after : "calmo" };
    }),
    routines: cleanRoutines(),
    reviews: cleanList(value.reviews, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, wins: cleanText(item.wins, 400), learned: cleanText(item.learned, 400), next: cleanText(item.next, 140), energy: clampInt(item.energy, 1, 5) ?? 3 };
    }),
    focusSessions: cleanList(value.focusSessions, (item) => {
      if (!isDate(item.date) || !Number.isSafeInteger(item.minutes) || item.minutes < 1) return null;
      return { id: cleanId(item), date: item.date, minutes: Math.min(180, item.minutes), completed: item.completed === true };
    }),
    urges: cleanList(value.urges, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, outcome: ["passed", "diminished", "acted"].includes(item.outcome) ? item.outcome : "diminished", intensities: Array.isArray(item.intensities) ? item.intensities.filter((intensity) => Number.isSafeInteger(intensity) && intensity >= 0 && intensity <= 10) : [] };
    }),
    healthyActivities: cleanList(value.healthyActivities, (item) => {
      if (!isDate(item.date) || typeof item.activity !== "string" || !item.activity.trim()) return null;
      return { id: cleanId(item), date: item.date, activity: item.activity.slice(0, 60), swapped: item.swapped === true };
    }),
    impulsiveOpens: cleanList(value.impulsiveOpens, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, at: typeof item.at === "string" ? item.at.slice(0, 40) : "" };
    }),
    // Fase 5 — check-in rápido: só humor, gatilho e álcool do dia, sem doses
    // nem texto. Não alimenta os gráficos do check-in completo nem o
    // equilíbrio cortisol × dopamina; fica só como registro rápido do dia.
    quickCheckins: cleanList(value.quickCheckins, (item) => {
      if (!isDate(item.date)) return null;
      const mood = clampInt(item.mood, 1, 5);
      const trigger = BEMESTAR_TRIGGER_TAGS.includes(item.trigger) ? item.trigger : null;
      const alcohol = item.alcohol === "sim" || item.alcohol === "não" ? item.alcohol : null;
      if (mood === null && trigger === null && alcohol === null) return null;
      return { date: item.date, mood, trigger, alcohol };
    }),
    // Fase 6 — tarefas diárias: mapa data → ids de tarefas concluídas.
    // Só entram ids conhecidos do pool; datas inválidas e lixo são descartados.
    dailyTasks: (() => {
      const raw = value.dailyTasks && typeof value.dailyTasks === "object" && !Array.isArray(value.dailyTasks) ? value.dailyTasks : {};
      const known = new Set(BEMESTAR_DAILY_TASK_POOL.map((task) => task.id));
      return Object.fromEntries(Object.entries(raw)
        .filter(([date, done]) => isDate(date) && Array.isArray(done))
        .map(([date, done]) => [date, [...new Set(done.filter((id) => typeof id === "string" && known.has(id)))]]));
    })(),
    alcoholGoal: clampInt(value.alcoholGoal, 0, 30) ?? 0
  };
}
// Agregador de padrões de gatilhos (função pura): conta por etiqueta e por
// hora, e devolve a etiqueta mais frequente e a hora mais difícil.
function aggregateBemestarTriggers(triggers) {
  const list = Array.isArray(triggers) ? triggers : [];
  const tagCounts = {};
  const hourCounts = {};
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    if (typeof item.tag === "string" && item.tag) tagCounts[item.tag] = (tagCounts[item.tag] || 0) + 1;
    const hour = typeof item.time === "string" ? Number(item.time.slice(0, 2)) : NaN;
    if (Number.isInteger(hour) && hour >= 0 && hour < 24) hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  }
  const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const hardestHour = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  return { total: list.filter((item) => item && typeof item === "object").length, tagCounts, topTag, hourCounts, hardestHour: hardestHour === undefined ? null : Number(hardestHour) };
}
// Equilíbrio cortisol × dopamina como GUIA de acompanhamento (função pura).
// Não é medida médica, exame ou diagnóstico: um escore 0–100 calculado só
// a partir do que foi registrado — sobe com hábitos saudáveis e cai com
// estressores. `today` é "YYYY-MM-DD" (America/Sao_Paulo).
function computeBemestarBalance(input, today) {
  const data = input && typeof input === "object" ? input : {};
  const checkins = Array.isArray(data.checkins) ? data.checkins : [];
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const round1 = (value) => value === null ? null : Math.round(value * 10) / 10;
  const numbers = (items, key) => items.map((item) => item[key]).filter((value) => Number.isFinite(value));
  const avgMood = round1(average(numbers(checkins, "mood")));
  const avgEnergy = round1(average(numbers(checkins, "energy")));
  const avgStress = round1(average(numbers(checkins, "stress")));
  const avgSleepHours = round1(average(numbers(checkins, "sleepHours")));
  const avgSleepQuality = round1(average(numbers(checkins, "sleepQuality")));
  const day = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : "";
  const startKey = day ? new Date(new Date(`${day}T12:00:00Z`).getTime() - 6 * 86400000).toISOString().slice(0, 10) : "";
  const inLast7Days = (date) => typeof date === "string" && Boolean(startKey) && date >= startKey && date <= day;
  const recent = (list) => (Array.isArray(list) ? list : []).filter((item) => item && typeof item === "object" && inLast7Days(item.date));
  const recentAlcohol = recent(data.alcohol);
  const alcoholDoses7d = recentAlcohol.reduce((sum, item) => sum + (Number.isSafeInteger(item.doses) ? item.doses : 0), 0);
  const alcoholFreeDays7d = day ? Math.max(0, 7 - new Set(recentAlcohol.map((item) => item.date)).size) : 0;
  const focusMinutes7d = recent(data.focusSessions).reduce((sum, item) => sum + (Number.isSafeInteger(item.minutes) ? item.minutes : 0), 0);
  const healthyCount7d = recent(data.healthyActivities).length;
  const impulsiveOpens7d = recent(data.impulsiveOpens).length;
  const strongUrges7d = recent(data.triggers).filter((item) => Number.isSafeInteger(item.urge) && item.urge >= 7).length;
  let balanceScore = 50;
  balanceScore += Math.min(20, healthyCount7d * 2);
  balanceScore += Math.min(10, Math.floor(focusMinutes7d / 10));
  if (avgSleepHours !== null && avgSleepHours >= 7) balanceScore += 5;
  if (avgMood !== null && avgMood >= 4) balanceScore += 5;
  balanceScore -= Math.min(21, alcoholDoses7d * 3);
  balanceScore -= Math.min(20, strongUrges7d * 2);
  balanceScore -= Math.min(10, impulsiveOpens7d);
  balanceScore = Math.max(0, Math.min(100, balanceScore));
  const balanceLabel = balanceScore >= 70 ? "Em equilíbrio" : balanceScore >= 45 ? "Oscilando — um passo de cada vez" : "Dia pesado — vá com calma";
  return { avgMood, avgEnergy, avgStress, avgSleepHours, avgSleepQuality, checkinCount: checkins.length, alcoholDoses7d, alcoholFreeDays7d, focusMinutes7d, healthyCount7d, impulsiveOpens7d, strongUrges7d, balanceScore, balanceLabel };
}
// Fase 6 — saúde leve: lógica pura das tarefas diárias, do resumo filtrado
// e das frases de motivação. Nada aqui toca em pontos, rede ou Supabase.
function bemestarDayNumber(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000);
}
// As 3 tarefas do dia: determinísticas pela data — as mesmas o dia todo,
// girando no pool a cada dia, sem repetir dentro do dia.
function dailyTasksFor(date) {
  const dayNumber = bemestarDayNumber(date);
  if (dayNumber === null) return [];
  const start = ((dayNumber % BEMESTAR_DAILY_TASK_POOL.length) + BEMESTAR_DAILY_TASK_POOL.length) % BEMESTAR_DAILY_TASK_POOL.length;
  return [0, 1, 2].map((offset) => BEMESTAR_DAILY_TASK_POOL[(start + offset) % BEMESTAR_DAILY_TASK_POOL.length]);
}
// A frase do dia: determinística pela data. nextMotivationIndex avança uma
// posição e nunca devolve a mesma frase em seguida.
function motivationForDay(date) {
  const dayNumber = bemestarDayNumber(date);
  if (dayNumber === null) return { index: 0, text: BEMESTAR_MOTIVATION_LINES[0] };
  const index = ((dayNumber % BEMESTAR_MOTIVATION_LINES.length) + BEMESTAR_MOTIVATION_LINES.length) % BEMESTAR_MOTIVATION_LINES.length;
  return { index, text: BEMESTAR_MOTIVATION_LINES[index] };
}
function motivationNextIndex(index) {
  if (!Number.isSafeInteger(index)) return 0;
  return (((index + 1) % BEMESTAR_MOTIVATION_LINES.length) + BEMESTAR_MOTIVATION_LINES.length) % BEMESTAR_MOTIVATION_LINES.length;
}
// Fase 7 — bom dia no Telegram: dicas curtas que giram por dia. São textos
// genéricos escritos para o app, não conselhos médicos nem financeiros
// personalizados. A rotação é determinística pela data: o índice avança 1
// por dia, então o dia seguinte nunca repete a mesma dica.
const MORNING_STUDY_TIPS = [
  "Responda 5 questões antes do almoço — pouco e todo dia vale mais que muito de uma vez.",
  "Revise 1 questão que você errou ontem antes de começar as novas.",
  "Estude 25 minutos com o cronômetro e descanse 5. Repita só se der vontade.",
  "Hoje, foque na matéria que você mais erra — ela é a que mais rende ponto.",
  "Leia o enunciado duas vezes antes de olhar as alternativas.",
  "Use os flashcards para revisar: errar no treino é aprender de graça.",
  "Termine o dia com 3 questões de Português ou Matemática — valem 4 pontos cada."
];
const MORNING_FINANCE_TIPS = [
  "Anote hoje cada gasto no Finanças — o que não é anotado, some sem avisar.",
  "Antes de gastar, pergunte: isso é necessidade ou vontade do momento?",
  "Confira as contas a pagar de hoje e quite a mais urgente primeiro.",
  "Guarde um valor pequeno hoje, mesmo que seja pouco — o hábito vale mais que o valor.",
  "Compare o gasto do mês com o do mês passado antes de qualquer compra.",
  "Cancele um gasto que você não usa mais — dinheiro parado é dinheiro perdido.",
  "Separe o dinheiro do carro: combustível e manutenção não podem pegar você de surpresa."
];
// Mensagem de bom dia para o Telegram (função pura). Reusa as tarefas do
// dia e a frase de motivação da Fase 6 e as dicas que giram acima. `data` é
// opcional e só aceita totais de Finanças ({ finance: { incomeCents,
// expenseCents, balanceCents } }) — nunca valores de humor, álcool,
// intimidade ou qualquer registro de Bem-estar: nada disso sai do aparelho.
function morningTelegramMessage(date, data) {
  const dayNumber = bemestarDayNumber(date);
  const safeDate = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
  const dayLabel = safeDate ? safeDate.slice(8, 10) + "/" + safeDate.slice(5, 7) : "hoje";
  const weekdayNames = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const weekday = dayNumber === null ? "" : weekdayNames[new Date(`${safeDate}T12:00:00Z`).getUTCDay()];
  const tasks = dailyTasksFor(safeDate);
  const motivation = motivationForDay(safeDate).text;
  const pick = (list) => dayNumber === null ? list[0] : list[((dayNumber % list.length) + list.length) % list.length];
  const studyTip = pick(MORNING_STUDY_TIPS);
  const financeTip = pick(MORNING_FINANCE_TIPS);
  const finance = data && typeof data === "object" && data.finance && typeof data.finance === "object" ? data.finance : null;
  const hasFinance = finance !== null && (Number.isSafeInteger(finance.incomeCents) || Number.isSafeInteger(finance.expenseCents));
  const brl = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number.isSafeInteger(cents) ? cents : 0) / 100);
  const lines = ["🌅 Bom dia" + (weekday ? `, ${weekday} ${dayLabel}` : "") + "! Aqui vai o seu dia em um olhar:", "💚 " + motivation, "✅ Tarefas de hoje:"];
  for (const task of tasks) lines.push(`• ${task.icon} ${task.title}`);
  lines.push("📚 Estudos: " + studyTip);
  if (hasFinance) lines.push("💰 Finanças: " + financeTip + ` Mês: saldo ${brl(finance.balanceCents)} · despesas ${brl(finance.expenseCents)}.`);
  else lines.push("💰 Finanças: " + financeTip);
  const tribunalReminder = tribunalAlcoholLawReminder(safeDate);
  if (tribunalReminder) lines.push(tribunalReminder);
  const hearingLine = tribunalHearingTodayLine(safeDate, data && typeof data === "object" && Array.isArray(data.hearings) ? data.hearings : []);
  if (hearingLine) lines.push(hearingLine);
  const hearingDecision = tribunalHearingDecisionLine(safeDate, data && typeof data === "object" && Array.isArray(data.hearings) ? data.hearings : []);
  if (hearingDecision) lines.push(hearingDecision);
  lines.push("🌿 Abra o Meus Estudos e marque as tarefas: https://maviael918.github.io/Meus-Estudos/");
  return lines.join("\n");
}
// Toque de inatividade no Telegram (Fase 8, função pura). Decide se vale
// mandar o toque e monta o texto. Regras: mais de 2 horas sem abrir o
// sistema, só entre 7h e 21h (America/Sao_Paulo) e no máximo um toque até
// o usuário abrir o sistema de novo (lastNudgeAt depois da última abertura
// bloqueia). O texto é curto e leve, sem cobrança: nada de ponto perdido
// e nenhuma palavra de culpa. Nunca recebe dados de Bem-estar.
const ACTIVITY_HEARTBEAT_STORAGE_KEY = "meus-estudos-atividade-v1";
const ACTIVITY_HEARTBEAT_REMOTE_KEY = "meus-estudos-atividade-remoto-v1";
const ACTIVITY_HEARTBEAT_REMOTE_MIN_MS = 15 * 60 * 1000;
const ACTIVITY_NUDGE_AFTER_MS = 2 * 60 * 60 * 1000;
function recifeHour(date) {
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour");
  return hour ? Number(hour.value) : NaN;
}
function shouldNudge(lastOpenedAt, now, lastNudgeAt) {
  const opened = Date.parse(lastOpenedAt);
  const current = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(opened) || !Number.isFinite(current)) return false;
  if (current - opened <= ACTIVITY_NUDGE_AFTER_MS) return false;
  const hour = recifeHour(new Date(current));
  if (!Number.isFinite(hour) || hour < 7 || hour >= 21) return false;
  const nudged = Date.parse(lastNudgeAt);
  if (Number.isFinite(nudged) && nudged >= opened) return false;
  return true;
}
function nudgeTelegramMessage() {
  return "Oi! Faz mais de 2 horas que você não abre o Meus Estudos. Que tal uma passadinha rápida? Suas tarefas de hoje estão te esperando. 🌿 https://maviael918.github.io/Meus-Estudos/";
}
// Registra a abertura do app: sempre no aparelho (localStorage) e, quando
// o usuário está logado, no Supabase (só o carimbo de hora, via RPC) no
// máximo a cada 15 minutos. Sem login ou sem rede, o registro local segue
// funcionando e o app não quebra: erros de rede são só registrados.
function recordAppActivity(now) {
  const at = now instanceof Date ? now : new Date();
  try { localStorage.setItem(ACTIVITY_HEARTBEAT_STORAGE_KEY, at.toISOString()); } catch (error) { return false; }
  if (!cloudUser || typeof window.supabaseApp?.recordAppActivity !== "function") return true;
  const lastRemote = Date.parse(localStorage.getItem(ACTIVITY_HEARTBEAT_REMOTE_KEY) || "") || appActivityRemoteSyncAt;
  if (at.getTime() - lastRemote < ACTIVITY_HEARTBEAT_REMOTE_MIN_MS) return true;
  appActivityRemoteSyncAt = at.getTime();
  try { localStorage.setItem(ACTIVITY_HEARTBEAT_REMOTE_KEY, at.toISOString()); } catch (error) { /* Segue sem o registro remoto. */ }
  window.supabaseApp.recordAppActivity().catch((error) => {
    console.error("Não foi possível registrar a atividade no Supabase.", error);
  });
  return true;
}
// Fase 9 — Tribunal: o juiz fictício que aplica as suas próprias leis.
// Fase 12 — o Tribunal sincroniza pelo Supabase (tabela tribunal_sync),
// para o celular e o PC mostrarem as mesmas leis, casos e precedentes.
// Sem login, sem conexão ou sem a migração aplicada, tudo continua local
// na chave meus-estudos-tribunal-v1 e nada se perde. Nenhum veredito move
// dinheiro nem cria registro de Finanças, e nenhum dado de Bem-estar vai
// para o Supabase. O juiz não negocia na hora da vontade: ele só aplica
// o que já está escrito.
const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1";
const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool-zero-1ano";
const TRIBUNAL_LAW_CHANGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const TRIBUNAL_CORRECTIVE_MEASURES = [
  { id: "tarefas-3-dias", title: "3 dias seguidos de tarefas de saúde", detail: "Marque as 3 tarefas do dia em Bem-estar por 3 dias seguidos." },
  { id: "reuniao-aa", title: "Ir a uma reunião do AA", detail: "Participe de uma reunião de Alcoólicos Anônimos e anote o que ouviu." },
  { id: "ligar-confianca", title: "Ligar para alguém de confiança", detail: "Conte o que aconteceu para alguém de confiança e peça apoio." }
];
function tribunalDefaultLaws() {
  return [{
    id: TRIBUNAL_ALCOHOL_LAW_ID,
    title: "Lei do álcool zero",
    text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano.",
    reason: "Alto índice de descontrole com álcool.",
    startDate: "2026-12-07",
    endDate: "2027-12-07",
    status: "ativa",
    pendingChange: null
  }];
}
function tribunalFormatDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}
function tribunalLawStatus(law, today) {
  if (!law || typeof law !== "object" || typeof today !== "string") return "expirada";
  if (today < law.startDate) return "futura";
  if (today > law.endDate) return "expirada";
  return "ativa";
}
function tribunalAlcoholLawReminder(date) {
  const law = tribunalDefaultLaws()[0];
  if (tribunalLawStatus(law, date) !== "ativa") return "";
  return `⚖️ O tribunal lembra: lei do álcool zero valendo até ${tribunalFormatDate(law.endDate)}.`;
}
function tribunalJudgeCase(input, context) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const amountCents = Number.isSafeInteger(safe.amountCents) && safe.amountCents >= 0 ? safe.amountCents : null;
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const brl = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
  if (type === "alcool") {
    const law = laws.find((item) => item.id === TRIBUNAL_ALCOHOL_LAW_ID);
    if (law && tribunalLawStatus(law, today) === "ativa") {
      return { verdict: "negado", lawId: law.id, reason: `Negado pela ${law.title}: ${law.text} A lei vale até ${tribunalFormatDate(law.endDate)} — nem para degustar.` };
    }
    return { verdict: "condicoes", lawId: null, reason: "A lei do álcool zero já venceu. Antes de decidir, reflita: o que mudou desde que ela foi criada? Se a vontade for forte, fale com alguém de confiança primeiro." };
  }
  if (type === "carro") {
    const budget = Number.isSafeInteger(ctx.carMonthlyBudgetCents) && ctx.carMonthlyBudgetCents > 0 ? ctx.carMonthlyBudgetCents : null;
    const spent = Number.isSafeInteger(ctx.carMonthSpentCents) && ctx.carMonthSpentCents >= 0 ? ctx.carMonthSpentCents : null;
    if (budget === null || spent === null || amountCents === null) {
      return { verdict: "condicoes", lawId: null, reason: "Permitido com condições — confirme o valor em Finanças e a cota do mês antes de fechar a compra." };
    }
    if (spent + amountCents > budget) {
      return { verdict: "negado", lawId: null, reason: `Negado: a compra de ${brl(amountCents)} deixaria o gasto do carro em ${brl(spent + amountCents)}, acima da cota mensal de ${brl(budget)}. Restam ${brl(Math.max(0, budget - spent))} neste mês.` };
    }
    return { verdict: "permitido", lawId: null, reason: `Permitido: a compra de ${brl(amountCents)} cabe na cota do carro — restariam ${brl(budget - spent - amountCents)} neste mês. Anote o gasto em Finanças depois de comprar.` };
  }
  const questions = {
    financas: "Antes de decidir: esse gasto é necessidade ou vontade do momento? Ele cabe no saldo do mês?",
    saude: "Antes de decidir: isso te aproxima ou te afasta do controle que você quer? O que você faria no lugar disso?",
    outro: "Antes de decidir: o que você ganha com isso hoje e o que isso pode custar amanhã?"
  };
  return { verdict: "condicoes", lawId: null, reason: `Permitido com condições — ${questions[type] || questions.outro} Se a resposta for clara, siga; se ficar em dúvida, espere um dia.` };
}
// Fase 11 — Banco de causas do juiz: uma base de conhecimento local com
// dezenas de entradas semeadas (bebidas, finanças, estudos). Cada entrada
// tem palavras-chave, a lei/regra aplicável, a análise e o veredito. O juiz
// também aprende: todo caso julgado vira precedente e passa a influenciar
// as próximas perguntas parecidas. Tudo local, sem Supabase.
const TRIBUNAL_CAUSES = [
  { id: "vinho-tempero", area: "bebidas", keywords: ["vinho", "tempero", "temperar", "cozinhar", "culinaria", "molho", "receita", "assar", "marinar"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: a lei vale para qualquer bebida alcoólica, inclusive vinho para cozinhar e só para degustar — o álcool não some todo no cozimento e o gosto pode reacender a vontade.", suggestion: "Use suco de uva, vinagre, caldo de carne ou de legumes no lugar do vinho." },
  { id: "beber-festa", area: "bebidas", keywords: ["festa", "cerveja", "brinde", "gole", "dose", "churrasco", "bar", "balada", "aniversario", "comemorar", "beber", "bebida", "so um", "so uma", "um copo"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: nem um gole, nem um brinde. A lei vale até 07/12/2027 e não abre exceção para festa.", suggestion: "Leve sua própria bebida sem álcool e combine com alguém de confiança antes de ir." },
  { id: "destilado", area: "bebidas", keywords: ["vodka", "whisky", "uisque", "cachaca", "gin", "tequila", "destilado", "pinga", "conhaque", "licor"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: qualquer bebida alcoólica está proibida, inclusive destilados — não importa a dose.", suggestion: "Se a vontade apertar, respire 1 minuto, abra o Bem-estar e ligue para alguém de confiança." },
  { id: "beber-ansiedade", area: "bebidas", keywords: ["ansiedade", "ansioso", "triste", "nervoso", "estresse", "estressado", "relaxar", "beber sozinho", "esquecer"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: beber para aliviar ansiedade, tristeza ou estresse não resolve — só adia e piora. A lei existe justamente para esses momentos.", suggestion: "Faça a respiração de 1 minuto em Bem-estar ou ligue para alguém de confiança agora." },
  { id: "remedio-alcool", area: "bebidas", keywords: ["remedio", "xarope", "tintura", "medicamento", "alcool no remedio"], verdict: "condicoes", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Permitido com condições — só se for prescrição médica e não houver versão sem álcool. Pergunte ao médico ou ao farmacêutico antes de tomar.", suggestion: "Nunca use remédio como desculpa para beber: se a vontade aparecer, fale com um profissional." },
  { id: "cerveja-sem-alcool", area: "bebidas", keywords: ["cerveja sem alcool", "zero alcool", "cerveja 0", "sem alcool"], verdict: "condicoes", lawId: null, reason: "A cerveja sem álcool não é bebida alcoólica, então a lei não a proíbe. Mas atenção: o gosto e o ritual podem ser gatilho — se for gatilho para você, trate como negado e não compre.", suggestion: "Se notar a vontade crescendo, pare e faça o check-in rápido em Bem-estar." },
  { id: "coquetel-sem-alcool", area: "bebidas", keywords: ["mocktail", "coquetel sem alcool", "drink sem alcool", "caipirinha sem alcool"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: coquetel sem álcool não é bebida alcoólica, mas vale o mesmo cuidado da cerveja sem álcool — se o ritual virar gatilho, pare.", suggestion: "Prefira preparar em casa, com ingredientes que você conhece." },
  { id: "bebida-religiosa", area: "bebidas", keywords: ["missa", "comunhao", "religioso", "ritual", "igreja", "vinho da missa"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: a lei cobre qualquer álcool, inclusive em celebração religiosa. A fé não precisa do vinho.", suggestion: "Converse com o padre ou pastor sobre o substituto usado na celebração." },
  { id: "ganhar-bebida", area: "bebidas", keywords: ["ganhar bebida", "presente", "garrafa de presente", "me deram bebida"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: não aceite nem guarde bebida em casa — a lei vale também para o que entra em casa.", suggestion: "Devolva ou repasse para outra pessoa na hora, sem levar para casa." },
  { id: "prato-com-vinho", area: "bebidas", keywords: ["restaurante", "prato com vinho", "risoto", "fondue"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei do álcool zero: prato com vinho é álcool do mesmo jeito, mesmo que seja pouco e na comida.", suggestion: "Peça o prato sem o vinho ou escolha outra opção do cardápio." },
  { id: "carro-cota", area: "financas", keywords: ["carro", "pneu", "peca", "oficina", "manutencao", "revisao", "trocar", "oleo", "freio", "bateria"], verdict: "dinamico", lawId: null, reason: "", suggestion: "" },
  { id: "carro-parcelado", area: "financas", keywords: ["parcelar", "parcela", "financiamento", "financiar", "carro parcelado", "prestacao"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: parcelar compromete os próximos meses — só vale se a parcela couber na cota do carro por pelo menos 3 meses seguidos.", suggestion: "Leve ao tribunal como caso com o valor da parcela para o juiz conferir a cota." },
  { id: "divida", area: "financas", keywords: ["divida", "dever", "emprestimo", "agiota", "cartao atrasado", "nome sujo", "juros"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: antes de qualquer gasto novo, a prioridade é a dívida — quite ou negocie primeiro, nem que seja um pouco por mês.", suggestion: "Leve ao tribunal como caso com o valor e o prazo da dívida." },
  { id: "gasto-impulso", area: "financas", keywords: ["impulso", "promocao", "oferta", "liquidacao", "sem precisar", "vontade do momento", "comprar por comprar"], verdict: "condicoes", lawId: null, reason: "Permitido com condições — regra das 24h: espere um dia antes de comprar por impulso. Se amanhã ainda fizer sentido, leve ao tribunal.", suggestion: "Anote o que quer comprar e o preço; se esquecer até amanhã, não precisava." },
  { id: "reserva", area: "financas", keywords: ["reserva", "emergencia", "poupanca", "guardar dinheiro", "fundo"], verdict: "permitido", lawId: null, reason: "Permitido: guardar para a reserva é uma das melhores decisões — proteja esse dinheiro como se fosse uma conta a pagar.", suggestion: "Separe a reserva assim que o dinheiro entrar, antes de gastar com o resto." },
  { id: "lazer", area: "financas", keywords: ["lazer", "cinema", "show", "passeio", "viagem"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: cabe no mês e não há dívida pendente nem conta atrasada? Então aproveite sem culpa.", suggestion: "Defina um teto para o lazer do mês antes de sair." },
  { id: "emprestar", area: "financas", keywords: ["emprestar", "fiador", "avalista", "emprestar dinheiro"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: só empreste o que não vai fazer falta nas suas contas, com valor e prazo combinados por escrito.", suggestion: "Se o valor apertar o mês, a resposta é não — sem culpa." },
  { id: "vender-carro", area: "financas", keywords: ["vender o carro", "vender carro"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: antes de vender, avalie o valor de mercado, o quanto você depende do carro e o que faria com o dinheiro.", suggestion: "Pesquise o preço em 3 lugares antes de fechar qualquer negócio." },
  { id: "seguro-carro", area: "financas", keywords: ["seguro", "seguro do carro", "protecao veicular"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: compare o valor mensal com a cota do carro e veja se cabe sem apertar o mês.", suggestion: "Peça 3 orçamentos antes de contratar." },
  { id: "material-estudo", area: "estudos", keywords: ["apostila", "livro", "material", "caderno", "material de estudo"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: se couber no orçamento do mês, o material de estudo é investimento — mas confira antes se já não tem o mesmo conteúdo de graça.", suggestion: "Procure primeiro na biblioteca, no aplicativo e nos materiais que você já tem." },
  { id: "curso-pago", area: "estudos", keywords: ["curso pago", "curso", "cursinho", "mentoria", "aula particular", "curso online"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: confira o valor, o prazo e se cabe no orçamento do mês. Curso bom é o que você termina.", suggestion: "Veja se o curso tem aula grátis antes de pagar." },
  { id: "curso-gratuito", area: "estudos", keywords: ["curso gratis", "gratuito", "aula gratis", "curso de graca"], verdict: "permitido", lawId: null, reason: "Permitido: curso gratuito não pesa no bolso — comece hoje e marque o progresso em Estudos.", suggestion: "Defina um horário fixo por dia para o curso." },
  { id: "tempo-estudo", area: "estudos", keywords: ["horas de estudo", "estudar mais", "madrugar", "virar a noite", "estudar a noite"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: constância vale mais que maratona — estude em blocos de 25 minutos e durma bem, porque virar a noite cobra no dia seguinte.", suggestion: "Use o temporizador de Estudos: 25 minutos de foco e 5 de pausa." },
  { id: "distracao", area: "estudos", keywords: ["celular", "rede social", "distracao", "procrastinar", "tiktok", "instagram", "rolar o feed"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: use o timer de foco — 25 minutos sem celular e 5 de pausa. A distração não é falta de força, é falta de barreira.", suggestion: "Deixe o celular em outro cômodo durante o bloco de estudo." },
  { id: "folga-estudo", area: "estudos", keywords: ["faltar", "pular o estudo", "folga", "descansar", "dia de folga"], verdict: "permitido", lawId: null, reason: "Permitido: descansar também é estudar — sem culpa e sem perder ponto. Volte amanhã no ritmo.", suggestion: "Aproveite a folga para dormir bem e recarregar." },
  { id: "simulado", area: "estudos", keywords: ["simulado", "prova", "revisao", "questoes", "fazer questoes"], verdict: "permitido", lawId: null, reason: "Permitido: questões e simulados são o treino que mais aproxima da aprovação — faça um pouco todo dia.", suggestion: "Depois do simulado, revise só os erros: é ali que está o aprendizado." },
  { id: "inscricao-concurso", area: "estudos", keywords: ["inscricao", "taxa do concurso", "edital", "concurso"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: confira o edital, o prazo e a taxa antes de pagar. Se estiver dentro do orçamento, inscreva-se.", suggestion: "Anote a data da prova e o prazo de inscrição no calendário." },
  { id: "estudar-doente", area: "estudos", keywords: ["doente", "cansado", "dor de cabeca", "febre", "gripe"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: descansar hoje é cuidar do estudo de amanhã. Se piorar, procure um médico — saúde primeiro.", suggestion: "Um cochilo de 20 minutos vale mais que 2 horas de estudo cansado." }
];
const TRIBUNAL_GENERIC_KEYWORDS = ["beber", "bebida"];
function tribunalNormalizeText(text) {
  if (typeof text !== "string") return "";
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
function tribunalParseAmountCents(text) {
  if (typeof text !== "string") return null;
  const match = text.match(/r\$\s*([\d]{1,3}(?:\.[\d]{3})*(?:,[\d]{1,2})?|[\d]+(?:,[\d]{1,2})?)|([\d]{1,3}(?:\.[\d]{3})*(?:,[\d]{1,2})?|[\d]+(?:,[\d]{1,2})?)\s*reais/i);
  if (!match) return null;
  const raw = (match[1] || match[2]).replace(/\./g, "").replace(",", ".");
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}
function tribunalCauseScore(entry, normalizedQuestion) {
  if (!entry || !Array.isArray(entry.keywords) || !normalizedQuestion) return { score: 0, matched: [] };
  let score = 0;
  const matched = [];
  for (const keyword of entry.keywords) {
    const clean = tribunalNormalizeText(keyword);
    if (!clean) continue;
    const words = clean.split(" ").map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    words[words.length - 1] += "s?";
    const pattern = new RegExp(`\\b${words.join("\\s+")}\\b`);
    if (pattern.test(normalizedQuestion)) {
      const weight = clean.includes(" ") ? 2 : 1;
      score += weight;
      matched.push(clean);
    }
  }
  if (matched.length && matched.every((item) => TRIBUNAL_GENERIC_KEYWORDS.includes(item))) return { score: 0, matched: [] };
  return { score, matched };
}
function tribunalPrecedentScore(caseRecord, normalizedQuestion) {
  if (!caseRecord || typeof caseRecord.description !== "string" || !normalizedQuestion) return 0;
  const stop = new Set(["posso", "usar", "para", "uma", "que", "como", "por", "com", "sem", "mais", "isso", "hoje", "fazer", "quero", "saber", "pode", "devo", "vou", "uma", "meu", "minha", "ser", "ter", "dos", "das", "aos", "nas", "nos"]);
  const words = (text) => [...new Set(tribunalNormalizeText(text).split(" ").filter((word) => word.length >= 3 && !stop.has(word)))];
  const questionWords = words(normalizedQuestion);
  const caseWords = new Set(words(caseRecord.description));
  return questionWords.filter((word) => caseWords.has(word)).length;
}
function tribunalAskJudge(question, context) {
  const text = typeof question === "string" ? question.trim() : "";
  const ctx = context && typeof context === "object" ? context : {};
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const normalized = tribunalNormalizeText(text);
  const empty = { matched: false, source: null, entryId: null, verdict: null, reason: "Preciso de mais detalhes — leve ao tribunal como caso, descrevendo o que é, quando e quanto custa, que o juiz decide.", suggestion: "", prefill: text };
  if (!normalized) return empty;
  let best = null;
  for (const entry of TRIBUNAL_CAUSES) {
    const result = tribunalCauseScore(entry, normalized);
    if (result.score <= 0) continue;
    const ratio = entry.keywords.length ? result.matched.length / entry.keywords.length : 0;
    if (!best || result.score > best.score || (result.score === best.score && ratio > best.ratio)) {
      best = { entry, score: result.score, ratio, matched: result.matched };
    }
  }
  let bestPrecedent = null;
  const precedents = Array.isArray(ctx.precedents) ? ctx.precedents : [];
  for (const caseRecord of precedents) {
    const score = tribunalPrecedentScore(caseRecord, normalized);
    if (score >= 2 && (!bestPrecedent || score > bestPrecedent.score)) bestPrecedent = { caseRecord, score };
  }
  if (!best && !bestPrecedent) return empty;
  // Empate vai para o precedente: um caso julgado — inclusive a decisão
  // final de uma audiência — é mais específico que uma causa genérica
  // do banco, e o tribunal aprende com ele.
  if (bestPrecedent && (!best || bestPrecedent.score >= best.score)) {
    const precedent = bestPrecedent.caseRecord;
    return { matched: true, source: "precedente", entryId: null, verdict: precedent.verdict, reason: `Pela jurisprudência do tribunal: num caso parecido ("${precedent.description}"), o veredito foi ${tribunalVerdictLabel(precedent.verdict)}. ${precedent.reason || ""}`.trim(), suggestion: "", prefill: text };
  }
  const entry = best.entry;
  if (entry.id === "carro-cota") {
    const amountCents = tribunalParseAmountCents(text);
    if (amountCents === null) {
      return { matched: true, source: "causa", entryId: entry.id, verdict: "condicoes", reason: "Para julgar a compra do carro eu preciso do valor: diga quanto custa e leve ao tribunal como caso, que eu confiro a cota do mês.", suggestion: "", prefill: text };
    }
    const judged = tribunalJudgeCase({ type: "carro", amountCents }, ctx);
    return { matched: true, source: "causa", entryId: entry.id, verdict: judged.verdict, reason: judged.reason, suggestion: "", prefill: text };
  }
  if (entry.area === "bebidas" && entry.verdict === "negado") {
    const law = laws.find((item) => item.id === TRIBUNAL_ALCOHOL_LAW_ID);
    if (!law || tribunalLawStatus(law, today) !== "ativa") {
      return { matched: true, source: "causa", entryId: entry.id, verdict: "condicoes", reason: "A lei do álcool zero já venceu. Antes de decidir, reflita: o que mudou desde que ela foi criada? Se a vontade for forte, fale com alguém de confiança primeiro.", suggestion: "", prefill: text };
    }
    return { matched: true, source: "causa", entryId: entry.id, verdict: "negado", lawId: law.id, reason: entry.reason, suggestion: entry.suggestion || "", prefill: text };
  }
  return { matched: true, source: "causa", entryId: entry.id, verdict: entry.verdict, lawId: entry.lawId || null, reason: entry.reason, suggestion: entry.suggestion || "", prefill: text };
}
function tribunalBreachMeasure(lawId, date) {
  const dayNumber = bemestarDayNumber(date);
  const index = dayNumber === null ? 0 : ((dayNumber % TRIBUNAL_CORRECTIVE_MEASURES.length) + TRIBUNAL_CORRECTIVE_MEASURES.length) % TRIBUNAL_CORRECTIVE_MEASURES.length;
  const measure = TRIBUNAL_CORRECTIVE_MEASURES[index];
  const base = new Date(`${date}T12:00:00Z`);
  const due = Number.isNaN(base.getTime()) ? "" : new Date(base.getTime() + 3 * 86400000).toISOString().slice(0, 10);
  return { lawId, measureId: measure.id, title: measure.title, detail: measure.detail, dueDate: due };
}
// Fase 13 — Recurso com audiência: o recurso não muda o veredito na hora.
// O caso vai para "aguardando audiência" e a audiência é marcada em até
// 3 dias úteis (sábado e domingo não contam). O veredito fica suspenso
// até a audiência, quando o juiz dá a decisão final — que vira precedente
// e ensina o tribunal. A decisão é registrada como tomada com segunda
// opinião externa: o campo externalReview guarda o resumo dessa consulta,
// preenchido por quem realiza a audiência. O app não chama nenhuma API
// externa e não inventa uma consulta que não aconteceu.
const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = 3;
const TRIBUNAL_HEARING_DECISIONS = ["mantido", "condicoes", "permitido"];
function tribunalIsValidDate(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T12:00:00Z`));
}
function tribunalAddBusinessDays(date, count) {
  if (!tribunalIsValidDate(date) || !Number.isSafeInteger(count) || count < 0) return "";
  let current = new Date(`${date}T12:00:00Z`);
  let remaining = count;
  while (remaining > 0) {
    current = new Date(current.getTime() + 86400000);
    const day = current.getUTCDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return current.toISOString().slice(0, 10);
}
function tribunalHearingDaysLeft(hearingDate, today) {
  if (!tribunalIsValidDate(hearingDate) || !tribunalIsValidDate(today)) return null;
  return Math.round((Date.parse(`${hearingDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
}
function tribunalAppeal(caseRecord, argument, appealDate) {
  if (!caseRecord || typeof caseRecord !== "object") return { ok: false, error: "caso-invalido" };
  if (caseRecord.appeal) return { ok: false, error: "recurso-ja-usado" };
  if (typeof argument !== "string" || !argument.trim()) return { ok: false, error: "argumento-vazio" };
  const appealedOn = tribunalIsValidDate(appealDate) ? appealDate : new Date().toISOString().slice(0, 10);
  const hearingDate = tribunalAddBusinessDays(appealedOn, TRIBUNAL_HEARING_MAX_BUSINESS_DAYS);
  const cleanArgument = argument.trim().slice(0, 280);
  const hearing = {
    id: `audiencia-${caseRecord.id}`, caseId: caseRecord.id,
    caseDescription: typeof caseRecord.description === "string" ? caseRecord.description.slice(0, 280) : "",
    caseType: typeof caseRecord.type === "string" ? caseRecord.type : "outro",
    originalVerdict: caseRecord.verdict, argument: cleanArgument,
    appealDate: appealedOn, hearingDate, status: "aguardando",
    decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
  };
  const updatedCase = {
    ...caseRecord,
    appeal: { argument: cleanArgument, hearingDate, status: "aguardando", outcome: null, reason: "", externalReview: "", sources: "", jury: null }
  };
  return { ok: true, case: updatedCase, hearing };
}
// Fase 15 — o júri sorteado decide a audiência, não um juiz sozinho:
// tribunalHoldHearing aceita `sources` (fontes consultadas, preenchidas
// por quem realiza a audiência — o app não chama nenhuma API externa e
// não inventa fontes) e `juryVotes` (os 5 votos do júri). Com júri, a
// decisão final é a maioria do júri; sem júri, vale a decisão informada.
function tribunalHoldHearing(hearing, caseRecord, decision, reason, externalReview, decidedDate, sources, juryVotes) {
  if (!hearing || typeof hearing !== "object" || hearing.status !== "aguardando") return { ok: false, error: "audiencia-ja-realizada" };
  if (!TRIBUNAL_HEARING_DECISIONS.includes(decision)) return { ok: false, error: "decisao-invalida" };
  if (typeof reason !== "string" || !reason.trim()) return { ok: false, error: "motivo-vazio" };
  if (!caseRecord || typeof caseRecord !== "object" || caseRecord.id !== hearing.caseId) return { ok: false, error: "caso-invalido" };
  const decidedOn = tribunalIsValidDate(decidedDate) ? decidedDate : new Date().toISOString().slice(0, 10);
  const cleanReason = reason.trim().slice(0, 400);
  const cleanExternal = typeof externalReview === "string" ? externalReview.trim().slice(0, 400) : "";
  const cleanSources = typeof sources === "string" ? sources.trim().slice(0, 400) : "";
  let finalDecision = decision;
  let finalVerdict = decision === "mantido" ? hearing.originalVerdict : decision;
  let jury = null;
  if (Array.isArray(juryVotes) && juryVotes.length) {
    const majority = tribunalMajorityVerdict(juryVotes);
    finalVerdict = majority.verdict;
    finalDecision = finalVerdict === hearing.originalVerdict ? "mantido" : finalVerdict;
    jury = { votes: juryVotes.map((item) => ({ juror: item.juror, vote: item.vote, reason: typeof item.reason === "string" ? item.reason.slice(0, 280) : "" })), majority: majority.verdict, counts: majority.counts };
  }
  const updatedHearing = { ...hearing, status: "realizada", decision: finalDecision, reason: cleanReason, externalReview: cleanExternal, sources: cleanSources, jury, decidedAt: decidedOn };
  const updatedCase = {
    ...caseRecord, verdict: finalVerdict,
    appeal: { ...(caseRecord.appeal || {}), status: "decidida", outcome: finalDecision, reason: cleanReason, externalReview: cleanExternal, sources: cleanSources, jury }
  };
  return { ok: true, case: updatedCase, hearing: updatedHearing };
}
function tribunalHearingTodayLine(date, hearings) {
  if (!tribunalIsValidDate(date) || !Array.isArray(hearings)) return "";
  const today = hearings.find((item) => item && item.status === "aguardando" && item.hearingDate === date);
  if (!today) return "";
  const short = typeof today.caseDescription === "string" ? today.caseDescription.trim() : "";
  const title = short.length > 60 ? `${short.slice(0, 60).trimEnd()}…` : short;
  return `⚖️ Hoje tem audiência do tribunal sobre: ${title || "um caso seu"}.`;
}
// Fase 15 — mudar a lei agora exige um motivo escrito, além das 24h de
// reflexão. O pedido guarda o motivo, quem pediu ("você", sem nenhum dado
// de outra pessoa) e quando; ao aplicar, o pedido vai para o histórico da
// lei, visível no Tribunal.
function tribunalRequestLawChange(law, patch, now, reason) {
  if (!law || typeof law !== "object") return null;
  const requestedAt = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return null;
  const cleanPatch = {};
  if (typeof patch.text === "string" && patch.text.trim()) cleanPatch.text = patch.text.trim().slice(0, 280);
  if (typeof patch.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(patch.endDate)) cleanPatch.endDate = patch.endDate;
  if (!Object.keys(cleanPatch).length) return null;
  return { ...law, pendingChange: { patch: cleanPatch, requestedAt, reason: cleanReason, requestedBy: "você" } };
}
function tribunalApplyPendingLawChanges(laws, now) {
  if (!Array.isArray(laws)) return [];
  const current = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(current)) return laws;
  return laws.map((law) => {
    if (!law.pendingChange) return law;
    const requestedAt = Date.parse(law.pendingChange.requestedAt);
    if (!Number.isFinite(requestedAt) || current - requestedAt < TRIBUNAL_LAW_CHANGE_COOLDOWN_MS) return law;
    const updated = { ...law, ...law.pendingChange.patch, pendingChange: null };
    const history = Array.isArray(law.history) ? [...law.history] : [];
    history.push({ requestedAt: law.pendingChange.requestedAt, requestedBy: typeof law.pendingChange.requestedBy === "string" ? law.pendingChange.requestedBy : "você", reason: typeof law.pendingChange.reason === "string" ? law.pendingChange.reason : "", appliedAt: new Date(current).toISOString(), patch: law.pendingChange.patch });
    updated.history = history;
    return updated;
  });
}
// Fase 15 — Tribunal justo: ninguém é 100% o próprio juiz. O veredito
// passa por uma banca de 3 (juiz, psicólogo e consultor de finanças),
// pelos dois lados do argumento, pelo advogado do diabo, pela pontuação
// por critérios, pelo teste da coerência e pela cabeça fria (o veredito
// só aparece no dia seguinte). A audiência é decidida por um júri de 5.
// Tudo continua na mesma chave meus-estudos-tribunal-v1, sem migração.
const TRIBUNAL_BENCH = [
  { id: "juiz", title: "Juiz", focus: "Aplica a lei escrita, sem emoção." },
  { id: "psicologo", title: "Psicólogo", focus: "Olha o gatilho, a vontade e o momento emocional." },
  { id: "consultor", title: "Consultor de Finanças", focus: "Olha o dinheiro e a cota do mês." }
];
const TRIBUNAL_JURY = [
  { id: "disciplinado", title: "O disciplinado", focus: "Segue a lei e a rotina, sem exceção." },
  { id: "cauteloso", title: "O cauteloso", focus: "Prefere esperar e colocar condições." },
  { id: "amigo", title: "O amigo", focus: "Quer ver você bem, mas não passa a mão na cabeça." },
  { id: "contador", title: "O contador", focus: "Só olha os números e a cota do mês." },
  { id: "ja-passou", title: "Quem já passou pelo mesmo", focus: "Lembra como foi da última vez." }
];
const TRIBUNAL_CRITERIA_LABELS = { saude: "Risco para a saúde", custo: "Custo", gatilho: "Gatilho envolvido", urgencia: "Urgência" };
function tribunalCriteriaScore(criteria) {
  const safe = criteria && typeof criteria === "object" ? criteria : {};
  const clamp = (value) => Number.isSafeInteger(value) ? Math.max(0, Math.min(3, value)) : 0;
  const per = { saude: clamp(safe.saude), custo: clamp(safe.custo), gatilho: clamp(safe.gatilho), urgencia: clamp(safe.urgencia) };
  return { per, total: per.saude + per.custo + per.gatilho + per.urgencia, max: 12 };
}
function tribunalMajorityVerdict(votes) {
  const counts = { permitido: 0, negado: 0, condicoes: 0 };
  const list = Array.isArray(votes) ? votes : [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const vote = item.vote;
    if (counts[vote] !== undefined) counts[vote] += 1;
  }
  let best = "condicoes";
  let bestCount = -1;
  let tied = false;
  for (const verdict of ["permitido", "negado", "condicoes"]) {
    if (counts[verdict] > bestCount) { best = verdict; bestCount = counts[verdict]; tied = false; }
    else if (counts[verdict] === bestCount) tied = true;
  }
  return { verdict: tied ? "condicoes" : best, counts, tied };
}
function tribunalBenchJudge(input, context) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const criteria = tribunalCriteriaScore(safe.criteria);
  const base = tribunalJudgeCase(safe, ctx);
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const amountCents = Number.isSafeInteger(safe.amountCents) && safe.amountCents >= 0 ? safe.amountCents : null;
  const budget = Number.isSafeInteger(ctx.carMonthlyBudgetCents) && ctx.carMonthlyBudgetCents > 0 ? ctx.carMonthlyBudgetCents : null;
  const spent = Number.isSafeInteger(ctx.carMonthSpentCents) && ctx.carMonthSpentCents >= 0 ? ctx.carMonthSpentCents : null;
  const votes = [];
  votes.push({ member: "juiz", vote: base.verdict, reason: base.reason });
  let psychVote = "permitido";
  let psychReason = "Sem gatilho claro neste caso — o momento parece calmo.";
  if (type === "alcool") { psychVote = "negado"; psychReason = "Álcool com vontade no momento: o gatilho fala mais alto que a razão agora."; }
  else if (criteria.per.gatilho >= 2) { psychVote = "negado"; psychReason = "Gatilho forte envolvido — decidir com a emoção alta costuma trazer arrependimento depois."; }
  else if (criteria.per.gatilho === 1) { psychVote = "condicoes"; psychReason = "Há um gatilho leve — vale colocar uma condição para se proteger."; }
  const diarySummary = tribunalDiaryTriggerSummary(Array.isArray(ctx.diary) ? ctx.diary : []);
  if (diarySummary.topTrigger) psychReason += ` No diário, "${diarySummary.topTrigger.word}" apareceu ${diarySummary.topTrigger.count} vezes como gatilho nos últimos registros — é um padrão, não um dia isolado.`;
  votes.push({ member: "psicologo", vote: psychVote, reason: psychReason });
  let finVote = "permitido";
  let finReason = "Sem custo relevante neste caso.";
  if (amountCents !== null && budget !== null && spent !== null && spent + amountCents > budget) { finVote = "negado"; finReason = "O valor estoura a cota do mês."; }
  else if (criteria.per.custo >= 2) { finVote = "condicoes"; finReason = "Custo alto para o mês — só vale com condição e anotado em Finanças."; }
  else if (criteria.per.custo === 1) { finVote = "condicoes"; finReason = "Custo moderado — confira o saldo antes de fechar."; }
  else if (amountCents !== null) { finReason = "O valor cabe no mês, se a cota permitir."; }
  votes.push({ member: "consultor", vote: finVote, reason: finReason });
  const majority = tribunalMajorityVerdict(votes);
  let verdict = majority.verdict;
  let criteriaInfluence = "";
  if (criteria.total >= 8 && verdict === "permitido") { verdict = "condicoes"; criteriaInfluence = "A pontuação por critérios é alta, então o veredito foi endurecido para permitido com condições."; }
  if (criteria.total >= 10 && verdict === "condicoes") { verdict = "negado"; criteriaInfluence = "A pontuação por critérios é muito alta, então o veredito foi endurecido para negado."; }
  return { verdict, votes, criteria, criteriaInfluence, lawId: base.lawId || null, reason: base.reason };
}
function tribunalBothSides(input) {
  const safe = input && typeof input === "object" ? input : {};
  const argFor = typeof safe.argFor === "string" ? safe.argFor.trim() : "";
  const argAgainst = typeof safe.argAgainst === "string" ? safe.argAgainst.trim() : "";
  if (!argFor || !argAgainst) return { ok: false, error: "dois-lados" };
  return { ok: true, argFor: argFor.slice(0, 280), argAgainst: argAgainst.slice(0, 280) };
}
// Os dois advogados (Fase 15c): o diabo é a voz da vontade — ele tenta
// com a farra, o "só uma" e o "você merece". O anjo é a defesa — busca
// a saúde, os objetivos, a família e o futuro, e rebate o diabo ponto a
// ponto, usando o que ele escreveu quando estava calmo. No julgamento
// os dois falam (primeiro o diabo, depois o anjo) e a banca decide
// ouvindo os dois; o anjo nunca é substituído pelo diabo. O diabo
// apresenta a tentação como argumento a ser vencido, nunca como
// recomendação — o veredito final sempre pesa a saúde e as leis que ele
// escreveu. No diário, cada um guarda o seu histórico: o diabo guarda
// as tentações relatadas, o anjo guarda as vitórias e os motivos para
// resistir — e cada um cita o próprio histórico na hora de falar.
function tribunalDevilPoints(input) {
  const safe = input && typeof input === "object" ? input : {};
  const type = typeof safe.type === "string" ? safe.type : "outro";
  if (type === "alcool") return [
    { id: "so-uma", text: "Só uma — uma cerveja não é nada, ninguém fica bêbado com uma só." },
    { id: "merece", text: "Você merece — trabalhou a semana toda, hoje é dia de relaxar." },
    { id: "farra", text: "Todo mundo na farra está bebendo — ficar de fora é ficar fora da festa." },
    { id: "ninguem-sabe", text: "Ninguém vai saber — é só um gole, não precisa contar para ninguém." }
  ];
  if (type === "carro" || type === "financas") return [
    { id: "merece", text: "Você merece — trabalha tanto, pode se dar esse presente." },
    { id: "parcela", text: "Parcela cabe — divide em 12x e nem sente no bolso." },
    { id: "promocao", text: "A promoção acaba hoje — se não comprar agora, perde a chance." }
  ];
  return [
    { id: "so-dessa-vez", text: "Só dessa vez — amanhã você volta ao normal." },
    { id: "merece", text: "Você merece um descanso — ninguém aguenta viver de regra." }
  ];
}
function tribunalDevilsAdvocate(input, context) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const pastCases = Array.isArray(ctx.pastCases) ? ctx.pastCases : [];
  const breaches = Array.isArray(ctx.breaches) ? ctx.breaches : [];
  const sameType = pastCases.filter((item) => item && typeof item === "object" && item.type === type);
  const deniedBefore = sameType.filter((item) => item.verdict === "negado").length;
  const points = tribunalDevilPoints(safe);
  if (type === "alcool" && breaches.length) points.push({ id: "ja-quebrou", text: `Você já quebrou a lei ${breaches.length} ${breaches.length === 1 ? "vez" : "vezes"} e voltou — uma a mais não muda nada.` });
  if (deniedBefore) points.push({ id: "juiz-nao-manda", text: `O tribunal já disse não ${deniedBefore} ${deniedBefore === 1 ? "vez" : "vezes"} — mas a lei é sua, e quem decide na hora é você.` });
  const diary = Array.isArray(ctx.diary) ? ctx.diary : [];
  const ownTemptations = diary.filter((item) => item && typeof item === "object" && (item.persona === "diabo" || item.kind === "vontade" || item.kind === "gatilho" || (item.kind === "relato" && item.outcome === "cedi")));
  const relevant = tribunalDiaryFindRelevant(ownTemptations, safe);
  let diaryCitation = "";
  if (relevant.length) {
    const entry = relevant[0];
    const day = typeof entry.date === "string" && entry.date ? tribunalFormatDate(entry.date) : "";
    const quote = typeof entry.text === "string" ? entry.text.trim().slice(0, 120) : "";
    const devilQuote = typeof entry.devilSaid === "string" ? entry.devilSaid.trim().slice(0, 120) : "";
    if (entry.postSituation && devilQuote) {
      diaryCitation = `Você mesmo me contou no dia ${day}: eu disse "${devilQuote}" e você cedeu — da próxima vez vai ser igual.`;
    } else {
      diaryCitation = `Você mesmo me contou no dia ${day}: "${quote}" — então a vontade está aí. Aproveita.`;
    }
  }
  const text = `Advogado do diabo (a voz da vontade — argumento a ser vencido, não recomendação): ${points.map((point) => point.text).join(" ")}${diaryCitation ? ` ${diaryCitation}` : ""}`;
  return { points, text, diaryCitation };
}
function tribunalAngelDefense(input, context, devilPoints) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const rebuttalById = {
    "so-uma": "“Só uma” já foi o começo das outras vezes — e a lei do álcool zero existe justamente para esse momento.",
    "merece": "Você merece acordar bem amanhã: sem culpa, com a cabeça limpa e o controle nas mãos. O presente de verdade é o controle.",
    "farra": "A festa continua sem a bebida — quem te quer bem não mede a sua diversão pelo copo. Leve sua bebida sem álcool e vá.",
    "ninguem-sabe": "Você vai saber — e a lei foi escrita por você, quando estava calmo, para proteger você justamente agora.",
    "parcela": "Parcela que “não se sente” é a que aperta no mês que vem. Confira a cota antes de fechar.",
    "promocao": "Promoção que acaba hoje volta amanhã com outro nome. A regra das 24h vale: espere um dia.",
    "so-dessa-vez": "“Só dessa vez” é a frase que abre a exceção — e exceção vira regra quando ninguém está olhando.",
    "ja-quebrou": "Quebrar e voltar não apaga o custo: cada vez fica mais fácil quebrar de novo. É por isso que a lei não abre exceção.",
    "juiz-nao-manda": "Quem decide na hora é você — e é por isso que você escreveu a lei quando estava calmo: para o você da vontade não decidir sozinho."
  };
  const points = Array.isArray(devilPoints) ? devilPoints : tribunalDevilPoints(safe);
  const rebuttals = points.map((point) => ({ pointId: point.id, text: rebuttalById[point.id] || "Pense no amanhã: o que você ganha hoje vale o que pode custar depois?" }));
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const today = typeof ctx.today === "string" ? ctx.today : "";
  let lawLine = "Sua saúde, seus objetivos, sua família e o seu futuro valem mais que essa vontade de agora.";
  if (type === "alcool") {
    const law = laws.find((item) => item.id === TRIBUNAL_ALCOHOL_LAW_ID);
    if (law && tribunalLawStatus(law, today) === "ativa") lawLine = `A ${law.title} diz: ${law.text} Vale até ${tribunalFormatDate(law.endDate)} — foi você quem escreveu, quando estava calmo.`;
  }
  const diary = Array.isArray(ctx.diary) ? ctx.diary : [];
  const ownReasons = diary.filter((item) => item && typeof item === "object" && (item.persona === "anjo" || item.kind === "vitoria" || (item.kind === "relato" && item.outcome === "resisti")));
  const relevant = tribunalDiaryFindRelevant(ownReasons, safe);
  let diaryLine = "";
  if (relevant.length) {
    const entry = relevant[0];
    const day = typeof entry.date === "string" && entry.date ? tribunalFormatDate(entry.date) : "";
    const quote = typeof entry.text === "string" ? entry.text.trim().slice(0, 120) : "";
    if (entry.postSituation) {
      const devilQuote = typeof entry.devilSaid === "string" ? entry.devilSaid.trim().slice(0, 120) : "";
      const angelQuote = typeof entry.angelSaid === "string" ? entry.angelSaid.trim().slice(0, 120) : "";
      diaryLine = devilQuote
        ? ` No dia ${day} você resistiu quando o diabo disse "${devilQuote}"${angelQuote ? ` — e o anjo te lembrou: "${angelQuote}"` : ""} — você consegue de novo.`
        : ` No dia ${day} você resistiu: "${quote}" — você consegue de novo.`;
    } else {
      diaryLine = ` No dia ${day} você escreveu para o anjo: "${quote}" — esse é o motivo para resistir.`;
    }
  }
  const text = `Advogado anjo (a defesa — rebate o diabo ponto a ponto): ${rebuttals.map((item) => item.text).join(" ")} ${lawLine}${diaryLine}`;
  return { rebuttals, text };
}
// Fase 18b — Duelo anjo x diabo: interatividade séria, de adulto. Nada de
// interação de bichinho de estimação: o toque é o debate. Tocar no diabo
// faz ele apresentar a tentação (argumento a ser vencido, nunca
// recomendação), com base no que foi relatado no diário; tocar no anjo
// faz ele rebater com a defesa. Depois do debate, o usuário escolhe de
// que lado fica naquele momento — e a escolha move a barra de força do
// duelo. A barra também se move com os relatos reais (vitórias e casos de
// álcool negados fortalecem o anjo; deslizes e descumprimentos fortalecem
// o diabo), então resistir de verdade é o que mais pesa. Tudo fica em
// tribunalData.duel, na mesma chave meus-estudos-tribunal-v1, sem
// migração. Sem voz falada.
const TRIBUNAL_DUEL_GREETINGS = {
  manha: {
    anjo: "Bom dia. Hoje é um dia novo — a lei continua valendo e o controle está nas suas mãos.",
    diabo: "Bom dia... ontem você resistiu, mas hoje é outro dia. Só uma para começar bem?"
  },
  tarde: {
    anjo: "Boa tarde. A vontade passa — o que fica é a decisão que você toma agora.",
    diabo: "Boa tarde... já é meio do dia e você merece um descanso. Só uma, ninguém vai reparar."
  },
  noite: {
    anjo: "Boa noite. O dia está acabando — fechar o dia no controle vale mais que qualquer vontade.",
    diabo: "Boa noite... a festa lá fora está só começando. Só uma para fechar a noite?"
  }
};
function tribunalDuelGreeting(hour) {
  const h = Number.isFinite(hour) ? Math.floor(hour) : new Date().getHours();
  const period = h < 5 ? "noite" : h < 12 ? "manha" : h < 18 ? "tarde" : "noite";
  const lines = TRIBUNAL_DUEL_GREETINGS[period];
  return { period, anjo: lines.anjo, diabo: lines.diabo };
}
function tribunalDuelInitial() {
  return { resisted: 0, ceded: 0, greetedDate: "" };
}
function tribunalDuelInputType(text) {
  const normalized = tribunalNormalizeText(text);
  if (!normalized) return "outro";
  if (/\b(beber|bebida|bebidas|cerveja|alcool|vinho|vodka|whisky|uisque|cachaca|gin|dose|gole|bar|festa|churrasco)\b/.test(normalized)) return "alcool";
  if (/\b(carro|pneu|oficina|manutencao|revisao|oleo|freio|bateria|peca)\b/.test(normalized)) return "carro";
  if (/\b(dinheiro|gasto|gastos|comprar|compra|conta|parcela|divida|cartao|promocao)\b/.test(normalized)) return "financas";
  return "outro";
}
function tribunalDuelLatestDiary(diary, persona) {
  const list = Array.isArray(diary) ? diary : [];
  const isTemptation = (item) => item && typeof item === "object" && (item.persona === "diabo" || item.kind === "vontade" || item.kind === "gatilho");
  const isVictory = (item) => item && typeof item === "object" && (item.persona === "anjo" || item.kind === "vitoria");
  const pool = list.filter(persona === "diabo" ? isTemptation : isVictory);
  const sorted = [...pool].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return sorted[0] || null;
}
function tribunalDuelTap(persona, context) {
  const ctx = context && typeof context === "object" ? context : {};
  if (persona !== "diabo" && persona !== "anjo") return { ok: false, error: "persona-invalida" };
  const latest = tribunalDuelLatestDiary(ctx.diary, persona);
  const description = latest && typeof latest.text === "string" ? latest.text : "";
  const input = { type: tribunalDuelInputType(description), description };
  const devil = tribunalDevilsAdvocate(input, ctx);
  if (persona === "diabo") return { ok: true, persona, role: "tentacao", text: devil.text, basedOnDiary: Boolean(latest) };
  const angel = tribunalAngelDefense(input, ctx, devil.points);
  return { ok: true, persona, role: "defesa", text: angel.text, basedOnDiary: Boolean(latest) };
}
function tribunalDuelChoose(duel, side) {
  const safe = duel && typeof duel === "object" ? duel : {};
  if (side !== "anjo" && side !== "diabo") return { ok: false, error: "lado-invalido" };
  const clean = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const next = { resisted: clean(safe.resisted), ceded: clean(safe.ceded), greetedDate: typeof safe.greetedDate === "string" ? safe.greetedDate : "" };
  if (side === "anjo") next.resisted += 1;
  else next.ceded += 1;
  return { ok: true, side, duel: next };
}
// Força do duelo unificada (Fases 18 + 18b): base 2 x 2 (50%). O anjo
// cresce com vitórias do diário, relatos de resistência, vereditos com
// condições e casos de álcool negados pela banca; o diabo cresce com
// deslizes, relatos de ter cedido, descumprimentos, escolhas de ceder e
// vereditos negados de outros tipos. Meio-termo não conta para nenhum
// dos dois — não há punição. O "Nível do Anjo" sobe a cada 3
// resistências contadas.
function tribunalDuelStrength(data) {
  const safe = data && typeof data === "object" ? data : {};
  const diary = Array.isArray(safe.diary) ? safe.diary : [];
  const cases = Array.isArray(safe.cases) ? safe.cases : [];
  const breaches = Array.isArray(safe.breaches) ? safe.breaches : [];
  const duel = safe.duel && typeof safe.duel === "object" ? safe.duel : {};
  const victories = diary.filter((item) => item && typeof item === "object" && item.kind === "vitoria").length;
  const slips = diary.filter((item) => item && typeof item === "object" && item.kind === "deslize").length;
  const resistedReports = diary.filter((item) => item && typeof item === "object" && item.kind === "relato" && item.outcome === "resisti").length;
  const cededReports = diary.filter((item) => item && typeof item === "object" && item.kind === "relato" && item.outcome === "cedi").length;
  const deniedAlcohol = cases.filter((item) => item && typeof item === "object" && item.type === "alcool" && item.verdict === "negado").length;
  const allowedWithConditions = cases.filter((item) => item && typeof item === "object" && item.verdict === "condicoes").length;
  const denied = cases.filter((item) => item && typeof item === "object" && item.verdict === "negado").length;
  const deniedOther = denied - deniedAlcohol;
  const resisted = victories + resistedReports + (Number.isSafeInteger(duel.resisted) && duel.resisted >= 0 ? duel.resisted : 0);
  const ceded = slips + cededReports + breaches.length + (Number.isSafeInteger(duel.ceded) && duel.ceded >= 0 ? duel.ceded : 0);
  const angel = 2 + resisted + deniedAlcohol + allowedWithConditions;
  const devil = 2 + ceded + deniedOther;
  const total = angel + devil;
  const angelPct = Math.round((angel / total) * 100);
  const angelLevel = 1 + Math.floor(resisted / 3);
  const levelTitles = { 1: "Aprendiz", 2: "Guardião", 3: "Sentinela", 4: "Campeão" };
  const angelLevelTitle = levelTitles[angelLevel] || "Lenda";
  return { angel, devil, total, angelPct, devilPct: 100 - angelPct, resisted, ceded, victories, slips, resistedReports, cededReports, deniedAlcohol, allowedWithConditions, denied, deniedOther, breaches: breaches.length, angelLevel, angelLevelTitle };
}
function tribunalBlindCaseText(input) {
  const safe = input && typeof input === "object" ? input : {};
  const description = typeof safe.description === "string" ? safe.description.trim() : "";
  const typeLabels = { carro: "Compra do carro", alcool: "Álcool", financas: "Finanças", saude: "Saúde", outro: "Outro" };
  const label = typeLabels[safe.type] || "Outro";
  return `Caso de outra pessoa (${label}): ${description || "sem descrição"}. Julgue como se não fosse você.`;
}
function tribunalCompareBlind(blindVerdict, normalVerdict) {
  const valid = ["permitido", "negado", "condicoes"];
  const blind = valid.includes(blindVerdict) ? blindVerdict : null;
  const normal = valid.includes(normalVerdict) ? normalVerdict : null;
  if (!blind || !normal) return { same: false, note: "Veredito às cegas não registrado." };
  if (blind === normal) return { same: true, note: "O veredito às cegas foi igual ao veredito normal — você julgaria outra pessoa do mesmo jeito." };
  return { same: false, note: `Os vereditos diferem: às cegas foi ${tribunalVerdictLabel(blind)} e o normal foi ${tribunalVerdictLabel(normal)} — vale refletir por que você julgou diferente quando era você.` };
}
function tribunalSimilarCases(input, pastCases) {
  const safe = input && typeof input === "object" ? input : {};
  const cases = Array.isArray(pastCases) ? pastCases : [];
  const description = typeof safe.description === "string" ? safe.description : "";
  const normalized = tribunalNormalizeText(description);
  return cases.filter((item) => {
    if (!item || typeof item !== "object" || typeof item.description !== "string") return false;
    if (item.type !== safe.type) return false;
    return tribunalPrecedentScore(item, normalized) >= 2;
  });
}
function tribunalCoherenceCheck(newVerdict, similarCases) {
  const similar = Array.isArray(similarCases) ? similarCases : [];
  const counts = { permitido: 0, negado: 0, condicoes: 0 };
  for (const item of similar) if (item && counts[item.verdict] !== undefined) counts[item.verdict] += 1;
  let majorityVerdict = null;
  let majorityCount = 0;
  for (const verdict of ["permitido", "negado", "condicoes"]) {
    if (counts[verdict] > majorityCount) { majorityVerdict = verdict; majorityCount = counts[verdict]; }
  }
  const valid = ["permitido", "negado", "condicoes"].includes(newVerdict);
  const differs = valid && majorityVerdict !== null && newVerdict !== majorityVerdict;
  const note = similar.length
    ? `Você já decidiu assim ${majorityCount} ${majorityCount === 1 ? "vez" : "vezes"} em ${similar.length} ${similar.length === 1 ? "caso parecido" : "casos parecidos"} — o veredito mais comum foi ${tribunalVerdictLabel(majorityVerdict)}.${differs ? " Este veredito é diferente: escreva por que mudou." : ""}`
    : "Sem casos parecidos antes — este é o primeiro desse tipo.";
  return { similarCount: similar.length, majorityVerdict, majorityCount, needsJustification: differs, note };
}
function tribunalIsVerdictRevealed(caseRecord, today) {
  if (!caseRecord || typeof caseRecord !== "object") return false;
  if (typeof caseRecord.voteDate !== "string" || !tribunalIsValidDate(caseRecord.voteDate)) return true;
  if (typeof today !== "string" || !tribunalIsValidDate(today)) return false;
  return today > caseRecord.voteDate;
}
function tribunalVerdictDisplay(caseRecord, today) {
  if (tribunalIsVerdictRevealed(caseRecord, today)) return { revealed: true, label: tribunalVerdictLabel(caseRecord.verdict), reason: caseRecord.reason || "" };
  return { revealed: false, label: "⏳ Veredito sai amanhã", reason: "Você já votou — o veredito só aparece amanhã, com a cabeça fria. Volte amanhã para conferir." };
}
function tribunalJuryVotes(caseInput, context) {
  const safe = caseInput && typeof caseInput === "object" ? caseInput : {};
  const ctx = context && typeof context === "object" ? context : {};
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const original = ["permitido", "negado", "condicoes"].includes(safe.verdict) ? safe.verdict : "condicoes";
  const amountCents = Number.isSafeInteger(safe.amountCents) && safe.amountCents >= 0 ? safe.amountCents : null;
  const budget = Number.isSafeInteger(ctx.carMonthlyBudgetCents) && ctx.carMonthlyBudgetCents > 0 ? ctx.carMonthlyBudgetCents : null;
  const spent = Number.isSafeInteger(ctx.carMonthSpentCents) && ctx.carMonthSpentCents >= 0 ? ctx.carMonthSpentCents : null;
  const overBudget = amountCents !== null && budget !== null && spent !== null && spent + amountCents > budget;
  const similar = tribunalSimilarCases(safe, Array.isArray(ctx.pastCases) ? ctx.pastCases : []);
  const coherence = tribunalCoherenceCheck(original, similar);
  const votes = [];
  votes.push({ juror: "disciplinado", vote: original, reason: "A lei e o veredito anterior valem — mudar exige um motivo forte." });
  let cautious = "condicoes";
  let cautiousReason = "Na dúvida, melhor com condições do que solto.";
  if (type === "alcool" && original === "negado") { cautious = "negado"; cautiousReason = "Com álcool, a cautela é não abrir exceção."; }
  votes.push({ juror: "cauteloso", vote: cautious, reason: cautiousReason });
  let friend = "permitido";
  let friendReason = "Você merece um voto de confiança — desde que caiba no mês.";
  if (type === "alcool") { friend = "condicoes"; friendReason = "Quero te ver bem: com álcool, só com uma condição clara e alguém de confiança por perto."; }
  votes.push({ juror: "amigo", vote: friend, reason: friendReason });
  let accountant = "permitido";
  let accountantReason = "Os números do mês permitem.";
  if (overBudget) { accountant = "negado"; accountantReason = "O valor estoura a cota do mês — não fecha na conta."; }
  else if (amountCents !== null) { accountant = "condicoes"; accountantReason = "Cabe, mas só se for anotado em Finanças e não apertar o resto do mês."; }
  votes.push({ juror: "contador", vote: accountant, reason: accountantReason });
  let veteran = "condicoes";
  let veteranReason = "Já vi esse filme: com condição, dá para tentar sem se expor tanto.";
  if (coherence.majorityVerdict === "negado") { veteran = "negado"; veteranReason = "Da última vez que isso apareceu, o veredito foi negado — e foi o certo."; }
  else if (coherence.majorityVerdict === "permitido") { veteran = "permitido"; veteranReason = "Casos parecidos já foram permitidos antes e deu certo."; }
  votes.push({ juror: "ja-passou", vote: veteran, reason: veteranReason });
  return votes;
}
function tribunalWeeklyReview(cases, weekStart, weekEnd) {
  const list = Array.isArray(cases) ? cases : [];
  const start = typeof weekStart === "string" ? weekStart : "";
  const end = typeof weekEnd === "string" ? weekEnd : "";
  const inWeek = list.filter((item) => {
    if (!item || typeof item !== "object" || typeof item.createdAt !== "string") return false;
    const day = item.createdAt.slice(0, 10);
    return (!start || day >= start) && (!end || day <= end);
  });
  const flags = [];
  for (const item of inWeek) {
    const similar = tribunalSimilarCases(item, inWeek.filter((other) => other !== item));
    const coherence = tribunalCoherenceCheck(item.verdict, similar);
    if (coherence.needsJustification) flags.push({ caseId: item.id, reason: `Veredito diferente dos ${coherence.similarCount} casos parecidos (o mais comum foi ${tribunalVerdictLabel(coherence.majorityVerdict)})${item.coherenceJustification ? " — justificativa registrada." : " — sem justificativa escrita."}` });
    const score = tribunalCriteriaScore(item.criteria);
    if (item.verdict === "permitido" && score.total >= 8) flags.push({ caseId: item.id, reason: `Permitido apesar da pontuação alta por critérios (${score.total}/12) — vale revisar com alguém de confiança.` });
  }
  return { cases: inWeek, flags };
}
function tribunalHearingDecisionLine(date, hearings) {
  if (!tribunalIsValidDate(date) || !Array.isArray(hearings)) return "";
  const decided = hearings.find((item) => item && typeof item === "object" && item.status === "realizada" && item.decidedAt === date);
  if (!decided) return "";
  const short = typeof decided.caseDescription === "string" ? decided.caseDescription.trim() : "";
  const title = short.length > 60 ? `${short.slice(0, 60).trimEnd()}…` : short;
  const verdict = decided.decision === "mantido" ? decided.originalVerdict : decided.decision;
  return `⚖️ Audiência decidida: ${title || "um caso seu"} — ${tribunalVerdictLabel(verdict)}.`;
}
// Diário do tribunal (Fase 15b): todo dia ele escreve em poucas linhas
// o que aconteceu e marca com qual persona está falando. O diário viaja
// junto com o resto do Tribunal na mesma chave
// meus-estudos-tribunal-v1 e na mesma tabela tribunal_sync da Fase 12 —
// sem migração nova: a tabela já guarda o estado inteiro em JSON, então
// o diário sincroniza pelo login dele, com RLS owner-only, e funciona só
// local quando não há conta, conexão ou migração. Os logs de Bem-estar
// continuam local-only e nunca entram no diário. As personas usam o
// diário na hora de julgar: o advogado do diabo cita o que ele mesmo
// escreveu, o psicólogo aponta os gatilhos que se repetem.
function tribunalDiaryAdd(entries, input, today) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const text = typeof safe.text === "string" ? safe.text.trim().slice(0, 280) : "";
  if (!text) return { ok: false, error: "texto-vazio" };
  const personas = ["todas", "diabo", "anjo", "juiz", "psicologo", "consultor"];
  const kinds = ["vontade", "gatilho", "vitoria", "deslize", "gasto", "estudo", "outro"];
  const persona = personas.includes(safe.persona) ? safe.persona : "todas";
  const kind = kinds.includes(safe.kind) ? safe.kind : "outro";
  const date = tribunalIsValidDate(safe.date) ? safe.date : (tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10));
  const entry = { id: `diario-${Date.now()}-${Math.random().toString(16).slice(2)}`, date, createdAt: new Date().toISOString(), persona, kind, text };
  return { ok: true, entry, entries: [...list, entry] };
}
function tribunalDiarySearch(entries, query) {
  const list = Array.isArray(entries) ? entries : [];
  const byDate = (a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  const text = typeof query === "string" ? query.trim() : "";
  if (!text) return [...list].sort(byDate);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return list.filter((item) => item && typeof item === "object" && item.date === text).sort(byDate);
  const words = tribunalNormalizeText(text).split(" ").filter((word) => word.length >= 3);
  if (!words.length) return [];
  return list.filter((item) => {
    if (!item || typeof item !== "object" || typeof item.text !== "string") return false;
    const haystack = tribunalNormalizeText(item.text);
    return words.every((word) => haystack.includes(word));
  }).sort(byDate);
}
function tribunalDiaryFindRelevant(entries, input) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const description = typeof safe.description === "string" ? safe.description : "";
  const normalized = tribunalNormalizeText(description);
  const scored = [];
  for (const item of list) {
    if (!item || typeof item !== "object" || typeof item.text !== "string") continue;
    const score = tribunalPrecedentScore({ description: item.text }, normalized);
    if (score >= 2) scored.push({ entry: item, score });
  }
  scored.sort((a, b) => b.score - a.score || String(b.entry.date || "").localeCompare(String(a.entry.date || "")));
  return scored.map((item) => item.entry);
}
function tribunalDiaryTriggerSummary(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const byKind = {};
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const kind = typeof item.kind === "string" ? item.kind : "outro";
    byKind[kind] = (byKind[kind] || 0) + 1;
  }
  const stop = new Set(["para", "com", "quando", "depois", "muito", "hoje", "ontem", "fiquei", "estava", "senti", "vontade", "gatilho", "isso", "essa", "esse", "foi", "ter", "ser"]);
  const counts = {};
  for (const item of list) {
    if (!item || typeof item !== "object" || (item.kind !== "gatilho" && item.kind !== "vontade") || typeof item.text !== "string") continue;
    const words = tribunalNormalizeText(item.text).split(" ").filter((word) => word.length >= 4 && !stop.has(word));
    for (const word of new Set(words)) counts[word] = (counts[word] || 0) + 1;
  }
  let topTrigger = null;
  for (const word of Object.keys(counts)) {
    if (counts[word] >= 2 && (!topTrigger || counts[word] > topTrigger.count)) topTrigger = { word, count: counts[word] };
  }
  return { total: list.length, byKind, topTrigger };
}
function tribunalCaseDateLabel(caseRecord) {
  if (!caseRecord || typeof caseRecord.createdAt !== "string") return "";
  return tribunalFormatDate(caseRecord.createdAt.slice(0, 10));
}
// Fase 18 — Relato pós-situação e Tribunal RPG. O relato é um diário
// do Tribunal (mesma chave meus-estudos-tribunal-v1, mesma tabela
// tribunal_sync da Fase 12, sem migração): depois que a situação já
// aconteceu, ele conta em poucos toques o que foi, o que o diabo disse,
// o que o anjo disse e como terminou. Não é obrigatório, não tira ponto
// e não é um formulário longo — o texto é opcional. Os registros de
// Bem-estar continuam local-only e nunca entram aqui. O relato alimenta
// o RPG: resistir fortalece o anjo, ceder fortalece o diabo, e os dois
// advogados citam os relatos depois, com as palavras dele.
const TRIBUNAL_REPORT_SITUATION_LABELS = { festa: "Festa / encontro", vontade: "Vontade forte", gasto: "Gasto por impulso", estudo: "Deslize no estudo", outro: "Outro" };
const TRIBUNAL_REPORT_OUTCOME_LABELS = { resisti: "Resistiu", cedi: "Cedeu", "meio-termo": "Meio-termo" };
function tribunalReportAdd(entries, input, today) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const situations = ["festa", "vontade", "gasto", "estudo", "outro"];
  const outcomes = ["resisti", "cedi", "meio-termo"];
  const situation = situations.includes(safe.situation) ? safe.situation : "";
  const outcome = outcomes.includes(safe.outcome) ? safe.outcome : "";
  if (!situation) return { ok: false, error: "situacao-obrigatoria" };
  if (!outcome) return { ok: false, error: "resultado-obrigatorio" };
  const what = typeof safe.what === "string" ? safe.what.trim().slice(0, 140) : "";
  const where = typeof safe.where === "string" ? safe.where.trim().slice(0, 80) : "";
  const devilSaid = typeof safe.devilSaid === "string" ? safe.devilSaid.trim().slice(0, 140) : "";
  const angelSaid = typeof safe.angelSaid === "string" ? safe.angelSaid.trim().slice(0, 140) : "";
  const caseId = typeof safe.caseId === "string" ? safe.caseId.trim().slice(0, 80) : "";
  const date = tribunalIsValidDate(safe.date) ? safe.date : (tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10));
  const situationLabel = TRIBUNAL_REPORT_SITUATION_LABELS[situation] || "Outro";
  const outcomeLabel = TRIBUNAL_REPORT_OUTCOME_LABELS[outcome] || outcome;
  const text = what ? (where ? `${what} (${where})` : what) : `${situationLabel}${where ? ` em ${where}` : ""} — ${outcomeLabel.toLowerCase()}`;
  const entry = { id: `relato-${Date.now()}-${Math.random().toString(16).slice(2)}`, date, createdAt: new Date().toISOString(), persona: "todas", kind: "relato", text, postSituation: true, situation, outcome, devilSaid, angelSaid, caseId, where };
  return { ok: true, entry, entries: [...list, entry] };
}
// Fase 18 — quem vence o duelo é a maioria da banca (ou do júri, na
// audiência): o diabo defende fazer o que a vontade pede, o anjo defende
// a lei e a saúde. Permitido é vitória do diabo; negado ou com condições
// é vitória do anjo — com condições, o anjo vence segurando a vontade
// com uma regra. Empate não tem vencedor.
function tribunalDuelWinner(votes) {
  const majority = tribunalMajorityVerdict(votes);
  if (majority.tied) return { winner: "empate", verdict: majority.verdict, counts: majority.counts, tied: true, label: "Empate — a banca não chegou a um vencedor" };
  if (majority.verdict === "permitido") return { winner: "diabo", verdict: "permitido", counts: majority.counts, tied: false, label: "O diabo venceu o duelo 😈 — a tentação passou" };
  if (majority.verdict === "negado") return { winner: "anjo", verdict: "negado", counts: majority.counts, tied: false, label: "O anjo venceu o duelo 😇 — a lei ficou de pé" };
  return { winner: "anjo", verdict: "condicoes", counts: majority.counts, tied: false, label: "O anjo venceu o duelo 😇 — com condições" };
}
// Fase 18 — missões pequenas, uma por dia, sem obrigatoriedade e sem
// perda de ponto: escrever uma linha no diário, relatar uma situação e
// resistir uma vez. Fez, marca; não fez, fica para amanhã.
function tribunalRpgMissions(data, today) {
  const safe = data && typeof data === "object" ? data : {};
  const diary = Array.isArray(safe.diary) ? safe.diary : [];
  const day = typeof today === "string" ? today : "";
  const hasToday = (predicate) => diary.some((item) => item && typeof item === "object" && item.date === day && predicate(item));
  return [
    { id: "diario-hoje", text: "Escreva 1 linha no diário hoje", done: hasToday(() => true) },
    { id: "relato-hoje", text: "Relate 1 situação que já aconteceu", done: hasToday((item) => item.kind === "relato") },
    { id: "resistir-hoje", text: "Resista 1 vez e conte para o anjo", done: hasToday((item) => item.kind === "relato" && item.outcome === "resisti") }
  ];
}
// Fase 19 — Tribunal vira jogo de verdade: motor Phaser 3 na arena,
// batalha por turnos, XP, moedas, loja e fases. TODA a lógica do jogo
// é pura (sem DOM, sem Phaser, sem rede) e vive nestas funções, para
// poder ser testada no vitest — o Phaser só desenha a arena e chama
// estas funções. Sem voz falada. Sem perda de ponto por descansar ou
// pular: perder uma batalha não tira XP, moedas nem fase, e a batalha
// não decide o caso — o veredito continua saindo só no dia seguinte,
// com a cabeça fria (regra da Fase 15).
const TRIBUNAL_BATTLE_PHASER_VERSION = "3.80.1";
const TRIBUNAL_BATTLE_PHASER_CDN_URL = "https://cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js";
const TRIBUNAL_BATTLE_MOVES = {
  calma: { id: "calma", label: "Argumento da calma", attack: 12, text: "Você respira fundo: a vontade passa, a decisão fica." },
  lei: { id: "lei", label: "Lembrar a lei", attack: 14, text: "Você lembra a lei do álcool zero — ela continua valendo." },
  anjo: { id: "anjo", label: "Chamar o anjo", attack: 10, text: "O anjo lembra a sua última vitória e rebate o diabo." }
};
const TRIBUNAL_BATTLE_SHOP_ITEMS = {
  escudo: { id: "escudo", label: "Escudo da calma", price: 30, effect: "escudo", heal: 0, text: "Bloqueia o próximo golpe do diabo." },
  pocao: { id: "pocao", label: "Poção de foco", price: 20, effect: "cura", heal: 25, text: "Recupera 25 de HP do anjo." }
};
const TRIBUNAL_BATTLE_STAGE_NAMES = ["Primeira tentação", "Vontade na festa", "Noite longa", "O mês aperta", "Chefe: a maior tentação"];
function tribunalBattleGameInitial() {
  return { coins: 0, xp: 0, stage: 1, inventory: { escudo: 0, pocao: 0 }, missionsClaimed: {}, battlesWon: 0, battlesLost: 0, lastBattle: null };
}
function tribunalBattleXpLevel(xp) {
  const clean = Number.isSafeInteger(xp) && xp >= 0 ? xp : 0;
  const level = 1 + Math.floor(clean / 100);
  const titles = { 1: "Aprendiz", 2: "Guardião", 3: "Sentinela", 4: "Campeão" };
  return { xp: clean, level, title: titles[level] || "Lenda", xpIntoLevel: clean - (level - 1) * 100, xpForNext: 100 };
}
function tribunalBattleAngelStats(game) {
  const safe = game && typeof game === "object" ? game : {};
  const levelInfo = tribunalBattleXpLevel(safe.xp);
  const level = levelInfo.level;
  return { hp: 60 + 10 * (level - 1), attack: 12 + 2 * (level - 1), defense: 3 + (level - 1), level, title: levelInfo.title };
}
function tribunalBattleStage(number) {
  const n = Number.isSafeInteger(number) && number >= 1 ? number : 1;
  const isBoss = n % 5 === 0;
  const bossTier = Math.floor(n / 5);
  const names = TRIBUNAL_BATTLE_STAGE_NAMES;
  const name = n <= 5 ? names[n - 1] : `Fase ${n} — ${names[(n - 1) % 5]}`;
  return {
    stage: n, name, isBoss,
    devilHp: isBoss ? 120 + 20 * (bossTier - 1) : 40 + 15 * (n - 1),
    devilAttack: isBoss ? 16 + 2 * (bossTier - 1) : 8 + 2 * (n - 1),
    devilDefense: isBoss ? 5 : 2 + Math.floor((n - 1) / 2),
    rewardCoins: isBoss ? 50 : 15 + 5 * n,
    rewardXp: isBoss ? 50 : 20 + 5 * n
  };
}
function tribunalBattleStrongestTemptation(diary) {
  const list = Array.isArray(diary) ? diary : [];
  const counts = {};
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const isTemptation = (item.kind === "relato" && item.outcome === "cedi") || item.kind === "vontade" || item.kind === "gatilho";
    if (!isTemptation) continue;
    const situation = typeof item.situation === "string" && item.situation ? item.situation : "outro";
    counts[situation] = (counts[situation] || 0) + 1;
  }
  let best = null;
  let bestCount = 0;
  for (const situation of Object.keys(counts)) {
    if (counts[situation] > bestCount) { best = situation; bestCount = counts[situation]; }
  }
  if (!best) return null;
  const label = TRIBUNAL_REPORT_SITUATION_LABELS[best] || "Outra tentação";
  return { situation: best, count: bestCount, text: `${label} — a sua tentação mais forte até aqui (${bestCount} ${bestCount === 1 ? "vez" : "vezes"} registrada${bestCount === 1 ? "" : "s"})` };
}
function tribunalBattleVariance(seed) {
  const n = Number.isSafeInteger(seed) ? seed : 0;
  return ((n % 5) + 5) % 5 - 2;
}
function tribunalBattleDamage(attack, defense, seed) {
  const power = Number.isFinite(attack) ? attack : 0;
  const guard = Number.isFinite(defense) ? defense : 0;
  return Math.max(1, Math.round(power - guard + tribunalBattleVariance(seed)));
}
function tribunalBattleStart(game, diary) {
  const safe = game && typeof game === "object" ? game : tribunalBattleGameInitial();
  const stageInfo = tribunalBattleStage(safe.stage);
  const angel = tribunalBattleAngelStats(safe);
  const temptation = tribunalBattleStrongestTemptation(diary);
  const battle = {
    stage: stageInfo.stage, stageName: stageInfo.name, isBoss: stageInfo.isBoss,
    angelHp: angel.hp, angelMaxHp: angel.hp, devilHp: stageInfo.devilHp, devilMaxHp: stageInfo.devilHp,
    angelAttack: angel.attack, angelDefense: angel.defense,
    devilAttack: stageInfo.devilAttack, devilDefense: stageInfo.devilDefense,
    turn: "anjo", status: "em-andamento", result: null, movesUsed: 0, shield: false,
    temptation: temptation ? temptation.text : "",
    log: [`Fase ${stageInfo.stage} — ${stageInfo.name}. O diabo aparece${temptation ? ` com a sua tentação mais forte: ${temptation.text}` : ""}.`]
  };
  return { ok: true, battle };
}
function tribunalBattlePlayerMove(battle, moveId, game) {
  if (!battle || typeof battle !== "object" || battle.status !== "em-andamento") return { ok: false, error: "batalha-encerrada" };
  const move = TRIBUNAL_BATTLE_MOVES[moveId];
  if (!move) return { ok: false, error: "golpe-invalido" };
  const next = { ...battle, log: [...(Array.isArray(battle.log) ? battle.log : [])] };
  const events = [];
  const hit = tribunalBattleDamage(move.attack + (next.angelAttack - 12), next.devilDefense, next.movesUsed + next.stage);
  next.devilHp = Math.max(0, next.devilHp - hit);
  next.movesUsed += 1;
  const playerLine = `${move.label}: ${move.text} Dano ${hit} no diabo.`;
  next.log.push(playerLine);
  events.push(playerLine);
  if (next.devilHp <= 0) {
    next.status = "vitoria";
    next.result = "vitoria";
    const winLine = "Vitória do anjo! A tentação perdeu desta vez — sem bronca, só o jogo.";
    next.log.push(winLine);
    events.push(winLine);
    return { ok: true, battle: next, events };
  }
  const devilHit = tribunalBattleDamage(next.devilAttack, next.angelDefense, next.movesUsed + 100 + next.stage);
  if (next.shield) {
    next.shield = false;
    const blockLine = "O Escudo da calma bloqueou o golpe do diabo!";
    next.log.push(blockLine);
    events.push(blockLine);
  } else {
    next.angelHp = Math.max(0, next.angelHp - devilHit);
    const devilLine = `O diabo contra-ataca com uma tentação. Dano ${devilHit} no anjo.`;
    next.log.push(devilLine);
    events.push(devilLine);
    if (next.angelHp <= 0) {
      next.status = "derrota";
      next.result = "derrota";
      const loseLine = "O diabo venceu esta batalha — nada se perde: sem ponto perdido, sem bronca. Tente de novo quando quiser.";
      next.log.push(loseLine);
      events.push(loseLine);
    }
  }
  return { ok: true, battle: next, events };
}
function tribunalBattleUseItem(battle, game, itemId) {
  if (!battle || typeof battle !== "object" || battle.status !== "em-andamento") return { ok: false, error: "batalha-encerrada" };
  const item = TRIBUNAL_BATTLE_SHOP_ITEMS[itemId];
  if (!item) return { ok: false, error: "item-invalido" };
  const safe = game && typeof game === "object" ? game : tribunalBattleGameInitial();
  const inventory = safe.inventory && typeof safe.inventory === "object" ? safe.inventory : { escudo: 0, pocao: 0 };
  const count = Number.isSafeInteger(inventory[itemId]) && inventory[itemId] > 0 ? inventory[itemId] : 0;
  if (count <= 0) return { ok: false, error: "sem-item" };
  const nextBattle = { ...battle, log: [...(Array.isArray(battle.log) ? battle.log : [])] };
  const nextGame = { ...safe, inventory: { ...inventory, [itemId]: count - 1 } };
  if (item.effect === "escudo") {
    if (nextBattle.shield) return { ok: false, error: "escudo-ativo" };
    nextBattle.shield = true;
    nextBattle.log.push("Escudo da calma ativado — o próximo golpe do diabo será bloqueado.");
    return { ok: true, battle: nextBattle, game: nextGame, events: ["Escudo da calma ativado — o próximo golpe do diabo será bloqueado."] };
  }
  if (nextBattle.angelHp >= nextBattle.angelMaxHp) return { ok: false, error: "hp-cheio" };
  nextBattle.angelHp = Math.min(nextBattle.angelMaxHp, nextBattle.angelHp + item.heal);
  nextBattle.log.push(`Poção de foco: o anjo recuperou ${item.heal} de HP.`);
  return { ok: true, battle: nextBattle, game: nextGame, events: [`Poção de foco: o anjo recuperou ${item.heal} de HP.`] };
}
function tribunalBattleFinish(battle, game, today) {
  if (!battle || typeof battle !== "object" || battle.status === "em-andamento") return { ok: false, error: "batalha-em-andamento" };
  const safe = game && typeof game === "object" ? game : tribunalBattleGameInitial();
  const stageInfo = tribunalBattleStage(battle.stage);
  const won = battle.result === "vitoria";
  const rewards = won ? { coins: stageInfo.rewardCoins, xp: stageInfo.rewardXp } : { coins: 0, xp: 0 };
  const day = typeof today === "string" ? today : "";
  const cleanCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const next = {
    ...safe,
    coins: cleanCount(safe.coins) + rewards.coins,
    xp: cleanCount(safe.xp) + rewards.xp,
    stage: won ? stageInfo.stage + 1 : stageInfo.stage,
    battlesWon: cleanCount(safe.battlesWon) + (won ? 1 : 0),
    battlesLost: cleanCount(safe.battlesLost) + (won ? 0 : 1),
    lastBattle: { stage: stageInfo.stage, result: battle.result, date: day, rewardCoins: rewards.coins, rewardXp: rewards.xp }
  };
  return { ok: true, game: next, rewards, won };
}
function tribunalBattleShopBuy(game, itemId) {
  const item = TRIBUNAL_BATTLE_SHOP_ITEMS[itemId];
  if (!item) return { ok: false, error: "item-invalido" };
  const safe = game && typeof game === "object" ? game : tribunalBattleGameInitial();
  const coins = Number.isSafeInteger(safe.coins) && safe.coins >= 0 ? safe.coins : 0;
  if (coins < item.price) return { ok: false, error: "sem-moedas" };
  const inventory = safe.inventory && typeof safe.inventory === "object" ? safe.inventory : { escudo: 0, pocao: 0 };
  const count = Number.isSafeInteger(inventory[itemId]) && inventory[itemId] >= 0 ? inventory[itemId] : 0;
  const next = { ...safe, coins: coins - item.price, inventory: { ...inventory, [itemId]: count + 1 } };
  return { ok: true, game: next, item };
}
function tribunalBattleMissions(game, data, today) {
  const safeGame = game && typeof game === "object" ? game : tribunalBattleGameInitial();
  const safe = data && typeof data === "object" ? data : {};
  const diary = Array.isArray(safe.diary) ? safe.diary : [];
  const day = typeof today === "string" ? today : "";
  const hasToday = (predicate) => diary.some((item) => item && typeof item === "object" && item.date === day && predicate(item));
  const lastBattle = safeGame.lastBattle && typeof safeGame.lastBattle === "object" ? safeGame.lastBattle : null;
  return [
    { id: "batalha-hoje", text: "Vença 1 batalha na arena hoje", rewardCoins: 10, rewardXp: 10, done: Boolean(lastBattle && lastBattle.date === day && lastBattle.result === "vitoria") },
    { id: "relato-hoje", text: "Relate 1 situação que já aconteceu", rewardCoins: 10, rewardXp: 10, done: hasToday((item) => item.kind === "relato") },
    { id: "resistir-hoje", text: "Resista 1 vez e conte para o anjo", rewardCoins: 15, rewardXp: 15, done: hasToday((item) => item.kind === "relato" && item.outcome === "resisti") }
  ];
}
function tribunalBattleClaimMission(game, missionId, data, today) {
  const safe = game && typeof game === "object" ? game : tribunalBattleGameInitial();
  const day = typeof today === "string" ? today : "";
  const missions = tribunalBattleMissions(safe, data, day);
  const mission = missions.find((item) => item.id === missionId);
  if (!mission) return { ok: false, error: "missao-invalida" };
  if (!mission.done) return { ok: false, error: "missao-incompleta" };
  const claimed = safe.missionsClaimed && typeof safe.missionsClaimed === "object" ? safe.missionsClaimed : {};
  const key = `${day}:${missionId}`;
  if (claimed[key]) return { ok: false, error: "ja-resgatada" };
  const next = {
    ...safe,
    coins: (Number.isSafeInteger(safe.coins) && safe.coins >= 0 ? safe.coins : 0) + mission.rewardCoins,
    xp: (Number.isSafeInteger(safe.xp) && safe.xp >= 0 ? safe.xp : 0) + mission.rewardXp,
    missionsClaimed: { ...claimed, [key]: true }
  };
  return { ok: true, game: next, rewards: { coins: mission.rewardCoins, xp: mission.rewardXp }, mission };
}
function tribunalBattleShouldUsePhaser(env) {
  const safe = env && typeof env === "object" ? env : {};
  const reducedMotion = safe.reducedMotion === true;
  if (safe.hasPhaser !== true) return { usePhaser: false, reason: "phaser-indisponivel", fallback: "dom", reducedMotion };
  return { usePhaser: true, reason: "phaser-disponivel", fallback: null, reducedMotion };
}
// Fase 19 — cola fina entre a lógica pura e o Phaser/DOM. O Phaser
// só desenha: os botões do DOM é que jogam, chamando as funções
// puras acima. Se o Phaser não carregar (offline, CDN fora do ar), a
// batalha continua nos botões — nunca fica tela em branco. O jogo só
// é carregado quando o Tribunal abre (lazy), para o resto do site
// continuar leve. Sem voz falada.
let tribunalBattlePhaserGame = null;
let tribunalBattlePhaserLoading = null;
let tribunalBattleCurrent = null;
function tribunalBattleLoadPhaser() {
  if (typeof window !== "undefined" && window.Phaser) return Promise.resolve(true);
  if (tribunalBattlePhaserLoading) return tribunalBattlePhaserLoading;
  tribunalBattlePhaserLoading = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = TRIBUNAL_BATTLE_PHASER_CDN_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Phaser));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return tribunalBattlePhaserLoading;
}
function tribunalBattleCreateGame(containerId) {
  if (typeof Phaser === "undefined") return { ok: false, error: "phaser-indisponivel" };
  const container = byId(containerId);
  if (!container) return { ok: false, error: "sem-container" };
  if (tribunalBattlePhaserGame) return { ok: true, reused: true };
  const reduced = tribunalDuelPrefersReducedMotion();
  const config = {
    type: Phaser.AUTO,
    parent: containerId,
    width: 360,
    height: 240,
    backgroundColor: "#1d2b53",
    scene: {
      key: "ArenaScene",
      create: function () {
        this.add.rectangle(180, 120, 360, 240, 0x1d2b53);
        this.add.text(180, 20, "Arena do Tribunal", { fontSize: "18px", color: "#ffffff" }).setOrigin(0.5, 0.5);
        this.devilText = this.add.text(80, 115, "😈", { fontSize: "64px" }).setOrigin(0.5, 0.5);
        this.angelText = this.add.text(280, 115, "😇", { fontSize: "64px" }).setOrigin(0.5, 0.5);
        this.add.text(80, 175, "Diabo", { fontSize: "14px", color: "#ffb3b3" }).setOrigin(0.5, 0.5);
        this.add.text(280, 175, "Anjo", { fontSize: "14px", color: "#b3ffd9" }).setOrigin(0.5, 0.5);
        this.devilHpBar = this.add.graphics();
        this.angelHpBar = this.add.graphics();
        this.battleText = this.add.text(180, 215, "", { fontSize: "13px", color: "#ffffff" }).setOrigin(0.5, 0.5);
        if (!reduced) {
          this.tweens.add({ targets: this.devilText, y: 105, duration: 1200, yoyo: true, repeat: -1, ease: "Sine.inOut" });
          this.tweens.add({ targets: this.angelText, y: 105, duration: 1200, yoyo: true, repeat: -1, ease: "Sine.inOut", delay: 600 });
        }
      },
      update: function () {
        const battle = tribunalBattleCurrent;
        if (!battle || !this.devilHpBar || !this.angelHpBar) return;
        const drawBar = (graphics, x, hp, maxHp, color) => {
          graphics.clear();
          graphics.fillStyle(0x000000, 0.5);
          graphics.fillRect(x, 190, 120, 10);
          graphics.fillStyle(color, 1);
          graphics.fillRect(x, 190, Math.max(0, Math.round((120 * hp) / Math.max(1, maxHp))), 10);
        };
        drawBar(this.devilHpBar, 20, battle.devilHp, battle.devilMaxHp, 0xff5555);
        drawBar(this.angelHpBar, 220, battle.angelHp, battle.angelMaxHp, 0x55ff88);
        if (this.battleText) this.battleText.setText(battle.status === "em-andamento" ? `Fase ${battle.stage} — sua vez` : battle.status === "vitoria" ? "Vitória do anjo! 😇" : "O diabo venceu desta vez 😈");
      }
    }
  };
  tribunalBattlePhaserGame = new Phaser.Game(config);
  return { ok: true, game: tribunalBattlePhaserGame };
}
function tribunalBattleInitArena() {
  const container = byId("tribunal-battle-canvas");
  if (!container) return;
  if (tribunalBattlePhaserGame || tribunalBattlePhaserLoading) return;
  tribunalBattlePhaserLoading = tribunalBattleLoadPhaser().then((loaded) => {
    const fallback = byId("tribunal-battle-fallback");
    if (!loaded) {
      if (fallback) fallback.textContent = "O motor do jogo (Phaser) não carregou — sem internet, talvez. A batalha continua nos botões abaixo, do mesmo jeito.";
      return false;
    }
    if (fallback) fallback.remove();
    const created = tribunalBattleCreateGame("tribunal-battle-canvas");
    return created.ok;
  });
}
function tribunalBattleRender() {
  const game = tribunalData.game || tribunalBattleGameInitial();
  const levelInfo = tribunalBattleXpLevel(game.xp);
  const wallet = byId("tribunal-battle-wallet");
  if (wallet) wallet.textContent = `🪙 ${game.coins} moedas · ✨ ${game.xp} XP · Nível do Anjo ${levelInfo.level} · ${levelInfo.title} · Fase ${game.stage} · 🏆 ${game.battlesWon} ${game.battlesWon === 1 ? "vitória" : "vitórias"}`;
  const status = byId("tribunal-battle-status");
  const hp = byId("tribunal-battle-hp");
  const battle = tribunalBattleCurrent;
  if (battle) {
    if (hp) hp.textContent = `😇 Anjo ${battle.angelHp}/${battle.angelMaxHp} HP · 😈 Diabo ${battle.devilHp}/${battle.devilMaxHp} HP — Fase ${battle.stage}: ${battle.stageName}`;
    if (status) status.textContent = battle.log[battle.log.length - 1] || "";
  } else {
    if (hp) hp.textContent = "Nenhuma batalha em andamento — comece uma quando quiser. Não é obrigatório.";
    if (status) status.textContent = "";
  }
  const startBtn = byId("tribunal-battle-start");
  if (startBtn) startBtn.disabled = Boolean(battle && battle.status === "em-andamento");
  for (const moveId of Object.keys(TRIBUNAL_BATTLE_MOVES)) {
    const btn = byId(`tribunal-battle-move-${moveId}`);
    if (btn) btn.disabled = !battle || battle.status !== "em-andamento";
  }
  for (const itemId of Object.keys(TRIBUNAL_BATTLE_SHOP_ITEMS)) {
    const count = byId(`tribunal-battle-count-${itemId}`);
    if (count) count.textContent = String((game.inventory && game.inventory[itemId]) || 0);
    const useBtn = byId(`tribunal-battle-item-${itemId}`);
    if (useBtn) useBtn.disabled = !battle || battle.status !== "em-andamento" || ((game.inventory && game.inventory[itemId]) || 0) <= 0;
    const buyBtn = byId(`tribunal-battle-buy-${itemId}`);
    if (buyBtn) {
      buyBtn.disabled = game.coins < TRIBUNAL_BATTLE_SHOP_ITEMS[itemId].price;
      buyBtn.textContent = `Comprar ${TRIBUNAL_BATTLE_SHOP_ITEMS[itemId].label} — ${TRIBUNAL_BATTLE_SHOP_ITEMS[itemId].price} 🪙`;
    }
  }
  const missionsList = byId("tribunal-battle-missions");
  if (missionsList) {
    missionsList.replaceChildren();
    const today = studyDateValue();
    for (const mission of tribunalBattleMissions(game, tribunalData, today)) {
      const item = document.createElement("li");
      item.className = `tribunal-rpg-mission${mission.done ? " is-done" : ""}`;
      const claimed = Boolean(game.missionsClaimed && game.missionsClaimed[`${today}:${mission.id}`]);
      item.textContent = `${mission.done ? "✅" : "○"} ${mission.text} — recompensa: ${mission.rewardCoins} 🪙 + ${mission.rewardXp} ✨${claimed ? " (resgatada)" : ""}`;
      if (mission.done && !claimed) {
        const claim = document.createElement("button");
        claim.type = "button";
        claim.className = "subtle-button";
        claim.textContent = "Resgatar";
        claim.addEventListener("click", () => tribunalBattleClaimClick(mission.id));
        item.append(" ", claim);
      }
      missionsList.append(item);
    }
  }
}
function tribunalBattleStartClick() {
  const started = tribunalBattleStart(tribunalData.game, tribunalData.diary);
  if (!started.ok) return;
  tribunalBattleCurrent = started.battle;
  tribunalBattleRender();
}
function tribunalBattleApplyFinish() {
  if (!tribunalBattleCurrent) return;
  const today = studyDateValue();
  const finished = tribunalBattleFinish(tribunalBattleCurrent, tribunalData.game, today);
  if (!finished.ok) return;
  tribunalData.game = finished.game;
  if (finished.won) tribunalData.duel = tribunalDuelChoose(tribunalData.duel, "anjo").duel;
  saveTribunalData();
  renderTribunal();
}
function tribunalBattleMoveClick(moveId) {
  if (!tribunalBattleCurrent) return;
  const result = tribunalBattlePlayerMove(tribunalBattleCurrent, moveId, tribunalData.game);
  if (!result.ok) return;
  tribunalBattleCurrent = result.battle;
  if (result.battle.status !== "em-andamento") { tribunalBattleApplyFinish(); return; }
  tribunalBattleRender();
}
function tribunalBattleItemClick(itemId) {
  if (!tribunalBattleCurrent) return;
  const result = tribunalBattleUseItem(tribunalBattleCurrent, tribunalData.game, itemId);
  const status = byId("tribunal-battle-status");
  if (!result.ok) {
    if (status) status.textContent = result.error === "sem-item" ? "Você não tem esse item — compre na loja com as moedas." : result.error === "hp-cheio" ? "O anjo já está com o HP cheio." : "O escudo já está ativado.";
    return;
  }
  tribunalBattleCurrent = result.battle;
  tribunalData.game = result.game;
  saveTribunalData();
  tribunalBattleRender();
}
function tribunalBattleBuyClick(itemId) {
  const result = tribunalBattleShopBuy(tribunalData.game, itemId);
  const status = byId("tribunal-battle-status");
  if (!result.ok) {
    if (status) status.textContent = result.error === "sem-moedas" ? "Faltam moedas — vença batalhas e resgate missões para ganhar mais." : "Item desconhecido.";
    return;
  }
  tribunalData.game = result.game;
  saveTribunalData();
  if (status) status.textContent = `${result.item.label} comprado — está no seu inventário.`;
  tribunalBattleRender();
}
function tribunalBattleClaimClick(missionId) {
  const today = studyDateValue();
  const result = tribunalBattleClaimMission(tribunalData.game, missionId, tribunalData, today);
  if (!result.ok) return;
  tribunalData.game = result.game;
  saveTribunalData();
  renderTribunal();
}
function initialTribunalData() {
  return { version: 1, causesVersion: 1, updatedAt: null, laws: tribunalDefaultLaws(), cases: [], breaches: [], hearings: [], diary: [], duel: tribunalDuelInitial(), game: tribunalBattleGameInitial() };
}
function normalizeTribunalData(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return initialTribunalData();
  const isDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const cleanText = (text, max) => typeof text === "string" ? text.trim().slice(0, max) : "";
  const cleanId = (item) => typeof item.id === "string" ? item.id.slice(0, 80) : "";
  const cleanLaws = Array.isArray(value.laws) ? value.laws.filter((item) => item && typeof item === "object" && cleanId(item) && isDate(item.startDate) && isDate(item.endDate)).map((item) => ({
    id: cleanId(item), title: cleanText(item.title, 80) || "Lei", text: cleanText(item.text, 280), reason: cleanText(item.reason, 140),
    startDate: item.startDate, endDate: item.endDate, status: item.status === "expirada" ? "expirada" : "ativa",
    pendingChange: item.pendingChange && typeof item.pendingChange === "object" && typeof item.pendingChange.requestedAt === "string" ? { patch: item.pendingChange.patch && typeof item.pendingChange.patch === "object" ? item.pendingChange.patch : {}, requestedAt: item.pendingChange.requestedAt, reason: cleanText(item.pendingChange.reason, 280), requestedBy: typeof item.pendingChange.requestedBy === "string" ? item.pendingChange.requestedBy.slice(0, 80) : "você" } : null,
    history: Array.isArray(item.history) ? item.history.filter((entry) => entry && typeof entry === "object").map((entry) => ({ requestedAt: typeof entry.requestedAt === "string" ? entry.requestedAt.slice(0, 30) : "", requestedBy: typeof entry.requestedBy === "string" ? entry.requestedBy.slice(0, 80) : "você", reason: cleanText(entry.reason, 280), appliedAt: typeof entry.appliedAt === "string" ? entry.appliedAt.slice(0, 30) : "", patch: entry.patch && typeof entry.patch === "object" ? entry.patch : {} })) : []
  })) : [];
  const cleanCases = Array.isArray(value.cases) ? value.cases.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), type: ["carro", "alcool", "financas", "saude", "outro"].includes(item.type) ? item.type : "outro",
    description: cleanText(item.description, 280), amountCents: Number.isSafeInteger(item.amountCents) && item.amountCents >= 0 ? item.amountCents : null,
    createdAt: typeof item.createdAt === "string" ? item.createdAt.slice(0, 30) : "", verdict: ["permitido", "negado", "condicoes"].includes(item.verdict) ? item.verdict : "condicoes",
    reason: cleanText(item.reason, 400), lawId: typeof item.lawId === "string" ? item.lawId.slice(0, 80) : null,
    argFor: cleanText(item.argFor, 280), argAgainst: cleanText(item.argAgainst, 280),
    criteria: item.criteria && typeof item.criteria === "object" ? tribunalCriteriaScore(item.criteria).per : { saude: 0, custo: 0, gatilho: 0, urgencia: 0 },
    criteriaTotal: Number.isSafeInteger(item.criteriaTotal) ? item.criteriaTotal : tribunalCriteriaScore(item.criteria).total,
    votes: Array.isArray(item.votes) ? item.votes.filter((vote) => vote && typeof vote === "object" && ["permitido", "negado", "condicoes"].includes(vote.vote)).map((vote) => ({ member: typeof vote.member === "string" ? vote.member.slice(0, 40) : "", vote: vote.vote, reason: cleanText(vote.reason, 400) })) : [],
    criteriaInfluence: cleanText(item.criteriaInfluence, 280),
    devilTemptation: cleanText(item.devilTemptation, 400) || cleanText(item.devilsAdvocate, 400),
    angelDefense: cleanText(item.angelDefense, 400),
    blindMode: item.blindMode === true,
    blindVerdict: ["permitido", "negado", "condicoes"].includes(item.blindVerdict) ? item.blindVerdict : null,
    trustedPerson: cleanText(item.trustedPerson, 80),
    voteDate: isDate(item.voteDate) ? item.voteDate : "",
    coherenceJustification: cleanText(item.coherenceJustification, 280),
    coherenceNote: cleanText(item.coherenceNote, 400),
    diaryCitations: Array.isArray(item.diaryCitations) ? item.diaryCitations.filter((entry) => entry && typeof entry === "object").map((entry) => ({ entryId: typeof entry.entryId === "string" ? entry.entryId.slice(0, 80) : "", date: isDate(entry.date) ? entry.date : "", text: cleanText(entry.text, 280) })) : [],
    appeal: item.appeal && typeof item.appeal === "object" ? {
      argument: cleanText(item.appeal.argument, 280),
      outcome: ["mantido", "condicoes", "permitido"].includes(item.appeal.outcome) ? item.appeal.outcome : null,
      reason: cleanText(item.appeal.reason, 400),
      // Recurso da Fase 9 não tinha status: ele decidia na hora, então é
      // um recurso já decidido. Recurso da Fase 13 tem status aguardando
      // até a audiência.
      status: item.appeal.status === "aguardando" ? "aguardando" : "decidida",
      hearingDate: isDate(item.appeal.hearingDate) ? item.appeal.hearingDate : "",
      externalReview: cleanText(item.appeal.externalReview, 400),
      sources: cleanText(item.appeal.sources, 400),
      jury: item.appeal.jury && typeof item.appeal.jury === "object" ? { votes: Array.isArray(item.appeal.jury.votes) ? item.appeal.jury.votes.filter((vote) => vote && typeof vote === "object").map((vote) => ({ juror: typeof vote.juror === "string" ? vote.juror.slice(0, 40) : "", vote: ["permitido", "negado", "condicoes"].includes(vote.vote) ? vote.vote : "condicoes", reason: cleanText(vote.reason, 280) })) : [], majority: ["permitido", "negado", "condicoes"].includes(item.appeal.jury.majority) ? item.appeal.jury.majority : null, counts: item.appeal.jury.counts && typeof item.appeal.jury.counts === "object" ? item.appeal.jury.counts : null } : null
    } : null
  })) : [];
  const cleanBreaches = Array.isArray(value.breaches) ? value.breaches.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), lawId: typeof item.lawId === "string" ? item.lawId.slice(0, 80) : "", date: isDate(item.date) ? item.date : "",
    what: cleanText(item.what, 280), measureId: typeof item.measureId === "string" ? item.measureId.slice(0, 80) : "",
    measureTitle: cleanText(item.measureTitle, 120), dueDate: isDate(item.dueDate) ? item.dueDate : "", done: item.done === true
  })) : [];
  const cleanHearings = Array.isArray(value.hearings) ? value.hearings.filter((item) => item && typeof item === "object" && cleanId(item) && isDate(item.hearingDate)).map((item) => ({
    id: cleanId(item), caseId: typeof item.caseId === "string" ? item.caseId.slice(0, 80) : "",
    caseDescription: cleanText(item.caseDescription, 280),
    caseType: ["carro", "alcool", "financas", "saude", "outro"].includes(item.caseType) ? item.caseType : "outro",
    originalVerdict: ["permitido", "negado", "condicoes"].includes(item.originalVerdict) ? item.originalVerdict : "condicoes",
    argument: cleanText(item.argument, 280),
    appealDate: isDate(item.appealDate) ? item.appealDate : "", hearingDate: item.hearingDate,
    status: item.status === "realizada" ? "realizada" : "aguardando",
    decision: ["mantido", "condicoes", "permitido"].includes(item.decision) ? item.decision : null,
    reason: cleanText(item.reason, 400), externalReview: cleanText(item.externalReview, 400),
    sources: cleanText(item.sources, 400),
    jury: item.jury && typeof item.jury === "object" ? { votes: Array.isArray(item.jury.votes) ? item.jury.votes.filter((vote) => vote && typeof vote === "object").map((vote) => ({ juror: typeof vote.juror === "string" ? vote.juror.slice(0, 40) : "", vote: ["permitido", "negado", "condicoes"].includes(vote.vote) ? vote.vote : "condicoes", reason: cleanText(vote.reason, 280) })) : [], majority: ["permitido", "negado", "condicoes"].includes(item.jury.majority) ? item.jury.majority : null, counts: item.jury.counts && typeof item.jury.counts === "object" ? item.jury.counts : null } : null,
    decidedAt: isDate(item.decidedAt) ? item.decidedAt : ""
  })) : [];
  // updatedAt é o carimbo da última escrita, usado pela sincronização da
  // Fase 12 (última escrita vence). Dados da Fase 9/11 não têm o campo:
  // se já há conteúdo local, carimba com agora, para o conteúdo que já
  // existe não perder para uma cópia vazia do servidor. Dado vazio ou
  // inválido volta para o padrão, com updatedAt null.
  const rawUpdatedAt = typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)) ? value.updatedAt : null;
  const hasLegacyContent = Array.isArray(value.laws) || Array.isArray(value.cases) || Array.isArray(value.breaches) || Array.isArray(value.hearings);
  const cleanDiary = Array.isArray(value.diary) ? value.diary.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), date: isDate(item.date) ? item.date : "",
    createdAt: typeof item.createdAt === "string" ? item.createdAt.slice(0, 30) : "",
    persona: ["todas", "diabo", "anjo", "juiz", "psicologo", "consultor"].includes(item.persona) ? item.persona : "todas",
    kind: ["vontade", "gatilho", "vitoria", "deslize", "gasto", "estudo", "relato", "outro"].includes(item.kind) ? item.kind : "outro",
    text: cleanText(item.text, 280),
    // Fase 18 — relato pós-situação: os campos extras viajam junto com o
    // diário na mesma chave e na mesma tabela tribunal_sync, sem migração.
    postSituation: item.postSituation === true,
    situation: ["festa", "vontade", "gasto", "estudo", "outro"].includes(item.situation) ? item.situation : "",
    outcome: ["resisti", "cedi", "meio-termo"].includes(item.outcome) ? item.outcome : "",
    devilSaid: cleanText(item.devilSaid, 140),
    angelSaid: cleanText(item.angelSaid, 140),
    caseId: typeof item.caseId === "string" ? item.caseId.slice(0, 80) : "",
    where: cleanText(item.where, 80)
  })) : [];
  // Fase 18b — duelo anjo x diabo: escolhas registradas e data da última
  // saudação. Dados antigos sem o campo ganham o padrão, sem quebrar.
  const cleanDuel = value.duel && typeof value.duel === "object" ? {
    resisted: Number.isSafeInteger(value.duel.resisted) && value.duel.resisted >= 0 ? value.duel.resisted : 0,
    ceded: Number.isSafeInteger(value.duel.ceded) && value.duel.ceded >= 0 ? value.duel.ceded : 0,
    greetedDate: isDate(value.duel.greetedDate) ? value.duel.greetedDate : ""
  } : tribunalDuelInitial();
  // Fase 19 — estado do jogo (moedas, XP, fase, inventário, missões
  // resgatadas, batalhas): vive dentro do mesmo objeto do Tribunal, na
  // mesma chave meus-estudos-tribunal-v1 e na mesma tabela tribunal_sync,
  // sem migração. Dados antigos sem o campo ganham o padrão.
  const rawGame = value.game && typeof value.game === "object" ? value.game : {};
  const rawInventory = rawGame.inventory && typeof rawGame.inventory === "object" ? rawGame.inventory : {};
  const cleanCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const rawClaimed = rawGame.missionsClaimed && typeof rawGame.missionsClaimed === "object" ? rawGame.missionsClaimed : {};
  const missionsClaimed = {};
  for (const key of Object.keys(rawClaimed)) if (rawClaimed[key] === true) missionsClaimed[key.slice(0, 40)] = true;
  const cleanGame = {
    coins: cleanCount(rawGame.coins),
    xp: cleanCount(rawGame.xp),
    stage: Number.isSafeInteger(rawGame.stage) && rawGame.stage >= 1 ? rawGame.stage : 1,
    inventory: { escudo: cleanCount(rawInventory.escudo), pocao: cleanCount(rawInventory.pocao) },
    missionsClaimed,
    battlesWon: cleanCount(rawGame.battlesWon),
    battlesLost: cleanCount(rawGame.battlesLost),
    lastBattle: rawGame.lastBattle && typeof rawGame.lastBattle === "object" && Number.isSafeInteger(rawGame.lastBattle.stage) && ["vitoria", "derrota"].includes(rawGame.lastBattle.result) ? { stage: rawGame.lastBattle.stage, result: rawGame.lastBattle.result, date: isDate(rawGame.lastBattle.date) ? rawGame.lastBattle.date : "", rewardCoins: cleanCount(rawGame.lastBattle.rewardCoins), rewardXp: cleanCount(rawGame.lastBattle.rewardXp) } : null
  };
  return { version: 1, causesVersion: Number.isSafeInteger(value.causesVersion) && value.causesVersion > 0 ? value.causesVersion : 1, updatedAt: rawUpdatedAt || (hasLegacyContent ? new Date().toISOString() : null), laws: cleanLaws.length ? cleanLaws : tribunalDefaultLaws(), cases: cleanCases, breaches: cleanBreaches, hearings: cleanHearings, diary: cleanDiary, duel: cleanDuel, game: cleanGame };
}
function loadTribunalData() {
  try {
    const raw = localStorage.getItem(TRIBUNAL_STORAGE_KEY);
    if (!raw) return initialTribunalData();
    return normalizeTribunalData(JSON.parse(raw));
  } catch { return initialTribunalData(); }
}
function persistTribunalData() {
  try { localStorage.setItem(TRIBUNAL_STORAGE_KEY, JSON.stringify(tribunalData)); return true; }
  catch (error) { console.error("Não foi possível salvar os dados do Tribunal.", error); showToast("Não foi possível salvar os dados do Tribunal neste dispositivo."); return false; }
}
function saveTribunalData() {
  // Toda mudança local carimba a hora: é o updatedAt que decide a
  // última escrita na sincronização da Fase 12.
  tribunalData.updatedAt = new Date().toISOString();
  if (!persistTribunalData()) return false;
  tribunalSyncDirty = true;
  tribunalScheduleSyncUpload();
  return true;
}
let tribunalData = loadTribunalData();
function tribunalUid() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
// Fase 12 — sincronização do Tribunal pelo Supabase.
// Regra de mesclagem (última escrita vence, por updatedAt):
// - sem login ou sem conexão: fica o local, sem tentar a rede;
// - sem cópia no servidor: envia o local;
// - servidor mais novo: usa o servidor; local mais novo: envia o local;
// - empate: fica o local, sem enviar nada.
// local e remote são { data, updatedAt }; remote é null quando não há
// linha no servidor. options é { loggedIn, online }.
function tribunalResolveSync(local, remote, options) {
  const opts = options && typeof options === "object" ? options : {};
  const localState = local && typeof local === "object" ? local : { data: initialTribunalData(), updatedAt: null };
  const localTime = Number.isFinite(Date.parse(localState.updatedAt || "")) ? Date.parse(localState.updatedAt) : 0;
  if (opts.loggedIn === false) return { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt, reason: "logged-out" };
  if (opts.online === false) return { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt, reason: "offline" };
  if (!remote) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt, reason: "no-remote" };
  const remoteTime = Number.isFinite(Date.parse(remote.updatedAt || "")) ? Date.parse(remote.updatedAt) : 0;
  if (remoteTime > localTime) return { action: "use-remote", data: remote.data, updatedAt: remote.updatedAt, reason: "remote-newer" };
  if (localTime > remoteTime) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt, reason: "local-newer" };
  return { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt, reason: "equal" };
}
const TRIBUNAL_SYNC_MIN_INTERVAL_MS = 30000;
const TRIBUNAL_SYNC_DEBOUNCE_MS = 2000;
let tribunalSyncStatus = "local";
let tribunalSyncLastAt = null;
let tribunalSyncDirty = false;
let tribunalSyncLastUploadAt = 0;
let tribunalSyncUploadTimer = null;
let tribunalSyncInFlight = false;
function tribunalSyncStatusText() {
  if (tribunalSyncStatus === "synced" && tribunalSyncLastAt) return "Sincronizado às " + tribunalSyncLastAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (tribunalSyncStatus === "syncing") return "Sincronizando…";
  if (tribunalSyncStatus === "pending") return "Alterações salvas neste aparelho — sincronizando…";
  if (tribunalSyncStatus === "offline") return "Sem conexão — salvo só aqui";
  if (tribunalSyncStatus === "unavailable") return "Sincronização indisponível — a tabela do Tribunal ainda não foi criada no Supabase";
  if (tribunalSyncStatus === "error") return "Não foi possível sincronizar — salvo só aqui";
  return "Só neste aparelho — entre na conta para sincronizar";
}
function renderTribunalSyncStatus() {
  const status = byId("tribunal-sync-status");
  if (!status) return;
  status.textContent = tribunalSyncStatusText();
  const button = byId("tribunal-sync-now");
  if (button) button.disabled = tribunalSyncStatus === "syncing";
}
function tribunalSyncSetStatus(status) {
  tribunalSyncStatus = status;
  renderTribunalSyncStatus();
}
function tribunalSyncIsTableMissing(error) {
  return Boolean(error) && error.code === "tribunal-sync-table-missing";
}
function tribunalScheduleSyncUpload() {
  if (!cloudUser || typeof navigator !== "undefined" && !navigator.onLine) return;
  if (tribunalSyncUploadTimer) return;
  tribunalSyncSetStatus("pending");
  const sinceLastUpload = Date.now() - tribunalSyncLastUploadAt;
  const delay = sinceLastUpload >= TRIBUNAL_SYNC_MIN_INTERVAL_MS
    ? TRIBUNAL_SYNC_DEBOUNCE_MS
    : TRIBUNAL_SYNC_MIN_INTERVAL_MS - sinceLastUpload + TRIBUNAL_SYNC_DEBOUNCE_MS;
  tribunalSyncUploadTimer = window.setTimeout(() => {
    tribunalSyncUploadTimer = null;
    tribunalSyncUploadNow();
  }, delay);
}
async function tribunalSyncUploadNow() {
  if (!cloudUser) { tribunalSyncSetStatus("local"); return false; }
  if (typeof navigator !== "undefined" && !navigator.onLine) { tribunalSyncSetStatus("offline"); return false; }
  if (tribunalSyncInFlight) return false;
  tribunalSyncInFlight = true;
  tribunalSyncSetStatus("syncing");
  try {
    const row = await window.supabaseApp.saveTribunalSync(cloudUser.id, tribunalData, tribunalData.updatedAt);
    // O servidor carimba updated_at no update: adota o valor dele para o
    // local e o servidor ficarem iguais e não reenviarem à toa.
    if (row && typeof row.updated_at === "string") {
      tribunalData.updatedAt = row.updated_at;
      persistTribunalData();
    }
    tribunalSyncDirty = false;
    tribunalSyncLastUploadAt = Date.now();
    tribunalSyncLastAt = new Date();
    tribunalSyncSetStatus("synced");
    return true;
  } catch (error) {
    console.error("Não foi possível sincronizar o Tribunal.", error);
    tribunalSyncSetStatus(tribunalSyncIsTableMissing(error) ? "unavailable" : "error");
    return false;
  } finally {
    tribunalSyncInFlight = false;
  }
}
// Sincronização completa: baixa, resolve pela regra de mesclagem e aplica.
// Nunca joga erro para fora: sem login, sem conexão ou sem a migração, o
// Tribunal continua funcionando só local.
async function tribunalSyncNow(options) {
  const manual = Boolean(options && options.manual);
  if (!cloudUser) {
    tribunalSyncSetStatus("local");
    if (manual) showToast("Entre na sua conta para sincronizar o Tribunal.");
    return false;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    tribunalSyncSetStatus("offline");
    if (manual) showToast("Sem conexão — os dados do Tribunal estão salvos só aqui.");
    return false;
  }
  if (tribunalSyncInFlight) return false;
  tribunalSyncInFlight = true;
  tribunalSyncSetStatus("syncing");
  try {
    const remote = await window.supabaseApp.loadTribunalSync(cloudUser.id);
    const decision = tribunalResolveSync(
      { data: tribunalData, updatedAt: tribunalData.updatedAt },
      remote ? { data: remote.data, updatedAt: remote.updated_at } : null,
      { loggedIn: true, online: true }
    );
    if (decision.action === "use-remote") {
      tribunalData = normalizeTribunalData(decision.data);
      tribunalData.updatedAt = decision.updatedAt || tribunalData.updatedAt;
      persistTribunalData();
      tribunalSyncDirty = false;
      renderTribunal();
      if (manual) showToast("Tribunal atualizado com os dados da sua conta.", "success");
    } else if (decision.action === "upload-local") {
      const row = await window.supabaseApp.saveTribunalSync(cloudUser.id, tribunalData, tribunalData.updatedAt);
      if (row && typeof row.updated_at === "string") {
        tribunalData.updatedAt = row.updated_at;
        persistTribunalData();
      }
      tribunalSyncDirty = false;
      tribunalSyncLastUploadAt = Date.now();
      if (manual) showToast("Tribunal sincronizado com a sua conta.", "success");
    }
    tribunalSyncLastAt = new Date();
    tribunalSyncSetStatus("synced");
    return true;
  } catch (error) {
    console.error("Não foi possível sincronizar o Tribunal.", error);
    tribunalSyncSetStatus(tribunalSyncIsTableMissing(error) ? "unavailable" : "error");
    if (manual) showToast("Não foi possível sincronizar agora — os dados estão salvos só aqui.");
    return false;
  } finally {
    tribunalSyncInFlight = false;
  }
}
function tribunalSyncOnLogin() {
  tribunalSyncSetStatus("syncing");
  tribunalSyncNow().catch((error) => console.error("Não foi possível sincronizar o Tribunal ao entrar.", error));
}
function tribunalSyncResetLocal() {
  if (tribunalSyncUploadTimer) { window.clearTimeout(tribunalSyncUploadTimer); tribunalSyncUploadTimer = null; }
  tribunalSyncDirty = false;
  tribunalSyncLastAt = null;
  tribunalSyncSetStatus("local");
}
function tribunalSyncFlush() {
  // Última chance antes de fechar a aba: envia o que ainda está pendente.
  if (!tribunalSyncDirty || !cloudUser) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  tribunalSyncUploadNow();
}
// Resumo filtrado: só o essencial de um olhar — humor de hoje, dias seguidos
// sem álcool, se o check-in de hoje foi feito e as tarefas do dia. Gráficos
// detalhados continuam existindo, mas atrás do botão "ver mais".
// daysWithoutAlcohol é null quando não há nenhum registro de álcool (não
// inventa uma contagem); 0 quando houve álcool hoje.
function bemestarFilteredSummary(data, today) {
  const safe = data && typeof data === "object" ? data : {};
  const checkins = Array.isArray(safe.checkins) ? safe.checkins : [];
  const quickCheckins = Array.isArray(safe.quickCheckins) ? safe.quickCheckins : [];
  const alcohol = Array.isArray(safe.alcohol) ? safe.alcohol : [];
  const todayCheckin = checkins.find((item) => item && item.date === today);
  const todayQuick = quickCheckins.find((item) => item && item.date === today);
  const mood = Number.isFinite(todayCheckin?.mood) ? todayCheckin.mood : Number.isFinite(todayQuick?.mood) ? todayQuick.mood : null;
  const moodLabels = { 1: "Muito mal", 2: "Mal", 3: "Mais ou menos", 4: "Bem", 5: "Muito bem" };
  let daysWithoutAlcohol = null;
  if (alcohol.length) {
    const alcoholDates = new Set(alcohol.filter((item) => item && typeof item.date === "string").map((item) => item.date));
    daysWithoutAlcohol = 0;
    const base = new Date(`${today}T12:00:00Z`);
    for (let offset = 0; offset < 365; offset++) {
      const day = new Date(base.getTime() - offset * 86400000).toISOString().slice(0, 10);
      if (alcoholDates.has(day)) break;
      daysWithoutAlcohol = offset + 1;
    }
    // Se hoje teve álcool, o laço para no offset 0 e o total fica 0.
    if (alcoholDates.has(today)) daysWithoutAlcohol = 0;
  }
  const tasks = dailyTasksFor(today);
  const doneToday = safe.dailyTasks && typeof safe.dailyTasks === "object" && Array.isArray(safe.dailyTasks[today]) ? safe.dailyTasks[today] : [];
  const tasksDone = tasks.filter((task) => doneToday.includes(task.id)).length;
  return {
    mood, moodLabel: mood === null ? null : moodLabels[mood],
    daysWithoutAlcohol,
    checkinDone: Boolean(todayCheckin || todayQuick),
    tasksDone, tasksTotal: tasks.length
  };
}
let bemestarChartsOpen = false;
let bemestarMotivationOffset = 0;
function loadBemestarData() {
  try {
    const raw = localStorage.getItem(bemestarStorageKey);
    if (!raw) return initialBemestarData();
    return normalizeBemestarData(JSON.parse(raw));
  } catch { return initialBemestarData(); }
}
function saveBemestarData() {
  try { localStorage.setItem(bemestarStorageKey, JSON.stringify(bemestarData)); return true; }
  catch (error) { console.error("Não foi possível salvar os dados de Bem-estar.", error); showToast("Não foi possível salvar os dados de Bem-estar neste dispositivo."); return false; }
}
function bemestarUid() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
// Missões diárias: metas pequenas ligadas à atividade que já existe (responder,
// acertar e tempo com o cronômetro). Não concedem pontos extras: os pontos
// continuam vindo só das respostas (0/2/4) e do tempo de estudo (+15/30 min).
// O estado vive dentro de study_progress.progress.achievements (JSONB), sem
// migração: missionDay marca o dia (America/Sao_Paulo) e missionsToday zera
// quando o dia vira.
const DAILY_MISSIONS = [
  { id: "daily-answer-5", title: "Responder 5 questões", description: "Responda 5 questões hoje.", target: 5, kind: "answered" },
  { id: "daily-correct-3", title: "Acertar 3 questões", description: "Acerte 3 questões hoje.", target: 3, kind: "correct" },
  { id: "daily-study-10", title: "Estudar 10 minutos", description: "Acumule 10 minutos com o cronômetro hoje.", target: 10, kind: "minutes" }
];
function ensureDailyMissions() {
  const achievements = studyProgress.achievements;
  const today = studyDateValue();
  if (achievements.missionDay !== today) {
    achievements.missionDay = today;
    achievements.missionsToday = { answered: 0, correct: 0, minutes: 0 };
    dailyMissionMinuteRemainderSeconds = 0;
  }
}
function getDailyMissions() {
  ensureDailyMissions();
  const today = studyProgress.achievements.missionsToday;
  return DAILY_MISSIONS.map((mission) => {
    const progress = Math.min(today[mission.kind] || 0, mission.target);
    return { ...mission, progress, done: progress >= mission.target };
  });
}
function announceCompletedDailyMissions(previousDone) {
  const missions = getDailyMissions();
  missions.forEach((mission, index) => {
    if (mission.done && !previousDone[index]) {
      showToast(`Missão concluída: ${mission.title}!`, "success");
      playFeedback("mission", [25, 40, 25]);
    }
  });
}
function recordDailyMissionAnswer(correct) {
  ensureDailyMissions();
  const wasDone = getDailyMissions().map((mission) => mission.done);
  const today = studyProgress.achievements.missionsToday;
  today.answered++;
  if (correct) today.correct++;
  announceCompletedDailyMissions(wasDone);
}
function addDailyMissionMinutes(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  ensureDailyMissions();
  const wasDone = getDailyMissions().map((mission) => mission.done);
  dailyMissionMinuteRemainderSeconds += seconds;
  let completed = false;
  while (dailyMissionMinuteRemainderSeconds >= 60) {
    dailyMissionMinuteRemainderSeconds -= 60;
    studyProgress.achievements.missionsToday.minutes++;
    completed = true;
  }
  if (completed) { announceCompletedDailyMissions(wasDone); renderDailyMissions(); }
}
// Fase 5 — o sistema vira um jogo.
// O mapa de fases avança só com respostas de questões (totalAnswered), que
// já existe: não há estado novo de progresso, não há migração e a fórmula
// de pontos continua exatamente a mesma (+4 Português/Matemática, +2 outras,
// 0 se errar). Pular um dia não tira ponto, não zera sequência e não gera
// alerta: descansar conta como parte do jogo, não como falha.
// O check-in rápido é local, como todo Bem-estar: usa a mesma chave
// meus-estudos-bemestar-v1, não chama o Supabase e não mexe em pontos.
const GAME_PHASES = [
  { id: "aquecimento", title: "Aquecimento", icon: "🌱", goal: "Responda 10 questões", start: 0 },
  { id: "ritmo", title: "Ritmo", icon: "🎯", goal: "Responda 25 questões", start: 10 },
  { id: "foco", title: "Foco", icon: "🔥", goal: "Responda 50 questões", start: 25 },
  { id: "constancia", title: "Constância", icon: "💎", goal: "Responda 100 questões", start: 50 },
  { id: "lenda", title: "Lenda", icon: "👑", goal: "150 questões — você chegou lá", start: 100 }
];
// Função pura: a partir do total de respostas, diz em que fase o usuário
// está, quanto falta para a próxima e o progresso dentro da fase (0 a 1).
function gamePhaseFor(totalAnswered) {
  const answered = Number.isSafeInteger(totalAnswered) && totalAnswered > 0 ? totalAnswered : 0;
  let index = 0;
  for (let i = 0; i < GAME_PHASES.length; i++) if (answered >= GAME_PHASES[i].start) index = i;
  const phase = GAME_PHASES[index];
  const nextPhase = GAME_PHASES[index + 1] || null;
  const span = nextPhase ? nextPhase.start - phase.start : 50;
  const answeredInPhase = answered - phase.start;
  const progress = Math.min(1, answeredInPhase / span);
  return {
    index, phase, answered, answeredInPhase,
    neededInPhase: span,
    progress,
    nextPhase,
    totalToNext: nextPhase ? nextPhase.start - answered : 0,
    isMax: nextPhase === null && progress >= 1
  };
}
// Função pura: valida um check-in rápido. Tudo é opcional — humor 1–5,
// gatilho entre as etiquetas conhecidas, álcool "sim"/"não". Qualquer valor
// fora disso invalida o registro inteiro (devolve null) em vez de adivinhar.
function validateQuickCheckin(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const mood = input.mood === null || input.mood === undefined ? null : input.mood;
  if (mood !== null && (!Number.isSafeInteger(mood) || mood < 1 || mood > 5)) return null;
  const trigger = input.trigger === null || input.trigger === undefined ? null : input.trigger;
  if (trigger !== null && !BEMESTAR_TRIGGER_TAGS.includes(trigger)) return null;
  const alcohol = input.alcohol === null || input.alcohol === undefined ? null : input.alcohol;
  if (alcohol !== null && alcohol !== "sim" && alcohol !== "não") return null;
  return { mood, trigger, alcohol };
}
// Função pura: transforma um check-in rápido validado no registro a guardar.
// Data inválida ou tudo vazio (pular) não gera registro: devolve null.
function quickCheckinEntry(normalized, date) {
  if (!normalized || typeof normalized !== "object") return null;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (normalized.mood === null && normalized.trigger === null && normalized.alcohol === null) return null;
  return { date, mood: normalized.mood, trigger: normalized.trigger, alcohol: normalized.alcohol };
}
let quickCheckinSelection = { mood: null, trigger: null, alcohol: null };
function openQuickCheckin() {
  quickCheckinSelection = { mood: null, trigger: null, alcohol: null };
  document.querySelectorAll("#quick-checkin-modal .quick-checkin-option").forEach((button) => button.classList.remove("selected"));
  byId("quick-checkin-status").textContent = "";
  const modal = byId("quick-checkin-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}
function closeQuickCheckin() {
  const modal = byId("quick-checkin-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
function saveQuickCheckin() {
  const normalized = validateQuickCheckin(quickCheckinSelection);
  const entry = normalized ? quickCheckinEntry(normalized, studyDateValue()) : null;
  if (!entry) { closeQuickCheckin(); return false; }
  const existing = bemestarData.quickCheckins.findIndex((item) => item.date === entry.date);
  if (existing >= 0) bemestarData.quickCheckins[existing] = entry;
  else bemestarData.quickCheckins.push(entry);
  if (saveBemestarData()) {
    showToast("Check-in rápido feito. Sem pressa — amanhã tem de novo, se você quiser.", "success");
    playFeedbackSound("calmchime");
  }
  closeQuickCheckin();
  renderBemestar();
  renderGameJourney();
  return true;
}
function renderGameJourney() {
  const state = gamePhaseFor(studyProgress.achievements.totalAnswered);
  const label = `Fase ${state.index + 1} · ${state.phase.title}`;
  const count = `${formatNumber(state.answeredInPhase)} / ${formatNumber(state.neededInPhase)} respostas`;
  const nextText = state.nextPhase
    ? `Próxima fase: ${state.nextPhase.title} — responda mais ${formatNumber(state.totalToNext)} ${state.totalToNext === 1 ? "questão" : "questões"}.`
    : state.isMax ? "Você chegou à última fase. Jogue para manter o ritmo — sem pressa." : `Fase ${state.phase.title} — continue no seu ritmo.`;
  const steps = byId("game-phase-steps");
  if (steps) {
    steps.replaceChildren();
    GAME_PHASES.forEach((phase, index) => {
      const node = document.createElement("li");
      node.className = `game-phase-node${index < state.index ? " is-done" : index === state.index ? " is-current" : ""}`;
      if (index === state.index) node.setAttribute("aria-current", "step");
      const icon = document.createElement("span");
      icon.className = "game-phase-node-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = index < state.index ? "✓" : phase.icon;
      const name = document.createElement("span");
      name.textContent = `${index + 1}. ${phase.title}`;
      node.append(icon, name);
      steps.append(node);
    });
  }
  const setText = (id, text) => { const el = byId(id); if (el) el.textContent = text; };
  setText("game-phase-label", label);
  setText("game-phase-count", count);
  setText("game-phase-next", nextText);
  setText("morning-preview-text", morningTelegramMessage(studyDateValue(), { hearings: tribunalData.hearings }));
  setText("study-phase-label", label);
  setText("study-phase-count", count);
  setText("study-phase-next", nextText);
  const progress = byId("game-phase-progress");
  if (progress) progress.style.width = `${Math.round(state.progress * 100)}%`;
  const studyProgressEl = byId("study-phase-progress");
  if (studyProgressEl) studyProgressEl.style.width = `${Math.round(state.progress * 100)}%`;
  const today = studyDateValue();
  const quickDone = bemestarData.quickCheckins.some((item) => item.date === today);
  setText("game-quick-status", quickDone ? "Check-in rápido feito hoje ✓ — sem obrigação, só quando quiser." : "Um toque, sem obrigação.");
}
// Fim da Fase 5.
function renderDailyMissions() {
  const list = byId("daily-missions-list");
  if (!list) return;
  list.replaceChildren();
  for (const mission of getDailyMissions()) {
    const item = document.createElement("li");
    item.className = `daily-mission${mission.done ? " is-done" : ""}`;
    const check = document.createElement("span");
    check.className = "daily-mission-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = mission.done ? "✓" : "○";
    const copy = document.createElement("div");
    copy.className = "daily-mission-copy";
    const title = document.createElement("strong");
    title.textContent = mission.title;
    const progress = document.createElement("small");
    progress.textContent = mission.done ? "Concluída!" : `${formatNumber(mission.progress)} / ${formatNumber(mission.target)}`;
    copy.append(title, progress);
    const track = document.createElement("span");
    track.className = "progress-track daily-mission-track";
    const bar = document.createElement("span");
    bar.style.width = `${Math.min(100, mission.progress / mission.target * 100)}%`;
    track.append(bar);
    item.append(check, copy, track);
    list.append(item);
  }
}
function formatBRL(cents) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100); }
const FEEDBACK_TOAST_TYPES = {
  success: { icon: "✓", label: "Sucesso" },
  error: { icon: "✕", label: "Erro" },
  warning: { icon: "⚠", label: "Atenção" },
  info: { icon: "ℹ", label: "Aviso" }
};
function showToast(message, type = "info") {
  const toast = byId("toast");
  const kind = FEEDBACK_TOAST_TYPES[type] ? type : "info";
  toast.dataset.type = kind;
  toast.replaceChildren();
  const icon = document.createElement("span");
  icon.className = "toast-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = FEEDBACK_TOAST_TYPES[kind].icon;
  const text = document.createElement("span");
  text.className = "toast-message"; text.textContent = message;
  toast.append(icon, text);
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), kind === "error" ? 4200 : 2800);
}
function showFinanceSavedAlert(message = "Salvo com sucesso!") {
  const alert = byId("finance-save-alert"); byId("finance-save-alert-message").textContent = message;
  window.clearTimeout(financeSaveAlertTimer); alert.classList.remove("hidden", "is-visible"); void alert.offsetWidth; alert.classList.add("is-visible");
  financeSaveAlertTimer = window.setTimeout(() => { alert.classList.remove("is-visible"); alert.classList.add("hidden"); }, 2000);
}
// Fase 4 — feedback global: sons gerados por Web Audio (osciladores, sem
// arquivos e sem CDN), alertas com tipo/ícone/cor e vibração opcional.
// Nada aqui muda pontos, selos, finanças ou dados: só a forma como o app
// responde a cada ação, em qualquer dispositivo.
const FEEDBACK_SOUND_STORAGE_KEY = "meus-estudos-sons-v1";
const FEEDBACK_SOUND_VOLUME = 0.14;
const FEEDBACK_SOUND_SEQUENCES = {
  correct: [
    { frequency: 523.25, delay: 0, duration: 0.12, type: "sine" },
    { frequency: 783.99, delay: 0.09, duration: 0.2, type: "sine" }
  ],
  wrong: [
    { frequency: 220, delay: 0, duration: 0.16, type: "triangle" },
    { frequency: 174.61, delay: 0.12, duration: 0.22, type: "triangle" }
  ],
  badge: [
    { frequency: 523.25, delay: 0, duration: 0.12, type: "sine" },
    { frequency: 659.25, delay: 0.1, duration: 0.12, type: "sine" },
    { frequency: 783.99, delay: 0.2, duration: 0.12, type: "sine" },
    { frequency: 1046.5, delay: 0.3, duration: 0.3, type: "sine" }
  ],
  mission: [
    { frequency: 659.25, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 783.99, delay: 0.08, duration: 0.1, type: "sine" },
    { frequency: 987.77, delay: 0.16, duration: 0.18, type: "sine" }
  ],
  payment: [
    { frequency: 987.77, delay: 0, duration: 0.08, type: "sine" },
    { frequency: 1318.51, delay: 0.07, duration: 0.16, type: "sine" }
  ],
  income: [
    { frequency: 783.99, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 1046.5, delay: 0.08, duration: 0.18, type: "sine" }
  ],
  expense: [
    { frequency: 440, delay: 0, duration: 0.15, type: "sine" },
    { frequency: 329.63, delay: 0.1, duration: 0.12, type: "sine" }
  ],
  reward: [
    { frequency: 523.25, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 659.25, delay: 0.09, duration: 0.1, type: "sine" },
    { frequency: 783.99, delay: 0.18, duration: 0.2, type: "sine" }
  ],
  checkin: [
    { frequency: 659.25, delay: 0, duration: 0.14, type: "sine" },
    { frequency: 880, delay: 0.12, duration: 0.22, type: "sine" }
  ],
  tap: [
    { frequency: 660, delay: 0, duration: 0.06, type: "sine" }
  ],
  // Fase 10 — sons por situação: cada momento do app tem o seu som, todos
  // gerados por Web Audio, sem arquivos. A sirene alterna dois tons; a
  // caixa registradora é um tilintar de moeda seguido de um baque grave;
  // a virada de página é ruído filtrado, não nota. Todos abaixo de 1,5s.
  siren: [
    { frequency: 660, delay: 0, duration: 0.14, type: "square" },
    { frequency: 880, delay: 0.14, duration: 0.14, type: "square" },
    { frequency: 660, delay: 0.28, duration: 0.14, type: "square" },
    { frequency: 880, delay: 0.42, duration: 0.14, type: "square" },
    { frequency: 660, delay: 0.56, duration: 0.14, type: "square" },
    { frequency: 880, delay: 0.7, duration: 0.2, type: "square" }
  ],
  cashregister: [
    { frequency: 1567.98, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 1760, delay: 0.09, duration: 0.14, type: "sine" },
    { frequency: 160, delay: 0.24, duration: 0.16, type: "triangle" },
    { frequency: 1046.5, delay: 0.32, duration: 0.2, type: "sine" }
  ],
  pageflip: [
    { kind: "noise", delay: 0, duration: 0.16, filterFrequency: 1800, gain: 0.6 },
    { kind: "noise", delay: 0.14, duration: 0.22, filterFrequency: 3200, gain: 0.8 }
  ],
  calmchime: [
    { frequency: 523.25, delay: 0, duration: 0.35, type: "sine" },
    { frequency: 659.25, delay: 0.25, duration: 0.35, type: "sine" },
    { frequency: 783.99, delay: 0.5, duration: 0.4, type: "sine" }
  ],
  morning: [
    { frequency: 392, delay: 0, duration: 0.22, type: "sine" },
    { frequency: 523.25, delay: 0.16, duration: 0.22, type: "sine" },
    { frequency: 659.25, delay: 0.32, duration: 0.22, type: "sine" },
    { frequency: 783.99, delay: 0.48, duration: 0.3, type: "sine" }
  ]
};
// Fase 10 — cada situação do app mapeia para o seu som. O Telegram não
// permite som por mensagem, então isto vale só dentro do app.
const SITUATION_SOUNDS = {
  tribunal: "siren",
  financas: "cashregister",
  estudos: "pageflip",
  bemestar: "calmchime",
  bomdia: "morning"
};
function situationSound(situation) {
  return SITUATION_SOUNDS[situation] || "";
}
function playSituationSound(situation) {
  const name = situationSound(situation);
  if (!name) return false;
  return playFeedbackSound(name);
}
function feedbackSoundSequence(name) {
  return (FEEDBACK_SOUND_SEQUENCES[name] || []).map((note) => ({ ...note }));
}
function feedbackSoundTotalDuration(name) {
  return feedbackSoundSequence(name).reduce((longest, note) => Math.max(longest, note.delay + note.duration), 0);
}
let feedbackAudioContext = null;
let feedbackNoiseBuffer = null;
function getFeedbackNoiseBuffer(context, duration) {
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  if (!feedbackNoiseBuffer || feedbackNoiseBuffer.length < length) {
    feedbackNoiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = feedbackNoiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return feedbackNoiseBuffer;
}
let feedbackSoundOn = true;
function isFeedbackSoundEnabled() { return feedbackSoundOn; }
function updateFeedbackSoundToggle() {
  const button = byId("sound-toggle");
  if (!button) return;
  button.setAttribute("aria-pressed", String(feedbackSoundOn));
  button.classList.toggle("is-muted", !feedbackSoundOn);
  const icon = button.querySelector(".sound-toggle-icon");
  if (icon) icon.textContent = feedbackSoundOn ? "🔊" : "🔇";
  button.setAttribute("aria-label", feedbackSoundOn ? "Desativar sons de feedback" : "Ativar sons de feedback");
}
function applyFeedbackSoundPreference() {
  try { feedbackSoundOn = localStorage.getItem(FEEDBACK_SOUND_STORAGE_KEY) !== "off"; }
  catch (error) { feedbackSoundOn = true; }
  updateFeedbackSoundToggle();
}
function setFeedbackSoundEnabled(enabled) {
  feedbackSoundOn = enabled !== false;
  try { localStorage.setItem(FEEDBACK_SOUND_STORAGE_KEY, feedbackSoundOn ? "on" : "off"); }
  catch (error) { /* Preferência de som é opcional; o app segue sem ela. */ }
  updateFeedbackSoundToggle();
  return feedbackSoundOn;
}
function getFeedbackAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!feedbackAudioContext) {
    try { feedbackAudioContext = new AudioContextClass(); }
    catch (error) { return null; }
  }
  if (feedbackAudioContext.state === "suspended") feedbackAudioContext.resume().catch(() => {});
  return feedbackAudioContext;
}
function playFeedbackSound(name) {
  if (!feedbackSoundOn) return false;
  const sequence = feedbackSoundSequence(name);
  if (!sequence.length) return false;
  const context = getFeedbackAudioContext();
  if (!context) return false;
  try {
    const master = context.createGain();
    master.gain.value = FEEDBACK_SOUND_VOLUME;
    master.connect(context.destination);
    const startAt = context.currentTime + 0.01;
    for (const note of sequence) {
      const noteStart = startAt + note.delay;
      if (note.kind === "noise") {
        const source = context.createBufferSource();
        source.buffer = getFeedbackNoiseBuffer(context, note.duration);
        const filter = context.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = note.filterFrequency || 2000;
        filter.Q.value = 1;
        const gain = context.createGain();
        const level = typeof note.gain === "number" ? note.gain : 0.7;
        gain.gain.setValueAtTime(0, noteStart);
        gain.gain.linearRampToValueAtTime(level, noteStart + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, noteStart + note.duration);
        source.connect(filter); filter.connect(gain); gain.connect(master);
        source.start(noteStart); source.stop(noteStart + note.duration + 0.05);
        continue;
      }
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = note.type || "sine";
      oscillator.frequency.value = note.frequency;
      gain.gain.setValueAtTime(0, noteStart);
      gain.gain.linearRampToValueAtTime(1, noteStart + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, noteStart + note.duration);
      oscillator.connect(gain); gain.connect(master);
      oscillator.start(noteStart); oscillator.stop(noteStart + note.duration + 0.05);
    }
    return true;
  } catch (error) { return false; }
}
function playFeedbackHaptic(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); }
  catch (error) { /* Vibração não existe neste dispositivo; segue sem ela. */ }
}
function playFeedback(name, hapticPattern) {
  const played = playFeedbackSound(name);
  if (hapticPattern) playFeedbackHaptic(hapticPattern);
  return played;
}
function saveStudyProgress() {
  try { localStorage.setItem(studyStorageKey, JSON.stringify(studyProgress)); }
  catch (error) { console.error("Não foi possível salvar o progresso de estudos.", error); showToast("Não foi possível salvar seu progresso neste dispositivo."); }
  if (!cloudUser || !studyCloudReady) return;
  window.clearTimeout(studySaveTimer);
  studySaveTimer = window.setTimeout(() => {
    const snapshot = structuredClone(studyProgress);
    studySaveChain = studySaveChain.then(() => window.supabaseApp.saveStudyProgress(cloudUser.id, snapshot)).catch((error) => {
      console.error("Não foi possível sincronizar o progresso de estudos.", error);
      showToast("Seu progresso ficou salvo neste dispositivo; a sincronização será tentada novamente.");
    });
  }, 350);
}
async function flushStudyProgress() {
  window.clearTimeout(studySaveTimer); studySaveTimer = undefined;
  if (cloudUser && studyCloudReady) {
    const snapshot = structuredClone(studyProgress);
    studySaveChain = studySaveChain.then(() => window.supabaseApp.saveStudyProgress(cloudUser.id, snapshot));
    await studySaveChain;
  }
}
function studySubjects() {
  return [...new Set(window.pernambucoQuestionBank.questions.map((question) => question.subject.toLocaleUpperCase("pt-BR")))]
    .sort((first, second) => first.localeCompare(second, "pt-BR"));
}
const lucideStudyIcons = {
  award: '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
  "book-open": '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
  calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/><line x1="16" x2="16" y1="14" y2="18"/>',
  "flask-conical": '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094M8.5 2h7"/>',
  landmark: '<path d="M10 18v-7M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949zM14 18v-7M18 18v-7M3 22h18M6 18v-7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  leaf: '<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13"/>',
  handshake: '<path d="m11 17 2 2a1 1 0 1 0 3-3m-2-2 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4m0-1 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73zM12 22V12M3.29 7 12 12l8.71-5M7.5 4.27l9 5.15"/>',
  "users-round": '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
  "graduation-cap": '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  "pencil-line": '<path d="M13 21h8m-6-16 4 4M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  "calendar-days": '<path d="M8 2v3m8-3v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/>',
  flame: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
  "clock-3": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6h4"/>',
  "lock-keyhole": '<circle cx="12" cy="16" r="1"/><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>'
};
function createStudyIcon(name, className = "") {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.8");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("aria-hidden", "true");
  if (className) icon.setAttribute("class", className);
  icon.innerHTML = lucideStudyIcons[name] || lucideStudyIcons["graduation-cap"];
  return icon;
}
function subjectBadgeIcon(subject) {
  const normalized = subject.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  if (normalized.includes("portugues")) return "book-open";
  if (normalized.includes("matematica")) return "calculator";
  if (normalized.includes("ciencia")) return "flask-conical";
  if (normalized.includes("historia")) return "landmark";
  if (normalized.includes("geografia")) return "globe";
  if (normalized.includes("ambiente")) return "leaf";
  if (normalized.includes("cidadania")) return "handshake";
  if (normalized.includes("informatica")) return "monitor";
  if (normalized.includes("arquivo")) return "archive";
  if (normalized.includes("pessoas")) return "users-round";
  if (normalized.includes("materiais")) return "package";
  if (normalized.includes("administracao")) return "landmark";
  if (normalized.includes("raciocinio")) return "target";
  return "graduation-cap";
}
function getStudyAchievements() {
  const progress = studyProgress.achievements;
  const records = [
    { id: "first-answer", icon: "pencil-line", title: "Primeiro passo", description: "Responda sua primeira questão.", progress: Math.min(progress.totalAnswered, 1), target: 1 },
    ...studySubjects().map((subject) => ({ id: `subject-${subject}`, icon: subjectBadgeIcon(subject), title: `Selo de ${subject.toLocaleLowerCase("pt-BR").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("pt-BR"))}`, description: "Realize 40 respostas desta matéria.", progress: Math.min(progress.subjectResponses[subject] || 0, 40), target: 40 })),
    { id: "three-correct", icon: "target", title: "Mira certeira", description: "Acerte 3 questões seguidas.", progress: Math.min(progress.bestCorrectStreak, 3), target: 3 },
    { id: "hundred-answers", icon: "award", title: "Centena do saber", description: "Realize 100 respostas no total.", progress: Math.min(progress.totalAnswered, 100), target: 100 },
    { id: "gold-1000-points", icon: "award", title: "Selo de ouro", description: "Acumule 1.000 pontos respondendo corretamente.", progress: Math.min(studyPointBalance, 1000), target: 1000 },
    { id: "three-days", icon: "calendar-days", title: "Rotina de estudo", description: "Estude em 3 dias seguidos.", progress: Math.min(progress.bestActiveDayStreak, 3), target: 3 },
    { id: "seven-days", icon: "flame", title: "Semana dedicada", description: "Estude em 7 dias seguidos.", progress: Math.min(progress.bestActiveDayStreak, 7), target: 7 },
    { id: "return-24h", icon: "clock-3", title: "Volta em 24 horas", description: "Retorne para estudar após pelo menos 24 horas.", progress: progress.returnedAfter24h ? 1 : 0, target: 1 }
  ];
  return records.map((record) => ({ ...record, unlocked: record.progress >= record.target }));
}
function renderAchievementGallery(highlightBadgeId) {
  const grid = byId("achievement-grid"); if (!grid) return;
  grid.replaceChildren();
  const badges = getStudyAchievements();
  for (const badge of badges) {
    const card = document.createElement("article"); card.className = `achievement-card${badge.unlocked ? " is-unlocked" : " is-locked"}`;
    if (badge.id === "gold-1000-points") card.classList.add("is-gold");
    if (badge.id === highlightBadgeId) card.classList.add("is-newly-unlocked");
    const seal = document.createElement("span"); seal.className = "achievement-seal-icon"; seal.append(createStudyIcon(badge.icon));
    if (!badge.unlocked) {
      const lock = document.createElement("span"); lock.className = "achievement-lock-indicator"; lock.append(createStudyIcon("lock-keyhole")); seal.append(lock);
    }
    const name = document.createElement("strong"); name.className = "achievement-name"; name.textContent = badge.title;
    const description = document.createElement("small"); description.textContent = badge.description;
    const count = document.createElement("span"); count.className = "achievement-progress"; count.textContent = badge.unlocked ? "Conquistado" : `${formatNumber(badge.progress)} / ${formatNumber(badge.target)}`;
    card.append(seal, name, description, count); grid.append(card);
  }
  const unlocked = badges.filter((badge) => badge.unlocked).length;
  byId("homes-count").textContent = `${unlocked} / ${badges.length}`;
  byId("services-count").textContent = formatNumber(studyProgress.achievements.totalAnswered);
  byId("knowledge-count").textContent = `${formatNumber(studyProgress.achievements.bestCorrectStreak)} acertos`;
  byId("study-day-streak").textContent = `${formatNumber(studyProgress.achievements.activeDayStreak)} ${studyProgress.achievements.activeDayStreak === 1 ? "dia" : "dias"} · melhor ${formatNumber(studyProgress.achievements.bestActiveDayStreak)}`;
  const level = studyLevel(studyPointBalance);
  byId("study-level-label").textContent = `Nível ${formatNumber(level.level)}`;
  byId("study-level-xp-text").textContent = `${formatNumber(level.xpInLevel)} / ${formatNumber(level.xpPerLevel)} XP · faltam ${formatNumber(level.xpToNextLevel)} para o nível ${formatNumber(level.level + 1)}`;
  byId("study-level-progress").style.width = `${level.xpInLevel / level.xpPerLevel * 100}%`;
  byId("central-study-progress").textContent = `${unlocked} de ${badges.length} selos · ${formatNumber(studyProgress.achievements.totalAnswered)} respostas · Nível ${formatNumber(level.level)}`;
  renderDailyMissions();
  const next = badges.find((badge) => !badge.unlocked);
  const missionIcon = byId("mission-icon");
  missionIcon.replaceChildren(createStudyIcon(next?.icon || "award", "mission-svg"));
  byId("mission-count").textContent = `${unlocked} / ${badges.length} selos`;
  byId("mission-title").textContent = next?.title || "Coleção completa!";
  byId("mission-description").textContent = next?.description || "Você conquistou todos os selos disponíveis. Continue praticando para manter sua rotina.";
  byId("mission-progress-text").textContent = next ? `${formatNumber(next.progress)} / ${formatNumber(next.target)}` : "Concluído";
  byId("mission-progress").style.width = next ? `${Math.min(100, next.progress / next.target * 100)}%` : "100%";
  byId("mission-reward-label").textContent = "Progresso geral:";
  byId("mission-reward").textContent = `${formatNumber(studyProgress.achievements.totalAnswered)} respostas`;
  byId("study-points").textContent = `${formatNumber(studyPointBalance)} pontos`;
  const reminderButton = byId("study-reminder-toggle");
  const intervalLabel = `${studyReminderIntervalHours} ${studyReminderIntervalHours === 1 ? "hora" : "horas"}`;
  reminderButton.textContent = studyRemindersEnabled ? "Desativar lembretes" : `Ativar lembretes a cada ${intervalLabel}`;
  reminderButton.setAttribute("aria-pressed", String(studyRemindersEnabled));
  renderStudyTimer();
}
function dayDistance(previous, current) {
  if (!previous || !current) return null;
  const utc = (value) => Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)));
  return Math.round((utc(current) - utc(previous)) / 86400000);
}
function recordStudyResponse(question, correct) {
  const progress = studyProgress.achievements;
  const subject = question.subject.toLocaleUpperCase("pt-BR").slice(0, 80);
  const before = new Set(getStudyAchievements().filter((badge) => badge.unlocked).map((badge) => badge.id));
  progress.totalAnswered++; progress.subjectResponses[subject] = (progress.subjectResponses[subject] || 0) + 1;
  const normalizedSubject = subject.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const pointsAwarded = correct ? (/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2) : 0;
  if (!cloudUser) studyPointBalance += pointsAwarded;
  progress.points = studyPointBalance;
  if (correct) { progress.correctStreak++; progress.bestCorrectStreak = Math.max(progress.bestCorrectStreak, progress.correctStreak); }
  else progress.correctStreak = 0;
  const now = new Date(); const today = studyDateValue(now); const elapsed = dayDistance(progress.lastActiveDate, today);
  if (elapsed === 1) progress.activeDayStreak++; else if (elapsed !== 0) progress.activeDayStreak = 1;
  progress.bestActiveDayStreak = Math.max(progress.bestActiveDayStreak, progress.activeDayStreak); progress.lastActiveDate = today;
  if (progress.lastResponseAt && now.getTime() - Date.parse(progress.lastResponseAt) >= 86400000) progress.returnedAfter24h = true;
  progress.lastResponseAt = now.toISOString();
  recordDailyMissionAnswer(correct);
  const newlyUnlocked = getStudyAchievements().find((badge) => badge.unlocked && !before.has(badge.id));
  renderAchievementGallery(newlyUnlocked ? newlyUnlocked.id : undefined); saveStudyProgress(); renderGameJourney();
  if (newlyUnlocked) { showToast(`Novo selo conquistado: ${newlyUnlocked.title}!`, "success"); openStudyBadgeCelebration(newlyUnlocked); }
  return pointsAwarded;
}
function updateStudyPointState(state, render = true) {
  const wasGoldUnlocked = studyPointBalance >= 1000;
  const remindersWereEnabled = studyRemindersEnabled;
  studyPointBalance = Number.isSafeInteger(state.points) && state.points >= 0 ? state.points : 0;
  studyRemindersEnabled = state.reminders_enabled === true;
  if (Number.isSafeInteger(state.reminder_interval_hours) && state.reminder_interval_hours >= 1 && state.reminder_interval_hours <= 24) {
    studyReminderIntervalHours = state.reminder_interval_hours;
  }
  if (typeof state.reminder_message === "string" && state.reminder_message.trim()) {
    studyReminderMessage = state.reminder_message.trim();
  }
  if (remindersWereEnabled !== studyRemindersEnabled) syncSystemReminderActivityHeartbeat();
  studyProgress.achievements.points = studyPointBalance;
  if (Number.isSafeInteger(state.study_seconds) && state.study_seconds >= 0) {
    studyTimeSeconds = state.study_seconds;
    studyProgress.achievements.studySeconds = studyTimeSeconds;
  }
  if (Number.isSafeInteger(state.study_remainder_seconds) && state.study_remainder_seconds >= 0 && state.study_remainder_seconds < 1800) {
    studyTimeRemainderSeconds = state.study_remainder_seconds;
    studyProgress.achievements.studyRemainderSeconds = studyTimeRemainderSeconds;
  }
  try { localStorage.setItem(studyStorageKey, JSON.stringify(studyProgress)); }
  catch (error) { console.warn("Não foi possível atualizar os pontos locais de estudos.", error); }
  if (render) renderStudy();
  else {
    byId("study-points").textContent = `${formatNumber(studyPointBalance)} pontos`;
    renderStudyTimer();
    if (studyPointBalance >= 1000) renderAchievementGallery();
  }
  if (!wasGoldUnlocked && studyPointBalance >= 1000) {
    showToast("Novo selo conquistado: Selo de ouro!");
    openStudyBadgeCelebration({ id: "gold-1000-points", icon: "award", title: "Selo de ouro", description: "Acumule 1.000 pontos respondendo corretamente." });
  }
}
function formatStudyDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((value) => String(value).padStart(2, "0")).join(":");
}
function renderStudyTimer() {
  const liveSeconds = studyTimerActive && cloudUser
    ? Math.max(0, Math.floor((performance.now() - studyTimerStartedAt) / 1000))
    : 0;
  const visibleSeconds = studyTimeSeconds + liveSeconds;
  const progressSeconds = (studyTimeRemainderSeconds + liveSeconds) % 1800;
  byId("study-timer").textContent = formatStudyDuration(visibleSeconds);
  byId("study-time-until-reward").textContent = formatStudyDuration(1800 - progressSeconds);
  byId("study-timer-status").textContent = studyTimerActive ? "Contando tempo de estudo" : "Cronômetro pausado";
}
function saveCloudStudyTime(sessionId, active) {
  if (!cloudUser) return Promise.resolve();
  const ownerId = cloudUser.id;
  studyPointSaveChain = studyPointSaveChain.then(() => window.supabaseApp.recordStudyTime(sessionId, active)).then((state) => {
    if (cloudUser?.id !== ownerId) return;
    if (active && studyTimerActive && studyTimerSessionId === sessionId) studyTimerStartedAt = performance.now();
    updateStudyPointState(state, false);
    if (state.awarded_points > 0) {
      renderAchievementGallery();
      showToast(`+${formatNumber(state.awarded_points)} pontos por tempo de estudo!`, "success");
      playFeedbackSound("reward");
    }
  }).catch((error) => {
    console.error("Não foi possível sincronizar o tempo de estudo.", error);
    showToast("O tempo de estudo não foi sincronizado. Verifique a conexão e tente novamente.");
  });
  return studyPointSaveChain;
}
function recordStudyReminderActivity() {
  if (!cloudUser || !studyCloudReady || !studyRemindersEnabled || studyReminderActivitySyncing) return;
  const ownerId = cloudUser.id;
  studyReminderActivitySyncing = true;
  studyPointSaveChain = studyPointSaveChain.then(() => {
    if (cloudUser?.id !== ownerId || !studyRemindersEnabled) return null;
    return window.supabaseApp.recordStudyReminderActivity();
  }).then((state) => {
    if (state && cloudUser?.id === ownerId && studyRemindersEnabled) updateStudyPointState(state, false);
  }).catch((error) => {
    console.error("Não foi possível atualizar a atividade dos lembretes de estudos.", error);
  }).finally(() => {
    studyReminderActivitySyncing = false;
  });
}
function recordNotificationReminderActivity(systemKey) {
  if (!cloudUser || !studyCloudReady || notificationReminderActivitySyncing
    || !notificationReminderRules.some((rule) => rule.system_key === systemKey
      && rule.condition_type === "inactivity" && rule.reminders_enabled)) return;
  const ownerId = cloudUser.id;
  notificationReminderActivitySyncing = true;
  studyPointSaveChain = studyPointSaveChain.then(() => {
    if (cloudUser?.id !== ownerId) return;
    return window.supabaseApp.recordNotificationReminderActivity(systemKey);
  }).catch((error) => {
    console.error(`Não foi possível atualizar a atividade dos lembretes de ${systemKey}.`, error);
  }).finally(() => {
    notificationReminderActivitySyncing = false;
  });
}
function recordActiveSystemReminderActivity() {
  if (document.visibilityState !== "visible") return;
  if (activeReminderSystem === "study") recordStudyReminderActivity();
  recordNotificationReminderActivity(activeReminderSystem);
}
function syncSystemReminderActivityHeartbeat() {
  window.clearInterval(systemReminderActivityHeartbeat);
  systemReminderActivityHeartbeat = undefined;
  const hasEnabledReminder = studyRemindersEnabled
    || notificationReminderRules.some((rule) => rule.reminders_enabled && rule.condition_type === "inactivity");
  if (!cloudUser || !studyCloudReady || !hasEnabledReminder) return;
  recordActiveSystemReminderActivity();
  systemReminderActivityHeartbeat = window.setInterval(() => {
    recordActiveSystemReminderActivity();
  }, 60_000);
}
function setActiveReminderSystem(systemKey) {
  activeReminderSystem = systemKey;
  recordActiveSystemReminderActivity();
}
function tickGuestStudyTimer() {
  if (!studyTimerActive || cloudUser) return;
  const now = performance.now();
  const elapsed = Math.floor((now - studyTimerStartedAt) / 1000);
  if (elapsed < 1) return;
  studyTimerStartedAt += elapsed * 1000;
  studyTimeSeconds += elapsed;
  studyTimeRemainderSeconds += elapsed;
  addDailyMissionMinutes(elapsed);
  let awardedPoints = 0;
  while (studyTimeRemainderSeconds >= 1800) {
    studyTimeRemainderSeconds -= 1800;
    awardedPoints += 15;
  }
  studyProgress.achievements.studySeconds = studyTimeSeconds;
  studyProgress.achievements.studyRemainderSeconds = studyTimeRemainderSeconds;
  if (awardedPoints) {
    const wasGoldUnlocked = studyPointBalance >= 1000;
    studyPointBalance = Math.min(Number.MAX_SAFE_INTEGER, studyPointBalance + awardedPoints);
    studyProgress.achievements.points = studyPointBalance;
    renderAchievementGallery();
    showToast(`+${formatNumber(awardedPoints)} pontos por tempo de estudo!`, "success");
    playFeedbackSound("reward");
    if (!wasGoldUnlocked && studyPointBalance >= 1000) {
      showToast("Novo selo conquistado: Selo de ouro!");
      openStudyBadgeCelebration({ id: "gold-1000-points", icon: "award", title: "Selo de ouro", description: "Acumule 1.000 pontos respondendo corretamente." });
    }
  } else renderStudyTimer();
}
function startStudyTimer() {
  if (studyTimerActive) return;
  studyTimerActive = true;
  bemestarStudyElapsedSeconds = 0;
  bemestarBreakDismissed = false;
  studyTimerSessionId = crypto.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  studyTimerStartedAt = performance.now();
  renderStudyTimer();
  studyTimerInterval = window.setInterval(() => {
    if (cloudUser) { renderStudyTimer(); addDailyMissionMinutes(1); }
    else tickGuestStudyTimer();
    tickBemestarStudyBreak();
  }, 1000);
  if (cloudUser) {
    void saveCloudStudyTime(studyTimerSessionId, true);
    studyTimerHeartbeat = window.setInterval(() => {
      if (studyTimerActive && studyTimerSessionId) void saveCloudStudyTime(studyTimerSessionId, true);
    }, 15_000);
  } else {
    studyTimerHeartbeat = window.setInterval(saveStudyProgress, 15_000);
    saveStudyProgress();
  }
}
function stopStudyTimer() {
  if (!studyTimerActive) return Promise.resolve();
  const sessionId = studyTimerSessionId;
  if (!cloudUser) tickGuestStudyTimer();
  studyTimerActive = false;
  studyTimerSessionId = null;
  bemestarStudyElapsedSeconds = 0;
  bemestarBreakDismissed = false;
  byId("bemestar-study-break")?.classList.add("hidden");
  window.clearInterval(studyTimerInterval);
  window.clearInterval(studyTimerHeartbeat);
  renderStudyTimer();
  if (cloudUser && studyCloudReady) return saveCloudStudyTime(sessionId, false);
  saveStudyProgress();
  return Promise.resolve();
}
function syncStudyTimerState() {
  const mainContent = document.querySelector(".main-content");
  const studyIsActive = document.visibilityState === "visible"
    && !mainContent.classList.contains("finance-view")
    && !mainContent.classList.contains("car-view")
    && !mainContent.classList.contains("bemestar-view");
  if (studyIsActive && (!cloudUser || studyCloudReady)) startStudyTimer();
  else stopStudyTimer();
}
function saveCloudStudyAnswer(pointsAwarded) {
  if (!cloudUser) return;
  const ownerId = cloudUser.id;
  studyPointSaveChain = studyPointSaveChain.then(() => window.supabaseApp.recordStudyAnswer(pointsAwarded)).then((state) => {
    if (cloudUser?.id === ownerId) updateStudyPointState(state);
  }).catch((error) => {
    console.error("Não foi possível registrar os pontos da resposta.", error);
    showToast("A resposta foi registrada, mas os pontos não foram sincronizados. Tente novamente.");
  });
  return studyPointSaveChain;
}
function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}
async function ensureStudyPushSubscription() {
  if (!("Notification" in window) || !("PushManager" in window)) {
    showToast("Este navegador não oferece notificações push.");
    return false;
  }
  const publicKey = window.SUPABASE_CONFIG?.studyPushPublicKey?.trim();
  if (!publicKey) {
    throw new Error("As notificações ainda não foram configuradas no servidor. Configure as chaves VAPID e o agendamento do Supabase.");
  }
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isAppleMobile && !isAppStandalone()) {
    showToast("No iPhone, instale o app pela opção Adicionar à Tela de Início antes de ativar notificações.");
    return false;
  }
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") {
    showToast("Permita notificações no navegador para ativar os lembretes.");
    return false;
  }
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
  await window.supabaseApp.saveStudyPushSubscription(cloudUser.id, subscription.toJSON());
  return true;
}
async function cleanupStudyPushSubscriptionIfUnused() {
  const hasEnabledReminder = studyRemindersEnabled
    || notificationReminderRules.some((rule) => rule.reminders_enabled);
  if (hasEnabledReminder || !("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await window.supabaseApp.deleteStudyPushSubscription(subscription.endpoint);
  await subscription.unsubscribe();
}
async function toggleStudyReminders() {
  if (!cloudUser) {
    showToast("Entre na sua conta para ativar lembretes mesmo com o app fechado.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) { showToast("Aguarde a sincronização do seu progresso."); return; }
  try {
    if (studyRemindersEnabled) {
      const state = await window.supabaseApp.setStudyReminders(false);
      updateStudyPointState(state);
      await cleanupStudyPushSubscriptionIfUnused();
      showToast("Lembretes de estudos desativados.");
      return;
    }
    if (!await ensureStudyPushSubscription()) return;
    const state = await window.supabaseApp.setStudyReminders(true);
    updateStudyPointState(state);
    const intervalLabel = `${studyReminderIntervalHours} ${studyReminderIntervalHours === 1 ? "hora" : "horas"}`;
    showToast(`Lembretes ativados. Você receberá o primeiro aviso em ${intervalLabel}.`);
  } catch (error) {
    console.error("Não foi possível atualizar os lembretes de estudos.", error);
    showToast(error.message || "Não foi possível atualizar os lembretes. Confira a configuração do Supabase.");
  }
}
function renderStudyReminderSettings() {
  if (studyReminderSettingsDirty) return;
  byId("study-reminder-message").value = studyReminderMessage;
  byId("study-reminder-interval").value = String(studyReminderIntervalHours);
}
function reminderIntervalLabel(intervalHours) {
  return `${intervalHours} ${intervalHours === 1 ? "hora" : "horas"}`;
}
function notificationReminderRuleDescription(rule) {
  const systemName = { study: "Estudos", finance: "Finanças", vehicle: "Meu Carro" }[rule.system_key];
  if (rule.condition_type === "inactivity") {
    return `Após ${reminderIntervalLabel(rule.interval_hours)} sem abrir ${systemName}; abrir o sistema reinicia a regra. O aviso dispara uma vez por período.`;
  }
  const eventName = rule.system_key === "finance" ? "conta ou parcela" : "manutenção ou seguro";
  const lead = rule.lead_days === 0 ? "no dia do vencimento" : `${rule.lead_days} ${rule.lead_days === 1 ? "dia" : "dias"} antes do vencimento`;
  return `Quando houver ${eventName} pendente, avisar ${lead}. Um aviso por item.`;
}
function appendNotificationReminderDetail(parent, label, value) {
  const paragraph = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = `${label}: `;
  const text = document.createElement("span");
  text.textContent = value;
  paragraph.append(strong, text);
  parent.append(paragraph);
}
function renderNotificationReminderOverview() {
  const list = byId("notification-reminder-list");
  if (!list) return;
  list.replaceChildren();
  const systems = [
    { key: "study", title: "Estudos", cap: NOTIFICATION_REMINDER_LIMITS.study },
    { key: "finance", title: "Finanças", cap: NOTIFICATION_REMINDER_LIMITS.finance },
    { key: "vehicle", title: "Meu Carro", cap: NOTIFICATION_REMINDER_LIMITS.vehicle }
  ];
  for (const system of systems) {
    const card = document.createElement("article");
    card.className = "notification-reminder-card";
    const heading = document.createElement("div");
    heading.className = "notification-reminder-heading";
    const title = document.createElement("h4");
    title.textContent = system.title;
    const state = document.createElement("span");
    state.className = "notification-reminder-state";
    state.textContent = !cloudUser ? "Entre na conta" : !notificationReminderRulesAvailable ? "Migração necessária" : "Gerenciável";
    heading.append(title, state);
    card.append(heading);
    if (system.key === "study") {
      const special = document.createElement("div");
      special.className = "notification-rule-item notification-special-study-rule";
      const specialTitle = document.createElement("strong");
      specialTitle.textContent = "Lembrete de pontos";
      special.append(specialTitle);
      appendNotificationReminderDetail(special, "Estado", cloudUser ? studyRemindersEnabled ? "Ativo" : "Pausado" : "Entre na conta para carregar");
      appendNotificationReminderDetail(special, "Condição", cloudUser
        ? `Após ${reminderIntervalLabel(studyReminderIntervalHours)} sem atividade; se não voltar até 30 minutos após o aviso, poderá haver desconto de até 4 pontos.`
        : "Entre na conta para carregar a configuração.");
      appendNotificationReminderDetail(special, "Mensagem", cloudUser ? studyReminderMessage : "Entre na conta para carregar a mensagem.");
      const configureStudy = document.createElement("button");
      configureStudy.type = "button";
      configureStudy.className = "text-button";
      configureStudy.dataset.configureStudyReminder = "true";
      configureStudy.textContent = "Configurar lembrete de pontos";
      special.append(configureStudy);
      card.append(special);
    }

    if (!cloudUser) {
      const note = document.createElement("p");
      note.textContent = "Entre na conta para visualizar e gerenciar as regras salvas.";
      card.append(note);
    } else if (!notificationReminderRulesAvailable) {
      const note = document.createElement("p");
      note.textContent = NOTIFICATION_REMINDER_SCHEMA_NOTICE;
      card.append(note);
    } else {
      const systemRules = notificationReminderRules.filter((rule) => rule.system_key === system.key);
      const ruleList = document.createElement("div");
      ruleList.className = "notification-rule-list";
      if (!systemRules.length) {
        const empty = document.createElement("p");
        empty.textContent = "Nenhuma regra adicional configurada.";
        ruleList.append(empty);
      }
      for (const rule of systemRules) {
        const item = document.createElement("article");
        item.className = "notification-rule-item";
        const ruleHeading = document.createElement("div");
        ruleHeading.className = "notification-reminder-heading";
        const ruleTitle = document.createElement("strong");
        ruleTitle.textContent = rule.condition_type === "inactivity"
          ? "Sem abrir o sistema"
          : system.key === "finance" ? "Vencimento financeiro" : "Manutenção ou seguro";
        const ruleState = document.createElement("span");
        ruleState.className = "notification-reminder-state";
        ruleState.textContent = rule.reminders_enabled ? "Ativo" : "Pausado";
        ruleHeading.append(ruleTitle, ruleState);
        item.append(ruleHeading);
        appendNotificationReminderDetail(item, "Condição", notificationReminderRuleDescription(rule));
        appendNotificationReminderDetail(item, "Mensagem", rule.reminder_message);
        const actions = document.createElement("div");
        actions.className = "notification-rule-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "text-button";
        edit.dataset.editNotificationRule = rule.id;
        edit.textContent = "Editar";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button";
        remove.dataset.deleteNotificationRule = rule.id;
        remove.textContent = "Excluir";
        actions.append(edit, remove);
        item.append(actions);
        ruleList.append(item);
      }
      card.append(ruleList);
      const add = document.createElement("button");
      add.type = "button";
      add.className = "primary-button notification-rule-add";
      add.dataset.addNotificationRule = system.key;
      add.textContent = `Adicionar regra (${systemRules.length}/${system.cap})`;
      add.disabled = systemRules.length >= system.cap;
      card.append(add);
    }
    list.append(card);
  }
}
function openNotificationReminderSettings(systemKey) {
  if (systemKey === "study") {
    const panel = byId("study-reminder-settings");
    if (panel.classList.contains("hidden")) toggleStudyReminderSettings();
    panel.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
function notificationRuleConditionOptions(systemKey) {
  const options = [{ value: "inactivity", label: "Se o sistema ficar sem abrir" }];
  if (systemKey === "finance") options.push({ value: "finance_due", label: "Vencimento de conta ou parcela" });
  if (systemKey === "vehicle") options.push({ value: "vehicle_due", label: "Vencimento de manutenção ou seguro" });
  return options;
}
function updateNotificationRuleConditionFields() {
  const isInactivity = byId("notification-rule-condition").value === "inactivity";
  byId("notification-rule-interval-field").classList.toggle("hidden", !isInactivity);
  byId("notification-rule-lead-field").classList.toggle("hidden", isInactivity);
  byId("notification-rule-interval").required = isInactivity;
  byId("notification-rule-lead-days").required = !isInactivity;
}
function openNotificationRuleDialog(systemKey, rule = null) {
  const condition = byId("notification-rule-condition");
  condition.replaceChildren();
  for (const optionData of notificationRuleConditionOptions(systemKey)) {
    const option = document.createElement("option");
    option.value = optionData.value;
    option.textContent = optionData.label;
    condition.append(option);
  }
  byId("notification-rule-id").value = rule?.id || "";
  byId("notification-rule-system").value = systemKey;
  condition.value = rule?.condition_type || "inactivity";
  byId("notification-rule-interval").value = String(rule?.interval_hours || DEFAULT_SYSTEM_REMINDER_INTERVAL_HOURS);
  byId("notification-rule-lead-days").value = String(rule?.lead_days ?? 1);
  byId("notification-rule-message").value = rule?.reminder_message || {
    study: "Está na hora de voltar aos estudos e continuar avançando.",
    finance: "Confira seus próximos vencimentos financeiros.",
    vehicle: "Confira as próximas manutenções e os vencimentos do seu veículo."
  }[systemKey];
  byId("notification-rule-enabled").checked = rule?.reminders_enabled !== false;
  const systemName = { study: "Estudos", finance: "Finanças", vehicle: "Meu Carro" }[systemKey];
  byId("notification-rule-dialog-title").textContent = `${rule ? "Editar regra" : "Nova regra"} — ${systemName}`;
  byId("notification-rule-status").textContent = "";
  byId("notification-rule-status").classList.remove("is-error");
  updateNotificationRuleConditionFields();
  byId("notification-rule-dialog").showModal();
}
async function saveNotificationReminderRule(event) {
  event.preventDefault();
  const status = byId("notification-rule-status");
  const submit = byId("notification-rule-submit");
  const conditionType = byId("notification-rule-condition").value;
  const systemKey = byId("notification-rule-system").value;
  const intervalHours = conditionType === "inactivity" ? Number(byId("notification-rule-interval").value) : null;
  const leadDays = conditionType === "inactivity" ? null : Number(byId("notification-rule-lead-days").value);
  const message = byId("notification-rule-message").value.trim();
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para configurar regras de notificação.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!notificationReminderRulesAvailable) {
    status.textContent = NOTIFICATION_REMINDER_SCHEMA_NOTICE;
    status.classList.add("is-error");
    return;
  }
  if (conditionType === "inactivity" && (!Number.isInteger(intervalHours) || intervalHours < 1 || intervalHours > 24)) {
    status.textContent = "Escolha um intervalo entre 1 e 24 horas.";
    status.classList.add("is-error");
    return;
  }
  if (conditionType !== "inactivity" && (!Number.isInteger(leadDays) || leadDays < 0 || leadDays > 30)) {
    status.textContent = "Escolha uma antecedência entre 0 e 30 dias.";
    status.classList.add("is-error");
    return;
  }
  if (!message || message.length > 240) {
    status.textContent = "Escreva uma mensagem de até 240 caracteres.";
    status.classList.add("is-error");
    return;
  }
  submit.disabled = true;
  try {
    if (byId("notification-rule-enabled").checked && !await ensureStudyPushSubscription()) return;
    const savedRule = await window.supabaseApp.saveNotificationReminderRule({
      id: byId("notification-rule-id").value || null,
      systemKey,
      conditionType,
      intervalHours,
      leadDays,
      enabled: byId("notification-rule-enabled").checked,
      message
    });
    notificationReminderRules = normalizeNotificationReminderRules([
      ...notificationReminderRules.filter((rule) => rule.id !== savedRule.id),
      savedRule
    ]);
    byId("notification-rule-dialog").close();
    renderNotificationReminderOverview();
    syncSystemReminderActivityHeartbeat();
    if (!byId("notification-rule-enabled").checked) await cleanupStudyPushSubscriptionIfUnused();
    showToast("Regra de notificação salva.");
  } catch (error) {
    console.error("Não foi possível salvar a regra de notificação.", error);
    status.textContent = error.message || "Não foi possível salvar a regra. Tente novamente.";
    status.classList.add("is-error");
  } finally {
    submit.disabled = false;
  }
}
async function deleteNotificationReminderRule(ruleId) {
  if (!cloudUser) {
    showToast("Entre na sua conta para excluir esta regra.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!window.confirm("Excluir esta regra de notificação?")) return;
  try {
    await window.supabaseApp.deleteNotificationReminderRule(ruleId);
    notificationReminderRules = notificationReminderRules.filter((rule) => rule.id !== ruleId);
    renderNotificationReminderOverview();
    syncSystemReminderActivityHeartbeat();
    await cleanupStudyPushSubscriptionIfUnused();
    showToast("Regra de notificação excluída.");
  } catch (error) {
    console.error("Não foi possível excluir a regra de notificação.", error);
    showToast(error.message || "Não foi possível excluir a regra. Tente novamente.");
  }
}
async function deleteStudyReminderSettings() {
  const status = byId("study-reminder-settings-status");
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para excluir este lembrete.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!window.confirm("Excluir o lembrete de Estudos? Ele será desativado e voltará às configurações padrão.")) return;
  try {
    await window.supabaseApp.deleteStudyReminderSettings();
    studyRemindersEnabled = false;
    studyReminderIntervalHours = DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
    studyReminderMessage = DEFAULT_STUDY_REMINDER_MESSAGE;
    studyReminderSettingsDirty = false;
    renderStudy();
    syncSystemReminderActivityHeartbeat();
    await cleanupStudyPushSubscriptionIfUnused();
    status.textContent = "Lembrete excluído e desativado.";
  } catch (error) {
    console.error("Não foi possível excluir o lembrete de Estudos.", error);
    status.textContent = error.message || "Não foi possível excluir o lembrete. Tente novamente.";
    status.classList.add("is-error");
  }
}
function toggleStudyReminderSettings() {
  const panel = byId("study-reminder-settings");
  const opening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !opening);
  byId("study-reminder-settings-toggle").setAttribute("aria-expanded", String(opening));
  if (opening) {
    renderStudyReminderSettings();
    byId("study-reminder-message").focus();
  }
}
async function saveStudyReminderSettings(event) {
  event.preventDefault();
  const status = byId("study-reminder-settings-status");
  const submit = byId("study-reminder-settings-submit");
  const intervalHours = Number(byId("study-reminder-interval").value);
  const message = byId("study-reminder-message").value.trim();
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para salvar as configurações dos lembretes.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!Number.isInteger(intervalHours) || intervalHours < 1 || intervalHours > 24) {
    status.textContent = "Escolha um intervalo entre 1 e 24 horas.";
    status.classList.add("is-error");
    return;
  }
  if (!message || message.length > 240) {
    status.textContent = "Escreva uma mensagem de até 240 caracteres.";
    status.classList.add("is-error");
    return;
  }
  submit.disabled = true;
  try {
    const state = await window.supabaseApp.updateStudyReminderSettings(intervalHours, message);
    studyReminderSettingsDirty = false;
    updateStudyPointState(state);
    status.textContent = "Configurações salvas. O próximo lembrete seguirá o novo intervalo.";
  } catch (error) {
    console.error("Não foi possível salvar as configurações dos lembretes.", error);
    status.textContent = error.message || "Não foi possível salvar as configurações. Tente novamente.";
    status.classList.add("is-error");
  } finally {
    submit.disabled = false;
  }
}
async function testStudyReminderNotification() {
  const status = byId("study-reminder-settings-status");
  const button = byId("study-reminder-settings-test");
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para testar as notificações.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    status.textContent = "Aguarde a sincronização da sua conta.";
    status.classList.add("is-error");
    return;
  }
  const message = byId("study-reminder-message").value.trim();
  if (!message || message.length > 240) {
    status.textContent = "Escreva uma mensagem de até 240 caracteres antes de testar.";
    status.classList.add("is-error");
    return;
  }
  button.disabled = true;
  try {
    if (!await ensureStudyPushSubscription()) return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) throw new Error("Não foi possível registrar este dispositivo para notificações.");
    await window.supabaseApp.testStudyPushNotification(subscription.endpoint, message);
    status.textContent = "Teste enviado para este dispositivo. Confira se a notificação apareceu.";
  } catch (error) {
    console.error("Não foi possível enviar a notificação de teste.", error);
    status.textContent = error.message || "Falha ao enviar o teste. Confira a configuração do serviço de notificações.";
    status.classList.add("is-error");
  } finally {
    button.disabled = false;
  }
}
function populateStudySubjects() {
  const select = byId("study-subject-filter"); select.replaceChildren();
  const all = document.createElement("option"); all.value = ""; all.textContent = "Todas as matérias"; select.append(all);
  for (const subject of studySubjects()) { const option = document.createElement("option"); option.value = subject; option.textContent = subject; select.append(option); }
  updateSelectedQuestionCount();
}
function updateSelectedQuestionCount() {
  const subject = byId("study-subject-filter").value;
  const count = subject ? window.pernambucoQuestionBank.questions.filter((question) => question.subject.toLocaleUpperCase("pt-BR") === subject).length : window.pernambucoQuestionBank.poolSize;
  byId("study-question-count").textContent = `${formatNumber(count)} ${count === 1 ? "questão autoral" : "questões autorais"}`;
}
function renderStudy() {
  renderAchievementGallery();
  renderGameJourney();
  renderStudyReminderSettings();
  renderNotificationReminderOverview();
  byId("study-access-note").textContent = cloudUser ? "Seu progresso está sincronizado com sua conta." : "Seu progresso fica salvo neste dispositivo. Entre para sincronizá-lo entre dispositivos.";
  byId("account-label").textContent = cloudUser ? "Sair" : "Entrar";
  byId("account-button").setAttribute("aria-label", cloudUser ? "Sair da conta" : "Entrar ou criar conta");
}
function requireStudyAccess() {
  if (cloudUser && !studyCloudReady) { showToast("Aguarde a sincronização do seu progresso."); return false; }
  return true;
}
function startAdminPractice() {
  if (!requireStudyAccess()) return;
  try {
    const subjectFilter = byId("study-subject-filter").value;
    const question = window.pernambucoQuestionBank.nextQuestion(studyProgress.adminCursor, subjectFilter);
    studyProgress.adminCursor = question.nextCursor;
    activeStudyQuestion = { question, subjectFilter }; selectedAnswer = null;
    byId("study-question-subject").textContent = question.subject;
    byId("study-question-sequence").textContent = `QUESTÃO ${formatNumber(question.nextCursor)} DE ${formatNumber(question.poolSize)}`;
    byId("study-question-title").textContent = "Prática de estudos";
    byId("study-question-icon").replaceChildren(createStudyIcon(subjectBadgeIcon(question.subject.toLocaleUpperCase("pt-BR"))));
    byId("study-question-intro").textContent = "Leia o enunciado, escolha uma alternativa e confira a explicação.";
    const reference = question.reference; const hasReference = Boolean(reference?.url);
    byId("study-reference").classList.toggle("hidden", !hasReference);
    if (hasReference) {
      byId("study-difficulty").textContent = `Nível ${question.difficulty || "Básica"}`;
      byId("study-topic").textContent = `Tema: ${question.topic || question.subject}`;
      byId("study-exam").textContent = `${reference.exam} · ${reference.year}`;
      byId("study-board").textContent = reference.board;
      const source = byId("study-source-link"); source.href = reference.url; source.classList.remove("hidden");
      byId("study-reference-note").textContent = "Enunciado autoral; não é transcrição da prova indicada.";
    }
    byId("study-question-prompt").textContent = question.question;
    byId("study-question-feedback").textContent = ""; byId("study-question-feedback").className = "quiz-feedback";
    byId("study-answer-key").classList.add("hidden"); byId("study-next-question").classList.add("hidden"); byId("study-question-submit").classList.remove("hidden"); byId("study-question-submit").disabled = true;
    byId("study-next-question").textContent = "Próxima questão →";
    const options = byId("study-question-options"); options.replaceChildren();
    question.options.forEach((label, index) => {
      const option = document.createElement("button"); option.type = "button"; option.className = "quiz-option"; option.textContent = `${String.fromCharCode(65 + index)}. ${label}`;
      option.addEventListener("click", () => { selectedAnswer = index; options.querySelectorAll(".quiz-option").forEach((item, position) => item.classList.toggle("selected", position === index)); byId("study-question-submit").disabled = false; });
      options.append(option);
    });
    byId("study-question-modal").classList.remove("hidden"); byId("study-question-modal").setAttribute("aria-hidden", "false"); playFeedbackSound("pageflip"); saveStudyProgress();
  } catch (error) { console.error("Não foi possível carregar uma questão.", error); showToast(error.message || "Não foi possível carregar uma questão."); }
}
function closeStudyQuestion() { byId("study-question-modal").classList.add("hidden"); byId("study-question-modal").setAttribute("aria-hidden", "true"); activeStudyQuestion = null; activeStudyModal = null; if (studyChallenge) { window.clearInterval(studyChallengeTimer); studyChallengeTimer = undefined; studyChallenge = null; } }
function submitStudyAnswer() {
  if (!requireStudyAccess() || !activeStudyQuestion || selectedAnswer === null) return;
  const { question } = activeStudyQuestion; const correct = selectedAnswer === question.correctIndex;
  const pointsAwarded = recordStudyResponse(question, correct);
  if (cloudUser) void saveCloudStudyAnswer(pointsAwarded);
  if (studyChallenge?.active && studyChallenge.lastCountedQuestionId !== question.id) {
    studyChallenge.lastCountedQuestionId = question.id;
    studyChallenge.answered++;
    if (correct) studyChallenge.correct++;
    studyChallenge.points += pointsAwarded;
    if (studyChallenge.answered >= studyChallenge.totalQuestions) byId("study-next-question").textContent = "Ver resultado →";
  }
  const feedback = byId("study-question-feedback");
  if (correct) {
    playFeedback("correct", [20]);
    feedback.textContent = `Correto! +${pointsAwarded} pontos. ${question.explanation}`; feedback.className = "quiz-feedback correct";
    byId("study-question-options").querySelectorAll(".quiz-option").forEach((option, index) => { option.disabled = true; option.classList.toggle("correct", index === question.correctIndex); });
    byId("study-question-submit").disabled = true; byId("study-next-question").classList.remove("hidden");
  } else {
    playFeedback("wrong", [30, 50, 30]);
    feedback.textContent = "Essa alternativa não está correta. Reveja o enunciado e tente outra vez."; feedback.className = "quiz-feedback";
    byId("study-answer-key").classList.remove("hidden"); selectedAnswer = null; byId("study-question-submit").disabled = true;
  }
}
function revealStudyAnswer() {
  if (!activeStudyQuestion) return;
  const question = activeStudyQuestion.question; const answer = question.correctIndex;
  byId("study-question-feedback").textContent = `Gabarito: ${String.fromCharCode(65 + answer)}. ${question.options[answer]} ${question.explanation}`;
  byId("study-question-feedback").className = "quiz-feedback correct"; byId("study-answer-key").classList.add("hidden");
  byId("study-question-options").querySelectorAll(".quiz-option").forEach((option, index) => { option.disabled = true; option.classList.toggle("correct", index === answer); });
  byId("study-next-question").classList.remove("hidden");
}
function openStudyHelp() { const modal = byId("study-help-modal"); modal.classList.remove("hidden"); modal.setAttribute("aria-hidden", "false"); byId("close-study-help").focus(); }
function closeStudyHelp() { const modal = byId("study-help-modal"); modal.classList.add("hidden"); modal.setAttribute("aria-hidden", "true"); byId("open-study-help").focus(); }
// Comemoração de selo: modal leve, só visual, que não bloqueia o fluxo de
// respostas — o progresso já foi salvo e o toast continua sendo exibido.
function openStudyBadgeCelebration(badge) {
  if (!badge) return;
  playFeedback("badge", [60, 60, 120]);
  const modal = byId("study-badge-modal");
  if (!modal) return;
  byId("study-badge-title").textContent = badge.title;
  byId("study-badge-description").textContent = badge.description || "";
  byId("study-badge-icon").replaceChildren(createStudyIcon(badge.icon || "award"));
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  byId("close-study-badge").focus();
}
function closeStudyBadgeCelebration() {
  const modal = byId("study-badge-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
// Desafio relâmpago: 5 minutos para responder até 10 questões do banco, com a
// contagem regressiva no próprio modal de questões. Os pontos são só os de
// cada resposta, via recordStudyResponse() — nenhum bônus por concluir.
const STUDY_CHALLENGE_DURATION_SECONDS = 300;
const STUDY_CHALLENGE_TOTAL_QUESTIONS = 10;
function startStudyChallenge() {
  if (!requireStudyAccess()) return;
  if (studyChallenge?.active) return;
  studyChallenge = { active: true, finished: false, remainingSeconds: STUDY_CHALLENGE_DURATION_SECONDS, answered: 0, correct: 0, points: 0, totalQuestions: STUDY_CHALLENGE_TOTAL_QUESTIONS, lastCountedQuestionId: null };
  activeStudyQuestion = null;
  startChallengeQuestion();
  if (!activeStudyQuestion) { studyChallenge = null; return; }
  studyChallengeTimer = window.setInterval(() => {
    if (!studyChallenge?.active) return;
    studyChallenge.remainingSeconds--;
    updateChallengeCountdown();
    if (studyChallenge.remainingSeconds <= 0) endStudyChallenge("time");
  }, 1000);
}
function updateChallengeCountdown() {
  if (!studyChallenge?.active || !activeStudyQuestion) return;
  byId("study-question-sequence").textContent = `DESAFIO · ${formatStudyDuration(studyChallenge.remainingSeconds)}`;
}
function startChallengeQuestion() {
  startAdminPractice();
  if (!activeStudyQuestion || !studyChallenge) return;
  byId("study-question-title").textContent = "Desafio relâmpago";
  byId("study-question-intro").textContent = `Responda até ${studyChallenge.totalQuestions} questões em 5 minutos. Cada acerto vale os pontos normais.`;
  updateChallengeCountdown();
}
function advanceStudyQuestion() {
  if (!activeStudyQuestion) return;
  if (studyChallenge?.finished) { studyChallenge = null; closeStudyQuestion(); return; }
  if (studyChallenge?.active && studyChallenge.answered >= studyChallenge.totalQuestions) { endStudyChallenge("complete"); return; }
  if (studyChallenge?.active) { startChallengeQuestion(); return; }
  startAdminPractice();
}
function endStudyChallenge(reason) {
  if (!studyChallenge) return;
  window.clearInterval(studyChallengeTimer);
  studyChallengeTimer = undefined;
  const result = studyChallenge;
  studyChallenge = { ...result, active: false, finished: true };
  byId("study-question-title").textContent = "Desafio concluído!";
  byId("study-question-intro").textContent = reason === "time" ? "O tempo acabou!" : "Você respondeu todas as questões do desafio!";
  byId("study-question-prompt").textContent = `Respostas: ${formatNumber(result.answered)} · Acertos: ${formatNumber(result.correct)} · Pontos ganhos: ${formatNumber(result.points)}.`;
  byId("study-question-options").replaceChildren();
  byId("study-question-feedback").textContent = "";
  byId("study-question-feedback").className = "quiz-feedback";
  byId("study-answer-key").classList.add("hidden");
  byId("study-question-submit").classList.add("hidden");
  const nextButton = byId("study-next-question");
  nextButton.textContent = "Fechar desafio";
  nextButton.classList.remove("hidden");
  showToast(`Desafio concluído: ${formatNumber(result.correct)} acertos e ${formatNumber(result.points)} pontos!`);
  saveStudyProgress();
}
// Flashcards: revisão sem estado — cada carta vem de nextQuestion() com um
// cursor próprio (a sequência da prática não muda). Frente: enunciado;
// verso: gabarito + explicação. Sem repetição espaçada.
function openStudyFlashcards() {
  if (!requireStudyAccess()) return;
  loadNextStudyFlashcard();
  if (!activeStudyFlashcard) return;
  const modal = byId("study-flashcard-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  byId("close-study-flashcard").focus();
}
function loadNextStudyFlashcard() {
  try {
    const subjectFilter = byId("study-subject-filter").value;
    const question = window.pernambucoQuestionBank.nextQuestion(studyFlashcardCursor, subjectFilter);
    studyFlashcardCursor = question.nextCursor;
    activeStudyFlashcard = question;
    byId("study-flashcard-subject").textContent = question.subject;
    byId("study-flashcard-topic").textContent = `Tema: ${question.topic || question.subject} · Nível ${question.difficulty || "Básica"}`;
    byId("study-flashcard-front").textContent = question.question;
    byId("study-flashcard-back").classList.add("hidden");
    byId("study-flashcard-answer").textContent = `${String.fromCharCode(65 + question.correctIndex)}. ${question.options[question.correctIndex]}`;
    byId("study-flashcard-explanation").textContent = question.explanation;
    byId("study-flashcard-flip").textContent = "Virar carta";
  } catch (error) { console.error("Não foi possível carregar um flashcard.", error); showToast(error.message || "Não foi possível carregar um flashcard."); }
}
function flipStudyFlashcard() {
  if (!activeStudyFlashcard) return;
  const backHidden = byId("study-flashcard-back").classList.toggle("hidden");
  byId("study-flashcard-flip").textContent = backHidden ? "Virar carta" : "Ver pergunta";
}
function closeStudyFlashcards() {
  const modal = byId("study-flashcard-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  activeStudyFlashcard = null;
}
function setAccountButton() { byId("account-label").textContent = cloudUser ? "Sair" : "Entrar"; byId("account-button").setAttribute("aria-label", cloudUser ? "Sair da conta" : "Entrar ou criar conta"); }
function showAuthModal() { byId("auth-feedback").textContent = ""; byId("auth-feedback").className = "auth-feedback"; byId("auth-modal").classList.remove("hidden"); byId("auth-modal").setAttribute("aria-hidden", "false"); byId("auth-email").focus(); }
function closeAuthModal() { byId("auth-modal").classList.add("hidden"); byId("auth-modal").setAttribute("aria-hidden", "true"); }
function setAuthMode(mode) {
  authMode = mode; const signingUp = mode === "sign-up";
  byId("auth-title").textContent = signingUp ? "Crie sua conta" : "Entre para sincronizar seus estudos";
  byId("auth-submit").textContent = signingUp ? "Criar conta" : "Entrar";
  byId("auth-mode-toggle").textContent = signingUp ? "Já tem conta? Entrar" : "Ainda não tem conta? Criar conta";
  byId("auth-password").autocomplete = signingUp ? "new-password" : "current-password";
  byId("auth-feedback").textContent = ""; byId("auth-feedback").className = "auth-feedback";
}
function isMissingNotificationReminderSchema(error) {
  const message = `${error?.message || ""} ${error?.details || ""}`;
  return ["42P01", "PGRST204", "PGRST205"].includes(error?.code)
    && /notification_reminder_rules/i.test(message)
    || /could not find the table ['"]public\.notification_reminder_rules['"] in the schema cache/i.test(message);
}
function normalizeNotificationReminderRules(rows) {
  const allowed = {
    study: new Set(["inactivity"]),
    finance: new Set(["inactivity", "finance_due"]),
    vehicle: new Set(["inactivity", "vehicle_due"])
  };
  return (rows || []).filter((row) => allowed[row.system_key]?.has(row.condition_type))
    .map((row) => ({
      id: row.id,
      system_key: row.system_key,
      condition_type: row.condition_type,
      reminders_enabled: row.reminders_enabled === true,
      interval_hours: Number.isSafeInteger(row.interval_hours) && row.interval_hours >= 1 && row.interval_hours <= 24
        ? row.interval_hours
        : DEFAULT_SYSTEM_REMINDER_INTERVAL_HOURS,
      lead_days: Number.isSafeInteger(row.lead_days) && row.lead_days >= 0 && row.lead_days <= 30
        ? row.lead_days
        : 0,
      reminder_message: typeof row.reminder_message === "string" && row.reminder_message.trim()
        ? row.reminder_message.trim()
        : "Acesse este sistema para manter sua rotina em dia."
    }));
}
async function activateUser(user) {
  window.clearInterval(systemReminderActivityHeartbeat);
  systemReminderActivityHeartbeat = undefined;
  await stopStudyTimer();
  cloudUser = user; studyCloudReady = false; setAccountButton();
  setRealtimeStatus("connecting", "Carregando dados da conta…");
  const saved = await window.supabaseApp.loadStudyProgress(user.id);
  studyProgress = saved ? normalizeStudyProgress(saved.progress) : loadGuestStudyProgress();
  const pointState = await window.supabaseApp.initializeStudyPoints(
    studyProgress.achievements.points,
    studyProgress.achievements.studySeconds,
    studyProgress.achievements.studyRemainderSeconds
  );
  try {
    notificationReminderRules = normalizeNotificationReminderRules(await window.supabaseApp.loadNotificationReminderRules(user.id));
    notificationReminderRulesAvailable = true;
  } catch (error) {
    if (!isMissingNotificationReminderSchema(error)) throw error;
    notificationReminderRules = [];
    notificationReminderRulesAvailable = false;
    console.error("O Supabase não encontrou a tabela de regras múltiplas de notificação.", error);
  }
  studyPointBalance = pointState.points;
  studyRemindersEnabled = pointState.reminders_enabled === true;
  studyReminderIntervalHours = Number.isSafeInteger(pointState.reminder_interval_hours) && pointState.reminder_interval_hours >= 1 && pointState.reminder_interval_hours <= 24
    ? pointState.reminder_interval_hours
    : DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
  studyReminderMessage = typeof pointState.reminder_message === "string" && pointState.reminder_message.trim()
    ? pointState.reminder_message.trim()
    : DEFAULT_STUDY_REMINDER_MESSAGE;
  studyTimeSeconds = Number.isSafeInteger(pointState.study_seconds) ? pointState.study_seconds : 0;
  studyTimeRemainderSeconds = Number.isSafeInteger(pointState.study_remainder_seconds) ? pointState.study_remainder_seconds : 0;
  studyProgress.achievements.points = studyPointBalance;
  studyProgress.achievements.studySeconds = studyTimeSeconds;
  studyProgress.achievements.studyRemainderSeconds = studyTimeRemainderSeconds;
  studyCloudReady = true;
  syncSystemReminderActivityHeartbeat();
  tribunalSyncOnLogin();
  if (!saved) await window.supabaseApp.saveStudyProgress(user.id, structuredClone(studyProgress));
  await window.financeApp?.setUser(user);
  await setCarUser(user);
  await startRealtimeSync(user.id);
  renderStudy(); closeAuthModal(); syncStudyTimerState(); showToast(saved ? "Progresso de estudos carregado." : "Conta conectada. Seu progresso será sincronizado.");
  if (!notificationReminderRulesAvailable) showToast(NOTIFICATION_REMINDER_SCHEMA_NOTICE);
}
async function initializeSupabase() {
  try {
    const client = await window.supabaseApp.getClient().catch(() => null);
    if (!client) { setRealtimeStatusDisplay("local", "Somente neste dispositivo"); tribunalSyncResetLocal(); await window.financeApp?.setUser(null); return; }
    const session = await window.supabaseApp.getSession().catch(() => null);
    if (session) await activateUser(session.user); else { tribunalSyncResetLocal(); await window.financeApp?.setUser(null); }
  } catch (error) { console.error("Não foi possível iniciar a conexão com o Supabase.", error); setRealtimeStatus("error", "Não foi possível conectar ao Supabase"); showToast("Não foi possível conectar ao Supabase. Confira a configuração e tente novamente."); }
}
async function handleAccountClick() {
  if (!cloudUser) { showAuthModal(); return; }
  try {
    await stopStudyTimer();
    await flushStudyProgress(); await window.supabaseApp.signOut();
    window.clearInterval(systemReminderActivityHeartbeat);
    systemReminderActivityHeartbeat = undefined;
    await stopRealtimeSync();
    cloudUser = null; studyCloudReady = false; studyProgress = loadGuestStudyProgress();
    studyPointBalance = studyProgress.achievements.points; studyRemindersEnabled = false;
    studyReminderIntervalHours = DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
    studyReminderMessage = DEFAULT_STUDY_REMINDER_MESSAGE;
    studyReminderSettingsDirty = false;
    notificationReminderRules = [];
    notificationReminderRulesAvailable = true;
    activeReminderSystem = "study";
    studyTimeSeconds = studyProgress.achievements.studySeconds;
    studyTimeRemainderSeconds = studyProgress.achievements.studyRemainderSeconds;
    await window.financeApp?.setUser(null); await setCarUser(null); setAccountButton(); setRealtimeStatusDisplay("local", "Somente neste dispositivo"); renderStudy(); showToast("Você saiu da conta. Seu progresso local continua neste dispositivo.");
    tribunalSyncResetLocal();
    syncStudyTimerState();
  } catch (error) { console.error("N?o foi poss?vel sair da conta.", error); showToast("N?o foi poss?vel sair da conta. Tente novamente."); }
}
async function handleAuthSubmit(event) {
  event.preventDefault(); const feedback = byId("auth-feedback"); const submit = byId("auth-submit");
  const email = byId("auth-email").value.trim(); const password = byId("auth-password").value;
  submit.disabled = true; feedback.textContent = ""; feedback.className = "auth-feedback";
  try {
    const client = await window.supabaseApp.getClient(); if (!client) throw new Error("Configure a URL e a chave pública do Supabase em supabase-config.js.");
    if (authMode === "sign-up") {
      const result = await window.supabaseApp.signUp(email, password);
      if (result.session) await activateUser(result.user);
      else { feedback.textContent = "Conta criada. Confirme seu e-mail e depois entre."; feedback.className = "auth-feedback success"; setAuthMode("sign-in"); feedback.textContent = "Conta criada. Confirme seu e-mail e depois entre."; feedback.className = "auth-feedback success"; }
    } else await activateUser(await window.supabaseApp.signIn(email, password));
  } catch (error) { console.error("Falha na autenticação.", error); feedback.textContent = error.message || "Não foi possível autenticar. Confira os dados e tente novamente."; feedback.className = "auth-feedback"; }
  finally { submit.disabled = false; }
}
function openFinanceSystem() {
  showSection("financas");
}

byId("finance-retry-sync").addEventListener("click", () => {
  if (cloudUser) setPersonalFinanceUser(cloudUser);
});
byId("personal-finance-date").value = localDateInputValue();
byId("personal-finance-due-date").value = "";
byId("personal-finance-month").value = localDateInputValue().slice(0, 7);
byId("finance-show-overview").addEventListener("click", () => showFinanceView("overview"));
byId("finance-show-settings").addEventListener("click", () => showFinanceView("settings"));
byId("finance-theme-toggle").addEventListener("click", () => {
  setFinanceDarkTheme(!byId("financas").classList.contains("finance-dark"));
  showFinanceSavedAlert("Tema atualizado!");
});
document.querySelectorAll(".finance-side-link[data-finance-page]").forEach((button) => {
  if (["overview", "settings"].includes(button.dataset.financePage)) return;
  button.addEventListener("click", () => showFinanceView(button.dataset.financePage));
});
byId("finance-route-view").addEventListener("input", (event) => {
  if (event.target.matches("[data-finance-route-search]")) {
    const value = event.target.value; const start = event.target.selectionStart;
    renderFinanceRoutePage(activeFinanceView, value);
    const search = byId("finance-route-view").querySelector("[data-finance-route-search]");
    search?.focus(); search?.setSelectionRange(start, start);
  }
});
byId("finance-route-view").addEventListener("change", (event) => {
  if (event.target.matches("[data-finance-calendar-month]")) { financeCalendarMonth = event.target.value; renderFinanceRoutePage("calendar"); }
  if (event.target.matches("[data-finance-history-filter]")) {
    financeHistoryFilterValues[event.target.dataset.financeHistoryFilter] = event.target.value;
    const search = byId("finance-route-view").querySelector("[data-finance-route-search]")?.value || "";
    renderFinanceRoutePage(activeFinanceView, search);
  }
  if (event.target.matches("[data-finance-report-filter]")) {
    const filterName = event.target.dataset.financeReportFilter;
    financeReportFilterValues[filterName] = filterName === "year" && event.target.value === "all" ? "" : event.target.value;
    if (filterName === "year" && event.target.value !== "all") {
      financeReportFilterValues.month = ""; financeReportFilterValues.from = ""; financeReportFilterValues.to = "";
    } else if (filterName === "month" && event.target.value) {
      financeReportFilterValues.year = ""; financeReportFilterValues.from = ""; financeReportFilterValues.to = "";
    } else if ((filterName === "from" || filterName === "to") && event.target.value) {
      financeReportFilterValues.year = ""; financeReportFilterValues.month = "";
    }
    renderFinanceRoutePage("reports");
  }
  if (event.target.matches("select[name='installmentId']")) {
    const installment = personalFinanceInstallments.find((item) => item.id === event.target.value);
    if (installment) event.target.form.elements.amount.value = ((Number(installment.amount_cents) - Number(installment.amount_paid_cents)) / 100).toFixed(2);
  }
  if (event.target.matches("select[name='categoryId']")) {
    const category = personalFinanceCategories.find((item) => item.id === event.target.value);
    const subcategory = event.target.form.elements.subcategoryId;
    subcategory.replaceChildren(new Option("Sem subcategoria", ""));
    for (const child of category?.subcategories || []) subcategory.add(new Option(child.name, child.id));
  }
});
byId("finance-route-view").addEventListener("submit", async (event) => {
  const form = event.target.closest("form[data-finance-action], form[data-finance-debt-payment], form[data-finance-contribution], form[data-finance-edit]");
  if (!form) return;
  event.preventDefault();
  const submitButton = form.querySelector("button[type='submit']");
  if (submitButton?.disabled) return;
  if (submitButton) submitButton.disabled = true;
  const values = new FormData(form);
  const amount = Number(values.get("amount"));
  const amountCents = Math.round(amount * 100);
  if (values.has("amount") && (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountCents))) {
    showToast("Informe um valor válido.");
    if (submitButton) submitButton.disabled = false;
    return;
  }
  try {
    const action = form.dataset.financeAction;
    if (form.dataset.financeEdit) {
      const original = personalFinanceTransactions.find((item) => item.id === form.dataset.financeEdit);
      if (!original) throw new Error("Movimentação não encontrada.");
      const date = String(values.get("date")); const dueDate = String(values.get("dueDate") || "") || null;
      if (!date) throw new Error("Informe a data da movimentação.");
      const nextStatus = String(values.get("status"));
      const nextAccountId = String(values.get("accountId") || "");
      const categoryId = String(values.get("categoryId") || "") || null;
      const subcategoryId = String(values.get("subcategoryId") || "") || null;
      const category = personalFinanceCategories.find((entry) => entry.id === categoryId);
      const subcategory = category?.subcategories.find((entry) => entry.id === subcategoryId);
      if (categoryId && (!category || !(category.categoryType === "both" || category.categoryType === original.type))) throw new Error("A categoria não corresponde ao tipo da movimentação.");
      if (subcategoryId && !subcategory) throw new Error("Escolha uma subcategoria desta categoria.");
      if (original.type === "expense" && nextStatus === "paid") {
        const available = accountBalanceCents(nextAccountId) + (original.status === "paid" && original.accountId === nextAccountId ? original.amountCents : 0);
        if (available < amountCents) throw new Error("Saldo insuficiente para pagar esta despesa.");
      }
      if (original.type === "transfer" && nextStatus === "completed") {
        const available = accountBalanceCents(original.sourceAccountId) + (original.status === "completed" ? original.amountCents : 0);
        if (available < amountCents) throw new Error("Saldo insuficiente para concluir esta transferência.");
      }
      const changes = { amount_cents: amountCents, transaction_date: date, due_date: dueDate, description: String(values.get("description") || "").trim() || null, status: nextStatus };
      if (original.type !== "transfer") {
        changes.account_id = nextAccountId; changes.category_id = categoryId; changes.subcategory_id = subcategoryId;
        changes.notes = String(values.get("notes") || "").trim() || null;
        changes.payment_method = String(values.get("paymentMethod") || "") || null;
        changes.expense_nature = String(values.get("expenseNature") || "") || null;
        changes.income_nature = String(values.get("incomeNature") || "") || null;
      }
      await updateFinanceCloudRow("finance_transactions", original.id, changes);
      Object.assign(original, { amountCents, date, dueDate, description: changes.description, status: nextStatus, categoryId, categoryName: category?.name || "", subcategoryId, subcategoryName: subcategory?.name || "", notes: changes.notes, paymentMethod: changes.payment_method, expenseNature: changes.expense_nature, incomeNature: changes.income_nature });
      if (nextAccountId) original.accountId = nextAccountId;
      activeFinanceEditId = null;
    } else if (action === "transfer") {
      const sourceAccountId = String(values.get("sourceAccountId"));
      const destinationAccountId = String(values.get("destinationAccountId"));
      if (sourceAccountId === destinationAccountId) throw new Error("Escolha contas diferentes para a transferência.");
      if (accountBalanceCents(sourceAccountId) < amountCents) throw new Error("O saldo da conta de origem é insuficiente.");
      const date = String(values.get("date"));
      if (!date) throw new Error("Informe a data da transferência.");
      const id = createFinanceItemId();
      const transaction = await insertFinanceCloudRow("finance_transactions", { id, transaction_type: "transfer", amount_cents: amountCents, transaction_date: date, description: String(values.get("description") || "").trim() || null, status: "completed", source_account_id: sourceAccountId, destination_account_id: destinationAccountId, recurrence: "once" });
      personalFinanceTransactions.unshift({ id: transaction.id || id, type: "transfer", amountCents, date, status: "completed", sourceAccountId, destinationAccountId, description: transaction.description ?? (String(values.get("description") || "").trim() || null) });
    } else if (action === "debt") {
      const count = Number(values.get("installments"));
      const originalAmount = amountCents;
      const installmentAmountCents = Math.round(Number(values.get("installmentAmount") || 0) * 100) || Math.ceil(originalAmount / count);
      if (!Number.isInteger(count) || count < 1 || count > 1200) throw new Error("Informe uma quantidade válida de parcelas.");
      if (installmentAmountCents < 1 || installmentAmountCents * (count - 1) >= originalAmount) throw new Error("O valor das parcelas precisa corresponder ao total da dívida.");
      const creditor = String(values.get("creditor")).trim();
      const dueDate = String(values.get("dueDate"));
      if (!dueDate || !values.get("contractedOn")) throw new Error("Informe as datas da contratação e do primeiro vencimento.");
      if (dueDate < String(values.get("contractedOn"))) throw new Error("O vencimento não pode ser anterior à contratação.");
      const debt = await insertFinanceCloudRow("finance_debts", { id: createFinanceItemId(), creditor, description: String(values.get("description") || "").trim() || null, original_amount_cents: originalAmount, contracted_on: String(values.get("contractedOn")), due_date: dueDate, installment_count: count, installment_amount_cents: installmentAmountCents, monthly_interest_bps: Math.round(Number(values.get("interest") || 0) * 100), status: "active", notes: String(values.get("notes") || "").trim() || null });
      const installmentRows = [];
      const [year, month, day] = dueDate.split("-").map(Number);
      for (let index = 0; index < count; index++) {
        const targetMonth = month - 1 + index;
        const due = new Date(year, targetMonth, Math.min(day, new Date(year, targetMonth + 1, 0).getDate()));
        const installmentDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
        const cents = index === count - 1 ? originalAmount - installmentAmountCents * (count - 1) : installmentAmountCents;
        installmentRows.push({ id: createFinanceItemId(), debt_id: debt.id, installment_number: index + 1, due_date: installmentDate, amount_cents: cents, amount_paid_cents: 0, status: "pending" });
      }
      let newInstallments;
      try { newInstallments = await insertFinanceCloudRows("finance_debt_installments", installmentRows); }
      catch (error) { if (financeCloudUserId) await window.supabaseApp.deletePersonalFinanceRow("finance_debts", debt.id); throw error; }
      personalFinanceDebts.unshift(debt); personalFinanceInstallments.push(...newInstallments);
    } else if (form.dataset.financeDebtPayment) {
      const debtId = form.dataset.financeDebtPayment;
      const installmentId = String(values.get("installmentId") || "") || null;
      const accountId = String(values.get("accountId"));
      const debt = personalFinanceDebts.find((item) => item.id === debtId);
      if (!debt) throw new Error("Dívida não encontrada.");
      const totalPaid = personalFinanceDebtPayments.filter((item) => item.debt_id === debtId).reduce((sum, item) => sum + Number(item.amount_cents), 0);
      if (amountCents > Number(debt.original_amount_cents) - totalPaid) throw new Error("O pagamento excede o saldo devedor.");
      if (accountBalanceCents(accountId) < amountCents) throw new Error("Saldo insuficiente na conta selecionada.");
      if (installmentId) {
        const installment = personalFinanceInstallments.find((item) => item.id === installmentId);
        if (!installment || installment.debt_id !== debtId || amountCents > Number(installment.amount_cents) - Number(installment.amount_paid_cents)) throw new Error("O pagamento excede o saldo da parcela selecionada.");
      }
      const paidAt = localDateInputValue(); const transactionId = createFinanceItemId(); const paymentId = createFinanceItemId();
      let transactionIdSaved = transactionId;
      let payment;
      if (financeCloudUserId) {
        const result = await window.supabaseApp.registerPersonalFinanceDebtPayment({ transactionId, paymentId, debtId, installmentId, accountId, amountCents, paidOn: paidAt });
        transactionIdSaved = result.transaction_id;
        payment = { id: result.payment_id, debt_id: debtId, installment_id: installmentId, transaction_id: result.transaction_id, amount_cents: amountCents, paid_at: paidAt };
      } else {
        const transaction = await insertFinanceCloudRow("finance_transactions", { id: transactionId, transaction_type: "expense", amount_cents: amountCents, transaction_date: paidAt, due_date: paidAt, description: `Pagamento de dívida: ${debt.creditor}`, status: "paid", account_id: accountId, debt_id: debtId, debt_installment_id: installmentId, recurrence: "once" });
        transactionIdSaved = transaction.id || transactionId;
        payment = await insertFinanceCloudRow("finance_debt_payments", { id: paymentId, debt_id: debtId, installment_id: installmentId, transaction_id: transactionIdSaved, amount_cents: amountCents, paid_at: paidAt });
      }
      personalFinanceDebtPayments.unshift(payment);
      if (installmentId) {
        const installment = personalFinanceInstallments.find((item) => item.id === installmentId);
        installment.amount_paid_cents = Number(installment.amount_paid_cents) + amountCents;
        installment.status = installment.amount_paid_cents >= Number(installment.amount_cents) ? "paid" : "partial";
      }
      if (totalPaid + amountCents >= Number(debt.original_amount_cents)) {
        if (!financeCloudUserId) await updateFinanceCloudRow("finance_debts", debtId, { status: "paid" });
        debt.status = "paid";
      }
      personalFinanceTransactions.unshift({ id: transactionIdSaved, type: "expense", amountCents, date: paidAt, dueDate: paidAt, status: "paid", accountId, debtId, debtInstallmentId: installmentId, description: `Pagamento de dívida: ${debt.creditor}` });
    } else if (action === "budget") {
      const categoryId = String(values.get("categoryId") || "") || null;
      const budget = await insertFinanceCloudRow("finance_budgets", { id: createFinanceItemId(), name: String(values.get("name")).trim(), budget_type: "expense", category_id: categoryId, amount_cents: amountCents, period_type: "monthly", starts_on: `${localDateInputValue().slice(0, 7)}-01`, alert_thresholds: [70, 90, 100], is_active: true });
      personalFinanceBudgets.unshift(budget);
    } else if (action === "goal") {
      const goal = await insertFinanceCloudRow("finance_goals", { id: createFinanceItemId(), name: String(values.get("name")).trim(), target_amount_cents: amountCents, target_date: String(values.get("targetDate") || "") || null, status: "active" });
      personalFinanceGoals.unshift(goal);
    } else if (form.dataset.financeContribution) {
      const contribution = await insertFinanceCloudRow("finance_goal_contributions", { id: createFinanceItemId(), goal_id: form.dataset.financeContribution, account_id: String(values.get("accountId")) || null, amount_cents: amountCents, contribution_date: localDateInputValue() });
      personalFinanceGoalContributions.unshift(contribution);
    }
    form.reset();
    if (activeFinanceView === "new-expense" || activeFinanceView === "new-income") {
      byId("personal-finance-type").value = activeFinanceView === "new-expense" ? "expense" : "income";
      renderFinanceTransactionTypeFields();
      renderFinanceSubcategoryOptions();
    }
    savePersonalFinanceTransactions(); savePersonalFinanceExtras();
    renderPersonalFinance(); renderFinanceRoutePage(activeFinanceView);
    showFinanceSavedAlert();
    if (form.dataset.financeDebtPayment) playFeedbackSound("cashregister");
    else playFeedbackSound("tap");
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
  } finally {
    if (submitButton?.isConnected) submitButton.disabled = false;
  }
});
byId("finance-route-view").addEventListener("click", (event) => {
  const receiptButton = event.target.closest("[data-finance-receipt]");
  if (receiptButton) {
    const popup = window.open("about:blank", "_blank");
    (async () => {
      try {
        const url = await window.supabaseApp.getPersonalFinanceReceiptUrl(receiptButton.dataset.financeReceipt);
        if (popup) { popup.opener = null; popup.location.href = url; } else showToast("Permita a abertura de uma nova aba para ver o comprovante.");
      } catch (error) { popup?.close(); showToast(financeCloudErrorMessage(error)); }
    })();
    return;
  }
  const editButton = event.target.closest("[data-finance-edit-id]");
  if (editButton) { activeFinanceEditId = editButton.dataset.financeEditId; renderFinanceRoutePage(activeFinanceView); return; }
  const simulateButton = event.target.closest("[data-simulate-debt]");
  if (simulateButton) {
    const debt = personalFinanceDebts.find((item) => item.id === simulateButton.dataset.simulateDebt);
    if (!debt) return;
    const paid = personalFinanceDebtPayments.filter((item) => item.debt_id === debt.id).reduce((sum, item) => sum + Number(item.amount_cents), 0);
    const remaining = Math.max(0, Number(debt.original_amount_cents) - paid);
    const scheduled = personalFinanceInstallments.filter((item) => item.debt_id === debt.id && !["paid", "cancelled"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount_cents) - Number(item.amount_paid_cents), 0);
    const output = byId("finance-route-view").querySelector(`[data-debt-simulation="${CSS.escape(debt.id)}"]`);
    output.textContent = `Saldo cadastrado hoje: ${formatBRL(remaining)}. Total previsto nas parcelas restantes: ${formatBRL(scheduled)}. Diferença estimada: ${formatBRL(Math.max(0, scheduled - remaining))}. Consulte o credor para o valor oficial de quitação.`;
    output.classList.remove("hidden");
    return;
  }
  if (event.target.closest("[data-finance-cancel-edit]")) { activeFinanceEditId = null; renderFinanceRoutePage(activeFinanceView); return; }
  const budgetButton = event.target.closest("[data-archive-budget]");
  const goalButton = event.target.closest("[data-archive-goal]");
  if (budgetButton || goalButton) {
    (async () => {
      try {
        if (budgetButton) {
          await updateFinanceCloudRow("finance_budgets", budgetButton.dataset.archiveBudget, { is_active: false });
          personalFinanceBudgets = personalFinanceBudgets.filter((item) => item.id !== budgetButton.dataset.archiveBudget);
        } else {
          await updateFinanceCloudRow("finance_goals", goalButton.dataset.archiveGoal, { status: "archived" });
          const goal = personalFinanceGoals.find((item) => item.id === goalButton.dataset.archiveGoal); if (goal) goal.status = "archived";
        }
        savePersonalFinanceExtras(); renderFinanceRoutePage(activeFinanceView); showFinanceSavedAlert("Planejamento atualizado!");
      } catch (error) { showToast(financeCloudErrorMessage(error)); }
    })();
    return;
  }
  const removeButton = event.target.closest("[data-route-transaction-id]");
  if (!removeButton) return;
  const item = personalFinanceTransactions.find((entry) => entry.id === removeButton.dataset.routeTransactionId);
  if (!item) return;
  (async () => {
    try {
      if (financeCloudUserId) await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", item.id, { deleted_at: new Date().toISOString() });
      personalFinanceTransactions = personalFinanceTransactions.filter((entry) => entry.id !== item.id);
      savePersonalFinanceTransactions(); renderPersonalFinance(); renderFinanceRoutePage(activeFinanceView); showFinanceSavedAlert("Alteração salva com sucesso!");
    } catch (error) { showToast(financeCloudErrorMessage(error)); }
  })();
});
function financeTransactionsForExport() {
  if (activeFinanceView !== "reports") return personalFinanceTransactions;
  const month = financeReportFilterValues.month || byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
  return personalFinanceTransactions.filter((item) => {
    if (financeReportFilterValues.year && financeReportFilterValues.year !== "all" && item.date.slice(0, 4) !== financeReportFilterValues.year) return false;
    if (financeReportFilterValues.from && item.date < financeReportFilterValues.from) return false;
    if (financeReportFilterValues.to && item.date > financeReportFilterValues.to) return false;
    if (!financeReportFilterValues.year && !financeReportFilterValues.from && !financeReportFilterValues.to && item.date.slice(0, 7) !== month) return false;
    if (financeReportFilterValues.category && financeReportFilterValues.category !== "all" && item.categoryId !== financeReportFilterValues.category) return false;
    return true;
  });
}
byId("finance-route-view").addEventListener("click", (event) => {
  if (event.target.closest("[data-finance-print]")) window.print();
  if (event.target.closest("[data-finance-export='csv']")) {
    const rows = [["Data", "Tipo", "Descrição", "Categoria", "Conta", "Estado", "Valor"]];
    for (const item of financeTransactionsForExport()) rows.push([item.date, item.type, item.description || "", item.categoryName || "", personalFinanceAccounts.find((account) => account.id === item.accountId)?.name || "", item.status || "", (item.amountCents / 100).toFixed(2)]);
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `financas-${localDateInputValue()}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  if (event.target.closest("[data-finance-export='excel']")) {
    const escapeXml = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    const rows = [["Data", "Tipo", "Descrição", "Categoria", "Conta", "Estado", "Valor (R$)"]];
    for (const item of financeTransactionsForExport()) rows.push([item.date, item.type, item.description || "", item.categoryName || "", personalFinanceAccounts.find((account) => account.id === item.accountId)?.name || "", item.status || "", (item.amountCents / 100).toFixed(2)]);
    const xmlRows = rows.map((row) => `<Row>${row.map((cell, index) => `<Cell><Data ss:Type="${index === 6 ? "Number" : "String"}">${escapeXml(cell)}</Data></Cell>`).join("")}</Row>`).join("");
    const workbook = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Finanças"><Table>${xmlRows}</Table></Worksheet></Workbook>`;
    const url = URL.createObjectURL(new Blob([workbook], { type: "application/vnd.ms-excel;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `financas-${localDateInputValue()}.xls`; link.click(); URL.revokeObjectURL(url);
  }
});
byId("finance-backup-button").addEventListener("click", () => {
  const backup = { exportedAt: new Date().toISOString(), accounts: personalFinanceAccounts, categories: personalFinanceCategories, transactions: personalFinanceTransactions, debts: personalFinanceDebts, installments: personalFinanceInstallments, payments: personalFinanceDebtPayments, budgets: personalFinanceBudgets, goals: personalFinanceGoals, goalContributions: personalFinanceGoalContributions };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = `backup-financas-${localDateInputValue()}.json`; link.click(); URL.revokeObjectURL(url);
});
byId("finance-route-view").addEventListener("submit", async (event) => {
  if (event.target.id !== "finance-assistant-form") return;
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  const rawQuestion = String(formData.get("question") || "").trim();
  const output = byId("finance-assistant-answer");
  if (formData.get("useAI") === "on") {
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "Analisandoâ¦";
    output.textContent = "Consultando apenas os totais do período selecionadoâ¦";
    output.classList.remove("hidden");
    try {
      const selectedMonth = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
      const period = /\b(este ano|neste ano|anual|no ano)\b/i.test(rawQuestion) ? selectedMonth.slice(0, 4) : selectedMonth;
      output.textContent = await window.supabaseApp.askPersonalFinanceAI(rawQuestion, period);
    } catch (error) {
      output.textContent = error?.message || "Não foi possível obter a resposta da IA.";
    } finally {
      button.disabled = false;
      button.textContent = "Analisar";
    }
    return;
  }
  const question = rawQuestion.toLocaleLowerCase("pt-BR");
  const month = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
  const monthly = personalFinanceTransactions.filter((item) => item.date.slice(0, 7) === month);
  const spent = monthly.filter((item) => item.type === "expense" && item.status === "paid").reduce((sum, item) => sum + item.amountCents, 0);
  const income = monthly.filter((item) => item.type === "income" && item.status === "received").reduce((sum, item) => sum + item.amountCents, 0);
  const debt = personalFinanceDebts.reduce((sum, item) => sum + Math.max(0, Number(item.original_amount_cents) - personalFinanceDebtPayments.filter((payment) => payment.debt_id === item.id).reduce((paid, payment) => paid + Number(payment.amount_cents), 0)), 0);
  const pending = personalFinanceTransactions.filter((item) => ["pending", "forecast"].includes(financeTransactionState(item)));
  const categoryTotals = new Map();
  for (const item of monthly.filter((entry) => entry.type === "expense" && entry.status === "paid")) categoryTotals.set(item.categoryName || "Sem categoria", (categoryTotals.get(item.categoryName || "Sem categoria") || 0) + item.amountCents);
  const topCategory = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  let answer = `Em ${month}, você recebeu ${formatBRL(income)} e gastou ${formatBRL(spent)}. Resultado: ${formatBRL(income - spent)}.`;
  const thisYear = month.slice(0, 4);
  if (/este ano|neste ano|anual/.test(question)) {
    const yearly = personalFinanceTransactions.filter((item) => item.date.startsWith(thisYear));
    const yearIncome = yearly.filter((item) => item.type === "income" && item.status === "received").reduce((sum, item) => sum + item.amountCents, 0);
    const yearSpent = yearly.filter((item) => item.type === "expense" && item.status === "paid").reduce((sum, item) => sum + item.amountCents, 0);
    answer = `Em ${thisYear}, você recebeu ${formatBRL(yearIncome)}, gastou ${formatBRL(yearSpent)} e teve resultado de ${formatBRL(yearIncome - yearSpent)}.`;
  } else if (/recorrent/.test(question)) {
    const recurring = personalFinanceTransactions.filter((item) => item.recurrence && item.recurrence !== "once" && item.type === "expense");
    answer = recurring.length ? `Encontrei ${recurring.length} despesa(s) recorrente(s): ${recurring.map((item) => `${item.description || item.categoryName || "Sem descrição"} (${formatBRL(item.amountCents)})`).join(", ")}.` : "Não encontrei despesas recorrentes cadastradas.";
  } else if (/compar|m[eê]s anterior/.test(question)) {
    const previousDate = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 2, 1);
    const previous = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
    const previousTotal = personalFinanceTransactions.filter((item) => item.type === "expense" && item.status === "paid" && item.date.slice(0, 7) === previous).reduce((sum, item) => sum + item.amountCents, 0);
    answer = `Despesas pagas: ${previous} ${formatBRL(previousTotal)}; ${month} ${formatBRL(spent)}.`;
  } else if (/d[ií]vida|antecip/.test(question)) {
    const due = personalFinanceInstallments.filter((item) => !["paid", "cancelled"].includes(item.status)).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
    answer = `O saldo estimado das dívidas cadastradas é ${formatBRL(debt)}.${due ? ` O próximo vencimento é ${due.due_date} (${personalFinanceDebts.find((item) => item.id === due.debt_id)?.creditor || "dívida"}).` : ""}`;
  }
  else if (/categoria|gastando/.test(question)) answer = topCategory ? `Sua maior categoria de despesa em ${month} é ${topCategory[0]}: ${formatBRL(topCategory[1])}.` : `Ainda não há despesas pagas em ${month}.`;
  else if (/pendente|conta/.test(question)) answer = pending.length ? `Há ${pending.length} compromisso(s) pendente(s), somando ${formatBRL(pending.reduce((sum, item) => sum + item.amountCents, 0))}.` : "Você não tem compromissos pendentes cadastrados.";
  else if (/econom|poup|saldo/.test(question)) answer = `Seu resultado entre receitas recebidas e despesas pagas em ${month} é ${formatBRL(income - spent)}.`;
  output.textContent = answer; output.classList.remove("hidden");
});
byId("personal-finance-type").addEventListener("change", renderFinanceTransactionTypeFields);
byId("personal-finance-category").addEventListener("change", renderFinanceSubcategoryOptions);
byId("finance-account-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = byId("finance-account-name").value.trim();
  const openingAmount = Number(byId("finance-account-opening").value);
  const openingBalanceCents = Math.round(openingAmount * 100);
  if (!name || !Number.isFinite(openingAmount) || !Number.isSafeInteger(openingBalanceCents)) {
    showToast("Informe um nome e um saldo inicial válido.");
    return;
  }
  if (personalFinanceAccounts.some((item) => !item.archived && item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    showToast("Já existe uma conta ativa com esse nome.");
    return;
  }
  let savedAccount;
  try {
    savedAccount = await insertFinanceCloudRow("finance_accounts", {
      id: createFinanceItemId(), name, account_type: byId("finance-account-type").value,
      opening_balance_cents: openingBalanceCents, include_in_total: true, is_archived: false
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  personalFinanceAccounts.push({
    id: savedAccount.id, name: savedAccount.name, accountType: savedAccount.account_type || savedAccount.accountType,
    openingBalanceCents: Number(savedAccount.opening_balance_cents ?? savedAccount.openingBalanceCents), archived: false, includeInTotal: true
  });
  if (!savePersonalFinanceAccounts()) {
    personalFinanceAccounts.pop();
    return;
  }
  event.currentTarget.reset();
  byId("finance-account-opening").value = "0";
  renderFinanceSettings();
  renderPersonalFinance();
  showFinanceSavedAlert("Conta salva com sucesso!");
});
byId("finance-account-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-archive-account]");
  if (!button) return;
  const account = personalFinanceAccounts.find((item) => item.id === button.dataset.archiveAccount);
  if (!account || account.archived) return;
  if (personalFinanceAccounts.filter((item) => !item.archived).length <= 1) {
    showToast("Mantenha ao menos uma conta ativa.");
    return;
  }
  try {
    await updateFinanceCloudRow("finance_accounts", account.id, { is_archived: true });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  account.archived = true;
  if (!savePersonalFinanceAccounts()) {
    account.archived = false;
    return;
  }
  renderFinanceSettings();
  renderPersonalFinance();
  showFinanceSavedAlert("Conta arquivada com sucesso!");
});
byId("finance-category-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = byId("finance-category-name").value.trim();
  if (!name) return;
  if (personalFinanceCategories.some((item) => item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    showToast("Essa categoria já existe.");
    return;
  }
  const categoryType = byId("finance-category-type").value;
  let savedCategory;
  try {
    savedCategory = await insertFinanceCloudRow("finance_categories", {
      id: createFinanceItemId(), name, category_type: categoryType
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  personalFinanceCategories.push({
    id: savedCategory.id, name: savedCategory.name, categoryType: savedCategory.category_type || categoryType, subcategories: []
  });
  if (!savePersonalFinanceCategories()) {
    personalFinanceCategories.pop();
    return;
  }
  event.currentTarget.reset();
  renderFinanceSettings();
  showFinanceSavedAlert("Categoria salva com sucesso!");
});
byId("finance-subcategory-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const category = personalFinanceCategories.find((item) => item.id === byId("finance-subcategory-parent").value);
  const name = byId("finance-subcategory-name").value.trim();
  if (!category || !name) {
    showToast("Escolha uma categoria e informe o nome da subcategoria.");
    return;
  }
  if (category.subcategories.some((item) => item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    showToast("Essa subcategoria já existe nesta categoria.");
    return;
  }
  let savedSubcategory;
  try {
    savedSubcategory = await insertFinanceCloudRow("finance_subcategories", {
      id: createFinanceItemId(), category_id: category.id, name
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  const subcategory = { id: savedSubcategory.id, name: savedSubcategory.name };
  category.subcategories.push(subcategory);
  if (!savePersonalFinanceCategories()) {
    category.subcategories.pop();
    return;
  }
  event.currentTarget.reset();
  renderFinanceSettings();
  showFinanceSavedAlert("Subcategoria salva com sucesso!");
});
byId("finance-category-list").addEventListener("click", async (event) => {
  const deleteCategory = event.target.closest("[data-delete-category]");
  const deleteSubcategory = event.target.closest("[data-delete-subcategory]");
  if (deleteCategory) {
    const index = personalFinanceCategories.findIndex((item) => item.id === deleteCategory.dataset.deleteCategory);
    if (index < 0) return;
    try {
      await deleteFinanceCloudRow("finance_categories", personalFinanceCategories[index].id);
    } catch (error) {
      showToast(financeCloudErrorMessage(error));
      return;
    }
    const [removed] = personalFinanceCategories.splice(index, 1);
    if (!savePersonalFinanceCategories()) {
      personalFinanceCategories.splice(index, 0, removed);
      return;
    }
    renderFinanceSettings();
    for (const transaction of personalFinanceTransactions) {
      if (transaction.categoryId === removed.id) {
        transaction.categoryId = null;
        transaction.subcategoryId = null;
        transaction.categoryName = "";
        transaction.subcategoryName = "";
      }
    }
    savePersonalFinanceTransactions();
    renderPersonalFinance();
    showFinanceSavedAlert("Categoria removida com sucesso!");
    return;
  }
  if (deleteSubcategory) {
    const category = personalFinanceCategories.find((item) => item.id === deleteSubcategory.dataset.categoryId);
    if (!category) return;
    const index = category.subcategories.findIndex((item) => item.id === deleteSubcategory.dataset.deleteSubcategory);
    if (index < 0) return;
    try {
      await deleteFinanceCloudRow("finance_subcategories", category.subcategories[index].id);
    } catch (error) {
      showToast(financeCloudErrorMessage(error));
      return;
    }
    const [removed] = category.subcategories.splice(index, 1);
    if (!savePersonalFinanceCategories()) {
      category.subcategories.splice(index, 0, removed);
      return;
    }
    renderFinanceSettings();
    for (const transaction of personalFinanceTransactions) {
      if (transaction.subcategoryId === removed.id) {
        transaction.subcategoryId = null;
        transaction.subcategoryName = "";
      }
    }
    savePersonalFinanceTransactions();
    renderPersonalFinance();
    showFinanceSavedAlert("Subcategoria removida com sucesso!");
  }
});
byId("personal-finance-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = event.currentTarget.querySelector("button[type='submit']");
  if (submitButton?.disabled) return;
  if (submitButton) submitButton.disabled = true;
  const description = byId("personal-finance-description").value.trim();
  const amount = Number(byId("personal-finance-amount").value);
  const amountCents = Math.round(amount * 100);
  const date = byId("personal-finance-date").value;
  const dueDate = byId("personal-finance-due-date").value || null;
  const type = byId("personal-finance-type").value;
  const accountId = byId("personal-finance-account").value;
  const status = byId("personal-finance-status").value;
  const category = personalFinanceCategories.find((item) => item.id === byId("personal-finance-category").value);
  const subcategory = category?.subcategories.find((item) => item.id === byId("personal-finance-subcategory").value);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountCents) || !date || !accountId) {
    showToast("Informe um valor válido, uma data e uma conta ativa.");
    if (submitButton) submitButton.disabled = false;
    return;
  }
  const receiptFile = byId("personal-finance-receipt").files?.[0] || null;
  if (receiptFile) {
    if (!financeCloudUserId) { showToast("Entre na sua conta para salvar comprovantes de forma privada."); if (submitButton) submitButton.disabled = false; return; }
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(receiptFile.type) || receiptFile.size > 10 * 1024 * 1024) { showToast("Use um PDF ou uma imagem JPG, PNG ou WebP de até 10 MB."); if (submitButton) submitButton.disabled = false; return; }
  }
  const id = createFinanceItemId();
  let savedTransaction;
  try {
    savedTransaction = await insertFinanceCloudRow("finance_transactions", {
      id,
      transaction_type: type,
      amount_cents: amountCents,
      transaction_date: date,
      due_date: dueDate,
      description: description || null,
      category_id: category?.id || null,
      subcategory_id: subcategory?.id || null,
      account_id: accountId,
      payment_method: type === "expense" ? (byId("personal-finance-payment-method").value || null) : null,
      expense_nature: type === "expense" ? byId("personal-finance-expense-nature").value : null,
      income_nature: type === "income" ? byId("personal-finance-income-nature").value : null,
      recurrence: byId("personal-finance-recurrence").value,
      status,
      notes: byId("personal-finance-notes").value.trim() || null
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    if (submitButton) submitButton.disabled = false;
    return;
  }
  let receiptPath = savedTransaction.receipt_path || null;
  let receiptFailed = false;
  if (receiptFile) {
    try {
      receiptPath = await window.supabaseApp.uploadPersonalFinanceReceipt(financeCloudUserId, savedTransaction.id || id, receiptFile);
      await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", savedTransaction.id || id, { receipt_path: receiptPath });
    } catch (error) {
      if (receiptPath) await window.supabaseApp.deletePersonalFinanceReceipt(receiptPath).catch(() => {});
      receiptPath = null;
      receiptFailed = true;
    }
  }
  personalFinanceTransactions.push({
    id: savedTransaction.id || id,
    description: savedTransaction.description ?? (description || null),
    type: savedTransaction.transaction_type || type,
    status: savedTransaction.status || status,
    amountCents: Number(savedTransaction.amount_cents ?? amountCents),
    date: savedTransaction.transaction_date || date,
    dueDate: savedTransaction.due_date ?? dueDate,
    accountId: savedTransaction.account_id || accountId,
    expenseNature: savedTransaction.expense_nature ?? (type === "expense" ? byId("personal-finance-expense-nature").value : null),
    paymentMethod: savedTransaction.payment_method ?? (type === "expense" ? (byId("personal-finance-payment-method").value || null) : null),
    notes: savedTransaction.notes ?? (byId("personal-finance-notes").value.trim() || null),
    categoryId: savedTransaction.category_id ?? category?.id ?? null,
    categoryName: savedTransaction.category_name ?? category?.name ?? "",
    subcategoryId: savedTransaction.subcategory_id ?? subcategory?.id ?? null,
    subcategoryName: savedTransaction.subcategory_name ?? subcategory?.name ?? "",
    recurrence: savedTransaction.recurrence || byId("personal-finance-recurrence").value,
    recurringParentId: savedTransaction.recurring_parent_id || null,
    incomeNature: savedTransaction.income_nature ?? (type === "income" ? byId("personal-finance-income-nature").value : null),
    receiptPath
  });
  if (!savePersonalFinanceTransactions()) {
    personalFinanceTransactions.pop();
    if (submitButton) submitButton.disabled = false;
    return;
  }
  showFinanceSavedAlert(receiptFailed ? "Lançamento salvo sem o comprovante." : type === "income" ? "Receita salva com sucesso!" : "Despesa salva com sucesso!");
  playFeedbackSound(type === "income" || status === "paid" ? "cashregister" : "expense");
  if (byId("personal-finance-recurrence").value !== "once") {
    try { await ensureFinanceRecurringOccurrences(); }
    catch (error) { console.error("Não foi possível criar a próxima ocorrência recorrente.", error); showFinanceSavedAlert("Lançamento salvo; confira a conexão da recorrência."); }
  }
  event.currentTarget.reset();
  if (activeFinanceView === "new-expense" || activeFinanceView === "new-income") {
    byId("personal-finance-type").value = activeFinanceView === "new-expense" ? "expense" : "income";
  }
  byId("personal-finance-date").value = localDateInputValue();
  byId("personal-finance-due-date").value = "";
  renderFinanceTransactionTypeFields();
  renderFinanceAccountOptions();
  renderFinanceSubcategoryOptions();
  renderPersonalFinance();
  if (submitButton) submitButton.disabled = false;
});
byId("personal-finance-month").addEventListener("change", renderPersonalFinance);
byId("personal-finance-transactions").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-transaction-id]");
  if (!button) return;
  const index = personalFinanceTransactions.findIndex((item) => item.id === button.dataset.transactionId);
  if (index < 0) return;
  try {
    if (financeCloudUserId) await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", button.dataset.transactionId, { deleted_at: new Date().toISOString() });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  const [removed] = personalFinanceTransactions.splice(index, 1);
  if (!savePersonalFinanceTransactions()) {
    personalFinanceTransactions.splice(index, 0, removed);
    return;
  }
  renderPersonalFinance();
  showFinanceSavedAlert("Alteração salva com sucesso!");
});


const carStorageBaseKey = "meus-estudos-carro-v1";
const CAR_RECORD_SYNC_VERSION = 2;
let carStorageKey = carStorageBaseKey;
const fixedVehicle = { model: "Volkswagen Gol G5 2011", plate: "PER4G45" };
const defaultCarExpenseTypes = ["Manutenção", "Seguro", "Combustível", "Documentação", "Outros"];
let carCloudUserId = null;
let activeCarRecordId = null;
let carData = loadCarData();

function initialCarData() {
  return { vehicle: { ...fixedVehicle }, monthlyBudgetCents: 0, expenseTypes: [...defaultCarExpenseTypes], records: [] };
}

function loadCarData(key = carStorageKey) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (!value || typeof value !== "object") return initialCarData();
    const expenseTypes = Array.isArray(value.expenseTypes) ? value.expenseTypes : defaultCarExpenseTypes;
    return {
      vehicle: { ...fixedVehicle, id: value.vehicle?.id },
      monthlyBudgetCents: Number.isSafeInteger(Number(value.monthlyBudgetCents)) && Number(value.monthlyBudgetCents) > 0 ? Number(value.monthlyBudgetCents) : 0,
      expenseTypes: [...new Map([...defaultCarExpenseTypes, ...expenseTypes]
        .filter((name) => typeof name === "string" && name.trim())
        .map((name) => [name.trim().toLocaleLowerCase("pt-BR"), name.trim()])).values()],
      records: Array.isArray(value.records) ? value.records.filter((record) => record && typeof record.id === "string").map((record) => ({
        ...record, expenseCategory: record.expenseCategory || carRecordLabel(record.type)
      })) : []
    };
  } catch { return initialCarData(); }
}

function saveCarData() {
  try { localStorage.setItem(carStorageKey, JSON.stringify(carData)); return true; }
  catch (error) { console.error("Não foi possível salvar os dados do veículo.", error); showToast("Não foi possível salvar os dados do veículo."); return false; }
}

function carRecordLabel(type) {
  return ({ maintenance: "Manutenção", insurance: "Seguro", expense: "Gasto", loan: "Empréstimo" })[type] || "Gasto";
}

function carRecordDescription(record) {
  return record.description?.trim() || record.expenseCategory || carRecordLabel(record.type);
}

function renderCarExpenseTypes() {
  const select = byId("car-record-category");
  select.replaceChildren();
  for (const name of carData.expenseTypes) {
    const option = document.createElement("option"); option.value = name; option.textContent = name; select.append(option);
  }
  const list = byId("car-types-list"); list.replaceChildren();
  if (!carData.expenseTypes.length) {
    const empty = document.createElement("p"); empty.className = "car-empty"; empty.textContent = "Nenhum tipo cadastrado."; list.append(empty); return;
  }
  for (const name of carData.expenseTypes) {
    const row = document.createElement("div"); row.className = "car-type-row";
    const label = document.createElement("span"); label.textContent = name;
    row.append(label); list.append(row);
  }
}

function renderCarExpenseChart() {
  const month = localDateInputValue().slice(0, 7);
  const expenses = carData.records.filter((record) => record.date?.slice(0, 7) === month && record.status === "paid");
  const totals = new Map();
  for (const record of expenses) {
    const category = record.expenseCategory || carRecordLabel(record.type);
    totals.set(category, (totals.get(category) || 0) + Number(record.amountCents || 0));
  }
  const chart = byId("car-expense-chart"); chart.replaceChildren();
  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  if (!sorted.length) {
    const empty = document.createElement("p"); empty.className = "car-empty"; empty.textContent = "Ainda não há gastos pagos neste mês."; chart.append(empty); return;
  }
  const max = Math.max(...sorted.map(([, amount]) => amount));
  for (const [category, amount] of sorted) {
    const row = document.createElement("div"); row.className = "car-chart-row";
    const heading = document.createElement("div"); heading.className = "car-chart-label";
    const name = document.createElement("span"); name.textContent = category;
    const value = document.createElement("strong"); value.textContent = formatBRL(amount);
    const track = document.createElement("div"); track.className = "car-chart-track";
    const fill = document.createElement("span"); fill.style.width = `${Math.max(3, amount / max * 100)}%`; track.append(fill);
    heading.append(name, value); row.append(heading, track); chart.append(row);
  }
}

function renderCarMonthlyChart() {
  const chart = byId("car-monthly-chart"); chart.replaceChildren();
  const current = new Date();
  const months = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const monthDate = new Date(current.getFullYear(), current.getMonth() - offset, 1);
    const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
    const amount = carData.records.filter((record) => record.date?.slice(0, 7) === key && record.status === "paid")
      .reduce((total, record) => total + Number(record.amountCents || 0), 0);
    months.push({ key, amount, label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(monthDate).replace(".", "") });
  }
  const max = Math.max(0, ...months.map((month) => month.amount));
  for (const month of months) {
    const row = document.createElement("div"); row.className = "car-month-row";
    const label = document.createElement("span"); label.textContent = month.label;
    const track = document.createElement("div"); track.className = "car-chart-track";
    const fill = document.createElement("span"); fill.style.width = max ? `${Math.max(month.amount ? 3 : 0, month.amount / max * 100)}%` : "0%"; track.append(fill);
    const value = document.createElement("strong"); value.textContent = formatBRL(month.amount);
    row.append(label, track, value); chart.append(row);
  }
}

function renderCarSystem() {
  byId("car-name-summary").textContent = fixedVehicle.model;
  byId("car-plate-summary").textContent = `Placa ${fixedVehicle.plate}`;

  const month = localDateInputValue().slice(0, 7);
  const monthCost = carData.records.filter((record) => record.date?.slice(0, 7) === month && record.status === "paid").reduce((total, record) => total + Number(record.amountCents || 0), 0);
  const debtTotal = carData.records.filter((record) => record.type === "loan" && record.status !== "paid").reduce((total, record) => total + Number(record.amountCents || 0), 0);
  byId("car-monthly-cost").textContent = formatBRL(monthCost);
  byId("car-debt-total").textContent = formatBRL(debtTotal);
  byId("central-car-summary").textContent = monthCost ? `${formatBRL(monthCost)} gasto neste mês` : "Manutenção, seguro, dívidas e gastos";
  const budget = carData.monthlyBudgetCents || 0;
  byId("car-budget-title").textContent = budget ? `${formatBRL(monthCost)} de ${formatBRL(budget)}` : "Defina sua cota mensal";
  byId("car-budget-description").textContent = budget ? (monthCost > budget ? `Você ultrapassou a cota em ${formatBRL(monthCost - budget)}.` : `Restam ${formatBRL(budget - monthCost)} para este mês.`) : "Use Configurações para definir quanto deseja gastar por mês.";
  byId("car-budget-progress-label").textContent = budget ? `${formatBRL(monthCost)} / ${formatBRL(budget)}` : formatBRL(monthCost);
  byId("car-budget-progress").style.width = budget ? `${Math.min(100, monthCost / budget * 100)}%` : "0%";
  byId("car-budget-amount").value = budget ? (budget / 100).toFixed(2) : "";

  const next = carData.records.filter((record) => record.status !== "paid").sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  byId("car-next-item").textContent = next ? carRecordDescription(next) : "Sem pendências";
  byId("car-next-date").textContent = next ? `${carRecordLabel(next.type)} · ${next.date}` : "Adicione uma manutenção ou seguro";
  renderCarExpenseTypes();
  renderCarExpenseChart();
  renderCarMonthlyChart();

  const list = byId("car-records-list"); list.replaceChildren();
  if (!carData.records.length) {
    const empty = document.createElement("p"); empty.className = "car-empty"; empty.textContent = "Ainda não há registros do veículo."; list.append(empty); return;
  }
  carData.records.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((record) => {
    const item = document.createElement("article"); item.className = "car-record";
    const copy = document.createElement("div"); const title = document.createElement("strong"); title.textContent = carRecordDescription(record);
    const meta = document.createElement("small"); meta.textContent = `${record.expenseCategory || carRecordLabel(record.type)} · ${record.date} · ${record.status === "paid" ? "Pago" : "Pendente"}${record.sentToFinance ? " · Finanças" : ""}`;
    copy.append(title, meta);
    const amount = document.createElement("strong"); amount.textContent = formatBRL(Number(record.amountCents || 0));
    const actions = document.createElement("div"); actions.className = "car-record-actions";
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "text-button"; edit.dataset.carRecordAction = "edit"; edit.dataset.carRecordId = record.id; edit.setAttribute("aria-label", `Editar ${carRecordDescription(record)}`); edit.textContent = "Editar";
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "text-button"; remove.dataset.carRecordAction = "delete"; remove.dataset.carRecordId = record.id; remove.setAttribute("aria-label", `Excluir ${carRecordDescription(record)}`); remove.textContent = "Excluir";
    actions.append(edit, remove);
    item.append(copy, amount, actions); list.append(item);
  });
}

function editCarRecord(recordId) {
  const record = carData.records.find((item) => item.id === recordId);
  if (!record) { showToast("Este registro não está mais disponível."); return; }
  activeCarRecordId = record.id;
  byId("car-record-form-title").textContent = "Editar registro";
  byId("car-record-submit").textContent = "Salvar alterações";
  byId("car-record-cancel-edit").classList.remove("hidden");
  byId("car-record-type").value = record.type;
  if (![...byId("car-record-category").options].some((option) => option.value === record.expenseCategory)) {
    byId("car-record-category").add(new Option(record.expenseCategory || carRecordLabel(record.type), record.expenseCategory || carRecordLabel(record.type)));
  }
  byId("car-record-category").value = record.expenseCategory || carRecordLabel(record.type);
  byId("car-record-description").value = record.description || "";
  byId("car-record-amount").value = (Number(record.amountCents) / 100).toFixed(2);
  byId("car-record-date").value = record.date;
  byId("car-record-status").value = record.status;
  byId("car-send-finance").checked = Boolean(record.sentToFinance);
  byId("car-record-form").scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetCarRecordForm() {
  activeCarRecordId = null;
  byId("car-record-form").reset();
  byId("car-record-form-title").textContent = "Novo registro";
  byId("car-record-submit").textContent = "Salvar registro";
  byId("car-record-cancel-edit").classList.add("hidden");
  byId("car-record-date").value = localDateInputValue();
  byId("car-send-finance").checked = true;
}

// Sincronização central de Finanças (Fase 1): único ponto que cria, atualiza
// em place ou anula um lançamento financeiro a partir de outro sistema.
// Idempotência: idempotencyKey = sourceSystem + ":" + sourceRecordId
// (ex.: "vehicle:<uuid do registro do carro>"). O mesmo par nunca cria dois
// lançamentos: cria só se não houver lançamento vinculado, atualiza o
// existente em place (reativando-o com deleted_at = null se foi soft-deletado)
// e anula por soft-delete, de forma idempotente. Chamadas simultâneas com a
// mesma chave compartilham a mesma Promise em voo (financeSyncInflight).
const financeSyncInflight = new Map();

function financeEntryIdempotencyKey(sourceSystem, sourceRecordId) {
  return `${sourceSystem}:${sourceRecordId}`;
}

function truncateFinanceEntryDescription(description) {
  if (description === null || description === undefined) return null;
  return String(description).slice(0, 80);
}

function isMissingFinanceSourceColumn(error) {
  return error?.code === "PGRST204" || /source_system|source_record_id|idempotency_key/.test(error?.message || "");
}

function isMissingFinanceEntry(error) {
  return error?.code === "PGRST116" || /contains 0 rows/i.test(error?.message || "");
}

async function syncFinanceEntryFromSource(sourceSystem, sourceRecordId, options = {}) {
  const idempotencyKey = financeEntryIdempotencyKey(sourceSystem, sourceRecordId);
  if (financeSyncInflight.has(idempotencyKey)) return financeSyncInflight.get(idempotencyKey);
  const task = (async () => {
    const action = options.action || "upsert";
    const description = truncateFinanceEntryDescription(options.description ?? null);
    const status = options.status || (options.transactionType === "income" ? "received" : "paid");
    const findLinked = () => personalFinanceTransactions.find((item) => item.idempotencyKey === idempotencyKey
      || (item.sourceSystem === sourceSystem && item.sourceRecordId === sourceRecordId));
    let linked = findLinked();
    if (!linked && options.existingTransactionId) {
      linked = personalFinanceTransactions.find((item) => item.id === options.existingTransactionId);
    }

    if (action === "void") {
      const transactionId = linked?.id || options.existingTransactionId || null;
      if (!transactionId) return { transactionId: null, state: "voided" };
      if (financeCloudUserId) {
        try {
          await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", transactionId, {
            deleted_at: new Date().toISOString()
          });
        } catch (error) {
          if (!isMissingFinanceEntry(error)) throw error;
          // A linha já não existe na nuvem: anulação idempotente, nada a fazer lá.
        }
      }
      const index = personalFinanceTransactions.findIndex((item) => item.id === transactionId);
      if (index >= 0) personalFinanceTransactions.splice(index, 1);
      savePersonalFinanceTransactions();
      renderPersonalFinance();
      return { transactionId, state: "voided" };
    }

    const amountCents = Number(options.amountCents);
    if (!Number.isSafeInteger(amountCents) || amountCents < 1) {
      throw new Error("Informe um valor válido para o lançamento financeiro.");
    }
    const transactionDate = options.transactionDate;
    const dueDate = options.dueDate || transactionDate;
    if (!transactionDate) throw new Error("Informe a data do lançamento financeiro.");
    // Atualização em place: só valor/data/vencimento/descrição/status/notas
    // (e deleted_at = null para reativar). Não inclui account_id/category_id/
    // subcategory_id/payment_method/natures: não sobrescreve conta/categoria.
    const updateValues = {
      amount_cents: amountCents,
      transaction_date: transactionDate,
      due_date: dueDate,
      description,
      status,
      notes: options.notes ?? linked?.notes ?? null,
      deleted_at: null
    };

    // O lançamento vinculado existe na nuvem mas não na lista local
    // (ex.: foi soft-deletado em Finanças): reativa em place em vez de criar outro.
    // Se a linha nunca existiu na nuvem (ex.: UUID local de visitante), descarta
    // o id obsoleto e cria um lançamento novo abaixo.
    if (!linked && options.existingTransactionId && financeCloudUserId) {
      const cloudRow = await window.supabaseApp.getPersonalFinanceRow("finance_transactions", options.existingTransactionId).catch(() => null);
      if (cloudRow) {
        await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", cloudRow.id, updateValues);
        const revived = {
          id: cloudRow.id, type: cloudRow.transaction_type || options.transactionType || "expense",
          amountCents, date: transactionDate, dueDate, status, description, notes: updateValues.notes,
          accountId: cloudRow.account_id ?? options.accountId ?? null,
          categoryId: cloudRow.category_id ?? null, categoryName: cloudRow.category_name || "Carro",
          subcategoryId: cloudRow.subcategory_id ?? null, subcategoryName: cloudRow.subcategory_name || "",
          paymentMethod: cloudRow.payment_method ?? options.paymentMethod ?? null,
          expenseNature: cloudRow.expense_nature ?? options.expenseNature ?? null,
          incomeNature: cloudRow.income_nature ?? options.incomeNature ?? null,
          recurrence: "once", sourceSystem, sourceRecordId, idempotencyKey
        };
        personalFinanceTransactions.unshift(revived);
        savePersonalFinanceTransactions();
        renderPersonalFinance();
        return { transactionId: revived.id, state: "active" };
      }
    }

    if (linked) {
      let cloudRowMissing = false;
      if (financeCloudUserId) {
        try {
          await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", linked.id, updateValues);
        } catch (error) {
          if (!isMissingFinanceEntry(error)) throw error;
          cloudRowMissing = true;
        }
      }
      if (!cloudRowMissing) {
        Object.assign(linked, {
          amountCents, date: transactionDate, dueDate, description, status,
          notes: updateValues.notes, sourceSystem, sourceRecordId, idempotencyKey
        });
        savePersonalFinanceTransactions();
        renderPersonalFinance();
        return { transactionId: linked.id, state: "active" };
      }
      // A linha sumiu da nuvem: descarta o vínculo obsoleto e cria um novo lançamento.
      personalFinanceTransactions = personalFinanceTransactions.filter((item) => item.id !== linked.id);
      linked = null;
    }

    // Cria somente se não houver lançamento vinculado (idempotência local).
    const transactionId = createFinanceItemId();
    const createValues = {
      id: transactionId, transaction_type: options.transactionType || "expense", amount_cents: amountCents,
      transaction_date: transactionDate, due_date: dueDate, description, status,
      account_id: options.accountId ?? null, category_id: options.categoryId ?? null,
      subcategory_id: options.subcategoryId ?? null, payment_method: options.paymentMethod ?? null,
      expense_nature: options.expenseNature ?? null, income_nature: options.incomeNature ?? null,
      recurrence: "once", notes: options.notes ?? null,
      source_system: sourceSystem, source_record_id: sourceRecordId, idempotency_key: idempotencyKey
    };
    let transaction;
    try {
      transaction = await insertFinanceCloudRow("finance_transactions", createValues);
    } catch (error) {
      // Migração 20261206010000 ainda não aplicada na nuvem: as colunas
      // source_* não existem; tenta de novo sem elas (o vínculo continua
      // garantido localmente e por vehicle_records.finance_transaction_id).
      if (financeCloudUserId && isMissingFinanceSourceColumn(error)) {
        const { source_system, source_record_id, idempotency_key, ...legacyValues } = createValues;
        transaction = await insertFinanceCloudRow("finance_transactions", legacyValues);
      } else throw error;
    }
    const created = {
      id: transaction.id || transactionId, type: transaction.transaction_type || createValues.transaction_type,
      amountCents, date: transaction.transaction_date || transactionDate,
      dueDate: transaction.due_date || dueDate, status: transaction.status || status,
      description: transaction.description ?? description, notes: transaction.notes ?? createValues.notes,
      accountId: transaction.account_id ?? createValues.account_id,
      categoryId: transaction.category_id ?? null,
      categoryName: transaction.category_name || (sourceSystem === "vehicle" ? "Carro" : ""),
      subcategoryId: transaction.subcategory_id ?? null, subcategoryName: transaction.subcategory_name || "",
      paymentMethod: transaction.payment_method ?? createValues.payment_method,
      expenseNature: transaction.expense_nature ?? null, incomeNature: transaction.income_nature ?? null,
      recurrence: "once", sourceSystem, sourceRecordId, idempotencyKey
    };
    personalFinanceTransactions.unshift(created);
    savePersonalFinanceTransactions();
    renderPersonalFinance();
    return { transactionId: created.id, state: "active" };
  })();
  financeSyncInflight.set(idempotencyKey, task);
  try {
    return await task;
  } finally {
    if (financeSyncInflight.get(idempotencyKey) === task) financeSyncInflight.delete(idempotencyKey);
  }
}

// O vínculo do carro só é "enviado" quando o lançamento existe de fato
// nos dados de Finanças carregados. Se a nuvem ainda não foi carregada,
// não dá para verificar: mantém o vínculo até a verificação.
function carRecordFinanceLinkIsActive(cloudRecord) {
  if (!cloudRecord.finance_transaction_id) return false;
  if (financeCloudUserId && !financeCloudReady) return true;
  return personalFinanceTransactions.some((item) => item.id === cloudRecord.finance_transaction_id);
}

async function syncCarRecordFinance(record, shouldSend) {
  if (shouldSend) {
    const result = await syncFinanceEntryFromSource("vehicle", record.id, {
      action: "upsert",
      transactionType: "expense",
      amountCents: record.amountCents,
      transactionDate: record.date,
      dueDate: record.date,
      description: `[Carro] ${carRecordDescription(record)}`,
      status: record.status === "paid" ? "paid" : "pending",
      notes: `Registro do veículo: ${record.expenseCategory || carRecordLabel(record.type)}`,
      existingTransactionId: record.financeTransactionId || null
    });
    record.financeTransactionId = result.transactionId;
    record.sentToFinance = result.state === "active";
    return;
  }
  const result = await syncFinanceEntryFromSource("vehicle", record.id, {
    action: "void",
    existingTransactionId: record.financeTransactionId || null
  });
  if (result.state === "voided") {
    record.financeTransactionId = null;
    record.sentToFinance = false;
  }
}

async function deleteCarRecord(recordId) {
  const index = carData.records.findIndex((record) => record.id === recordId);
  if (index < 0) { showToast("Este registro não está mais disponível."); return; }
  const record = carData.records[index];
  if (!window.confirm(`Excluir “${carRecordDescription(record)}” do histórico?${record.financeTransactionId ? " O lançamento vinculado também será removido de Finanças." : ""}`)) return;
  try {
    if (cloudUser) {
      const result = await window.supabaseApp.deleteVehicleRecord(record.id);
      if (!result?.deleted && record.financeTransactionId) {
        await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", record.financeTransactionId, {
          deleted_at: new Date().toISOString()
        });
      }
    } else if (record.financeTransactionId) {
      const financeIndex = personalFinanceTransactions.findIndex((item) => item.id === record.financeTransactionId);
      if (financeIndex >= 0) personalFinanceTransactions.splice(financeIndex, 1);
      savePersonalFinanceTransactions();
      renderPersonalFinance();
    }
    carData.records.splice(index, 1);
    if (activeCarRecordId === record.id) resetCarRecordForm();
    saveCarData();
    renderCarSystem();
    setCarSyncStatus(cloudUser ? "Dados do veículo sincronizados com sua conta." : "Registro removido deste dispositivo.");
    showToast("Registro excluído.");
  } catch (error) {
    console.error("Não foi possível excluir o registro do veículo.", error);
    setCarSyncStatus("Não foi possível excluir o registro. Tente novamente.", true);
    showToast("Não foi possível excluir o registro. Confira a conexão e tente novamente.");
  }
}

function showCarView(view) {
  const settings = view === "settings";
  byId("car-dashboard-view").classList.toggle("hidden", settings);
  byId("car-settings-view").classList.toggle("hidden", !settings);
  byId("car-show-dashboard").classList.toggle("is-active", !settings);
  byId("car-show-settings").classList.toggle("is-active", settings);
}

function setCarSyncStatus(message, failed = false) {
  byId("car-sync-note").textContent = message;
  byId("car-retry-sync").classList.toggle("hidden", !failed);
}

function openCarSystem() {
  showSection("carro");
}
// Fase 3 — Bem-estar: renderização e interação (tudo local).
function openBemestarSystem() {
  showSection("bemestar");
}
// Fase 9 — Tribunal: renderização e interação (tudo local, na chave
// meus-estudos-tribunal-v1). O juiz é fictício e só aplica as leis que já
// estão escritas; nenhum veredito move dinheiro, cria gasto ou tira ponto.
function openTribunalSystem() {
  showSection("tribunal");
}
function tribunalVerdictLabel(verdict) {
  return verdict === "permitido" ? "✅ Permitido" : verdict === "negado" ? "⛔ Negado" : "⚠️ Permitido com condições";
}
function tribunalTypeLabel(type) {
  return { carro: "Compra do carro", alcool: "Álcool", financas: "Finanças", saude: "Saúde", outro: "Outro" }[type] || "Outro";
}
function tribunalCarContext(today) {
  const month = today.slice(0, 7);
  const spent = carData.records.filter((record) => record.date?.slice(0, 7) === month && record.status === "paid").reduce((total, record) => total + Number(record.amountCents || 0), 0);
  return { today, laws: tribunalData.laws, carMonthSpentCents: spent, carMonthlyBudgetCents: carData.monthlyBudgetCents || 0 };
}
let tribunalCurrentJury = [];
let tribunalDiarySearchQuery = "";
function tribunalBenchVotesElement(votes) {
  const list = document.createElement("ul");
  list.className = "tribunal-votes";
  for (const vote of votes) {
    const member = TRIBUNAL_BENCH.find((entry) => entry.id === vote.member);
    const voteItem = document.createElement("li");
    voteItem.textContent = `${member ? member.title : vote.member}: ${tribunalVerdictLabel(vote.vote)} — ${vote.reason}`;
    list.append(voteItem);
  }
  return list;
}
function tribunalJuryVotesElement(votes) {
  const list = document.createElement("ul");
  list.className = "tribunal-votes";
  for (const vote of votes) {
    const juror = TRIBUNAL_JURY.find((entry) => entry.id === vote.juror);
    const voteItem = document.createElement("li");
    voteItem.textContent = `${juror ? juror.title : vote.juror}: ${tribunalVerdictLabel(vote.vote)} — ${vote.reason}`;
    list.append(voteItem);
  }
  return list;
}
function renderTribunal() {
  renderTribunalSyncStatus();
  tribunalDuelRender();
  tribunalDuelGreetOnce();
  const today = studyDateValue();
  byId("central-tribunal-summary").textContent = "O juiz está de plantão";
  // Fase 18 — Arena do Tribunal RPG: a força do anjo e do diabo, o nível
  // do anjo e as missões de hoje, tudo calculado do que já existe.
  const strength = tribunalDuelStrength(tribunalData);
  const angelBar = byId("tribunal-rpg-angel-bar");
  const devilBar = byId("tribunal-rpg-devil-bar");
  if (angelBar) angelBar.style.width = `${strength.angelPct}%`;
  if (devilBar) devilBar.style.width = `${strength.devilPct}%`;
  const scoreLine = byId("tribunal-rpg-score");
  if (scoreLine) scoreLine.textContent = `😇 Anjo ${strength.angel} × ${strength.devil} Diabo 😈 — ${strength.angelPct}% para o anjo`;
  const levelLine = byId("tribunal-rpg-level");
  if (levelLine) levelLine.textContent = `Nível do Anjo ${strength.angelLevel} · ${strength.angelLevelTitle} — ${strength.resisted} ${strength.resisted === 1 ? "resistência" : "resistências"} contadas`;
  const missionsList = byId("tribunal-rpg-missions");
  if (missionsList) {
    missionsList.replaceChildren();
    for (const mission of tribunalRpgMissions(tribunalData, today)) {
      const missionItem = document.createElement("li");
      missionItem.className = `tribunal-rpg-mission${mission.done ? " is-done" : ""}`;
      missionItem.textContent = `${mission.done ? "✅" : "○"} ${mission.text}`;
      missionsList.append(missionItem);
    }
  }
  tribunalBattleRender();
  tribunalBattleInitArena();
  const lawsList = byId("tribunal-laws-list");
  lawsList.replaceChildren();
  for (const law of tribunalData.laws) {
    const status = tribunalLawStatus(law, today);
    const item = document.createElement("li");
    item.className = "tribunal-law";
    const title = document.createElement("strong");
    title.textContent = `⚖️ ${law.title}`;
    const text = document.createElement("p");
    text.textContent = law.text;
    const meta = document.createElement("small");
    meta.textContent = `${law.reason} · ${tribunalFormatDate(law.startDate)} a ${tribunalFormatDate(law.endDate)} · ${status === "ativa" ? "Em vigor" : status === "expirada" ? "Vencida" : "Ainda não começou"}`;
    item.append(title, text, meta);
    if (law.pendingChange) {
      const pending = document.createElement("p");
      pending.className = "tribunal-pending";
      pending.textContent = `Mudança pedida em ${law.pendingChange.requestedAt.slice(0, 10)} por ${law.pendingChange.requestedBy || "você"} — motivo: ${law.pendingChange.reason || "sem motivo registrado"} — só vale depois de 24h de reflexão.`;
      item.append(pending);
    }
    if (Array.isArray(law.history) && law.history.length) {
      for (const entry of law.history) {
        const historyLine = document.createElement("p");
        historyLine.className = "tribunal-history-line";
        historyLine.textContent = `Mudança aplicada em ${entry.appliedAt ? entry.appliedAt.slice(0, 10) : ""} — pedida por ${entry.requestedBy || "você"} em ${entry.requestedAt ? entry.requestedAt.slice(0, 10) : ""}: ${entry.reason || "sem motivo registrado"}`;
        item.append(historyLine);
      }
    }
    lawsList.append(item);
  }
  const historyList = byId("tribunal-history-list");
  historyList.replaceChildren();
  if (!tribunalData.cases.length) {
    const empty = document.createElement("p");
    empty.className = "tribunal-empty";
    empty.textContent = "Nenhum caso julgado ainda. O primeiro veredito aparece aqui.";
    historyList.append(empty);
  }
  for (const caseRecord of [...tribunalData.cases].reverse()) {
    const item = document.createElement("li");
    item.className = "tribunal-case";
    const display = tribunalVerdictDisplay(caseRecord, today);
    const head = document.createElement("strong");
    head.textContent = `${tribunalTypeLabel(caseRecord.type)} · ${tribunalCaseDateLabel(caseRecord)} — ${display.label}`;
    const desc = document.createElement("p");
    desc.textContent = caseRecord.description;
    const reason = document.createElement("p");
    reason.className = "tribunal-reason";
    reason.textContent = display.reason;
    item.append(head, desc, reason);
    if (caseRecord.argFor || caseRecord.argAgainst) {
      const sides = document.createElement("p");
      sides.className = "tribunal-reason";
      sides.textContent = `A favor: ${caseRecord.argFor || "—"} · Contra: ${caseRecord.argAgainst || "—"}`;
      item.append(sides);
    }
    if (caseRecord.devilTemptation) {
      const devil = document.createElement("p");
      devil.className = "tribunal-devil";
      devil.textContent = caseRecord.devilTemptation;
      item.append(devil);
    }
    if (caseRecord.angelDefense) {
      const angel = document.createElement("p");
      angel.className = "tribunal-angel";
      angel.textContent = caseRecord.angelDefense;
      item.append(angel);
    }
    if (display.revealed && Array.isArray(caseRecord.votes) && caseRecord.votes.length) {
      item.append(tribunalBenchVotesElement(caseRecord.votes));
      // Fase 18 — o vencedor do duelo aparece junto com o veredito, no dia
      // seguinte, com a cabeça fria (não na hora do julgamento).
      const duel = tribunalDuelWinner(caseRecord.votes);
      const winnerLine = document.createElement("p");
      winnerLine.className = `tribunal-duel-winner${duel.winner === "diabo" ? " is-devil" : duel.winner === "anjo" ? " is-angel" : " is-tie"}`;
      winnerLine.textContent = `🏆 ${duel.label}`;
      item.append(winnerLine);
    }
    if (display.revealed && caseRecord.criteria) {
      const criteriaLine = document.createElement("p");
      criteriaLine.className = "tribunal-reason";
      const parts = Object.entries(caseRecord.criteria).map(([key, value]) => `${TRIBUNAL_CRITERIA_LABELS[key] || key} ${value}/3`);
      const total = Number.isSafeInteger(caseRecord.criteriaTotal) ? caseRecord.criteriaTotal : tribunalCriteriaScore(caseRecord.criteria).total;
      criteriaLine.textContent = `Critérios: ${parts.join(" · ")} — total ${total}/12.${caseRecord.criteriaInfluence ? ` ${caseRecord.criteriaInfluence}` : ""}`;
      item.append(criteriaLine);
    }
    if (caseRecord.coherenceNote) {
      const coherence = document.createElement("p");
      coherence.className = "tribunal-reason";
      coherence.textContent = caseRecord.coherenceNote;
      item.append(coherence);
    }
    if (display.revealed && caseRecord.blindMode && caseRecord.blindVerdict) {
      const blind = document.createElement("p");
      blind.className = "tribunal-reason";
      const comparison = tribunalCompareBlind(caseRecord.blindVerdict, caseRecord.verdict);
      blind.textContent = `Julgar às cegas: ${tribunalVerdictLabel(caseRecord.blindVerdict)}. ${comparison.note}`;
      item.append(blind);
    }
    if (caseRecord.trustedPerson) {
      const trusted = document.createElement("p");
      trusted.className = "tribunal-reason";
      trusted.textContent = `Pessoa de confiança: ${caseRecord.trustedPerson}`;
      item.append(trusted);
    }
    if (Array.isArray(caseRecord.diaryCitations) && caseRecord.diaryCitations.length) {
      const citations = document.createElement("p");
      citations.className = "tribunal-reason";
      citations.textContent = `Do diário: ${caseRecord.diaryCitations.map((entry) => `${tribunalFormatDate(entry.date)} — "${entry.text}"`).join(" · ")}`;
      item.append(citations);
    }
    if (caseRecord.appeal) {
      const appeal = document.createElement("p");
      appeal.className = "tribunal-reason";
      if (caseRecord.appeal.status === "aguardando") {
        appeal.textContent = `Recurso aguardando audiência em ${tribunalFormatDate(caseRecord.appeal.hearingDate)} — o veredito fica suspenso até lá.`;
      } else {
        const outcomeText = caseRecord.appeal.outcome === "condicoes" ? "aceito em parte — virou permitido com condições" : caseRecord.appeal.outcome === "permitido" ? "aceito — virou permitido" : "mantido";
        appeal.textContent = `Recurso decidido na audiência: ${outcomeText}. ${caseRecord.appeal.reason || ""}`.trim();
        if (caseRecord.appeal.externalReview) {
          const external = document.createElement("p");
          external.className = "tribunal-reason";
          external.textContent = `Segunda opinião externa: ${caseRecord.appeal.externalReview}`;
          item.append(external);
        }
        if (caseRecord.appeal.sources) {
          const sources = document.createElement("p");
          sources.className = "tribunal-reason";
          sources.textContent = `Fontes consultadas: ${caseRecord.appeal.sources}`;
          item.append(sources);
        }
        if (caseRecord.appeal.jury && Array.isArray(caseRecord.appeal.jury.votes) && caseRecord.appeal.jury.votes.length) {
          item.append(tribunalJuryVotesElement(caseRecord.appeal.jury.votes));
        }
      }
      item.append(appeal);
    } else {
      const appealButton = document.createElement("button");
      appealButton.className = "subtle-button";
      appealButton.type = "button";
      appealButton.textContent = "Recorrer desta decisão";
      appealButton.addEventListener("click", () => {
        byId("tribunal-appeal-case-id").value = caseRecord.id;
        byId("tribunal-appeal").scrollIntoView({ behavior: "smooth", block: "start" });
        byId("tribunal-appeal-argument").focus();
      });
      item.append(appealButton);
    }
    historyList.append(item);
  }
  const breachesList = byId("tribunal-breaches-list");
  breachesList.replaceChildren();
  if (!tribunalData.breaches.length) {
    const empty = document.createElement("p");
    empty.className = "tribunal-empty";
    empty.textContent = "Nenhum descumprimento registrado. Que bom — continue assim.";
    breachesList.append(empty);
  }
  for (const breach of [...tribunalData.breaches].reverse()) {
    const item = document.createElement("li");
    item.className = "tribunal-case";
    const head = document.createElement("strong");
    head.textContent = `${breach.measureTitle} · até ${tribunalFormatDate(breach.dueDate)}${breach.done ? " · cumprida" : ""}`;
    const desc = document.createElement("p");
    desc.textContent = breach.what ? `O que aconteceu: ${breach.what}` : "Descumprimento registrado sem detalhes.";
    item.append(head, desc);
    if (!breach.done) {
      const doneButton = document.createElement("button");
      doneButton.className = "subtle-button";
      doneButton.type = "button";
      doneButton.textContent = "Marcar medida como cumprida";
      doneButton.addEventListener("click", () => {
        breach.done = true;
        saveTribunalData();
        renderTribunal();
        showToast("Medida cumprida. Um passo de cada vez.", "success");
      });
      item.append(doneButton);
    }
    breachesList.append(item);
  }
  const hearingsList = byId("tribunal-hearings-list");
  hearingsList.replaceChildren();
  const hearings = [...tribunalData.hearings].sort((a, b) => (a.status === b.status ? a.hearingDate.localeCompare(b.hearingDate) : a.status === "aguardando" ? -1 : 1));
  if (!hearings.length) {
    const empty = document.createElement("p");
    empty.className = "tribunal-empty";
    empty.textContent = "Nenhuma audiência marcada. Quando você recorrer de um caso, a audiência aparece aqui.";
    hearingsList.append(empty);
  }
  for (const hearing of hearings) {
    const item = document.createElement("li");
    item.className = "tribunal-case";
    const daysLeft = tribunalHearingDaysLeft(hearing.hearingDate, today);
    const countdown = hearing.status === "realizada" ? "realizada" : daysLeft === null ? "" : daysLeft > 1 ? `faltam ${daysLeft} dias` : daysLeft === 1 ? "falta 1 dia" : daysLeft === 0 ? "hoje" : `atrasada há ${-daysLeft} ${-daysLeft === 1 ? "dia" : "dias"}`;
    const head = document.createElement("strong");
    head.textContent = `Audiência · ${tribunalFormatDate(hearing.hearingDate)} — ${countdown}`;
    const desc = document.createElement("p");
    desc.textContent = hearing.caseDescription;
    const meta = document.createElement("p");
    meta.className = "tribunal-reason";
    meta.textContent = `Veredito em julgamento: ${tribunalVerdictLabel(hearing.originalVerdict)}. Argumento do recurso: ${hearing.argument}`;
    item.append(head, desc, meta);
    if (hearing.status === "realizada") {
      const decision = document.createElement("p");
      decision.className = "tribunal-reason";
      decision.textContent = `Decisão da audiência: ${tribunalVerdictLabel(hearing.decision === "mantido" ? hearing.originalVerdict : hearing.decision)}. ${hearing.reason || ""}`.trim();
      item.append(decision);
      if (hearing.externalReview) {
        const external = document.createElement("p");
        external.className = "tribunal-reason";
        external.textContent = `Segunda opinião externa: ${hearing.externalReview}`;
        item.append(external);
      }
      if (hearing.sources) {
        const sources = document.createElement("p");
        sources.className = "tribunal-reason";
        sources.textContent = `Fontes consultadas: ${hearing.sources}`;
        item.append(sources);
      }
      if (hearing.jury && Array.isArray(hearing.jury.votes) && hearing.jury.votes.length) {
        item.append(tribunalJuryVotesElement(hearing.jury.votes));
      }
    } else if (daysLeft !== null && daysLeft <= 0) {
      const holdButton = document.createElement("button");
      holdButton.className = "subtle-button";
      holdButton.type = "button";
      holdButton.textContent = "Realizar audiência";
      holdButton.addEventListener("click", () => {
        byId("tribunal-hearing-id").value = hearing.id;
        const caseRecord = tribunalData.cases.find((item) => item.id === hearing.caseId);
        tribunalCurrentJury = caseRecord ? tribunalJuryVotes(caseRecord, { ...tribunalCarContext(today), pastCases: tribunalData.cases }) : [];
        const juryBox = byId("tribunal-jury-box");
        if (juryBox) {
          juryBox.classList.remove("hidden");
          juryBox.replaceChildren();
          const majority = tribunalMajorityVerdict(tribunalCurrentJury);
          const title = document.createElement("strong");
          title.textContent = `Júri sorteado — decisão por maioria: ${tribunalVerdictLabel(majority.verdict)}`;
          juryBox.append(title, tribunalJuryVotesElement(tribunalCurrentJury));
        }
        const decisionSelect = byId("tribunal-hearing-decision");
        const juryVerdict = tribunalMajorityVerdict(tribunalCurrentJury).verdict;
        decisionSelect.value = juryVerdict === hearing.originalVerdict ? "mantido" : juryVerdict;
        decisionSelect.disabled = true;
        byId("tribunal-hearing-form").scrollIntoView({ behavior: "smooth", block: "start" });
        byId("tribunal-hearing-reason").focus();
      });
      item.append(holdButton);
    }
    hearingsList.append(item);
  }
  const reviewList = byId("tribunal-weekly-review-list");
  if (reviewList) {
    reviewList.replaceChildren();
    const days = bemestarLast7Days(today);
    const review = tribunalWeeklyReview(tribunalData.cases, days[0], days[days.length - 1]);
    if (!review.cases.length) {
      const empty = document.createElement("p");
      empty.className = "tribunal-empty";
      empty.textContent = "Nenhum caso julgado nesta semana. A revisão aparece aqui quando houver casos.";
      reviewList.append(empty);
    }
    for (const item of [...review.cases].reverse()) {
      const row = document.createElement("li");
      row.className = "tribunal-case";
      const head = document.createElement("strong");
      head.textContent = `${tribunalTypeLabel(item.type)} · ${tribunalCaseDateLabel(item)} — ${tribunalVerdictDisplay(item, today).label}`;
      const desc = document.createElement("p");
      desc.textContent = item.description;
      row.append(head, desc);
      for (const flag of review.flags.filter((entry) => entry.caseId === item.id)) {
        const flagLine = document.createElement("p");
        flagLine.className = "tribunal-flag";
        flagLine.textContent = `⚠️ Revisar: ${flag.reason}`;
        row.append(flagLine);
      }
      reviewList.append(row);
    }
  }
  if (!byId("tribunal-diary-date").value) byId("tribunal-diary-date").value = today;
  const diaryList = byId("tribunal-diary-list");
  if (diaryList) {
    diaryList.replaceChildren();
    const entries = tribunalDiarySearch(tribunalData.diary || [], tribunalDiarySearchQuery).slice(0, 10);
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "tribunal-empty";
      empty.textContent = tribunalDiarySearchQuery ? "Nenhuma anotação com essa busca." : "Nenhuma anotação ainda. Escreva hoje o que aconteceu — as personas guardam para julgar com você.";
      diaryList.append(empty);
    }
    const personaLabels = { todas: "Todas as personas", diabo: "Advogado do diabo", anjo: "Advogado anjo", juiz: "Juiz", psicologo: "Psicólogo", consultor: "Consultor de Finanças" };
    const kindLabels = { vontade: "Vontade", gatilho: "Gatilho", vitoria: "Vitória", deslize: "Deslize", gasto: "Gasto", estudo: "Estudo", relato: "Relato pós-situação", outro: "Outro" };
    for (const entry of entries) {
      const item = document.createElement("li");
      item.className = "tribunal-case";
      const head = document.createElement("strong");
      head.textContent = `${tribunalFormatDate(entry.date)} · ${kindLabels[entry.kind] || "Outro"} · para ${personaLabels[entry.persona] || "Todas as personas"}`;
      const text = document.createElement("p");
      text.textContent = entry.text;
      item.append(head, text);
      diaryList.append(item);
    }
  }
  // Fase 18 — Relato pós-situação: o formulário liga o relato a um caso
  // já julgado (opcional) e a lista mostra os relatos mais recentes, com
  // o que o diabo e o anjo disseram na hora.
  if (!byId("tribunal-report-date").value) byId("tribunal-report-date").value = today;
  const reportCaseSelect = byId("tribunal-report-case");
  if (reportCaseSelect) {
    reportCaseSelect.replaceChildren();
    const noneOption = document.createElement("option");
    noneOption.value = "";
    noneOption.textContent = "Nenhum caso";
    reportCaseSelect.append(noneOption);
    for (const caseRecord of [...tribunalData.cases].reverse().slice(0, 10)) {
      const option = document.createElement("option");
      option.value = caseRecord.id;
      option.textContent = `${tribunalTypeLabel(caseRecord.type)} · ${tribunalCaseDateLabel(caseRecord)} — ${caseRecord.description.slice(0, 40)}`;
      reportCaseSelect.append(option);
    }
  }
  const reportsList = byId("tribunal-reports-list");
  if (reportsList) {
    reportsList.replaceChildren();
    const reports = tribunalDiarySearch(tribunalData.diary || [], "").filter((item) => item && typeof item === "object" && item.kind === "relato").slice(0, 10);
    if (!reports.length) {
      const empty = document.createElement("p");
      empty.className = "tribunal-empty";
      empty.textContent = "Nenhum relato ainda. Quando acontecer alguma coisa — festa, vontade, gasto — conte aqui em poucos toques.";
      reportsList.append(empty);
    }
    for (const report of reports) {
      const item = document.createElement("li");
      item.className = "tribunal-case";
      const head = document.createElement("strong");
      head.textContent = `${tribunalFormatDate(report.date)} · ${TRIBUNAL_REPORT_SITUATION_LABELS[report.situation] || "Outro"} · ${TRIBUNAL_REPORT_OUTCOME_LABELS[report.outcome] || "Outro"}`;
      const text = document.createElement("p");
      text.textContent = report.text;
      item.append(head, text);
      if (report.devilSaid) {
        const devil = document.createElement("p");
        devil.className = "tribunal-devil";
        devil.textContent = `😈 Diabo disse: "${report.devilSaid}"`;
        item.append(devil);
      }
      if (report.angelSaid) {
        const angel = document.createElement("p");
        angel.className = "tribunal-angel";
        angel.textContent = `😇 Anjo disse: "${report.angelSaid}"`;
        item.append(angel);
      }
      if (report.caseId) {
        const linked = tribunalData.cases.find((caseRecord) => caseRecord.id === report.caseId);
        if (linked) {
          const link = document.createElement("p");
          link.className = "tribunal-reason";
          link.textContent = `Ligado ao caso: ${linked.description.slice(0, 80)}`;
          item.append(link);
        }
      }
      reportsList.append(item);
    }
  }
}
// Fase 18b — interface do duelo: toque, escolha, barra e saudação. As
// animações (pulo do personagem e "+1" subindo) são só CSS; com
// prefers-reduced-motion elas não acontecem, mas o texto e a barra
// continuam mostrando o resultado. Sons reutilizados das Fases 4/10
// (toque, recompensa e sino calmo), sem arquivos novos e sem voz falada.
function tribunalDuelPrefersReducedMotion() {
  try { return Boolean(window.matchMedia) && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  catch (error) { return false; }
}
function tribunalDuelRender() {
  const strength = tribunalDuelStrength(tribunalData);
  const bar = byId("tribunal-duel-bar-angel");
  if (bar) bar.style.width = `${strength.angelPct}%`;
  const score = byId("tribunal-duel-score");
  if (score) score.textContent = `😇 Anjo ${strength.angel} × ${strength.devil} Diabo 😈 — ${strength.angelPct}% para o anjo`;
  const level = byId("tribunal-duel-level");
  if (level) level.textContent = `Nível do Anjo ${strength.angelLevel} · ${strength.angelLevelTitle} — ${strength.resisted} ${strength.resisted === 1 ? "resistência" : "resistências"} registradas`;
}
function tribunalDuelBounce(persona) {
  if (tribunalDuelPrefersReducedMotion()) return;
  const button = byId(persona === "anjo" ? "tribunal-duel-angel" : "tribunal-duel-devil");
  if (!button) return;
  button.classList.remove("is-bouncing");
  void button.offsetWidth;
  button.classList.add("is-bouncing");
  window.setTimeout(() => button.classList.remove("is-bouncing"), 700);
}
function tribunalDuelFloat(persona, text) {
  const card = byId(persona === "anjo" ? "tribunal-duel-angel-card" : "tribunal-duel-devil-card");
  if (!card) return;
  const float = document.createElement("span");
  float.className = "tribunal-duel-float";
  float.textContent = text;
  card.append(float);
  window.setTimeout(() => float.remove(), 1100);
}
function tribunalDuelTapPersona(persona) {
  const result = tribunalDuelTap(persona, { pastCases: tribunalData.cases, breaches: tribunalData.breaches, diary: tribunalData.diary, laws: tribunalData.laws, today: studyDateValue() });
  if (!result.ok) return;
  const bubble = byId(persona === "anjo" ? "tribunal-duel-angel-bubble" : "tribunal-duel-devil-bubble");
  if (bubble) bubble.textContent = result.text;
  tribunalDuelBounce(persona);
  playFeedback("tap");
}
function tribunalDuelChoosePersona(side) {
  const result = tribunalDuelChoose(tribunalData.duel, side);
  if (!result.ok) return;
  tribunalData.duel = result.duel;
  saveTribunalData();
  tribunalDuelRender();
  tribunalDuelFloat(side, side === "anjo" ? "+1 😇" : "+1 😈");
  tribunalDuelBounce(side);
  const status = byId("tribunal-duel-status");
  if (status) status.textContent = side === "anjo" ? "Resistência registrada — o anjo ficou mais forte." : "Anotado, sem bronca — amanhã é outro round.";
  playFeedback(side === "anjo" ? "reward" : "tap");
}
function tribunalDuelGreetOnce() {
  const today = studyDateValue();
  if (!tribunalData.duel || tribunalData.duel.greetedDate === today) return;
  tribunalData.duel.greetedDate = today;
  saveTribunalData();
  const greeting = tribunalDuelGreeting(new Date().getHours());
  const angelBubble = byId("tribunal-duel-angel-bubble");
  if (angelBubble) angelBubble.textContent = greeting.anjo;
  const devilBubble = byId("tribunal-duel-devil-bubble");
  if (devilBubble) devilBubble.textContent = greeting.diabo;
  tribunalDuelBounce("anjo");
  tribunalDuelBounce("diabo");
  playFeedback("calmchime");
}
function submitTribunalAsk(event) {
  event.preventDefault();
  const today = studyDateValue();
  const question = byId("tribunal-ask-question").value.trim();
  if (!question) { showToast("Escreva sua pergunta para o juiz responder."); return; }
  const result = tribunalAskJudge(question, { today, laws: tribunalData.laws, carMonthSpentCents: tribunalCarContext(today).carMonthSpentCents, carMonthlyBudgetCents: tribunalCarContext(today).carMonthlyBudgetCents, precedents: tribunalData.cases });
  const answerBox = byId("tribunal-ask-answer");
  answerBox.classList.remove("hidden");
  byId("tribunal-ask-answer-title").textContent = result.matched ? `${tribunalVerdictLabel(result.verdict)}${result.source === "precedente" ? " — pela jurisprudência" : ""}` : "🤔 Preciso de mais detalhes";
  byId("tribunal-ask-answer-reason").textContent = result.reason;
  const suggestion = byId("tribunal-ask-answer-suggestion");
  if (result.suggestion) {
    suggestion.classList.remove("hidden");
    suggestion.textContent = `💡 ${result.suggestion}`;
  } else {
    suggestion.classList.add("hidden");
    suggestion.textContent = "";
  }
  const toCase = byId("tribunal-ask-to-case");
  toCase.classList.toggle("hidden", result.matched);
  toCase.onclick = () => {
    byId("tribunal-case-type").value = "outro";
    byId("tribunal-case-description").value = result.prefill;
    byId("tribunal-case-form").scrollIntoView({ behavior: "smooth", block: "start" });
    byId("tribunal-case-description").focus();
  };
  if (result.matched) playFeedback("siren", [40, 60, 40]);
}
function tribunalShowDuel(winnerText) {
  const duel = byId("tribunal-duel");
  if (!duel) return;
  duel.classList.remove("hidden");
  duel.classList.remove("is-dueling");
  void duel.offsetWidth;
  duel.classList.add("is-dueling");
  const winner = byId("tribunal-duel-winner");
  if (winner) winner.textContent = winnerText;
}
function showTribunalAdvogados() {
  const type = byId("tribunal-case-type").value;
  const description = byId("tribunal-case-description").value.trim();
  if (!description) { showToast("Descreva o caso primeiro, para os advogados responderem."); return; }
  const devil = tribunalDevilsAdvocate({ type, description }, { pastCases: tribunalData.cases, breaches: tribunalData.breaches, diary: tribunalData.diary });
  const angel = tribunalAngelDefense({ type, description }, { laws: tribunalData.laws, today: studyDateValue(), diary: tribunalData.diary }, devil.points);
  const verdictBox = byId("tribunal-verdict");
  verdictBox.classList.remove("hidden");
  byId("tribunal-verdict-title").textContent = "Os dois advogados";
  byId("tribunal-verdict-reason").textContent = "Primeiro o diabo tenta, depois o anjo defende — a banca decide ouvindo os dois.";
  const devilBox = byId("tribunal-verdict-devil");
  if (devilBox) { devilBox.classList.remove("hidden"); devilBox.textContent = devil.text; }
  const angelBox = byId("tribunal-verdict-angel");
  if (angelBox) { angelBox.classList.remove("hidden"); angelBox.textContent = angel.text; }
  tribunalShowDuel("O duelo está lançado — o diabo tenta, o anjo defende, e a banca decide ouvindo os dois.");
}
function submitTribunalCase(event) {
  event.preventDefault();
  const today = studyDateValue();
  const type = byId("tribunal-case-type").value;
  const description = byId("tribunal-case-description").value.trim();
  const amountRaw = byId("tribunal-case-amount").value.replace(",", ".");
  const amountCents = amountRaw ? Math.round(Number(amountRaw) * 100) : null;
  if (!description) { showToast("Descreva o caso para o juiz decidir."); return; }
  const sides = tribunalBothSides({ argFor: byId("tribunal-case-for").value, argAgainst: byId("tribunal-case-against").value });
  if (!sides.ok) { showToast("Antes de julgar, escreva os dois lados: por que deveria ser permitido e por que deveria ser negado."); return; }
  const criteria = tribunalCriteriaScore({
    saude: Number(byId("tribunal-criteria-saude").value),
    custo: Number(byId("tribunal-criteria-custo").value),
    gatilho: Number(byId("tribunal-criteria-gatilho").value),
    urgencia: Number(byId("tribunal-criteria-urgencia").value)
  });
  const context = { ...tribunalCarContext(today), pastCases: tribunalData.cases, breaches: tribunalData.breaches, diary: tribunalData.diary };
  const judged = tribunalBenchJudge({ type, description, amountCents, criteria: criteria.per }, context);
  const coherence = tribunalCoherenceCheck(judged.verdict, tribunalSimilarCases({ type, description }, tribunalData.cases));
  const coherenceJustification = byId("tribunal-case-coherence").value.trim();
  if (coherence.needsJustification && !coherenceJustification) {
    showToast("Este veredito é diferente dos casos parecidos que você já julgou — escreva por que mudou, no campo de justificativa.");
    byId("tribunal-case-coherence").focus();
    return;
  }
  const blindMode = byId("tribunal-case-blind").checked;
  const blindVerdict = blindMode ? byId("tribunal-case-blind-verdict").value : null;
  if (blindMode && !["permitido", "negado", "condicoes"].includes(blindVerdict)) { showToast("No modo às cegas, registre primeiro o seu veredito sem saber que o caso é seu."); return; }
  const devil = tribunalDevilsAdvocate({ type, description }, context);
  const angel = tribunalAngelDefense({ type, description }, context, devil.points);
  const diaryCitations = tribunalDiaryFindRelevant(tribunalData.diary, { type, description }).slice(0, 3).map((entry) => ({ entryId: entry.id, date: entry.date, text: entry.text }));
  const caseRecord = { id: tribunalUid(), type, description, amountCents: Number.isSafeInteger(amountCents) ? amountCents : null, createdAt: new Date().toISOString(), verdict: judged.verdict, reason: judged.reason, lawId: judged.lawId, argFor: sides.argFor, argAgainst: sides.argAgainst, criteria: criteria.per, criteriaTotal: criteria.total, votes: judged.votes, criteriaInfluence: judged.criteriaInfluence, devilTemptation: devil.text, angelDefense: angel.text, blindMode, blindVerdict, trustedPerson: byId("tribunal-case-trusted").value.trim().slice(0, 80), voteDate: today, coherenceJustification: coherenceJustification.slice(0, 280), coherenceNote: coherence.note, diaryCitations, appeal: null };
  tribunalData.cases.push(caseRecord);
  saveTribunalData();
  const verdictBox = byId("tribunal-verdict");
  verdictBox.classList.remove("hidden");
  byId("tribunal-verdict-title").textContent = "⏳ Veredito sai amanhã";
  byId("tribunal-verdict-reason").textContent = "A banca já votou — com a cabeça fria, o veredito aparece aqui amanhã. Volte amanhã para conferir.";
  const devilBox = byId("tribunal-verdict-devil");
  if (devilBox) { devilBox.classList.remove("hidden"); devilBox.textContent = devil.text; }
  const angelBox = byId("tribunal-verdict-angel");
  if (angelBox) { angelBox.classList.remove("hidden"); angelBox.textContent = angel.text; }
  // Fase 18 — o duelo: os dois advogados se enfrentam e a banca vota.
  // O vencedor só aparece amanhã, junto com o veredito, com a cabeça
  // fria — mostrar na hora entregaria o veredito antes da hora.
  tribunalShowDuel("O duelo aconteceu — o vencedor aparece amanhã, junto com o veredito, com a cabeça fria.");
  playSituationSound("tribunal");
  const blindBox = byId("tribunal-verdict-blind");
  if (blindBox && blindMode) {
    blindBox.classList.remove("hidden");
    blindBox.textContent = `Veredito às cegas registrado: ${tribunalVerdictLabel(blindVerdict)}. A comparação com o veredito da banca aparece amanhã, junto com o veredito.`;
  } else if (blindBox) { blindBox.classList.add("hidden"); blindBox.textContent = ""; }
  const coherenceBox = byId("tribunal-verdict-coherence");
  if (coherenceBox) { coherenceBox.classList.remove("hidden"); coherenceBox.textContent = coherence.note; }
  const diaryBox = byId("tribunal-verdict-diary");
  if (diaryBox && diaryCitations.length) {
    diaryBox.classList.remove("hidden");
    diaryBox.textContent = `Do diário: ${diaryCitations.map((entry) => `${tribunalFormatDate(entry.date)} — "${entry.text}"`).join(" · ")}`;
  } else if (diaryBox) { diaryBox.classList.add("hidden"); diaryBox.textContent = ""; }
  byId("tribunal-case-form").reset();
  renderTribunal();
  playFeedback("siren", [40, 60, 40]);
}
function submitTribunalDiary(event) {
  event.preventDefault();
  const result = tribunalDiaryAdd(tribunalData.diary, { text: byId("tribunal-diary-text").value, persona: byId("tribunal-diary-persona").value, kind: byId("tribunal-diary-kind").value, date: byId("tribunal-diary-date").value }, studyDateValue());
  if (!result.ok) { showToast("Escreva em poucas linhas o que aconteceu hoje."); return; }
  tribunalData.diary = result.entries;
  saveTribunalData();
  byId("tribunal-diary-form").reset();
  renderTribunal();
  showToast("Anotado no diário — as personas vão lembrar disso na hora de julgar.", "success");
}
// Fase 18 — Relato pós-situação: poucos toques e texto opcional. O relato
// entra no diário do Tribunal (sincroniza como o resto, sem migração) e
// fortalece o anjo quando termina em resistência — sem bronca quando não.
function tribunalReportOutcomeChip(event) {
  const button = event.currentTarget;
  byId("tribunal-report-outcome").value = button.dataset.outcome;
  for (const chip of document.querySelectorAll(".tribunal-report-chip")) chip.setAttribute("aria-pressed", chip === button ? "true" : "false");
}
function submitTribunalReport(event) {
  event.preventDefault();
  const result = tribunalReportAdd(tribunalData.diary, {
    situation: byId("tribunal-report-type").value,
    outcome: byId("tribunal-report-outcome").value,
    what: byId("tribunal-report-what").value,
    where: byId("tribunal-report-where").value,
    devilSaid: byId("tribunal-report-devil").value,
    angelSaid: byId("tribunal-report-angel").value,
    caseId: byId("tribunal-report-case").value,
    date: byId("tribunal-report-date").value
  }, studyDateValue());
  if (!result.ok) {
    showToast(result.error === "situacao-obrigatoria" ? "Escolha o que foi — festa, vontade, gasto, estudo ou outro." : "Escolha como terminou: resistiu, cedeu ou meio-termo.");
    return;
  }
  tribunalData.diary = result.entries;
  saveTribunalData();
  byId("tribunal-report-form").reset();
  byId("tribunal-report-outcome").value = "";
  for (const chip of document.querySelectorAll(".tribunal-report-chip")) chip.setAttribute("aria-pressed", "false");
  const status = byId("tribunal-report-status");
  if (status) status.textContent = result.entry.outcome === "resisti" ? "Relato salvo — o anjo ficou mais forte. 💪" : result.entry.outcome === "cedi" ? "Relato salvo — sem bronca, só registro. O anjo já está se preparando para a próxima. 😇" : "Relato salvo — meio-termo também conta como aprendizado. 🤝";
  if (result.entry.outcome === "resisti") playSituationSound("bemestar");
  renderTribunal();
  showToast("Relato salvo no diário do Tribunal.", "success");
}
function submitTribunalBreach(event) {
  event.preventDefault();
  const today = studyDateValue();
  const lawId = byId("tribunal-breach-law").value;
  const what = byId("tribunal-breach-what").value.trim();
  const measure = tribunalBreachMeasure(lawId, today);
  tribunalData.breaches.push({ id: tribunalUid(), lawId, date: today, what, measureId: measure.measureId, measureTitle: measure.title, dueDate: measure.dueDate, done: false });
  saveTribunalData();
  byId("tribunal-breach-form").reset();
  renderTribunal();
  showToast(`O juiz determinou uma medida: ${measure.title}, até ${tribunalFormatDate(measure.dueDate)}. Sem bronca — é para te ajudar a voltar.`, "success");
}
function submitTribunalAppeal(event) {
  event.preventDefault();
  const today = studyDateValue();
  const caseId = byId("tribunal-appeal-case-id").value;
  const argument = byId("tribunal-appeal-argument").value.trim();
  const caseRecord = tribunalData.cases.find((item) => item.id === caseId);
  if (!caseRecord) { showToast("Escolha um caso no histórico para recorrer."); return; }
  const result = tribunalAppeal(caseRecord, argument, today);
  if (!result.ok) {
    showToast(result.error === "recurso-ja-usado" ? "Este caso já teve seu único recurso." : "Escreva seu argumento para o recurso.");
    return;
  }
  const index = tribunalData.cases.findIndex((item) => item.id === caseId);
  tribunalData.cases[index] = result.case;
  tribunalData.hearings.push(result.hearing);
  saveTribunalData();
  byId("tribunal-appeal-form").reset();
  byId("tribunal-appeal-status").textContent = `Recurso enviado — audiência marcada para ${tribunalFormatDate(result.hearing.hearingDate)}. O veredito fica suspenso até lá.`;
  renderTribunal();
  showToast(`Recurso enviado. Audiência marcada para ${tribunalFormatDate(result.hearing.hearingDate)}.`, "success");
}
function submitTribunalHearing(event) {
  event.preventDefault();
  const hearingId = byId("tribunal-hearing-id").value;
  const hearing = tribunalData.hearings.find((item) => item.id === hearingId);
  if (!hearing) { showToast("Escolha uma audiência na pauta para realizar."); return; }
  const caseRecord = tribunalData.cases.find((item) => item.id === hearing.caseId);
  if (!caseRecord) { showToast("O caso desta audiência não foi encontrado."); return; }
  const decision = byId("tribunal-hearing-decision").value;
  const reason = byId("tribunal-hearing-reason").value.trim();
  const externalReview = byId("tribunal-hearing-external").value.trim();
  const sources = byId("tribunal-hearing-sources").value.trim();
  const juryVotes = tribunalCurrentJury.length ? tribunalCurrentJury : tribunalJuryVotes(caseRecord, { ...tribunalCarContext(studyDateValue()), pastCases: tribunalData.cases });
  const result = tribunalHoldHearing(hearing, caseRecord, decision, reason, externalReview, studyDateValue(), sources, juryVotes);
  if (!result.ok) {
    showToast(result.error === "audiencia-ja-realizada" ? "Esta audiência já foi realizada." : result.error === "decisao-invalida" ? "Escolha uma decisão válida para a audiência." : "Escreva o motivo da decisão da audiência.");
    return;
  }
  tribunalData.hearings[tribunalData.hearings.findIndex((item) => item.id === hearingId)] = result.hearing;
  tribunalData.cases[tribunalData.cases.findIndex((item) => item.id === caseRecord.id)] = result.case;
  saveTribunalData();
  tribunalCurrentJury = [];
  byId("tribunal-hearing-decision").disabled = false;
  const juryBox = byId("tribunal-jury-box");
  if (juryBox) { juryBox.classList.add("hidden"); juryBox.replaceChildren(); }
  byId("tribunal-hearing-form").reset();
  byId("tribunal-hearing-status").textContent = `Decisão registrada: ${tribunalVerdictLabel(result.case.verdict)}. A decisão final virou precedente — o tribunal aprendeu com este caso.`;
  renderTribunal();
  playFeedback("siren", [40, 60, 40]);
}
function submitTribunalLawChange(event) {
  event.preventDefault();
  const lawId = byId("tribunal-law-change-id").value;
  const law = tribunalData.laws.find((item) => item.id === lawId);
  if (!law) return;
  const updated = tribunalRequestLawChange(law, { text: byId("tribunal-law-change-text").value, endDate: byId("tribunal-law-change-end").value }, new Date(), byId("tribunal-law-change-reason").value);
  if (!updated) { showToast("Escreva o motivo da mudança e o novo texto ou a nova data de fim da lei."); return; }
  const index = tribunalData.laws.findIndex((item) => item.id === lawId);
  tribunalData.laws[index] = updated;
  saveTribunalData();
  byId("tribunal-law-change-form").reset();
  renderTribunal();
  showToast("Pedido registrado. A mudança só vale depois de 24h de reflexão — volte amanhã para confirmar.");
}
function applyTribunalPendingChanges() {
  const before = JSON.stringify(tribunalData.laws);
  tribunalData.laws = tribunalApplyPendingLawChanges(tribunalData.laws, new Date());
  if (JSON.stringify(tribunalData.laws) === before) { showToast("Nenhuma mudança completou 24h ainda."); return; }
  saveTribunalData();
  renderTribunal();
  showToast("Mudança de lei aplicada após as 24h de reflexão.", "success");
}
function bemestarLast7Days(today) {
  const days = [];
  const base = new Date(`${today}T12:00:00Z`);
  for (let offset = 6; offset >= 0; offset--) days.push(new Date(base.getTime() - offset * 86400000).toISOString().slice(0, 10));
  return days;
}
function bemestarDayLabel(dateKey) {
  const parts = dateKey.split("-");
  return `${parts[2]}/${parts[1]}`;
}
function bemestarBarRow(label, valueText, fraction) {
  const row = document.createElement("div");
  row.className = "bemestar-chart-row";
  const labelEl = document.createElement("span");
  labelEl.className = "bemestar-chart-label";
  labelEl.textContent = label;
  const track = document.createElement("div");
  track.className = "bemestar-chart-track";
  const fill = document.createElement("span");
  fill.style.width = `${Math.max(0, Math.min(100, Math.round(fraction * 100)))}%`;
  track.append(fill);
  const value = document.createElement("strong");
  value.textContent = valueText;
  row.append(labelEl, track, value);
  return row;
}
function bemestarChartBlock(title, rows) {
  const block = document.createElement("div");
  block.className = "bemestar-chart-block";
  const heading = document.createElement("h5");
  heading.textContent = title;
  block.append(heading);
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "bemestar-empty";
    empty.textContent = "Sem registros nesta semana.";
    block.append(empty);
    return block;
  }
  for (const row of rows) block.append(row);
  return block;
}
function bemestarAverageMoodByDate(dates, checkins, alcohol, healthy, impulsive) {
  const byDate = (list, key) => {
    const map = new Map();
    for (const item of list) {
      if (!item || typeof item.date !== "string") continue;
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return map;
  };
  const moodByDate = byDate(checkins, "date");
  const alcoholDates = new Set(alcohol.map((item) => item.date));
  const healthyDates = new Set(healthy.map((item) => item.date));
  const impulsiveByDate = byDate(impulsive, "date");
  const groupAverage = (datesInGroup) => {
    const moods = datesInGroup.flatMap((date) => (moodByDate.get(date) || []).map((item) => item.mood)).filter((value) => Number.isFinite(value));
    return moods.length ? moods.reduce((sum, value) => sum + value, 0) / moods.length : null;
  };
  const withAlcohol = groupAverage(dates.filter((date) => alcoholDates.has(date)));
  const withoutAlcohol = groupAverage(dates.filter((date) => !alcoholDates.has(date)));
  const withHealthy = groupAverage(dates.filter((date) => healthyDates.has(date)));
  const withoutHealthy = groupAverage(dates.filter((date) => !healthyDates.has(date)));
  const sleepGood = groupAverage(dates.filter((date) => (moodByDate.get(date) || []).some((item) => Number.isFinite(item.sleepHours) && item.sleepHours >= 7)));
  const sleepShort = groupAverage(dates.filter((date) => (moodByDate.get(date) || []).some((item) => Number.isFinite(item.sleepHours) && item.sleepHours < 7)));
  const manyOpens = groupAverage(dates.filter((date) => (impulsiveByDate.get(date) || []).length >= 3));
  const fewOpens = groupAverage(dates.filter((date) => (impulsiveByDate.get(date) || []).length < 3));
  return { withAlcohol, withoutAlcohol, withHealthy, withoutHealthy, sleepGood, sleepShort, manyOpens, fewOpens };
}
// Fase 6 — resumo filtrado, tarefas diárias e frase de motivação.
function renderBemestarTodaySummary(balance, today) {
  const summary = bemestarFilteredSummary(bemestarData, today);
  const moodIcons = { 1: "😞", 2: "🙁", 3: "😐", 4: "🙂", 5: "😄" };
  const setText = (id, text) => { const el = byId(id); if (el) el.textContent = text; };
  setText("bemestar-summary-mood-icon", summary.mood === null ? "🌿" : moodIcons[summary.mood]);
  setText("bemestar-summary-mood", summary.mood === null ? "Sem check-in hoje" : `Humor ${summary.mood}/5 · ${summary.moodLabel}`);
  setText("bemestar-summary-alcohol-free", summary.daysWithoutAlcohol === null
    ? "Sem registro de álcool ainda"
    : summary.daysWithoutAlcohol === 0 ? "Hoje teve álcool — sem culpa, amanhã é outro dia."
    : `${summary.daysWithoutAlcohol} ${summary.daysWithoutAlcohol === 1 ? "dia" : "dias"} sem álcool`);
  setText("bemestar-summary-checkin", summary.checkinDone ? "Check-in feito hoje ✓" : "Check-in de hoje ainda não feito — só se quiser.");
  setText("bemestar-summary-tasks", `${summary.tasksDone} de ${summary.tasksTotal} tarefas de hoje`);
  setText("bemestar-summary-balance", balance.checkinCount ? `${balance.balanceLabel} · ${balance.balanceScore}/100` : "Sem registros ainda");
}
function renderBemestarDailyTasks(today) {
  const list = byId("bemestar-daily-tasks-list");
  if (!list) return;
  const tasks = dailyTasksFor(today);
  const done = Array.isArray(bemestarData.dailyTasks[today]) ? bemestarData.dailyTasks[today] : [];
  list.replaceChildren();
  for (const task of tasks) {
    const isDone = done.includes(task.id);
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = `saude-leve-task${isDone ? " is-done" : ""}`;
    button.dataset.taskId = task.id;
    button.setAttribute("aria-pressed", String(isDone));
    const check = document.createElement("span");
    check.className = "saude-leve-task-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = isDone ? "✓" : "○";
    const icon = document.createElement("span");
    icon.className = "saude-leve-task-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = task.icon;
    const copy = document.createElement("span");
    copy.className = "saude-leve-task-copy";
    const title = document.createElement("strong");
    title.textContent = task.title;
    const detail = document.createElement("small");
    detail.textContent = task.detail;
    copy.append(title, detail);
    button.append(check, icon, copy);
    item.append(button);
    list.append(item);
  }
}
function toggleBemestarDailyTask(taskId) {
  if (typeof taskId !== "string" || !BEMESTAR_DAILY_TASK_POOL.some((task) => task.id === taskId)) return;
  const today = studyDateValue();
  const done = Array.isArray(bemestarData.dailyTasks[today]) ? [...bemestarData.dailyTasks[today]] : [];
  const index = done.indexOf(taskId);
  if (index >= 0) done.splice(index, 1);
  else done.push(taskId);
  bemestarData.dailyTasks[today] = done;
  if (saveBemestarData()) {
    byId("bemestar-daily-tasks-status").textContent = index >= 0
      ? "Tudo bem, desmarcada — sem problema nenhum."
      : "Feita. Sem pressa, o resto fica para quando quiser.";
  }
  renderBemestar();
}
function renderBemestarMotivation(today) {
  const base = motivationForDay(today);
  const index = (base.index + bemestarMotivationOffset) % BEMESTAR_MOTIVATION_LINES.length;
  const text = byId("bemestar-motivation-text");
  if (text) text.textContent = BEMESTAR_MOTIVATION_LINES[index];
}
function nextBemestarMotivation() {
  bemestarMotivationOffset = motivationNextIndex(bemestarMotivationOffset);
  renderBemestarMotivation(studyDateValue());
}
function toggleBemestarCharts() {
  bemestarChartsOpen = !bemestarChartsOpen;
  const details = byId("bemestar-charts-details");
  if (details) details.classList.toggle("hidden", !bemestarChartsOpen);
  const toggle = byId("bemestar-charts-toggle");
  if (toggle) {
    toggle.textContent = bemestarChartsOpen ? "Ver menos — esconder gráficos" : "Ver mais — gráficos dos últimos 7 dias";
    toggle.setAttribute("aria-expanded", String(bemestarChartsOpen));
  }
}
function renderBemestar() {
  const today = studyDateValue();
  const balance = computeBemestarBalance(bemestarData, today);
  const todayCheckin = bemestarData.checkins.find((item) => item.date === today);
  byId("central-bemestar-summary").textContent = todayCheckin ? "Check-in feito hoje" : "Um momento para você hoje";
  byId("bemestar-balance-label").textContent = balance.checkinCount ? balance.balanceLabel : "Sem registros ainda";
  byId("bemestar-balance-score").textContent = balance.checkinCount ? `${balance.balanceScore} / 100` : "";
  byId("bemestar-balance-bar").style.width = balance.checkinCount ? `${balance.balanceScore}%` : "0%";
  byId("bemestar-balance-detail").textContent = balance.checkinCount
    ? `Humor médio ${balance.avgMood ?? "—"} · Energia ${balance.avgEnergy ?? "—"} · Sono ${balance.avgSleepHours ?? "—"} h · Álcool na semana: ${balance.alcoholDoses7d} doses · Dias sem álcool: ${balance.alcoholFreeDays7d}`
    : "Faça o check-in do dia para ver seu equilíbrio aqui.";
  // Fase 6 — o resumo filtrado, as tarefas do dia e a frase ficam no topo;
  // os gráficos detalhados continuam abaixo, atrás do botão "ver mais".
  renderBemestarTodaySummary(balance, today);
  renderBemestarDailyTasks(today);
  renderBemestarMotivation(today);
  const chartsDetails = byId("bemestar-charts-details");
  if (chartsDetails) chartsDetails.classList.toggle("hidden", !bemestarChartsOpen);
  const chartsToggle = byId("bemestar-charts-toggle");
  if (chartsToggle) {
    chartsToggle.textContent = bemestarChartsOpen ? "Ver menos — esconder gráficos" : "Ver mais — gráficos dos últimos 7 dias";
    chartsToggle.setAttribute("aria-expanded", String(bemestarChartsOpen));
  }
  if (!byId("bemestar-alcohol-date").value) byId("bemestar-alcohol-date").value = today;
  if (!byId("bemestar-intimacy-date").value) byId("bemestar-intimacy-date").value = today;
  if (!byId("bemestar-alcohol-goal").value && bemestarData.alcoholGoal) byId("bemestar-alcohol-goal").value = String(bemestarData.alcoholGoal);
  const days = bemestarLast7Days(today);
  const charts = byId("bemestar-charts");
  charts.replaceChildren();
  const checkinByDate = new Map(bemestarData.checkins.map((item) => [item.date, item]));
  const alcoholByDate = new Map();
  for (const item of bemestarData.alcohol) alcoholByDate.set(item.date, (alcoholByDate.get(item.date) || 0) + item.doses);
  const focusByDate = new Map();
  for (const item of bemestarData.focusSessions) focusByDate.set(item.date, (focusByDate.get(item.date) || 0) + item.minutes);
  const moodRows = days.map((date) => {
    const checkin = checkinByDate.get(date);
    return bemestarBarRow(bemestarDayLabel(date), checkin ? `Humor ${checkin.mood} · Energia ${checkin.energy}` : "—", checkin ? checkin.mood / 5 : 0);
  });
  const sleepRows = days.map((date) => {
    const checkin = checkinByDate.get(date);
    return bemestarBarRow(bemestarDayLabel(date), checkin?.sleepHours != null ? `${checkin.sleepHours} h · qualidade ${checkin.sleepQuality ?? "—"}` : "—", checkin?.sleepHours != null ? checkin.sleepHours / 10 : 0);
  });
  const alcoholRows = days.map((date) => bemestarBarRow(bemestarDayLabel(date), `${alcoholByDate.get(date) || 0} doses`, (alcoholByDate.get(date) || 0) / 10));
  const focusRows = days.map((date) => bemestarBarRow(bemestarDayLabel(date), `${focusByDate.get(date) || 0} min`, (focusByDate.get(date) || 0) / 60));
  charts.append(
    bemestarChartBlock("Humor e energia (1–5)", moodRows),
    bemestarChartBlock("Sono (horas)", sleepRows),
    bemestarChartBlock("Álcool (doses)", alcoholRows),
    bemestarChartBlock("Foco sem celular (min)", focusRows)
  );
  const correlation = bemestarAverageMoodByDate(days, bemestarData.checkins, bemestarData.alcohol, bemestarData.healthyActivities, bemestarData.impulsiveOpens);
  const correlationBox = byId("bemestar-correlation");
  correlationBox.replaceChildren();
  const correlationLines = [];
  if (correlation.withAlcohol !== null && correlation.withoutAlcohol !== null) correlationLines.push(`Humor médio em dias com álcool: ${correlation.withAlcohol.toFixed(1)} · em dias sem álcool: ${correlation.withoutAlcohol.toFixed(1)}.`);
  if (correlation.withHealthy !== null && correlation.withoutHealthy !== null) correlationLines.push(`Humor médio em dias com atividade saudável: ${correlation.withHealthy.toFixed(1)} · sem ela: ${correlation.withoutHealthy.toFixed(1)}.`);
  if (correlation.sleepGood !== null && correlation.sleepShort !== null) correlationLines.push(`Humor médio dormindo 7 h ou mais: ${correlation.sleepGood.toFixed(1)} · dormindo menos de 7 h: ${correlation.sleepShort.toFixed(1)}.`);
  if (correlation.manyOpens !== null && correlation.fewOpens !== null) correlationLines.push(`Humor médio em dias com 3 ou mais aberturas impulsivas do celular: ${correlation.manyOpens.toFixed(1)} · com menos: ${correlation.fewOpens.toFixed(1)}.`);
  if (!correlationLines.length) {
    const empty = document.createElement("p");
    empty.className = "bemestar-empty";
    empty.textContent = "Registre check-ins por alguns dias para ver o que anda junto com seu humor.";
    correlationBox.append(empty);
  } else {
    for (const line of correlationLines) {
      const item = document.createElement("p");
      item.textContent = line;
      correlationBox.append(item);
    }
  }
  const patterns = aggregateBemestarTriggers(bemestarData.triggers);
  const healthyCounts = {};
  for (const item of bemestarData.healthyActivities) healthyCounts[item.activity] = (healthyCounts[item.activity] || 0) + 1;
  const topHealthy = Object.entries(healthyCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const insights = byId("bemestar-insights");
  insights.replaceChildren();
  const insightLines = [];
  if (patterns.topTag) insightLines.push(`Gatilho mais frequente: ${patterns.topTag} (${patterns.tagCounts[patterns.topTag]} ${patterns.tagCounts[patterns.topTag] === 1 ? "vez" : "vezes"}).`);
  if (patterns.hardestHour !== null) insightLines.push(`Hora mais difícil: ${String(patterns.hardestHour).padStart(2, "0")}h.`);
  if (topHealthy) insightLines.push(`Hábito saudável mais constante: ${topHealthy}.`);
  if (!insightLines.length) insightLines.push("Ainda não há padrões para mostrar — registre um gatilho ou uma atividade saudável.");
  for (const line of insightLines) {
    const item = document.createElement("p");
    item.textContent = line;
    insights.append(item);
  }
  const patternsBox = byId("bemestar-trigger-patterns");
  patternsBox.replaceChildren();
  const patternText = document.createElement("p");
  patternText.textContent = patterns.total
    ? `${patterns.total} ${patterns.total === 1 ? "gatilho registrado" : "gatilhos registrados"} · Mais frequente: ${patterns.topTag || "—"}${patterns.hardestHour !== null ? ` · Hora mais difícil: ${String(patterns.hardestHour).padStart(2, "0")}h` : ""}`
    : "Nenhum gatilho registrado ainda.";
  patternsBox.append(patternText);
  const renderList = (elementId, items, format) => {
    const list = byId(elementId);
    list.replaceChildren();
    const recent = [...items].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8);
    if (!recent.length) {
      const empty = document.createElement("p");
      empty.className = "bemestar-empty";
      empty.textContent = "Nada por aqui ainda.";
      list.append(empty);
      return;
    }
    for (const item of recent) {
      const row = document.createElement("div");
      row.className = "bemestar-list-row";
      const main = document.createElement("strong");
      main.textContent = format(item);
      row.append(main);
      list.append(row);
    }
  };
  renderList("bemestar-trigger-list", bemestarData.triggers, (item) => `${item.date}${item.time ? ` ${item.time}` : ""} · ${item.what || item.tag} · ${item.tag} · vontade ${item.urge}/10${item.instead ? ` · no lugar: ${item.instead}` : ""}`);
  renderList("bemestar-alcohol-list", bemestarData.alcohol, (item) => `${item.date} · ${item.doses} ${item.doses === 1 ? "dose" : "doses"} de ${item.type} · ${item.context}${item.sleepAfter ? ` · dormi: ${item.sleepAfter}` : ""}`);
  renderList("bemestar-intimacy-list", bemestarData.intimacy, (item) => `${item.date} · ${item.context} · ${item.choice} · depois: ${item.after}`);
  const alcoholSummary = byId("bemestar-alcohol-summary");
  alcoholSummary.replaceChildren();
  const alcoholSummaryText = document.createElement("p");
  alcoholSummaryText.textContent = `Total na semana: ${balance.alcoholDoses7d} ${balance.alcoholDoses7d === 1 ? "dose" : "doses"} · Dias sem álcool: ${balance.alcoholFreeDays7d} de 7${bemestarData.alcoholGoal ? ` · Meta semanal: ${bemestarData.alcoholGoal} doses` : " · Sem meta semanal definida"}`;
  alcoholSummary.append(alcoholSummaryText);
  const todayImpulsive = bemestarData.impulsiveOpens.filter((item) => item.date === today).length;
  byId("bemestar-impulsive-count").textContent = String(todayImpulsive);
  const todayRoutines = bemestarData.routines[today] || {};
  document.querySelectorAll("#bemestar [data-routine]").forEach((box) => { box.checked = todayRoutines[box.dataset.routine] === true; });
  const previousReview = byId("bemestar-previous-review");
  previousReview.replaceChildren();
  const lastReview = [...bemestarData.reviews].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  if (!lastReview) {
    const empty = document.createElement("p");
    empty.className = "bemestar-empty";
    empty.textContent = "Nenhuma revisão salva ainda.";
    previousReview.append(empty);
  } else {
    const titleStrong = document.createElement("strong");
    titleStrong.textContent = `Revisão de ${lastReview.date} · energia ${lastReview.energy}/5`;
    previousReview.append(titleStrong);
    for (const [label, value] of [["Vitórias", lastReview.wins], ["Aprendi", lastReview.learned], ["Próximo passo", lastReview.next]]) {
      if (!value) continue;
      const line = document.createElement("p");
      const labelEl = document.createElement("strong");
      labelEl.textContent = `${label}: `;
      line.append(labelEl, document.createTextNode(value));
      previousReview.append(line);
    }
  }
}
function saveBemestarCheckin(event) {
  event.preventDefault();
  const today = studyDateValue();
  const entry = {
    date: today,
    mood: Number(byId("bemestar-mood").value),
    energy: Number(byId("bemestar-energy").value),
    stress: Number(byId("bemestar-stress").value),
    sleepHours: byId("bemestar-sleep-hours").value === "" ? null : Number(byId("bemestar-sleep-hours").value),
    sleepQuality: Number(byId("bemestar-sleep-quality").value),
    note: byId("bemestar-checkin-note").value.trim()
  };
  const existing = bemestarData.checkins.findIndex((item) => item.date === today);
  if (existing >= 0) bemestarData.checkins[existing] = entry;
  else bemestarData.checkins.push(entry);
  if (saveBemestarData()) {
    byId("bemestar-checkin-status").textContent = "Check-in salvo. Obrigado por se cuidar hoje.";
    showToast("Check-in salvo.", "success");
    playFeedbackSound("calmchime");
  }
  renderBemestar();
}
function saveBemestarTrigger(event) {
  event.preventDefault();
  bemestarData.triggers.push({
    id: bemestarUid(), date: studyDateValue(), time: byId("bemestar-trigger-time").value,
    what: byId("bemestar-trigger-what").value.trim(), where: byId("bemestar-trigger-where").value.trim(),
    feeling: byId("bemestar-trigger-feeling").value.trim(), tag: byId("bemestar-trigger-tag").value,
    urge: Number(byId("bemestar-trigger-urge").value) || 0,
    wanted: byId("bemestar-trigger-wanted").value.trim(), instead: byId("bemestar-trigger-instead").value.trim()
  });
  if (saveBemestarData()) showToast("Gatilho anotado. Perceber o padrão já é um passo.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarAlcohol(event) {
  event.preventDefault();
  const goalValue = Number(byId("bemestar-alcohol-goal").value);
  if (Number.isSafeInteger(goalValue) && goalValue >= 0) bemestarData.alcoholGoal = goalValue;
  bemestarData.alcohol.push({
    id: bemestarUid(), date: byId("bemestar-alcohol-date").value || studyDateValue(),
    doses: Math.max(1, Number(byId("bemestar-alcohol-doses").value) || 1),
    type: byId("bemestar-alcohol-type").value, context: byId("bemestar-alcohol-context").value,
    sleepAfter: byId("bemestar-alcohol-sleep").value
  });
  if (saveBemestarData()) showToast("Registro salvo — só neste dispositivo.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarIntimacy(event) {
  event.preventDefault();
  bemestarData.intimacy.push({
    id: bemestarUid(), date: byId("bemestar-intimacy-date").value || studyDateValue(),
    context: byId("bemestar-intimacy-context").value, choice: byId("bemestar-intimacy-choice").value,
    after: byId("bemestar-intimacy-after").value
  });
  if (saveBemestarData()) showToast("Registro salvo — só neste dispositivo.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarReview(event) {
  event.preventDefault();
  bemestarData.reviews.push({
    id: bemestarUid(), date: studyDateValue(),
    wins: byId("bemestar-review-wins").value.trim(), learned: byId("bemestar-review-learned").value.trim(),
    next: byId("bemestar-review-next").value.trim(), energy: Number(byId("bemestar-review-energy").value)
  });
  if (saveBemestarData()) showToast("Revisão semanal salva.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarRoutine(event) {
  const box = event.target;
  const today = studyDateValue();
  if (!bemestarData.routines[today]) bemestarData.routines[today] = {};
  bemestarData.routines[today][box.dataset.routine] = box.checked;
  if (saveBemestarData()) byId("bemestar-routine-status").textContent = "Rotina de hoje salva.";
}
function bemestarRecordHealthy(activity) {
  bemestarData.healthyActivities.push({ id: bemestarUid(), date: studyDateValue(), activity, swapped: true });
  if (saveBemestarData()) {
    byId("bemestar-healthy-status").textContent = `Troquei por: ${activity}. Boa escolha.`;
    showToast(`Troquei por: ${activity}`);
  }
  renderBemestar();
}
function bemestarDeleteAll() {
  if (!window.confirm("Apagar TODOS os dados de Bem-estar deste dispositivo? Check-ins, gatilhos, álcool, momentos íntimos, rotinas e revisões serão apagados. Não há como desfazer.")) return;
  bemestarData = initialBemestarData();
  if (saveBemestarData()) showToast("Todos os dados de Bem-estar foram apagados.");
  renderBemestar();
}
function openBemestarModal(id) {
  const modal = byId(id);
  if (!modal) return;
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  modal.querySelector(".modal-close")?.focus();
}
function closeBemestarModal(id) {
  const modal = byId(id);
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
function clearBemestarTimers() {
  window.clearInterval(bemestarBreathingTimer);
  bemestarBreathingTimer = undefined;
  window.clearInterval(bemestarFocusTimer);
  bemestarFocusTimer = undefined;
  window.clearInterval(bemestarUrgeTimer);
  bemestarUrgeTimer = undefined;
  const circle = byId("bemestar-breath-circle");
  if (circle) circle.classList.remove("is-in", "is-out");
}
function closeBemestarModals() {
  clearBemestarTimers();
  for (const id of ["bemestar-breathing-modal", "bemestar-grounding-modal", "bemestar-urge-modal", "bemestar-halt-modal", "bemestar-stop-modal", "bemestar-focus-modal"]) closeBemestarModal(id);
}
const BEMESTAR_GROUNDING_STEPS = [
  "5 coisas que você consegue ver agora.",
  "4 coisas que você consegue tocar agora.",
  "3 sons que você consegue ouvir agora.",
  "2 cheiros que você consegue sentir agora.",
  "1 sabor que você consegue sentir agora — ou um gole de água."
];
function openBemestarGrounding() {
  bemestarGroundingStep = 0;
  byId("bemestar-grounding-step").textContent = BEMESTAR_GROUNDING_STEPS[0];
  byId("bemestar-grounding-next").textContent = "Próximo passo";
  openBemestarModal("bemestar-grounding-modal");
}
function advanceBemestarGrounding() {
  bemestarGroundingStep++;
  if (bemestarGroundingStep >= BEMESTAR_GROUNDING_STEPS.length) {
    byId("bemestar-grounding-step").textContent = "Você voltou ao presente. Respire uma vez, devagar, e continue no seu ritmo.";
    byId("bemestar-grounding-next").textContent = "Concluir";
    return;
  }
  byId("bemestar-grounding-step").textContent = BEMESTAR_GROUNDING_STEPS[bemestarGroundingStep];
  if (bemestarGroundingStep === BEMESTAR_GROUNDING_STEPS.length - 1) byId("bemestar-grounding-next").textContent = "Concluir";
}
function bemestarBreathingPhases() {
  return byId("bemestar-breath-pattern").value === "sigh"
    ? [{ label: "Inspire pelo nariz…", seconds: 4, growing: true }, { label: "Expire devagar pela boca…", seconds: 8, growing: false }]
    : [{ label: "Inspire…", seconds: 4, growing: true }, { label: "Segure…", seconds: 4, growing: true }, { label: "Expire…", seconds: 4, growing: false }, { label: "Segure…", seconds: 4, growing: false }];
}
function bemestarBreathingTick() {
  if (bemestarBreathingRemainingSeconds <= 0) { stopBemestarBreathing(true); return; }
  bemestarBreathingRemainingSeconds--;
  bemestarBreathingPhaseSeconds--;
  const phases = bemestarBreathingPhases();
  const phase = phases[bemestarBreathingPhaseIndex % phases.length];
  const circle = byId("bemestar-breath-circle");
  circle.classList.toggle("is-in", phase.growing);
  circle.classList.toggle("is-out", !phase.growing);
  byId("bemestar-breath-phase").textContent = `${phase.label} (${Math.max(0, bemestarBreathingPhaseSeconds)}s)`;
  const minutes = Math.floor(bemestarBreathingRemainingSeconds / 60);
  const seconds = bemestarBreathingRemainingSeconds % 60;
  byId("bemestar-breath-timer").textContent = `Restam ${minutes}:${String(seconds).padStart(2, "0")}`;
  if (bemestarBreathingPhaseSeconds <= 0) {
    bemestarBreathingPhaseIndex++;
    bemestarBreathingPhaseSeconds = phases[bemestarBreathingPhaseIndex % phases.length].seconds;
  }
}
function startBemestarBreathing() {
  window.clearInterval(bemestarBreathingTimer);
  bemestarBreathingRemainingSeconds = Number(byId("bemestar-breath-duration").value) * 60;
  bemestarBreathingPhaseIndex = 0;
  bemestarBreathingPhaseSeconds = bemestarBreathingPhases()[0].seconds;
  byId("bemestar-breath-phase").textContent = bemestarBreathingPhases()[0].label;
  bemestarBreathingTimer = window.setInterval(bemestarBreathingTick, 1000);
}
function stopBemestarBreathing(finished = false) {
  window.clearInterval(bemestarBreathingTimer);
  bemestarBreathingTimer = undefined;
  const circle = byId("bemestar-breath-circle");
  circle.classList.remove("is-in", "is-out");
  if (finished) {
    byId("bemestar-breath-phase").textContent = "Pronto. Respire no seu ritmo.";
    byId("bemestar-breath-timer").textContent = "";
    bemestarData.healthyActivities.push({ id: bemestarUid(), date: studyDateValue(), activity: "Respiração", swapped: false });
    saveBemestarData();
    renderBemestar();
    showToast("Respiração concluída. Boa.", "success");
    playFeedbackSound("calmchime");
  } else {
    byId("bemestar-breath-phase").textContent = "Pronto quando você estiver.";
    byId("bemestar-breath-timer").textContent = "";
  }
}
function openBemestarStop() {
  byId("bemestar-stop-saved").textContent = "";
  openBemestarModal("bemestar-stop-modal");
}
function saveBemestarStop() {
  const feeling = byId("bemestar-stop-feeling").value.trim();
  const next = byId("bemestar-stop-next").value.trim();
  if (!feeling && !next) { byId("bemestar-stop-saved").textContent = "Escreva uma palavra para como você está ou um passo bem pequeno."; return; }
  byId("bemestar-stop-saved").textContent = feeling && next ? `Você está ${feeling}. Próximo passo: ${next}.` : next ? `Próximo passo: ${next}.` : `Você está ${feeling}. Respire uma vez, devagar.`;
  showToast("Pausa registrada. Vá com calma.");
}
function bemestarFormatFocusTimer(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function startBemestarFocus() {
  window.clearInterval(bemestarFocusTimer);
  bemestarFocusRemainingSeconds = 25 * 60;
  bemestarFocusElapsedSeconds = 0;
  byId("bemestar-focus-timer").textContent = "25:00";
  byId("bemestar-focus-status").textContent = "Foco ligado: deixe o celular longe. 25 minutos.";
  bemestarFocusTimer = window.setInterval(() => {
    bemestarFocusRemainingSeconds--;
    bemestarFocusElapsedSeconds++;
    byId("bemestar-focus-timer").textContent = bemestarFormatFocusTimer(Math.max(0, bemestarFocusRemainingSeconds));
    if (bemestarFocusRemainingSeconds <= 0) finishBemestarFocus(true);
  }, 1000);
}
function finishBemestarFocus(completed = false) {
  window.clearInterval(bemestarFocusTimer);
  bemestarFocusTimer = undefined;
  const minutes = Math.max(0, Math.floor(bemestarFocusElapsedSeconds / 60));
  if (minutes >= 1) {
    bemestarData.focusSessions.push({ id: bemestarUid(), date: studyDateValue(), minutes, completed });
    saveBemestarData();
    renderBemestar();
    showToast(completed ? "Foco de 25 minutos concluído!" : "Tempo de foco salvo.");
  }
  byId("bemestar-focus-status").textContent = completed
    ? "Foco concluído! Faça uma pausa de 5 minutos sem celular."
    : minutes >= 1 ? `Foco encerrado com ${minutes} min salvos. Descanse um pouco.` : "Foco encerrado.";
  byId("bemestar-focus-timer").textContent = "25:00";
}
function startBemestarUrge() {
  window.clearInterval(bemestarUrgeTimer);
  bemestarUrgeRemainingSeconds = Number(byId("bemestar-urge-duration").value) * 60;
  bemestarUrgeMinute = 0;
  bemestarUrgeIntensities = [];
  byId("bemestar-urge-log").replaceChildren();
  byId("bemestar-urge-timer").textContent = `Restam ${byId("bemestar-urge-duration").value}:00 — observe a vontade como uma onda.`;
  bemestarUrgeTimer = window.setInterval(() => {
    bemestarUrgeRemainingSeconds--;
    const elapsed = Number(byId("bemestar-urge-duration").value) * 60 - bemestarUrgeRemainingSeconds;
    const minute = Math.floor(elapsed / 60);
    if (minute > bemestarUrgeMinute) {
      bemestarUrgeMinute = minute;
      byId("bemestar-urge-timer").textContent = `Minuto ${minute} — como está a intensidade agora? Registre abaixo.`;
    } else {
      byId("bemestar-urge-timer").textContent = `Restam ${bemestarFormatFocusTimer(Math.max(0, bemestarUrgeRemainingSeconds))} — a onda vai passar.`;
    }
    if (bemestarUrgeRemainingSeconds <= 0) {
      window.clearInterval(bemestarUrgeTimer);
      bemestarUrgeTimer = undefined;
      byId("bemestar-urge-timer").textContent = "Tempo concluído. Como terminou? Escolha abaixo — sem rótulo de fracasso.";
    }
  }, 1000);
}
function logBemestarUrgeIntensity() {
  const intensity = Number(byId("bemestar-urge-intensity").value);
  if (!Number.isSafeInteger(intensity) || intensity < 0 || intensity > 10) return;
  bemestarUrgeIntensities.push(intensity);
  const line = document.createElement("p");
  line.textContent = `Minuto ${bemestarUrgeMinute || 1}: intensidade ${intensity}/10`;
  byId("bemestar-urge-log").append(line);
}
function saveBemestarUrgeOutcome(event) {
  const outcome = event.target.dataset.urgeOutcome;
  if (!outcome) return;
  bemestarData.urges.push({ id: bemestarUid(), date: studyDateValue(), outcome, intensities: [...bemestarUrgeIntensities] });
  window.clearInterval(bemestarUrgeTimer);
  bemestarUrgeTimer = undefined;
  if (saveBemestarData()) showToast(outcome === "acted" ? "Anotado, sem julgamento. O próximo momento é outro." : "Anotado. A onda passou.");
  closeBemestarModal("bemestar-urge-modal");
  renderBemestar();
}
function tickBemestarStudyBreak() {
  if (!studyTimerActive) return;
  bemestarStudyElapsedSeconds++;
  if (bemestarStudyElapsedSeconds === 1800 && currentSection === "estudos" && !bemestarBreakDismissed) {
    byId("bemestar-study-break").classList.remove("hidden");
    showToast("Você já estuda há 30 minutos — que tal uma pausa curta?");
  }
}

async function ensureCarCloudVehicle() {
  if (!cloudUser) return null;
  const vehicle = await window.supabaseApp.saveVehicle({
    id: carData.vehicle.id, ownerId: cloudUser.id, model: fixedVehicle.model, plate: fixedVehicle.plate,
    monthlyBudgetCents: carData.monthlyBudgetCents, expenseTypes: carData.expenseTypes
  });
  carData.vehicle.id = vehicle.id;
  return vehicle.id;
}

async function persistCarCloudSettings() {
  if (!cloudUser) return;
  await ensureCarCloudVehicle();
}

async function setCarUser(user) {
  const guestData = !carCloudUserId && user ? JSON.parse(JSON.stringify(carData)) : null;
  carCloudUserId = user?.id || null;
  const accountStorageKey = user ? `${carStorageBaseKey}:${user.id}` : carStorageBaseKey;
  let hasAccountData = false;
  if (user) {
    try { hasAccountData = localStorage.getItem(accountStorageKey) !== null; }
    catch (error) { console.warn("Não foi possível verificar os dados locais do veículo.", error); }
  }
  carStorageKey = accountStorageKey;
  carData = loadCarData(carStorageKey);
  if (!user) { setCarSyncStatus("Seus dados ficam salvos neste dispositivo."); renderCarSystem(); return; }
  setCarSyncStatus("Sincronizando dados do veículo…");
  try {
    const cloud = await window.supabaseApp.loadVehicleManagement(user.id);
    const deletedRecordIds = new Set(cloud.deletedRecordIds || []);
    const localRecords = [
      ...carData.records.filter((record) => record.syncPending === true
        && record.syncPendingVersion === CAR_RECORD_SYNC_VERSION
        && !deletedRecordIds.has(record.id)),
      ...(guestData?.records || [])
        .filter((record) => !deletedRecordIds.has(record.id))
        .map((record) => ({ ...record, syncPending: true, syncPendingVersion: CAR_RECORD_SYNC_VERSION }))
    ];
    if (cloud.vehicle) {
      carData.vehicle = { ...fixedVehicle, id: cloud.vehicle.id };
      carData.monthlyBudgetCents = hasAccountData
        ? carData.monthlyBudgetCents
        : Number(cloud.vehicle.monthly_budget_cents || guestData?.monthlyBudgetCents || 0);
      carData.expenseTypes = [...new Map([
        ...(cloud.vehicle.expense_types || []), ...carData.expenseTypes, ...(guestData?.expenseTypes || [])
      ].filter((name) => typeof name === "string" && name.trim()).map((name) => [name.trim().toLocaleLowerCase("pt-BR"), name.trim()])).values()];
    } else {
      carData.vehicle = { ...fixedVehicle };
      carData.monthlyBudgetCents = carData.monthlyBudgetCents || guestData?.monthlyBudgetCents || 0;
      carData.expenseTypes = [...new Map([...carData.expenseTypes, ...(guestData?.expenseTypes || [])]
        .map((name) => [name.trim().toLocaleLowerCase("pt-BR"), name.trim()])).values()];
    }
    const cloudRecords = cloud.records.map((record) => ({
      id: record.id, type: record.record_type, expenseCategory: record.expense_category || carRecordLabel(record.record_type),
      description: record.description, amountCents: Number(record.amount_cents), date: record.due_date,
      status: record.status, financeTransactionId: record.finance_transaction_id || null, sentToFinance: carRecordFinanceLinkIsActive(record)
    }));
    const recordsById = new Map(cloudRecords.map((record) => [record.id, record]));
    const pendingRecords = [];
    for (const record of localRecords) {
      if (recordsById.has(record.id)) continue;
      record.syncPending = true;
      record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
      recordsById.set(record.id, record);
      pendingRecords.push(record);
    }
    carData.records = [...recordsById.values()];
    await ensureCarCloudVehicle();
    for (const record of pendingRecords) {
      await window.supabaseApp.upsertVehicleRecord({
        id: record.id, ownerId: user.id, vehicleId: carData.vehicle.id, type: record.type,
        expenseCategory: record.expenseCategory || carRecordLabel(record.type), description: record.description,
        amountCents: record.amountCents, date: record.date, status: record.status,
        financeTransactionId: record.financeTransactionId
      });
      delete record.syncPending;
      delete record.syncPendingVersion;
    }
    saveCarData(); setCarSyncStatus("Dados do veículo sincronizados com sua conta."); renderCarSystem();
  } catch (error) {
    console.error("Não foi possível carregar/sincronizar os dados do veículo.", error);
    saveCarData();
    renderCarSystem();
    setCarSyncStatus("Não foi possível sincronizar. Confira a migração do Supabase e tente novamente.", true);
    showToast("Meu Carro não sincronizou. Confira a migração do Supabase e tente novamente.");
  }
}

async function refreshCarFromCloud(ownerId) {
  const cloud = await window.supabaseApp.loadVehicleManagement(ownerId);
  if (cloudUser?.id !== ownerId || carCloudUserId !== ownerId || !cloud.vehicle) return;
  const deletedRecordIds = new Set(cloud.deletedRecordIds || []);
  const pendingRecords = carData.records.filter((record) => record.syncPending === true
    && record.syncPendingVersion === CAR_RECORD_SYNC_VERSION
    && !deletedRecordIds.has(record.id));
  carData.vehicle = { ...fixedVehicle, id: cloud.vehicle.id };
  carData.monthlyBudgetCents = Number(cloud.vehicle.monthly_budget_cents || 0);
  if (Array.isArray(cloud.vehicle.expense_types)) carData.expenseTypes = cloud.vehicle.expense_types;
  const recordsById = new Map(cloud.records.map((record) => [record.id, ({
    id: record.id,
    type: record.record_type,
    expenseCategory: record.expense_category || carRecordLabel(record.record_type),
    description: record.description,
    amountCents: Number(record.amount_cents),
    date: record.due_date,
    status: record.status,
    financeTransactionId: record.finance_transaction_id || null,
    sentToFinance: carRecordFinanceLinkIsActive(record)
  })]));
  for (const record of pendingRecords) if (!recordsById.has(record.id)) recordsById.set(record.id, record);
  carData.records = [...recordsById.values()];
  saveCarData();
  setCarSyncStatus("Dados do veículo sincronizados com sua conta.");
  renderCarSystem();
}


byId("car-show-dashboard").addEventListener("click", () => showCarView("dashboard"));
byId("car-show-settings").addEventListener("click", () => showCarView("settings"));
byId("car-retry-sync").addEventListener("click", () => { if (cloudUser) setCarUser(cloudUser); });
byId("car-budget-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const amountCents = Math.round(Number(byId("car-budget-amount").value || 0) * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) { showToast("Informe uma cota mensal válida."); return; }
  carData.monthlyBudgetCents = amountCents;
  if (!saveCarData()) return;
  try {
    await persistCarCloudSettings();
    setCarSyncStatus(cloudUser ? "Dados do veículo sincronizados com sua conta." : "Cota mensal salva neste dispositivo.");
    showToast(cloudUser ? "Cota mensal salva e sincronizada." : "Cota mensal salva neste dispositivo.");
  } catch (error) {
    console.error("Não foi possível sincronizar a cota do veículo.", error);
    setCarSyncStatus("Cota salva neste dispositivo, mas não sincronizada.", true);
    showToast("Cota salva neste dispositivo, mas não sincronizada. Tente novamente.");
  }
  renderCarSystem();
});
byId("car-type-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = byId("car-type-name").value.trim();
  if (!name) return;
  if (carData.expenseTypes.some((type) => type.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) { showToast("Este tipo de gasto já existe."); return; }
  carData.expenseTypes.push(name);
  if (!saveCarData()) return;
  event.currentTarget.reset();
  try {
    await persistCarCloudSettings();
    setCarSyncStatus(cloudUser ? "Dados do veículo sincronizados com sua conta." : "Seus dados ficam salvos neste dispositivo.");
    showToast(cloudUser ? "Tipo de gasto adicionado e sincronizado." : "Tipo adicionado neste dispositivo.");
  } catch (error) {
    console.error("Não foi possível sincronizar o tipo de gasto.", error);
    setCarSyncStatus("Tipo salvo neste dispositivo, mas não sincronizado.", true);
    showToast("Tipo salvo neste dispositivo, mas não sincronizado. Tente novamente.");
  }
  renderCarSystem();
});

byId("car-record-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const amountCents = Math.round(Number(byId("car-record-amount").value) * 100);
  const description = byId("car-record-description").value.trim(); const date = byId("car-record-date").value;
  if (!date || !Number.isSafeInteger(amountCents) || amountCents < 1) { showToast("Informe valor e data."); return; }
  const isEditing = activeCarRecordId !== null;
  const record = isEditing
    ? carData.records.find((item) => item.id === activeCarRecordId)
    : { id: createFinanceItemId(), sentToFinance: false };
  if (!record) {
    resetCarRecordForm();
    showToast("Este registro não está mais disponível para edição.");
    return;
  }
  Object.assign(record, {
    type: byId("car-record-type").value,
    expenseCategory: byId("car-record-category").value,
    description: description || null,
    amountCents,
    date,
    status: byId("car-record-status").value
  });
  if (!isEditing) carData.records.push(record);
  saveCarData();
  // Desabilita o envio enquanto a sincronização está em voo: sem duplo
  // submit e sem uma segunda chamada criando outro lançamento financeiro.
  const submitButton = byId("car-record-submit");
  submitButton.disabled = true;
  let syncFailed = false;
  let financeSyncFailed = false;
  try {
    await syncCarRecordFinance(record, byId("car-send-finance").checked);
  } catch (error) {
    syncFailed = true;
    financeSyncFailed = true;
    console.error("Não foi possível sincronizar o lançamento vinculado em Finanças.", error);
  }
  if (cloudUser) {
    try {
      const vehicleId = await ensureCarCloudVehicle();
      await window.supabaseApp.upsertVehicleRecord({
        id: record.id, ownerId: cloudUser.id, vehicleId, type: record.type, expenseCategory: record.expenseCategory,
        description: record.description, amountCents: record.amountCents, date: record.date, status: record.status,
        financeTransactionId: record.financeTransactionId
      });
      delete record.syncPending;
      delete record.syncPendingVersion;
    } catch (error) {
      syncFailed = true;
      record.syncPending = true;
      record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
      console.error("Não foi possível sincronizar o registro do veículo.", error);
    }
  }
  saveCarData();
  submitButton.disabled = false;
  if (financeSyncFailed) {
    // Falha só em Finanças: não limpa o formulário nem activeCarRecordId.
    // O registro continua em edição, então a nova tentativa atualiza o
    // mesmo registro (e o mesmo lançamento, pela chave de idempotência)
    // em vez de criar um segundo registro.
    renderCarSystem();
    byId("car-record-category").value = record.expenseCategory;
    setCarSyncStatus("Registro salvo, mas o lançamento em Finanças não foi sincronizado.", true);
    showToast("Registro salvo, mas o lançamento em Finanças não foi sincronizado. Confira a conexão e tente novamente.", "warning");
    return;
  }
  resetCarRecordForm();
  renderCarSystem();
  if (syncFailed) {
    setCarSyncStatus("Registro salvo, mas uma alteração não foi sincronizada.", true);
    showToast("Registro salvo, mas uma alteração não foi sincronizada. Confira a conexão e tente novamente.", "warning");
    playFeedbackSound("tap");
  } else {
    if (cloudUser) setCarSyncStatus("Dados do veículo sincronizados com sua conta.");
    showToast(isEditing ? "Registro atualizado." : record.sentToFinance ? "Registro salvo e enviado para Finanças." : cloudUser ? "Registro do veículo salvo e sincronizado." : "Registro do veículo salvo neste dispositivo.", "success");
    playFeedbackSound("tap");
  }
});
byId("car-record-cancel-edit").addEventListener("click", resetCarRecordForm);
byId("car-records-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-car-record-action]");
  if (!button) return;
  if (button.dataset.carRecordAction === "edit") editCarRecord(button.dataset.carRecordId);
  else if (button.dataset.carRecordAction === "delete") void deleteCarRecord(button.dataset.carRecordId);
});

byId("account-button").addEventListener("click", handleAccountClick);
byId("close-auth").addEventListener("click", closeAuthModal);
byId("auth-modal").addEventListener("click", (event) => { if (event.target === byId("auth-modal")) closeAuthModal(); });
byId("auth-mode-toggle").addEventListener("click", () => setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in"));
byId("auth-form").addEventListener("submit", handleAuthSubmit);
byId("study-subject-filter").addEventListener("change", updateSelectedQuestionCount);
byId("start-study-practice").addEventListener("click", startAdminPractice);
byId("open-study-help").addEventListener("click", openStudyHelp);
byId("close-study-help").addEventListener("click", closeStudyHelp);
byId("study-help-done").addEventListener("click", closeStudyHelp);
byId("study-help-modal").addEventListener("click", (event) => { if (event.target === byId("study-help-modal")) closeStudyHelp(); });
byId("close-study-question").addEventListener("click", closeStudyQuestion);
byId("study-question-submit").addEventListener("click", submitStudyAnswer);
byId("study-reminder-toggle").addEventListener("click", toggleStudyReminders);
byId("study-reminder-settings-toggle").addEventListener("click", toggleStudyReminderSettings);
byId("study-reminder-settings-form").addEventListener("input", () => { studyReminderSettingsDirty = true; });
byId("study-reminder-settings-form").addEventListener("submit", saveStudyReminderSettings);
byId("study-reminder-settings-test").addEventListener("click", testStudyReminderNotification);
byId("study-reminder-settings-delete").addEventListener("click", deleteStudyReminderSettings);
byId("notification-reminder-list").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.configureStudyReminder) openNotificationReminderSettings("study");
  else if (button.dataset.addNotificationRule) openNotificationRuleDialog(button.dataset.addNotificationRule);
  else if (button.dataset.editNotificationRule) {
    const rule = notificationReminderRules.find((item) => item.id === button.dataset.editNotificationRule);
    if (rule) openNotificationRuleDialog(rule.system_key, rule);
  } else if (button.dataset.deleteNotificationRule) {
    void deleteNotificationReminderRule(button.dataset.deleteNotificationRule);
  }
});
byId("notification-rule-form").addEventListener("submit", saveNotificationReminderRule);
byId("notification-rule-condition").addEventListener("change", updateNotificationRuleConditionFields);
byId("notification-rule-cancel").addEventListener("click", () => byId("notification-rule-dialog").close());
byId("study-answer-key").addEventListener("click", revealStudyAnswer);
byId("study-next-question").addEventListener("click", advanceStudyQuestion);
byId("start-study-challenge").addEventListener("click", startStudyChallenge);
byId("start-study-flashcards").addEventListener("click", openStudyFlashcards);
byId("close-study-badge").addEventListener("click", closeStudyBadgeCelebration);
byId("study-badge-done").addEventListener("click", closeStudyBadgeCelebration);
byId("study-badge-modal").addEventListener("click", (event) => { if (event.target === byId("study-badge-modal")) closeStudyBadgeCelebration(); });
byId("close-study-flashcard").addEventListener("click", closeStudyFlashcards);
byId("study-flashcard-flip").addEventListener("click", flipStudyFlashcard);
byId("study-flashcard-next").addEventListener("click", loadNextStudyFlashcard);
byId("study-flashcard-modal").addEventListener("click", (event) => { if (event.target === byId("study-flashcard-modal")) closeStudyFlashcards(); });
byId("study-question-modal").addEventListener("click", (event) => { if (event.target === byId("study-question-modal")) closeStudyQuestion(); });
byId("open-my-studies").addEventListener("click", () => showSection("estudos"));
byId("open-finances").addEventListener("click", () => showSection("financas"));
byId("open-car-system").addEventListener("click", () => showSection("carro"));
byId("open-bemestar").addEventListener("click", () => showSection("bemestar"));
byId("open-tribunal").addEventListener("click", () => showSection("tribunal"));
// Fase 5 — mapa do jogo e check-in rápido (um toque, sem obrigação).
byId("game-play-now").addEventListener("click", () => { showSection("estudos"); startAdminPractice(); });
byId("morning-preview-play").addEventListener("click", () => { playFeedbackSound("morning"); });
byId("game-quick-checkin-open").addEventListener("click", openQuickCheckin);
byId("quick-checkin-close").addEventListener("click", closeQuickCheckin);
byId("quick-checkin-skip").addEventListener("click", closeQuickCheckin);
byId("quick-checkin-save").addEventListener("click", saveQuickCheckin);
byId("quick-checkin-modal").addEventListener("click", (event) => { if (event.target === byId("quick-checkin-modal")) closeQuickCheckin(); });
document.querySelectorAll("#quick-checkin-moods .quick-checkin-option").forEach((button) => button.addEventListener("click", () => {
  quickCheckinSelection.mood = Number(button.dataset.mood);
  document.querySelectorAll("#quick-checkin-moods .quick-checkin-option").forEach((item) => item.classList.toggle("selected", item === button));
}));
document.querySelectorAll("#quick-checkin-triggers .quick-checkin-option").forEach((button) => button.addEventListener("click", () => {
  quickCheckinSelection.trigger = quickCheckinSelection.trigger === button.dataset.trigger ? null : button.dataset.trigger;
  document.querySelectorAll("#quick-checkin-triggers .quick-checkin-option").forEach((item) => item.classList.toggle("selected", item.dataset.trigger === quickCheckinSelection.trigger));
}));
document.querySelectorAll("#quick-checkin-alcohol .quick-checkin-option").forEach((button) => button.addEventListener("click", () => {
  quickCheckinSelection.alcohol = button.dataset.alcohol;
  document.querySelectorAll("#quick-checkin-alcohol .quick-checkin-option").forEach((item) => item.classList.toggle("selected", item === button));
}));
byId("finance-back-to-central").addEventListener("click", () => showSection("central"));
byId("car-back-to-central").addEventListener("click", () => showSection("central"));
byId("bemestar-back-to-central").addEventListener("click", () => showSection("central"));
byId("tribunal-back-to-central").addEventListener("click", () => showSection("central"));
byId("tribunal-ask-form").addEventListener("submit", submitTribunalAsk);
byId("tribunal-case-form").addEventListener("submit", submitTribunalCase);
byId("tribunal-diary-form").addEventListener("submit", submitTribunalDiary);
byId("tribunal-report-form").addEventListener("submit", submitTribunalReport);
for (const chip of document.querySelectorAll(".tribunal-report-chip")) chip.addEventListener("click", tribunalReportOutcomeChip);
byId("tribunal-rpg-report-button").addEventListener("click", () => {
  byId("tribunal-report-form").scrollIntoView({ behavior: "smooth", block: "start" });
  byId("tribunal-report-type").focus();
});
byId("tribunal-rpg-case-button").addEventListener("click", () => {
  byId("tribunal-case-form").scrollIntoView({ behavior: "smooth", block: "start" });
  byId("tribunal-case-description").focus();
});
byId("tribunal-battle-start").addEventListener("click", tribunalBattleStartClick);
byId("tribunal-battle-move-calma").addEventListener("click", () => tribunalBattleMoveClick("calma"));
byId("tribunal-battle-move-lei").addEventListener("click", () => tribunalBattleMoveClick("lei"));
byId("tribunal-battle-move-anjo").addEventListener("click", () => tribunalBattleMoveClick("anjo"));
byId("tribunal-battle-item-escudo").addEventListener("click", () => tribunalBattleItemClick("escudo"));
byId("tribunal-battle-item-pocao").addEventListener("click", () => tribunalBattleItemClick("pocao"));
byId("tribunal-battle-buy-escudo").addEventListener("click", () => tribunalBattleBuyClick("escudo"));
byId("tribunal-battle-buy-pocao").addEventListener("click", () => tribunalBattleBuyClick("pocao"));
byId("tribunal-diary-search-button").addEventListener("click", () => {
  tribunalDiarySearchQuery = byId("tribunal-diary-search").value.trim();
  renderTribunal();
});
byId("tribunal-advogados").addEventListener("click", showTribunalAdvogados);
byId("tribunal-duel-devil").addEventListener("click", () => tribunalDuelTapPersona("diabo"));
byId("tribunal-duel-angel").addEventListener("click", () => tribunalDuelTapPersona("anjo"));
byId("tribunal-duel-choose-angel").addEventListener("click", () => tribunalDuelChoosePersona("anjo"));
byId("tribunal-duel-choose-devil").addEventListener("click", () => tribunalDuelChoosePersona("diabo"));
byId("tribunal-breach-form").addEventListener("submit", submitTribunalBreach);
byId("tribunal-appeal-form").addEventListener("submit", submitTribunalAppeal);
byId("tribunal-hearing-form").addEventListener("submit", submitTribunalHearing);
byId("tribunal-law-change-form").addEventListener("submit", submitTribunalLawChange);
byId("tribunal-apply-pending").addEventListener("click", applyTribunalPendingChanges);
byId("tribunal-sync-now").addEventListener("click", () => tribunalSyncNow({ manual: true }));
byId("bemestar-checkin-form").addEventListener("submit", saveBemestarCheckin);
byId("bemestar-trigger-form").addEventListener("submit", saveBemestarTrigger);
byId("bemestar-alcohol-form").addEventListener("submit", saveBemestarAlcohol);
byId("bemestar-intimacy-form").addEventListener("submit", saveBemestarIntimacy);
byId("bemestar-review-form").addEventListener("submit", saveBemestarReview);
byId("bemestar-delete-all").addEventListener("click", bemestarDeleteAll);
byId("bemestar-charts-toggle").addEventListener("click", toggleBemestarCharts);
byId("bemestar-motivation-next").addEventListener("click", nextBemestarMotivation);
byId("bemestar-daily-tasks-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-task-id]");
  if (button) toggleBemestarDailyTask(button.dataset.taskId);
});
byId("bemestar-impulsive-add").addEventListener("click", () => {
  bemestarData.impulsiveOpens.push({ id: bemestarUid(), date: studyDateValue(), at: new Date().toISOString() });
  saveBemestarData();
  renderBemestar();
});
byId("bemestar-healthy-menu").addEventListener("click", (event) => {
  const button = event.target.closest("[data-healthy]");
  if (button) bemestarRecordHealthy(button.dataset.healthy);
});
document.querySelectorAll("#bemestar [data-routine]").forEach((box) => box.addEventListener("change", saveBemestarRoutine));
byId("bemestar-open-breathing").addEventListener("click", () => openBemestarModal("bemestar-breathing-modal"));
byId("bemestar-close-breathing").addEventListener("click", () => { stopBemestarBreathing(); closeBemestarModal("bemestar-breathing-modal"); });
byId("bemestar-breathing-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-breathing-modal")) { stopBemestarBreathing(); closeBemestarModal("bemestar-breathing-modal"); } });
byId("bemestar-breath-start").addEventListener("click", startBemestarBreathing);
byId("bemestar-breath-stop").addEventListener("click", () => stopBemestarBreathing());
byId("bemestar-open-grounding").addEventListener("click", openBemestarGrounding);
byId("bemestar-close-grounding").addEventListener("click", () => closeBemestarModal("bemestar-grounding-modal"));
byId("bemestar-grounding-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-grounding-modal")) closeBemestarModal("bemestar-grounding-modal"); });
byId("bemestar-grounding-next").addEventListener("click", () => {
  if (bemestarGroundingStep >= BEMESTAR_GROUNDING_STEPS.length) { closeBemestarModal("bemestar-grounding-modal"); return; }
  advanceBemestarGrounding();
});
byId("bemestar-grounding-restart").addEventListener("click", openBemestarGrounding);
byId("bemestar-open-urge").addEventListener("click", () => openBemestarModal("bemestar-urge-modal"));
byId("bemestar-close-urge").addEventListener("click", () => { window.clearInterval(bemestarUrgeTimer); bemestarUrgeTimer = undefined; closeBemestarModal("bemestar-urge-modal"); });
byId("bemestar-urge-modal").addEventListener("click", (event) => {
  if (event.target === byId("bemestar-urge-modal")) { window.clearInterval(bemestarUrgeTimer); bemestarUrgeTimer = undefined; closeBemestarModal("bemestar-urge-modal"); }
  if (event.target.closest("[data-urge-outcome]")) saveBemestarUrgeOutcome(event);
});
byId("bemestar-urge-start").addEventListener("click", startBemestarUrge);
byId("bemestar-urge-log").addEventListener("click", logBemestarUrgeIntensity);
byId("bemestar-open-halt").addEventListener("click", () => openBemestarModal("bemestar-halt-modal"));
byId("bemestar-close-halt").addEventListener("click", () => closeBemestarModal("bemestar-halt-modal"));
byId("bemestar-halt-modal").addEventListener("click", (event) => {
  if (event.target === byId("bemestar-halt-modal")) { closeBemestarModal("bemestar-halt-modal"); return; }
  const button = event.target.closest("[data-halt]");
  if (button) { byId("bemestar-halt-status").textContent = `Cuidado com ${button.dataset.halt}: feito. Respire antes do próximo passo.`; showToast("HALT: um passo de cada vez."); }
});
byId("bemestar-open-stop").addEventListener("click", openBemestarStop);
byId("bemestar-close-stop").addEventListener("click", () => closeBemestarModal("bemestar-stop-modal"));
byId("bemestar-stop-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-stop-modal")) closeBemestarModal("bemestar-stop-modal"); });
byId("bemestar-stop-save").addEventListener("click", saveBemestarStop);
byId("bemestar-open-focus").addEventListener("click", () => openBemestarModal("bemestar-focus-modal"));
byId("bemestar-close-focus").addEventListener("click", () => { finishBemestarFocus(false); closeBemestarModal("bemestar-focus-modal"); });
byId("bemestar-focus-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-focus-modal")) { finishBemestarFocus(false); closeBemestarModal("bemestar-focus-modal"); } });
byId("bemestar-focus-start").addEventListener("click", startBemestarFocus);
byId("bemestar-focus-stop").addEventListener("click", () => finishBemestarFocus(false));
byId("bemestar-study-break-dismiss").addEventListener("click", () => { bemestarBreakDismissed = true; byId("bemestar-study-break").classList.add("hidden"); });
byId("bemestar-study-break-pause").addEventListener("click", () => { bemestarBreakDismissed = true; byId("bemestar-study-break").classList.add("hidden"); showSection("bemestar"); openBemestarStop(); });
document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  showSection(link.hash.replace("#", "") || "central");
}));
window.addEventListener("hashchange", () => {
  const section = window.location.hash.replace("#", "") || "central";
  if (section !== currentSection) showSection(section);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!byId("study-help-modal").classList.contains("hidden")) closeStudyHelp();
  if (!byId("study-badge-modal").classList.contains("hidden")) closeStudyBadgeCelebration();
  closeStudyFlashcards();
  closeStudyQuestion(); closeAuthModal(); closeBemestarModals();
});
byId("personal-finance-date").value = localDateInputValue();
byId("personal-finance-due-date").value = "";
byId("personal-finance-month").value = localDateInputValue().slice(0, 7);
window.financeApp = { setUser: setPersonalFinanceUser };
try { setFinanceDarkTheme(localStorage.getItem("meus-estudos-financas-tema-v1") === "dark"); } catch (error) { setFinanceDarkTheme(false); }
savePersonalFinanceAccounts(); savePersonalFinanceCategories(); savePersonalFinanceTransactions();
renderFinanceTransactionTypeFields(); renderFinanceSettings(); renderPersonalFinance();
byId("car-record-date").value = localDateInputValue(); renderCarSystem(); renderBemestar();
populateStudySubjects(); renderStudy(); setAccountButton();
updateCentralFinanceSummary();
applyFeedbackSoundPreference();
byId("sound-toggle").addEventListener("click", () => {
  const enabled = setFeedbackSoundEnabled(!feedbackSoundOn);
  showToast(enabled ? "Sons de feedback ativados." : "Sons de feedback desativados.", "info");
  if (enabled) playFeedbackSound("tap");
});
// iOS/Safari só permite áudio depois de um gesto do usuário: cria (ou retoma)
// o AudioContext na primeira interação, para o primeiro som não se perder.
["pointerdown", "keydown"].forEach((eventName) => window.addEventListener(eventName, () => { if (feedbackSoundOn) getFeedbackAudioContext(); }, { once: true }));
startBrasiliaClock();
setupAppInstallation();
registerAppServiceWorker();
window.addEventListener("offline", () => { setRealtimeStatusDisplay("offline", "Sem conexão com a internet"); tribunalSyncSetStatus("offline"); });
window.addEventListener("online", () => {
  if (cloudUser) { startRealtimeSync(cloudUser.id); tribunalSyncNow(); }
  else setRealtimeStatusDisplay("local", "Somente neste dispositivo");
});
document.addEventListener("visibilitychange", () => {
  syncStudyTimerState();
  if (document.visibilityState === "visible") { recordActiveSystemReminderActivity(); recordAppActivity(); }
});
window.addEventListener("focus", recordActiveSystemReminderActivity);
window.addEventListener("focus", recordAppActivity);
// Fase 8: registra a abertura e, com o app aberto, renova o registro no
// máximo a cada 15 minutos (o envio ao Supabase já é limitado dentro de
// recordAppActivity). Sem login, só o registro local é atualizado.
recordAppActivity();
window.setInterval(() => { if (document.visibilityState === "visible") recordAppActivity(); }, ACTIVITY_HEARTBEAT_REMOTE_MIN_MS);
window.addEventListener("pagehide", stopStudyTimer);
window.addEventListener("pagehide", tribunalSyncFlush);
initializeSupabase().then(() => {
  syncStudyTimerState();
  const systemReminder = new URLSearchParams(window.location.search).get("systemReminder");
  if (systemReminder === "finance") {
    showSection("financas");
    window.history.replaceState(null, "", `${window.location.pathname}#financas`);
  } else if (systemReminder === "vehicle") {
    showSection("carro");
    window.history.replaceState(null, "", `${window.location.pathname}#carro`);
  } else if (window.location.hash) {
    showSection(window.location.hash.replace("#", "") || "central");
  }
  if (!new URLSearchParams(window.location.search).has("studyReminder")) return;
  window.history.replaceState(null, "", `${window.location.pathname}#estudos`);
  showSection("estudos");
  startAdminPractice();
});
