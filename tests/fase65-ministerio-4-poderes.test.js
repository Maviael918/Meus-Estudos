// Fase 65 (pedido dele 2026-12-16) — Ministério dos 4 Poderes:
// Religião, Ciência e História votam um por dia; a Malaca é a 4ª
// ministra (poder do Presidente), vota a qualquer hora e pode
// propor leis. Decisão só com os 4 votos, maioria decide, empate
// mantém. Votações em andamento aceitam o 4º voto sem perder nada.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const t = new Function(
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTRY_NAME") + ";" +
  extractConst(app, "TRIBUNAL_MINISTERS") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVoteLabel") + ";" +
  extractFunction(app, "tribunalLawScoreboard") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "tribunalNextLawNumber") + ";" +
  extractFunction(app, "tribunalCreateLaw") + ";" +
  extractFunction(app, "tribunalApproveLawCreation") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalPresidentDecreeOpen") + ";" +
  extractFunction(app, "tribunalLawExtinctionOpen") + ";" +
  extractFunction(app, "tribunalVoteLawExtinction") + ";" +
  "return { TRIBUNAL_MINISTERS, TRIBUNAL_MINISTRY_NAME, tribunalLawVote, tribunalLawVoteTally, tribunalLawScoreboard, tribunalCreateLaw, tribunalApproveLawCreation, tribunalVoteLawExtinction };"
)();

const proposal = (extra = {}) => t.tribunalCreateLaw([], {
  title: "Lei teste", reason: "motivo", startDate: "2026-12-16", endDate: "2027-12-16",
  articles: ["Artigo um."], ...extra
}, "2026-12-16").law;

describe("Fase 65 — Ministério dos 4 Poderes", () => {
  it("ministério aparece com 4 ministros nomeados, Malaca incluída", () => {
    expect(t.TRIBUNAL_MINISTRY_NAME).toContain("Ministério dos 4 Poderes");
    expect(t.TRIBUNAL_MINISTERS.map((m) => m.label)).toEqual(["Rafael — Ministro da Religião", "Leon — Ministro da Neurociência", "Helena — Ministra da História", "Malaca — Ministra do Presidente"]);
    expect(html).toContain("🏛️ Ministério dos 4 Poderes");
    expect(html).toContain("＋ Malaca propor lei");
    expect(app).toContain("renderTribunalMinistry");
  });

  it("Malaca vota a qualquer hora, com motivo, sem bloquear o ministro do dia", () => {
    const first = t.tribunalLawVote({}, "malaca", "aprovado", "Versão da Malaca", "2026-12-16", "2026-12-16");
    expect(first.ok).toBe(true);
    const sameDay = t.tribunalLawVote(first.votes, "religiao", "aprovado", "Fé", "2026-12-16", "2026-12-16");
    expect(sameDay.ok).toBe(true);
    expect(t.tribunalLawVote(first.votes, "malaca", "reprovado", "de novo", "2026-12-17", "2026-12-16").ok).toBe(false);
    expect(t.tribunalLawVote({}, "malaca", "aprovado", "  ", "2026-12-16", "2026-12-16").error).toBe("motivo-vazio");
  });

  it("criação só decide com os 4 votos; maioria de 4 aprova", () => {
    let law = proposal();
    law = t.tribunalApproveLawCreation(law, "religiao", "aprovado", "fé", "2026-12-16").law;
    law = t.tribunalApproveLawCreation(law, "ciencia", "aprovado", "ciência", "2026-12-17").law;
    const third = t.tribunalApproveLawCreation(law, "historia", "reprovado", "passado", "2026-12-18");
    expect(third.outcome).toBe("aguardando");
    const fourth = t.tribunalApproveLawCreation(third.law, "malaca", "aprovado", "controle", "2026-12-18");
    expect(fourth.outcome).toBe("aprovado");
    expect(fourth.law.status).toBe("ativa");
  });

  it("empate 2 a 2 não aprova e volta como rascunho", () => {
    let law = proposal();
    law = t.tribunalApproveLawCreation(law, "malaca", "reprovado", "risco", "2026-12-16").law;
    law = t.tribunalApproveLawCreation(law, "religiao", "aprovado", "fé", "2026-12-16").law;
    law = t.tribunalApproveLawCreation(law, "ciencia", "aprovado", "ciência", "2026-12-17").law;
    const end = t.tribunalApproveLawCreation(law, "historia", "reprovado", "passado", "2026-12-18");
    expect(end.outcome).toBe("empatado");
    expect(end.draft).toBeTruthy();
  });

  it("proposta da Malaca nasce identificada como da Ministra Malaca", () => {
    const law = proposal({ proposedBy: "malaca" });
    expect(law.status).toBe("proposta");
    expect(law.proposedBy).toBe("Ministra Malaca");
    expect(proposal().proposedBy).toBe("você");
  });

  it("votação em andamento antiga aceita o 4º voto sem perder os dados", () => {
    const law = { ...proposal(), approval: { proposedAt: "2026-12-14T12:00:00Z", votes: {
      religiao: { decision: "aprovado", reason: "fé", date: "2026-12-14" },
      ciencia: { decision: "aprovado", reason: "ciência", date: "2026-12-15" }
    }, effectiveDate: "" } };
    const board = t.tribunalLawScoreboard(law.approval.votes, "criacao");
    expect(board.chips).toHaveLength(4);
    expect(board.chips[3].label).toBe("Malaca — Ministra do Presidente");
    expect(board.chips[1].label).toBe("Leon — Ministro da Neurociência");
    const withMalaca = t.tribunalApproveLawCreation(law, "malaca", "abstencao", "aguardo", "2026-12-16");
    expect(withMalaca.outcome).toBe("aguardando");
    expect(withMalaca.law.approval.votes.religiao.reason).toBe("fé");
    const end = t.tribunalApproveLawCreation(withMalaca.law, "historia", "aprovado", "passado", "2026-12-16");
    expect(end.outcome).toBe("aprovado");
  });

  it("extinção também decide com os 4; empate mantém a lei", () => {
    const law = { id: "lei-x", status: "ativa", history: [], extinctionRequests: [{
      id: "ext-1", reason: "motivo", requestedAt: "2026-12-16T12:00:00Z", status: "aguardando",
      votes: {}, decidedAt: "", outcome: ""
    }] };
    let r = t.tribunalVoteLawExtinction(law, "ext-1", "malaca", "manter", "ainda serve", "2026-12-16");
    r = t.tribunalVoteLawExtinction(r.law, "ext-1", "religiao", "extinguir", "fé", "2026-12-16");
    r = t.tribunalVoteLawExtinction(r.law, "ext-1", "ciencia", "extinguir", "ciência", "2026-12-17");
    expect(r.outcome).toBe("aguardando");
    r = t.tribunalVoteLawExtinction(r.law, "ext-1", "historia", "manter", "passado", "2026-12-18");
    expect(r.outcome).toBe("empatada");
    expect(r.law.status).toBe("ativa");
  });

  it("cache sobe para v47", () => {
    expect(sw).toContain("meus-estudos-v89");
  });
});
