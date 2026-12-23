// Cobertura da Fase 38 — Aprender com slides prontos e analogias.
// 9 aulas (uma por matéria) + Regra de 3 em Matemática (Fase 61), 5 slides cada; slide 2 sempre com analogia;
// navegação pura com limites; prática abre as questões da matéria; ler
// não dá nem tira ponto; sem voz, sem anjo/diabo, sem jogo novo.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const lessonsSource = readFileSync(new URL("../study-lessons.js", import.meta.url), "utf8");
const bankSource = readFileSync(new URL("../pernambuco-question-bank.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function loadLessons() {
  const fakeWindow = {};
  const get = new Function("window", `${lessonsSource}; return window.studyLessons;`);
  return get(fakeWindow);
}
const lessons = loadLessons();

function loadBank() {
  const fakeWindow = {};
  const get = new Function("window", `${bankSource}; return window.pernambucoQuestionBank;`);
  return get(fakeWindow);
}
const bank = loadBank();

// O bloco puro da Fase 38 (constantes + navegação), avaliado sem DOM.
const lessonBlock = app.match(/const STUDY_LESSON_SLIDES_PER_LESSON = 5;[\s\S]*?\nfunction lessonFindBySubject\(lessons, subject\) \{[\s\S]*?\n\}/)?.[0];
if (!lessonBlock) throw new Error("Bloco puro da Fase 38 não encontrado em app.js");
const lessonNav = new Function(`${lessonBlock}; return { lessonSlideCount, lessonNextIndex, lessonPrevIndex, lessonProgressLabel, lessonFindBySubject, STUDY_LESSON_SLIDES_PER_LESSON };`)();

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

describe("Fase 38 — conteúdo das aulas", () => {
  it("são 10 aulas cobrindo as matérias do banco (Matemática tem Porcentagem e Regra de 3)", () => {
    const bankSubjects = [...new Set(bank.questions.map((q) => q.subject.toLocaleUpperCase("pt-BR")))].sort();
    const lessonSubjects = lessons.map((lesson) => lesson.subject.toLocaleUpperCase("pt-BR")).sort();
    expect(lessons).toHaveLength(10);
    expect([...new Set(lessonSubjects)]).toEqual(bankSubjects);
  });

  it("cada aula tem título único e 5 slides", () => {
    const titles = lessons.map((lesson) => `${lesson.subject}: ${lesson.title}`);
    expect(new Set(titles).size).toBe(10);
    for (const lesson of lessons) {
      expect(lesson.title.trim().length).toBeGreaterThan(0);
      expect(lesson.slides).toHaveLength(5);
      expect(lessonNav.lessonSlideCount(lesson)).toBe(5);
    }
    expect(lessonNav.STUDY_LESSON_SLIDES_PER_LESSON).toBe(5);
  });

  it("todo slide tem título e texto curtos (no máximo 280 caracteres)", () => {
    for (const lesson of lessons) {
      for (const slide of lesson.slides) {
        expect(slide.title.trim().length).toBeGreaterThan(0);
        expect(slide.text.trim().length).toBeGreaterThan(0);
        expect(slide.text.length).toBeLessThanOrEqual(280);
        expect(typeof slide.analogy).toBe("string");
      }
    }
  });

  it("o slide 2 de cada aula tem analogia; os demais podem não ter", () => {
    for (const lesson of lessons) {
      expect(lesson.slides[1].analogy.trim().length).toBeGreaterThan(0);
    }
  });

  it("não há placeholder nem texto repetido dentro da mesma aula", () => {
    // "todo" é palavra normal em português ("todo mundo"); o marcador de
    // pendência é "TODO:" — é esse que não pode aparecer aqui.
    expect(lessonsSource).not.toMatch(/TODO:|\blorem\b|placeholder|\bXXX\b/i);
    for (const lesson of lessons) {
      const texts = lesson.slides.map((slide) => slide.text.trim());
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  it("os 9 títulos são os combinados (crase, porcentagem, sequência, segurança, arquivo, estoque, planejamento, motivação, LIMPE)", () => {
    const bySubject = Object.fromEntries(lessons.map((lesson) => [lesson.subject, lesson.title]));
    expect(bySubject["Português"]).toBe("Crase");
    expect(lessons.filter((l) => l.subject === "Matemática").map((l) => l.title)).toEqual(["Porcentagem", "Regra de 3"]);
    expect(bySubject["Raciocínio Lógico"]).toBe("Sequência lógica");
    expect(bySubject["Informática"]).toBe("Segurança na internet");
    expect(bySubject["Arquivologia"]).toBe("Organização de arquivos");
    expect(bySubject["Gestão de Materiais"]).toBe("Estoque mínimo");
    expect(bySubject["Administração Geral"]).toBe("Planejamento");
    expect(bySubject["Gestão de Pessoas"]).toBe("Motivação");
    expect(bySubject["Administração Pública"]).toBe("Princípios LIMPE");
  });
});

describe("Fase 38 — navegação pura do deck", () => {
  it("avançar não passa do último e voltar não passa do primeiro", () => {
    expect(lessonNav.lessonNextIndex(0, 5)).toBe(1);
    expect(lessonNav.lessonNextIndex(3, 5)).toBe(4);
    expect(lessonNav.lessonNextIndex(4, 5)).toBe(4);
    expect(lessonNav.lessonPrevIndex(0)).toBe(0);
    expect(lessonNav.lessonPrevIndex(1)).toBe(0);
    expect(lessonNav.lessonPrevIndex(4)).toBe(3);
  });

  it("o rótulo de progresso é 'Slide N de 5'", () => {
    expect(lessonNav.lessonProgressLabel(0, 5)).toBe("Slide 1 de 5");
    expect(lessonNav.lessonProgressLabel(2, 5)).toBe("Slide 3 de 5");
    expect(lessonNav.lessonProgressLabel(4, 5)).toBe("Slide 5 de 5");
  });

  it("a contagem de slides aceita aula válida e rejeita dado quebrado", () => {
    expect(lessonNav.lessonSlideCount(null)).toBe(0);
    expect(lessonNav.lessonSlideCount({})).toBe(0);
    expect(lessonNav.lessonSlideCount(lessons[0])).toBe(5);
  });

  it("achar aula por matéria ignora maiúsculas e devolve null quando não existe", () => {
    expect(lessonNav.lessonFindBySubject(lessons, "português")?.title).toBe("Crase");
    expect(lessonNav.lessonFindBySubject(lessons, "MATEMÁTICA")?.title).toBe("Porcentagem");
    expect(lessonNav.lessonFindBySubject(lessons, "História")).toBeNull();
    expect(lessonNav.lessonFindBySubject(lessons, "")).toBeNull();
    expect(lessonNav.lessonFindBySubject([], "Português")).toBeNull();
  });
});

describe("Fase 38 — interface na tela de Estudos", () => {
  it("o arquivo de aulas é carregado antes do app.js", () => {
    expect(page).toContain('<script src="study-lessons.js"></script>');
    expect(page.indexOf("study-lessons.js")).toBeLessThan(page.indexOf("app.js"));
  });

  it("há o botão Aprender e o modal com lista e deck", () => {
    expect(page).toContain('id="open-study-lessons"');
    expect(page).toContain("Aprender");
    expect(page).toContain('id="study-lesson-modal"');
    expect(page).toContain('id="study-lesson-list-view"');
    expect(page).toContain('id="study-lesson-deck-view"');
    expect(page).toContain('id="study-lesson-list"');
    expect(page).toContain('id="study-lesson-subject"');
    expect(page).toContain('id="study-lesson-title"');
    expect(page).toContain('id="study-lesson-text"');
    expect(page).toContain('id="study-lesson-analogy"');
    expect(page).toContain('id="study-lesson-dots"');
    expect(page).toContain('id="study-lesson-progress"');
    expect(page).toContain('id="study-lesson-prev"');
    expect(page).toContain('id="study-lesson-next"');
    expect(page).toContain('id="study-lesson-practice"');
    expect(page).toContain('id="study-lesson-back-to-list"');
    expect(page).toContain('id="close-study-lesson"');
    expect(page).toContain("Praticar questões desta matéria");
  });

  it("o modal reusa o cartão de quiz (tema escuro já cobre)", () => {
    expect(page).toContain('class="quiz-card study-lesson-card"');
    expect(darkStyles).toContain(".quiz-card");
  });

  it("as funções de aula existem e estão ligadas aos botões", () => {
    for (const name of ["openStudyLessons", "closeStudyLessons", "renderStudyLessonList", "openStudyLesson", "renderStudyLessonSlide", "studyLessonNext", "studyLessonPrev", "backToStudyLessonList", "studyLessonPractice"]) {
      expect(app).toContain(`function ${name}(`);
    }
    expect(app).toContain('byId("open-study-lessons").addEventListener("click", openStudyLessons)');
    expect(app).toContain('byId("close-study-lesson").addEventListener("click", closeStudyLessons)');
    expect(app).toContain('byId("study-lesson-next").addEventListener("click", studyLessonNext)');
    expect(app).toContain('byId("study-lesson-prev").addEventListener("click", studyLessonPrev)');
    expect(app).toContain('byId("study-lesson-practice").addEventListener("click", studyLessonPractice)');
    expect(app).toContain('byId("study-lesson-back-to-list").addEventListener("click", backToStudyLessonList)');
  });

  it("praticar abre as questões da matéria da aula (filtro + carregador existente)", () => {
    const practice = extractFunction(app, "studyLessonPractice");
    expect(practice).toContain('byId("study-subject-filter").value = activeLesson.subject.toLocaleUpperCase("pt-BR")');
    expect(practice).toContain("updateSelectedQuestionCount()");
    expect(practice).toContain("closeStudyLessons()");
    expect(practice).toContain("startAdminPractice()");
  });

  it("ler aulas não mexe em pontos: o código das aulas não pontua", () => {
    for (const name of ["openStudyLessons", "openStudyLesson", "renderStudyLessonSlide", "studyLessonNext", "studyLessonPrev", "studyLessonPractice"]) {
      const fn = extractFunction(app, name);
      expect(fn).not.toContain("recordStudyResponse");
      expect(fn).not.toContain("pointsAwarded");
    }
  });

  it("os botões do deck têm no mínimo 48px de altura", () => {
    expect(styles).toContain(".study-lesson-nav .subtle-button{flex:1;min-height:48px}");
    expect(styles).toContain("#study-lesson-practice{min-height:48px}");
    expect(styles).toContain(".study-lesson-item{min-height:48px");
  });

  it("o tema escuro cobre a analogia e as bolinhas do deck", () => {
    expect(darkStyles).toContain(".study-lesson-analogy");
    expect(darkStyles).toContain(".study-lesson-dot.active");
  });

  it("o service worker precacheia as aulas e subiu para v22", () => {
    expect(sw).toContain('"./study-lessons.js"');
    expect(sw).toContain("meus-estudos-v82");
  });
});

describe("Fase 38 — guardas", () => {
  it("sem voz falada, sem anjo/diabo e sem jogo novo nas aulas", () => {
    expect(app).not.toContain("speechSynthesis");
    expect(lessonsSource).not.toContain("speechSynthesis");
    expect(lessonsSource).not.toMatch(/anjo|diabo/i);
    expect(page).not.toContain("speechSynthesis");
  });

  it("a Fase 37 (selo negativo + revisão) continua intacta na base", () => {
    expect(app).toContain("STUDY_ERROR_REVIEW_DELAY_MS = 1800000");
    expect(app).toContain("studyErrorReviewNext");
    expect(app).toContain("renderStudyErrorSeal");
  });

  it("o banco de questões não foi tocado pela Fase 38 (3.926 questões após a Fase 36, sorteio intacto)", () => {
    expect(bank.questions).toHaveLength(3926);
    expect(typeof bank.nextQuestion).toBe("function");
  });
});
