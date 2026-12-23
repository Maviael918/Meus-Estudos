// Fase 64 (pedido dele 2026-12-16) — extinção da lei por canetada
// do Presidente: leva 3 dias de votação dos 3 poderes (um por dia,
// maioria decide), a lei continua em vigor durante a votação com
// selo, se aprovada fica extinta e some do livrinho/históricos, e
// lei com trâmite julgado não pode ser extinta.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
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

const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const tribunal = new Function(
  decreeCategoriesSource + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawVoteLabel") + ";" +
  extractFunction(app, "tribunalLawScoreboard") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalPresidentDecreeOpen") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalDecreeCategory") + ";" +
  extractFunction(app, "tribunalDecreeCategoryLabel") + ";" +
  extractFunction(app, "tribunalDecreeAppealDate") + ";" +
  extractFunction(app, "tribunalPresidentDecreeWaitingAppeal") + ";" +
  extractFunction(app, "tribunalDecreeAppealAvailable") + ";" +
  extractFunction(app, "tribunalDecreeStatusLine") + ";" +
  extractFunction(app, "tribunalAdvogadoDecreeNote") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalLawExtinctionOpen") + ";" +
  extractFunction(app, "tribunalVisibleLaws") + ";" +
  extractFunction(app, "tribunalLawHasJudgedCase") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "tribunalRequestLawExtinction") + ";" +
  extractFunction(app, "tribunalVoteLawExtinction") + ";" +
  extractFunction(app, "tribunalLawBookBadge") + ";" +
  extractFunction(app, "tribunalLawBookShortLine") + ";" +
  "return { tribunalLawStatus, tribunalLawExtinctionOpen, tribunalVisibleLaws, tribunalLawHasJudgedCase, tribunalRequestLawExtinction, tribunalVoteLawExtinction, tribunalLawBookBadge, tribunalLawBookShortLine, tribunalLawScoreboard };"
)();

const baseLaw = () => ({
  id: "lei-teste", number: 9, title: "Lei teste", status: "ativa",
  startDate: "2026-12-01", endDate: "2027-12-01", descricao: "desc",
  pendingChange: null, reviewRequests: [], presidentDecrees: [],
  extinctionRequests: [], history: []
});
const now = new Date("2026-12-16T12:00:00Z");

function request(law = baseLaw(), ctx = { cases: [], accusations: [] }) {
  const result = tribunal.tribunalRequestLawExtinction(law, "Não faz mais sentido", now, ctx);
  expect(result.ok).toBe(true);
  return result;
}

describe("Fase 64 — extinção por canetada", () => {
  it("botão aparece na lei em vigor e pede motivo escrito", () => {
    expect(app).toContain('"🖊️ Extinguir lei por canetada"');
    expect(app).toContain("tribunalLawExtinctionForm(law, today)");
    expect(app).toContain("Motivo da extinção (obrigatório — a corte lê antes de votar)");
    expect(css).toContain(".tribunal-law-extinction-toggle { width: 100%; min-height: 56px; }");
    expect(tribunal.tribunalRequestLawExtinction(baseLaw(), "  ", now, {}).error).toBe("motivo-vazio");
    expect(tribunal.tribunalRequestLawExtinction({ ...baseLaw(), status: "proposta" }, "x", now, {}).error).toBe("lei-nao-em-vigor");
  });

  it("bloqueia lei com trâmite julgado (caso, acusação julgada, condenação)", () => {
    const law = baseLaw();
    expect(tribunal.tribunalLawHasJudgedCase(law, [{ id: "c1", lawId: law.id, verdict: "negado" }], [])).toBe(true);
    expect(tribunal.tribunalLawHasJudgedCase(law, [{ id: "c2", lawId: "outra", verdict: "negado", condenacao: { lawId: law.id } }], [])).toBe(true);
    expect(tribunal.tribunalLawHasJudgedCase(law, [{ id: "c3", lawId: "outra", verdict: "negado" }], [{ lawId: law.id, caseId: "c3" }])).toBe(true);
    expect(tribunal.tribunalLawHasJudgedCase(law, [], [])).toBe(false);
    const blocked = tribunal.tribunalRequestLawExtinction(law, "quero", now, { cases: [{ id: "c1", lawId: law.id, verdict: "negado" }], accusations: [] });
    expect(blocked).toEqual({ ok: false, error: "tramite-julgado" });
    expect(app).toContain("já houve trâmite julgado com ela");
    expect(app).toContain("toggle.disabled = true;");
  });

  it("durante a votação a lei segue em vigor com selo e placar", () => {
    const { law } = request();
    expect(law.status).toBe("ativa");
    expect(tribunal.tribunalLawStatus(law, "2026-12-16")).toBe("ativa");
    expect(tribunal.tribunalLawBookBadge(law, "2026-12-16").label).toContain("Extinção aguardando votação — lei ainda em vigor");
    expect(tribunal.tribunalLawBookShortLine(law, "2026-12-16")).toContain("continua em vigor");
    const board = tribunal.tribunalLawScoreboard({}, "extincao");
    expect(board.score).toBe("0 a 0");
    expect(board.chips).toHaveLength(4); // Fase 65: placar dos 4 ministros
    expect(board.chips[3].label).toBe("Malaca — Ministra do Presidente");
  });

  it("um poder por dia em dias distintos, na ordem", () => {
    const { law, request: req } = request();
    const v1 = tribunal.tribunalVoteLawExtinction(law, req.id, "religiao", "extinguir", "versão religião", "2026-12-16");
    expect(v1.ok).toBe(true);
    expect(v1.outcome).toBe("aguardando");
    const sameDay = tribunal.tribunalVoteLawExtinction(v1.law, req.id, "ciencia", "extinguir", "versão ciência", "2026-12-16");
    expect(sameDay.ok).toBe(false);
    expect(sameDay.error).toBe("mesmo-dia");
    const outOfOrder = tribunal.tribunalVoteLawExtinction(v1.law, req.id, "historia", "extinguir", "versão história", "2026-12-17");
    expect(outOfOrder.ok).toBe(false);
    expect(outOfOrder.error).toBe("poder-fora-da-ordem");
  });

  it("maioria aprova: extinta e some das listas/históricos", () => {
    const { law, request: req } = request();
    let current = tribunal.tribunalVoteLawExtinction(law, req.id, "religiao", "extinguir", "sim", "2026-12-16").law;
    current = tribunal.tribunalVoteLawExtinction(current, req.id, "ciencia", "manter", "não", "2026-12-17").law;
    const third = tribunal.tribunalVoteLawExtinction(current, req.id, "historia", "extinguir", "sim", "2026-12-18");
    expect(third.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const final = tribunal.tribunalVoteLawExtinction(third.law, req.id, "malaca", "abstencao", "a Ministra Malaca se abstém", "2026-12-18");
    expect(final.outcome).toBe("extinta");
    expect(final.law.status).toBe("extinta");
    expect(tribunal.tribunalLawStatus(final.law, "2026-12-18")).toBe("extinta");
    expect(tribunal.tribunalVisibleLaws([final.law, baseLaw()])).toHaveLength(1);
    expect(app).toContain("const visibleLaws = tribunalVisibleLaws(tribunalData.laws);");
    expect(app).toContain('law.status === "extinta") return null;');
  });

  it("maioria rejeita ou empata: lei continua como estava", () => {
    const { law, request: req } = request();
    let current = tribunal.tribunalVoteLawExtinction(law, req.id, "religiao", "manter", "não", "2026-12-16").law;
    current = tribunal.tribunalVoteLawExtinction(current, req.id, "ciencia", "manter", "não", "2026-12-17").law;
    const third = tribunal.tribunalVoteLawExtinction(current, req.id, "historia", "extinguir", "sim", "2026-12-18");
    expect(third.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const final = tribunal.tribunalVoteLawExtinction(third.law, req.id, "malaca", "abstencao", "a Ministra Malaca se abstém", "2026-12-18");
    expect(final.outcome).toBe("rejeitada");
    expect(final.law.status).toBe("ativa");
    expect(tribunal.tribunalVisibleLaws([final.law])).toHaveLength(1);

    const second = request(baseLaw());
    let tie = tribunal.tribunalVoteLawExtinction(second.law, second.request.id, "religiao", "extinguir", "sim", "2026-12-16").law;
    tie = tribunal.tribunalVoteLawExtinction(tie, second.request.id, "ciencia", "manter", "não", "2026-12-17").law;
    const tieThird = tribunal.tribunalVoteLawExtinction(tie, second.request.id, "historia", "abstencao", "sem motivo no momento", "2026-12-18");
    expect(tieThird.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const tieFinal = tribunal.tribunalVoteLawExtinction(tieThird.law, second.request.id, "malaca", "abstencao", "a Ministra Malaca também se abstém", "2026-12-18");
    expect(tieFinal.outcome).toBe("empatada");
    expect(tieFinal.law.status).toBe("ativa");
  });

  it("sincroniza sem migração e cache sobe", () => {
    expect(app).toContain("extinctionRequests: Array.isArray(item.extinctionRequests)");
    expect(app).toContain('["ativa", "expirada", "proposta", "extinta"]');
    expect(sw).toContain("meus-estudos-v79");
  });
});
