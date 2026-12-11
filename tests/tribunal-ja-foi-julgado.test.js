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
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();
const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = [^;]+;/)?.[0];
expect(hearingDaysSource).toBeTruthy();
const hearingDecisionsSource = app.match(/const TRIBUNAL_HEARING_DECISIONS = \[[^\]]+\];/)?.[0];
expect(hearingDecisionsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + hearingDaysSource + ";" +
  hearingDecisionsSource + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalAddBusinessDays") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalVerdictDisplay") + ";" +
  extractFunction(app, "tribunalCaseDateLabel") + ";" +
  extractFunction(app, "tribunalJudgmentDateLabel") + ";" +
  extractFunction(app, "tribunalPendingHearing") + ";" +
  extractFunction(app, "tribunalHasPendingHearing") + ";" +
  extractFunction(app, "tribunalDecidedHearing") + ";" +
  extractFunction(app, "tribunalIsArchived") + ";" +
  extractFunction(app, "tribunalCanReopen") + ";" +
  extractFunction(app, "tribunalMoveInstance") + ";" +
  extractFunction(app, "tribunalAppeal") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalHoldHearing") + ";" +
  extractFunction(app, "tribunalHearingDaysLeft") + ";" +
  "return { tribunalFormatDate, tribunalIsValidDate, tribunalAddBusinessDays, tribunalVerdictLabel, tribunalIsVerdictRevealed, tribunalVerdictDisplay, tribunalCaseDateLabel, tribunalJudgmentDateLabel, tribunalPendingHearing, tribunalHasPendingHearing, tribunalDecidedHearing, tribunalIsArchived, tribunalCanReopen, tribunalMoveInstance, tribunalAppeal, tribunalMajorityVerdict, tribunalHoldHearing, tribunalHearingDaysLeft };"
)();

const {
  tribunalFormatDate, tribunalJudgmentDateLabel, tribunalPendingHearing,
  tribunalHasPendingHearing, tribunalDecidedHearing, tribunalIsArchived,
  tribunalMoveInstance, tribunalAppeal, tribunalMajorityVerdict,
  tribunalHoldHearing, tribunalHearingDaysLeft
} = tribunal;

const TODAY = "2026-12-10";
const HEARING_DAY = "2026-12-11"; // sexta-feira: a audiência real do usuário
const YESTERDAY = "2026-12-09";

// O caso de verdade do usuário: veredito revelado (votado ontem),
// negado pela lei do álcool zero; recorreu pedindo que vinho conte
// como degustação, com audiência na sexta 11/12.
const judgedCase = {
  id: "caso-audiencia", type: "alcool", description: "Beber uma cerveja na festa",
  amountCents: null, verdict: "negado", reason: "Negado pela lei do álcool zero.",
  createdAt: "2026-12-08T20:00:00.000Z", voteDate: YESTERDAY,
  archived: false, archivedAt: "", instance: 1, instances: [], transitoEmJulgado: false,
  appeal: null
};
const pendingHearing = (overrides = {}) => ({
  id: "audiencia-caso-audiencia", caseId: "caso-audiencia",
  caseDescription: "Beber uma cerveja na festa", caseType: "alcool",
  originalVerdict: "negado", argument: "Quero que vinho conte como degustação.",
  appealDate: "2026-12-08", hearingDate: HEARING_DAY, status: "aguardando",
  decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: "",
  ...overrides
});
const heldHearing = (overrides = {}) => ({
  ...pendingHearing(), status: "realizada", decision: "mantido",
  reason: "A lei do álcool zero não abre exceção para degustação.",
  decidedAt: HEARING_DAY,
  ...overrides
});

describe("Fase 32 — P1: o selo JULGADO no cartão do caso", () => {
  it("tribunalDecidedHearing acha a audiência decidida do caso — e só ela", () => {
    const held = heldHearing();
    expect(tribunalDecidedHearing(judgedCase, [pendingHearing()])).toBeNull();
    expect(tribunalDecidedHearing(judgedCase, [])).toBeNull();
    expect(tribunalDecidedHearing(judgedCase, [held])).toBe(held);
    // A audiência é de outro caso: não é a decidida deste caso.
    expect(tribunalDecidedHearing(judgedCase, [{ ...heldHearing(), caseId: "caso-outro" }])).toBeNull();
  });

  it("com duas audiências decididas, vale a mais recente pela data da decisão", () => {
    const older = heldHearing({ id: "audiencia-antiga", decidedAt: "2026-12-05", reason: "Primeira audiência." });
    const newer = heldHearing({ decidedAt: HEARING_DAY, reason: "Segunda audiência." });
    expect(tribunalDecidedHearing(judgedCase, [older, newer])).toBe(newer);
    expect(tribunalDecidedHearing(judgedCase, [newer, older])).toBe(newer);
  });

  it("o dia do julgamento passa a ser o dia da audiência decidida", () => {
    expect(tribunalJudgmentDateLabel(judgedCase, heldHearing())).toBe("11/12/2026");
    // Sem audiência decidida, continua sendo o dia em que a banca votou.
    expect(tribunalJudgmentDateLabel(judgedCase)).toBe("09/12/2026");
    expect(tribunalJudgmentDateLabel(judgedCase, null)).toBe("09/12/2026");
    expect(tribunalJudgmentDateLabel(judgedCase, pendingHearing())).toBe("09/12/2026");
  });

  it("o cartão mostra o selo com data, decisão e motivo — e usa a audiência para o dia e o motivo", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain("tribunalDecidedHearing(caseRecord, hearings)");
    expect(card).toContain("tribunalJudgmentDateLabel(caseRecord, decidedHearing)");
    expect(card).toContain("Julgado em audiência em ");
    expect(card).toContain("decisão: ");
    // O motivo exibido é o do júri, não o antigo do voto da banca.
    expect(card).toContain("decidedHearing && decidedHearing.reason ? decidedHearing.reason : display.reason");
  });

  it("o motivo da audiência vira o motivo do caso: nunca contradiz o veredito novo", () => {
    const appealed = tribunalAppeal({ ...judgedCase }, "Quero que vinho conte como degustação.", "2026-12-08");
    expect(appealed.ok).toBe(true);
    // O júri muda o veredito para permitido, com o motivo novo.
    const result = tribunalHoldHearing(appealed.hearing, appealed.case, "permitido", "Na festa de família, uma taça não é descontrole.", "", HEARING_DAY);
    expect(result.ok).toBe(true);
    expect(result.case.verdict).toBe("permitido");
    expect(result.case.reason).toBe("Na festa de família, uma taça não é descontrole.");
    expect(result.case.reason).not.toContain("Negado pela lei do álcool zero");
    // E o cartão passa a mostrar o motivo do júri, não o antigo.
    expect(tribunalDecidedHearing(result.case, [result.hearing]).reason).toBe("Na festa de família, uma taça não é descontrole.");
    expect(tribunalJudgmentDateLabel(result.case, result.hearing)).toBe("11/12/2026");
  });

  it("audiência decidida antes desta fase (legado, motivo antigo no caso) também mostra o motivo certo", () => {
    // Estado sincronizado antes da Fase 32: o caso ainda guarda o
    // motivo do voto da banca, mas a audiência decidida já tem o
    // motivo do júri. O selo e o dia usam a audiência.
    const legacyCase = { ...judgedCase, verdict: "permitido", reason: "Negado pela lei do álcool zero.", appeal: { argument: "Quero que vinho conte como degustação.", hearingDate: HEARING_DAY, status: "decidida", outcome: "permitido", reason: "Na festa de família, uma taça não é descontrole.", externalReview: "", sources: "", jury: null } };
    const legacyHearing = heldHearing({ decision: "permitido", reason: "Na festa de família, uma taça não é descontrole." });
    const decided = tribunalDecidedHearing(legacyCase, [legacyHearing]);
    expect(decided).not.toBeNull();
    expect(decided.reason).toBe("Na festa de família, uma taça não é descontrole.");
    expect(decided.reason).not.toBe(legacyCase.reason);
    expect(tribunalJudgmentDateLabel(legacyCase, decided)).toBe("11/12/2026");
  });
});

describe("Fase 32 — P2: o formulário da audiência fecha depois de registrar", () => {
  it("o caminho de sucesso esconde a caixa, limpa o id e o status e confirma com toast", () => {
    const submit = extractFunction(app, "submitTribunalHearing");
    expect(submit).toContain('byId("tribunal-hearing-form-box")');
    expect(submit).toContain('if (formBox) formBox.classList.add("hidden")');
    expect(submit).toContain('byId("tribunal-hearing-id").value = ""');
    expect(submit).toContain('byId("tribunal-hearing-status").textContent = ""');
    expect(submit).toContain('showToast(`Decisão registrada: ');
    expect(submit).toContain('"success"');
    expect(submit).toContain('byId("tribunal-hearing-form").reset()');
    // O texto parado na tela não existe mais: a confirmação é o toast.
    expect(submit).not.toContain('byId("tribunal-hearing-status").textContent = `Decisão registrada:');
  });

  it("registrar a audiência de sexta no DOM fecha o formulário e não deixa reenviar", () => {
    const { submitTribunalHearing, registry, calls } = makeSubmitHarness({
      laws: [], cases: [{ ...judgedCase, appeal: { argument: "Quero que vinho conte como degustação.", hearingDate: HEARING_DAY, status: "aguardando", outcome: null, reason: "", externalReview: "", sources: "", jury: null } }],
      hearings: [pendingHearing()]
    });
    // Antes: o formulário está aberto, com a audiência de sexta.
    expect(registry["tribunal-hearing-form-box"].classList.contains("hidden")).toBe(false);
    expect(registry["tribunal-hearing-id"].value).toBe("audiencia-caso-audiencia");
    expect(registry["tribunal-hearing-status"].textContent).toBe("Texto antigo parado na tela.");
    submitTribunalHearing({ preventDefault: () => {} });
    // Depois: a audiência foi registrada, o formulário fechou e limpou.
    expect(registry["tribunal-hearing-form-box"].classList.contains("hidden")).toBe(true);
    expect(registry["tribunal-hearing-id"].value).toBe("");
    expect(registry["tribunal-hearing-status"].textContent).toBe("");
    expect(registry["tribunal-hearing-form"].resetCalled).toBe(true);
    expect(calls.toasts).toHaveLength(1);
    expect(calls.toasts[0].type).toBe("success");
    expect(calls.toasts[0].msg).toContain("Decisão registrada:");
    expect(calls.saved).toBe(1);
    expect(calls.rendered).toBe(1);
    // Reenviar sem escolher outra audiência não registra nada de novo.
    submitTribunalHearing({ preventDefault: () => {} });
    expect(calls.saved).toBe(1);
    expect(calls.toasts).toHaveLength(2);
    expect(calls.toasts[1].msg).toContain("Escolha uma audiência na pauta");
  });
});

describe("Fase 32 — P3: a trava do recurso — depois do júri, só nova audiência", () => {
  it("recorrer depois da audiência decidida agenda uma nova audiência, sem deixar escolher a decisão", () => {
    const withHearing = { ...judgedCase, archived: true, archivedAt: YESTERDAY, appeal: { argument: "Quero que vinho conte como degustação.", hearingDate: HEARING_DAY, status: "decidida", outcome: "mantido", reason: "A lei não abre exceção.", externalReview: "", sources: "", jury: null } };
    // Mesmo pedindo "permitido", o usuário não escolhe: o júri decide.
    const result = tribunalMoveInstance(withHearing, "permitido", "O júri não ouviu o lado da família.", TODAY, [heldHearing()]);
    expect(result.ok).toBe(true);
    expect(result.needsHearing).toBe(true);
    expect(result.case.verdict).toBe("negado");
    expect(result.case.instance).toBe(2);
    expect(result.case.instances).toEqual([{ level: 2, decision: null, reason: "O júri não ouviu o lado da família.", date: TODAY, hearingId: "audiencia-caso-audiencia-inst2", pendingHearing: true }]);
    expect(result.hearing.id).toBe("audiencia-caso-audiencia-inst2");
    expect(result.hearing.caseId).toBe("caso-audiencia");
    expect(result.hearing.originalVerdict).toBe("negado");
    expect(result.hearing.argument).toBe("O júri não ouviu o lado da família.");
    // Recorreu na quinta 10/12: +3 dias úteis = terça 15/12.
    expect(result.hearing.hearingDate).toBe("2026-12-15");
    expect(result.hearing.status).toBe("aguardando");
    expect(result.hearing.decision).toBeNull();
    expect(result.case.appeal.status).toBe("aguardando");
  });

  it("sem audiência decidida, o recurso continua como antes: você escolhe a decisão", () => {
    const archived = { ...judgedCase, archived: true, archivedAt: TODAY };
    const result = tribunalMoveInstance(archived, "condicoes", "Na 2ª instância, com condições dá para tentar.", TODAY, []);
    expect(result.ok).toBe(true);
    expect(result.needsHearing).toBeUndefined();
    expect(result.hearing).toBeUndefined();
    expect(result.case.verdict).toBe("condicoes");
    expect(result.case.instances).toEqual([{ level: 2, decision: "condicoes", reason: "Na 2ª instância, com condições dá para tentar.", date: TODAY }]);
  });

  it("a decisão da nova audiência preenche o registro da instância", () => {
    const withHearing = { ...judgedCase, archived: true, archivedAt: YESTERDAY, appeal: { argument: "Quero que vinho conte como degustação.", hearingDate: HEARING_DAY, status: "decidida", outcome: "mantido", reason: "A lei não abre exceção.", externalReview: "", sources: "", jury: null } };
    const moved = tribunalMoveInstance(withHearing, "permitido", "O júri não ouviu o lado da família.", TODAY, [heldHearing()]);
    expect(moved.ok).toBe(true);
    const juryVotes = [
      { juror: "disciplinado", vote: "permitido", reason: "Uma taça na família não é descontrole." },
      { juror: "cauteloso", vote: "permitido", reason: "Com limite, dá." },
      { juror: "amigo", vote: "permitido", reason: "Ele estava com a família." },
      { juror: "contador", vote: "negado", reason: "A lei é zero." },
      { juror: "ja-passou", vote: "negado", reason: "A lei é zero." }
    ];
    expect(tribunalMajorityVerdict(juryVotes).verdict).toBe("permitido");
    const held = tribunalHoldHearing(moved.hearing, moved.case, "permitido", "O novo júri ouviu a família e permitiu uma taça.", "", "2026-12-15", "", juryVotes);
    expect(held.ok).toBe(true);
    expect(held.case.verdict).toBe("permitido");
    expect(held.case.instances).toHaveLength(1);
    expect(held.case.instances[0]).toMatchObject({ level: 2, hearingId: "audiencia-caso-audiencia-inst2", decision: "permitido", pendingHearing: false });
    expect(held.case.archivedAt).toBe("2026-12-15");
  });

  it("o júri manter o veredito também preenche a instância — com o veredito final", () => {
    const withHearing = { ...judgedCase, archived: true, archivedAt: YESTERDAY, appeal: { argument: "Quero que vinho conte como degustação.", hearingDate: HEARING_DAY, status: "decidida", outcome: "mantido", reason: "A lei não abre exceção.", externalReview: "", sources: "", jury: null } };
    const moved = tribunalMoveInstance(withHearing, "permitido", "O júri não ouviu o lado da família.", TODAY, [heldHearing()]);
    const juryVotes = [
      { juror: "disciplinado", vote: "negado", reason: "A lei é zero." },
      { juror: "cauteloso", vote: "negado", reason: "A lei é zero." },
      { juror: "amigo", vote: "negado", reason: "A lei é zero." },
      { juror: "contador", vote: "permitido", reason: "Com limite, dá." },
      { juror: "ja-passou", vote: "permitido", reason: "Com limite, dá." }
    ];
    const held = tribunalHoldHearing(moved.hearing, moved.case, "mantido", "O novo júri manteve: a lei não abre exceção.", "", "2026-12-15", "", juryVotes);
    expect(held.ok).toBe(true);
    expect(held.case.verdict).toBe("negado");
    expect(held.hearing.decision).toBe("mantido");
    expect(held.case.instances[0]).toMatchObject({ level: 2, decision: "negado", pendingHearing: false });
  });

  it("repetir a audiência direto continua bloqueado", () => {
    const appealed = tribunalAppeal({ ...judgedCase }, "Quero que vinho conte como degustação.", "2026-12-08");
    const done = tribunalHoldHearing(appealed.hearing, appealed.case, "mantido", "A lei não abre exceção.", "", HEARING_DAY);
    expect(done.ok).toBe(true);
    expect(tribunalHoldHearing(done.hearing, done.case, "permitido", "De novo.", "", HEARING_DAY)).toEqual({ ok: false, error: "audiencia-ja-realizada" });
  });

  it("tribunalAppeal: recurso com audiência aguardando bloqueia; depois de decidida, permite com id por instância", () => {
    const first = tribunalAppeal({ ...judgedCase }, "Quero que vinho conte como degustação.", "2026-12-08");
    expect(first.ok).toBe(true);
    expect(first.hearing.id).toBe("audiencia-caso-audiencia");
    expect(tribunalAppeal(first.case, "Segundo recurso.", "2026-12-09")).toEqual({ ok: false, error: "recurso-ja-usado" });
    const decided = tribunalHoldHearing(first.hearing, first.case, "mantido", "A lei não abre exceção.", "", HEARING_DAY);
    expect(decided.case.appeal.status).toBe("decidida");
    const second = tribunalAppeal(decided.case, "O júri não ouviu o lado da família.", "2026-12-12");
    expect(second.ok).toBe(true);
    expect(second.hearing.id).toBe("audiencia-caso-audiencia-inst2");
    expect(second.hearing.status).toBe("aguardando");
    expect(second.case.appeal.status).toBe("aguardando");
  });

  it("enquanto a nova audiência está pendente, o caso fica em andamento e não dá para recorrer de novo", () => {
    const withHearing = { ...judgedCase, archived: true, archivedAt: YESTERDAY, appeal: { argument: "Quero que vinho conte como degustação.", hearingDate: HEARING_DAY, status: "decidida", outcome: "mantido", reason: "A lei não abre exceção.", externalReview: "", sources: "", jury: null } };
    const moved = tribunalMoveInstance(withHearing, "permitido", "O júri não ouviu o lado da família.", TODAY, [heldHearing()]);
    expect(tribunalIsArchived(moved.case, TODAY, [moved.hearing])).toBe(false);
    expect(tribunalHasPendingHearing(moved.case, TODAY, [moved.hearing])).toBe(true);
    // O caminho antigo (tribunalAppeal) fica fechado enquanto o caso
    // está arquivado com a audiência pendente: o novo recurso só anda
    // pelo botão Recorrer do cartão (tribunalMoveInstance), que some
    // da tela enquanto o caso está em andamento.
    expect(tribunalAppeal(moved.case, "Outro recurso.", TODAY)).toEqual({ ok: false, error: "caso-arquivado" });
    // Depois que a nova audiência é realizada, o caso volta a ser arquivo.
    const held = tribunalHoldHearing(moved.hearing, moved.case, "mantido", "Mantido.", "", "2026-12-15");
    expect(tribunalIsArchived(held.case, "2026-12-15", [held.hearing])).toBe(true);
  });

  it("o cartão avisa que a decisão foi do júri, esconde o seletor e empurra a nova audiência para a pauta", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain("Esta decisão foi do júri em audiência — o recurso agenda uma nova audiência com um novo júri.");
    expect(card).toContain("tribunalMoveInstance(caseRecord, decidedHearing ? null : decisionSelect.value, reasonInput.value, today, hearings)");
    expect(card).toContain("tribunalData.hearings = [...(Array.isArray(tribunalData.hearings) ? tribunalData.hearings : []), result.hearing]");
    expect(card).toContain("nova audiência marcada para ");
    expect(card).toContain("com um novo júri.");
  });
});

describe("Fase 32 — P4: audiência atrasada não fecha o caso", () => {
  it("audiência com a data passada continua pendente e o caso em andamento", () => {
    const overdue = pendingHearing({ hearingDate: YESTERDAY });
    expect(tribunalPendingHearing(judgedCase, TODAY, [overdue])).toBe(overdue);
    expect(tribunalHasPendingHearing(judgedCase, TODAY, [overdue])).toBe(true);
    expect(tribunalIsArchived(judgedCase, TODAY, [overdue])).toBe(false);
    // A audiência de sexta continua pendente no dia e depois dele.
    expect(tribunalIsArchived(judgedCase, HEARING_DAY, [pendingHearing()])).toBe(false);
    expect(tribunalIsArchived(judgedCase, "2026-12-12", [pendingHearing()])).toBe(false);
    expect(tribunalHearingDaysLeft(HEARING_DAY, "2026-12-12")).toBe(-1);
  });

  it("o cartão avisa que a audiência está atrasada, em vez da data marcada", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain("Audiência atrasada — realize quando puder");
    expect(card).toContain("tribunalHearingDaysLeft(pendingHearing.hearingDate, today)");
  });
});

describe("Fase 32 — P5: a pauta separa marcadas de julgadas", () => {
  it("a página tem as duas listas, com o formulário onde estava", () => {
    expect(page).toContain('id="tribunal-hearings-list"');
    expect(page).toContain('id="tribunal-hearings-decided-list"');
    expect(page).toContain("Audiências julgadas");
    expect(page).toContain('id="tribunal-hearing-form-box"');
    expect(page).toContain('id="tribunal-hearing-form"');
    const order = ["tribunal-hearings-list", "tribunal-hearings-decided-list", "tribunal-hearing-form-box", "tribunal-advogado-analysis"];
    const positions = order.map((id) => page.indexOf(`id="${id}"`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("pendente vai para marcadas e decidida para julgadas, com a data da decisão", () => {
    const { renderTribunalHearings, registry } = makeRenderHarness({
      laws: [], cases: [judgedCase], hearings: [pendingHearing(), heldHearing()]
    });
    renderTribunalHearings(TODAY);
    const pendingText = allText(registry["tribunal-hearings-list"]);
    expect(pendingText).toContain("11/12/2026");
    expect(pendingText).toContain("falta 1 dia");
    expect(pendingText).toContain("Quero que vinho conte como degustação.");
    expect(pendingText).not.toContain("Julgada em");
    expect(findButton(registry["tribunal-hearings-list"])).not.toBeNull();
    const decidedText = allText(registry["tribunal-hearings-decided-list"]);
    expect(decidedText).toContain("Julgada em 11/12/2026 — decisão: ⛔ Negado");
    expect(decidedText).toContain("A lei do álcool zero não abre exceção para degustação.");
    expect(findButton(registry["tribunal-hearings-decided-list"])).toBeNull();
  });

  it("sem audiência em cada lado, só as linhas curtas", () => {
    const { renderTribunalHearings, registry } = makeRenderHarness({ laws: [], cases: [judgedCase], hearings: [] });
    renderTribunalHearings(TODAY);
    expect(registry["tribunal-hearings-list"].children[0].textContent).toBe("Nenhuma audiência marcada.");
    expect(registry["tribunal-hearings-decided-list"].children[0].textContent).toBe("Nenhuma audiência julgada.");
    const onlyDecided = makeRenderHarness({ laws: [], cases: [judgedCase], hearings: [heldHearing()] });
    onlyDecided.renderTribunalHearings(TODAY);
    expect(onlyDecided.registry["tribunal-hearings-list"].children[0].textContent).toBe("Nenhuma audiência marcada.");
    expect(allText(onlyDecided.registry["tribunal-hearings-decided-list"])).toContain("Julgada em 11/12/2026");
  });
});

describe("Fase 32 — P6: arquivado com a data da decisão da audiência", () => {
  it("tribunalHoldHearing carimba archivedAt com a data da decisão", () => {
    const appealed = tribunalAppeal({ ...judgedCase }, "Quero que vinho conte como degustação.", "2026-12-08");
    const result = tribunalHoldHearing(appealed.hearing, appealed.case, "mantido", "A lei não abre exceção.", "", HEARING_DAY);
    expect(result.ok).toBe(true);
    expect(result.case.archivedAt).toBe(HEARING_DAY);
    expect(tribunalFormatDate(result.case.archivedAt)).toBe("11/12/2026");
    // O cartão mostra "Arquivado em DD/MM" quando o caso é arquivo.
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain("Arquivado");
    expect(card).toContain("tribunalFormatDate(caseRecord.archivedAt)");
  });

  it("tribunalArchiveCase saiu: não era chamada em lugar nenhum e não fica código morto", () => {
    expect(app).not.toContain("function tribunalArchiveCase(");
    expect(app).not.toContain("tribunalArchiveCase(");
  });
});

describe("Fase 32 — nada além do pedido: tela enxuta, sem voz, sem anjo/diabo", () => {
  it("o cartão continua só com o pedido, e a pauta continua sendo o único painel de volta", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    for (const removed of ["tribunal-step", "Pedir revisão da sentença", "Critérios:", "Julgar às cegas", "Segunda opinião externa", "Fontes consultadas", "tribunalCaseStep(", "tribunalRequestReview("]) {
      expect(card).not.toContain(removed);
    }
    expect(app).not.toContain("speechSynthesis");
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
    expect(page.toLowerCase()).not.toContain("diabo");
    expect(page.toLowerCase()).not.toContain("anjo");
    expect(css).toContain(".tribunal-hearing-line");
    expect(css).toContain(".tribunal-appeal-box");
  });
});

// --- DOM falso mínimo, no mesmo padrão do teste da Fase 29: criar
// elementos, append/replaceChildren, classList, addEventListener e os
// campos do formulário (value, disabled, reset, scrollIntoView, focus). ---
class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.disabled = false;
    this.resetCalled = false;
    this.handlers = {};
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        const next = force !== undefined ? force : !classes.has(name);
        if (next) classes.add(name); else classes.delete(name);
        return next;
      }
    };
    this._classes = classes;
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  setAttribute(name, value) { this[name] = String(value); }
  reset() { this.resetCalled = true; }
  scrollIntoView() {}
  focus() {}
}

function allText(el) {
  let out = el.textContent || "";
  for (const child of el.children || []) out += " " + allText(child);
  return out;
}

function findButton(el) {
  if (el.tagName === "BUTTON") return el;
  for (const child of el.children || []) {
    const found = findButton(child);
    if (found) return found;
  }
  return null;
}

function makeRenderHarness(data) {
  const registry = {};
  for (const id of ["tribunal-hearings-list", "tribunal-hearings-decided-list", "tribunal-hearing-id", "tribunal-jury-box", "tribunal-hearing-decision", "tribunal-hearing-form", "tribunal-hearing-reason", "tribunal-hearing-form-box"]) {
    registry[id] = new FakeElement(id.includes("form") && !id.includes("box") ? "form" : "div");
  }
  registry["tribunal-jury-box"].classList.add("hidden");
  registry["tribunal-hearing-form-box"].classList.add("hidden");
  const document = { createElement: (tag) => new FakeElement(tag) };
  const byId = (id) => registry[id] || null;
  const carData = { records: [], monthlyBudgetCents: 0 };
  const render = new Function(
    "tribunalData", "carData", "document", "byId",
    "let tribunalCurrentJury = [];" +
    extractConst(app, "TRIBUNAL_JURY") + ";" +
    extractFunction(app, "tribunalIsValidDate") + ";" +
    extractFunction(app, "tribunalFormatDate") + ";" +
    extractFunction(app, "tribunalVerdictLabel") + ";" +
    extractFunction(app, "tribunalHearingDaysLeft") + ";" +
    extractFunction(app, "tribunalNormalizeText") + ";" +
    extractFunction(app, "tribunalPrecedentScore") + ";" +
    extractFunction(app, "tribunalSimilarCases") + ";" +
    extractFunction(app, "tribunalCoherenceCheck") + ";" +
    extractFunction(app, "tribunalMajorityVerdict") + ";" +
    extractFunction(app, "tribunalJuryVotes") + ";" +
    extractFunction(app, "tribunalCarContext") + ";" +
    extractFunction(app, "tribunalJuryVotesElement") + ";" +
    extractFunction(app, "renderTribunalHearings") + ";" +
    "return { renderTribunalHearings, getJury: () => tribunalCurrentJury };"
  )(data, carData, document, byId);
  return { ...render, registry };
}

function makeSubmitHarness(data) {
  const registry = {};
  for (const id of ["tribunal-hearings-list", "tribunal-hearings-decided-list", "tribunal-hearing-id", "tribunal-jury-box", "tribunal-hearing-decision", "tribunal-hearing-form", "tribunal-hearing-reason", "tribunal-hearing-external", "tribunal-hearing-sources", "tribunal-hearing-status", "tribunal-hearing-form-box"]) {
    registry[id] = new FakeElement(id.includes("form") && !id.includes("box") ? "form" : "div");
  }
  registry["tribunal-hearing-id"].value = "audiencia-caso-audiencia";
  registry["tribunal-hearing-decision"].value = "mantido";
  registry["tribunal-hearing-reason"].value = "A lei do álcool zero não abre exceção para degustação.";
  registry["tribunal-hearing-external"].value = "";
  registry["tribunal-hearing-sources"].value = "";
  registry["tribunal-hearing-status"].textContent = "Texto antigo parado na tela.";
  const calls = { toasts: [], saved: 0, rendered: 0, feedback: [] };
  const document = { createElement: (tag) => new FakeElement(tag) };
  const byId = (id) => registry[id] || null;
  // O júri já sorteado (3 a 2 para manter o veredito negado): o
  // submit não precisa sortear outro nem ler o contexto do carro.
  const juryVotes = [
    { juror: "disciplinado", vote: "negado", reason: "A lei é zero." },
    { juror: "cauteloso", vote: "negado", reason: "A lei é zero." },
    { juror: "amigo", vote: "negado", reason: "A lei é zero." },
    { juror: "contador", vote: "permitido", reason: "Com limite, dá." },
    { juror: "ja-passou", vote: "permitido", reason: "Com limite, dá." }
  ];
  const submit = new Function(
    "tribunalData", "document", "byId", "studyDateValue", "saveTribunalData", "renderTribunal", "showToast", "playFeedback",
    "let tribunalCurrentJury = " + JSON.stringify(juryVotes) + ";" +
    extractConst(app, "TRIBUNAL_HEARING_DECISIONS") + ";" +
    extractFunction(app, "tribunalIsValidDate") + ";" +
    extractFunction(app, "tribunalFormatDate") + ";" +
    extractFunction(app, "tribunalVerdictLabel") + ";" +
    extractFunction(app, "tribunalMajorityVerdict") + ";" +
    extractFunction(app, "tribunalHoldHearing") + ";" +
    extractFunction(app, "submitTribunalHearing") + ";" +
    "return { submitTribunalHearing };"
  )(
    data, document, byId, () => HEARING_DAY,
    () => { calls.saved += 1; },
    () => { calls.rendered += 1; },
    (msg, type) => { calls.toasts.push({ msg, type }); },
    (...args) => { calls.feedback.push(args); }
  );
  return { ...submit, registry, calls };
}
