import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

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
const lawLockDaysSource = app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = [^;]+;/)?.[0];
expect(lawIdSource).toBeTruthy();
expect(lawLockDaysSource).toBeTruthy();

const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const tribunal = new Function(
  decreeCategoriesSource + ";" +
  lawIdSource + ";" + lawLockDaysSource + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "tribunalLawWrittenLines") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalLawStanceLabel") + ";" +
  extractFunction(app, "tribunalLawNumberLabel") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawVoteLabel") + ";" +
  extractFunction(app, "tribunalLawScoreboard") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalRequestLawReview") + ";" +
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
  extractFunction(app, "tribunalLawSnapshot") + ";" +
  extractFunction(app, "tribunalPresidentCleanPatch") + ";" +
  extractFunction(app, "tribunalPresidentDecreeLines") + ";" +
  extractFunction(app, "tribunalPresidentDecree") + ";" +
  extractFunction(app, "tribunalVotePresidentDecree") + ";" +
  extractFunction(app, "tribunalLawModalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalLawWrittenLines, tribunalLawVoteLabel, tribunalLawScoreboard, tribunalLawChangeLock, tribunalRequestLawChange, tribunalRequestLawReview, tribunalPresidentDecreeOpen, tribunalPresidentDecreeLines, tribunalPresidentDecree, tribunalVotePresidentDecree, tribunalLawModalData, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalLawWrittenLines, tribunalLawVoteLabel,
  tribunalLawScoreboard, tribunalLawChangeLock, tribunalRequestLawChange,
  tribunalRequestLawReview, tribunalPresidentDecreeOpen,
  tribunalPresidentDecreeLines, tribunalPresidentDecree,
  tribunalVotePresidentDecree, tribunalLawModalData,
  initialTribunalData, normalizeTribunalData
} = tribunal;

// Lei Seca em vigor desde 2026-12-07, trava de 30 dias até 2027-01-06.
const leiSeca = () => tribunalDefaultLaws()[0];
const TODAY = "2026-12-15";
const patch = {
  title: "Lei Seca",
  descricao: "Nenhuma bebida alcoólica, nem para degustar — exceção só a da família, escrita nos artigos.",
  validade: "De 07/12/2026 a 07/12/2027 (1 ano).",
  punicao: "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.",
  articles: [{ number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar." }],
  quotaDosesPerMonth: 1
};
const decree = (law = leiSeca(), overrides = {}) =>
  tribunalPresidentDecree(law, { ...patch, ...overrides }, "A descrição precisava ficar clara hoje.", new Date("2026-12-15T10:00:00.000Z"), TODAY);
const voteDecree = (law, votes) => {
  let current = law;
  let last = null;
  for (const [powerId, decision, reason, date] of votes) {
    const open = tribunalPresidentDecreeOpen(current);
    last = tribunalVotePresidentDecree(current, open.id, powerId, decision, reason, date);
    expect(last.ok).toBe(true);
    if (last.outcome !== "aguardando") return last;
    current = last.law;
  }
  return last;
};

describe("Fase 52 — Presidente Maviael e a canetada", () => {
  it("a canetada vale na hora, sem voto prévio e mesmo durante a trava de 30 dias", () => {
    const law = leiSeca();
    expect(tribunalLawChangeLock(law, TODAY).locked).toBe(true);
    // O caminho normal continua travado...
    expect(tribunalRequestLawChange(law, patch, new Date(), "motivo", TODAY)).toBeNull();
    // ...mas a canetada é o veto maior: aplica já.
    const result = decree(law);
    expect(result.ok).toBe(true);
    expect(result.law.descricao).toBe(patch.descricao);
    expect(result.law.articles).toHaveLength(1);
    const open = tribunalPresidentDecreeOpen(result.law);
    expect(open.status).toBe("aguardando-revisao");
    expect(open.effectiveDate).toBe(TODAY);
    expect(open.requestedBy).toBe("Presidente Maviael");
    expect(open.before.descricao).toBe(law.descricao);
    expect(open.after.descricao).toBe(patch.descricao);
    expect(open.votes).toEqual({});
  });

  it("motivo é obrigatório, mudança de verdade é obrigatória e proposta não recebe canetada", () => {
    expect(tribunalPresidentDecree(leiSeca(), patch, "  ", new Date(), TODAY).error).toBe("motivo-vazio");
    const same = tribunalPresidentDecree(leiSeca(), { descricao: leiSeca().descricao }, "motivo", new Date(), TODAY);
    expect(same.error).toBe("sem-mudanca");
    const proposta = { ...leiSeca(), status: "proposta" };
    expect(decree(proposta).error).toBe("lei-nao-em-vigor");
  });

  it("não abre segunda canetada, correção nem revisão enquanto a corte revisa", () => {
    const withDecree = decree().law;
    expect(decree(withDecree).error).toBe("canetada-em-revisao");
    expect(tribunalRequestLawChange(withDecree, patch, new Date(), "motivo", "2027-02-01")).toBeNull();
    expect(tribunalRequestLawReview(withDecree, "motivo", new Date())).toBeNull();
  });

  it("a corte lê o motivo e o antes/depois antes de votar", () => {
    const withDecree = decree().law;
    const lines = tribunalLawWrittenLines(withDecree, "canetada");
    expect(lines[0]).toContain("🥉 Canetada de bronze — motivo que o Presidente Maviael escreveu");
    expect(lines[0]).toContain("A descrição precisava ficar clara hoje.");
    expect(lines.join("\n")).toContain("Descrição — antes:");
    expect(lines.join("\n")).toContain("Descrição — depois da canetada:");
    expect(tribunalPresidentDecreeLines(tribunalPresidentDecreeOpen(withDecree)).length).toBeGreaterThan(0);
  });

  it("revisão mantém por maioria: alteração definitiva e trava conta da manutenção", () => {
    const withDecree = decree().law;
    const result = voteDecree(withDecree, [
      ["religiao", "manter", "Está de acordo com o que ele acredita.", "2026-12-16"],
      ["ciencia", "derrubar", "A ciência prefere o texto antigo.", "2026-12-17"],
      ["historia", "manter", "O passado dele prova que clareza ajuda.", "2026-12-18"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém: a maioria dos ministros já se formou.", "2026-12-18"]
    ]);
    expect(result.outcome).toBe("mantida");
    expect(result.law.descricao).toBe(patch.descricao);
    expect(tribunalPresidentDecreeOpen(result.law)).toBeNull();
    expect(result.law.presidentDecrees[0].status).toBe("mantida");
    const lock = tribunalLawChangeLock(result.law, "2026-12-19");
    expect(lock.baseDate).toBe("2026-12-18");
    expect(lock.locked).toBe(true);
    const history = result.law.history[result.law.history.length - 1];
    expect(history.kind).toBe("canetada");
    expect(history.outcome).toBe("aprovado");
  });

  it("revisão derruba por maioria: a lei volta exatamente à versão anterior", () => {
    const original = leiSeca();
    const withDecree = decree(original, { quotaDosesPerMonth: 4 }).law;
    expect(withDecree.quotaDosesPerMonth).toBe(4);
    const result = voteDecree(withDecree, [
      ["religiao", "derrubar", "Não está de acordo.", "2026-12-16"],
      ["ciencia", "manter", "A ciência aceita.", "2026-12-17"],
      ["historia", "derrubar", "O passado dele não prova isso.", "2026-12-18"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém nesta revisão.", "2026-12-18"]
    ]);
    expect(result.outcome).toBe("derrubada");
    expect(result.law.descricao).toBe(original.descricao);
    expect(result.law.articles).toEqual(original.articles);
    expect(result.law.quotaDosesPerMonth).toBe(original.quotaDosesPerMonth);
    expect(result.law.text).toBe(original.text);
    expect(result.law.presidentDecrees[0].status).toBe("derrubada");
    // Trava não reinicia: a lei não mudou de vez.
    expect(tribunalLawChangeLock(result.law, "2026-12-19").baseDate).toBe("2026-12-07");
  });

  it("empate e abstenções mantêm a canetada; um poder por dia, motivo obrigatório", () => {
    const withDecree = decree().law;
    const open = tribunalPresidentDecreeOpen(withDecree);
    expect(tribunalVotePresidentDecree(withDecree, open.id, "ciencia", "manter", "motivo", "2026-12-16").error).toBe("poder-fora-da-ordem");
    expect(tribunalVotePresidentDecree(withDecree, open.id, "religiao", "manter", " ", "2026-12-16").error).toBe("motivo-vazio");
    const first = tribunalVotePresidentDecree(withDecree, open.id, "religiao", "derrubar", "versão da Religião", "2026-12-16");
    expect(first.ok).toBe(true);
    expect(tribunalVotePresidentDecree(first.law, open.id, "ciencia", "manter", "versão da Ciência", "2026-12-16").error).toBe("mesmo-dia");
    const result = voteDecree(first.law, [
      ["ciencia", "manter", "versão da Ciência", "2026-12-17"],
      ["historia", "abstencao", "sem prova no passado dele", "2026-12-18"],
      ["malaca", "abstencao", "A Ministra Malaca também se abstém.", "2026-12-18"]
    ]);
    expect(result.outcome).toBe("mantida-empate");
    expect(result.law.descricao).toBe(patch.descricao);
    expect(result.law.presidentDecrees[0].status).toBe("mantida");
  });

  it("placar colorido e rótulos da revisão da canetada", () => {
    const board = tribunalLawScoreboard({
      religiao: { decision: "manter", reason: "a", date: "2026-12-16" },
      ciencia: { decision: "derrubar", reason: "b", date: "2026-12-17" }
    }, "canetada");
    expect(board.score).toBe("1 a 1");
    expect(board.chips[0].state).toBe("favoravel");
    expect(board.chips[1].state).toBe("contra");
    expect(board.chips).toHaveLength(4); // Fase 65: placar dos 4 ministros
    expect(board.chips[2].state).toBe("aguardando");
    expect(board.chips[3].label).toBe("Malaca — Ministra do Presidente");
    expect(board.chips[3].state).toBe("aguardando");
    expect(tribunalLawVoteLabel("manter", "canetada")).toBe("votou manter a canetada");
    expect(tribunalLawVoteLabel("derrubar", "canetada")).toBe("votou derrubar a canetada");
  });

  it("canetada sincroniza pelo tribunal_sync: normalize preserva snapshot, votos e resultado", () => {
    const withDecree = decree().law;
    const decided = voteDecree(withDecree, [
      ["religiao", "manter", "versão da Religião", "2026-12-16"],
      ["ciencia", "manter", "versão da Ciência", "2026-12-17"],
      ["historia", "abstencao", "sem prova", "2026-12-18"],
      ["malaca", "abstencao", "A Ministra Malaca se abstém.", "2026-12-18"]
    ]).law;
    const data = normalizeTribunalData({ ...initialTribunalData(), laws: [decided] });
    const law = data.laws[0];
    expect(law.presidentDecrees).toHaveLength(2); // + esclarecimento da cota (Fase 89)
    expect(law.presidentDecrees[0].status).toBe("mantida");
    expect(law.presidentDecrees[0].before.descricao).toBe(leiSeca().descricao);
    expect(law.presidentDecrees[0].after.descricao).toBe(patch.descricao);
    expect(law.presidentDecrees[0].votes.religiao.decision).toBe("manter");
    expect(law.history[law.history.length - 1].kind).toBe("canetada");
    expect(law.history[law.history.length - 2].votes.ciencia.decision).toBe("manter"); // último é o esclarecimento da cota (Fase 89)
    // Lei antiga sem o campo não quebra.
    const old = normalizeTribunalData({ ...initialTribunalData(), laws: [{ ...leiSeca(), presidentDecrees: undefined }] });
    expect(old.laws[0].presidentDecrees).toHaveLength(1); // só o esclarecimento da cota (Fase 89)
  });

  it("modal traz as canetadas com motivo, antes/depois e votos", () => {
    const withDecree = decree().law;
    const data = tribunalLawModalData(withDecree, [withDecree], [], TODAY, []);
    expect(data.presidentDecrees).toHaveLength(1);
    expect(data.presidentDecrees[0].reason).toContain("descrição precisava ficar clara");
    expect(data.presidentDecrees[0].lines.join("\n")).toContain("depois da canetada");
  });

  it("tela: página do Presidente, botão na lei, caixa de votação e cache novo", () => {
    expect(page).toContain('data-tribunal-page="presidente"');
    expect(page).toContain('id="tribunal-page-presidente"');
    expect(page).toContain("Presidente Maviael — a canetada");
    expect(page).toContain("sem votação prévia");
    expect(page).toContain("manter ou derrubar");
    expect(app).toContain('"presidente"');
    expect(app).toContain("🖊️ Canetada do Presidente");
    expect(app).toContain("tribunalDecreeStatusLine(openDecree, today)");
    expect(app).toContain('tribunalLawVoteBox(law, "canetada", today)');
    expect(app).toContain("renderTribunalPresident");
    expect(css).toContain(".tribunal-law-decree");
    expect(css).toContain(".tribunal-president-toggle");
    expect(sw).toContain("meus-estudos-v83");
  });
});
