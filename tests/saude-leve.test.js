import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../saude-leve.css", import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const pool = app.match(/const BEMESTAR_DAILY_TASK_POOL = \[[\s\S]*?\n\];/)?.[0];
expect(pool).toBeTruthy();
const lines = app.match(/const BEMESTAR_MOTIVATION_LINES = \[[\s\S]*?\n\];/)?.[0];
expect(lines).toBeTruthy();
const tags = app.match(/const BEMESTAR_TRIGGER_TAGS = \[[^\]]*\];/)?.[0];
expect(tags).toBeTruthy();
const motivationLinesList = new Function(`${lines}; return BEMESTAR_MOTIVATION_LINES;`)();
const dayNumber = extractFunction(app, "bemestarDayNumber");
const dailyTasksFor = new Function(`${pool}; ${dayNumber}; ${extractFunction(app, "dailyTasksFor")}; return dailyTasksFor;`)();
const motivationForDay = new Function(`${lines}; ${dayNumber}; ${extractFunction(app, "motivationForDay")}; return motivationForDay;`)();
const motivationNextIndex = new Function(`${lines}; ${extractFunction(app, "motivationNextIndex")}; return motivationNextIndex;`)();
const bemestarFilteredSummary = new Function(
  `${pool}; ${dayNumber}; ${extractFunction(app, "dailyTasksFor")}; ${extractFunction(app, "bemestarFilteredSummary")}; return bemestarFilteredSummary;`
)();

describe("daily tasks (Fase 6)", () => {
  it("returns 3 different tasks for a day, deterministic for that day", () => {
    const first = dailyTasksFor("2026-12-07");
    expect(first).toHaveLength(3);
    expect(new Set(first.map((task) => task.id)).size).toBe(3);
    expect(dailyTasksFor("2026-12-07")).toEqual(first);
    expect(first.every((task) => task.icon && task.title && task.detail)).toBe(true);
  });

  it("rotates through the whole pool over 9 days and includes the AA, breathing and trigger tasks", () => {
    const seen = new Set();
    for (let day = 1; day <= 9; day++) {
      for (const task of dailyTasksFor(`2026-12-${String(day).padStart(2, "0")}`)) seen.add(task.id);
    }
    expect(seen.size).toBe(9);
    expect(seen.has("aa-reading")).toBe(true);
    expect(seen.has("breathe-1min")).toBe(true);
    expect(seen.has("note-trigger")).toBe(true);
  });

  it("returns an empty list for an invalid date", () => {
    expect(dailyTasksFor("07/12/2026")).toEqual([]);
    expect(dailyTasksFor(null)).toEqual([]);
  });

  it("stores daily task completion locally, keeping only known ids", () => {
    const initial = extractFunction(app, "initialBemestarData");
    const normalize = extractFunction(app, "normalizeBemestarData");
    const normalizeBemestarData = new Function(`${tags}; ${pool}; ${initial}; ${normalize}; return normalizeBemestarData;`)();
    const cleaned = normalizeBemestarData({
      dailyTasks: {
        "2026-12-07": ["aa-reading", "breathe-1min", "tarefa-inventada", "aa-reading"],
        "07/12/2026": ["aa-reading"],
        "2026-12-08": "não é lista"
      }
    });
    expect(cleaned.dailyTasks).toEqual({ "2026-12-07": ["aa-reading", "breathe-1min"] });
    expect(normalizeBemestarData({}).dailyTasks).toEqual({});
    expect(normalizeBemestarData(null).dailyTasks).toEqual({});
  });
});

describe("motivation lines (Fase 6)", () => {
  it("is deterministic by day and never repeats the same line in a row", () => {
    expect(motivationForDay("2026-12-07")).toEqual(motivationForDay("2026-12-07"));
    expect(motivationForDay("2026-12-07")).toEqual({ index: 10, text: "Um passo pequeno hoje vale mais que um plano perfeito amanhã." });
    expect(motivationLinesList).toContain("Beber não traz felicidade. Pare sempre — um dia de cada vez.");
    const seen = new Set();
    let index = motivationForDay("2026-12-07").index;
    for (let step = 0; step < 12; step++) {
      const next = motivationNextIndex(index);
      expect(next).not.toBe(index);
      seen.add(next);
      index = next;
    }
    expect(seen.size).toBe(12);
  });

  it("has 12 short original lines and links to official AA resources", () => {
    expect(motivationForDay("2026-12-07").text.length).toBeLessThan(120);
    expect(page).toContain("https://www.aa.org.br/");
    expect(page).toContain("https://www.aa.org/");
    expect(page).toContain("site oficial de Alcoólicos Anônimos");
    expect(app).not.toContain("Reflexões Diárias");
  });
});

describe("bemestarFilteredSummary (Fase 6)", () => {
  it("returns nulls with no data and does not invent alcohol-free days", () => {
    expect(bemestarFilteredSummary({}, "2026-12-07")).toEqual({
      mood: null, moodLabel: null, daysWithoutAlcohol: null, checkinDone: false, tasksDone: 0, tasksTotal: 3
    });
  });

  it("reads today's mood, counts consecutive alcohol-free days and today's tasks", () => {
    const today = "2026-12-07";
    const tasks = dailyTasksFor(today);
    const result = bemestarFilteredSummary({
      checkins: [{ date: today, mood: 4, energy: 4, stress: 2 }],
      alcohol: [{ date: "2026-12-06", doses: 2 }],
      dailyTasks: { [today]: [tasks[0].id, tasks[1].id] }
    }, today);
    expect(result.mood).toBe(4);
    expect(result.moodLabel).toBe("Bem");
    expect(result.daysWithoutAlcohol).toBe(1);
    expect(result.checkinDone).toBe(true);
    expect(result.tasksDone).toBe(2);
    expect(result.tasksTotal).toBe(3);
  });

  it("counts zero alcohol-free days when there was alcohol today", () => {
    expect(bemestarFilteredSummary({
      alcohol: [{ date: "2026-12-07", doses: 1 }]
    }, "2026-12-07").daysWithoutAlcohol).toBe(0);
  });

  it("falls back to the quick check-in mood when there is no full check-in", () => {
    const result = bemestarFilteredSummary({
      quickCheckins: [{ date: "2026-12-07", mood: 2, trigger: null, alcohol: "não" }]
    }, "2026-12-07");
    expect(result.mood).toBe(2);
    expect(result.moodLabel).toBe("Mal");
    expect(result.checkinDone).toBe(true);
  });
});

describe("bem-estar leve UI (Fase 6)", () => {
  it("adds the summary, daily tasks and motivation panels with big touch targets", () => {
    for (const id of [
      "bemestar-today-summary", "bemestar-summary-mood-icon", "bemestar-summary-mood",
      "bemestar-summary-alcohol-free", "bemestar-summary-checkin", "bemestar-summary-tasks",
      "bemestar-summary-balance", "bemestar-daily-tasks", "bemestar-daily-tasks-list",
      "bemestar-daily-tasks-status", "bemestar-motivation", "bemestar-motivation-text",
      "bemestar-motivation-next", "bemestar-charts-toggle", "bemestar-charts-details"
    ]) expect(page).toContain(`id="${id}"`);
    expect(page).toContain("HOJE, DE UM OLHAR");
    expect(page).toContain("TAREFAS DO DIA");
    expect(page).toContain("Pular não tira nada");
    expect(page).toContain("Outra frase");
    expect(page).toContain("Pouca informação, só o que ajuda");
  });

  it("hides the detailed charts behind 'ver mais' by default", () => {
    expect(page).toContain('<div id="bemestar-charts-details" class="hidden">');
    expect(page).toContain("Ver mais — gráficos dos últimos 7 dias");
    expect(app).toContain("function toggleBemestarCharts()");
    expect(app).toContain('byId("bemestar-charts-toggle").addEventListener("click", toggleBemestarCharts);');
    expect(app).toContain('byId("bemestar-motivation-next").addEventListener("click", nextBemestarMotivation);');
    expect(app).toContain('byId("bemestar-daily-tasks-list").addEventListener("click"');
    expect(app).toContain("renderBemestarTodaySummary(balance, today);");
    expect(app).toContain("renderBemestarDailyTasks(today);");
    expect(app).toContain("renderBemestarMotivation(today);");
  });

  it("keeps the safety note and the local-only storage", () => {
    expect(page).toContain("não é aconselhamento médico");
    expect(page).toContain("antes de cortar de uma vez");
    expect(app).toContain('const bemestarStorageKey = "meus-estudos-bemestar-v1";');
    expect(app).not.toContain("supabaseApp.saveBemestar");
    expect(migrations.filter((name) => /bemestar|bem-estar|wellbeing|well-being/i.test(name))).toEqual([]);
  });

  it("animates the health icons and respects reduced motion", () => {
    expect(page).toContain('href="saude-leve.css"');
    expect(styles).toContain("@keyframes saude-leve-float");
    expect(styles).toContain("min-height: 48px");
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");
    expect(styles).toContain("animation: none");
  });

  it("does not add chat notifications, points or study changes", () => {
    expect(app).not.toContain("lembrete-saude-hora");
    expect(app).not.toContain("quiz-concurso-30min");
    expect(app).toContain("function gamePhaseFor(");
    expect(app).toContain("function studyLevel(points)");
    const toggle = extractFunction(app, "toggleBemestarDailyTask");
    expect(toggle).not.toContain("recordStudyResponse");
    expect(toggle).not.toContain("supabase");
    expect(toggle).not.toContain("points");
  });
});
