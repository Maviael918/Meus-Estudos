// Fase 36 — mais questões de Português, Informática e Administração
// Pública, sem repetição: o banco gerado antigo só cobria 6 matérias
// (modelos numéricos), então Português tinha 4 questões, Informática 9
// e Administração Pública 8. Esta fase gera 300 questões novas por
// matéria (+900, banco de 3.026 para 3.926) a partir de bancos de itens
// reais — 6 bancos de 25 itens por matéria, dois tipos por banco
// (pergunta direta e reversa/correção), 12 tipos × 25 = 300.
//
// A correção de cada questão é verificada aqui de duas formas:
//  - estrutural: 4 opções distintas, resposta entre 0 e 3, textos e
//    explicação não vazios, sem texto de questão duplicado na matéria;
//  - por consistência cruzada: os dois tipos de cada banco perguntam a
//    mesma coisa de dois jeitos (ex.: "O que é X?" e "Qual termo é
//    essa definição?"), e a resposta certa dos dois tem que concordar.
//    Isso verifica programaticamente que a opção marcada como certa é
//    de fato a certa segundo os dados do modelo, em todos os 36 tipos.
//    A correção semântica dos itens (ex.: "veloz" ser sinônimo de
//    "rápido") foi revisada na escrita dos bancos; aqui há ainda
//    verificações literais de fatos conhecidos (crase, ortografia,
//    PROCV, SMTP/IMAP, princípios LIMPE).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const bankSource = readFileSync(new URL("../pernambuco-question-bank.js", import.meta.url), "utf8");

function loadBank() {
  const run = new Function("window", `${bankSource}; return window.pernambucoQuestionBank;`);
  return run({});
}

function upper(subject) {
  return subject.toLocaleUpperCase("pt-BR");
}

// As 900 novas são as últimas do banco: 26 autorais + 3.000 geradas
// numéricas + 900 novas (Fase 36), nessa ordem.
const OLD_COUNT = 3026;
const NEW_COUNT = 900;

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

function newQuestions(bank) {
  const news = bank.questions.slice(OLD_COUNT);
  expect(news).toHaveLength(NEW_COUNT);
  return news;
}

function byTopic(news, subject, topic) {
  return news.filter(
    (item) => upper(item.subject) === subject && item.topic === topic
  );
}

describe("Fase 36 — contagem do banco", () => {
  it("o banco vai de 3.026 para 3.926 questões, com 300 novas por matéria", () => {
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

  it("nenhuma das 3.026 questões antigas muda: as outras 6 matérias mantêm as contagens", () => {
    const bank = loadBank();
    const counts = {};
    for (const question of bank.questions) {
      const subject = upper(question.subject);
      counts[subject] = (counts[subject] || 0) + 1;
    }
    expect(counts["RACIOCÍNIO LÓGICO"]).toBe(900);
    expect(counts["GESTÃO DE MATERIAIS"]).toBe(601);
    expect(counts["MATEMÁTICA"]).toBe(600);
    expect(counts["ADMINISTRAÇÃO GERAL"]).toBe(300);
    expect(counts["ARQUIVOLOGIA"]).toBe(301);
    expect(counts["GESTÃO DE PESSOAS"]).toBe(303);
    // A primeira questão gerada antiga continua a mesma (não reordenada).
    expect(bank.questions[26].question).toContain("Um setor concluiu 25% de 52 solicitações.");
    expect(bank.questions[26].answer).toBe(bank.questions[26].options.indexOf("13"));
  });

  it("as novas são 900, 300 por matéria, 12 tipos × 25 por matéria", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    for (const subject of ["PORTUGUÊS", "INFORMÁTICA", "ADMINISTRAÇÃO PÚBLICA"]) {
      const mine = news.filter((item) => upper(item.subject) === subject);
      expect(mine).toHaveLength(300);
      const topics = new Set(mine.map((item) => item.topic));
      expect(topics.size).toBe(6);
      for (const topic of topics) {
        expect(mine.filter((item) => item.topic === topic)).toHaveLength(50);
      }
    }
  });
});

describe("Fase 36 — validade de todas as 900 novas", () => {
  it("4 opções distintas, resposta entre 0 e 3, textos e explicação não vazios", () => {
    const bank = loadBank();
    for (const question of newQuestions(bank)) {
      expect(Array.isArray(question.options)).toBe(true);
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      for (const option of question.options) {
        expect(typeof option).toBe("string");
        expect(option.trim().length).toBeGreaterThan(0);
      }
      expect(Number.isInteger(question.answer)).toBe(true);
      expect(question.answer).toBeGreaterThanOrEqual(0);
      expect(question.answer).toBeLessThanOrEqual(3);
      expect(question.question.trim().length).toBeGreaterThan(0);
      expect(question.explanation.trim().length).toBeGreaterThan(0);
      expect(["Básica", "Intermediária"]).toContain(question.difficulty);
      expect(question.sourceKey).toBe("practice");
    }
  });

  it("nenhum texto de questão duplicado dentro da mesma matéria", () => {
    const bank = loadBank();
    for (const subject of ["PORTUGUÊS", "INFORMÁTICA", "ADMINISTRAÇÃO PÚBLICA"]) {
      const pool = bank.questions.filter((item) => upper(item.subject) === subject);
      const seen = new Set();
      for (const question of pool) {
        const key = question.question.replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
  });

  it("nenhuma grafia errada coincide com a grafia certa de outra palavra do banco", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const ortografia = news.filter((item) => item.topic === "Ortografia e acentuação");
    // Só o tipo direto (25) tem a grafia certa como resposta; o tipo
    // reverso tem uma grafia errada como resposta. As erradas do tipo
    // direto não podem ser a grafia certa de outra palavra.
    const direct = ortografia.filter((item) => item.question.startsWith("Qual é a grafia correta"));
    expect(direct).toHaveLength(25);
    const correct = new Set(direct.map((item) => item.options[item.answer]));
    for (const question of direct) {
      for (const option of question.options) {
        if (option !== question.options[question.answer]) {
          expect(correct.has(option)).toBe(false);
        }
      }
    }
  });
});

describe("Fase 36 — ciclo completo sem repetição (Fase 35 + novos pools)", () => {
  it("o passo 7919 é coprimo com os novos tamanhos 304, 309 e 308", () => {
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    expect(gcd(7919, 304)).toBe(1);
    expect(gcd(7919, 309)).toBe(1);
    expect(gcd(7919, 308)).toBe(1);
  });

  it("o sorteio sem filtro percorre o pool inteiro de cada matéria nova sem repetir", () => {
    const bank = loadBank();
    // Ordem alfabética das matérias (a mesma de allSubjects): índice 1
    // é Administração Pública, 5 é Informática, 7 é Português.
    const cases = [
      ["ADMINISTRAÇÃO PÚBLICA", 1, 308],
      ["INFORMÁTICA", 5, 309],
      ["PORTUGUÊS", 7, 304]
    ];
    for (const [subject, index, poolSize] of cases) {
      const ids = new Set();
      for (let visit = 0; visit < poolSize; visit += 1) {
        const question = bank.nextQuestion(index + visit * 9);
        expect(upper(question.subject)).toBe(subject);
        expect(question.poolSize).toBe(poolSize);
        ids.add(question.id);
      }
      expect(ids.size).toBe(poolSize);
    }
  });

  it("o sorteio igual continua: 90 sorteios sem filtro dão 10 por matéria", () => {
    const bank = loadBank();
    const counts = {};
    for (let cursor = 0; cursor < 90; cursor += 1) {
      const subject = upper(bank.nextQuestion(cursor).subject);
      counts[subject] = (counts[subject] || 0) + 1;
    }
    expect(Object.keys(counts)).toHaveLength(9);
    for (const count of Object.values(counts)) expect(count).toBe(10);
  });
});

describe("Fase 36 — consistência cruzada: os dois tipos concordam", () => {
  it("crase, concordâncias e regência: a frase certa do preencher é a mesma do corrigir", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    for (const topic of ["Crase", "Concordância verbal", "Concordância nominal", "Regência verbal"]) {
      const group = byTopic(news, "PORTUGUÊS", topic);
      expect(group).toHaveLength(50);
      const fill = group.filter((item) => item.question.includes("___"));
      const fix = group.filter((item) => item.question.includes("está incorreta"));
      expect(fill).toHaveLength(25);
      expect(fix).toHaveLength(25);
      const correctFill = new Set(
        fill.map((item) =>
          item.question
            .replace(" Qual forma completa corretamente a frase?", "")
            .replace("___", item.options[item.answer])
        )
      );
      const correctFix = new Set(fix.map((item) => item.options[item.answer]));
      expect([...correctFill].sort()).toEqual([...correctFix].sort());
    }
  });

  it("ortografia: a forma certa citada na reversa é a resposta da direta, para a mesma definição", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const group = byTopic(news, "PORTUGUÊS", "Ortografia e acentuação");
    const direct = group.filter((item) => item.question.startsWith("Qual é a grafia correta"));
    const reverse = group.filter((item) => item.question.startsWith("Qual das palavras abaixo deveria significar"));
    expect(direct).toHaveLength(25);
    expect(reverse).toHaveLength(25);
    const byDefinition = new Map();
    for (const item of direct) {
      const definition = item.question.match(/significa "([^"]+)"/)[1];
      byDefinition.set(definition, item.options[item.answer]);
    }
    for (const item of reverse) {
      const definition = item.question.match(/significar "([^"]+)"/)[1];
      expect(byDefinition.has(definition)).toBe(true);
      expect(item.explanation).toContain(`A forma correta é "${byDefinition.get(definition)}".`);
      expect(item.options[item.answer]).not.toBe(byDefinition.get(definition));
    }
  });

  it("sinônimos e antônimos: os dois tipos usam a mesma palavra e respostas distintas", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const group = byTopic(news, "PORTUGUÊS", "Sinônimos e antônimos");
    const synonyms = group.filter((item) => item.question.startsWith("Qual é um sinônimo"));
    const antonyms = group.filter((item) => item.question.startsWith("Qual é um antônimo"));
    expect(synonyms).toHaveLength(25);
    expect(antonyms).toHaveLength(25);
    const wordsSyn = new Set(synonyms.map((item) => item.question.match(/de "([^"]+)"/)[1]));
    const wordsAnt = new Set(antonyms.map((item) => item.question.match(/de "([^"]+)"/)[1]));
    expect([...wordsSyn].sort()).toEqual([...wordsAnt].sort());
    for (const word of wordsSyn) {
      const syn = synonyms.find((item) => item.question.includes(`"${word}"`));
      const ant = antonyms.find((item) => item.question.includes(`"${word}"`));
      expect(syn.options[syn.answer]).not.toBe(ant.options[ant.answer]);
    }
  });

  it("atalhos: a função da direta é a ação da reversa, e o atalho confere", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const group = byTopic(news, "INFORMÁTICA", "Atalhos de teclado");
    const byFunction = group.filter((item) => item.question.startsWith("Qual é a função do atalho"));
    const byShortcut = group.filter((item) => item.question.startsWith("Qual atalho executa"));
    expect(byFunction).toHaveLength(25);
    expect(byShortcut).toHaveLength(25);
    for (const item of byFunction) {
      const shortcut = item.question.match(/atalho "([^"]+)"/)[1];
      const func = item.options[item.answer];
      const reverse = byShortcut.find((other) => other.question.includes(`"${func}"`));
      expect(reverse).toBeTruthy();
      expect(reverse.options[reverse.answer]).toBe(shortcut);
    }
  });

  it("segurança: a conduta certa é a mesma nas duas perguntas sobre o mesmo cenário", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const group = byTopic(news, "INFORMÁTICA", "Segurança da informação");
    const direct = group.filter((item) => item.question.endsWith("Qual é a conduta mais adequada?"));
    const reverse = group.filter((item) => item.question.startsWith("Na situação:"));
    expect(direct).toHaveLength(25);
    expect(reverse).toHaveLength(25);
    for (const item of direct) {
      const scenario = item.question.replace(" Qual é a conduta mais adequada?", "");
      const other = reverse.find((candidate) => candidate.question.includes(`"${scenario}"`));
      expect(other).toBeTruthy();
      expect(other.options[other.answer]).toBe(item.options[item.answer]);
    }
  });

  it("termo e definição: a definição da direta é a pergunta da reversa, e o termo confere", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const cases = [
      ["INFORMÁTICA", "Planilhas e editores de texto"],
      ["INFORMÁTICA", "Internet e e-mail"],
      ["INFORMÁTICA", "Sistemas operacionais e nuvem"],
      ["ADMINISTRAÇÃO PÚBLICA", "Licitações e contratos"],
      ["ADMINISTRAÇÃO PÚBLICA", "Atos administrativos"],
      ["ADMINISTRAÇÃO PÚBLICA", "Controle e ética"],
      ["ADMINISTRAÇÃO PÚBLICA", "Organização administrativa"],
      ["ADMINISTRAÇÃO PÚBLICA", "Servidores públicos"]
    ];
    for (const [subject, topic] of cases) {
      const group = byTopic(news, subject, topic);
      expect(group).toHaveLength(50);
      const byDefinition = group.filter((item) => item.question.startsWith("O que é") || item.question.startsWith("O que faz"));
      const byTerm = group.filter((item) => item.question.startsWith("Qual termo corresponde"));
      expect(byDefinition).toHaveLength(25);
      expect(byTerm).toHaveLength(25);
      for (const item of byDefinition) {
        const term = item.question.match(/"([^"]+)"/)[1];
        const definition = item.options[item.answer];
        const reverse = byTerm.find((other) => other.question.includes(`"${definition}"`));
        expect(reverse).toBeTruthy();
        expect(reverse.options[reverse.answer]).toBe(term);
      }
    }
  });

  it("hardware: a classificação e a função do mesmo dispositivo concordam", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const group = byTopic(news, "INFORMÁTICA", "Hardware");
    const classify = group.filter((item) => item.question.includes("é classificado como dispositivo de:"));
    const byFunction = group.filter((item) => item.question.startsWith("Qual é a função do dispositivo"));
    expect(classify).toHaveLength(25);
    expect(byFunction).toHaveLength(25);
    for (const item of classify) {
      const device = item.question.match(/dispositivo "([^"]+)"/)[1];
      const other = byFunction.find((candidate) => candidate.question.includes(`"${device}"`));
      expect(other).toBeTruthy();
      expect(other.explanation).toBe(item.explanation);
      expect(item.explanation).toContain(item.options[item.answer].toLocaleLowerCase("pt-BR"));
    }
  });

  it("princípios: o princípio da situação é o mesmo nas duas perguntas", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const group = byTopic(news, "ADMINISTRAÇÃO PÚBLICA", "Princípios da Administração Pública");
    const direct = group.filter((item) => item.question.includes("afronta principalmente qual princípio"));
    const reverse = group.filter((item) => item.question.includes("qual princípio foi afrontado"));
    expect(direct).toHaveLength(25);
    expect(reverse).toHaveLength(25);
    for (const item of direct) {
      const situation = item.question.match(/"([^"]+)"/)[1];
      const other = reverse.find((candidate) => candidate.question.includes(`"${situation}"`));
      expect(other).toBeTruthy();
      expect(other.options[other.answer].startsWith(`${item.options[item.answer]}:`)).toBe(true);
    }
  });
});

describe("Fase 36 — fatos conhecidos conferidos literalmente", () => {
  it("ortografia: 'saúde' com circunflexo é a certa; 'ideia' e 'voo' sem acento são as certas", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const direct = news.filter(
      (item) => item.topic === "Ortografia e acentuação" && item.question.startsWith("Qual é a grafia correta")
    );
    const byDefinition = new Map(
      direct.map((item) => [item.question.match(/significa "([^"]+)"/)[1], item.options[item.answer]])
    );
    expect(byDefinition.get("o estado de bem-estar físico e mental")).toBe("saûde");
    expect(byDefinition.get("o pensamento ou plano na mente")).toBe("ideia");
    expect(byDefinition.get("o deslocamento da aeronave no ar")).toBe("voo");
    expect(byDefinition.get("a reunião de um grupo para deliberar")).toBe("assembleia");
    expect(byDefinition.get("o que foge à regra geral")).toBe("exceção");
  });

  it("sinônimos conhecidos: 'veloz' é sinônimo de 'rápido', 'alegre' de 'feliz'", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const synonyms = news.filter(
      (item) => item.topic === "Sinônimos e antônimos" && item.question.startsWith("Qual é um sinônimo")
    );
    const byWord = new Map(
      synonyms.map((item) => [item.question.match(/de "([^"]+)"/)[1], item.options[item.answer]])
    );
    expect(byWord.get("rápido")).toBe("veloz");
    expect(byWord.get("feliz")).toBe("alegre");
    expect(byWord.get("difícil")).toBe("árduo");
    expect(byWord.get("honesto")).toBe("íntegro");
  });

  it("informática: PROCV busca na primeira coluna, SMTP envia e IMAP sincroniza", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const byTerm = new Map(
      news
        .filter((item) => item.question.startsWith("O que faz") || item.question.startsWith("O que é"))
        .map((item) => [item.question.match(/"([^"]+)"/)[1], item.options[item.answer]])
    );
    expect(byTerm.get("PROCV")).toContain("primeira coluna");
    expect(byTerm.get("SMTP")).toContain("envio de e-mails");
    expect(byTerm.get("IMAP")).toContain("sincronizadas");
    expect(byTerm.get("POP3")).toContain("baixa as mensagens");
    expect(byTerm.get("HTTPS")).toContain("criptografia");
  });

  it("administração pública: os 5 princípios LIMPE aparecem, e anulação difere de revogação", () => {
    const bank = loadBank();
    const news = newQuestions(bank);
    const principles = news.filter(
      (item) => item.topic === "Princípios da Administração Pública" && item.question.includes("afronta principalmente")
    );
    const seen = new Set(principles.map((item) => item.options[item.answer]));
    expect([...seen].sort()).toEqual(
      ["Eficiência", "Impessoalidade", "Legalidade", "Moralidade", "Publicidade"].sort()
    );
    const byTerm = new Map(
      news
        .filter((item) => item.question.startsWith("O que é"))
        .map((item) => [item.question.match(/"([^"]+)"/)[1], item.options[item.answer]])
    );
    expect(byTerm.get("Anulação")).toContain("ilegal");
    expect(byTerm.get("Revogação")).toContain("conveniência");
    expect(byTerm.get("Dispensa de licitação")).toContain("permite contratar sem licitação");
    expect(byTerm.get("Estabilidade")).toContain("três anos");
  });

  it("a referência 'practice' existe e as questões geradas passam a trazê-la", () => {
    const bank = loadBank();
    // A referência só existe no retorno de nextQuestion, não no objeto
    // guardado no banco: cursor 6 cai em Matemática (gerada, practice).
    const generated = bank.nextQuestion(6);
    expect(generated.reference).toBeTruthy();
    expect(generated.reference.board).toBe("Meus Estudos");
    expect(generated.reference.url).toBeTruthy();
    // Uma questão autoral (sourceKey "camocim") continua com referência.
    // As autorais de Português são todas "pombal"; as "camocim" estão
    // em Informática, por isso a busca usa esse filtro.
    let authored;
    for (let cursor = 0; cursor < 400 && !authored; cursor += 1) {
      const candidate = bank.nextQuestion(cursor, "Informática");
      if (candidate.sourceKey === "camocim") authored = candidate;
    }
    expect(authored).toBeTruthy();
    expect(authored.reference?.url).toBeTruthy();
  });
});
