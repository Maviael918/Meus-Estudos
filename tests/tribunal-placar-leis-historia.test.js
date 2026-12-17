import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const historiaSource = readFileSync(new URL("../tribunal-historia-bebida.js", import.meta.url), "utf8");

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
const tribunal = new Function(
  lawIdSource + ";" + lawLockDaysSource + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalLawStanceLabel") + ";" +
  extractFunction(app, "tribunalNextLawNumber") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "tribunalCreateLaw") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVoteLabel") + ";" +
  extractFunction(app, "tribunalLawScoreboard") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalApproveLawCreation") + ";" +
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalLawModalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { TRIBUNAL_ALCOHOL_LAW_ID, tribunalDefaultLaws, tribunalCreateLaw, tribunalLawScoreboard, tribunalApproveLawCreation, tribunalRequestLawChange, tribunalLawModalData, normalizeTribunalData };"
)();

const vote = (decision, date = "2026-12-12") => ({ decision, reason: "motivo escrito", date });

describe("Fase 41 — placar colorido dos votos dos 4 ministros (Fase 65)", () => {
  it("voto favorável fica verde e os números aparecem (1 a 0)", () => {
    const board = tribunal.tribunalLawScoreboard({ religiao: vote("aprovado") }, "criacao");
    expect(board.score).toBe("1 a 0");
    expect(board.favor).toBe(1);
    expect(board.against).toBe(0);
    expect(board.aguardando).toBe(3);
    expect(board.detail).toContain("3 ministros ainda não votaram");
    expect(board.chips.map((chip) => [chip.label, chip.state])).toEqual([
      ["Rafael — Ministro da Religião", "favoravel"],
      ["Leon — Ministro da Ciência", "aguardando"],
      ["Helena — Ministra da História", "aguardando"],
      ["Malaca — Ministra do Presidente", "aguardando"]
    ]);
  });

  it("2 a 1: dois verdes e um vermelho", () => {
    const board = tribunal.tribunalLawScoreboard({
      religiao: vote("aprovado"), ciencia: vote("reprovado"), historia: vote("aprovado"), malaca: vote("abstencao")
    }, "correcao");
    expect(board.score).toBe("2 a 1");
    expect(board.chips.map((chip) => chip.state)).toEqual(["favoravel", "contra", "favoravel", "abstencao"]);
    expect(board.detail).toBe("1 abstenção");
  });

  it("abstenção fica cinza e entra no detalhe do placar", () => {
    const board = tribunal.tribunalLawScoreboard({
      religiao: vote("aprovado"), ciencia: vote("abstencao")
    }, "criacao");
    expect(board.score).toBe("1 a 0");
    expect(board.abstencao).toBe(1);
    expect(board.chips[1].state).toBe("abstencao");
    expect(board.detail).toContain("1 abstenção");
    expect(board.detail).toContain("2 ministros ainda não votaram");
  });

  it("na revisão, manter é favorável e abrir correção é contra", () => {
    const board = tribunal.tribunalLawScoreboard({
      religiao: vote("manter"), ciencia: vote("abrir-correcao"), historia: vote("abstencao"), malaca: vote("abstencao")
    }, "revisao");
    expect(board.score).toBe("1 a 1");
    expect(board.chips.map((chip) => chip.state)).toEqual(["favoravel", "contra", "abstencao", "abstencao"]);
  });

  it("sem nenhum voto: 0 a 0 e os quatro cinza aguardando", () => {
    const board = tribunal.tribunalLawScoreboard({}, "criacao");
    expect(board.score).toBe("0 a 0");
    expect(board.chips).toHaveLength(4);
    expect(board.chips.every((chip) => chip.state === "aguardando")).toBe(true);
    expect(tribunal.tribunalLawScoreboard(null, "criacao").score).toBe("0 a 0");
  });

  it("o placar aparece na caixa de votação e no modal, com as cores nos dois temas", () => {
    expect(app).toContain("function tribunalLawScoreboardElement(votes, kind)");
    expect(app).toContain("box.append(tribunalLawScoreboardElement(votes, kind))");
    expect(app).toContain("body.append(tribunalLawScoreboardElement(votes, kind))");
    expect(app).toContain("tribunalLawScoreboardElement(openReview.votes, \"revisao\")");
    for (const source of [css, darkCss]) {
      expect(source).toContain(".tribunal-law-scoreboard");
      expect(source).toContain(".tribunal-law-score-chip.is-favoravel");
      expect(source).toContain(".tribunal-law-score-chip.is-contra");
      expect(source).toContain(".tribunal-law-score-chip.is-abstencao");
      expect(source).toContain(".tribunal-law-score-chip.is-aguardando");
    }
  });
});

describe("Fase 41 — descrição, validade e punição nas leis", () => {
  const input = {
    title: "Lei do estresse",
    reason: "Estresse me faz buscar alívio.",
    descricao: "Em dia de estresse, pare 1 minuto e respire antes de decidir.",
    validade: "6 meses, de 12/12/2026 a 12/06/2027.",
    punicao: "1 semana sem festa e 5 horas de tarefa extra.",
    startDate: "2026-12-12",
    endDate: "2027-06-12",
    stance: "condicoes",
    articles: ["Pare e respire."],
    linkedLawIds: [],
    quotaDosesPerMonth: null
  };

  it("lei nova nasce com descrição, validade e punição", () => {
    const result = tribunal.tribunalCreateLaw([], input, "2026-12-12");
    expect(result.ok).toBe(true);
    expect(result.law.descricao).toBe(input.descricao);
    expect(result.law.validade).toBe(input.validade);
    expect(result.law.punicao).toBe(input.punicao);
  });

  it("erro na criação devolve rascunho com os três campos", () => {
    const result = tribunal.tribunalCreateLaw([], { ...input, title: "" }, "2026-12-12");
    expect(result.ok).toBe(false);
    expect(result.draft.descricao).toBe(input.descricao);
    expect(result.draft.validade).toBe(input.validade);
    expect(result.draft.punicao).toBe(input.punicao);
  });

  it("lei barrada pelos poderes volta como rascunho com os três campos", () => {
    const created = tribunal.tribunalCreateLaw([], input, "2026-12-12");
    let law = created.law;
    law = tribunal.tribunalApproveLawCreation(law, "religiao", "reprovado", "Não combina com a fé.", "2026-12-12").law;
    law = tribunal.tribunalApproveLawCreation(law, "ciencia", "reprovado", "Não funciona assim.", "2026-12-13").law;
    const third = tribunal.tribunalApproveLawCreation(law, "historia", "aprovado", "Já funcionou antes.", "2026-12-14");
    expect(third.outcome).toBe("aguardando"); // Fase 65: falta o 4º voto da Malaca
    const decided = tribunal.tribunalApproveLawCreation(third.law, "malaca", "abstencao", "A Ministra Malaca se abstém nesta votação.", "2026-12-14");
    expect(decided.outcome).toBe("reprovado");
    expect(decided.draft.descricao).toBe(input.descricao);
    expect(decided.draft.validade).toBe(input.validade);
    expect(decided.draft.punicao).toBe(input.punicao);
  });

  it("correção carrega os três campos no patch (inclusive apagar)", () => {
    const law = {
      id: "lei-x", number: 2, title: "Lei X", text: "texto", reason: "motivo",
      descricao: "antiga", validade: "antiga", punicao: "antiga",
      startDate: "2026-01-01", endDate: "2027-01-01", status: "ativa",
      pendingChange: null, articles: [{ number: 1, text: "regra" }],
      linkedLawIds: [], stance: "condicoes", quotaDosesPerMonth: null,
      powers: null, reviewRequests: [], history: []
    };
    const updated = tribunal.tribunalRequestLawChange(law, {
      descricao: "nova descrição", validade: "nova validade", punicao: ""
    }, new Date("2026-12-12T12:00:00Z"), "Ajustar os campos.", "2026-12-12");
    expect(updated).toBeTruthy();
    expect(updated.pendingChange.patch.descricao).toBe("nova descrição");
    expect(updated.pendingChange.patch.validade).toBe("nova validade");
    expect(updated.pendingChange.patch.punicao).toBe("");
  });

  it("modal recebe descrição, validade, punição e o sinal de correção pendente", () => {
    const law = {
      id: "lei-x", number: 2, title: "Lei X", text: "texto", reason: "motivo",
      descricao: "o que manda", validade: "1 ano", punicao: "a pena",
      startDate: "2026-01-01", endDate: "2027-01-01", status: "ativa",
      pendingChange: { patch: {}, requestedAt: "2026-12-12T12:00:00Z", reason: "r", requestedBy: "você", votes: {} },
      articles: [{ number: 1, text: "regra" }], linkedLawIds: [], stance: "condicoes",
      quotaDosesPerMonth: null, powers: null, reviewRequests: [], history: []
    };
    const data = tribunal.tribunalLawModalData(law, [law], [], "2026-12-12");
    expect(data.descricao).toBe("o que manda");
    expect(data.validade).toBe("1 ano");
    expect(data.punicao).toBe("a pena");
    expect(data.pendingChange).toBe(true);
    expect(app).toContain("Descrição, validade e punição");
    expect(app).toContain("Punição se descumprir:");
  });

  it("normalização preserva os campos e lei antiga sem eles não quebra", () => {
    const base = {
      id: "lei-x", number: 2, title: "Lei X", text: "texto", reason: "motivo",
      startDate: "2026-01-01", endDate: "2027-01-01", status: "ativa"
    };
    const withFields = tribunal.normalizeTribunalData({ laws: [{ ...base, descricao: "d", validade: "v", punicao: "p" }] });
    expect(withFields.laws[0].descricao).toBe("d");
    expect(withFields.laws[0].validade).toBe("v");
    expect(withFields.laws[0].punicao).toBe("p");
    const without = tribunal.normalizeTribunalData({ laws: [base] });
    expect(without.laws[0].descricao).toBe("");
    expect(without.laws[0].validade).toBe("");
    expect(without.laws[0].punicao).toBe("");
  });

  it("Lei Seca padrão já nasce com a punição ditada por ele", () => {
    const law = tribunal.tribunalDefaultLaws()[0];
    expect(law.punicao).toBe("Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.");
    expect(law.validade).toContain("07/12/2026");
    expect(law.validade).toContain("07/12/2027");
    expect(law.descricao.length).toBeGreaterThan(0);
  });

  it("backfill: lei do álcool antiga ganha descrição, validade das datas e a punição ditada", () => {
    const old = {
      id: tribunal.TRIBUNAL_ALCOHOL_LAW_ID, number: 1, title: "Lei do álcool zero",
      text: "Nenhuma bebida.", reason: "Descontrole.",
      startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa"
    };
    const data = tribunal.normalizeTribunalData({ laws: [old] });
    expect(data.laws[0].punicao).toBe("Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.");
    expect(data.laws[0].validade).toBe("De 07/12/2026 a 07/12/2027.");
    expect(data.laws[0].descricao).toContain("Nenhuma bebida alcoólica");
  });

  it("backfill nunca sobrescreve o que ele já editou (nem campo apagado)", () => {
    const edited = {
      id: tribunal.TRIBUNAL_ALCOHOL_LAW_ID, number: 1, title: "Lei Seca",
      text: "Nenhuma bebida.", reason: "Descontrole.",
      descricao: "minha descrição", validade: "minha validade", punicao: "minha punição",
      startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa"
    };
    const data = tribunal.normalizeTribunalData({ laws: [edited] });
    expect(data.laws[0].descricao).toBe("minha descrição");
    expect(data.laws[0].validade).toBe("minha validade");
    expect(data.laws[0].punicao).toBe("minha punição");
    const cleared = tribunal.normalizeTribunalData({ laws: [{ ...edited, punicao: "" }] });
    expect(cleared.laws[0].punicao).toBe("");
  });

  it("formulários de criar e corrigir têm os três campos; lista mostra o resumo", () => {
    expect(page).toContain("id=\"tribunal-law-descricao\"");
    expect(page).toContain("id=\"tribunal-law-validade\"");
    expect(page).toContain("id=\"tribunal-law-punicao\"");
    expect(page).toContain("Punição se descumprir");
    expect(app).toContain("tribunal-law-edit-descricao");
    expect(app).toContain("tribunal-law-edit-validade");
    expect(app).toContain("tribunal-law-edit-punicao");
    expect(app).toContain("tribunal-law-summary");
    expect(css).toContain(".tribunal-law-summary");
    expect(darkCss).toContain(".tribunal-law-summary");
  });
});

describe("Fase 41 — História da bebida", () => {
  const fakeWindow = {};
  new Function("window", historiaSource)(fakeWindow);
  const historia = fakeWindow.tribunalHistoriaBebida;

  it("conteúdo existe com slides curtos no estilo das aulas", () => {
    expect(historia).toBeTruthy();
    expect(historia.title).toBe("História da bebida");
    expect(historia.slides.length).toBeGreaterThanOrEqual(6);
    for (const slide of historia.slides) {
      expect(slide.title.length).toBeGreaterThan(0);
      expect(slide.text.length).toBeGreaterThan(0);
      expect(slide.text.length).toBeLessThanOrEqual(280);
      expect(slide.analogy.length).toBeGreaterThan(0);
    }
    const all = historia.slides.map((slide) => `${slide.title} ${slide.text}`).join(" ").toLowerCase();
    expect(all).toContain("fígado");
    expect(all).toContain("cérebro");
    expect(all).toContain("família");
    expect(all).toContain("trânsito");
    expect(all).toContain("dependência");
  });

  it("vídeos reais verificados, com título, canal e link do YouTube", () => {
    expect(historia.videos.length).toBeGreaterThanOrEqual(3);
    expect(historia.videos.length).toBeLessThanOrEqual(5);
    for (const video of historia.videos) {
      expect(video.title.length).toBeGreaterThan(0);
      expect(video.channel.length).toBeGreaterThan(0);
      expect(video.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+$/);
    }
    const urls = historia.videos.map((video) => video.url);
    expect(urls).toContain("https://www.youtube.com/watch?v=y5XEwTDlriE");
    expect(urls).toContain("https://www.youtube.com/watch?v=Jqy1bmc0ZdM");
    expect(urls).toContain("https://www.youtube.com/watch?v=Wb9mY30DqUo");
    expect(urls).toContain("https://www.youtube.com/watch?v=DoMm9a_QEKE");
  });

  it("botão na lei do álcool, modal na página e script carregado", () => {
    expect(app).toContain("📖 História da bebida");
    expect(app).toContain("openTribunalHistoriaBebida");
    expect(app).toContain("law.id === TRIBUNAL_ALCOHOL_LAW_ID");
    expect(page).toContain("id=\"tribunal-historia-modal\"");
    expect(page).toContain("id=\"tribunal-historia-body\"");
    expect(page).toContain("src=\"tribunal-historia-bebida.js\"");
    expect(css).toContain(".tribunal-historia-videos");
    expect(darkCss).toContain(".tribunal-historia-videos");
  });

  it("service worker novo guarda o arquivo da história", () => {
    expect(sw).toContain("meus-estudos-v58");
    expect(sw).toContain("./tribunal-historia-bebida.js");
  });

  it("sem voz falada, sem anjo/diabo no conteúdo novo", () => {
    expect(historiaSource).not.toContain("speechSynthesis");
    expect(historiaSource.toLowerCase()).not.toContain("anjo");
    expect(historiaSource.toLowerCase()).not.toContain("diabo");
  });
});
