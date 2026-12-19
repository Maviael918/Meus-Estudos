// Fase 74 (regra dele em 2026-12-17): categorias de canetada.
// 🥇 ouro não passa por votação, recurso só depois de 30 dias;
// 🥈 prata igual, 15 dias; 🥉 bronze vota como antes.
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
const categories = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
expect(categories).toBeTruthy();

const t = new Function(
  "const TRIBUNAL_NEW_LAW_MIN_DAYS = 20;" + categories + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  ["tribunalFormatDate", "tribunalIsValidDate", "tribunalLawNumberLabel",
   "tribunalLawPowerLabel", "tribunalLawNextPower", "tribunalLawVote",
   "tribunalUid", "tribunalLawReviewOpen", "tribunalDecreeCategory",
   "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate",
   "tribunalPresidentDecreeOpen", "tribunalPresidentDecreeWaitingAppeal",
   "tribunalDecreeAppealAvailable", "tribunalDecreeStatusLine",
   "tribunalLawSnapshot", "tribunalPresidentCleanPatch",
   "tribunalPresidentDecree", "tribunalAppealPresidentDecree",
   "tribunalVotePresidentDecree", "tribunalLawExtinctionOpen",
   "tribunalVisibleLaws", "tribunalLawCreatedDate", "tribunalNewLawGate"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalDecreeCategory, tribunalDecreeAppealDate, tribunalPresidentDecreeOpen, tribunalPresidentDecreeWaitingAppeal, tribunalDecreeAppealAvailable, tribunalDecreeStatusLine, tribunalPresidentDecree, tribunalAppealPresidentDecree, tribunalVotePresidentDecree, tribunalNewLawGate };"
)();

const lei = (extra = {}) => ({
  id: "lei-1", number: 1, title: "Lei do álcool zero", status: "ativa",
  text: "Art. 1º — Nenhuma bebida.", descricao: "Sem bebida.", validade: "1 ano",
  punicao: "Pena de 1 a 6 meses sem beber.", quotaDosesPerMonth: 1,
  articles: [{ number: 1, text: "Nenhuma bebida alcoólica." }],
  pendingChange: null, reviewRequests: [], presidentDecrees: [],
  extinctionRequests: [], history: [],
  approval: { proposedAt: "2026-11-01T12:00:00Z", votes: {} },
  ...extra
});
const patch = { articles: [{ number: 1, text: "Uma taça no Natal, sem carro, controlada, dentro da cota." }] };
const decree = (category, law = lei()) =>
  t.tribunalPresidentDecree(law, patch, "Esclarecer a taça no Natal.", new Date("2026-12-17T10:00:00Z"), "2026-12-17", category);

describe("Fase 74 — canetada de ouro, prata e bronze", () => {
  it("ouro vale na hora, sem votação, recurso só a partir do dia 31", () => {
    const result = decree("ouro");
    expect(result.ok).toBe(true);
    expect(result.outcome).toBe("valendo-sem-votacao");
    expect(result.law.articles[0].text).toContain("taça no Natal");
    expect(t.tribunalPresidentDecreeOpen(result.law)).toBeNull();
    const waiting = t.tribunalPresidentDecreeWaitingAppeal(result.law);
    expect(waiting.category).toBe("ouro");
    expect(waiting.appealAvailableDate).toBe("2027-01-16");
    expect(t.tribunalDecreeAppealAvailable(waiting, "2027-01-15")).toBe(false);
    expect(t.tribunalDecreeAppealAvailable(waiting, "2027-01-16")).toBe(true);
    expect(t.tribunalDecreeStatusLine(waiting, "2026-12-17")).toContain("🥇 Canetada de ouro");
    expect(t.tribunalDecreeStatusLine(waiting, "2026-12-17")).toContain("liberado a partir de 16/01/2027");
    // Votar direto não pode: não há votação aberta.
    const vote = t.tribunalVotePresidentDecree(result.law, waiting.id, "religiao", "derrubar", "brecha", "2026-12-18");
    expect(vote.ok).toBe(false);
    expect(vote.error).toBe("canetada-sem-votacao");
  });

  it("prata vale na hora, sem votação, recurso depois de 15 dias", () => {
    const result = decree("prata");
    expect(result.ok).toBe(true);
    const waiting = t.tribunalPresidentDecreeWaitingAppeal(result.law);
    expect(waiting.appealAvailableDate).toBe("2027-01-01");
    expect(t.tribunalDecreeAppealAvailable(waiting, "2026-12-31")).toBe(false);
    expect(t.tribunalDecreeAppealAvailable(waiting, "2027-01-01")).toBe(true);
    expect(t.tribunalDecreeStatusLine(waiting, "2026-12-17")).toContain("🥈 Canetada de prata");
  });

  it("bronze (e canetada sem categoria) vota como hoje", () => {
    for (const category of ["bronze", undefined]) {
      const result = decree(category);
      expect(result.ok).toBe(true);
      expect(result.outcome).toBe("aguardando-revisao");
      expect(t.tribunalPresidentDecreeOpen(result.law).category).toBe("bronze");
      expect(t.tribunalPresidentDecreeWaitingAppeal(result.law)).toBeNull();
    }
    expect(decree("diamante").error).toBe("categoria-invalida");
    expect(t.tribunalDecreeCategory({})).toBe("bronze");
    expect(t.tribunalDecreeCategory({ status: "aguardando-revisao" })).toBe("bronze");
  });

  it("recurso antes do prazo é barrado; depois abre a votação", () => {
    const result = decree("ouro");
    const waiting = t.tribunalPresidentDecreeWaitingAppeal(result.law);
    const early = t.tribunalAppealPresidentDecree(result.law, waiting.id, "ciencia", "Achei brecha.", "2027-01-15");
    expect(early.ok).toBe(false);
    expect(early.error).toBe("recurso-antes-do-prazo");
    expect(early.appealAvailableDate).toBe("2027-01-16");
    expect(t.tribunalAppealPresidentDecree(result.law, waiting.id, "ciencia", "", "2027-01-16").error).toBe("motivo-vazio");
    expect(t.tribunalAppealPresidentDecree(result.law, waiting.id, "ninguem", "brecha", "2027-01-16").error).toBe("ministro-invalido");
    const opened = t.tribunalAppealPresidentDecree(result.law, waiting.id, "ciencia", "A taça virou brecha para exagerar.", "2027-01-16");
    expect(opened.ok).toBe(true);
    expect(opened.outcome).toBe("recurso-aberto");
    const open = t.tribunalPresidentDecreeOpen(opened.law);
    expect(open.appeal.by).toBe("ciencia");
    expect(open.appeal.byLabel).toContain("Leon");
    expect(t.tribunalDecreeStatusLine(open, "2027-01-16")).toContain("recurso de Leon");
  });

  it("maioria derruba no recurso e restaura o texto anterior", () => {
    const result = decree("prata");
    const waiting = t.tribunalPresidentDecreeWaitingAppeal(result.law);
    let law = t.tribunalAppealPresidentDecree(result.law, waiting.id, "religiao", "Brecha na lei.", "2027-01-01").law;
    const votes = [
      ["malaca", "derrubar", "O Presidente de amanhã agradece.", "2027-01-01"],
      ["religiao", "derrubar", "Brecha confirmada.", "2027-01-01"],
      ["ciencia", "manter", "Controlada, sem brecha.", "2027-01-02"],
      ["historia", "derrubar", "O passado mostra o risco.", "2027-01-03"]
    ];
    let last = null;
    for (const [power, decision, reason, date] of votes) {
      last = t.tribunalVotePresidentDecree(law, waiting.id, power, decision, reason, date);
      expect(last.ok, power).toBe(true);
      law = last.law;
    }
    expect(last.outcome).toBe("derrubada");
    expect(law.articles[0].text).toBe("Nenhuma bebida alcoólica.");
    expect(law.history.at(-1).reason).toContain("🥈 Canetada de prata");
    expect(law.history.at(-1).reason).toContain("Recurso de Rafael");
  });

  it("maioria mantém no recurso e a canetada fica definitiva", () => {
    const result = decree("ouro");
    const waiting = t.tribunalPresidentDecreeWaitingAppeal(result.law);
    let law = t.tribunalAppealPresidentDecree(result.law, waiting.id, "historia", "Quero rever.", "2027-01-16").law;
    const votes = [
      ["religiao", "manter", "Esclarecimento justo.", "2027-01-16"],
      ["ciencia", "manter", "Sem brecha.", "2027-01-17"],
      ["historia", "derrubar", "Discordo.", "2027-01-18"],
      ["malaca", "manter", "Controlada e sem carro.", "2027-01-18"]
    ];
    let last = null;
    for (const [power, decision, reason, date] of votes) {
      last = t.tribunalVotePresidentDecree(law, waiting.id, power, decision, reason, date);
      expect(last.ok, power).toBe(true);
      law = last.law;
    }
    expect(last.outcome).toBe("mantida");
    expect(law.articles[0].text).toContain("taça no Natal");
  });

  it("ouro/prata sem votação não trava lei nova; bronze e recurso aberto travam", () => {
    const gold = decree("ouro").law;
    expect(t.tribunalNewLawGate([gold], "2026-12-17").allowed).toBe(true);
    const bronze = decree("bronze").law;
    const gateBronze = t.tribunalNewLawGate([bronze], "2026-12-17");
    expect(gateBronze.allowed).toBe(false);
    expect(gateBronze.open.map((e) => e.kind)).toContain("canetada");
    const waiting = t.tribunalPresidentDecreeWaitingAppeal(gold);
    const appealed = t.tribunalAppealPresidentDecree(gold, waiting.id, "malaca", "Brecha.", "2027-01-16").law;
    expect(t.tribunalNewLawGate([appealed], "2027-01-16").allowed).toBe(false);
  });

  it("não empilha outra canetada enquanto ouro/prata espera recurso", () => {
    const gold = decree("ouro").law;
    const again = t.tribunalPresidentDecree(gold, { descricao: "Outra." }, "Outra mudança.", new Date(), "2026-12-20", "ouro");
    expect(again.ok).toBe(false);
    expect(again.error).toBe("canetada-aguardando-recurso");
  });

  it("tela: escolha da categoria, selo, pauta, advogado e recurso", () => {
    expect(app).toContain("function tribunalDecreeCategoryField");
    expect(app).toContain("Categoria da canetada — o Presidente escolhe:");
    expect(app).toContain("🥇 Canetada de ouro");
    expect(app).toContain("NÃO passa por votação");
    expect(app).toContain("function tribunalDecreeAppealForm");
    expect(app).toContain("⚖️ Recorrer — abrir votação de derrubada");
    expect(app).toContain("canetada-recurso");
    expect(app).toContain("recurso liberado a partir de");
    expect(app).toContain("function tribunalAdvogadoDecreeNote");
    expect(app).toContain("são 3 categorias");
    expect(app).toContain("valendo-sem-votacao");
    expect(css).toContain(".tribunal-decree-category.is-ouro");
    expect(dark).toContain(".tribunal-law-book-badge.is-canetada-prata");
  });

  it("cache sobe para v56", () => {
    expect(sw).toContain("meus-estudos-v73");
  });
});
