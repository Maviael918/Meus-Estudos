import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractObjectConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\{[^}]*\\};`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const lawLockDaysSource = app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = [^;]+;/)?.[0];
expect(lawLockDaysSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const studyDateValueSource = app.match(/const studyDateValue = \(date = new Date\(\)\) => \{[\s\S]*?\n\};/)?.[0];
expect(studyDateValueSource).toBeTruthy();
const tribunal = new Function(
  studyDateValueSource + ";" + lawIdSource + ";" + lawLockDaysSource + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalLawStanceLabel") + ";" +
  extractFunction(app, "tribunalLawNumberLabel") + ";" +
  extractFunction(app, "tribunalNextLawNumber") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawAllApproved") + ";" +
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVoteLabel") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalApproveLawCreation") + ";" +
  extractFunction(app, "tribunalApproveLawChange") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalCreateLaw") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalRequestLawReview") + ";" +
  extractFunction(app, "tribunalVoteLawReview") + ";" +
  extractFunction(app, "tribunalLawModalData") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalLawStatus, tribunalLawNumberLabel, tribunalNextLawNumber, tribunalLawPowerLabel, tribunalLawNextPower, tribunalLawVoteTally, tribunalLawVoteLabel, tribunalLawVote, tribunalApproveLawCreation, tribunalApproveLawChange, tribunalCreateLaw, tribunalRequestLawChange, tribunalLawReviewOpen, tribunalRequestLawReview, tribunalVoteLawReview, tribunalLawModalData, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalLawStatus, tribunalLawNumberLabel,
  tribunalLawPowerLabel, tribunalLawNextPower, tribunalLawVoteTally,
  tribunalLawVoteLabel, tribunalLawVote,
  tribunalApproveLawCreation, tribunalApproveLawChange,
  tribunalCreateLaw, tribunalRequestLawChange,
  tribunalLawReviewOpen, tribunalRequestLawReview, tribunalVoteLawReview,
  tribunalLawModalData, initialTribunalData, normalizeTribunalData
} = tribunal;

const TODAY = "2026-12-10";
const leiSeca = () => tribunalDefaultLaws()[0];
const newLawInput = (overrides = {}) => ({
  title: "Lei do estresse",
  reason: "O estresse me faz buscar alívio no álcool.",
  startDate: "2026-12-10",
  endDate: "2027-12-10",
  stance: "condicoes",
  articles: ["Em dia de estresse, pare 1 minuto e respire antes de decidir.", "Se a vontade for forte, ligue para alguém de confiança."],
  linkedLawIds: ["lei-alcool-zero-1ano"],
  quotaDosesPerMonth: null,
  ...overrides
});
const proposeLaw = (overrides = {}) => {
  const result = tribunalCreateLaw(tribunalDefaultLaws(), newLawInput(overrides), TODAY);
  expect(result.ok).toBe(true);
  return result.law;
};
// Votos da criação, um por dia: devolve o resultado do último voto.
const voteCreation = (law, votes) => {
  let current = law;
  let last = null;
  for (const [powerId, decision, reason, date] of votes) {
    last = tribunalApproveLawCreation(current, powerId, decision, reason, date);
    expect(last.ok).toBe(true);
    if (last.outcome !== "aguardando") return last;
    current = last.law;
  }
  return last;
};
const correctionPatch = {
  title: "Lei Seca",
  articles: [{ number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar." }, { number: 2, text: "Todo deslize exige medida corretiva severa." }],
  quotaDosesPerMonth: 2
};
// Fase 40 — o pedido de correção é feito depois da trava de 30 dias
// (Lei Seca em vigor desde 2026-12-07; só pode alterar a partir de 2027-01-06).
const requestCorrection = (law = leiSeca()) => tribunalRequestLawChange(law, correctionPatch, new Date("2027-01-10T10:00:00.000Z"), "Ajustar a cota para 2 doses por mês.");
const voteChange = (law, votes) => {
  let current = law;
  let last = null;
  for (const [powerId, decision, reason, date] of votes) {
    last = tribunalApproveLawChange(current, powerId, decision, reason, date);
    expect(last.ok).toBe(true);
    if (last.outcome !== "aguardando") return last;
    current = last.law;
  }
  return last;
};
const requestReview = (law = leiSeca(), reason = "A cota de 1 vinho por mês não está funcionando para mim.") =>
  tribunalRequestLawReview(law, reason, new Date("2026-12-10T10:00:00.000Z"));
const voteReview = (law, votes) => {
  let current = law;
  let last = null;
  for (const [powerId, decision, reason, date] of votes) {
    const review = tribunalLawReviewOpen(current);
    expect(review).not.toBeNull();
    last = tribunalVoteLawReview(current, review.id, powerId, decision, reason, date);
    expect(last.ok).toBe(true);
    if (last.outcome !== "aguardando") return last;
    current = last.law;
  }
  return last;
};

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

describe("Fase 33 — maioria 2 a 1 na criação da lei", () => {
  it("2 a 1 a favor aprova: a lei entra em vigor e o voto contrário fica registrado com o motivo", () => {
    const result = voteCreation(proposeLaw(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "aprovado", "A psicologia confirma.", "2026-12-11"],
      ["historia", "reprovado", "Meu passado mostra o contrário: essa regra não segurou na festa.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("aprovado");
    expect(result.law.status).toBe("ativa");
    expect(result.law.approval.effectiveDate).toBe("2026-12-12");
    expect(result.law.history).toHaveLength(1);
    expect(result.law.history[0].outcome).toBe("aprovado");
    expect(result.law.history[0].reason).toContain("2 a 1");
    expect(result.law.history[0].votes.historia.decision).toBe("reprovado");
    expect(result.law.history[0].votes.historia.reason).toContain("festa");
    expect(result.law.history[0].votes.religiao.decision).toBe("aprovado");
  });

  it("1 a 2 reprova: a lei não entra em vigor e volta como rascunho", () => {
    const result = voteCreation(proposeLaw(), [
      ["religiao", "reprovado", "Contra os meus valores.", "2026-12-10"],
      ["ciencia", "aprovado", "A psicologia confirma.", "2026-12-11"],
      ["historia", "reprovado", "Meu passado mostra o contrário: essa regra não segurou na festa.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("reprovado");
    expect(result.law).toBeNull();
    expect(result.draft.outcome).toBe("reprovado");
    expect(result.draft.rejectedPower).toBe("historia");
    expect(result.draft.votes.religiao.decision).toBe("reprovado");
  });

  it("a apuração da maioria conta os votos sem decidir antes do 4º voto (Fase 65)", () => {
    expect(tribunalLawVoteTally({}).outcome).toBeNull();
    expect(tribunalLawVoteTally({ religiao: { decision: "aprovado" } }).decided).toBe(false);
    // Fase 65: com só 3 votos ainda não decide — falta a Malaca.
    expect(tribunalLawVoteTally({
      religiao: { decision: "aprovado" }, ciencia: { decision: "aprovado" }, historia: { decision: "reprovado" }
    })).toEqual({ aprovado: 2, reprovado: 1, abstencao: 0, total: 3, decided: false, outcome: null });
    expect(tribunalLawVoteTally({
      religiao: { decision: "aprovado" }, ciencia: { decision: "aprovado" }, historia: { decision: "reprovado" }, malaca: { decision: "abstencao" }
    })).toEqual({ aprovado: 2, reprovado: 1, abstencao: 1, total: 4, decided: true, outcome: "aprovado" });
    expect(tribunalLawVoteTally({
      religiao: { decision: "aprovado" }, ciencia: { decision: "reprovado" }, historia: { decision: "abstencao" }, malaca: { decision: "abstencao" }
    }).outcome).toBe("empatado");
  });
});

describe("Fase 33 — abstenção: não conta para nenhum lado, sempre com motivo", () => {
  it("2 a 0 com abstenções aprova (História e Malaca)", () => {
    const result = voteCreation(proposeLaw(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "aprovado", "A psicologia confirma.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nem desprova ainda.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("aprovado");
    expect(result.law.status).toBe("ativa");
    expect(result.law.history[0].votes.historia.decision).toBe("abstencao");
    expect(result.law.history[0].reason).toContain("2 a 0");
    expect(result.law.history[0].reason).toContain("2 abstenções");
  });

  it("1 a 0 com duas abstenções aprova", () => {
    const result = voteCreation(proposeLaw(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "abstencao", "A psicologia ainda não tem base para opinar.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nem desprova ainda.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("aprovado");
    expect(result.law.status).toBe("ativa");
  });

  it("1 a 1 com uma abstenção empata: a lei não entra em vigor e volta como rascunho", () => {
    const result = voteCreation(proposeLaw(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "reprovado", "A psicologia não confirma essa regra.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nem desprova ainda.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("empatado");
    expect(result.law).toBeNull();
    expect(result.draft.outcome).toBe("empatado");
    expect(result.draft.rejectedReason).toContain("Empate 1 a 1");
    expect(result.draft.votes.ciencia.decision).toBe("reprovado");
    expect(result.draft.votes.historia.decision).toBe("abstencao");
  });

  it("0 a 0, com os 4 ministros se abstendo, também não aprova", () => {
    const result = voteCreation(proposeLaw(), [
      ["religiao", "abstencao", "Não sei opinar sobre isso.", "2026-12-10"],
      ["ciencia", "abstencao", "A psicologia ainda não tem base para opinar.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nem desprova ainda.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("empatado");
    expect(result.law).toBeNull();
    expect(result.draft.outcome).toBe("empatado");
  });

  it("abstenção sem motivo é recusada, como qualquer voto sem motivo", () => {
    const law = proposeLaw();
    expect(tribunalApproveLawCreation(law, "religiao", "abstencao", "   ", "2026-12-10").error).toBe("motivo-vazio");
    expect(tribunalApproveLawCreation(law, "religiao", "talvez", "Motivo.", "2026-12-10").error).toBe("decisao-invalida");
    expect(tribunalLawVoteLabel("abstencao")).toBe("absteve-se");
    expect(tribunalLawVoteLabel("aprovado")).toBe("aprovou");
    expect(tribunalLawVoteLabel("reprovado")).toBe("reprovou");
  });

  it("a votação continua um poder por dia, em ordem, mesmo depois de uma reprovação", () => {
    const law = proposeLaw();
    const day1 = tribunalApproveLawCreation(law, "religiao", "reprovado", "Contra os meus valores.", "2026-12-10");
    expect(day1.outcome).toBe("aguardando");
    expect(tribunalLawNextPower(day1.law.approval.votes)).toBe("ciencia");
    expect(tribunalApproveLawCreation(day1.law, "historia", "aprovado", "Fora da ordem.", "2026-12-11").error).toBe("poder-fora-da-ordem");
    expect(tribunalApproveLawCreation(day1.law, "ciencia", "aprovado", "A psicologia confirma.", "2026-12-10").error).toBe("mesmo-dia");
  });
});

describe("Fase 33 — maioria 2 a 1 e abstenção na correção da lei", () => {
  it("2 a 1 a favor aplica a correção e o voto contrário fica no histórico", () => {
    const result = voteChange(requestCorrection(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2027-01-10"],
      ["ciencia", "reprovado", "A psicologia não confirma essa cota.", "2027-01-11"],
      ["historia", "aprovado", "Já vi que funciona.", "2027-01-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-12"]
    ]);
    expect(result.outcome).toBe("aprovado");
    expect(result.law.pendingChange).toBeNull();
    expect(result.law.quotaDosesPerMonth).toBe(2);
    expect(result.law.history).toHaveLength(1);
    expect(result.law.history[0].outcome).toBe("aprovado");
    expect(result.law.history[0].votes.ciencia.decision).toBe("reprovado");
  });

  it("1 a 1 com uma abstenção empata: a correção cai e a lei continua como estava", () => {
    const result = voteChange(requestCorrection(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2027-01-10"],
      ["ciencia", "abstencao", "A psicologia ainda não tem base para opinar.", "2027-01-11"],
      ["historia", "reprovado", "Meu passado mostra que a cota maior não segura.", "2027-01-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-12"]
    ]);
    expect(result.outcome).toBe("empatado");
    expect(result.law.pendingChange).toBeNull();
    expect(result.law.quotaDosesPerMonth).toBe(1);
    expect(result.law.history).toHaveLength(1);
    expect(result.law.history[0].outcome).toBe("empatado");
    expect(result.law.history[0].reason).toContain("empatada 1 a 1");
  });

  it("0 a 0 na correção também empata e a lei continua como estava", () => {
    const result = voteChange(requestCorrection(), [
      ["religiao", "abstencao", "Não sei opinar.", "2027-01-10"],
      ["ciencia", "abstencao", "Sem base para opinar.", "2027-01-11"],
      ["historia", "abstencao", "Meu passado não prova nada aqui.", "2027-01-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-12"]
    ]);
    expect(result.outcome).toBe("empatado");
    expect(result.law.quotaDosesPerMonth).toBe(1);
    expect(result.law.history[0].outcome).toBe("empatado");
  });
});

describe("Fase 33 — modal Ver descrição da lei", () => {
  it("o modal traz título, número, artigos, cota, leis ligadas, status, votos e acusações", () => {
    const laws = tribunalDefaultLaws();
    const law = proposeLaw();
    const approved = voteCreation(law, [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "aprovado", "A psicologia confirma.", "2026-12-11"],
      ["historia", "reprovado", "Meu passado mostra o contrário: essa regra não segurou na festa.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    const accusations = [{ id: "acusacao-1", lawId: approved.law.id, date: "2026-12-11", what: "Bebi na festa", outcome: "cedi", measureTitle: "Ir a uma reunião do AA", dueDate: "2026-12-14", done: false, caseId: "caso-1" }];
    const data = tribunalLawModalData(approved.law, [...laws, approved.law], accusations, "2026-12-12");
    expect(data).not.toBeNull();
    expect(data.title).toBe("Lei do estresse");
    expect(data.number).toBe(2);
    expect(tribunalLawNumberLabel(data.number)).toBe("Lei nº 002");
    expect(data.status).toBe("ativa");
    expect(data.statusLabel).toBe("Em vigor");
    expect(data.articles).toHaveLength(2);
    expect(data.articles[0].text).toContain("respire");
    expect(data.quotaDosesPerMonth).toBeNull();
    expect(data.linkedLaws).toHaveLength(1);
    expect(data.linkedLaws[0].title).toBe("Lei Seca");
    expect(data.creationVotes.religiao.decision).toBe("aprovado");
    expect(data.creationVotes.historia.decision).toBe("reprovado");
    expect(data.creationVotes.historia.reason).toContain("festa");
    expect(data.accusations).toHaveLength(1);
    expect(data.accusations[0].what).toBe("Bebi na festa");
    expect(data.history).toHaveLength(1);
    expect(data.history[0].outcome).toBe("aprovado");
  });

  it("o modal da Lei Seca traz os 15 artigos (9 regras + 3 níveis da Fase 43 + 3 da bebida controlada da Fase 75), a cota 1 e o status em vigor", () => {
    const data = tribunalLawModalData(leiSeca(), tribunalDefaultLaws(), [], "2026-12-10");
    expect(data.title).toBe("Lei Seca");
    expect(data.number).toBe(1);
    expect(data.articles).toHaveLength(15);
    expect(data.articles[8].text).toContain("família");
    expect(data.quotaDosesPerMonth).toBe(1);
    expect(data.statusLabel).toBe("Em vigor");
    expect(data.stanceLabel).toBe("proíbe");
    expect(data.linkedLaws).toEqual([]);
    expect(data.accusations).toEqual([]);
    expect(data.reviewRequests).toEqual([]);
  });

  it("o modal de uma proposta mostra os votos parciais e o status de proposta", () => {
    const law = proposeLaw();
    const day1 = tribunalApproveLawCreation(law, "religiao", "abstencao", "Não sei opinar sobre isso.", "2026-12-10");
    expect(day1.outcome).toBe("aguardando");
    const data = tribunalLawModalData(day1.law, tribunalDefaultLaws(), [], "2026-12-10");
    expect(data.status).toBe("proposta");
    expect(data.statusLabel).toContain("Proposta");
    expect(data.creationVotes.religiao.decision).toBe("abstencao");
    expect(data.creationVotes.ciencia).toBeUndefined();
  });

  it("a lei sem dados não abre modal, e o modal existe na página com o padrão dos outros modais", () => {
    expect(tribunalLawModalData(null, [], [], "2026-12-10")).toBeNull();
    expect(page).toContain('id="tribunal-law-modal"');
    expect(page).toContain('id="tribunal-law-modal-body"');
    expect(page).toContain('id="tribunal-law-modal-close"');
    expect(page).toContain('id="tribunal-law-modal-title"');
    expect(app).toContain("function openTribunalLawModal(");
    expect(app).toContain("function closeTribunalLawModal(");
    expect(app).toContain("function tribunalLawModalData(");
    expect(app).toContain("Ver descrição");
    expect(app).toContain("tribunal-law-modal-toggle");
  });

  it("o modal tem estilo próprio e respeita o tema escuro azul-marinho e dourado", () => {
    expect(css).toContain(".tribunal-law-modal-card");
    expect(css).toContain(".tribunal-law-modal-heading");
    expect(css).toContain(".tribunal-law-modal-line");
    expect(css).toContain(".tribunal-law-modal-toggle");
    expect(darkCss).toContain(".tribunal-law-modal-heading");
    expect(darkCss).toContain(".tribunal-law-modal-line");
  });
});

describe("Fase 33 — pedir revisão da lei", () => {
  it("o pedido registra o motivo, a data e fica aguardando os 4 ministros", () => {
    const updated = requestReview();
    expect(updated).not.toBeNull();
    expect(updated.reviewRequests).toHaveLength(1);
    const review = updated.reviewRequests[0];
    expect(review.reason).toContain("cota");
    expect(review.requestedAt).toBe("2026-12-10T10:00:00.000Z");
    expect(review.requestedBy).toBe("você");
    expect(review.status).toBe("aguardando");
    expect(review.votes).toEqual({});
    expect(tribunalLawReviewOpen(updated)).not.toBeNull();
    // A lei continua em vigor enquanto a revisão está pendente.
    expect(updated.status).toBe("ativa");
    expect(updated.quotaDosesPerMonth).toBe(1);
  });

  it("sem motivo, em lei proposta, com correção pendente ou com revisão aberta, não há pedido", () => {
    expect(tribunalRequestLawReview(leiSeca(), "   ", new Date("2026-12-10T10:00:00.000Z"))).toBeNull();
    expect(tribunalRequestLawReview(proposeLaw(), "Revisar a proposta.", new Date())).toBeNull();
    expect(tribunalRequestLawReview(requestCorrection(), "Revisar a lei travada.", new Date())).toBeNull();
    const withReview = requestReview();
    expect(tribunalRequestLawReview(withReview, "Outra revisão.", new Date("2026-12-10T11:00:00.000Z"))).toBeNull();
  });

  it("maioria para manter fecha a revisão como mantida, com os motivos registrados", () => {
    const result = voteReview(requestReview(), [
      ["religiao", "manter", "A lei está funcionando para mim.", "2026-12-10"],
      ["ciencia", "manter", "A psicologia confirma a cota atual.", "2026-12-11"],
      ["historia", "abrir-correcao", "Meu passado pede uma cota maior.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("mantida");
    const review = result.law.reviewRequests[0];
    expect(review.status).toBe("mantida");
    expect(review.decidedAt).toBeTruthy();
    expect(review.votes.historia.decision).toBe("abrir-correcao");
    expect(review.votes.religiao.reason).toContain("funcionando");
    // A lei continua como estava, sem correção pendente.
    expect(result.law.status).toBe("ativa");
    expect(result.law.pendingChange).toBeNull();
    expect(result.law.quotaDosesPerMonth).toBe(1);
    expect(tribunalLawReviewOpen(result.law)).toBeNull();
  });

  it("maioria para abrir correção abre o fluxo de correção, sem mudar a lei na hora", () => {
    const result = voteReview(requestReview(), [
      ["religiao", "abrir-correcao", "A fé pede uma regra mais firme.", "2026-12-10"],
      ["ciencia", "manter", "A psicologia confirma a cota atual.", "2026-12-11"],
      ["historia", "abrir-correcao", "Meu passado pede uma cota maior.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(result.outcome).toBe("abrir-correcao");
    const review = result.law.reviewRequests[0];
    expect(review.status).toBe("abrir-correcao");
    expect(review.decidedAt).toBeTruthy();
    // A lei continua valendo até a correção passar pelos 3 poderes.
    expect(result.law.status).toBe("ativa");
    expect(result.law.quotaDosesPerMonth).toBe(1);
    expect(result.law.pendingChange).toBeNull();
    // Depois da decisão, dá para pedir outra revisão.
    expect(tribunalRequestLawReview(result.law, "Revisar de novo.", new Date("2026-12-13T10:00:00.000Z"))).not.toBeNull();
  });

  it("empate na revisão mantém a lei e fecha como empatada", () => {
    const tie = voteReview(requestReview(), [
      ["religiao", "manter", "A lei está funcionando para mim.", "2026-12-10"],
      ["ciencia", "abrir-correcao", "A psicologia pede uma cota maior.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nem desprova ainda.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(tie.outcome).toBe("empatada");
    expect(tie.law.reviewRequests[0].status).toBe("empatada");
    expect(tie.law.status).toBe("ativa");
    expect(tie.law.quotaDosesPerMonth).toBe(1);
    const allAbstain = voteReview(requestReview(), [
      ["religiao", "abstencao", "Não sei opinar.", "2026-12-10"],
      ["ciencia", "abstencao", "Sem base para opinar.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nada aqui.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(allAbstain.outcome).toBe("empatada");
    expect(allAbstain.law.reviewRequests[0].status).toBe("empatada");
  });

  it("a revisão vota um poder por dia, em ordem, e só aceita manter, abrir correção ou abster-se", () => {
    const reviewed = requestReview();
    const review = tribunalLawReviewOpen(reviewed);
    expect(tribunalVoteLawReview(reviewed, review.id, "ciencia", "manter", "Fora da ordem.", "2026-12-10").error).toBe("poder-fora-da-ordem");
    expect(tribunalVoteLawReview(reviewed, review.id, "religiao", "aprovado", "Decisão errada.", "2026-12-10").error).toBe("decisao-invalida");
    expect(tribunalVoteLawReview(reviewed, review.id, "religiao", "manter", "   ", "2026-12-10").error).toBe("motivo-vazio");
    const day1 = tribunalVoteLawReview(reviewed, review.id, "religiao", "manter", "A lei está funcionando.", "2026-12-10");
    expect(day1.outcome).toBe("aguardando");
    expect(tribunalVoteLawReview(day1.law, review.id, "ciencia", "manter", "Mesmo dia.", "2026-12-10").error).toBe("mesmo-dia");
    expect(tribunalVoteLawReview(reviewed, "revisao-que-nao-existe", "religiao", "manter", "Motivo.", "2026-12-10").error).toBe("revisao-invalida");
    // Depois de decidida, não dá para votar de novo.
    const decided = voteReview(requestReview(), [
      ["religiao", "manter", "A lei está funcionando.", "2026-12-10"],
      ["ciencia", "manter", "A psicologia confirma.", "2026-12-11"],
      ["historia", "manter", "Meu passado confirma.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    const decidedReview = decided.law.reviewRequests[0];
    expect(tribunalVoteLawReview(decided.law, decidedReview.id, "religiao", "manter", "De novo.", "2026-12-13").error).toBe("revisao-ja-decidida");
  });

  it("os rótulos dos votos da revisão aparecem certos no modal", () => {
    expect(tribunalLawVoteLabel("manter", "revisao")).toBe("votou manter a lei");
    expect(tribunalLawVoteLabel("abrir-correcao", "revisao")).toBe("votou abrir correção");
    expect(tribunalLawVoteLabel("abstencao", "revisao")).toBe("absteve-se");
  });
});

describe("Fase 33 — revisão, abstenção e empate viajam no estado normalizado", () => {
  it("reviewRequests, votos de abstenção e histórico empatado sobrevivem à normalização", () => {
    const reviewed = requestReview();
    const decided = voteReview(reviewed, [
      ["religiao", "manter", "A lei está funcionando.", "2026-12-10"],
      ["ciencia", "abrir-correcao", "A psicologia pede uma cota maior.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nada aqui.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(decided.outcome).toBe("empatada");
    const data = normalizeTribunalData({
      version: 1, laws: [decided.law], cases: [], breaches: [], hearings: [], diary: [],
      accusations: [], lawDrafts: []
    });
    const law = data.laws[0];
    expect(law.reviewRequests).toHaveLength(1);
    expect(law.reviewRequests[0].status).toBe("empatada");
    expect(law.reviewRequests[0].votes.historia.decision).toBe("abstencao");
    expect(law.reviewRequests[0].votes.ciencia.decision).toBe("abrir-correcao");
    // Uma lei criada com abstenção e um histórico empatado também viajam.
    const tied = voteCreation(proposeLaw(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2026-12-10"],
      ["ciencia", "reprovado", "A psicologia não confirma.", "2026-12-11"],
      ["historia", "abstencao", "Meu passado não prova nada aqui.", "2026-12-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-12"]
    ]);
    expect(tied.outcome).toBe("empatado");
    const data2 = normalizeTribunalData({
      version: 1, laws: tribunalDefaultLaws(), cases: [], breaches: [], hearings: [], diary: [],
      accusations: [], lawDrafts: [tied.draft]
    });
    expect(data2.lawDrafts[0].outcome).toBe("empatado");
    expect(data2.lawDrafts[0].votes.historia.decision).toBe("abstencao");
    const corrected = voteChange(requestCorrection(), [
      ["religiao", "aprovado", "A fé pede domínio próprio.", "2027-01-10"],
      ["ciencia", "abstencao", "Sem base para opinar.", "2027-01-11"],
      ["historia", "reprovado", "Meu passado mostra que não segura.", "2027-01-12"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2027-01-12"]
    ]);
    expect(corrected.outcome).toBe("empatado");
    const data3 = normalizeTribunalData({
      version: 1, laws: [corrected.law], cases: [], breaches: [], hearings: [], diary: [],
      accusations: [], lawDrafts: []
    });
    expect(data3.laws[0].history[0].outcome).toBe("empatado");
    expect(data3.laws[0].history[0].votes.ciencia.decision).toBe("abstencao");
  });

  it("lei antiga sem revisões normaliza com a lista vazia, sem perder nada", () => {
    const data = normalizeTribunalData({
      version: 1, laws: [{
        id: "lei-alcool-zero-1ano", title: "Lei do álcool zero",
        text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 ano.",
        reason: "Alto índice de descontrole com álcool.",
        startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa", pendingChange: null, history: []
      }],
      cases: [], breaches: [], hearings: [], diary: []
    });
    expect(data.laws[0].reviewRequests).toEqual([]);
    expect(data.laws[0].title).toBe("Lei do álcool zero");
  });
});

describe("Fase 33 — tela: botões de revisão e votação com 3 opções", () => {
  it("a caixa de votação tem Aprovar, Reprovar e Abster-se; a lei tem Pedir revisão", () => {
    expect(app).toContain("Abster-se");
    expect(app).toContain("Pedir revisão");
    expect(app).toContain("Pedir revisão da lei");
    expect(app).toContain("tribunalLawVoteBox(law, \"revisao\", today)");
    expect(app).toContain("tribunalRequestLawReview(");
    expect(app).toContain("tribunalVoteLawReview(");
    expect(app).toContain("function tribunalLawVoteTally(");
    expect(app).toContain("function tribunalLawReviewOpen(");
    expect(app).toContain("function tribunalRequestLawReview(");
    expect(app).toContain("function tribunalVoteLawReview(");
    // A tela não ganhou nada além do pedido: sem anjo, sem diabo, sem voz.
    expect(tribunalSection).not.toContain("speechSynthesis");
    expect(tribunalSection).not.toContain("anjo");
    expect(tribunalSection).not.toContain("diabo");
    expect(css).toContain(".tribunal-law-review-toggle");
    expect(css).toContain("min-height: 48px");
  });
});
