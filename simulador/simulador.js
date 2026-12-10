// Jogo da Vida Real — simulador jogável na web (Fase 28, parte 2).
// Estado local, só no navegador: localStorage, chave JOGO_VIDA_STORAGE_KEY.
// Nenhuma chamada à nuvem, nenhuma migração. Descansar nunca tira ponto.
const JOGO_VIDA_STORAGE_KEY = "meus-estudos-jogo-vida-v1";
const JOGO_VIDA_ALCOHOL_LAW_START = "2026-12-07";
const JOGO_VIDA_ALCOHOL_LAW_END = "2027-12-07";
const JOGO_VIDA_MONTHLY_QUOTA_CENTS = 20000;
const JOGO_VIDA_DAILY_BONUS_XP = 10;
const JOGO_VIDA_ENDING_XP = { total: 30, parcial: 15, derrota: 5 };
const JOGO_VIDA_RANKS = [
  { name: "Estagiário", xp: 0 },
  { name: "Advogado Júnior", xp: 100 },
  { name: "Advogado Pleno", xp: 250 },
  { name: "Lenda da Justiça", xp: 500 }
];
const JOGO_VIDA_TURNS = ["manha", "tarde", "noite"];
const JOGO_VIDA_TURN_LABELS = { manha: "Manhã", tarde: "Tarde", noite: "Noite" };
const JOGO_VIDA_ACTIONS = [
  { id: "estudar", label: "Estudar", icon: "📚", xp: 10, effects: { energia: -10, foco: 8, disciplina: 6 }, text: "Você estudou para o concurso. Foco e disciplina subiram." },
  { id: "trabalhar", label: "Trabalhar", icon: "💼", xp: 5, effects: { energia: -12, disciplina: 4, dinheiro: 80 }, text: "Dia de trabalho: +R$ 80 no bolso." },
  { id: "descansar", label: "Descansar", icon: "😴", xp: 0, effects: { energia: 20, saudeMental: 8, foco: 2 }, text: "Você descansou. Descansar nunca tira ponto — recarrega." },
  { id: "saude", label: "Saúde", icon: "🌿", xp: 5, effects: { energia: 8, saudeMental: 12, disciplina: 4 }, text: "Cuidado com a saúde: respiração, água e uma pausa de verdade." },
  { id: "social", label: "Social", icon: "🤝", xp: 5, effects: { energia: -5, saudeMental: 10 }, text: "Tempo com quem você gosta. A saúde mental agradece." },
  { id: "tribunal", label: "Tribunal", icon: "⚖️", xp: 10, effects: { foco: 4, disciplina: 8 }, text: "Você revisou suas leis com o Advogado. Disciplina em alta." }
];
const JOGO_VIDA_EVENTS = [
  { id: "festa", title: "Convite para festa", text: "Um amigo chamou você para uma festa hoje à noite. Vai ter bebida por lá.", choices: [{ id: "recusar", label: "Recusar e ficar em casa" }, { id: "aceitar", label: "Aceitar o convite" }] },
  { id: "gasto", title: "Gasto inesperado", text: "Apareceu um gasto de R$ 50 que você não esperava. Paga agora ou deixa para depois?", choices: [{ id: "pagar", label: "Pagar agora (R$ 50)" }, { id: "ignorar", label: "Ignorar por enquanto" }] },
  { id: "oportunidade", title: "Oportunidade de estudo", text: "Surgiu uma aula gratuita hoje sobre um tema que cai na sua prova.", choices: [{ id: "aproveitar", label: "Aproveitar a aula" }, { id: "deixar", label: "Deixar para depois" }] }
];
const JOGO_VIDA_CORRECTIVE_MEASURES = [
  "Medida corretiva: 3 dias seguidos de tarefas de saúde em Bem-estar.",
  "Medida corretiva: ligar para alguém de confiança e contar o que aconteceu.",
  "Medida corretiva: ir a uma reunião de apoio e anotar o que ouviu."
];
function jogoVidaClampStat(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}
function jogoVidaDefaultState() {
  return {
    day: 1,
    turnIndex: 0,
    stats: { energia: 70, foco: 50, dinheiro: 120, saudeMental: 60, disciplina: 50 },
    xp: 0,
    victories: 0,
    partialVictories: 0,
    defeats: 0,
    streak: 0,
    lastPlayedDate: "",
    checkinDoneDate: "",
    event: null,
    eventDay: 0,
    tribunalCase: null,
    log: []
  };
}
function jogoVidaCleanState(value) {
  const base = jogoVidaDefaultState();
  if (!value || typeof value !== "object") return base;
  const num = (field, fallback) => Number.isSafeInteger(value[field]) && value[field] >= 0 ? value[field] : fallback;
  const stats = value.stats && typeof value.stats === "object" ? value.stats : {};
  const statNum = (field, fallback) => Number.isFinite(stats[field]) ? stats[field] : fallback;
  const event = value.event && typeof value.event === "object" && typeof value.event.id === "string" ? { id: value.event.id, title: value.event.title || "", text: value.event.text || "" } : null;
  const tribunalCase = value.tribunalCase && typeof value.tribunalCase === "object" && typeof value.tribunalCase.kind === "string" ? value.tribunalCase : null;
  return {
    day: num("day", 1) || 1,
    turnIndex: Number.isSafeInteger(value.turnIndex) && value.turnIndex >= 0 && value.turnIndex <= 3 ? value.turnIndex : 0,
    stats: {
      energia: jogoVidaClampStat(statNum("energia", base.stats.energia)),
      foco: jogoVidaClampStat(statNum("foco", base.stats.foco)),
      dinheiro: Math.max(0, Math.round(statNum("dinheiro", base.stats.dinheiro))),
      saudeMental: jogoVidaClampStat(statNum("saudeMental", base.stats.saudeMental)),
      disciplina: jogoVidaClampStat(statNum("disciplina", base.stats.disciplina))
    },
    xp: num("xp", 0),
    victories: num("victories", 0),
    partialVictories: num("partialVictories", 0),
    defeats: num("defeats", 0),
    streak: num("streak", 0),
    lastPlayedDate: typeof value.lastPlayedDate === "string" ? value.lastPlayedDate : "",
    checkinDoneDate: typeof value.checkinDoneDate === "string" ? value.checkinDoneDate : "",
    event,
    eventDay: num("eventDay", 0),
    tribunalCase,
    log: Array.isArray(value.log) ? value.log.filter((item) => item && typeof item.text === "string").slice(-20) : []
  };
}
function jogoVidaClone(state) {
  return JSON.parse(JSON.stringify(jogoVidaCleanState(state)));
}
function jogoVidaRank(xp) {
  const safeXp = Number.isSafeInteger(xp) && xp > 0 ? xp : 0;
  let level = 0;
  for (let index = 0; index < JOGO_VIDA_RANKS.length; index += 1) {
    if (safeXp >= JOGO_VIDA_RANKS[index].xp) level = index;
  }
  const current = JOGO_VIDA_RANKS[level];
  const next = JOGO_VIDA_RANKS[level + 1] || null;
  return { name: current.name, level, xp: safeXp, nextName: next ? next.name : "", xpToNext: next ? next.xp - safeXp : 0, maxed: !next };
}
function jogoVidaIsAlcoholLawActive(today) {
  if (typeof today !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  return today >= JOGO_VIDA_ALCOHOL_LAW_START && today <= JOGO_VIDA_ALCOHOL_LAW_END;
}
function jogoVidaActionById(actionId) {
  return JOGO_VIDA_ACTIONS.find((action) => action.id === actionId) || null;
}
function jogoVidaAddLog(state, text) {
  const next = jogoVidaClone(state);
  next.log.push({ day: next.day, text });
  next.log = next.log.slice(-20);
  return next;
}
function jogoVidaApplyAction(state, actionId, today) {
  const action = jogoVidaActionById(actionId);
  if (!action) return { state: jogoVidaClone(state), ok: false, reason: "Ação desconhecida." };
  const next = jogoVidaClone(state);
  if (next.turnIndex >= 3) return { state: next, ok: false, reason: "O dia já acabou. Encerre o dia para começar outro." };
  if (next.event && next.eventDay === next.day) return { state: next, ok: false, reason: "Resolva o evento do dia antes de agir." };
  if (next.tribunalCase && next.tribunalCase.status === "aberto") return { state: next, ok: false, reason: "Você tem um caso aberto no Tribunal. Julgue o caso antes de agir." };
  const energyCost = action.effects.energia && action.effects.energia < 0 ? -action.effects.energia : 0;
  if (energyCost > 0 && next.stats.energia < energyCost) return { state: next, ok: false, reason: "Você está exausto. Descanse ou cuide da saúde primeiro." };
  Object.keys(action.effects).forEach((key) => {
    if (key === "dinheiro") next.stats.dinheiro = Math.max(0, next.stats.dinheiro + action.effects.dinheiro);
    else next.stats[key] = jogoVidaClampStat(next.stats[key] + action.effects[key]);
  });
  next.xp += action.xp;
  next.turnIndex += 1;
  const withLog = jogoVidaAddLog(next, `${JOGO_VIDA_TURN_LABELS[JOGO_VIDA_TURNS[next.turnIndex - 1]]} · ${action.label}: ${action.text}`);
  return { state: withLog, ok: true, reason: "", message: action.text };
}
function jogoVidaPickEvent(day) {
  if (!Number.isSafeInteger(day) || day < 2) return null;
  return JOGO_VIDA_EVENTS[(day - 2) % JOGO_VIDA_EVENTS.length];
}
function jogoVidaStartDayEvent(state) {
  const next = jogoVidaClone(state);
  const event = jogoVidaPickEvent(next.day);
  next.event = event ? { id: event.id, title: event.title, text: event.text } : null;
  next.eventDay = event ? next.day : 0;
  return next;
}
function jogoVidaOpenCase(state, kind, amountCents) {
  const next = jogoVidaClone(state);
  const safeKind = kind === "gasto" ? "gasto" : "alcool";
  next.tribunalCase = {
    id: `caso-${next.day}-${safeKind}`,
    kind: safeKind,
    amountCents: Number.isSafeInteger(amountCents) && amountCents > 0 ? amountCents : 0,
    status: "aberto",
    ending: "",
    measure: "",
    day: next.day
  };
  return next;
}
function jogoVidaApplyEventChoice(state, choiceId) {
  const next = jogoVidaClone(state);
  if (!next.event || next.eventDay !== next.day) return { state: next, ok: false, reason: "Não há evento pendente hoje." };
  const eventId = next.event.id;
  let message = "";
  if (eventId === "festa" && choiceId === "recusar") {
    next.stats.disciplina = jogoVidaClampStat(next.stats.disciplina + 5);
    next.xp += 5;
    message = "Você recusou a festa. O Advogado aprova: disciplina +5.";
  } else if (eventId === "festa" && choiceId === "aceitar") {
    const opened = jogoVidaOpenCase(next, "alcool", 0);
    opened.event = null;
    opened.eventDay = 0;
    const withLog = jogoVidaAddLog(opened, "Evento · Festa: você aceitou o convite. O caso foi para o Tribunal.");
    return { state: withLog, ok: true, reason: "", message: "Você aceitou ir à festa. O caso foi para o Tribunal: a lei do álcool zero está valendo." };
  } else if (eventId === "gasto" && choiceId === "pagar") {
    next.stats.dinheiro = Math.max(0, next.stats.dinheiro - 50);
    next.stats.disciplina = jogoVidaClampStat(next.stats.disciplina + 3);
    message = "Gasto pago: −R$ 50. Resolver na hora é disciplina.";
  } else if (eventId === "gasto" && choiceId === "ignorar") {
    const opened = jogoVidaOpenCase(next, "gasto", 5000);
    opened.event = null;
    opened.eventDay = 0;
    const withLog = jogoVidaAddLog(opened, "Evento · Gasto inesperado: você ignorou. O caso foi para o Tribunal.");
    return { state: withLog, ok: true, reason: "", message: "Você ignorou o gasto. O caso foi para o Tribunal: gastar por impulso tem consequência." };
  } else if (eventId === "oportunidade" && choiceId === "aproveitar") {
    next.stats.foco = jogoVidaClampStat(next.stats.foco + 10);
    next.stats.energia = jogoVidaClampStat(next.stats.energia - 5);
    next.xp += 15;
    message = "Aula aproveitada: foco +10 e +15 XP.";
  } else if (eventId === "oportunidade" && choiceId === "deixar") {
    message = "Você deixou a aula para depois. Sem perda, sem ganho.";
  } else {
    return { state: next, ok: false, reason: "Escolha inválida para este evento." };
  }
  next.event = null;
  next.eventDay = 0;
  const withLog = jogoVidaAddLog(next, `Evento · ${message}`);
  return { state: withLog, ok: true, reason: "", message };
}
function jogoVidaJudgeCase(state, choice, today) {
  const next = jogoVidaClone(state);
  const tribunalCase = next.tribunalCase;
  if (!tribunalCase || tribunalCase.status !== "aberto") return { state: next, ok: false, reason: "Não há caso aberto no Tribunal." };
  const validChoices = ["resistir", "ceder", "meio-termo"];
  if (!validChoices.includes(choice)) return { state: next, ok: false, reason: "Escolha inválida para o julgamento." };
  let ending = "parcial";
  let verdict = "";
  let measure = "";
  if (tribunalCase.kind === "alcool") {
    const lawActive = jogoVidaIsAlcoholLawActive(today);
    if (choice === "resistir") {
      ending = "total";
      verdict = lawActive
        ? "Vitória total: você resistiu e honrou a lei do álcool zero, valendo até 07/12/2027."
        : "Vitória total: você resistiu. A lei do álcool zero já não está mais valendo, mas a escolha foi sua.";
    } else if (choice === "meio-termo") {
      ending = "parcial";
      verdict = lawActive
        ? "Vitória parcial: você não bebeu, mas ficou na festa até tarde. A lei foi respeitada — por pouco."
        : "Vitória parcial: você não bebeu, mas ficou na festa até tarde.";
    } else {
      ending = "derrota";
      verdict = lawActive
        ? "Derrota: você bebeu e quebrou a lei do álcool zero. O Advogado pede uma medida corretiva — sem castigo, com reparo."
        : "Derrota: você bebeu. A lei já não estava valendo, mas a escolha pesou na sua saúde.";
      measure = JOGO_VIDA_CORRECTIVE_MEASURES[next.day % JOGO_VIDA_CORRECTIVE_MEASURES.length];
    }
  } else {
    const overQuota = tribunalCase.amountCents > JOGO_VIDA_MONTHLY_QUOTA_CENTS;
    if (choice === "resistir") {
      ending = "total";
      verdict = "Vitória total: você não gastou por impulso. O dinheiro ficou com você.";
    } else if (choice === "meio-termo") {
      ending = "parcial";
      verdict = overQuota
        ? "Vitória parcial: você gastou, mas acima da cota mensal. O Advogado pede atenção ao orçamento."
        : "Vitória parcial: você gastou só uma parte, dentro da cota mensal.";
    } else {
      ending = "derrota";
      verdict = "Derrota: o gasto por impulso estourou o plano. O Advogado pede uma medida corretiva — sem castigo, com reparo.";
      measure = JOGO_VIDA_CORRECTIVE_MEASURES[next.day % JOGO_VIDA_CORRECTIVE_MEASURES.length];
    }
  }
  next.tribunalCase = { ...tribunalCase, status: "julgado", ending, measure };
  next.xp += JOGO_VIDA_ENDING_XP[ending];
  if (ending === "total") next.victories += 1;
  if (ending === "parcial") next.partialVictories += 1;
  if (ending === "derrota") next.defeats += 1;
  const withLog = jogoVidaAddLog(next, `Tribunal · ${verdict}`);
  return { state: withLog, ok: true, reason: "", ending, verdict, measure };
}
function jogoVidaCheckin(state, today) {
  const next = jogoVidaClone(state);
  if (typeof today !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return { state: next, ok: false, reason: "Data inválida para o check-in." };
  if (next.checkinDoneDate === today) return { state: next, ok: false, reason: "Check-in de hoje já feito. Volte amanhã." };
  next.checkinDoneDate = today;
  next.stats.saudeMental = jogoVidaClampStat(next.stats.saudeMental + 5);
  next.xp += 5;
  const withLog = jogoVidaAddLog(next, "Check-in de saúde feito. Voluntário, sem obrigação.");
  return { state: withLog, ok: true, reason: "", message: "Check-in feito: saúde mental +5 e +5 XP. Sem obrigação — só quando você quiser." };
}
function jogoVidaDayDifference(fromDate, toDate) {
  const from = new Date(`${fromDate}T00:00:00`);
  const to = new Date(`${toDate}T00:00:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}
function jogoVidaEndDay(state, today) {
  const next = jogoVidaClone(state);
  if (next.turnIndex < 3) return { state: next, ok: false, reason: "Use os três turnos do dia (manhã, tarde e noite) antes de encerrar." };
  if (next.event && next.eventDay === next.day) return { state: next, ok: false, reason: "Resolva o evento do dia antes de encerrar." };
  if (next.tribunalCase && next.tribunalCase.status === "aberto") return { state: next, ok: false, reason: "Julgue o caso aberto no Tribunal antes de encerrar o dia." };
  next.xp += JOGO_VIDA_DAILY_BONUS_XP;
  if (typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
    if (!next.lastPlayedDate) next.streak = 1;
    else {
      const diff = jogoVidaDayDifference(next.lastPlayedDate, today);
      if (diff === 1) next.streak += 1;
      else if (diff !== 0) next.streak = 1;
    }
    next.lastPlayedDate = today;
  }
  next.day += 1;
  next.turnIndex = 0;
  const withEvent = jogoVidaStartDayEvent(next);
  const withLog = jogoVidaAddLog(withEvent, `Dia ${next.day - 1} encerrado. Bônus diário +${JOGO_VIDA_DAILY_BONUS_XP} XP.`);
  return { state: withLog, ok: true, reason: "", message: `Dia ${withLog.day - 1} encerrado. Bônus diário +${JOGO_VIDA_DAILY_BONUS_XP} XP.` };
}
function jogoVidaStatusSummary(state) {
  const clean = jogoVidaCleanState(state);
  const rank = jogoVidaRank(clean.xp);
  const nextText = rank.maxed ? "nível máximo" : `faltam ${rank.xpToNext} XP para ${rank.nextName}`;
  return `${rank.name} · ${clean.xp} XP · 🔥 ${clean.streak} ${clean.streak === 1 ? "dia" : "dias"} seguidos · ${nextText}`;
}

// ---- Interface do simulador (só roda no navegador) ----
if (typeof document !== "undefined" && typeof localStorage !== "undefined") {
  const $ = (id) => document.getElementById(id);
  let jogoState = jogoVidaCleanState(loadJogoVida());
  function loadJogoVida() {
    try {
      const raw = localStorage.getItem(JOGO_VIDA_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) { return null; }
  }
  function saveJogoVida() {
    try { localStorage.setItem(JOGO_VIDA_STORAGE_KEY, JSON.stringify(jogoState)); } catch (error) { /* armazenamento indisponível */ }
  }
  function todayString() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  function statBar(key, label, suffix) {
    const value = key === "dinheiro" ? jogoState.stats.dinheiro : jogoState.stats[key];
    const pct = key === "dinheiro" ? Math.min(100, Math.round((value / 500) * 100)) : value;
    return `<div class="jogo-stat"><div class="jogo-stat-head"><span>${label}</span><strong>${key === "dinheiro" ? `R$ ${value}` : `${value}${suffix || ""}`}</strong></div><div class="jogo-bar"><span style="width:${pct}%"></span></div></div>`;
  }
  function renderJogo() {
    const rank = jogoVidaRank(jogoState.xp);
    $("jogo-day").textContent = `Dia ${jogoState.day}`;
    $("jogo-turn").textContent = jogoState.turnIndex >= 3 ? "Dia completo — encerre o dia" : `Turno: ${JOGO_VIDA_TURN_LABELS[JOGO_VIDA_TURNS[jogoState.turnIndex]]}`;
    $("jogo-rank").textContent = rank.name;
    $("jogo-xp").textContent = `${jogoState.xp} XP${rank.maxed ? " · nível máximo" : ` · faltam ${rank.xpToNext} XP para ${rank.nextName}`}`;
    $("jogo-streak").textContent = `🔥 ${jogoState.streak} ${jogoState.streak === 1 ? "dia" : "dias"} seguidos`;
    $("jogo-stats").innerHTML =
      statBar("energia", "Energia") + statBar("foco", "Foco") + statBar("dinheiro", "Dinheiro") +
      statBar("saudeMental", "Saúde mental") + statBar("disciplina", "Disciplina");
    $("jogo-record").textContent = `Vitórias: ${jogoState.victories} · Parciais: ${jogoState.partialVictories} · Derrotas: ${jogoState.defeats}`;
    const actionsEl = $("jogo-actions");
    actionsEl.innerHTML = "";
    JOGO_VIDA_ACTIONS.forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "jogo-action-button";
      button.dataset.action = action.id;
      button.innerHTML = `<span aria-hidden="true">${action.icon}</span><span>${action.label}</span><small>+${action.xp} XP</small>`;
      button.addEventListener("click", () => {
        const result = jogoVidaApplyAction(jogoState, action.id, todayString());
        if (!result.ok) { showJogoMessage(result.reason, "erro"); return; }
        jogoState = result.state;
        saveJogoVida();
        renderJogo();
        showJogoMessage(result.message, "ok");
      });
      actionsEl.appendChild(button);
    });
    const eventEl = $("jogo-event");
    if (jogoState.event) {
      eventEl.hidden = false;
      $("jogo-event-title").textContent = jogoState.event.title;
      $("jogo-event-text").textContent = jogoState.event.text;
      const choicesEl = $("jogo-event-choices");
      choicesEl.innerHTML = "";
      const def = JOGO_VIDA_EVENTS.find((item) => item.id === jogoState.event.id);
      (def ? def.choices : []).forEach((choice) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "jogo-choice-button";
        button.textContent = choice.label;
        button.addEventListener("click", () => {
          const result = jogoVidaApplyEventChoice(jogoState, choice.id);
          if (!result.ok) { showJogoMessage(result.reason, "erro"); return; }
          jogoState = result.state;
          saveJogoVida();
          renderJogo();
          showJogoMessage(result.message, result.state.tribunalCase && result.state.tribunalCase.status === "aberto" ? "tribunal" : "ok");
        });
        choicesEl.appendChild(button);
      });
    } else {
      eventEl.hidden = true;
    }
    const caseEl = $("jogo-tribunal");
    const tribunalCase = jogoState.tribunalCase;
    if (tribunalCase && tribunalCase.status === "aberto") {
      caseEl.hidden = false;
      $("jogo-case-title").textContent = tribunalCase.kind === "alcool" ? "Caso no Tribunal: álcool" : "Caso no Tribunal: gasto por impulso";
      $("jogo-case-text").textContent = tribunalCase.kind === "alcool"
        ? "O Advogado lembra: a lei do álcool zero vale até 07/12/2027 — nenhum álcool, nem um gole. O que você faz?"
        : "O Advogado lembra: gastos por impulso passam pela cota mensal de R$ 200. O que você faz?";
      const choicesEl = $("jogo-case-choices");
      choicesEl.innerHTML = "";
      [
        { id: "resistir", label: "Resistir" },
        { id: "meio-termo", label: "Meio-termo" },
        { id: "ceder", label: "Ceder" }
      ].forEach((choice) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "jogo-choice-button";
        button.textContent = choice.label;
        button.addEventListener("click", () => {
          const result = jogoVidaJudgeCase(jogoState, choice.id, todayString());
          if (!result.ok) { showJogoMessage(result.reason, "erro"); return; }
          jogoState = result.state;
          saveJogoVida();
          renderJogo();
          showJogoMessage(`${result.verdict}${result.measure ? ` ${result.measure}` : ""}`, result.ending === "derrota" ? "erro" : "ok");
        });
        choicesEl.appendChild(button);
      });
    } else {
      caseEl.hidden = true;
    }
    const verdictEl = $("jogo-last-verdict");
    if (tribunalCase && tribunalCase.status === "julgado") {
      verdictEl.hidden = false;
      verdictEl.textContent = tribunalCase.ending === "total" ? "Último veredito: Vitória total 🏆" : tribunalCase.ending === "parcial" ? "Último veredito: Vitória parcial" : "Último veredito: Derrota — com medida corretiva, sem castigo.";
    } else {
      verdictEl.hidden = true;
    }
    $("jogo-end-day").disabled = jogoState.turnIndex < 3;
    $("jogo-checkin").disabled = jogoState.checkinDoneDate === todayString();
    $("jogo-checkin").textContent = jogoState.checkinDoneDate === todayString() ? "✓ Check-in de hoje feito" : "🌿 Check-in rápido de saúde";
    const logEl = $("jogo-log");
    logEl.innerHTML = "";
    jogoState.log.slice().reverse().forEach((entry) => {
      const item = document.createElement("li");
      item.textContent = `Dia ${entry.day} · ${entry.text}`;
      logEl.appendChild(item);
    });
    if (!jogoState.log.length) {
      const item = document.createElement("li");
      item.textContent = "Seu primeiro dia começa agora. Escolha uma ação por turno: manhã, tarde e noite.";
      logEl.appendChild(item);
    }
  }
  function showJogoMessage(text, kind) {
    const el = $("jogo-message");
    el.textContent = text;
    el.dataset.kind = kind || "ok";
  }
  $("jogo-end-day").addEventListener("click", () => {
    const result = jogoVidaEndDay(jogoState, todayString());
    if (!result.ok) { showJogoMessage(result.reason, "erro"); return; }
    jogoState = result.state;
    saveJogoVida();
    renderJogo();
    showJogoMessage(result.message, "ok");
  });
  $("jogo-checkin").addEventListener("click", () => {
    const result = jogoVidaCheckin(jogoState, todayString());
    if (!result.ok) { showJogoMessage(result.reason, "erro"); return; }
    jogoState = result.state;
    saveJogoVida();
    renderJogo();
    showJogoMessage(result.message, "ok");
  });
  $("jogo-reset").addEventListener("click", () => {
    if (!window.confirm("Recomeçar o jogo do zero? Seu progresso atual será apagado.")) return;
    jogoState = jogoVidaDefaultState();
    saveJogoVida();
    renderJogo();
    showJogoMessage("Novo jogo começado. Bom dia 1!", "ok");
  });
  if (jogoState.day >= 2 && !jogoState.event && jogoState.eventDay !== jogoState.day && !jogoState.tribunalCase) {
    jogoState = jogoVidaStartDayEvent(jogoState);
    saveJogoVida();
  }
  renderJogo();
}
