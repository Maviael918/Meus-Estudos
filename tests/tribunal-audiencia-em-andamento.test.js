import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  // Tenta primeiro a forma de uma linha (ex.: ["negado", ...]); se não
  // for de uma linha, cai na forma multi-linha terminada por "\n];".
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const situationLabelsSource = app.match(/const TRIBUNAL_REPORT_SITUATION_LABELS = \{[^}]+\};/)?.[0];
expect(situationLabelsSource).toBeTruthy();
const outcomeLabelsSource = app.match(/const TRIBUNAL_REPORT_OUTCOME_LABELS = \{[^}]+\};/)?.[0];
expect(outcomeLabelsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + situationLabelsSource + ";" + outcomeLabelsSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalPendingHearing") + ";" +
  extractFunction(app, "tribunalHasPendingHearing") + ";" +
  extractFunction(app, "tribunalIsArchived") + ";" +
  extractFunction(app, "tribunalArchiveCase") + ";" +
  extractFunction(app, "tribunalCanReopen") + ";" +
  extractFunction(app, "tribunalMoveInstance") + ";" +
  extractFunction(app, "tribunalReportAdd") + ";" +
  extractFunction(app, "tribunalVereditoDayOfYear") + ";" +
  extractFunction(app, "tribunalVereditoDailyCase") + ";" +
  extractFunction(app, "tribunalSyncStateHasContent") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  extractFunction(app, "tribunalResolveSync") + ";" +
  "return { tribunalDefaultLaws, tribunalIsValidDate, tribunalIsVerdictRevealed, tribunalPendingHearing, tribunalHasPendingHearing, tribunalIsArchived, tribunalArchiveCase, tribunalCanReopen, tribunalMoveInstance, tribunalReportAdd, tribunalVereditoDailyCase, tribunalSyncStateHasContent, initialTribunalData, normalizeTribunalData, tribunalResolveSync };"
)();

const {
  tribunalIsValidDate, tribunalIsVerdictRevealed, tribunalPendingHearing,
  tribunalHasPendingHearing, tribunalIsArchived, tribunalArchiveCase,
  tribunalCanReopen, tribunalMoveInstance, tribunalReportAdd,
  tribunalVereditoDailyCase, tribunalSyncStateHasContent,
  initialTribunalData, normalizeTribunalData, tribunalResolveSync
} = tribunal;

const TODAY = "2026-12-10";
const HEARING_DAY = "2026-12-11"; // sexta-feira: a audiência real do usuário
const YESTERDAY = "2026-12-09";

// Caso de verdade do usuário: veredito já revelado (votado ontem), mas
// com audiência marcada para sexta — tem que estar em andamento.
const judgedCase = {
  id: "caso-audiencia", type: "alcool", description: "Beber uma cerveja na festa",
  amountCents: null, verdict: "negado", reason: "Negado pela lei do álcool zero.",
  createdAt: "2026-12-08T20:00:00.000Z", voteDate: YESTERDAY,
  archived: false, archivedAt: "", instance: 1, instances: [], transitoEmJulgado: false
};
const openCase = { ...judgedCase, id: "caso-aberto", voteDate: TODAY, verdict: "condicoes" };
const archivedCase = { ...judgedCase, id: "caso-arquivado", archived: true, archivedAt: TODAY };

const pendingHearing = {
  id: "audiencia-caso-audiencia", caseId: "caso-audiencia",
  caseDescription: "Beber uma cerveja na festa", caseType: "alcool",
  originalVerdict: "negado", argument: "Quero recorrer.",
  appealDate: "2026-12-08", hearingDate: HEARING_DAY, status: "aguardando",
  decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
};
const heldHearing = {
  ...pendingHearing, status: "realizada", decision: "mantido",
  reason: "Mantido pela banca.", decidedAt: HEARING_DAY
};
const pastHearing = { ...pendingHearing, hearingDate: YESTERDAY };
const otherCaseHearing = { ...pendingHearing, id: "audiencia-outro-caso", caseId: "caso-outro" };
const hearings = [pendingHearing];

function splitCases(cases, today, list) {
  return {
    open: cases.filter((item) => !tribunalIsArchived(item, today, list)),
    archived: cases.filter((item) => tribunalIsArchived(item, today, list))
  };
}

describe("Fase 27 — caso com audiência pendente está em andamento", () => {
  it("veredito revelado + audiência pendente: não é arquivo, mesmo com o veredito revelado", () => {
    expect(tribunalIsVerdictRevealed(judgedCase, TODAY)).toBe(true);
    expect(tribunalHasPendingHearing(judgedCase, TODAY, hearings)).toBe(true);
    expect(tribunalPendingHearing(judgedCase, TODAY, hearings)).toBe(pendingHearing);
    expect(tribunalIsArchived(judgedCase, TODAY, hearings)).toBe(false);
    // A audiência é de outro caso: não segura este caso no andamento.
    expect(tribunalIsArchived(judgedCase, TODAY, [otherCaseHearing])).toBe(true);
    // Sem pauta, o veredito revelado continua sendo arquivo.
    expect(tribunalIsArchived(judgedCase, TODAY, [])).toBe(true);
    expect(tribunalIsArchived(judgedCase, TODAY)).toBe(true);
  });

  it("audiência no dia e audiência futura seguram o caso; audiência passada, não", () => {
    expect(tribunalIsArchived(judgedCase, HEARING_DAY, hearings)).toBe(false);
    expect(tribunalIsArchived(judgedCase, TODAY, [{ ...pendingHearing, hearingDate: "2026-12-18" }])).toBe(false);
    expect(tribunalIsArchived(judgedCase, TODAY, [pastHearing])).toBe(true);
    expect(tribunalHasPendingHearing(judgedCase, TODAY, [pastHearing])).toBe(false);
  });

  it("depois que a audiência é realizada, o caso volta a ser arquivo", () => {
    expect(tribunalHasPendingHearing(judgedCase, HEARING_DAY, [heldHearing])).toBe(false);
    expect(tribunalIsArchived(judgedCase, HEARING_DAY, [heldHearing])).toBe(true);
    expect(tribunalIsArchived(judgedCase, TODAY, [heldHearing])).toBe(true);
  });

  it("caso aberto sem audiência continua em andamento; caso arquivado sem audiência continua no arquivo", () => {
    expect(tribunalIsArchived(openCase, TODAY, hearings)).toBe(false);
    expect(tribunalIsArchived(archivedCase, TODAY, [])).toBe(true);
    expect(tribunalIsArchived(archivedCase, TODAY, hearings)).toBe(true);
  });

  it("não arquiva enquanto a audiência está pendente, e depois dela arquiva", () => {
    expect(tribunalArchiveCase(judgedCase, TODAY, hearings)).toEqual({ ok: false, error: "audiencia-pendente" });
    expect(tribunalArchiveCase(judgedCase, TODAY, [heldHearing]).ok).toBe(true);
    expect(tribunalArchiveCase(judgedCase, TODAY, []).ok).toBe(true);
  });

  it("com audiência pendente o caso pode subir de instância; sem audiência e sem arquivo, não", () => {
    const moved = tribunalMoveInstance(judgedCase, "condicoes", "Na 2ª instância, com condições dá para tentar.", TODAY, hearings);
    expect(moved.ok).toBe(true);
    expect(moved.case.instance).toBe(2);
    expect(tribunalMoveInstance(openCase, "permitido", "Quero subir.", TODAY, hearings)).toEqual({ ok: false, error: "caso-nao-arquivado" });
    expect(tribunalMoveInstance(archivedCase, "condicoes", "Na 2ª instância, com condições dá para tentar.", TODAY, [])).toMatchObject({ ok: true });
  });

  it("com audiência pendente o caso pode reabrir na 1ª instância (não é arquivo)", () => {
    expect(tribunalCanReopen(judgedCase, TODAY, hearings)).toEqual({ ok: true });
    expect(tribunalCanReopen(judgedCase, TODAY, [heldHearing])).toEqual({ ok: false, reason: "caso-arquivado" });
  });
});

describe("Fase 27 — a divisão Em andamento / Arquivo e o drama do Veredito incluem o caso com audiência", () => {
  it("o caso com audiência pendente aparece em Em andamento, não no Arquivo", () => {
    const split = splitCases([judgedCase, openCase, archivedCase], TODAY, hearings);
    expect(split.open.map((item) => item.id)).toEqual(["caso-audiencia", "caso-aberto"]);
    expect(split.archived.map((item) => item.id)).toEqual(["caso-arquivado"]);
    const afterHearing = splitCases([judgedCase, openCase, archivedCase], TODAY, [heldHearing]);
    expect(afterHearing.open.map((item) => item.id)).toEqual(["caso-aberto"]);
    expect(afterHearing.archived.map((item) => item.id)).toEqual(["caso-audiencia", "caso-arquivado"]);
  });

  it("o caso do dia e o seletor do drama incluem o caso com audiência pendente", () => {
    expect(tribunalVereditoDailyCase([judgedCase], TODAY, hearings).id).toBe("caso-audiencia");
    expect(tribunalVereditoDailyCase([judgedCase], TODAY, [heldHearing])).toBeNull();
    expect(tribunalVereditoDailyCase([judgedCase], TODAY, [])).toBeNull();
    expect(tribunalVereditoDailyCase([archivedCase], TODAY, hearings)).toBeNull();
    const open = [judgedCase, openCase, archivedCase].filter((item) => !tribunalIsArchived(item, TODAY, hearings));
    expect(open.map((item) => item.id)).toEqual(["caso-audiencia", "caso-aberto"]);
  });

  it("a tela usa a pauta nas listas, no seletor e no caso do dia", () => {
    expect(app).toContain("tribunalIsArchived(item, today, tribunalData.hearings)");
    expect(app).toContain("tribunalVereditoDailyCase(tribunalData.cases, today, tribunalData.hearings)");
    expect(app).toContain("tribunalVereditoDailyCase(tribunalData.cases, studyDateValue(), tribunalData.hearings)");
    expect(app).toContain("tribunalPendingHearing(caseRecord, today, hearings)");
    expect(app).toContain("Audiência marcada para ");
  });
});

describe("Fase 27 — relatar algo sobre o caso antes da audiência (Fase 18, só o formulário mínimo)", () => {
  it("o relato salva em 3 toques, ligado ao caso, como diário do Tribunal", () => {
    const result = tribunalReportAdd([], {
      situation: "vontade", outcome: "resisti",
      what: "Vontade forte na festa, saí mais cedo",
      caseId: "caso-audiencia", date: TODAY
    }, TODAY);
    expect(result.ok).toBe(true);
    expect(result.entries).toHaveLength(1);
    expect(result.entry).toMatchObject({
      kind: "relato", postSituation: true, situation: "vontade",
      outcome: "resisti", caseId: "caso-audiencia", date: TODAY
    });
    expect(result.entry.text).toContain("saí mais cedo");
    expect(result.entry.id.startsWith("relato-")).toBe(true);
  });

  it("os três resultados valem (resisti, cedi, meio-termo) e o texto é opcional", () => {
    for (const outcome of ["resisti", "cedi", "meio-termo"]) {
      const result = tribunalReportAdd([], { situation: "festa", outcome, caseId: "caso-audiencia" }, TODAY);
      expect(result.ok).toBe(true);
      expect(result.entry.outcome).toBe(outcome);
      expect(result.entry.kind).toBe("relato");
    }
    const noWhat = tribunalReportAdd([], { situation: "festa", outcome: "resisti", caseId: "caso-audiencia" }, TODAY);
    expect(noWhat.ok).toBe(true);
    expect(noWhat.entry.text).toContain("resistiu");
  });

  it("o relato viaja no estado do Tribunal (sincroniza pelo Supabase, sem migração) e o Advogado o cita", () => {
    const result = tribunalReportAdd([], {
      situation: "vontade", outcome: "resisti",
      what: "Vontade forte na festa, saí mais cedo",
      caseId: "caso-audiencia", date: TODAY
    }, TODAY);
    const data = normalizeTribunalData({ ...initialTribunalData(), diary: result.entries });
    expect(data.diary).toHaveLength(1);
    expect(data.diary[0]).toMatchObject({ kind: "relato", postSituation: true, caseId: "caso-audiencia", outcome: "resisti" });
    expect(app).toContain("tribunalReportAdd(tribunalData.diary, {");
    expect(app).toContain("caseId: caseRecord.id");
  });

  it("o cartão do caso em andamento tem o botão de relatar e a nota de segurança — e só ele", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain('textContent = "Relatar algo sobre este caso"');
    expect(card).toContain("tribunalReportAdd(tribunalData.diary, {");
    expect(card).toContain("Sem bronca e sem perda de ponto");
    expect(card).not.toContain("Relatar o que aconteceu");
    expect(card).not.toContain('id="tribunal-report-form"');
    expect(page).not.toContain('id="tribunal-report-form"');
    expect(css).toContain(".tribunal-report-box");
    expect(css).toContain(".tribunal-report-chip");
    expect(css).toContain(".tribunal-hearing-line");
    expect(app).not.toContain("speechSynthesis");
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
  });
});

describe("Fase 27 — a trava de sync: cópia vazia do servidor nunca apaga o celular", () => {
  function state(data, updatedAt) {
    return { data, updatedAt };
  }

  const localWithCase = {
    laws: [], cases: [judgedCase], breaches: [], hearings: [pendingHearing], diary: []
  };
  const localWithDiaryOnly = {
    laws: [], cases: [], breaches: [], hearings: [],
    diary: [{ id: "r1", date: TODAY, kind: "relato", text: "Resisti", postSituation: true }]
  };
  const emptyRemote = { laws: [], cases: [], breaches: [], hearings: [], diary: [] };
  const remoteWithCase = {
    laws: [], cases: [{ id: "caso-pc", type: "outro", description: "Caso do PC", verdict: "permitido" }],
    breaches: [], hearings: [], diary: []
  };

  it("servidor vazio e mais novo não apaga o local: envia o local", () => {
    const result = tribunalResolveSync(
      state(localWithCase, "2026-12-07T10:00:00.000Z"),
      state(emptyRemote, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("upload-local");
    expect(result.data).toBe(localWithCase);
    expect(result.reason).toBe("remote-empty");
  });

  it("vale para conteúdo só no diário ou só na audiência — qualquer conteúdo local protege", () => {
    for (const local of [localWithDiaryOnly, { laws: [], cases: [], breaches: [], hearings: [pendingHearing], diary: [] }]) {
      const result = tribunalResolveSync(
        state(local, "2026-12-07T10:00:00.000Z"),
        state(emptyRemote, "2026-12-07T11:00:00.000Z"),
        { loggedIn: true, online: true }
      );
      expect(result.action).toBe("upload-local");
      expect(result.data).toBe(local);
    }
    expect(tribunalSyncStateHasContent(localWithCase)).toBe(true);
    expect(tribunalSyncStateHasContent(localWithDiaryOnly)).toBe(true);
    expect(tribunalSyncStateHasContent(emptyRemote)).toBe(false);
    expect(tribunalSyncStateHasContent({})).toBe(false);
  });

  it("servidor não vazio e mais novo continua vencendo: usa a cópia do servidor", () => {
    const result = tribunalResolveSync(
      state(localWithCase, "2026-12-07T10:00:00.000Z"),
      state(remoteWithCase, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("use-remote");
    expect(result.data).toBe(remoteWithCase);
  });

  it("quando os dois lados estão vazios, nada muda: aparelho novo baixa a cópia do servidor", () => {
    const fresh = initialTribunalData();
    const result = tribunalResolveSync(
      state(fresh, fresh.updatedAt),
      state(emptyRemote, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("use-remote");
    expect(result.data).toBe(emptyRemote);
  });

  it("a trava não muda o resto da regra: sem login, sem conexão e sem cópia no servidor ficam iguais", () => {
    expect(tribunalResolveSync(state(localWithCase, "2026-12-07T10:00:00.000Z"), state(emptyRemote, "2026-12-07T11:00:00.000Z"), { loggedIn: false, online: true }).reason).toBe("logged-out");
    expect(tribunalResolveSync(state(localWithCase, "2026-12-07T10:00:00.000Z"), state(emptyRemote, "2026-12-07T11:00:00.000Z"), { loggedIn: true, online: false }).reason).toBe("offline");
    expect(tribunalResolveSync(state(localWithCase, "2026-12-07T10:00:00.000Z"), null, { loggedIn: true, online: true }).action).toBe("upload-local");
  });
});
