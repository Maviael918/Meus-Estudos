// Fase 72 (pedido dele em 2026-12-17): "Consultar meu advogado" —
// ele pergunta se pode beber uma taça / se está liberado da limpeza
// e o Advogado pega o que diz a lei e explica, na hora, sem inventar
// regra que não está escrita.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const t = new Function(
  decreeCategoriesSource + ";" +
  "const TRIBUNAL_NEW_LAW_MIN_DAYS = 20;" +
  ["tribunalLawNumberLabel", "tribunalFormatDate", "tribunalIsValidDate",
   "tribunalLawReviewOpen", "tribunalPresidentDecreeOpen", "tribunalFormatDate", "tribunalIsValidDate", "tribunalDecreeCategory", "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate", "tribunalPresidentDecreeWaitingAppeal", "tribunalDecreeAppealAvailable", "tribunalDecreeStatusLine", "tribunalAdvogadoDecreeNote",
   "tribunalLawExtinctionOpen", "tribunalVisibleLaws",
   "tribunalLawCreatedDate", "tribunalNewLawGate",
   "tribunalCondenacaoStatus", "tribunalActiveCondenacoes",
   "tribunalSentencaPagamentos", "tribunalSentencaProgresso",
   "tribunalAdvogadoNormalize", "tribunalAdvogadoLawText",
   "tribunalAdvogadoCiteArticles", "tribunalAdvogadoLawSummary",
   "tribunalAdvogadoConsultar", "tribunalAdvogadoConsultasSorted",
   "tribunalAdvogadoConsultaAdd", "tribunalAdvogadoConsultaDelete"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalAdvogadoConsultar, tribunalAdvogadoConsultasSorted, tribunalAdvogadoConsultaAdd, tribunalAdvogadoConsultaDelete };"
)();

const HOJE = "2026-12-17";
const leiSeca = {
  id: "lei-1", number: 1, title: "Lei do álcool zero", status: "ativa",
  descricao: "Nenhuma bebida alcoólica, nem para degustar — valem as cotas e a exceção da família escritas nos artigos.",
  validade: "De 07/12/2026 a 07/12/2027 (1 ano).",
  punicao: "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.",
  quotaDosesPerMonth: 1, pendingChange: null, reviewRequests: [],
  presidentDecrees: [], extinctionRequests: [],
  approval: { proposedAt: "2026-12-07T12:00:00Z", votes: {} },
  articles: [
    { number: 6, text: "Cota mensal: no máximo 1 vinho por mês." },
    { number: 7, text: "Por dia: uma taça no dia." },
    { number: 8, text: "Tempo de festa: qualquer bebida é proibida — zero." },
    { number: 9, text: "Encontro com família: no máximo 2 taças em 2 horas, uma por hora." },
    { number: 10, text: "Nível 1 (permitido): leve, consciente e com controle, dentro da cota da lei." },
    { number: 11, text: "Nível 2 (risco): sinal de parar." }
  ]
};
const leiOrganizacao = {
  id: "lei-2", number: 2, title: "Desorganização", status: "ativa",
  descricao: "Organizar a casa e a aparência pessoal pelo menos uma vez por semana.",
  validade: "Enquanto estiver em vigor.", punicao: "Multa em horas alternadas.",
  pendingChange: null, reviewRequests: [], presidentDecrees: [], extinctionRequests: [],
  approval: { proposedAt: "2026-12-11T12:00:00Z", votes: {} },
  articles: [{ number: 1, text: "Organizar a casa pelo menos uma vez por semana." }]
};
const data = (extra = {}) => ({ laws: [leiSeca, leiOrganizacao], cases: [], ...extra });

describe("Fase 72 — Consultar meu advogado", () => {
  it("taça: responde pela cota e artigos reais da Lei Seca", () => {
    const r = t.tribunalAdvogadoConsultar(data(), { question: "Posso beber uma taça?" }, HOJE);
    expect(r.recognized).toBe(true);
    expect(r.lawId).toBe("lei-1");
    expect(r.answer).toContain("Art. 6º");
    expect(r.answer).toContain("1 vinho por mês");
    expect(r.answer).toContain("uma taça no dia");
    expect(r.answer).toContain("festa");
    expect(r.answer).toContain("2 taças em 2 horas");
    expect(r.answer).toContain("nível 1");
  });
  it("taça com sentença ativa da Lei Seca: não libera e mostra o que falta pagar", () => {
    const cases = [{ id: "caso-1", condenacao: {
      lawId: "lei-1", lawNumber: 1, lawTitle: "Lei do álcool zero",
      penaTexto: "1 mês sem beber e multa de 5 horas alternadas.",
      multaHoras: 5, pagamentosHoras: [{ date: "2026-12-16", horas: 2 }],
      fimPrevisto: "2027-01-17", pronunciadaEm: "2026-12-17", cumpridaEm: ""
    } }];
    const r = t.tribunalAdvogadoConsultar(data({ cases }), { question: "Posso beber uma taça?" }, HOJE);
    expect(r.answer).toContain("agora não");
    expect(r.answer).toContain("cumprindo sentença");
    expect(r.answer).toContain("Faltam pagar 3 de 5 horas");
  });
  it("limpeza: responde pela Lei 002, sem liberação automática", () => {
    const r = t.tribunalAdvogadoConsultar(data(), { question: "Estou liberado de fazer a limpeza?" }, HOJE);
    expect(r.recognized).toBe(true);
    expect(r.lawId).toBe("lei-2");
    expect(r.answer).toContain("não está liberado automaticamente");
    expect(r.answer).toContain("pelo menos uma vez por semana");
    expect(r.answer).toContain("canetada do Presidente");
  });
  it("sentença: sem nenhuma ativa, diz que não deve nada", () => {
    const r = t.tribunalAdvogadoConsultar(data(), { question: "Estou cumprindo sentença?" }, HOJE);
    expect(r.answer).toContain("nenhuma sentença ativa");
    expect(r.answer).toContain("não está cumprindo pena");
  });
  it("nova lei: explica a trava dos 20 dias", () => {
    const r = t.tribunalAdvogadoConsultar(data(), { question: "Posso criar lei nova?" }, HOJE);
    expect(r.answer).toContain("ainda não pode criar lei nova");
    expect(r.answer).toContain("20 dias");
    expect(r.answer).toContain("bagunçar a mente");
  });
  it("lei escolhida: explica artigos, descrição, validade e punição", () => {
    const r = t.tribunalAdvogadoConsultar(data(), { question: "O que diz esta lei?", lawId: "lei-2" }, HOJE);
    expect(r.lawLabel).toContain("Desorganização");
    expect(r.answer).toContain("Art. 1º");
    expect(r.answer).toContain("Validade:");
    expect(r.answer).toContain("Punição escrita:");
  });
  it("pergunta sem previsão: honesto, sem inventar, manda perguntar à Malaca", () => {
    const r = t.tribunalAdvogadoConsultar(data(), { question: "Posso viajar para a praia no feriado?" }, HOJE);
    expect(r.recognized).toBe(false);
    expect(r.answer).toContain("não vou inventar lei");
    expect(r.answer).toContain("Pergunte à Malaca no chat");
    expect(r.answer).toContain("ficou salva no histórico");
  });
  it("histórico salva, ordena e apaga consulta", () => {
    const a = t.tribunalAdvogadoConsultaAdd([], { question: "Posso beber uma taça?", answer: "Dentro da cota.", lawId: "lei-1", lawLabel: "Lei nº 001" }, new Date("2026-12-17T12:00:00Z"));
    expect(a.ok).toBe(true);
    const b = t.tribunalAdvogadoConsultaAdd(a.consultations, { question: "E a limpeza?", answer: "Vale a Lei 002." }, new Date("2026-12-17T13:00:00Z"));
    expect(t.tribunalAdvogadoConsultasSorted(b.consultations).map((c) => c.question))
      .toEqual(["E a limpeza?", "Posso beber uma taça?"]);
    expect(t.tribunalAdvogadoConsultaDelete(b.consultations, a.consultation.id)).toHaveLength(1);
    expect(t.tribunalAdvogadoConsultaAdd([], { question: "", answer: "" }).ok).toBe(false);
  });
  it("tela própria com exemplos tocáveis, escolha de lei e histórico paginado", () => {
    expect(html).toContain("🧑‍⚖️ Consultar meu advogado");
    expect(html).toContain('id="tribunal-lawyer-form"');
    expect(html).toContain('id="tribunal-lawyer-law"');
    expect(html).toContain("Posso beber uma taça?");
    expect(html).toContain("Estou liberado de fazer a limpeza/organização?");
    expect(html).toContain("não uma IA nova dentro do site");
    expect(app).toContain('applyListPagination(list, "tribunal-lawyer-history", 3)');
    expect(css).toContain(".tribunal-lawyer-example");
  });
  it("histórico sincroniza via tribunal_sync (normalização preserva)", () => {
    expect(app).toContain("lawyerConsultations: []");
    expect(app).toContain("cleanLawyerConsultations");
    expect(app).toContain("lawyerConsultations: cleanLawyerConsultations");
  });
  it("cache sobe para v55", () => {
    expect(sw).toContain("meus-estudos-v62");
  });
});
