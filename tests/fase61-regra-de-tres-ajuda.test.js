// Cobertura da Fase 61 (pedido dele 2026-12-16) — "colocar nas opções
// de ajuda para ensinar a montar a regra de 3, estou tendo dificuldade
// nisso". Questão de Matemática/Raciocínio Lógico com proporção
// (porcentagem, razão, escala, velocidade/tempo, trabalho/tempo, regra
// de três direta/inversa) ganha, no botão "💡 Ajuda — ver uma dica", o
// passo a passo visual de montagem (tabelinha, direta x inversa,
// multiplicar cruzado, isolar o x), SEM resultado da questão, sem
// letra e sem texto da alternativa correta. Fora desses casos, a dica
// continua a da Fase 57. E o Aprender ganha a aula curta "Regra de 3"
// em Matemática, no mesmo padrão de slides com analogia.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const lessonsSource = readFileSync(new URL("../study-lessons.js", import.meta.url), "utf8");
const bankSource = readFileSync(new URL("../pernambuco-question-bank.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const hintBlock = app.match(/const STUDY_HINT_BUTTON_LABEL[\s\S]*?\nfunction studyHelpRequestedFor[\s\S]*?\n\}/)?.[0];
if (!hintBlock) throw new Error("Bloco da dica não encontrado em app.js");
const hint = new Function(`${hintBlock}; return { studyHintNormalizeText, studyHintLeaksAnswer, studyHintRuleOfThreeKind, studyHintRuleOfThreeText, studyHintText };`)();

const q = (overrides = {}) => ({
  id: "admin:1",
  subject: "Matemática",
  topic: "Matemática",
  question: "Quanto é 15% de 200?",
  options: ["20", "30", "35", "40"],
  correctIndex: 1,
  explanation: "Explicação secreta do gabarito.",
  ...overrides
});

describe("Fase 61 — ajuda ensina a montar a regra de 3", () => {
  it("porcentagem: tabelinha % x valor, direta, 100% = total, sem fazer a conta", () => {
    const text = hint.studyHintText(q());
    expect(text).toContain("montar a regra de 3");
    expect(text).toContain("Porcentagem (%)  |  Valor");
    expect(text).toContain("valor conhecido  |  valor conhecido");
    expect(text).toContain("outro valor  |  x");
    expect(text).toContain("DIRETA");
    expect(text).toContain("100% = valor total");
    expect(text).toContain("Multiplique cruzado");
    expect(text).toContain("Isole o x");
    // Não resolve a questão: nada de "x = 30" nem da explicação.
    expect(text).not.toMatch(/x\s*=\s*30/);
    expect(text).not.toContain("Explicação secreta");
    expect(hint.studyHintLeaksAnswer(text, q())).toBe(false);
  });

  it("desconto também monta pela porcentagem", () => {
    const text = hint.studyHintText(q({
      question: "Um lote custa R$ 103,00 e recebe desconto de 6%. Qual o preço final?",
      options: ["R$ 96,82", "R$ 97,00", "R$ 99,00", "R$ 103,00"],
      correctIndex: 0
    }));
    expect(text).toContain("montar a regra de 3");
    expect(text).not.toContain("96,82");
  });

  it("trabalho/tempo é inversa e manda inverter uma coluna", () => {
    const question = q({
      subject: "Raciocínio Lógico", topic: "Raciocínio Lógico",
      question: "6 pedreiros fazem uma obra em 10 dias. Em quantos dias 4 pedreiros fazem a mesma obra?",
      options: ["12 dias", "15 dias", "18 dias", "20 dias"], correctIndex: 1
    });
    const text = hint.studyHintText(question);
    expect(text).toContain("Pessoas/máquinas  |  Tempo");
    expect(text).toContain("INVERSA");
    expect(text).toContain("inverta UMA das colunas");
    expect(text).not.toMatch(/x\s*=\s*15/);
    expect(hint.studyHintLeaksAnswer(text, question)).toBe(false);
  });

  it("velocidade/tempo é inversa; escala é direta com atenção às unidades", () => {
    const speed = hint.studyHintText(q({
      question: "Um carro a 60 km/h leva 2 horas numa viagem. A 80 km/h, quanto tempo levaria no mesmo percurso?",
      options: ["1 hora", "1,5 hora", "2 horas", "3 horas"], correctIndex: 1
    }));
    expect(speed).toContain("Velocidade  |  Tempo");
    expect(speed).toContain("INVERSA");

    const scale = hint.studyHintText(q({
      question: "Num mapa de escala 1:50000, a distância entre duas cidades é 4 cm. Qual a distância real?",
      options: ["2 km", "20 km", "200 km", "0,2 km"], correctIndex: 0
    }));
    expect(scale).toContain("No desenho/mapa  |  Na vida real");
    expect(scale).toContain("DIRETA");
    expect(scale).toContain("unidades");
  });

  it("regra de três citada sem contexto ensina a decidir direta x inversa", () => {
    const kind = hint.studyHintRuleOfThreeKind(q({
      question: "Numa regra de três, duas grandezas são proporcionais. Como montar a conta?",
      options: ["Somar tudo", "Montar a tabela e multiplicar cruzado", "Dividir por 2", "Ignorar os dados"],
      correctIndex: 1
    }));
    expect(kind.relation).toBe("decidir");
    const text = hint.studyHintRuleOfThreeText(q({
      question: "Numa regra de três, duas grandezas são proporcionais. Como montar a conta?",
      options: ["Somar tudo", "Montar a tabela e multiplicar cruzado", "Dividir por 2", "Ignorar os dados"],
      correctIndex: 1
    }));
    expect(text).toContain("Decida:");
  });

  it("fora de proporção (ou fora de Matemática/Lógico), a dica continua a da Fase 57", () => {
    const sequence = hint.studyHintText(q({
      subject: "Raciocínio Lógico", topic: "Raciocínio Lógico",
      question: "Qual é o próximo número da sequência 2, 5, 8, 11?",
      options: ["12", "13", "14", "15"], correctIndex: 2
    }));
    expect(sequence).not.toContain("regra de 3");
    expect(sequence).toContain("padrão");

    const portuguese = hint.studyHintText(q({
      subject: "PORTUGUÊS", topic: "Crase",
      question: "Ele chegou a 10% do caminho. Qual forma completa corretamente: foi ___ praia?",
      options: ["à", "a", "às", "as"], correctIndex: 0
    }));
    expect(portuguese).not.toContain("regra de 3");
    expect(portuguese).toContain("Crase é a junção");
  });

  it("se a montagem contiver a alternativa correta, a trava cai para a dica genérica", () => {
    const question = q({
      question: "Quanto é 15% de 200?",
      options: ["Multiplique cruzado", "Some tudo", "Divida por 2", "Ignore"],
      correctIndex: 0
    });
    const text = hint.studyHintText(question);
    expect(hint.studyHintNormalizeText(text)).not.toContain("multiplique cruzado");
    expect(hint.studyHintLeaksAnswer(text, question)).toBe(false);
  });

  it("banco inteiro: nenhuma dica vaza gabarito e as de porcentagem ensinam a montagem", () => {
    const fakeWindow = {};
    new Function("window", bankSource)(fakeWindow);
    const questions = fakeWindow.pernambucoQuestionBank.questions;
    let ruleHints = 0;
    for (const item of questions) {
      const question = { ...item, correctIndex: item.answer };
      const text = hint.studyHintText(question);
      expect(text.length).toBeGreaterThan(20);
      expect(hint.studyHintLeaksAnswer(text, question)).toBe(false);
      if (text.includes("montar a regra de 3")) ruleHints += 1;
    }
    // O banco tem centenas de questões de porcentagem em Matemática/Lógico.
    expect(ruleHints).toBeGreaterThan(100);
  });

  it("a caixa da dica preserva as linhas da tabelinha (pre-line)", () => {
    expect(styles).toMatch(/\.study-hint-note \{[^}]*white-space: pre-line/);
  });

  it("cache do service worker foi atualizado para a fase", () => {
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v44"');
  });
});

describe("Fase 61 — aula curta Regra de 3 no Aprender", () => {
  it("existe em Matemática, 5 slides, analogia no slide 2 e exemplo resolvido", () => {
    const fakeWindow = {};
    const lessons = new Function("window", `${lessonsSource}; return window.studyLessons;`)(fakeWindow);
    const lesson = lessons.find((item) => item.title === "Regra de 3");
    expect(lesson).toBeTruthy();
    expect(lesson.subject).toBe("Matemática");
    expect(lesson.slides).toHaveLength(5);
    expect(lesson.slides[1].analogy.trim().length).toBeGreaterThan(0);
    const all = lesson.slides.map((slide) => slide.text).join(" ");
    expect(all).toContain("Multiplique cruzado");
    expect(all).toContain("inversa");
    for (const slide of lesson.slides) expect(slide.text.length).toBeLessThanOrEqual(280);
  });
});
