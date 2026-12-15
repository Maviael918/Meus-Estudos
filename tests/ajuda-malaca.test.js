// Cobertura da Fase 44 — botão "🆘 Pedir ajuda à Malaca" na tela da
// pergunta (questão normal, revisão de erro e desafio relâmpago usam o
// mesmo modal). Tocar copia a pergunta pronta (matéria, enunciado e
// alternativas, SEM gabarito) para colar no chat com a Malaca; se a cópia
// automática falhar, o texto aparece para copiar na mão. Pedir ajuda não
// muda pontuação nem regras — só marca a questão como "com ajuda" no
// progresso (helpRequests, mesmo JSONB, sem migração).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// O bloco puro da Fase 44 (texto, marcação e cópia), avaliado sem DOM.
const helpBlock = app.match(/const STUDY_HELP_MALACA_BUTTON_LABEL[\s\S]*?\nasync function copyTextToClipboard[\s\S]*?\n\}/)?.[0];
if (!helpBlock) throw new Error("Bloco da Fase 44 não encontrado em app.js");
const help = new Function(`${helpBlock}; return { STUDY_HELP_MALACA_BUTTON_LABEL, STUDY_HELP_MALACA_COPIED_MESSAGE, STUDY_HELP_MALACA_MANUAL_MESSAGE, STUDY_HELP_REQUESTS_MAX, studyHelpMalacaSubjectLabel, studyHelpMalacaText, normalizeStudyHelpRequests, studyHelpRequestAdd, studyHelpRequestedFor, copyTextToClipboard };`)();

const sampleQuestion = (overrides = {}) => ({
  id: "admin:42",
  subject: "PORTUGUÊS",
  question: "Qual alternativa está correta?",
  options: ["Primeira", "Segunda", "Terceira", "Quarta"],
  correctIndex: 1,
  explanation: "Explicação secreta do gabarito.",
  difficulty: "Básica",
  topic: "Crase",
  ...overrides
});
const at = (iso) => new Date(iso);

describe("Fase 44 — texto da ajuda para a Malaca", () => {
  it("monta o texto pronto: matéria, tema, enunciado e alternativas A–D", () => {
    expect(help.studyHelpMalacaText(sampleQuestion())).toBe([
      "Malaca, me ajuda nessa questão de Português?",
      "Tema: Crase",
      "",
      "Qual alternativa está correta?",
      "",
      "A) Primeira",
      "B) Segunda",
      "C) Terceira",
      "D) Quarta",
      "",
      "Me ajuda a entender e a responder, por favor."
    ].join("\n"));
  });

  it("nunca revela a resposta certa nem a explicação", () => {
    const text = help.studyHelpMalacaText(sampleQuestion(), 1);
    expect(text).not.toContain("Explicação secreta");
    expect(text.toLowerCase()).not.toContain("gabarito");
    expect(text.toLowerCase()).not.toContain("correta é");
    expect(text.toLowerCase()).not.toContain("resposta certa");
  });

  it("inclui a alternativa que ele estava pensando, quando há uma escolhida", () => {
    expect(help.studyHelpMalacaText(sampleQuestion(), 2)).toContain("Eu estava pensando na alternativa C.");
    expect(help.studyHelpMalacaText(sampleQuestion(), null)).not.toContain("Eu estava pensando");
    expect(help.studyHelpMalacaText(sampleQuestion(), 9)).not.toContain("Eu estava pensando");
  });

  it("sem tema repetido: tema igual à matéria não vira linha extra", () => {
    const text = help.studyHelpMalacaText(sampleQuestion({ topic: "Português" }));
    expect(text).not.toContain("Tema:");
    expect(help.studyHelpMalacaText(sampleQuestion({ topic: "" }))).not.toContain("Tema:");
  });

  it("matéria em caixa alta do banco vira leitura normal", () => {
    expect(help.studyHelpMalacaSubjectLabel("RACIOCÍNIO LÓGICO")).toBe("Raciocínio lógico");
    expect(help.studyHelpMalacaSubjectLabel("MATEMÁTICA")).toBe("Matemática");
    expect(help.studyHelpMalacaSubjectLabel("")).toBe("estudos");
    expect(help.studyHelpMalacaSubjectLabel(undefined)).toBe("estudos");
  });

  it("questão inválida não gera texto (nada é copiado)", () => {
    expect(help.studyHelpMalacaText(null)).toBe("");
    expect(help.studyHelpMalacaText({})).toBe("");
    expect(help.studyHelpMalacaText(sampleQuestion({ question: "  " }))).toBe("");
    expect(help.studyHelpMalacaText(sampleQuestion({ options: ["Só uma"] }))).toBe("");
    expect(help.studyHelpMalacaText(sampleQuestion({ options: ["A", "", "C", "D"] }))).toBe("");
  });

  it("rótulo do botão e avisos são os combinados", () => {
    expect(help.STUDY_HELP_MALACA_BUTTON_LABEL).toBe("🆘 Pedir ajuda à Malaca");
    expect(help.STUDY_HELP_MALACA_COPIED_MESSAGE).toBe("Pergunta copiada! Cole no chat com a Malaca.");
    expect(help.STUDY_HELP_MALACA_MANUAL_MESSAGE).toContain("cole no chat com a Malaca");
  });
});

describe("Fase 44 — marcação 'com ajuda' no progresso", () => {
  it("pedir ajuda marca a questão com matéria e hora", () => {
    const list = help.studyHelpRequestAdd([], sampleQuestion(), at("2026-12-13T10:00:00.000Z"));
    expect(list).toEqual([{ questionId: "admin:42", subject: "PORTUGUÊS", requestedAt: "2026-12-13T10:00:00.000Z" }]);
    expect(help.studyHelpRequestedFor(list, "admin:42")).toBe(true);
    expect(help.studyHelpRequestedFor(list, "admin:7")).toBe(false);
  });

  it("pedir ajuda de novo na mesma questão não duplica: atualiza a hora", () => {
    let list = help.studyHelpRequestAdd([], sampleQuestion(), at("2026-12-13T10:00:00.000Z"));
    list = help.studyHelpRequestAdd(list, sampleQuestion(), at("2026-12-13T11:00:00.000Z"));
    expect(list).toHaveLength(1);
    expect(list[0].requestedAt).toBe("2026-12-13T11:00:00.000Z");
  });

  it("a lista guarda no máximo as últimas 100 ajudas", () => {
    let list = [];
    for (let i = 0; i < 105; i += 1) {
      list = help.studyHelpRequestAdd(list, sampleQuestion({ id: `admin:${i}` }), at("2026-12-13T10:00:00.000Z"));
    }
    expect(list).toHaveLength(help.STUDY_HELP_REQUESTS_MAX);
    expect(list[0].questionId).toBe("admin:5");
    expect(list.at(-1).questionId).toBe("admin:104");
  });

  it("normalização descarta lixo e questão sem id válido não marca", () => {
    expect(help.normalizeStudyHelpRequests("lixo")).toEqual([]);
    expect(help.normalizeStudyHelpRequests([null, { questionId: "x" }, { questionId: "admin:1", subject: "PORTUGUÊS", requestedAt: "não é data" }])).toEqual([]);
    expect(help.studyHelpRequestAdd([], sampleQuestion({ id: "outro" }), at("2026-12-13T10:00:00.000Z"))).toEqual([]);
    expect(help.studyHelpRequestAdd([], null, at("2026-12-13T10:00:00.000Z"))).toEqual([]);
  });

  it("helpRequests vive no progresso (inicial + normalização), sem migração", () => {
    expect(app).toContain("helpRequests: []");
    expect(app).toContain("helpRequests: normalizeStudyHelpRequests(value.helpRequests)");
  });
});

describe("Fase 44 — cópia para a área de transferência", () => {
  it("usa navigator.clipboard quando disponível", async () => {
    const written = [];
    const nav = { clipboard: { writeText: async (text) => { written.push(text); } } };
    await expect(help.copyTextToClipboard("texto da pergunta", nav, null)).resolves.toBe(true);
    expect(written).toEqual(["texto da pergunta"]);
  });

  it("se o clipboard falhar, cai para o fallback com textarea + execCommand", async () => {
    const nav = { clipboard: { writeText: async () => { throw new Error("negado"); } } };
    const created = [];
    const doc = {
      body: { appendChild: (node) => created.push(node) },
      createElement: () => ({
        value: "", style: {}, setAttribute() {}, select() {}, setSelectionRange() {},
        remove() { this.removed = true; }
      }),
      execCommand: (command) => command === "copy"
    };
    await expect(help.copyTextToClipboard("texto", nav, doc)).resolves.toBe(true);
    expect(created).toHaveLength(1);
    expect(created[0].value).toBe("texto");
    expect(created[0].removed).toBe(true);
  });

  it("sem clipboard e sem fallback, devolve false (a tela mostra o texto manual)", async () => {
    await expect(help.copyTextToClipboard("texto", {}, null)).resolves.toBe(false);
    await expect(help.copyTextToClipboard("", { clipboard: { writeText: async () => {} } }, null)).resolves.toBe(false);
  });
});

describe("Fase 44 — botão na tela da pergunta", () => {
  const modalStart = page.indexOf('id="study-question-modal"');
  const modalEnd = page.indexOf('id="study-badge-modal"');
  const modal = page.slice(modalStart, modalEnd);

  it("botão grande dentro do modal da questão, com aviso e texto manual escondidos", () => {
    expect(modalStart).toBeGreaterThan(-1);
    expect(modal).toContain('id="study-help-malaca"');
    expect(modal).toContain("🆘 Pedir ajuda à Malaca");
    expect(modal).toContain('class="study-help-malaca-note hidden" id="study-help-malaca-note"');
    expect(modal).toContain('class="study-help-malaca-text hidden" id="study-help-malaca-text"');
    // Depois das alternativas, antes de confirmar: não atrapalha responder.
    expect(modal.indexOf('id="study-question-options"')).toBeLessThan(modal.indexOf('id="study-help-malaca"'));
    expect(modal.indexOf('id="study-help-malaca"')).toBeLessThan(modal.indexOf('id="study-question-submit"'));
  });

  it("o mesmo modal serve questão normal, revisão e desafio (botão vale nos três)", () => {
    expect(extractFunction(app, "startAdminPractice")).toContain("resetStudyHelpMalaca()");
    expect(extractFunction(app, "startChallengeQuestion")).toContain("startAdminPractice()");
    expect(app).toContain("isReview ? \"Revisão de erro\" : \"Prática de estudos\"");
  });

  it("tocar copia, avisa e marca 'com ajuda' sem tocar na questão nem nos pontos", () => {
    const handler = extractFunction(app, "askMalacaHelp");
    expect(handler).toContain("studyHelpMalacaText(question, selectedAnswer)");
    expect(handler).toContain("studyProgress.helpRequests = studyHelpRequestAdd(studyProgress.helpRequests, question, new Date())");
    expect(handler).toContain("saveStudyProgress()");
    expect(handler).toContain("copyTextToClipboard(text)");
    expect(handler).toContain("STUDY_HELP_MALACA_COPIED_MESSAGE");
    expect(handler).toContain("STUDY_HELP_MALACA_MANUAL_MESSAGE");
    expect(handler).not.toContain("recordStudyResponse");
    expect(handler).not.toContain("selectedAnswer =");
    expect(handler).not.toContain("activeStudyQuestion =");
    expect(handler).not.toContain("correctIndex");
    expect(app).toContain('byId("study-help-malaca").addEventListener("click"');
  });

  it("some ao acertar, ao ver o gabarito e no fim do desafio; volta na próxima questão", () => {
    expect(extractFunction(app, "submitStudyAnswer")).toContain("hideStudyHelpMalaca()");
    expect(extractFunction(app, "revealStudyAnswer")).toContain("hideStudyHelpMalaca()");
    expect(extractFunction(app, "endStudyChallenge")).toContain("hideStudyHelpMalaca()");
    expect(extractFunction(app, "resetStudyHelpMalaca")).toContain("STUDY_HELP_MALACA_BUTTON_LABEL");
  });

  it("botão fácil de tocar no iPhone, no tema navy/dourado", () => {
    expect(styles).toContain(".study-help-malaca-button");
    expect(styles).toMatch(/\.study-help-malaca-button \{[^}]*min-height: 52px/);
    expect(styles).toMatch(/\.study-help-malaca-button \{[^}]*width: 100%/);
    expect(darkStyles).toContain(".study-help-malaca-button");
    expect(darkStyles).toContain("var(--tema-ouro)");
  });

  it("service worker sobe para v30 para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v32");
  });
});
