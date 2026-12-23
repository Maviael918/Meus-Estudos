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

const tribunal = new Function(
  hearingDaysSource + ";" + lawIdSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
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
  extractFunction(app, "tribunalMoveInstance") + ";" +
  extractFunction(app, "tribunalInstanceBadge") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  "return { tribunalDefaultLaws, tribunalJudgmentDateLabel, tribunalVerdictDisplay, tribunalIsArchived, tribunalMoveInstance, tribunalInstanceBadge, initialTribunalData, normalizeTribunalData };"
)();

const {
  tribunalDefaultLaws, tribunalJudgmentDateLabel, tribunalVerdictDisplay,
  tribunalIsArchived, tribunalMoveInstance, tribunalInstanceBadge,
  initialTribunalData, normalizeTribunalData
} = tribunal;

const laws = tribunalDefaultLaws();
const TODAY = "2026-12-10";
const YESTERDAY = "2026-12-09";

// Só a seção do Tribunal, para os "não contém" não pegarem o resto do site.
const tribunalSection = page.slice(page.indexOf('id="tribunal"'), page.indexOf('id="financas"'));

const judgedCase = {
  id: "caso-julgado", type: "alcool", description: "Beber uma cerveja na festa",
  amountCents: null, verdict: "negado", reason: "Negado pela lei do álcool zero.",
  createdAt: "2026-12-08T20:00:00.000Z", voteDate: YESTERDAY,
  archived: true, archivedAt: TODAY, instance: 1, instances: [], transitoEmJulgado: false
};

describe("Tribunal só o pedido — a tela tem só os blocos pedidos (Fase 23 + Fase 29)", () => {
  it("são quatro blocos, nesta ordem: leis, causas, audiências, Advogado", () => {
    expect(tribunalSection).toContain('id="tribunal-laws-list"');
    expect(tribunalSection).toContain('id="tribunal-history-list"');
    expect(tribunalSection).toContain('id="tribunal-archive-list"');
    expect(tribunalSection).toContain('id="tribunal-hearings-list"');
    expect(tribunalSection).toContain('id="tribunal-advogado-analysis"');
    expect(tribunalSection).toContain('id="tribunal-story-form"');
    const order = ["tribunal-laws-list", "tribunal-history-list", "tribunal-archive-list", "tribunal-hearings-list", "tribunal-advogado-analysis"];
    const positions = order.map((id) => tribunalSection.indexOf(`id="${id}"`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Fase 29 — a pauta de audiências voltou, por pedido: é o quarto bloco.
    expect(tribunalSection.match(/<section class="panel/g)?.length).toBe(12); // Fase 91: + Corte Maior; Fase 69: + Minha história; Fase 52: + Presidente; Fase 65: + Ministério; Fase 66: + Pauta do dia e Precedentes; Fase 67: + Sentenças
    // A sincronização e o aviso de segurança continuam, em uma linha cada.
    expect(tribunalSection).toContain('id="tribunal-sync-status"');
    expect(tribunalSection).toContain('id="tribunal-sync-now"');
    expect(tribunalSection).toContain("não é aconselhamento médico");
  });

  it("nada do que saiu da tela continua na seção do Tribunal", () => {
    for (const gone of [
      'id="tribunal-ask-form"', 'id="tribunal-case-form"', 'id="tribunal-diary-form"',
      'id="tribunal-report-form"', 'id="tribunal-breach-form"',
      'id="tribunal-law-change-form"', 'id="tribunal-laws-details"',
      'id="tribunal-weekly-review-list"',
      'id="tribunal-diary-list"', 'id="tribunal-reports-list"', 'id="tribunal-breaches-list"',
      'id="tribunal-advogado-report-button"', 'id="tribunal-advogado-case-button"',
      "Detalhes", "Ver mais", "DIÁRIO DO TRIBUNAL",
      "REVISÃO SEMANAL", "Banca do Tribunal", "Juiz do Controle",
      "tribunal-juiz-avatar.webp", "Relatar o que aconteceu", "Perguntar ao juiz"
    ]) {
      expect(tribunalSection).not.toContain(gone);
    }
    // Fase 29 — a pauta de audiências voltou por pedido, então ela e o
    // formulário de realizar audiência estão na tela (só eles).
    expect(tribunalSection).toContain('id="tribunal-hearings-list"');
    expect(tribunalSection).toContain('id="tribunal-hearing-form"');
    expect(tribunalSection).toContain("PAUTA DE AUDIÊNCIAS");
  });

  it("o cartão do caso tem só os quatro elementos, sem botão Detalhes e sem conteúdo secundário", () => {
    const card = extractFunction(app, "tribunalMinimalCaseElement");
    expect(card).toContain("Decisão do juiz: ");
    expect(card).toContain('appealButton.textContent = "Recorrer"');
    expect(card).toContain("Motivo do recurso (obrigatório)");
    expect(card).toContain("Dia do julgamento: ");
    expect(card).toContain("Arquivado");
    expect(card).toContain("Não arquivado — em andamento");
    expect(card).toContain("tribunalInstanceBadge(caseRecord)");
    for (const removed of [
      "Detalhes", "tribunalCaseDetailsElement", "tribunal-step", "Passo",
      "Pedir revisão", "Critérios:", "Julgar às cegas", "Pessoa de confiança",
      "Segunda opinião", "Fontes consultadas", "Revisão pedida em",
      "tribunalCaseStep(", "tribunalRequestReview("
    ]) {
      expect(card).not.toContain(removed);
    }
    expect(app).not.toContain("function tribunalCaseDetailsElement(");
    expect(css).not.toContain(".tribunal-case-details");
  });

  it("o Advogado tem só a história e a análise — sem atalhos para os formulários que saíram", () => {
    expect(tribunalSection).toContain("Contar minha história ao Advogado");
    expect(tribunalSection).toContain('id="tribunal-story-text"');
    expect(tribunalSection).toContain('id="tribunal-story-type"');
    expect(tribunalSection).toContain('id="tribunal-story-date"');
    expect(tribunalSection).toContain('id="tribunal-story-case"');
    expect(tribunalSection).toContain("Contar ao Advogado");
    expect(app).toContain("function tribunalAdvogadoAnalise(");
    expect(app).toContain("function submitTribunalStory(");
  });

  it("a cabeça fria continua: antes da revelação, o cartão só diz que o veredito sai amanhã", () => {
    const openCase = {
      id: "caso-aberto", type: "financas", description: "Comprar um curso",
      amountCents: 20000, verdict: "condicoes", reason: "Com condições.",
      createdAt: "2026-12-10T09:00:00.000Z", voteDate: TODAY,
      archived: false, instance: 1, instances: [], transitoEmJulgado: false
    };
    expect(tribunalVerdictDisplay(openCase, TODAY).label).toBe("⏳ Veredito sai amanhã");
    expect(tribunalVerdictDisplay(judgedCase, TODAY).label).toBe("⛔ Negado");
    expect(tribunalJudgmentDateLabel(judgedCase)).toBe("09/12/2026");
  });

  it("o recurso continua sendo o único movimento do caso arquivado", () => {
    expect(tribunalIsArchived(judgedCase, TODAY)).toBe(true);
    const second = tribunalMoveInstance(judgedCase, "condicoes", "Na 2ª instância, com condições dá para tentar.", TODAY);
    expect(second.ok).toBe(true);
    expect(second.case.instance).toBe(2);
    expect(tribunalInstanceBadge(second.case)).toBe("2ª instância");
    expect(tribunalMoveInstance(judgedCase, "permitido", "   ", TODAY)).toEqual({ ok: false, error: "motivo-vazio" });
  });
});

describe("Tribunal só o pedido — os dados antigos sobrevivem (Fase 23)", () => {
  it("estado antigo com diário, relatos, audiências e casos normaliza sem perder nada", () => {
    const old = {
      laws,
      cases: [{
        id: "caso-1", type: "alcool", description: "Beber uma cerveja na festa", verdict: "negado",
        reason: "Negado.", voteDate: "2026-12-09"
      }],
      breaches: [{ id: "m1", lawId: "lei-alcool-zero-1ano", date: "2026-12-09", what: "Bebi numa festa.", measureId: "medida-1", measureTitle: "3 dias de tarefas de saúde", dueDate: "2026-12-12", done: false }],
      hearings: [{
        id: "audiencia-caso-1", caseId: "caso-1", caseDescription: "Beber uma cerveja na festa", caseType: "alcool",
        originalVerdict: "negado", argument: "Foi só um gole.", appealDate: "2026-12-09", hearingDate: "2026-12-12",
        status: "aguardando", decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
      }],
      diary: [
        { id: "d1", date: "2026-12-05", createdAt: "2026-12-05T20:00:00.000Z", persona: "todas", kind: "vontade", text: "Vontade forte na festa" },
        { id: "r1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "relato", text: "Festa, resisti", postSituation: true, situation: "festa", outcome: "resisti", caseId: "", where: "" },
        { id: "h1", date: "2026-12-08", createdAt: "2026-12-08T20:00:00.000Z", persona: "todas", kind: "historia", forAdvogado: true, situation: "festa", text: "Na festa, vontade forte.", caseId: "caso-1" }
      ]
    };
    const data = normalizeTribunalData(old);
    expect(data.cases).toHaveLength(1);
    expect(data.cases[0].description).toBe("Beber uma cerveja na festa");
    expect(data.cases[0].verdict).toBe("negado");
    expect(data.breaches).toHaveLength(1);
    expect(data.hearings).toHaveLength(1);
    expect(data.hearings[0].hearingDate).toBe("2026-12-12");
    expect(data.diary).toHaveLength(3);
    expect(data.diary[1].kind).toBe("relato");
    expect(data.diary[1].outcome).toBe("resisti");
    expect(data.diary[2].kind).toBe("historia");
    expect(data.diary[2].forAdvogado).toBe(true);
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
