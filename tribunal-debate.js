/* Debate informativo do Tribunal. Isolado das leis, votos e decisões. */
(() => {
  "use strict";

  const DEBATE_ID = "debate-revisao-regras-em-teste-20261225";
  const INITIAL_MESSAGE_ID = "debate-revisao-regras-em-teste-leon-20261225";
  const INITIAL_MESSAGE = {
    id: INITIAL_MESSAGE_ID,
    author: "leon",
    kind: "initial",
    text: "Malaca, queria propor uma revisão das regras que estão em teste por um prazo definido — por exemplo, 14 dias — com metas pequenas, um registro simples dos obstáculos e uma revisão ao fim do período, sem punição automática por não cumprir. A ideia é reduzir a sobrecarga e ajustar as regras ao cotidiano, sem presumir que isso tenha efeito clínico. Como podemos fechar brechas sem deixar o sistema rígido demais?",
    createdAt: "2026-12-25T18:00:00.000Z"
  };
  const AUTHORS = new Set(["leon", "malaca-manual", "maviael-manual"]);
  let mergeUploadPending = false;

  function cleanDebates(input) {
    const debates = Array.isArray(input) ? input.filter((item) => item && typeof item === "object" && typeof item.id === "string" && item.id.trim()).map((item) => ({
      id: item.id.slice(0, 80),
      title: typeof item.title === "string" && item.title.trim() ? item.title.trim().slice(0, 120) : "Debate",
      status: "aberto",
      messages: Array.isArray(item.messages) ? item.messages.filter((message) => message && typeof message === "object" && typeof message.id === "string" && AUTHORS.has(message.author) && typeof message.text === "string" && message.text.trim()).slice(-100).map((message) => ({
        id: message.id.slice(0, 100),
        author: message.author,
        kind: message.id === INITIAL_MESSAGE_ID ? "initial" : "manual",
        text: message.text.trim().slice(0, 2000),
        createdAt: typeof message.createdAt === "string" ? message.createdAt.slice(0, 30) : ""
      })) : []
    })) : [];
    let initial = debates.find((debate) => debate.id === DEBATE_ID);
    if (!initial) {
      initial = { id: DEBATE_ID, title: "Revisar regras em teste sem sobrecarregar", status: "aberto", messages: [] };
      debates.unshift(initial);
    }
    if (!initial.messages.some((message) => message.id === INITIAL_MESSAGE_ID)) initial.messages.unshift({ ...INITIAL_MESSAGE });
    return debates;
  }

  function hasRealDebateMessages(data) {
    return Array.isArray(data?.debates) && data.debates.some((debate) => Array.isArray(debate?.messages) && debate.messages.some((message) =>
      message && typeof message === "object" && message.id !== INITIAL_MESSAGE_ID && typeof message.text === "string" && message.text.trim()
    ));
  }

  function mergeDebateMessages(remoteData, localData) {
    if (!remoteData || typeof remoteData !== "object" || !localData || typeof localData !== "object") return { data: remoteData, changed: false };
    const remoteDebates = cleanDebates(remoteData.debates).map((debate) => ({ ...debate, messages: [...debate.messages] }));
    const localDebates = Array.isArray(localData.debates) ? localData.debates : [];
    let changed = false;
    for (const localDebate of localDebates) {
      if (!localDebate || typeof localDebate.id !== "string" || !Array.isArray(localDebate.messages)) continue;
      const messages = localDebate.messages.filter((message) => message && typeof message === "object" && message.id !== INITIAL_MESSAGE_ID && typeof message.id === "string" && typeof message.text === "string" && message.text.trim());
      if (!messages.length) continue;
      let target = remoteDebates.find((debate) => debate.id === localDebate.id);
      if (!target) {
        target = { id: localDebate.id, title: typeof localDebate.title === "string" ? localDebate.title : "Debate", status: "aberto", messages: [] };
        remoteDebates.push(target);
      }
      const ids = new Set(target.messages.map((message) => message.id));
      for (const message of messages) {
        if (ids.has(message.id)) continue;
        target.messages.push({ ...message });
        ids.add(message.id);
        changed = true;
      }
      target.messages = target.messages.slice(-100);
    }
    return { data: changed ? { ...remoteData, debates: remoteDebates } : remoteData, changed };
  }

  // Retain debate data through the app's existing schema normalizer.
  const baseNormalize = normalizeTribunalData;
  normalizeTribunalData = function tribunalDebateNormalize(value) {
    const normalized = baseNormalize(value);
    normalized.debates = cleanDebates(value && typeof value === "object" ? value.debates : null);
    return normalized;
  };

  // app.js normalizes localStorage before this small extension loads. Read
  // only its debate field back, then persist the enriched shape without
  // changing updatedAt or scheduling an upload for the automatic seed.
  let savedDebates = null;
  try {
    const stored = localStorage.getItem(TRIBUNAL_STORAGE_KEY);
    if (stored) savedDebates = JSON.parse(stored)?.debates ?? null;
  } catch { /* corrupt/old local storage is handled by app.js */ }
  tribunalData = normalizeTribunalData({ ...tribunalData, debates: savedDebates });
  persistTribunalData();

  // Mutating this shared list lets the app's existing generic tab handler
  // navigate to the isolated page.
  if (Array.isArray(TRIBUNAL_PAGES) && !TRIBUNAL_PAGES.includes("debate")) TRIBUNAL_PAGES.push("debate");

  const baseHasContent = tribunalSyncStateHasContent;
  tribunalSyncStateHasContent = function tribunalDebateHasContent(data) {
    return baseHasContent(data) || hasRealDebateMessages(data);
  };

  const baseResolveSync = tribunalResolveSync;
  tribunalResolveSync = function tribunalDebateResolveSync(local, remote, options) {
    const decision = baseResolveSync(local, remote, options);
    if (decision?.action !== "use-remote" || !remote) return decision;
    const merged = mergeDebateMessages(decision.data, local?.data);
    if (!merged.changed) return decision;
    mergeUploadPending = true;
    return { ...decision, data: merged.data };
  };

  const baseSyncNow = tribunalSyncNow;
  tribunalSyncNow = async function tribunalDebateSyncNow(options) {
    mergeUploadPending = false;
    const result = await baseSyncNow(options);
    if (result && mergeUploadPending) {
      mergeUploadPending = false;
      // saveTribunalData timestamps/persists the merged state and uses the
      // existing debounced upload path. No write occurs for the seed alone.
      saveTribunalData();
    }
    return result;
  };

  function renderDebates() {
    const list = document.getElementById("tribunal-debates-list");
    if (!list) return;
    list.replaceChildren();
    for (const debate of cleanDebates(tribunalData.debates)) {
      const card = document.createElement("article");
      card.className = "tribunal-debate-topic";
      const heading = document.createElement("h4");
      heading.textContent = debate.title;
      card.append(heading);
      for (const message of debate.messages) {
        const entry = document.createElement("section");
        entry.className = `tribunal-debate-message${message.kind === "initial" ? " is-initial" : ""}`;
        const author = document.createElement("strong");
        author.textContent = message.author === "leon" ? (message.kind === "initial" ? "Leon — ideia inicial" : "Leon — registrado manualmente")
          : message.author === "malaca-manual" ? "Malaca — resposta registrada manualmente pelo usuário"
          : "Maviael — anotação registrada manualmente pelo usuário";
        const text = document.createElement("p");
        text.textContent = message.text;
        entry.append(author, text);
        if (message.createdAt) {
          const time = document.createElement("time");
          time.dateTime = message.createdAt;
          time.textContent = message.createdAt.slice(0, 10);
          entry.append(time);
        }
        card.append(entry);
      }
      list.append(card);
    }
  }

  const baseRender = renderTribunal;
  renderTribunal = function tribunalDebateRender(...args) {
    const result = baseRender.apply(this, args);
    renderDebates();
    return result;
  };

  document.getElementById("tribunal-debate-open")?.addEventListener("click", () => showTribunalPage("debate"));
  document.getElementById("tribunal-debate-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const author = document.getElementById("tribunal-debate-author")?.value;
    const field = document.getElementById("tribunal-debate-text");
    const text = field?.value.trim().slice(0, 2000);
    if (!text || ![...AUTHORS].includes(author)) return;
    const debate = tribunalData.debates.find((item) => item.id === DEBATE_ID) || cleanDebates(tribunalData.debates)[0];
    debate.messages.push({
      id: crypto.randomUUID?.() || `debate-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      author,
      kind: "manual",
      text,
      createdAt: new Date().toISOString()
    });
    debate.messages = debate.messages.slice(-100);
    tribunalData.debates = cleanDebates(tribunalData.debates);
    if (saveTribunalData()) {
      if (field) field.value = "";
      renderDebates();
      field?.focus();
    }
  });

  window.tribunalDebateInternals = { cleanDebates, hasRealDebateMessages, mergeDebateMessages };
  renderDebates();
})();
