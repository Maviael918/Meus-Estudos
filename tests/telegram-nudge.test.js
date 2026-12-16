import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const nudgeSource = app.match(/const ACTIVITY_NUDGE_AFTER_MS = [^;]+;/)?.[0];
expect(nudgeSource).toBeTruthy();

// Concatenação (não template literal): as funções usam ${} em outros
// trechos do arquivo, mas aqui só juntamos o que foi extraído.
const { shouldNudge, nudgeTelegramMessage } = new Function(
  nudgeSource + ";" +
  extractFunction(app, "recifeHour") + ";" +
  extractFunction(app, "shouldNudge") + ";" +
  extractFunction(app, "nudgeTelegramMessage") + ";" +
  "return { shouldNudge, nudgeTelegramMessage };"
)();

// Horários em -03:00 (America/Sao_Paulo, sem horário de verão em 2026).
const at = (iso) => new Date(iso);

describe("shouldNudge (Fase 8)", () => {
  it("não manda antes de 2 horas sem abrir", () => {
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T11:59:00-03:00"), null)).toBe(false);
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T12:00:00-03:00"), null)).toBe(false);
  });

  it("manda depois de mais de 2 horas sem abrir", () => {
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T12:00:01-03:00"), null)).toBe(true);
    expect(shouldNudge("2026-12-06T20:00:00-03:00", at("2026-12-07T10:00:00-03:00"), null)).toBe(true);
  });

  it("só manda entre 7h e 21h", () => {
    expect(shouldNudge("2026-12-07T03:00:00-03:00", at("2026-12-07T06:59:00-03:00"), null)).toBe(false);
    expect(shouldNudge("2026-12-07T04:00:00-03:00", at("2026-12-07T07:00:00-03:00"), null)).toBe(true);
    expect(shouldNudge("2026-12-07T18:00:00-03:00", at("2026-12-07T20:59:00-03:00"), null)).toBe(true);
    expect(shouldNudge("2026-12-07T18:00:00-03:00", at("2026-12-07T21:00:00-03:00"), null)).toBe(false);
    expect(shouldNudge("2026-12-07T19:00:00-03:00", at("2026-12-07T23:30:00-03:00"), null)).toBe(false);
  });

  it("não repete o toque até o usuário abrir o sistema de novo", () => {
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), "2026-12-07T12:30:00-03:00")).toBe(false);
  });

  it("volta a mandar depois que o usuário abre de novo, some por mais de 2h e já passaram 4h do toque anterior", () => {
    expect(shouldNudge("2026-12-07T13:00:00-03:00", at("2026-12-07T17:00:00-03:00"), "2026-12-07T12:30:00-03:00", 1)).toBe(true);
  });

  it("não quebra com valores inválidos ou ausentes", () => {
    expect(shouldNudge(null, at("2026-12-07T12:00:00-03:00"), null)).toBe(false);
    expect(shouldNudge("2026-12-07T10:00:00-03:00", "não-é-data", null)).toBe(false);
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T12:30:00-03:00"), "não-é-data")).toBe(true);
  });
});

describe("nudgeTelegramMessage (Fase 8)", () => {
  const message = nudgeTelegramMessage();

  it("é curta, tem o link do sistema e tom leve", () => {
    expect(message.length).toBeLessThan(300);
    expect(message).toContain("https://maviael918.github.io/Meus-Estudos/");
    expect(message).toContain("2 horas");
  });

  it("não tem palavra de culpa nem fala de ponto perdido", () => {
    const lower = message.toLowerCase();
    for (const word of ["falhou", "falha", "perdeu", "esqueceu", "preguiça", "atrasado", "culpa", "vergonha", "desconto", "ponto perdido"]) {
      expect(lower).not.toContain(word);
    }
  });
});

describe("telegram-nudge.py (Fase 8)", () => {
  const script = "/home/hatch/workspace/goals/meus-estudos-system-improvement/hidden_files/telegram-nudge.py";
  const stateFile = join(mkdtempSync(join(tmpdir(), "nudge-test-")), "telegram-nudge-state.json");
  writeFileSync(stateFile, JSON.stringify({ last_nudge_at: null }));

  function dryRun(args) {
    return execFileSync("python3", [script, "--dry-run", "--state-file", stateFile, ...args], { encoding: "utf8" });
  }

  it("em dry-run, decide mandar depois de 2h e mostra a mesma mensagem do app.js, sem enviar", () => {
    const output = dryRun(["--last-opened", "2026-12-07T10:00:00-03:00", "--now", "2026-12-07T13:00:00-03:00"]);
    expect(output).toContain("decisão: mandar o toque");
    expect(output).toContain(nudgeTelegramMessage());
    expect(output).toContain("[dry-run: nada enviado");
  });

  it("em dry-run, não manda antes de 2h nem fora do horário", () => {
    expect(dryRun(["--last-opened", "2026-12-07T10:00:00-03:00", "--now", "2026-12-07T11:00:00-03:00"])).toContain("decisão: não mandar");
    expect(dryRun(["--last-opened", "2026-12-07T18:00:00-03:00", "--now", "2026-12-07T22:00:00-03:00"])).toContain("decisão: não mandar");
  });

  it("em dry-run, não manda quando já houve toque desde a última abertura", () => {
    writeFileSync(stateFile, JSON.stringify({ last_nudge_at: "2026-12-07T12:30:00-03:00" }));
    const output = dryRun(["--last-opened", "2026-12-07T10:00:00-03:00", "--now", "2026-12-07T13:00:00-03:00"]);
    expect(output).toContain("decisão: não mandar");
    writeFileSync(stateFile, JSON.stringify({ last_nudge_at: null }));
  });
});
