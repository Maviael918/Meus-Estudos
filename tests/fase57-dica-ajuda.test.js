// Cobertura da Fase 57 (pedido dele 2026-12-16) — o botão
// "🆘 Pedir ajuda à Malaca" (Fases 44/54) sai das questões e dos
// flashcards e entra o "💡 Ajuda — ver uma dica": tocar mostra, ali
// mesmo, uma dica de orientação sobre o assunto/caminho, SEM revelar
// letra certa, texto da alternativa correta nem a explicação (o gabarito
// depois de responder continua como está). Ver a dica não muda pontos
// nem regras — só marca o uso no progresso (helpRequests com kind
// "hint", mesmo JSONB, sem migração; registros antigos preservados).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const bankSource = readFileSync(new URL("../pernambuco-question-bank.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// O bloco puro da Fase 57 (dica + marcação), avaliado sem DOM.
const hintBlock = app.match(/const STUDY_HINT_BUTTON_LABEL[\s\S]*?\nfunction studyHelpRequestedFor[\s\S]*?\n\}/)?.[0];
if (!hintBlock) throw new Error("Bloco da Fase 57 não encontrado em app.js");
const hint = new Function(`${hintBlock}; return { STUDY_HINT_BUTTON_LABEL, STUDY_HINT_HIDE_LABEL, STUDY_HELP_REQUESTS_MAX, STUDY_HINT_BY_TOPIC, studyHintNormalizeText, studyHintPathText, studyHintLeaksAnswer, studyHintText, normalizeStudyHelpRequests, studyHelpRequestAdd, studyHelpRequestedFor };`)();

const sampleQuestion = (overrides = {}) => ({
  id: "admin:42",
  subject: "PORTUGUÊS",
  question: "O servidor entregou o documento ___ chefe do setor. Qual forma completa corretamente a frase?",
  options: ["à", "a", "às", "as"],
  correctIndex: 0,
  explanation: "Explicação secreta do gabarito.",
  difficulty: "Básica",
  topic: "Crase",
  ...overrides
});
const at = (iso) => new Date(iso);

describe("Fase 57 — dica de orientação sem gabarito", () => {
  it("rótulos do botão são os combinados", () => {
    expect(hint.STUDY_HINT_BUTTON_LABEL).toBe("💡 Ajuda — ver uma dica");
    expect(hint.STUDY_HINT_HIDE_LABEL).toBe("💡 Esconder a dica");
  });

  it("dica vem do tema: orienta o caminho do assunto", () => {
    const text = hint.studyHintText(sampleQuestion());
    expect(text).toContain("Crase é a junção");
    expect(text).toContain("se couber “ao”, há crase");
  });

  it("nunca revela letra certa, alternativa correta nem explicação", () => {
    const question = sampleQuestion({
      subject: "INFORMÁTICA",
      topic: "Hardware",
      question: "Qual peça guarda os arquivos mesmo com o computador desligado?",
      options: ["Monitor", "Teclado", "Disco de armazenamento permanente", "Mouse"],
      correctIndex: 2
    });
    const text = hint.studyHintText(question);
    expect(text).not.toContain("Disco de armazenamento permanente");
    expect(text).not.toContain("Explicação secreta");
    expect(hint.studyHintNormalizeText(text)).not.toMatch(/\balternativa [a-d]\b/);
    expect(hint.studyHintNormalizeText(text)).not.toMatch(/\bletra [a-d]\b/);
    expect(hint.studyHintLeaksAnswer(text, question)).toBe(false);
  });

  it("trava anti-gabarito: se a dica do tema contiver a resposta, cai para orientação genérica", () => {
    // A dica de crase fala em "preposição"; se essa for a alternativa
    // correta, a dica mostrada não pode conter a palavra.
    const question = sampleQuestion({
      question: "Na frase, a palavra destacada exerce qual função?",
      options: ["preposição", "advérbio", "conjunção", "interjeição"],
      correctIndex: 0
    });
    const text = hint.studyHintText(question);
    expect(hint.studyHintNormalizeText(text)).not.toContain("preposicao");
    expect(hint.studyHintLeaksAnswer("Pense na preposição da frase.", question)).toBe(true);
    expect(hint.studyHintLeaksAnswer("A alternativa a está certa.", question)).toBe(true);
    expect(hint.studyHintLeaksAnswer("Releia o enunciado com calma.", question)).toBe(false);
  });

  it("caminho conforme o tipo de pedido do enunciado", () => {
    expect(hint.studyHintPathText({ question: "Assinale a alternativa incorreta." })).toContain("exceção");
    expect(hint.studyHintPathText({ question: "Qual termo corresponde à descrição: “guardar documentos”?" })).toContain("palavras-chave da descrição");
    expect(hint.studyHintPathText({ question: "Um produto de R$ 200 teve desconto de 10%. Qual o preço final?" })).toContain("cem por cento");
    expect(hint.studyHintPathText({ question: "Leia: “O prazo foi prorrogado.” Qual conclusão o texto autoriza?" })).toContain("Volte ao texto");
    expect(hint.studyHintPathText({ question: "Qual é a média de 4, 6 e 8?" })).toContain("somar tudo e dividir");
  });

  it("matéria sem tema próprio ainda ganha dica (fallback por matéria e genérico)", () => {
    const math = hint.studyHintText(sampleQuestion({
      subject: "Matemática", topic: "Matemática",
      question: "Quanto é 15% de 200?", options: ["20", "30", "35", "40"], correctIndex: 1
    }));
    // Fase 61: porcentagem agora ensina a montar a regra de 3.
    expect(math).toContain("montar a regra de 3");
    expect(math).toContain("100% = valor total");
    const unknown = hint.studyHintText(sampleQuestion({
      subject: "Matéria Nova", topic: "Tema Novo",
      question: "Pergunta qualquer?", options: ["Um", "Dois", "Três", "Quatro"], correctIndex: 0
    }));
    expect(unknown.length).toBeGreaterThan(20);
    expect(hint.studyHintLeaksAnswer(unknown, sampleQuestion())).toBe(false);
  });

  it("questão inválida não gera dica", () => {
    expect(hint.studyHintText(null)).toBe("");
    expect(hint.studyHintText({})).toBe("");
    expect(hint.studyHintText(sampleQuestion({ question: "  " }))).toBe("");
  });

  it("banco inteiro: toda questão tem dica e nenhuma vaza gabarito/explicação", () => {
    const fakeWindow = {};
    new Function("window", bankSource)(fakeWindow);
    const questions = fakeWindow.pernambucoQuestionBank.questions;
    expect(questions.length).toBeGreaterThan(1000);
    for (const item of questions) {
      const question = { ...item, correctIndex: item.answer };
      const text = hint.studyHintText(question);
      expect(text.length).toBeGreaterThan(20);
      expect(hint.studyHintLeaksAnswer(text, question)).toBe(false);
      const explanation = hint.studyHintNormalizeText(item.explanation);
      if (explanation.length > 20) {
        expect(hint.studyHintNormalizeText(text)).not.toContain(explanation);
      }
    }
  });
});

describe("Fase 57 — marcação do uso da dica no progresso", () => {
  it("ver a dica marca a questão com kind hint, matéria e hora", () => {
    const list = hint.studyHelpRequestAdd([], sampleQuestion(), at("2026-12-16T10:00:00.000Z"), "hint");
    expect(list).toEqual([{ questionId: "admin:42", subject: "PORTUGUÊS", requestedAt: "2026-12-16T10:00:00.000Z", kind: "hint" }]);
    expect(hint.studyHelpRequestedFor(list, "admin:42")).toBe(true);
    expect(hint.studyHelpRequestedFor(list, "admin:7")).toBe(false);
  });

  it("histórico antigo (sem kind, época do botão da Malaca) é preservado", () => {
    const legacy = [{ questionId: "admin:1", subject: "PORTUGUÊS", requestedAt: "2026-12-13T10:00:00.000Z" }];
    expect(hint.normalizeStudyHelpRequests(legacy)).toEqual(legacy);
    const list = hint.studyHelpRequestAdd(legacy, sampleQuestion(), at("2026-12-16T10:00:00.000Z"), "hint");
    expect(list[0]).toEqual(legacy[0]);
    expect(list[1].kind).toBe("hint");
  });

  it("kind inválido não entra; kind malaca antigo continua legível", () => {
    const base = { questionId: "admin:1", subject: "PORTUGUÊS", requestedAt: "2026-12-13T10:00:00.000Z" };
    expect(hint.normalizeStudyHelpRequests([{ ...base, kind: "malaca" }])[0].kind).toBe("malaca");
    expect(hint.normalizeStudyHelpRequests([{ ...base, kind: "lixo" }])[0]).toEqual(base);
  });

  it("usar a dica de novo na mesma questão não duplica: atualiza a hora", () => {
    let list = hint.studyHelpRequestAdd([], sampleQuestion(), at("2026-12-16T10:00:00.000Z"), "hint");
    list = hint.studyHelpRequestAdd(list, sampleQuestion(), at("2026-12-16T11:00:00.000Z"), "hint");
    expect(list).toHaveLength(1);
    expect(list[0].requestedAt).toBe("2026-12-16T11:00:00.000Z");
  });

  it("a lista guarda no máximo as últimas 100 marcações e descarta lixo", () => {
    let list = [];
    for (let i = 0; i < 105; i += 1) {
      list = hint.studyHelpRequestAdd(list, sampleQuestion({ id: `admin:${i}` }), at("2026-12-16T10:00:00.000Z"), "hint");
    }
    expect(list).toHaveLength(hint.STUDY_HELP_REQUESTS_MAX);
    expect(list[0].questionId).toBe("admin:5");
    expect(hint.normalizeStudyHelpRequests("lixo")).toEqual([]);
    expect(hint.studyHelpRequestAdd([], sampleQuestion({ id: "outro" }), at("2026-12-16T10:00:00.000Z"), "hint")).toEqual([]);
  });

  it("helpRequests continua no progresso (inicial + normalização), sem migração", () => {
    expect(app).toContain("helpRequests: []");
    expect(app).toContain("helpRequests: normalizeStudyHelpRequests(value.helpRequests)");
  });
});

describe("Fase 57 — botão nas telas (questão e flashcard)", () => {
  const questionModal = page.slice(page.indexOf('id="study-question-modal"'), page.indexOf('id="study-badge-modal"'));
  const flashcardModal = page.slice(page.indexOf('id="study-flashcard-modal"'), page.indexOf('id="study-lesson-modal"'));

  it("botão antigo sumiu das duas telas, sem textarea de copiar", () => {
    expect(page).not.toContain("Pedir ajuda à Malaca");
    expect(page).not.toContain("study-help-malaca");
    expect(page).not.toContain("study-flashcard-help-malaca");
    expect(app).not.toContain("askMalacaHelp");
    expect(app).not.toContain("copyTextToClipboard");
  });

  it("modal da questão: botão de dica + nota escondida, depois das alternativas e antes de confirmar", () => {
    expect(questionModal).toContain('class="study-hint-button" id="study-hint"');
    expect(questionModal).toContain("💡 Ajuda — ver uma dica");
    expect(questionModal).toContain('class="study-hint-note hidden" id="study-hint-note"');
    expect(questionModal.indexOf('id="study-question-options"')).toBeLessThan(questionModal.indexOf('id="study-hint"'));
    expect(questionModal.indexOf('id="study-hint"')).toBeLessThan(questionModal.indexOf('id="study-question-submit"'));
  });

  it("modal do flashcard: botão de dica + nota escondida, entre virar e próxima carta", () => {
    expect(flashcardModal).toContain('class="study-hint-button" id="study-flashcard-hint"');
    expect(flashcardModal).toContain("💡 Ajuda — ver uma dica");
    expect(flashcardModal).toContain('class="study-hint-note hidden" id="study-flashcard-hint-note"');
    expect(flashcardModal.indexOf("study-flashcard-flip")).toBeLessThan(flashcardModal.indexOf("study-flashcard-hint"));
    expect(flashcardModal.indexOf("study-flashcard-hint")).toBeLessThan(flashcardModal.indexOf("study-flashcard-next"));
  });

  it("tocar mostra/esconde a dica e marca o uso, sem tocar na questão nem nos pontos", () => {
    const handler = extractFunction(app, "toggleStudyHint");
    expect(handler).toContain("studyHintText(question)");
    expect(handler).toContain('studyHelpRequestAdd(studyProgress.helpRequests, question, new Date(), "hint")');
    expect(handler).toContain("saveStudyProgress()");
    expect(handler).toContain("STUDY_HINT_HIDE_LABEL");
    expect(handler).not.toContain("recordStudyResponse");
    expect(handler).not.toContain("selectedAnswer =");
    expect(handler).not.toContain("correctIndex");
    expect(handler).not.toContain("explanation");
    expect(app).toContain('byId("study-hint").addEventListener("click", toggleStudyHint)');
  });

  it("flashcard usa a mesma dica, sem gabarito nem explicação, e marca o uso", () => {
    const handler = extractFunction(app, "toggleStudyFlashcardHint");
    expect(handler).toContain("studyHintText(activeStudyFlashcard)");
    expect(handler).toContain('studyHelpRequestAdd(studyProgress.helpRequests, activeStudyFlashcard, new Date(), "hint")');
    expect(handler).toContain("saveStudyProgress()");
    expect(handler).not.toContain("correctIndex");
    expect(handler).not.toContain("explanation");
    expect(handler).not.toMatch(/points|score/i);
    expect(app).toContain('byId("study-flashcard-hint").addEventListener("click", toggleStudyFlashcardHint)');
  });

  it("mesmo modal serve questão normal, revisão e desafio; dica some ao acertar/ver gabarito/fim do desafio", () => {
    expect(extractFunction(app, "startAdminPractice")).toContain("resetStudyHint()");
    expect(extractFunction(app, "startChallengeQuestion")).toContain("startAdminPractice()");
    expect(extractFunction(app, "submitStudyAnswer")).toContain("hideStudyHint()");
    expect(extractFunction(app, "revealStudyAnswer")).toContain("hideStudyHint()");
    expect(extractFunction(app, "endStudyChallenge")).toContain("hideStudyHint()");
    expect(extractFunction(app, "resetStudyHint")).toContain("STUDY_HINT_BUTTON_LABEL");
    expect(extractFunction(app, "loadNextStudyFlashcard")).toContain("resetStudyFlashcardHint()");
  });

  it("gabarito depois de responder continua como está", () => {
    expect(extractFunction(app, "revealStudyAnswer")).toContain("Gabarito:");
    expect(extractFunction(app, "submitStudyAnswer")).toContain("question.explanation");
    expect(extractFunction(app, "loadNextStudyFlashcard")).toContain("study-flashcard-answer");
  });

  it("botão fácil de tocar no iPhone, no tema navy/dourado", () => {
    expect(styles).toContain(".study-hint-button");
    expect(styles).toMatch(/\.study-hint-button \{[^}]*min-height: 52px/);
    expect(styles).toMatch(/\.study-hint-button \{[^}]*width: 100%/);
    expect(styles).toContain(".study-hint-note");
    expect(darkStyles).toContain(".study-hint-button");
    expect(darkStyles).toContain("var(--tema-ouro)");
    expect(styles).not.toContain("study-help-malaca");
    expect(darkStyles).not.toContain("study-help-malaca");
  });

  it("service worker sobe para v39 para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v82");
  });
});
