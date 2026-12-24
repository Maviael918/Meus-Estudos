// Fase 100 — votos FORMAIS dos ministros na pauta do seguro:
// ele apontou em 22/12/2026 que o voto do Leon (e o da Malaca)
// só aparecia na descrição, não como voto no placar.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const tema = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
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
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  (app.match(/const TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_VOTOS = \{[\s\S]*?\n\};/)?.[0] || "") + ";" +
  ["tribunalLawPowerLabel", "tribunalLawVoteLabel", "tribunalLawScoreboard"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalLawVoteLabel, tribunalLawScoreboard, TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_VOTOS };"
)();

describe("Fase 100 — votos formais na pauta do seguro", () => {
  it("Malaca ATIVAR e Leon ABSTENÇÃO registrados como voto, Rafael/Helena sem voto inventado", () => {
    const votes = t.TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_VOTOS;
    expect(votes.malaca.decision).toBe("ativar");
    expect(votes.malaca.date).toBe("2026-12-22");
    expect(votes.ciencia.decision).toBe("abstencao");
    expect(votes.ciencia.reason).toContain("risco real do carro, mas também aperto real no bolso");
    expect(votes.ciencia.reason).toContain("não achei justo cravar 'sim'");
    expect(votes.religiao).toBeUndefined();
    expect(votes.historia).toBeUndefined();
  });
  it("placar formal: 1 a 0, 1 abstenção, 2 aguardando, chips nome+cargo", () => {
    const board = t.tribunalLawScoreboard(t.TRIBUNAL_CORTE_MAIOR_SEGURO_GOL_VOTOS, "pauta");
    expect(board.score).toBe("1 a 0");
    expect(board.abstencao).toBe(1);
    expect(board.aguardando).toBe(2);
    const byId = Object.fromEntries(board.chips.map((chip) => [chip.powerId, chip]));
    expect(byId.malaca.label).toContain("Malaca — Ministra do Presidente");
    expect(byId.malaca.state).toBe("favoravel");
    expect(byId.ciencia.label).toContain("Leon — Ministro da Neurociência");
    expect(byId.ciencia.state).toBe("abstencao");
    expect(byId.religiao.label).toContain("Rafael — Ministro da Religião");
    expect(byId.religiao.state).toBe("aguardando");
    expect(byId.historia.label).toContain("Helena — Ministra da História");
    expect(byId.historia.state).toBe("aguardando");
    expect(t.tribunalLawVoteLabel("ativar", "pauta")).toBe("votou ATIVAR");
    expect(t.tribunalLawVoteLabel("abstencao", "pauta")).toBe("absteve-se");
  });
  it("backfill idempotente nos dados dele e placar nas Pautas e na Corte Maior", () => {
    // Normalização preserva votes da pauta e completa os que faltam
    // na pauta do seguro já existente, sem sobrescrever.
    expect(app).toContain("votes: cleanCortePautaVotes(item.votes)");
    expect(app).toContain('if (!item.votes.malaca) item.votes.malaca = { decision: "ativar"');
    expect(app).toContain('if (!item.votes.ciencia) item.votes.ciencia = { decision: "abstencao"');
    expect(app).toContain("function tribunalCorteMaiorPautaVotesElements(item)");
    expect(app).toContain('tribunalLawScoreboardElement(votes, "pauta")');
    expect(app).toContain("ainda não votou — aguardando");
    // Renderizado na página Pautas, na pauta da Corte Maior e no
    // cartão da decisão da Corte Maior.
    expect(app.match(/tribunalCorteMaiorPautaVotesElements\(entry\)/g)).toHaveLength(2);
    expect(app).toContain("tribunalCorteMaiorPautaVotesElements(matchingPauta)");
    // Contraste/fonte grande dos chips e versões no cartão navy.
    expect(tema).toContain(".tribunal-corte-pauta-vote");
    expect(tema).toContain(".tribunal-pauta-item .tribunal-law-score-chip");
    expect(sw).toContain("meus-estudos-v87");
  });
});
