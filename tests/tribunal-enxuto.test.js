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

const hearingDaysSource = app.match(/const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = \d+;/)?.[0];
expect(hearingDaysSource).toBeTruthy();
const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  hearingDaysSource + ";" + lawIdSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalAddBusinessDays") + ";" +
  extractFunction(app, "tribunalVerdictLabel") + ";" +
  extractFunction(app, "tribunalTypeLabel") + ";" +
  extractFunction(app, "tribunalCaseDateLabel") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractFunction(app, "tribunalIsVerdictRevealed") + ";" +
  extractFunction(app, "tribunalVerdictDisplay") + ";" +
  extractFunction(app, "tribunalJudgmentDateLabel") + ";" +
  extractFunction(app, "tribunalPendingHearing") + ";" +
  extractFunction(app, "tribunalHasPendingHearing") + ";" +
  extractFunction(app, "tribunalDecidedHearing") + ";" +
  extractFunction(app, "tribunalIsArchived") + ";" +
  extractFunction(app, "tribunalCanReopen") + ";" +
  extractFunction(app, "tribunalMoveInstance") + ";" +
  extractFunction(app, "tribunalInstanceBadge") + ";" +
  extractFunction(app, "tribunalAppeal") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalJudgmentDateLabel, tribunalVerdictDisplay, tribunalIsArchived, tribunalCanReopen, tribunalMoveInstance, tribunalInstanceBadge, tribunalAppeal, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalJudgmentDateLabel, tribunalVerdictDisplay,
  tribunalIsArchived, tribunalCanReopen,
  tribunalMoveInstance, tribunalInstanceBadge, tribunalAppeal,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const TODAY = "2026-12-10";
const YESTERDAY = "2026-12-09";

const judgedCase = {
  id: "caso-julgado", type: "alcool", description: "Beber uma cerveja na festa",
  amountCents: null, verdict: "negado", reason: "Negado pela lei do álcool zero.",
  createdAt: "2026-12-08T20:00:00.000Z", voteDate: YESTERDAY,
  archived: true, archivedAt: TODAY, instance: 1, instances: [], transitoEmJulgado: false
};
const openCase = {
  id: "caso-aberto", type: "financas", description: "Comprar um curso de R$ 200,00",
  amountCents: 20000, verdict: "condicoes", reason: "Permitido com condições.",
  createdAt: "2026-12-10T09:00:00.000Z", voteDate: TODAY,
  archived: false, instance: 1, instances: [], transitoEmJulgado: false
};

describe("Tribunal enxuto — o cartão mínimo do caso (Fase 22)", () => {
  it("o dia do julgamento é o dia em que a banca votou, formatado", () => {
    expect(tribunalJudgmentDateLabel(judgedCase)).toBe("09/12/2026");
    expect(tribunalJudgmentDateLabel(openCase)).toBe("10/12/2026");
  });

  it("caso antigo sem voteDate usa a data de criação como dia do julgamento", () => {
    const old = { ...judgedCase, voteDate: "" };
    expect(tribunalJudgmentDateLabel(old)).toBe("08/12/2026");
    expect(tribunalJudgmentDateLabel({})).toBe("");
  });

  it("a decisão mostrada é o veredito revelado; antes da revelação, só diz que sai amanhã", () => {
    const revealed = tribunalVerdictDisplay(judgedCase, TODAY);
    expect(revealed.revealed).toBe(true);
    expect(revealed.label).toBe("⛔ Negado");
    expect(revealed.reason).toBe("Negado pela lei do álcool zero.");
    const closed = tribunalVerdictDisplay(openCase, TODAY);
    expect(closed.revealed).toBe(false);
    expect(closed.label).toBe("⏳ Veredito sai amanhã");
  });

  it("o cartão enxuto tem só os quatro elementos: decisão, recorrer + motivo, dia do julgamento e arquivado", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(app).toContain("function tribunalMinimalCaseElement(");
    // Decisão do juiz.
    expect(card).toContain("Decisão do juiz: ");
    expect(card).toContain("tribunalVerdictDisplay(caseRecord, today)");
    // Botão de recorrer + motivo escrito.
    expect(card).toContain('appealButton.textContent = "Recorrer"');
    expect(card).toContain("Motivo do recurso (obrigatório)");
    // Fase 32 — com audiência decidida, o recurso não tem seletor de
    // decisão: só o motivo, e a nova audiência é marcada.
    expect(card).toContain("tribunalMoveInstance(caseRecord, decidedHearing ? null : decisionSelect.value, reasonInput.value, today, hearings)");
    expect(card).toContain("Esta decisão foi do júri em audiência — o recurso agenda uma nova audiência com um novo júri.");
    // Dia do julgamento.
    expect(card).toContain("Dia do julgamento: ");
    expect(card).toContain("tribunalJudgmentDateLabel(caseRecord, decidedHearing)");
    // Se arquivou ou não.
    expect(card).toContain("Arquivado");
    expect(card).toContain("Não arquivado — em andamento");
    // O selo da instância identifica o caso.
    expect(card).toContain("tribunalInstanceBadge(caseRecord)");
  });

  it("o cartão NÃO mostra os elementos removidos — eles saíram da tela (Fase 23: sem botão Detalhes)", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    for (const removed of [
      "tribunal-step",
      "Passo ${step} de 3",
      "tribunal-review-box",
      "Pedir revisão da sentença",
      "Critérios:",
      "Julgar às cegas",
      "Pessoa de confiança",
      "Segunda opinião externa",
      "Fontes consultadas",
      "Revisão pedida em",
      "Recorrer desta decisão",
      "tribunalCaseStep(",
      "tribunalRequestReview("
    ]) {
      expect(card).not.toContain(removed);
    }
    // Fase 23 — não há mais botão "Detalhes": o resto saiu da tela de
    // vez (os dados continuam salvos, para voltarem aos poucos depois).
    expect(card).not.toContain('tribunalDetailsToggle("Detalhes")');
    expect(card).not.toContain("tribunalCaseDetailsElement");
    expect(card).not.toContain("Detalhes");
    expect(app).not.toContain("function tribunalCaseDetailsElement(");
    expect(app).not.toContain("function tribunalDetailsToggle(");
    expect(app).not.toContain("function tribunalWireDetailsToggle(");
    expect(css).not.toContain(".tribunal-case-details");
    expect(css).not.toContain(".tribunal-details-toggle");
  });

  it("o cartão enxuto é usado na lista de casos e no arquivo, com os mesmos quatro elementos", () => {
    expect(app).toContain("historyList.append(tribunalMinimalCaseElement(caseRecord, today))");
    expect(app).toContain("archiveList.append(tribunalMinimalCaseElement(caseRecord, today))");
    expect(css).toContain(".tribunal-case-minimal");
    expect(css).toContain(".tribunal-decision");
    expect(css).toContain(".tribunal-judgment-date");
    expect(css).toContain(".tribunal-archived-status");
    expect(css).toContain(".tribunal-appeal-box");
    expect(page).toContain('id="tribunal-history-list"');
    expect(page).toContain('id="tribunal-archive-list"');
    expect(page).toContain('id="tribunal-advogado-analysis"');
    expect(page).toContain('id="tribunal-story-form"');
    expect(page).not.toContain("Detalhes");
    expect(page).not.toContain("tribunal-case-details");
  });
});

describe("Tribunal enxuto — o recurso é o único movimento do caso arquivado (Fase 22)", () => {
  it("sem motivo escrito, não há recurso", () => {
    expect(tribunalMoveInstance(judgedCase, "permitido", "   ", TODAY)).toEqual({ ok: false, error: "motivo-vazio" });
    expect(tribunalMoveInstance(judgedCase, "permitido", "", TODAY)).toEqual({ ok: false, error: "motivo-vazio" });
  });

  it("com o motivo, o caso arquivado vai para a 2ª instância e depois para a 3ª, com motivo e data registrados", () => {
    const second = tribunalMoveInstance(judgedCase, "condicoes", "Na 2ª instância, com condições dá para tentar.", TODAY);
    expect(second.ok).toBe(true);
    expect(second.final).toBe(false);
    expect(second.case.instance).toBe(2);
    expect(second.case.archived).toBe(true);
    expect(tribunalInstanceBadge(second.case)).toBe("2ª instância");
    expect(second.case.instances).toEqual([{ level: 2, decision: "condicoes", reason: "Na 2ª instância, com condições dá para tentar.", date: TODAY }]);
    const third = tribunalMoveInstance(second.case, "mantido", "Na 3ª instância, mantém o que a 2ª decidiu.", TODAY);
    expect(third.ok).toBe(true);
    expect(third.final).toBe(true);
    expect(third.case.instance).toBe(3);
    expect(third.case.transitoEmJulgado).toBe(true);
    expect(tribunalInstanceBadge(third.case)).toBe("3ª instância · trânsito em julgado");
    expect(third.case.instances).toHaveLength(2);
  });

  it("caso em andamento não recorre: só caso arquivado sobe de instância", () => {
    expect(tribunalMoveInstance(openCase, "permitido", "Quero recorrer.", TODAY)).toEqual({ ok: false, error: "caso-nao-arquivado" });
    expect(tribunalIsArchived(openCase, TODAY)).toBe(false);
    expect(tribunalIsArchived(judgedCase, TODAY)).toBe(true);
  });

  it("caso arquivado não reabre na 1ª instância nem recorre pelo caminho antigo — só pelo recurso", () => {
    expect(tribunalCanReopen(judgedCase, TODAY)).toEqual({ ok: false, reason: "caso-arquivado" });
    expect(tribunalAppeal(judgedCase, "Quero recorrer.", TODAY)).toEqual({ ok: false, error: "caso-arquivado" });
    expect(app).not.toContain("Reabrir");
    expect(app).not.toContain('textContent = "Reabrir');
    expect(page).not.toContain("Reabrir");
  });

  it("depois da 3ª instância, é trânsito em julgado: o botão de recorrer some", () => {
    const closed = { ...judgedCase, instance: 3, transitoEmJulgado: true, instances: [{ level: 2, decision: "condicoes", reason: "Subiu.", date: TODAY }, { level: 3, decision: "mantido", reason: "Fim.", date: TODAY }] };
    expect(tribunalMoveInstance(closed, "permitido", "Tentar de novo.", TODAY)).toEqual({ ok: false, error: "transito-em-julgado" });
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain("caseRecord.transitoEmJulgado !== true");
  });

  it("o formulário antigo de recurso (um só, no fim da lista) não existe mais", () => {
    expect(page).not.toContain('id="tribunal-appeal-form"');
    expect(page).not.toContain('id="tribunal-appeal-case-id"');
    expect(page).not.toContain('id="tribunal-appeal-argument"');
    expect(page).not.toContain('id="tribunal-appeal-status"');
    expect(app).not.toContain("function submitTribunalAppeal(");
    expect(app).not.toContain("Recorrer desta decisão");
    // A função do recurso antigo continua para os casos já recorridos —
    // os dados das audiências continuam salvos; a pauta voltou na Fase 29.
    expect(app).toContain("function tribunalAppeal(");
  });
});

describe("Tribunal enxuto — a tela principal continua enxuta (Fase 22)", () => {
  it("as leis aparecem só com o título, uma linha cada; mudar a lei saiu da tela (Fase 23)", () => {
    expect(page).toContain('id="tribunal-laws-list"');
    expect(page).not.toContain('id="tribunal-laws-details"');
    expect(page).not.toContain('id="tribunal-law-change-form"');
    expect(page).not.toContain("Ver mais — mudar uma lei");
    expect(app).toContain('item.className = "tribunal-law tribunal-law-book-entry"'); // Fase 56: índice do livrinho, ainda mais enxuto
    expect(app).not.toContain('byId("tribunal-laws-details")');
    const lawsLoop = app.slice(app.indexOf("function renderTribunal()"));
    expect(lawsLoop).toContain("Em vigor");
  });

  it("a tela principal tem só leis, casos e Advogado — sem Ver mais (Fase 23)", () => {
    expect(page).toContain('id="tribunal-laws-list"');
    expect(page).toContain('id="tribunal-history-list"');
    expect(page).toContain('id="tribunal-advogado-analysis"');
    expect(page).toContain('id="tribunal-story-form"');
    expect(page).toContain('id="tribunal-archive-list"');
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
  });

  it("a pauta de audiências voltou à tela (Fase 29) — só ela, sem os outros painéis", () => {
    const render = extractFunction(app, "renderTribunalHearings");
    expect(render).toContain("tribunal-hearings-list");
    expect(render).toContain("Veredito em julgamento: ");
    expect(render).toContain("Realizar audiência");
    expect(page).toContain('id="tribunal-hearings-list"');
    expect(page).toContain("PAUTA DE AUDIÊNCIAS");
  });

  it("a cabeça fria continua: o veredito só aparece no dia seguinte, e o Advogado continua com a história e a análise", () => {
    expect(app).toContain("function tribunalIsVerdictRevealed(");
    expect(app).toContain("function tribunalAdvogadoAnalise(");
    expect(app).toContain("function tribunalStoryAdd(");
    expect(page).toContain('id="tribunal-story-form"');
    expect(page).toContain("Contar minha história ao Advogado");
  });
});

describe("Tribunal enxuto — os dados antigos sobrevivem (Fase 22)", () => {
  it("estado antigo sem instância, arquivo ou dia de julgamento normaliza com os padrões, sem perder nada", () => {
    const old = {
      laws,
      cases: [{
        id: "caso-1", type: "alcool", description: "Beber uma cerveja na festa", verdict: "negado",
        reason: "Negado.", voteDate: "2026-12-09", criteria: { saude: 3, custo: 0, gatilho: 2, urgencia: 0 }
      }],
      breaches: [{ id: "m1", lawId: "lei-alcool-zero-1ano", date: "2026-12-09", what: "Bebi numa festa.", measureId: "medida-1", measureTitle: "3 dias de tarefas de saúde", dueDate: "2026-12-12", done: false }],
      hearings: [{
        id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Beber uma cerveja na festa", caseType: "alcool",
        originalVerdict: "negado", argument: "Foi só um gole.", appealDate: "2026-12-09", hearingDate: "2026-12-12",
        status: "aguardando", decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
      }],
      diary: [
        { id: "d1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "vontade", text: "Vontade forte na festa" },
        { id: "r1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa, resisti", postSituation: true, situation: "festa", outcome: "resisti", caseId: "", where: "" }
      ]
    };
    const data = normalizeTribunalData(old);
    expect(data.cases).toHaveLength(1);
    expect(data.cases[0].description).toBe("Beber uma cerveja na festa");
    expect(data.cases[0].verdict).toBe("negado");
    expect(data.cases[0].voteDate).toBe("2026-12-09");
    expect(tribunalJudgmentDateLabel(data.cases[0])).toBe("09/12/2026");
    expect(data.cases[0].archived).toBe(false);
    expect(data.cases[0].instance).toBe(1);
    expect(data.cases[0].instances).toEqual([]);
    expect(data.cases[0].transitoEmJulgado).toBe(false);
    expect(data.breaches).toHaveLength(1);
    expect(data.breaches[0].measureTitle).toBe("3 dias de tarefas de saúde");
    expect(data.hearings).toHaveLength(1);
    expect(data.hearings[0].hearingDate).toBe("2026-12-12");
    expect(data.hearings[0].argument).toBe("Foi só um gole.");
    expect(data.diary).toHaveLength(2);
    expect(data.diary[0].text).toBe("Vontade forte na festa");
    expect(data.diary[1].kind).toBe("relato");
    expect(data.diary[1].outcome).toBe("resisti");
  });

  it("o estado novo nasce na mesma chave, sem migração, sem voz, sem jogo e sem anjo ou diabo", () => {
    const data = initialTribunalData();
    expect(data.cases).toEqual([]);
    expect(data.diary).toEqual([]);
    expect(data.hearings).toEqual([]);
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
