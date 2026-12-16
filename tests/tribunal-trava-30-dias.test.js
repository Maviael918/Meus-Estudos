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
const tribunal = new Function(
  lawIdSource + ";" + lawLockDaysSource + ";" +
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
  extractFunction(app, "tribunalLawVoteTally") + ";" +
  extractFunction(app, "tribunalLawVote") + ";" +
  extractFunction(app, "tribunalApproveLawCreation") + ";" +
  extractFunction(app, "tribunalApproveLawChange") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalCreateLaw") + ";" +
  extractFunction(app, "tribunalLawChangeLock") + ";" +
  extractFunction(app, "tribunalLawChangeLockLine") + ";" +
  extractFunction(app, "tribunalRequestLawChange") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalRequestLawReview") + ";" +
  extractFunction(app, "tribunalVoteLawReview") + ";" +
  extractFunction(app, "tribunalLawModalData") + ";" +
  extractFunction(app, "tribunalUid") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { TRIBUNAL_LAW_CHANGE_LOCK_DAYS, tribunalDefaultLaws, tribunalCreateLaw, tribunalApproveLawCreation, tribunalApproveLawChange, tribunalLawChangeLock, tribunalLawChangeLockLine, tribunalRequestLawChange, tribunalLawReviewOpen, tribunalRequestLawReview, tribunalVoteLawReview, tribunalLawModalData, normalizeTribunalData };"
)();

const {
  TRIBUNAL_LAW_CHANGE_LOCK_DAYS, tribunalDefaultLaws, tribunalCreateLaw,
  tribunalApproveLawCreation, tribunalApproveLawChange, tribunalLawChangeLock,
  tribunalLawChangeLockLine, tribunalRequestLawChange, tribunalLawReviewOpen,
  tribunalRequestLawReview, tribunalVoteLawReview, tribunalLawModalData,
  normalizeTribunalData
} = tribunal;

const leiSeca = () => tribunalDefaultLaws()[0];
const correctionPatch = { quotaDosesPerMonth: 2 };
const requestOn = (law, date) =>
  tribunalRequestLawChange(law, correctionPatch, new Date(`${date}T10:00:00.000Z`), "Ajustar a cota.", date);

describe("Fase 40 — trava de 30 dias para alterar lei", () => {
  it("a trava é de 30 dias e a Lei Seca só pode ser alterada a partir de 06/01/2027", () => {
    expect(TRIBUNAL_LAW_CHANGE_LOCK_DAYS).toBe(30);
    const lock = tribunalLawChangeLock(leiSeca(), "2026-12-12");
    expect(lock.baseDate).toBe("2026-12-07");
    expect(lock.unlockDate).toBe("2027-01-06");
    expect(lock.locked).toBe(true);
    expect(lock.daysLeft).toBe(25);
    expect(tribunalLawChangeLockLine(lock)).toContain("só pode ser alterada a partir de 06/01/2027");
    expect(tribunalLawChangeLockLine(lock)).toContain("faltam 25 dias");
  });

  it("correção bloqueada antes dos 30 dias e liberada no dia em que a trava vence", () => {
    expect(requestOn(leiSeca(), "2026-12-12")).toBeNull();
    expect(requestOn(leiSeca(), "2027-01-05")).toBeNull();
    const lock = tribunalLawChangeLock(leiSeca(), "2027-01-05");
    expect(lock.daysLeft).toBe(1);
    expect(tribunalLawChangeLockLine(lock)).toContain("falta 1 dia");
    const requested = requestOn(leiSeca(), "2027-01-06");
    expect(requested).not.toBeNull();
    expect(requested.pendingChange.patch.quotaDosesPerMonth).toBe(2);
    expect(tribunalLawChangeLock(leiSeca(), "2027-01-06").locked).toBe(false);
  });

  it("a trava conta da última correção aprovada, não da criação", () => {
    const law = {
      ...leiSeca(),
      history: [{
        requestedAt: "2027-01-06T10:00:00.000Z", requestedBy: "você",
        reason: "Ajustar a cota.", appliedAt: "2027-01-08T12:00:00.000Z",
        patch: { quotaDosesPerMonth: 2 }, votes: {},
        effectiveDate: "2027-01-08", outcome: "aprovado",
        decidedAt: "2027-01-08T12:00:00.000Z"
      }]
    };
    const lock = tribunalLawChangeLock(law, "2027-01-20");
    expect(lock.baseDate).toBe("2027-01-08");
    expect(lock.unlockDate).toBe("2027-02-07");
    expect(lock.locked).toBe(true);
    expect(requestOn(law, "2027-02-06")).toBeNull();
    expect(requestOn(law, "2027-02-07")).not.toBeNull();
  });

  it("correção reprovada ou empatada não reinicia a trava", () => {
    const law = {
      ...leiSeca(),
      history: [
        { requestedAt: "2027-01-06T10:00:00.000Z", requestedBy: "você", reason: "Correção reprovada.", appliedAt: "", patch: {}, votes: {}, effectiveDate: "", outcome: "reprovado", decidedAt: "2027-01-08T12:00:00.000Z" },
        { requestedAt: "2027-01-09T10:00:00.000Z", requestedBy: "você", reason: "Correção empatada.", appliedAt: "", patch: {}, votes: {}, effectiveDate: "", outcome: "empatado", decidedAt: "2027-01-11T12:00:00.000Z" }
      ]
    };
    const lock = tribunalLawChangeLock(law, "2027-01-12");
    expect(lock.baseDate).toBe("2026-12-07");
    expect(lock.locked).toBe(false);
    expect(requestOn(law, "2027-01-12")).not.toBeNull();
  });

  it("lei criada pelos 3 poderes: a trava conta da data em que entrou em vigor", () => {
    const proposed = tribunalCreateLaw(tribunalDefaultLaws(), {
      title: "Lei do estresse",
      reason: "O estresse me faz buscar alívio no álcool.",
      startDate: "2026-12-10",
      endDate: "2027-12-10",
      stance: "condicoes",
      articles: ["Em dia de estresse, pare 1 minuto e respire antes de decidir."],
      linkedLawIds: [],
      quotaDosesPerMonth: null
    }, "2026-12-10");
    expect(proposed.ok).toBe(true);
    // Proposta ainda não tem trava: ela nem está em vigor.
    expect(tribunalLawChangeLock(proposed.law, "2026-12-10")).toBeNull();
    let current = proposed.law;
    for (const [powerId, date] of [["religiao", "2026-12-18"], ["ciencia", "2026-12-19"], ["historia", "2026-12-20"], ["malaca", "2026-12-20"]]) { // Fase 65: 4º voto da Malaca, a qualquer hora
      const result = tribunalApproveLawCreation(current, powerId, "aprovado", "Aprovado com motivo.", date);
      expect(result.ok).toBe(true);
      current = result.law;
    }
    expect(current.status).toBe("ativa");
    expect(current.approval.effectiveDate).toBe("2026-12-20");
    const lock = tribunalLawChangeLock(current, "2026-12-21");
    expect(lock.baseDate).toBe("2026-12-20");
    expect(lock.unlockDate).toBe("2027-01-19");
    expect(requestOn(current, "2027-01-18")).toBeNull();
    expect(requestOn(current, "2027-01-19")).not.toBeNull();
  });

  it("criar lei nova não é afetado pela trava de outra lei", () => {
    // A Lei Seca está travada em 2026-12-12, mas uma lei nova pode
    // ser proposta e votada normalmente (3 poderes em 3 dias).
    expect(tribunalLawChangeLock(leiSeca(), "2026-12-12").locked).toBe(true);
    const proposed = tribunalCreateLaw(tribunalDefaultLaws(), {
      title: "Lei do sono",
      reason: "Dormir mal me deixa impulsivo.",
      startDate: "2026-12-12",
      endDate: "2027-12-12",
      stance: "condicoes",
      articles: ["Celular fora do quarto depois das 22h."],
      linkedLawIds: [],
      quotaDosesPerMonth: null
    }, "2026-12-12");
    expect(proposed.ok).toBe(true);
    let current = proposed.law;
    for (const [powerId, date] of [["religiao", "2026-12-12"], ["ciencia", "2026-12-13"], ["historia", "2026-12-14"], ["malaca", "2026-12-14"]]) { // Fase 65: 4º voto da Malaca
      const result = tribunalApproveLawCreation(current, powerId, "aprovado", "Aprovado com motivo.", date);
      expect(result.ok).toBe(true);
      current = result.law;
    }
    expect(current.status).toBe("ativa");
  });

  it("pedir revisão pode durante a trava; se abrir correção, ela só pode ser proposta depois dela", () => {
    const withReview = tribunalRequestLawReview(leiSeca(), "A cota de 1 vinho por mês não está funcionando para mim.", new Date("2026-12-12T10:00:00.000Z"));
    expect(withReview).not.toBeNull();
    let current = withReview;
    for (const [powerId, date] of [["religiao", "2026-12-12"], ["ciencia", "2026-12-13"], ["historia", "2026-12-14"], ["malaca", "2026-12-14"]]) { // Fase 65: 4º voto da Malaca
      const review = tribunalLawReviewOpen(current);
      const result = tribunalVoteLawReview(current, review.id, powerId, "abrir-correcao", "Abrir correção com motivo.", date);
      expect(result.ok).toBe(true);
      current = result.law;
      if (result.outcome !== "aguardando") {
        expect(result.outcome).toBe("abrir-correcao");
      }
    }
    // Revisão abriu correção, mas a trava vale até 2027-01-06.
    expect(requestOn(current, "2026-12-15")).toBeNull();
    expect(requestOn(current, "2027-01-06")).not.toBeNull();
  });

  it("o modal traz a trava e a tela mostra a linha da trava sem o botão de corrigir", () => {
    const data = tribunalLawModalData(leiSeca(), tribunalDefaultLaws(), [], "2026-12-12");
    expect(data.changeLock.locked).toBe(true);
    expect(data.changeLock.unlockDate).toBe("2027-01-06");
    const dataAfter = tribunalLawModalData(leiSeca(), tribunalDefaultLaws(), [], "2027-02-01");
    expect(dataAfter.changeLock.locked).toBe(false);
    expect(app).toContain("function tribunalLawChangeLock(");
    expect(app).toContain("tribunal-law-lock");
    expect(app).toContain("Trava de alteração");
    expect(app).toContain("!(changeLock && changeLock.locked)");
    expect(css).toContain(".tribunal-law-lock");
    expect(darkCss).toContain(".tribunal-law-lock");
    expect(page).not.toContain("speechSynthesis");
  });

  it("a trava sobrevive à normalização do estado sincronizado", () => {
    const law = {
      ...leiSeca(),
      history: [{
        requestedAt: "2027-01-06T10:00:00.000Z", requestedBy: "você",
        reason: "Ajustar a cota.", appliedAt: "2027-01-08T12:00:00.000Z",
        patch: { quotaDosesPerMonth: 2 }, votes: {},
        effectiveDate: "2027-01-08", outcome: "aprovado",
        decidedAt: "2027-01-08T12:00:00.000Z"
      }]
    };
    const data = normalizeTribunalData({
      version: 1, laws: [law], cases: [], breaches: [], hearings: [], diary: []
    });
    const lock = tribunalLawChangeLock(data.laws[0], "2027-01-20");
    expect(lock.baseDate).toBe("2027-01-08");
    expect(lock.unlockDate).toBe("2027-02-07");
    expect(lock.locked).toBe(true);
  });
});
