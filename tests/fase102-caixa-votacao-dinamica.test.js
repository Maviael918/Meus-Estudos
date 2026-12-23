// Fase 102 — caixa de votação dinâmica (pedido dele em 23/12/2026:
// "tá muito simples", não viu opção de votar): martelo grande,
// 4 cadeiras, placar grande, botões enormes de votar na pauta do
// seguro e nas leis. Nenhuma regra muda.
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
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  "const tribunalIsValidDate = (d) => typeof d === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d);" +
  ["tribunalLawPowerLabel", "tribunalLawNextPower", "tribunalLawVoteLabel",
   "tribunalLawScoreboard", "tribunalVoteBoxState", "tribunalLawVote",
   "tribunalCorteMaiorPautaVote"].map((n) => extractFunction(app, n)).join(";") +
  ";return { tribunalVoteBoxState, tribunalCorteMaiorPautaVote };"
)();
const seguro = {
  id: "pauta-seguro", title: "Ativar o seguro?", text: "ctx",
  status: "aguardando-presidente", createdAt: "2026-12-22T22:18:00.000Z",
  votes: {
    malaca: { decision: "ativar", reason: "risco maior", date: "2026-12-22" },
    ciencia: { decision: "abstencao", reason: "risco real, aperto real", date: "2026-12-22" }
  }
};

describe("Fase 102 — caixa de votação dinâmica", () => {
  it("pauta do seguro: placar 1 a 0, Leon abstenção, Rafael/Helena aguardando, não fechada", () => {
    const state = t.tribunalVoteBoxState(seguro.votes, "pauta");
    expect(state.score).toBe("1 a 0");
    expect(state.closed).toBe(false);
    expect(state.favorLabel).toBe("ATIVAR");
    expect(state.againstLabel).toBe("NÃO ATIVAR");
    const byId = Object.fromEntries(state.chips.map((c) => [c.powerId, c.state]));
    expect(byId).toEqual({ religiao: "aguardando", ciencia: "abstencao", historia: "aguardando", malaca: "favoravel" });
  });
  it("votar na pauta respeita ordem/dias/motivo: Rafael hoje, Helena só amanhã, fecha nos 4", () => {
    // Helena fora da ordem (Rafael é o próximo)
    expect(t.tribunalCorteMaiorPautaVote([seguro], "pauta-seguro", "historia", "ativar", "versão", "2026-12-23").error)
      .toBe("poder-fora-da-ordem");
    // sem versão escrita não vota (abstenção também exige)
    expect(t.tribunalCorteMaiorPautaVote([seguro], "pauta-seguro", "religiao", "abstencao", "  ", "2026-12-23").error)
      .toBe("motivo-vazio");
    const r1 = t.tribunalCorteMaiorPautaVote([seguro], "pauta-seguro", "religiao", "ativar", "fé e prudência", "2026-12-23");
    expect(r1.ok).toBe(true);
    expect(r1.outcome).toBe("aguardando");
    expect(r1.state.score).toBe("2 a 0");
    // Helena no mesmo dia: barrada (um por dia)
    expect(t.tribunalCorteMaiorPautaVote(r1.items, "pauta-seguro", "historia", "nao-ativar", "história", "2026-12-23").error)
      .toBe("mesmo-dia");
    const r2 = t.tribunalCorteMaiorPautaVote(r1.items, "pauta-seguro", "historia", "nao-ativar", "passado pesa", "2026-12-24");
    expect(r2.ok).toBe(true);
    expect(r2.outcome).toBe("fechada");
    expect(r2.state.resultText).toContain("ATIVAR venceu por 2 a 1");
    // pauta continua aguardando o Presidente (placar não decide por ele)
    expect(r2.item.status).toBe("aguardando-presidente");
  });
  it("empate 2 a 2 mantém como está; lei usa APROVAR/REPROVAR", () => {
    const tie = t.tribunalVoteBoxState({
      religiao: { decision: "aprovado" }, ciencia: { decision: "aprovado" },
      historia: { decision: "reprovado" }, malaca: { decision: "reprovado" }
    }, "criacao");
    expect(tie.closed).toBe(true);
    expect(tie.resultText).toContain("Empate 2 a 2");
    expect(tie.favorLabel).toBe("APROVAR");
  });
  it("interface: martelo, cadeiras, placar grande, botões enormes, som e fogos", () => {
    expect(app).toContain("tribunal-vote-box");
    expect(app).toContain("tribunal-vote-gavel");
    expect(app).toContain("tribunal-vote-chairs");
    expect(app).toContain("tribunal-vote-big-score");
    expect(app).toContain("🗳️ VOTAR AGORA");
    expect(app).toContain("tribunalCorteMaiorPautaVoteFormElement(entry, today, \"pautas\")");
    expect(app).toContain("tribunalCorteMaiorPautaVoteFormElement(entry, today, \"corte\")");
    expect(app).toContain("function showTribunalGavelVote(options)");
    expect(app).toContain('playFeedbackSound(closed ? "gavel3" : "gavel")');
    expect(app).toContain("celebrationFireworks()");
    expect(app).toContain("gavel: [");
    expect(app).toContain("gavel3: [");
    // som respeita liga/desliga existente
    expect(app).toContain("if (!feedbackSoundOn) return false;");
    expect(tema).toContain(".tribunal-vote-chair.is-voted");
    expect(tema).toContain("@keyframes tribunal-gavel-bang");
    expect(tema).toContain("@keyframes tribunal-gavel-bang3");
    expect(tema).toContain("pointer-events: none");
    expect(tema).toContain(".tribunal-vote-big-button");
    expect(tema).toContain("min-height: 68px");
    expect(sw).toContain("meus-estudos-v84");
  });
});
