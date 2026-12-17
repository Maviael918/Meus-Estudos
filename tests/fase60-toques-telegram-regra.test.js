import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Fase 60 (manutenção diária 2026-12-16) — alinha a regra dos toques de
// inatividade no Telegram que aparece no site com o teto que ele pediu em
// 2026-12-15 e que o script de envio já cumpre: no máximo 2 toques por
// dia, pelo menos 4 horas entre um e outro, só depois de mais de 2 horas
// sem abrir, entre 7h e 21h. Antes, a função espelhada no app.js e o
// painel de lembretes ainda descreviam a regra antiga (um toque a cada
// período de 2 horas sem abrir, sem teto diário).

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const nudgeSource = app.match(/const ACTIVITY_NUDGE_AFTER_MS = [^;]+;/)?.[0];
expect(nudgeSource).toBeTruthy();

const { shouldNudge } = new Function(
  nudgeSource + ";" +
  extractFunction(app, "recifeHour") + ";" +
  extractFunction(app, "shouldNudge") + ";" +
  "return { shouldNudge };"
)();

const at = (iso) => new Date(iso);

describe("shouldNudge — teto de 2 toques por dia (Fase 60)", () => {
  it("com 2 toques já enviados hoje, não manda o terceiro", () => {
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null, 2)).toBe(false);
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null, 3)).toBe(false);
  });

  it("com 0 ou 1 toque hoje, ainda pode mandar (respeitadas as outras regras)", () => {
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null, 0)).toBe(true);
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null, 1)).toBe(true);
    // Sem o contador (chamada antiga), o comportamento anterior se mantém.
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null)).toBe(true);
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null, "não-é-número")).toBe(true);
  });

  it("exige pelo menos 4 horas entre um toque e outro no mesmo dia", () => {
    // Toque às 9h, abriu às 9h30, agora 13h: mais de 2h sem abrir, mas só
    // 4h do toque anterior no limite exato — 3h59 bloqueia, 4h libera.
    expect(shouldNudge("2026-12-07T09:30:00-03:00", at("2026-12-07T12:59:00-03:00"), "2026-12-07T09:00:00-03:00", 1)).toBe(false);
    expect(shouldNudge("2026-12-07T09:30:00-03:00", at("2026-12-07T13:00:00-03:00"), "2026-12-07T09:00:00-03:00", 1)).toBe(true);
  });

  it("toque de ontem à noite não bloqueia o de hoje de manhã pelo intervalo de 4h", () => {
    expect(shouldNudge("2026-12-07T20:30:00-03:00", at("2026-12-08T07:30:00-03:00"), "2026-12-07T20:00:00-03:00", 0)).toBe(true);
  });

  it("as regras antigas continuam valendo junto com o teto", () => {
    // Menos de 2h sem abrir: não manda, mesmo sem nenhum toque hoje.
    expect(shouldNudge("2026-12-07T12:00:00-03:00", at("2026-12-07T13:00:00-03:00"), null, 0)).toBe(false);
    // Fora de 7h–21h: não manda.
    expect(shouldNudge("2026-12-07T18:00:00-03:00", at("2026-12-07T21:30:00-03:00"), null, 0)).toBe(false);
    // Já houve toque desde a última abertura: não repete.
    expect(shouldNudge("2026-12-07T10:00:00-03:00", at("2026-12-07T15:00:00-03:00"), "2026-12-07T12:30:00-03:00", 1)).toBe(false);
  });
});

describe("painel de lembretes mostra a regra atual (Fase 60)", () => {
  it("diz o teto de 2 por dia, o intervalo de 4 horas e o que não conta", () => {
    expect(index).toContain('id="telegram-nudge-rule"');
    expect(index).toContain("Toque no Telegram quando você fica sem abrir");
    expect(index).toContain("<strong>2 por dia</strong>");
    expect(index).toContain("<strong>4 horas</strong>");
    expect(index).toContain("mais de 2 horas sem abrir e entre 7h e 21h");
    expect(index).toContain("O bom-dia, a dica do dia e o resumo do Tribunal não contam nesse limite.");
  });

  it("o comentário da regra no app.js não descreve mais a regra antiga sem teto", () => {
    expect(app).toContain("no\n// máximo 2 toques por dia e pelo menos 4 horas entre um toque e outro no");
    expect(app).toContain("não é mais de 2 em 2 horas");
  });

  it("cache atualizado para o iPhone buscar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v57");
  });
});
