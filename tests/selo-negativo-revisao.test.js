// Cobertura da Fase 37 — selo negativo vermelho + revisão espaçada dos
// erros de estudo. Errar entra na fila (sem duplicar); a questão vencida
// (30 min depois do erro) é servida antes do sorteio, com o rótulo de
// revisão; acertar a revisão tira da fila e, ao zerar, o selo some. A
// pontuação da revisão é a normal (+4 Português/Matemática, +2 outras).
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// O bloco puro da Fase 37 (constantes + normalização + fila), avaliado
// junto nos testes de lógica, sem DOM e sem o resto do app.
const errorReviewBlock = app.match(/const STUDY_ERROR_REVIEW_DELAY_MS = 1800000;[\s\S]*?\nfunction studyErrorReviewCount\(queue\) \{[\s\S]*?\n\}/)?.[0];
if (!errorReviewBlock) throw new Error("Bloco da Fase 37 não encontrado em app.js");
const errorReview = new Function(`${errorReviewBlock}; return { normalizeStudyErrorReview, studyErrorReviewAdd, studyErrorReviewDue, studyErrorReviewNext, studyErrorReviewRemove, studyErrorReviewCount, STUDY_ERROR_REVIEW_DELAY_MS, STUDY_ERROR_REVIEW_LABEL };`)();

const sampleQuestion = (overrides = {}) => ({
  id: "admin:42",
  subject: "PORTUGUÊS",
  question: "Qual alternativa está correta?",
  options: ["A", "B", "C", "D"],
  correctIndex: 1,
  answer: 1,
  explanation: "Porque sim.",
  difficulty: "Básica",
  topic: "Português",
  reference: null,
  nextCursor: 5,
  poolSize: 3026,
  ...overrides
});
const at = (iso) => new Date(iso);

describe("Fase 37 — fila de revisão dos erros", () => {
  it("errar entra na fila com os dados do erro (contagem 1)", () => {
    const queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    expect(errorReview.studyErrorReviewCount(queue)).toBe(1);
    expect(queue[0].questionId).toBe("admin:42");
    expect(queue[0].subject).toBe("PORTUGUÊS");
    expect(queue[0].wrongAt).toBe("2026-12-11T10:00:00.000Z");
    expect(queue[0].timesWrong).toBe(1);
    expect(queue[0].question.question).toBe("Qual alternativa está correta?");
    expect(queue[0].question.correctIndex).toBe(1);
  });

  it("errar a mesma questão duas vezes não duplica: só aumenta timesWrong", () => {
    let queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    queue = errorReview.studyErrorReviewAdd(queue, sampleQuestion(), at("2026-12-11T10:20:00.000Z"));
    expect(errorReview.studyErrorReviewCount(queue)).toBe(1);
    expect(queue[0].timesWrong).toBe(2);
    expect(queue[0].wrongAt).toBe("2026-12-11T10:20:00.000Z");
  });

  it("questões diferentes contam separadas na fila", () => {
    let queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    queue = errorReview.studyErrorReviewAdd(queue, sampleQuestion({ id: "admin:7", subject: "MATEMÁTICA" }), at("2026-12-11T10:05:00.000Z"));
    expect(errorReview.studyErrorReviewCount(queue)).toBe(2);
  });

  it("o atraso da revisão é 30 minutos e o rótulo é o combinado", () => {
    expect(errorReview.STUDY_ERROR_REVIEW_DELAY_MS).toBe(1800000);
    expect(errorReview.STUDY_ERROR_REVIEW_LABEL).toBe("🔴 Revisão — você errou essa");
  });

  it("erro vencido (30 min) é devido; antes disso, não", () => {
    const queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    expect(errorReview.studyErrorReviewDue(queue, at("2026-12-11T10:29:59.999Z"))).toEqual([]);
    expect(errorReview.studyErrorReviewNext(queue, at("2026-12-11T10:29:59.999Z"))).toBeNull();
    expect(errorReview.studyErrorReviewDue(queue, at("2026-12-11T10:30:00.000Z"))).toHaveLength(1);
    expect(errorReview.studyErrorReviewNext(queue, at("2026-12-11T10:31:00.000Z"))?.questionId).toBe("admin:42");
  });

  it("vários vencidos saem do mais antigo primeiro", () => {
    let queue = errorReview.studyErrorReviewAdd([], sampleQuestion({ id: "admin:7", subject: "MATEMÁTICA" }), at("2026-12-11T09:30:00.000Z"));
    queue = errorReview.studyErrorReviewAdd(queue, sampleQuestion(), at("2026-12-11T09:00:00.000Z"));
    expect(errorReview.studyErrorReviewNext(queue, at("2026-12-11T10:00:00.000Z"))?.questionId).toBe("admin:42");
    expect(errorReview.studyErrorReviewDue(queue, at("2026-12-11T10:00:00.000Z")).map((entry) => entry.questionId)).toEqual(["admin:42", "admin:7"]);
  });

  it("acertar a revisão remove da fila e a contagem diminui; zerar some", () => {
    let queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    queue = errorReview.studyErrorReviewAdd(queue, sampleQuestion({ id: "admin:7", subject: "MATEMÁTICA" }), at("2026-12-11T10:01:00.000Z"));
    queue = errorReview.studyErrorReviewRemove(queue, "admin:42");
    expect(errorReview.studyErrorReviewCount(queue)).toBe(1);
    queue = errorReview.studyErrorReviewRemove(queue, "admin:7");
    expect(errorReview.studyErrorReviewCount(queue)).toBe(0);
    expect(errorReview.studyErrorReviewRemove(queue, "admin:999")).toEqual([]);
  });

  it("a normalização descarta entradas inválidas e aceita as válidas", () => {
    const valid = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    const dirty = [
      ...valid,
      { questionId: "qualquer-coisa", subject: "PORTUGUÊS", wrongAt: "2026-12-11T10:00:00.000Z", timesWrong: 1, question: sampleQuestion() },
      { questionId: "admin:9", subject: "PORTUGUÊS", wrongAt: "não-é-data", timesWrong: 1, question: sampleQuestion() },
      { questionId: "admin:9", subject: "PORTUGUÊS", wrongAt: "2026-12-11T10:00:00.000Z", timesWrong: 0, question: sampleQuestion() },
      { questionId: "admin:9", subject: "PORTUGUÊS", wrongAt: "2026-12-11T10:00:00.000Z", timesWrong: 1, question: sampleQuestion({ options: ["A", "B", "C"] }) },
      { questionId: "admin:9", subject: "PORTUGUÊS", wrongAt: "2026-12-11T10:00:00.000Z", timesWrong: 1, question: null },
      null,
      "texto",
    ];
    expect(errorReview.normalizeStudyErrorReview(dirty)).toHaveLength(1);
    expect(errorReview.normalizeStudyErrorReview(dirty)[0].questionId).toBe("admin:42");
    expect(errorReview.normalizeStudyErrorReview(null)).toEqual([]);
    expect(errorReview.normalizeStudyErrorReview("nada")).toEqual([]);
  });
});

describe("Fase 37 — revisão servida no lugar do sorteio", () => {
  it("startAdminPractice serve o erro vencido com o rótulo e sem avançar o cursor", () => {
    const start = extractFunction(app, "startAdminPractice");
    expect(start).toContain("studyErrorReviewNext(studyProgress.errorReview, Date.now())");
    expect(start).toContain("STUDY_ERROR_REVIEW_LABEL");
    expect(start).toContain('"Revisão de erro"');
    expect(start).toContain('"REVISÃO"');
    expect(start).toContain("isReview: true");
    expect(start).toContain("nextCursor: studyProgress.adminCursor");
    expect(start).toContain("poolSize: window.pernambucoQuestionBank.poolSize");
    // O sorteio normal continua existindo e o cursor só avança nele.
    expect(start).toContain("window.pernambucoQuestionBank.nextQuestion(studyProgress.adminCursor, subjectFilter)");
    const reviewAt = start.indexOf("if (reviewEntry)");
    const drawAt = start.indexOf("window.pernambucoQuestionBank.nextQuestion(studyProgress.adminCursor, subjectFilter)");
    expect(reviewAt).toBeGreaterThanOrEqual(0);
    expect(drawAt).toBeGreaterThan(reviewAt);
  });

  it("submitStudyAnswer alimenta a fila só no erro e só remove na revisão certa", () => {
    const submit = extractFunction(app, "submitStudyAnswer");
    // Errar entra na fila; acertar de primeira não entra (o add está no else).
    const elseAt = submit.indexOf("} else {");
    const addAt = submit.indexOf("studyErrorReviewAdd(studyProgress.errorReview, question, new Date())");
    expect(addAt).toBeGreaterThan(elseAt);
    // Acertar só remove quando a questão servida era uma revisão.
    const removeAt = submit.indexOf("studyErrorReviewRemove(studyProgress.errorReview, question.id)");
    const guardAt = submit.indexOf("if (question.isReview)");
    expect(removeAt).toBeGreaterThan(guardAt);
    expect(removeAt).toBeLessThan(elseAt);
    // A fila é salva junto com o progresso.
    expect(submit).toContain("saveStudyProgress(); renderStudyErrorSeal();");
  });

  it("a revisão segue a pontuação normal, sem bônus nem penalidade novos", () => {
    const record = extractFunction(app, "recordStudyResponse");
    expect(record).toContain("const pointsAwarded = correct ? (/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2) : 0;");
    expect(app).not.toContain("reviewPoints");
    expect(app).not.toContain("reviewBonus");
  });
});

describe("Fase 37 — selo negativo vermelho", () => {
  function fakeElement() {
    const classes = new Set(["hidden"]);
    return {
      textContent: "",
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle: (name, force) => {
          if (force === undefined) {
            if (classes.has(name)) classes.delete(name); else classes.add(name);
          } else if (force) classes.add(name); else classes.delete(name);
        },
        contains: (name) => classes.has(name),
      },
    };
  }

  function renderSealWith(queue) {
    const elements = {
      "study-error-seal-row": fakeElement(),
      "study-error-seal-count": fakeElement(),
      "central-error-seal": fakeElement(),
    };
    const byId = (id) => elements[id] || null;
    const formatNumberFn = app.match(/function formatNumber\(number\) \{[^}]*\}/)?.[0];
    expect(formatNumberFn).toBeTruthy();
    const renderSeal = extractFunction(app, "renderStudyErrorSeal");
    new Function("byId", "studyProgress", `${errorReviewBlock}\n${formatNumberFn}\n${renderSeal}\nrenderStudyErrorSeal();`)(byId, { errorReview: queue });
    return elements;
  }

  it("com 0 erros o selo some nos dois lugares", () => {
    const elements = renderSealWith([]);
    expect(elements["study-error-seal-row"].classList.contains("hidden")).toBe(true);
    expect(elements["central-error-seal"].classList.contains("hidden")).toBe(true);
  });

  it("com erros pendentes o selo aparece com a contagem nos dois lugares", () => {
    let queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    queue = errorReview.studyErrorReviewAdd(queue, sampleQuestion({ id: "admin:7", subject: "MATEMÁTICA" }), at("2026-12-11T10:01:00.000Z"));
    const elements = renderSealWith(queue);
    expect(elements["study-error-seal-row"].classList.contains("hidden")).toBe(false);
    expect(elements["study-error-seal-count"].textContent).toBe("2 erros");
    expect(elements["central-error-seal"].classList.contains("hidden")).toBe(false);
    expect(elements["central-error-seal"].textContent).toBe("🔴 Revisar: 2");
  });

  it("com 1 erro o texto fica no singular", () => {
    const queue = errorReview.studyErrorReviewAdd([], sampleQuestion(), at("2026-12-11T10:00:00.000Z"));
    const elements = renderSealWith(queue);
    expect(elements["study-error-seal-count"].textContent).toBe("1 erro");
    expect(elements["central-error-seal"].textContent).toBe("🔴 Revisar: 1");
  });

  it("o selo é renderizado junto com a galeria de conquistas", () => {
    const gallery = extractFunction(app, "renderAchievementGallery");
    expect(gallery).toContain("renderStudyErrorSeal();");
  });

  it("o HTML tem o selo em Estudos perto da pontuação e na Central", () => {
    expect(page).toContain('id="study-error-seal-row"');
    expect(page).toContain('id="study-error-seal-count"');
    expect(page).toContain('id="central-error-seal"');
    // Em Estudos, a linha do selo vem logo depois da linha de pontos.
    const pointsAt = page.indexOf('id="study-points"');
    const sealAt = page.indexOf('id="study-error-seal-row"');
    expect(sealAt).toBeGreaterThan(pointsAt);
    expect(sealAt - pointsAt).toBeLessThan(400);
    // Na Central, o selo fica dentro do cartão de Meus Estudos.
    const launcherAt = page.indexOf('id="open-my-studies"');
    const centralAt = page.indexOf('id="central-error-seal"');
    expect(centralAt).toBeGreaterThan(launcherAt);
    // Os dois começam escondidos (só aparecem com erros pendentes).
    expect(page).toContain('class="report-row study-error-seal-row hidden"');
    expect(page).toContain('class="central-error-seal hidden"');
  });

  it("o CSS usa vermelho forte e o tema escuro mantém o contraste", () => {
    expect(styles).toContain(".study-error-seal-row");
    expect(styles).toContain("#b91c1c");
    expect(styles).toContain(".central-error-seal");
    expect(styles).toContain("background:#dc2626");
    expect(darkStyles).toContain(".study-error-seal-row");
    expect(darkStyles).toContain("#fca5a5");
    expect(darkStyles).toContain("--tema-vermelho-texto: #fca5a5;");
  });
});

describe("Fase 37 — persistência e guardas", () => {
  it("a fila vive dentro de studyProgress e sincroniza sem migração", () => {
    const initial = extractFunction(app, "initialStudyProgress");
    expect(initial).toContain("errorReview: []");
    const normalize = extractFunction(app, "normalizeStudyProgress");
    expect(normalize).toContain("errorReview: normalizeStudyErrorReview(value.errorReview)");
    expect(migrations.filter((name) => /revisao|selo|erro/i.test(name))).toEqual([]);
  });

  it("não muda nextQuestion, o banco, a voz ou os personagens", () => {
    const start = extractFunction(app, "startAdminPractice");
    expect(start).toContain("window.pernambucoQuestionBank.nextQuestion(studyProgress.adminCursor, subjectFilter)");
    expect(app).not.toContain("speechSynthesis");
    expect(errorReviewBlock).not.toMatch(/anjo|diabo/i);
    expect(app).not.toContain("meus-estudos-erros-v1");
  });
});
