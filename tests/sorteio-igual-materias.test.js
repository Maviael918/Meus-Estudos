// Fase 35 — sorteio igual entre as matérias: sem filtro ("Todas as
// matérias"), cada matéria tem a mesma chance de ser sorteada; com
// filtro de matéria, o comportamento antigo é preservado (100% daquela
// matéria). Na Fase 35 o banco não mudou — só a forma de escolher dentro
// dele. A Fase 36 cresceu o banco: Português, Informática e
// Administração Pública ganharam 300 questões geradas cada (+900, de
// 3.026 para 3.926), então as contagens abaixo são as de depois da
// Fase 36 e o ciclo completo dessas matérias é 304/309/308.
//
// Distribuição antiga (medida em 90 sorteios sem filtro, antes da fase):
// Raciocínio Lógico 27 (30%), Matemática 18 (20%), Gestão de Materiais
// 17, Adm. Geral 10, Gestão de Pessoas 9, Arquivologia 9 e 0 para
// Português, Informática e Adm. Pública — Matemática + Raciocínio
// Lógico somavam 50% dos sorteios, porque o sorteio seguia o tamanho
// do banco. Distribuição nova: 10 por matéria em 90 sorteios (11,1%
// cada), Matemática + Raciocínio Lógico = 22,2% (2/9).
//
// poolSize passa a significar o tamanho do pool de onde a questão saiu:
// com filtro, o da matéria filtrada; sem filtro, o da matéria sorteada
// (antes era sempre o tamanho do banco inteiro quando não havia filtro).
// A tela de Estudos mostra "QUESTÃO N DE poolSize", então sem filtro o
// denominador passa a ser o da matéria da questão sorteada.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const bankSource = readFileSync(new URL("../pernambuco-question-bank.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function loadBank() {
  const run = new Function("window", `${bankSource}; return window.pernambucoQuestionBank;`);
  return run({});
}

function upper(subject) {
  return subject.toLocaleUpperCase("pt-BR");
}

const EXPECTED_COUNTS = {
  "PORTUGUÊS": 304,
  "INFORMÁTICA": 309,
  "ADMINISTRAÇÃO PÚBLICA": 308,
  "GESTÃO DE PESSOAS": 303,
  "ARQUIVOLOGIA": 301,
  "GESTÃO DE MATERIAIS": 601,
  "RACIOCÍNIO LÓGICO": 900,
  "MATEMÁTICA": 600,
  "ADMINISTRAÇÃO GERAL": 300
};

describe("Fase 35 — o banco não muda (Fase 36: só crescem 3 matérias)", () => {
  it("mantém 3.926 questões e as 9 matérias com as mesmas contagens", () => {
    const bank = loadBank();
    expect(bank.questions.length).toBe(3926);
    expect(bank.poolSize).toBe(3926);
    const counts = {};
    for (const question of bank.questions) {
      const subject = upper(question.subject);
      counts[subject] = (counts[subject] || 0) + 1;
    }
    expect(counts).toEqual(EXPECTED_COUNTS);
  });
});

describe("Fase 35 — distribuição igual sem filtro", () => {
  it("em 90 sorteios, cada uma das 9 matérias aparece 10 vezes", () => {
    const bank = loadBank();
    const counts = {};
    for (let cursor = 0; cursor < 90; cursor += 1) {
      const subject = upper(bank.nextQuestion(cursor).subject);
      counts[subject] = (counts[subject] || 0) + 1;
    }
    expect(Object.keys(counts)).toHaveLength(9);
    for (const subject of Object.keys(EXPECTED_COUNTS)) {
      expect(counts[subject]).toBe(10);
    }
  });

  it("numa janela deslocada (cursores 100 a 189), nenhuma matéria fica em 0 nem domina", () => {
    const bank = loadBank();
    const counts = {};
    for (let cursor = 100; cursor < 190; cursor += 1) {
      const subject = upper(bank.nextQuestion(cursor).subject);
      counts[subject] = (counts[subject] || 0) + 1;
    }
    expect(Object.keys(counts)).toHaveLength(9);
    for (const count of Object.values(counts)) {
      expect(count).toBeGreaterThanOrEqual(8);
      expect(count).toBeLessThanOrEqual(12);
    }
  });

  it("Matemática + Raciocínio Lógico ficam perto de 22% (2/9), não 50%", () => {
    const bank = loadBank();
    let both = 0;
    for (let cursor = 0; cursor < 90; cursor += 1) {
      const subject = upper(bank.nextQuestion(cursor).subject);
      if (subject === "MATEMÁTICA" || subject === "RACIOCÍNIO LÓGICO") both += 1;
    }
    expect(both).toBe(20);
  });

  it("9 cursores seguidos cobrem as 9 matérias (rodízio pelo cursor)", () => {
    const bank = loadBank();
    for (const start of [0, 9, 45, 100]) {
      const subjects = new Set();
      for (let cursor = start; cursor < start + 9; cursor += 1) {
        subjects.add(upper(bank.nextQuestion(cursor).subject));
      }
      expect(subjects.size).toBe(9);
    }
  });
});

describe("Fase 35 — determinismo e ciclo dentro da matéria", () => {
  it("o mesmo cursor sempre devolve a mesma questão", () => {
    const bank = loadBank();
    for (const cursor of [0, 5, 7, 42, 123, 1000]) {
      const first = bank.nextQuestion(cursor);
      const second = bank.nextQuestion(cursor);
      expect(second.id).toBe(first.id);
      expect(second.question).toBe(first.question);
      expect(second.nextCursor).toBe(cursor + 1);
    }
  });

  it("Informática (309 questões) percorre as 309 sem travar numa só", () => {
    // Informática é a 6ª matéria da lista ordenada (índice 5), então os
    // cursores 5, 14, 23, ... são as visitas a ela. Com o hash antigo
    // aplicado ao cursor global, todas dariam a mesma questão (9 × 7919
    // é múltiplo de 9); com a visita, dão 309 questões distintas — o
    // ciclo completo do pool (Fase 36: 9 → 309).
    const bank = loadBank();
    const ids = new Set();
    for (let visit = 0; visit < 309; visit += 1) ids.add(bank.nextQuestion(5 + visit * 9).id);
    expect(ids.size).toBe(309);
  });

  it("Português (304 questões) mostra as 304 nas 304 primeiras visitas", () => {
    // Português é a 8ª matéria da lista ordenada (índice 7).
    const bank = loadBank();
    const ids = new Set();
    for (let visit = 0; visit < 304; visit += 1) ids.add(bank.nextQuestion(7 + visit * 9).id);
    expect(ids.size).toBe(304);
  });

  it("o formato de retorno continua idêntico", () => {
    const bank = loadBank();
    const question = bank.nextQuestion(6);
    expect(question.id).toMatch(/^admin:\d+$/);
    expect(Number.isInteger(question.correctIndex)).toBe(true);
    expect(question.correctIndex).toBeGreaterThanOrEqual(0);
    expect(question.correctIndex).toBeLessThanOrEqual(3);
    // Questão gerada (sourceKey "practice") agora tem referência — a
    // Fase 36 criou a entrada "practice" em references, então o bloco
    // de referência do app passa a aparecer também nas geradas.
    // Questão autoral também tem.
    expect(question.reference?.board).toBe("Meus Estudos");
    expect(question.reference?.url).toBeTruthy();
    expect(bank.nextQuestion(7).reference?.url).toBeTruthy();
    expect(question.nextCursor).toBe(7);
    // Cursor 6 cai em Matemática (índice 6 da lista ordenada).
    expect(upper(question.subject)).toBe("MATEMÁTICA");
    expect(question.poolSize).toBe(600);
  });
});

describe("Fase 35 — com filtro, nada muda", () => {
  it("o filtro sorteia 100% daquela matéria, com poolSize do pool filtrado", () => {
    const bank = loadBank();
    for (let cursor = 0; cursor < 30; cursor += 1) {
      const question = bank.nextQuestion(cursor, "Matemática");
      expect(upper(question.subject)).toBe("MATEMÁTICA");
      expect(question.poolSize).toBe(600);
    }
    for (let cursor = 0; cursor < 30; cursor += 1) {
      const question = bank.nextQuestion(cursor, "PORTUGUÊS");
      expect(upper(question.subject)).toBe("PORTUGUÊS");
      expect(question.poolSize).toBe(304);
    }
  });

  it("o filtro ignora maiúsculas/minúsculas e espaços nas bordas", () => {
    const bank = loadBank();
    const question = bank.nextQuestion(0, " matemática ");
    expect(upper(question.subject)).toBe("MATEMÁTICA");
    expect(bank.nextQuestion(0, "matemática").id).toBe(bank.nextQuestion(0, "MATEMÁTICA").id);
  });

  it("matéria inexistente continua lançando erro", () => {
    const bank = loadBank();
    expect(() => bank.nextQuestion(0, "Astrologia")).toThrow("Não há questões disponíveis para essa matéria.");
  });

  it("o filtro usa o mesmo hash de antes (mesma questão para o mesmo cursor)", () => {
    const bank = loadBank();
    // Com filtro, índice = (cursor × 7919 + 104729) % pool.length.
    const expectedIndex = (3 * 7919 + 104729) % 600;
    const pool = bank.questions.filter((item) => upper(item.subject) === "MATEMÁTICA");
    expect(bank.nextQuestion(3, "Matemática").id).toBe(`admin:${bank.questions.indexOf(pool[expectedIndex])}`);
  });
});

describe("Fase 35 — chamadores e pontuação intactos", () => {
  it("Estudos e flashcards continuam chamando nextQuestion com cursor e filtro", () => {
    expect(app).toContain("window.pernambucoQuestionBank.nextQuestion(studyProgress.adminCursor, subjectFilter)");
    expect(app).toContain("window.pernambucoQuestionBank.nextQuestion(studyFlashcardCursor, subjectFilter)");
  });

  it("a lista de matérias de Estudos continua sendo as 9 distintas ordenadas", () => {
    expect(app).toContain("function studySubjects()");
    expect(app).toContain("question.subject.toLocaleUpperCase(\"pt-BR\")");
  });

  it("a fórmula de pontos não muda: +4 Português/Matemática, +2 outras", () => {
    expect(app).toContain("/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2");
  });

  it("a geração antiga continua igual; as 900 novas são da Fase 36 (modelo, não literais)", () => {
    // 26 questões autorais literais + 3.000 geradas pelo loop numérico,
    // como antes; a Fase 36 acrescenta 900 geradas por modelo nas 3
    // matérias que só tinham autorais.
    expect(bankSource.match(/subject: "/g)).toHaveLength(26);
    expect(bankSource).toContain("const generatedCount = 3000;");
    expect(bankSource).toContain("newSubjectTypes");
    const bank = loadBank();
    expect(bank.questions.length).toBe(3926);
  });
});
