import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const pool = extractConst(app, "BEMESTAR_DAILY_TASK_POOL");
const lines = extractConst(app, "BEMESTAR_MOTIVATION_LINES");
const studyTipsSource = extractConst(app, "MORNING_STUDY_TIPS");
const financeTipsSource = extractConst(app, "MORNING_FINANCE_TIPS");
const taskTitles = [...pool.matchAll(/title:\s*"([^"]+)"/g)].map((m) => m[1]);
const motivationList = new Function(lines + "; return BEMESTAR_MOTIVATION_LINES;")();
const studyTipsList = new Function(studyTipsSource + "; return MORNING_STUDY_TIPS;")();
const financeTipsList = new Function(financeTipsSource + "; return MORNING_FINANCE_TIPS;")();

// Concatenação (não template literal): morningTelegramMessage contém
// crases e ${} que quebrariam a interpolação.
const morningTelegramMessage = new Function(
  pool + ";" + lines + ";" + studyTipsSource + ";" + financeTipsSource + ";" +
  "const TRIBUNAL_ALCOHOL_LAW_ID = \"lei-alcool-zero-1ano\";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalAlcoholLawReminder") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalHearingTodayLine") + ";" +
  extractFunction(app, "tribunalHearingDecisionLine") + ";" +
  extractFunction(app, "bemestarDayNumber") + ";" +
  extractFunction(app, "dailyTasksFor") + ";" +
  extractFunction(app, "motivationForDay") + ";" +
  extractFunction(app, "morningTelegramMessage") + ";" +
  "return morningTelegramMessage;"
)();

describe("morningTelegramMessage (Fase 7)", () => {
  it("é determinística para a mesma data e muda no dia seguinte", () => {
    expect(morningTelegramMessage("2026-12-07")).toBe(morningTelegramMessage("2026-12-07"));
    expect(morningTelegramMessage("2026-12-07")).not.toBe(morningTelegramMessage("2026-12-08"));
  });

  it("traz saudação, motivação, as 3 tarefas, dica de estudo e dica de finanças", () => {
    const message = morningTelegramMessage("2026-12-07");
    expect(message).toContain("🌅 Bom dia, segunda-feira 07/12!");
    expect(message).toContain("💚 ");
    expect(motivationList.some((line) => message.includes(line))).toBe(true);
    expect(message).toContain("✅ Tarefas de hoje:");
    const bullets = message.split("\n").filter((line) => line.startsWith("• "));
    expect(bullets).toHaveLength(3);
    for (const bullet of bullets) {
      expect(taskTitles.some((title) => bullet.includes(title))).toBe(true);
    }
    expect(message).toContain("📚 Estudos: ");
    expect(studyTipsList.some((tip) => message.includes(tip))).toBe(true);
    expect(message).toContain("💰 Finanças: ");
    expect(financeTipsList.some((tip) => message.includes(tip))).toBe(true);
    expect(message).toContain("https://maviael918.github.io/Meus-Estudos/");
  });

  it("cabe no Telegram: menos de 800 caracteres em vários dias", () => {
    for (const date of ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-31", "2027-01-01"]) {
      expect(morningTelegramMessage(date).length).toBeLessThan(800);
    }
  });

  it("não repete a dica de estudo, a de finanças nem a motivação no dia seguinte", () => {
    const today = morningTelegramMessage("2026-12-07");
    const tomorrow = morningTelegramMessage("2026-12-08");
    const studyToday = studyTipsList.find((tip) => today.includes(tip));
    const studyTomorrow = studyTipsList.find((tip) => tomorrow.includes(tip));
    const financeToday = financeTipsList.find((tip) => today.includes(tip));
    const financeTomorrow = financeTipsList.find((tip) => tomorrow.includes(tip));
    const motivationToday = motivationList.find((line) => today.includes(line));
    const motivationTomorrow = motivationList.find((line) => tomorrow.includes(line));
    expect(studyToday).toBeTruthy();
    expect(studyTomorrow).toBeTruthy();
    expect(studyToday).not.toBe(studyTomorrow);
    expect(financeToday).not.toBe(financeTomorrow);
    expect(motivationToday).not.toBe(motivationTomorrow);
  });

  it("nunca vaza dado sensível de Bem-estar, mesmo quando passado", () => {
    const message = morningTelegramMessage("2026-12-07", {
      checkins: [{ date: "2026-12-07", mood: 1, note: "SEGREDO-HUMOR" }],
      alcohol: [{ date: "2026-12-06", doses: 5, type: "cerveja" }],
      intimacy: [{ date: "2026-12-06", context: "SEGREDO-INTIMO" }],
      triggers: [{ date: "2026-12-07", what: "SEGREDO-GATILHO" }]
    });
    expect(message).not.toContain("SEGREDO-HUMOR");
    expect(message).not.toContain("SEGREDO-INTIMO");
    expect(message).not.toContain("SEGREDO-GATILHO");
    expect(message).not.toContain("5 doses");
  });

  it("inclui o resumo do mês quando recebe os totais de Finanças", () => {
    const message = morningTelegramMessage("2026-12-07", {
      finance: { incomeCents: 250000, expenseCents: 16000, balanceCents: 234000 }
    });
    expect(message).toContain("R$ 2.340,00");
    expect(message).toContain("R$ 160,00");
  });

  it("lembra da lei do álcool zero enquanto ela está em vigor, e some depois que vence", () => {
    expect(morningTelegramMessage("2026-12-07")).toContain("⚖️ O tribunal lembra: lei do álcool zero valendo até 07/12/2027.");
    expect(morningTelegramMessage("2027-12-07")).toContain("⚖️ O tribunal lembra: lei do álcool zero valendo até 07/12/2027.");
    expect(morningTelegramMessage("2027-12-08")).not.toContain("tribunal lembra");
    expect(morningTelegramMessage("2027-12-08").length).toBeLessThan(800);
  });

  it("avisa da audiência do tribunal só no dia dela", () => {
    const hearings = [{
      id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Trocar os pneus do carro por R$ 480,00",
      caseType: "carro", originalVerdict: "negado", argument: "Preciso do carro.",
      appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "aguardando",
      decision: null, reason: "", externalReview: "", decidedAt: ""
    }];
    const message = morningTelegramMessage("2026-12-10", { hearings });
    expect(message).toContain("⚖️ Hoje tem audiência do tribunal sobre: Trocar os pneus do carro por R$ 480,00.");
    expect(message.length).toBeLessThan(800);
    expect(morningTelegramMessage("2026-12-09", { hearings })).not.toContain("Hoje tem audiência");
    expect(morningTelegramMessage("2026-12-10", { hearings: [] })).not.toContain("Hoje tem audiência");
  });

  it("menciona a decisão da audiência no dia em que ela foi decidida (Fase 15)", () => {
    const hearings = [{
      id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Trocar os pneus do carro por R$ 480,00",
      caseType: "carro", originalVerdict: "negado", argument: "Preciso do carro.",
      appealDate: "2026-12-07", hearingDate: "2026-12-10", status: "realizada",
      decision: "permitido", reason: "Ferramenta de trabalho.", externalReview: "", sources: "AA — aa.org.br", jury: null, decidedAt: "2026-12-10"
    }];
    const message = morningTelegramMessage("2026-12-10", { hearings });
    expect(message).toContain("⚖️ Audiência decidida: Trocar os pneus do carro por R$ 480,00 — ✅ Permitido.");
    expect(morningTelegramMessage("2026-12-11", { hearings })).not.toContain("Audiência decidida");
  });

  it("não quebra com data inválida e sem dados", () => {
    const message = morningTelegramMessage("não-é-data");
    expect(message).toContain("🌅 Bom dia!");
    expect(message).toContain("✅ Tarefas de hoje:");
    expect(message.length).toBeLessThan(800);
  });
});

describe("telegram-morning.py (Fase 7)", () => {
  it("gera a mesma mensagem que o app.js em dry-run e não envia nada", () => {
    const script = "/home/hatch/workspace/goals/meus-estudos-system-improvement/hidden_files/telegram-morning.py";
    const output = execFileSync("python3", [script, "--date", "2026-12-07", "--dry-run"], { encoding: "utf8" });
    const printed = output.split("\n[dry-run")[0].trimEnd();
    expect(printed).toBe(morningTelegramMessage("2026-12-07"));
    expect(output).toContain("[dry-run: nada enviado");
  });
});
