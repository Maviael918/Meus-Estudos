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
const stepLabelsSource = app.match(/const TRIBUNAL_CASE_STEP_LABELS = \{[^}]+\};/)?.[0];
expect(stepLabelsSource).toBeTruthy();
const storySituationsSource = app.match(/const TRIBUNAL_STORY_SITUATIONS = \[[^\]]+\];/)?.[0];
expect(storySituationsSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" + situationLabelsSource + ";" + outcomeLabelsSource + ";" + stepLabelsSource + ";" + storySituationsSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalNormalizeText") + ";" +
  extractFunction(app, "tribunalPrecedentScore") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalJudgeCase") + ";" +
  extractFunction(app, "tribunalMajorityVerdict") + ";" +
  extractFunction(app, "tribunalDiaryTriggerSummary") + ";" +
  extractFunction(app, "tribunalBenchJudge") + ";" +
  extractFunction(app, "tribunalDiaryAdd") + ";" +
  extractFunction(app, "tribunalDiaryFindRelevant") + ";" +
  extractFunction(app, "tribunalReportAdd") + ";" +
  extractFunction(app, "tribunalStoryAdd") + ";" +
  extractFunction(app, "tribunalAdvogadoAnalise") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalCaseStep") + ";" +
  extractFunction(app, "tribunalCaseStepLabel") + ";" +
  extractFunction(app, "tribunalCaseNextStep") + ";" +
  extractFunction(app, "tribunalRequestReview") + ";" +
  extractFunction(app, "tribunalPendingHearing") + ";" +
  extractFunction(app, "tribunalHasPendingHearing") + ";" +
  extractFunction(app, "tribunalIsArchived") + ";" +
  extractFunction(app, "tribunalArchiveCase") + ";" +
  extractFunction(app, "tribunalCanReopen") + ";" +
  extractFunction(app, "tribunalMoveInstance") + ";" +
  extractFunction(app, "tribunalInstanceBadge") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalAdvogadoAnalise, tribunalStoryAdd, tribunalCaseStep, tribunalCaseStepLabel, tribunalCaseNextStep, tribunalRequestReview, tribunalIsArchived, tribunalArchiveCase, tribunalCanReopen, tribunalMoveInstance, tribunalInstanceBadge, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalAdvogadoAnalise, tribunalStoryAdd,
  tribunalCaseStep, tribunalCaseStepLabel, tribunalCaseNextStep,
  tribunalRequestReview, tribunalIsArchived, tribunalArchiveCase,
  tribunalCanReopen, tribunalMoveInstance, tribunalInstanceBadge,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const TODAY = "2026-12-09";
const YESTERDAY = "2026-12-08";

const openCase = {
  id: "caso-aberto", type: "financas", description: "Comprar um curso de R$ 200,00",
  amountCents: 20000, verdict: "condicoes", reason: "Permitido com condições.",
  criteria: { saude: 0, custo: 1, gatilho: 0, urgencia: 0 },
  voteDate: TODAY, storyId: "", archived: false, instance: 1, instances: [], reviewRequests: []
};
const reviewContext = {
  today: TODAY, laws, carMonthSpentCents: 0, carMonthlyBudgetCents: 100000,
  diary: [], pastCases: [], breaches: []
};

describe("Tribunal de verdade — contar a história ao Advogado (Fase 21)", () => {
  it("a história entra no diário marcada para o Advogado, com texto, tipo e data", () => {
    const result = tribunalStoryAdd([], {
      text: "Na festa de sábado, todo mundo estava bebendo e eu fiquei com vontade forte, mas saí mais cedo.",
      situation: "festa", date: "2026-12-08", caseId: "caso-aberto"
    }, TODAY);
    expect(result.ok).toBe(true);
    expect(result.entry.kind).toBe("historia");
    expect(result.entry.forAdvogado).toBe(true);
    expect(result.entry.persona).toBe("todas");
    expect(result.entry.situation).toBe("festa");
    expect(result.entry.date).toBe("2026-12-08");
    expect(result.entry.caseId).toBe("caso-aberto");
    expect(result.entry.text).toContain("saí mais cedo");
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]).toBe(result.entry);
  });

  it("história sem texto não entra", () => {
    expect(tribunalStoryAdd([], { text: "   ", situation: "festa" }, TODAY)).toEqual({ ok: false, error: "texto-vazio" });
  });

  it("o Advogado cita a história primeiro, com as palavras dele", () => {
    const diary = [
      { id: "r1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa, resisti", postSituation: true, situation: "festa", outcome: "resisti", caseId: "", where: "" },
      { id: "h1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "historia", forAdvogado: true, situation: "festa", text: "Na festa de sábado, todo mundo estava bebendo e eu fiquei com vontade forte, mas saí mais cedo.", caseId: "caso-aberto" }
    ];
    const result = tribunalAdvogadoAnalise(
      { type: "alcool", description: "Beber uma cerveja na festa" },
      { today: "2026-12-07", laws, diary }
    );
    expect(result.stories).toBe(1);
    expect(result.latestStory).toMatchObject({ entryId: "h1", date: "2026-12-08", situation: "festa" });
    expect(result.latestStory.text).toContain("saí mais cedo");
    expect(result.storyCitations).toHaveLength(1);
    expect(result.storyCitations[0]).toMatchObject({ entryId: "h1", kind: "historia" });
    expect(result.text).toContain("Na sua história você disse: \"Na festa de sábado, todo mundo estava bebendo e eu fiquei com vontade forte, mas saí mais cedo.\" (08/12/2026)");
    // A história vem antes dos relatos na análise.
    expect(result.text.indexOf("Na sua história você disse")).toBeLessThan(result.text.indexOf("Nos seus relatos"));
  });

  it("sem história, a análise não inventa citação", () => {
    const result = tribunalAdvogadoAnalise(
      { type: "carro", description: "Trocar os pneus" },
      { today: "2026-12-07", laws, diary: [] }
    );
    expect(result.stories).toBe(0);
    expect(result.latestStory).toBeNull();
    expect(result.storyCitations).toEqual([]);
    expect(result.text).not.toContain("Na sua história você disse");
  });

  it("o formulário da história existe na página, no painel do Advogado", () => {
    expect(page).toContain('id="tribunal-story-form"');
    expect(page).toContain('id="tribunal-story-text"');
    expect(page).toContain('id="tribunal-story-type"');
    expect(page).toContain('id="tribunal-story-date"');
    expect(page).toContain('id="tribunal-story-case"');
    expect(page).toContain("Contar minha história ao Advogado");
    expect(page).toContain("Contar ao Advogado");
    expect(app).toContain("function tribunalStoryAdd(");
    expect(app).toContain("function submitTribunalStory(");
    expect(app).toContain('byId("tribunal-story-form").addEventListener("submit", submitTribunalStory);');
  });
});

describe("Tribunal de verdade — o caso em 3 passos (Fase 21)", () => {
  it("sem história, o caso está no passo 1", () => {
    expect(tribunalCaseStep(openCase, TODAY)).toBe(1);
    expect(tribunalCaseStepLabel(1)).toBe("1 · História");
    expect(tribunalCaseNextStep(openCase, TODAY)).toContain("conte a sua história ao Advogado");
  });

  it("com a história contada e o veredito ainda fechado, o caso está no passo 2", () => {
    const withStory = { ...openCase, storyId: "historia-123" };
    expect(tribunalCaseStep(withStory, TODAY)).toBe(2);
    expect(tribunalCaseStepLabel(2)).toBe("2 · Análise do Advogado");
    expect(tribunalCaseNextStep(withStory, TODAY)).toContain("o veredito sai amanhã");
  });

  it("com o veredito revelado, o caso está no passo 3, com ou sem história", () => {
    const revealed = { ...openCase, voteDate: YESTERDAY };
    expect(tribunalCaseStep(revealed, TODAY)).toBe(3);
    expect(tribunalCaseStep({ ...revealed, storyId: "historia-123" }, TODAY)).toBe(3);
    expect(tribunalCaseStepLabel(3)).toBe("3 · Decisão do juiz/banca");
    expect(tribunalCaseNextStep(revealed, TODAY)).toContain("arquivado");
  });

  it("a tela do caso mostra o passo, a instância e o próximo passo (Fase 21) — Fase 22: o cartão enxuto não mostra mais o passo", () => {
    // As funções de passo continuam existindo (os dados não mudaram),
    // mas o cartão enxuto da Fase 22 não exibe passo nem próximo passo.
    expect(app).toContain("function tribunalCaseStep(");
    expect(app).toContain("function tribunalCaseStepLabel(");
    expect(app).toContain("function tribunalCaseNextStep(");
    expect(app).not.toContain("Passo ${step} de 3");
    expect(app).toContain("function tribunalMinimalCaseElement(");
    expect(page).toContain("Em andamento");
    expect(page).toContain("Arquivo");
    expect(page).not.toContain("Casos em andamento");
    expect(page).not.toContain("1) História, 2) Análise do Advogado, 3) Decisão do juiz/banca");
  });
});

describe("Tribunal de verdade — revisão da sentença (Fase 21)", () => {
  it("enquanto o veredito está aberto, o Advogado pode pedir a revisão, com motivo — e a banca vota de novo", () => {
    const result = tribunalRequestReview(openCase, "Lembrei de um detalhe que muda o caso.", reviewContext, TODAY);
    expect(result.ok).toBe(true);
    expect(result.request.reason).toBe("Lembrei de um detalhe que muda o caso.");
    expect(result.request.date).toBe(TODAY);
    expect(result.request.previousVerdict).toBe("condicoes");
    expect(result.request.newVerdict).toBe("condicoes");
    expect(result.changed).toBe(false);
    expect(result.request.votes).toHaveLength(3);
    expect(result.request.votes.map((vote) => vote.member)).toEqual(["juiz", "psicologo", "consultor"]);
    expect(result.case.reviewRequests).toHaveLength(1);
    expect(result.case.reviewRequests[0]).toBe(result.request);
    expect(result.case.verdict).toBe("condicoes");
  });

  it("se a banca mudar de ideia na revisão, o veredito novo fica registrado e a mudança é marcada", () => {
    const alcoholCase = {
      id: "caso-alcool", type: "alcool", description: "Beber uma cerveja na festa",
      amountCents: null, verdict: "negado", reason: "Negado pela lei.",
      criteria: { saude: 3, custo: 0, gatilho: 2, urgencia: 0 },
      voteDate: TODAY, storyId: "", archived: false, instance: 1, instances: [], reviewRequests: []
    };
    // Sem a lei em vigor no contexto, a banca não mantém o "negado".
    const result = tribunalRequestReview(alcoholCase, "A lei venceu ontem, quero que revejam.", { ...reviewContext, laws: [] }, TODAY);
    expect(result.ok).toBe(true);
    expect(result.changed).toBe(true);
    expect(result.request.previousVerdict).toBe("negado");
    expect(result.request.newVerdict).toBe("condicoes");
    expect(result.case.verdict).toBe("condicoes");
    expect(result.case.reviewRequests).toHaveLength(1);
  });

  it("sem motivo, não há revisão", () => {
    expect(tribunalRequestReview(openCase, "   ", reviewContext, TODAY)).toEqual({ ok: false, error: "motivo-vazio" });
  });

  it("depois que o caso é arquivado, a revisão é bloqueada", () => {
    const archived = { ...openCase, archived: true, archivedAt: TODAY };
    expect(tribunalRequestReview(archived, "Quero rever.", reviewContext, TODAY)).toEqual({ ok: false, error: "caso-arquivado" });
    const revealed = { ...openCase, voteDate: YESTERDAY };
    expect(tribunalRequestReview(revealed, "Quero rever.", reviewContext, TODAY)).toEqual({ ok: false, error: "caso-arquivado" });
  });

  it("a tela mostra o pedido de revisão enquanto o veredito está aberto (Fase 21) — Fase 22: a caixa de revisão saiu do cartão enxuto", () => {
    // A função continua existindo (os pedidos antigos continuam salvos
    // e visíveis atrás do botão Detalhes), mas o cartão enxuto não
    // mostra mais a caixa de pedir revisão.
    expect(app).toContain("function tribunalRequestReview(");
    expect(app).not.toContain("Pedir revisão da sentença");
    expect(app).not.toContain("tribunalRequestReview(caseRecord, reviewReason.value");
  });
});

describe("Tribunal de verdade — arquivo e instâncias (Fase 21)", () => {
  it("caso com veredito ainda fechado não arquiva", () => {
    expect(tribunalArchiveCase(openCase, TODAY)).toEqual({ ok: false, error: "veredito-ainda-fechado" });
  });

  it("caso com veredito revelado arquiva, na 1ª instância", () => {
    const revealed = { ...openCase, voteDate: YESTERDAY };
    const result = tribunalArchiveCase(revealed, TODAY);
    expect(result.ok).toBe(true);
    expect(result.case.archived).toBe(true);
    expect(result.case.archivedAt).toBe(TODAY);
    expect(result.case.instance).toBe(1);
    expect(result.case.instances).toEqual([]);
    expect(result.case.description).toBe(openCase.description);
  });

  it("caso já arquivado não arquiva de novo", () => {
    const archived = { ...openCase, archived: true, archivedAt: TODAY };
    expect(tribunalArchiveCase(archived, TODAY)).toEqual({ ok: false, error: "caso-ja-arquivado" });
  });

  it("caso arquivado não reabre na 1ª instância; caso aberto reabre", () => {
    expect(tribunalCanReopen(openCase, TODAY)).toEqual({ ok: true });
    expect(tribunalCanReopen({ ...openCase, archived: true }, TODAY)).toEqual({ ok: false, reason: "caso-arquivado" });
    expect(tribunalCanReopen({ ...openCase, voteDate: YESTERDAY }, TODAY)).toEqual({ ok: false, reason: "caso-arquivado" });
    expect(tribunalIsArchived(openCase, TODAY)).toBe(false);
    expect(tribunalIsArchived({ ...openCase, voteDate: YESTERDAY }, TODAY)).toBe(true);
  });

  it("caso arquivado sobe para a 2ª instância e depois para a 3ª, cada uma com a sua decisão", () => {
    const archived = { ...openCase, voteDate: YESTERDAY, archived: true, archivedAt: TODAY };
    const second = tribunalMoveInstance(archived, "condicoes", "Na 2ª instância, com condições dá para tentar.", TODAY);
    expect(second.ok).toBe(true);
    expect(second.final).toBe(false);
    expect(second.case.instance).toBe(2);
    expect(second.case.verdict).toBe("condicoes");
    expect(second.case.instances).toEqual([{ level: 2, decision: "condicoes", reason: "Na 2ª instância, com condições dá para tentar.", date: TODAY }]);
    const third = tribunalMoveInstance(second.case, "mantido", "Na 3ª instância, mantém o que a 2ª decidiu.", TODAY);
    expect(third.ok).toBe(true);
    expect(third.final).toBe(true);
    expect(third.case.instance).toBe(3);
    expect(third.case.transitoEmJulgado).toBe(true);
    expect(third.case.verdict).toBe("condicoes");
    expect(third.case.instances).toHaveLength(2);
    expect(third.case.instances[1]).toEqual({ level: 3, decision: "mantido", reason: "Na 3ª instância, mantém o que a 2ª decidiu.", date: TODAY });
  });

  it("depois da 3ª instância, é trânsito em julgado: nenhum movimento a mais", () => {
    const closed = { ...openCase, voteDate: YESTERDAY, archived: true, archivedAt: TODAY, instance: 3, transitoEmJulgado: true, instances: [{ level: 2, decision: "condicoes", reason: "Subiu.", date: TODAY }, { level: 3, decision: "mantido", reason: "Fim.", date: TODAY }] };
    expect(tribunalMoveInstance(closed, "permitido", "Tentar de novo.", TODAY)).toEqual({ ok: false, error: "transito-em-julgado" });
  });

  it("só caso arquivado sobe de instância; decisão e motivo são obrigatórios", () => {
    expect(tribunalMoveInstance(openCase, "permitido", "Quero subir.", TODAY)).toEqual({ ok: false, error: "caso-nao-arquivado" });
    const archived = { ...openCase, voteDate: YESTERDAY, archived: true, archivedAt: TODAY };
    expect(tribunalMoveInstance(archived, "talvez", "Quero subir.", TODAY)).toEqual({ ok: false, error: "decisao-invalida" });
    expect(tribunalMoveInstance(archived, "permitido", "   ", TODAY)).toEqual({ ok: false, error: "motivo-vazio" });
  });

  it("o selo da instância é 1ª, 2ª ou 3ª — e marca o trânsito em julgado", () => {
    expect(tribunalInstanceBadge(openCase)).toBe("1ª instância");
    expect(tribunalInstanceBadge({ ...openCase, instance: 2 })).toBe("2ª instância");
    expect(tribunalInstanceBadge({ ...openCase, instance: 3 })).toBe("3ª instância");
    expect(tribunalInstanceBadge({ ...openCase, instance: 3, transitoEmJulgado: true })).toBe("3ª instância · trânsito em julgado");
    expect(tribunalInstanceBadge({})).toBe("1ª instância");
  });

  it("o recurso antigo não reabre caso arquivado", () => {
    expect(app).toContain('if (caseRecord.archived === true) return { ok: false, error: "caso-arquivado" };');
  });

  it("a tela mostra o arquivo separado, com selo de instância e botão de recorrer (Fase 21, cartão enxuto na Fase 22)", () => {
    expect(page).toContain('id="tribunal-archive-list"');
    expect(page).toContain("Arquivo");
    expect(page).not.toContain('id="tribunal-archive-title"');
    expect(page).not.toContain("Arquivo — casos julgados");
    expect(page).not.toContain("não reabre na 1ª instância");
    expect(app).toContain("function tribunalArchiveCase(");
    expect(app).toContain("function tribunalCanReopen(");
    expect(app).toContain("function tribunalMoveInstance(");
    expect(app).toContain("function tribunalInstanceBadge(");
    expect(app).toContain("tribunalIsArchived(item, today, tribunalData.hearings)");
    expect(app).toContain("trânsito em julgado — decisão final, sem mais recursos");
    expect(app).toContain("ª instância");
    expect(app).not.toContain("Levar à ${nextLevel}ª instância");
  });
});

describe("Tribunal de verdade — tela limpa (Fase 21)", () => {
  it("não há mais botões Ver mais no Tribunal — o secundário saiu da tela (Fase 23)", () => {
    for (const id of [
      "tribunal-law-change-toggle", "tribunal-law-change-details",
      "tribunal-weekly-review-toggle", "tribunal-weekly-review-details",
      "tribunal-diary-toggle", "tribunal-diary-details",
      "tribunal-reports-toggle", "tribunal-reports-details",
      "tribunal-breaches-toggle", "tribunal-breaches-details",
      "tribunal-hearing-form-toggle", "tribunal-hearing-form-details",
      "tribunal-archive-toggle", "tribunal-archive-details"
    ]) {
      expect(page).not.toContain(`id="${id}"`);
    }
    expect(app).not.toContain('wireTribunalToggle("tribunal-');
    // O ajudante genérico continua no código, para voltar aos poucos.
    expect(app).toContain("function wireTribunalToggle(");
    expect(app).toContain("function toggleTribunalSection(");
  });

  it("não há mais botão Detalhes no caso — os detalhes saíram da tela (Fase 23)", () => {
    expect(app).not.toContain("function tribunalCaseDetailsElement(");
    expect(app).not.toContain('tribunalDetailsToggle("Detalhes")');
    expect(app).not.toContain("tribunal-case-details hidden");
    expect(css).not.toContain(".tribunal-details-toggle");
    expect(css).not.toContain(".tribunal-case-details");
    expect(css).not.toContain(".tribunal-step");
    expect(css).not.toContain(".tribunal-instance-badge");
    expect(css).not.toContain(".tribunal-review-box");
    expect(css).not.toContain(".tribunal-instance-box");
    expect(css).toContain(".tribunal-appeal-box");
    expect(css).toContain(".tribunal-case-minimal");
  });

  it("a tela principal tem só o que importa: leis, casos, audiências e Advogado (Fase 23 + Fase 29)", () => {
    expect(page).toContain('id="tribunal-laws-list"');
    expect(page).toContain('id="tribunal-history-list"');
    expect(page).toContain('id="tribunal-archive-list"');
    expect(page).toContain('id="tribunal-advogado-analysis"');
    expect(page).toContain('id="tribunal-story-form"');
    expect(page).toContain("O Advogado");
    expect(page).not.toContain('id="tribunal-case-form"');
    // Fase 29 — só a pauta de audiências voltou; o resto continua fora.
    expect(page).toContain('id="tribunal-hearings-list"');
    expect(page).not.toContain("Banca do Tribunal");
  });
});

describe("Tribunal de verdade — os dados antigos sobrevivem (Fase 21)", () => {
  it("estado antigo sem instância, arquivo ou revisão normaliza com os padrões, sem perder nada", () => {
    const old = {
      laws,
      cases: [{
        id: "caso-1", type: "alcool", description: "Beber uma cerveja na festa", verdict: "negado",
        reason: "Negado.", voteDate: "2026-12-08", criteria: { saude: 3, custo: 0, gatilho: 2, urgencia: 0 }
      }],
      breaches: [],
      hearings: [],
      diary: [
        { id: "d1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "vontade", text: "Vontade forte na festa" },
        { id: "r1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa, resisti", postSituation: true, situation: "festa", outcome: "resisti", caseId: "", where: "" }
      ]
    };
    const data = normalizeTribunalData(old);
    expect(data.cases).toHaveLength(1);
    expect(data.cases[0].description).toBe("Beber uma cerveja na festa");
    expect(data.cases[0].verdict).toBe("negado");
    expect(data.cases[0].storyId).toBe("");
    expect(data.cases[0].archived).toBe(false);
    expect(data.cases[0].archivedAt).toBe("");
    expect(data.cases[0].instance).toBe(1);
    expect(data.cases[0].instances).toEqual([]);
    expect(data.cases[0].transitoEmJulgado).toBe(false);
    expect(data.cases[0].reviewRequests).toEqual([]);
    expect(data.diary).toHaveLength(2);
    expect(data.diary[0].text).toBe("Vontade forte na festa");
    expect(data.diary[1].kind).toBe("relato");
    expect(data.diary[1].outcome).toBe("resisti");
  });

  it("história e instâncias já salvas sobrevivem à normalização", () => {
    const saved = {
      laws,
      cases: [{
        id: "caso-2", type: "financas", description: "Comprar um curso", verdict: "condicoes",
        reason: "Com condições.", voteDate: "2026-12-08", storyId: "historia-1",
        archived: true, archivedAt: "2026-12-09", instance: 2,
        instances: [{ level: 2, decision: "condicoes", reason: "Na 2ª, com condições.", date: "2026-12-09" }],
        transitoEmJulgado: false,
        reviewRequests: [{ reason: "Rever.", date: "2026-12-08", previousVerdict: "negado", newVerdict: "condicoes", changed: true, votes: [{ member: "juiz", vote: "condicoes", reason: "Ok." }] }]
      }],
      breaches: [],
      hearings: [],
      diary: [
        { id: "h1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "historia", forAdvogado: true, situation: "festa", text: "Na festa, vontade forte.", caseId: "caso-2" }
      ]
    };
    const data = normalizeTribunalData(saved);
    expect(data.cases[0].storyId).toBe("historia-1");
    expect(data.cases[0].archived).toBe(true);
    expect(data.cases[0].archivedAt).toBe("2026-12-09");
    expect(data.cases[0].instance).toBe(2);
    expect(data.cases[0].instances).toEqual([{ level: 2, decision: "condicoes", reason: "Na 2ª, com condições.", date: "2026-12-09" }]);
    expect(data.cases[0].transitoEmJulgado).toBe(false);
    expect(data.cases[0].reviewRequests).toHaveLength(1);
    expect(data.cases[0].reviewRequests[0].changed).toBe(true);
    expect(data.cases[0].reviewRequests[0].newVerdict).toBe("condicoes");
    expect(data.diary).toHaveLength(1);
    expect(data.diary[0].kind).toBe("historia");
    expect(data.diary[0].forAdvogado).toBe(true);
    expect(data.diary[0].situation).toBe("festa");
    expect(data.diary[0].caseId).toBe("caso-2");
  });

  it("o estado novo nasce na mesma chave, sem migração, sem voz e sem jogo", () => {
    const data = initialTribunalData();
    expect(data.cases).toEqual([]);
    expect(data.diary).toEqual([]);
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1"');
    expect(app).not.toContain("speechSynthesis");
    expect(app.toLowerCase()).not.toContain("diabo");
    expect(app.toLowerCase()).not.toContain("anjo");
    expect(page.toLowerCase()).not.toContain("diabo");
    expect(page.toLowerCase()).not.toContain("anjo");
    expect(css.toLowerCase()).not.toContain("diabo");
    expect(css.toLowerCase()).not.toContain("anjo");
  });
});
