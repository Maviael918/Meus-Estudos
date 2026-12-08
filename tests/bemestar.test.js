import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../study-rewards.css", import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

describe("bem-estar storage and privacy", () => {
  it("stores everything in one local key and never touches Supabase", () => {
    expect(app).toContain('const bemestarStorageKey = "meus-estudos-bemestar-v1";');
    expect(app).toContain("localStorage.getItem(bemestarStorageKey)");
    expect(app).toContain("localStorage.setItem(bemestarStorageKey, JSON.stringify(bemestarData))");
    const save = extractFunction(app, "saveBemestarData");
    expect(save).not.toContain("supabase");
    expect(save).not.toContain("studyPointBalance");
    expect(save).not.toContain("achievements");
    expect(app).not.toContain("supabaseApp.saveBemestar");
    expect(app).not.toContain("bemestar_sync");
    expect(migrations.filter((name) => /bemestar|bem-estar|wellbeing|well-being/i.test(name))).toEqual([]);
  });

  it("keeps sensitive logs out of the realtime refresh", () => {
    const realtime = app.match(/function refreshRealtimeChanges[\s\S]*?\n\}/)?.[0] || "";
    expect(realtime).not.toContain("bemestar");
    expect(app).not.toContain("exportBemestar");
  });

  it("warns in the module that this is self-tracking, not medical advice", () => {
    expect(page).toContain("somente neste dispositivo");
    expect(page).toContain("não é aconselhamento médico");
    expect(page).toContain("CAPS");
    expect(page).toContain("antes de cortar de uma vez");
    expect(page).toContain("não é um exame nem um valor de laboratório");
  });
});

describe("normalizeBemestarData", () => {
  const initial = extractFunction(app, "initialBemestarData");
  const tags = app.match(/const BEMESTAR_TRIGGER_TAGS = \[[^\]]*\];/)?.[0];
  expect(tags).toBeTruthy();
  const pool = app.match(/const BEMESTAR_DAILY_TASK_POOL = \[[\s\S]*?\n\];/)?.[0];
  expect(pool).toBeTruthy();
  const normalize = extractFunction(app, "normalizeBemestarData");
  const normalizeBemestarData = new Function(`${tags}; ${pool}; ${initial}; ${normalize}; return normalizeBemestarData;`)();
  const initialBemestarData = new Function(`${initial}; return initialBemestarData;`)();

  it("returns the initial shape for legacy and malformed input", () => {
    expect(normalizeBemestarData(null)).toEqual(initialBemestarData());
    expect(normalizeBemestarData("texto antigo")).toEqual(initialBemestarData());
    expect(normalizeBemestarData({ checkins: "não é lista", triggers: 42, routines: [] })).toEqual(initialBemestarData());
  });

  it("keeps valid entries, clamps scales and drops bad dates", () => {
    const cleaned = normalizeBemestarData({
      checkins: [
        { date: "2026-12-06", mood: 9, energy: 0, stress: 3, sleepHours: 7.5, sleepQuality: 4, note: "ok" },
        { date: "06/12/2026", mood: 5, energy: 5, stress: 5 }
      ],
      triggers: [{ date: "2026-12-06", time: "23:30", tag: "celular", urge: 99, what: "rolagem infinita" }],
      alcohol: [
        { date: "2026-12-06", doses: 2, type: "vinho", context: "festa", sleepAfter: "mal" },
        { date: "2026-12-06", doses: 0, type: "cerveja" }
      ],
      intimacy: [{ date: "2026-12-06", context: "conexão", choice: "escolha", after: "conectado" }],
      alcoholGoal: 40
    });
    expect(cleaned.checkins).toHaveLength(1);
    expect(cleaned.checkins[0]).toEqual({ date: "2026-12-06", mood: 5, energy: 1, stress: 3, sleepHours: 7.5, sleepQuality: 4, note: "ok" });
    expect(cleaned.triggers[0].urge).toBe(10);
    expect(cleaned.triggers[0].tag).toBe("celular");
    expect(cleaned.alcohol).toHaveLength(1);
    expect(cleaned.alcohol[0].doses).toBe(2);
    expect(cleaned.intimacy).toHaveLength(1);
    expect(cleaned.alcoholGoal).toBe(30);
  });
});

describe("aggregateBemestarTriggers", () => {
  const aggregateBemestarTriggers = new Function(`${extractFunction(app, "aggregateBemestarTriggers")}; return aggregateBemestarTriggers;`)();

  it("counts tags and finds the hardest hour", () => {
    const result = aggregateBemestarTriggers([
      { tag: "celular", time: "23:10" },
      { tag: "celular", time: "23:45" },
      { tag: "estresse", time: "09:00" },
      { tag: "celular", time: "14:00" },
      { tag: "tédio", time: "" },
      null,
      "lixo"
    ]);
    expect(result.total).toBe(5);
    expect(result.tagCounts).toEqual({ celular: 3, estresse: 1, "tédio": 1 });
    expect(result.topTag).toBe("celular");
    expect(result.hardestHour).toBe(23);
  });

  it("returns nulls for an empty list", () => {
    expect(aggregateBemestarTriggers([])).toEqual({ total: 0, tagCounts: {}, topTag: null, hourCounts: {}, hardestHour: null });
    expect(aggregateBemestarTriggers(null)).toEqual({ total: 0, tagCounts: {}, topTag: null, hourCounts: {}, hardestHour: null });
  });
});

describe("computeBemestarBalance", () => {
  const computeBemestarBalance = new Function(`${extractFunction(app, "computeBemestarBalance")}; return computeBemestarBalance;`)();

  it("averages check-ins and counts only the last 7 days", () => {
    const result = computeBemestarBalance({
      checkins: [
        { date: "2026-12-06", mood: 4, energy: 4, stress: 2, sleepHours: 8, sleepQuality: 4 },
        { date: "2026-12-05", mood: 2, energy: 2, stress: 5, sleepHours: 5, sleepQuality: 2 }
      ],
      alcohol: [
        { date: "2026-12-04", doses: 2 },
        { date: "2026-11-20", doses: 5 }
      ],
      focusSessions: [{ date: "2026-12-06", minutes: 25 }],
      healthyActivities: [
        { date: "2026-12-06", activity: "Respiração" },
        { date: "2026-12-05", activity: "Exercício leve" },
        { date: "2026-12-03", activity: "Sol por 10 minutos" }
      ],
      triggers: [{ date: "2026-12-06", urge: 8 }],
      impulsiveOpens: [{ date: "2026-12-06" }, { date: "2026-12-06" }]
    }, "2026-12-06");
    expect(result.avgMood).toBe(3);
    expect(result.avgEnergy).toBe(3);
    expect(result.avgStress).toBe(3.5);
    expect(result.avgSleepHours).toBe(6.5);
    expect(result.checkinCount).toBe(2);
    expect(result.alcoholDoses7d).toBe(2);
    expect(result.alcoholFreeDays7d).toBe(6);
    expect(result.focusMinutes7d).toBe(25);
    expect(result.healthyCount7d).toBe(3);
    expect(result.impulsiveOpens7d).toBe(2);
    expect(result.strongUrges7d).toBe(1);
    // 50 + 3 hábitos×2 + 25 min de foco (2) − 2 doses×3 − 1 vontade forte×2 − 2 aberturas = 48.
    expect(result.balanceScore).toBe(48);
    expect(result.balanceLabel).toBe("Oscilando — um passo de cada vez");
  });

  it("returns a neutral score with no data", () => {
    const result = computeBemestarBalance({}, "2026-12-06");
    expect(result.checkinCount).toBe(0);
    expect(result.avgMood).toBeNull();
    expect(result.alcoholDoses7d).toBe(0);
    expect(result.alcoholFreeDays7d).toBe(7);
    expect(result.balanceScore).toBe(50);
  });
});

describe("bem-estar router and UI", () => {
  it("adds bemestar to the router with its own view class", () => {
    expect(app).toContain('bemestar: "Bem-estar", tribunal: "Tribunal"');
    expect(app).toContain('["central", "estudos", "financas", "carro", "bemestar", "tribunal"]');
    expect(app).toContain('mainContent.classList.remove("finance-view", "car-view", "bemestar-view", "tribunal-view");');
    expect(app).toContain('mainContent.classList.add("bemestar-view");');
    expect(app).toContain('function openBemestarSystem() {\n  showSection("bemestar");\n}');
    expect(app).toContain('setActiveReminderSystem("bemestar")');
    expect(app).toContain("renderBemestar();");
  });

  it("does not count Bem-estar as study time or study reminder activity", () => {
    expect(app).toContain('!mainContent.classList.contains("bemestar-view");');
    expect(app).toContain("Bem-estar NÃO conta como atividade de estudo");
  });

  it("has the check-in, trigger, alcohol, intimacy, exercise, routine and review UI", () => {
    for (const id of [
      "bemestar", "open-bemestar", "bemestar-back-to-central", "central-bemestar-summary",
      "bemestar-checkin-form", "bemestar-mood", "bemestar-energy", "bemestar-stress",
      "bemestar-sleep-hours", "bemestar-sleep-quality", "bemestar-checkin-note",
      "bemestar-balance-label", "bemestar-balance-bar", "bemestar-balance-detail",
      "bemestar-charts", "bemestar-correlation", "bemestar-insights",
      "bemestar-trigger-form", "bemestar-trigger-tag", "bemestar-trigger-urge",
      "bemestar-trigger-patterns", "bemestar-trigger-list",
      "bemestar-alcohol-form", "bemestar-alcohol-doses", "bemestar-alcohol-type",
      "bemestar-alcohol-goal", "bemestar-alcohol-summary", "bemestar-alcohol-list",
      "bemestar-intimacy-form", "bemestar-intimacy-context", "bemestar-intimacy-choice",
      "bemestar-intimacy-after", "bemestar-intimacy-list", "bemestar-delete-all",
      "bemestar-open-breathing", "bemestar-open-grounding", "bemestar-open-urge",
      "bemestar-open-halt", "bemestar-open-stop", "bemestar-open-focus",
      "bemestar-impulsive-count", "bemestar-impulsive-add", "bemestar-healthy-menu",
      "bemestar-review-form", "bemestar-review-wins", "bemestar-review-next",
      "bemestar-previous-review",
      "bemestar-breathing-modal", "bemestar-grounding-modal", "bemestar-urge-modal",
      "bemestar-halt-modal", "bemestar-stop-modal", "bemestar-focus-modal",
      "bemestar-breath-circle", "bemestar-breath-pattern", "bemestar-urge-duration",
      "bemestar-focus-timer", "bemestar-study-break", "bemestar-study-break-dismiss"
    ]) expect(page).toContain(`id="${id}"`);
    expect(page).toContain("Momentos íntimos");
    expect(page).toContain("Apagar todos os dados de Bem-estar");
    expect(page).toContain("Troquei por");
  });

  it("wires the launcher, back button, forms and modals, and clears timers on Escape", () => {
    expect(app).toContain('byId("open-bemestar").addEventListener("click", () => showSection("bemestar"));');
    expect(app).toContain('byId("bemestar-back-to-central").addEventListener("click", () => showSection("central"));');
    expect(app).toContain('byId("bemestar-checkin-form").addEventListener("submit", saveBemestarCheckin);');
    expect(app).toContain('byId("bemestar-trigger-form").addEventListener("submit", saveBemestarTrigger);');
    expect(app).toContain('byId("bemestar-alcohol-form").addEventListener("submit", saveBemestarAlcohol);');
    expect(app).toContain('byId("bemestar-intimacy-form").addEventListener("submit", saveBemestarIntimacy);');
    expect(app).toContain('byId("bemestar-review-form").addEventListener("submit", saveBemestarReview);');
    expect(app).toContain("closeBemestarModals();");
    expect(app).toContain("clearBemestarTimers();");
    expect(app).toContain("tickBemestarStudyBreak();");
  });

  it("styles the private view, the breathing circle and the 3-column mobile nav", () => {
    expect(styles).toContain(".bemestar-system{display:none");
    expect(styles).toContain(".main-content.bemestar-view>:not(#bemestar){display:none}");
    expect(styles).toContain(".main-content.bemestar-view #bemestar{display:block}");
    expect(styles).toContain(".bemestar-breath-circle");
    // Fase 14b: era repeat(5,...) e o menu saía 5+1 no iPhone 14 — o menu
    // inferior é 3 colunas x 2 fileiras.
    expect(styles).toContain(".main-nav{grid-template-columns:repeat(3,minmax(0,1fr))}");
    expect(styles).toContain(".bemestar-breath-circle,");
  });

  it("does not change how study points, badges or finance sync work", () => {
    expect(app).toContain("function studyLevel(points)");
    expect(app).toContain("function recordStudyResponse(");
    expect(app).toContain("function getStudyAchievements(");
    expect(app).toContain("function syncFinanceEntryFromSource(");
    expect(app).toContain("function insertFinanceCloudRow(");
    const save = extractFunction(app, "saveBemestarData");
    expect(save).not.toContain("recordStudyResponse");
    expect(save).not.toContain("syncFinanceEntryFromSource");
  });
});
