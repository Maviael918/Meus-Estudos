// Fase 76 (pedido dele em 2026-12-17): Helena não conseguiu votar,
// disse só amanhã. A regra de 3 dias vale sempre, mas por erro ou
// divergência abre-se UMA exceção para liberar a votação no mesmo
// dia — com trava de 30 dias entre exceções e motivo escrito.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const dark = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  "const TRIBUNAL_VOTING_EXCEPTION_LOCK_DAYS = 30;" +
  ["tribunalFormatDate", "tribunalIsValidDate", "tribunalLawPowerLabel",
   "tribunalLawNextPower", "tribunalLawVote", "tribunalUid",
   "tribunalVotingExceptionsSorted", "tribunalVotingExceptionLock",
   "tribunalVotingExceptionStatusLine", "tribunalVotingExceptionOpenFor",
   "tribunalOpenVotingException", "tribunalVotingExceptionMarkUsed"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalLawVote, tribunalVotingExceptionLock, tribunalVotingExceptionStatusLine, tribunalVotingExceptionOpenFor, tribunalOpenVotingException, tribunalVotingExceptionMarkUsed };"
)();

const votes = {
  religiao: { decision: "derrubar", reason: "Não.", date: "2026-12-16" },
  ciencia: { decision: "derrubar", reason: "Não.", date: "2026-12-17" },
  malaca: { decision: "derrubar", reason: "Não.", date: "2026-12-16" }
};
const input = {
  lawId: "lei-1", lawLabel: "Lei nº 001 — Álcool", kind: "canetada",
  powerId: "historia", reason: "Helena não conseguiu votar, disse só amanhã — divergência neste caso.",
  openedBy: "Presidente Maviael"
};

describe("Fase 76 — exceção de votação com trava de 30 dias", () => {
  it("sem exceção, Helena só vota amanhã (regra de 3 dias vale sempre)", () => {
    const result = t.tribunalLawVote(votes, "historia", "derrubar", "Versão.", "2026-12-17", "2026-12-15", ["manter", "derrubar", "abstencao"]);
    expect(result.ok).toBe(false);
    expect(result.error).toBe("mesmo-dia");
  });

  it("exceção aberta libera o voto da Helena no mesmo dia", () => {
    const opened = t.tribunalOpenVotingException([], input, "2026-12-17", new Date("2026-12-17T15:00:00Z"));
    expect(opened.ok).toBe(true);
    expect(opened.exception.status).toBe("aberta");
    expect(opened.exception.openedBy).toBe("Presidente Maviael");
    const open = t.tribunalVotingExceptionOpenFor(opened.exceptions, "lei-1", "canetada", "historia");
    expect(open.id).toBe(opened.exception.id);
    const result = t.tribunalLawVote(votes, "historia", "derrubar", "Versão da Helena.", "2026-12-17", "2026-12-15", ["manter", "derrubar", "abstencao"], { allowSameDay: Boolean(open) });
    expect(result.ok).toBe(true);
    expect(result.votes.historia.date).toBe("2026-12-17");
    const used = t.tribunalVotingExceptionMarkUsed(opened.exceptions, open.id, "2026-12-17");
    expect(used[0].status).toBe("usada");
    expect(used[0].usedDate).toBe("2026-12-17");
  });

  it("motivo é obrigatório", () => {
    const result = t.tribunalOpenVotingException([], { ...input, reason: "  " }, "2026-12-17");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("motivo-vazio");
  });

  it("segunda exceção dentro de 30 dias fica bloqueada com a data", () => {
    const first = t.tribunalOpenVotingException([], input, "2026-12-17");
    expect(first.ok).toBe(true);
    const second = t.tribunalOpenVotingException(first.exceptions, { ...input, lawId: "lei-2" }, "2027-01-10");
    expect(second.ok).toBe(false);
    expect(second.error).toBe("trava-excecao");
    expect(second.nextDate).toBe("2027-01-16");
    const lock = t.tribunalVotingExceptionLock(first.exceptions, "2027-01-10");
    expect(lock.locked).toBe(true);
    expect(lock.daysLeft).toBe(6);
    expect(t.tribunalVotingExceptionStatusLine(first.exceptions, "2027-01-10")).toContain("16/01/2027");
  });

  it("depois de 30 dias a exceção libera de novo", () => {
    const first = t.tribunalOpenVotingException([], input, "2026-12-17");
    const again = t.tribunalOpenVotingException(first.exceptions, { ...input, lawId: "lei-2" }, "2027-01-16");
    expect(again.ok).toBe(true);
    expect(again.exceptions).toHaveLength(2);
  });

  it("não abre duas exceções para o mesmo ministro na mesma votação", () => {
    const first = t.tribunalOpenVotingException([], input, "2026-12-17");
    const dup = t.tribunalOpenVotingException(first.exceptions, input, "2026-12-17");
    expect(dup.ok).toBe(false);
    expect(dup.error).toBe("excecao-ja-aberta");
  });

  it("tela: botão claro, histórico, trava e pauta mostram a exceção", () => {
    expect(app).toContain("🔓 Abrir exceção de votação");
    expect(app).toContain("Histórico de exceções:");
    expect(app).toContain("exceção de votação aberta");
    expect(app).toContain("votingExceptions: cleanVotingExceptions");
    expect(app).toContain("allowSameDay: Boolean(openException && voterPower === nextPower)");
    expect(css).toContain(".tribunal-voting-exception-open");
    expect(dark).toContain(".tribunal-voting-exception");
  });

  it("cache sobe para v58", () => {
    expect(sw).toContain("meus-estudos-v88");
  });
});
