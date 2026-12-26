// Fase 101 — fuso do voto à noite: pedido feito depois das 21h no
// Recife nasce com requestedAt em UTC já no dia seguinte; a data da
// proposta saía "amanhã" e o voto daquela mesma noite caía em
// "data-invalida". A votação passa a tratar proposta no futuro como
// proposta de hoje, e os "hoje" de reserva do Tribunal usam a data
// do Recife (studyDateValue), não a data UTC.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") { depth -= 1; if (!depth) return source.slice(start, i + 1); }
  }
  throw new Error(name);
}
const studyDateValueSource = app.match(/const studyDateValue = \(date = new Date\(\)\) => \{[\s\S]*?\n\};/)?.[0];
expect(studyDateValueSource).toBeTruthy();
const t = new Function(
  studyDateValueSource + ";" +
  'const TRIBUNAL_LAW_POWER_ORDER = ["religiao", "ciencia", "historia"];' +
  ["tribunalIsValidDate", "tribunalLawNextPower", "tribunalLawVote"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { studyDateValue, tribunalLawVote };"
)();

describe("Fase 101 — voto à noite não cai em data inválida por fuso", () => {
  it("22h no Recife ainda é hoje no Recife, embora UTC já seja amanhã", () => {
    // 2026-12-23T01:00:00Z = 22h de 22/12 no Recife (UTC-3).
    const noite = new Date("2026-12-23T01:00:00Z");
    expect(noite.toISOString().slice(0, 10)).toBe("2026-12-23");
    expect(t.studyDateValue(noite)).toBe("2026-12-22");
  });

  it("primeiro voto na mesma noite do pedido (proposta 'amanhã' em UTC) é aceito", () => {
    const result = t.tribunalLawVote({}, "religiao", "aprovado", "Li o que ele escreveu.", "2026-12-22", "2026-12-23");
    expect(result.ok).toBe(true);
    expect(result.votes.religiao.date).toBe("2026-12-22");
  });

  it("Malaca também vota na mesma noite do pedido", () => {
    const result = t.tribunalLawVote({}, "malaca", "aprovado", "Versão da Ministra.", "2026-12-22", "2026-12-23");
    expect(result.ok).toBe(true);
    expect(result.votes.malaca.date).toBe("2026-12-22");
  });

  it("regra de um ministro por dia continua valendo", () => {
    const votes = { religiao: { decision: "aprovado", reason: "ok", date: "2026-12-22" } };
    const sameDay = t.tribunalLawVote(votes, "ciencia", "aprovado", "ok", "2026-12-22", "2026-12-22");
    expect(sameDay.ok).toBe(false);
    expect(sameDay.error).toBe("mesmo-dia");
    const nextDay = t.tribunalLawVote(votes, "ciencia", "aprovado", "ok", "2026-12-23", "2026-12-22");
    expect(nextDay.ok).toBe(true);
  });

  it("nenhum 'hoje' de reserva do Tribunal usa mais a data UTC", () => {
    expect(app).not.toContain("new Date().toISOString().slice(0, 10)");
    expect(app).not.toContain("requestedAt.slice(0, 10);\n  const lock");
    expect(sw).toContain("meus-estudos-v93");
  });
});
