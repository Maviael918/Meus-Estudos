// Fase 81 (decisão dele em 2026-12-18): canetada com efeito
// retroativo sobre a sentença ativa da lei. Encerra a sentença como
// anistia retroativa, sem apagar histórico; multa de horas deixa de
// ser devida. Ouro: sem votação, recurso só depois de 30 dias.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const categories = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
expect(categories).toBeTruthy();
const gravidade = app.match(/const TRIBUNAL_GRAVIDADE_LABELS = \{[^}]*\};/)?.[0] || "const TRIBUNAL_GRAVIDADE_LABELS = {};";

const t = new Function(
  categories + ";" + gravidade + ";" +
  ["tribunalFormatDate", "tribunalIsValidDate", "tribunalLawNumberLabel",
   "tribunalUid", "tribunalDecreeCategory", "tribunalDecreeCategoryLabel",
   "tribunalDecreeVigorBadge", "tribunalDecreeAppealDate",
   "tribunalPresidentDecreeOpen", "tribunalDecreeAppealAvailable",
   "tribunalDecreeStatusLine", "tribunalLawSnapshot",
   "tribunalPresidentDecreeLines", "tribunalPresidentRetroactiveDecree",
   "tribunalCondenacaoStatus", "tribunalCondenacaoLine",
   "tribunalActiveCondenacoes", "tribunalSentencaPagamentos",
   "tribunalSentencaProgresso", "tribunalRegistrarPagamentoHoras"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalPresidentRetroactiveDecree, tribunalCondenacaoStatus, tribunalCondenacaoLine, tribunalActiveCondenacoes, tribunalSentencaProgresso, tribunalRegistrarPagamentoHoras, tribunalDecreeStatusLine, tribunalDecreeVigorBadge, tribunalPresidentDecreeLines };"
)();

const lei = (extra = {}) => ({
  id: "lei-alcool-zero-1ano", number: 1, title: "Lei do álcool zero", status: "ativa",
  text: "Art. 1º — Nenhuma bebida.", descricao: "Sem bebida.", validade: "1 ano",
  punicao: "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.",
  quotaDosesPerMonth: null,
  articles: [
    { number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 mês" },
    { number: 2, text: "Bebida controlada: uma taça em data especial, dentro da cota e no nível 1, sem utilizar veículo, pelo risco — dirigir depois é crime." },
    { number: 3, text: "Antes da taça, assistir a vídeo sobre bebidas e riscos de pelo menos 5 minutos e registrar; só depois disso a taça está liberada." },
    { number: 4, text: "Passou do controle ou da cota, ou pegou veículo: crime, com sentença na hora, sem julgamento." }
  ],
  pendingChange: null, reviewRequests: [],
  presidentDecrees: [{
    id: "canetada-ouro-bebida-controlada-2026-12-17", category: "ouro",
    status: "valendo-sem-votacao", effectiveDate: "2026-12-17",
    appealAvailableDate: "2027-01-16", reason: "Bebida controlada."
  }],
  extinctionRequests: [], history: [],
  ...extra
});
const caso = (extra = {}) => ({
  id: "caso-1", description: "Acusação — Lei do álcool zero",
  condenacao: {
    lawId: "lei-alcool-zero-1ano", lawTitle: "Lei do álcool zero", lawNumber: 1,
    punicao: "Pena de 1 a 6 meses sem beber.", gravidade: "leve", nivel: 1,
    penaMeses: 1, multaHoras: 5, penaTexto: "Pena de 1 mês sem beber, com multa de 5 horas alternadas.",
    fundamentacao: "Cay descumpriu a Lei nº 001.", pronunciadaEm: "2026-12-17",
    inicio: "2026-12-17", fimPrevisto: "2027-01-17", cumpridaEm: "", anuladaEm: "",
    pagamentosHoras: [], origem: "", recursoAdvogado: null
  },
  ...extra
});
const motivo = "A canetada deveria ter efeito retroativo: a regra de ouro da bebida controlada deveria alcançar a sentença já pronunciada.";

describe("Fase 81 — canetada retroativa encerra a sentença", () => {
  it("ouro retroativo: registra canetada, encerra sentença e multa, sem apagar histórico", () => {
    const result = t.tribunalPresidentRetroactiveDecree(
      lei(), [caso()], motivo, new Date("2026-12-18T16:53:44Z"), "2026-12-18", "ouro");
    expect(result.ok).toBe(true);
    expect(result.decree.category).toBe("ouro");
    expect(result.decree.retroactive).toBe(true);
    expect(result.decree.status).toBe("valendo-sem-votacao");
    expect(result.decree.effectiveDate).toBe("2026-12-18");
    expect(result.decree.appealAvailableDate).toBe("2027-01-17");
    expect(result.decree.reason).toContain("efeito retroativo");
    // Selo ouro + verde EM VIGOR e linha com efeito e recurso.
    expect(t.tribunalDecreeVigorBadge(result.decree)).toEqual({ key: "em-vigor", label: "✅ EM VIGOR" });
    const line = t.tribunalDecreeStatusLine(result.decree, "2026-12-18");
    expect(line).toContain("🥇 Canetada de ouro");
    expect(line).toContain("Efeito retroativo");
    expect(line).toContain("17/01/2027");
    expect(t.tribunalPresidentDecreeLines(result.decree).join(" ")).toContain("anistia retroativa");
    // Artigos da bebida controlada intactos; lei não muda de texto.
    expect(result.law.articles).toHaveLength(4);
    expect(result.law.articles[1].text).toContain("Bebida controlada");
    expect(result.law.presidentDecrees).toHaveLength(2);
    // Sentença encerrada, não ativa, histórico preservado.
    const condenacao = result.cases[0].condenacao;
    expect(condenacao.encerradaRetroativaEm).toBe("2026-12-18");
    expect(condenacao.anistiaRetroativa.decreeId).toBe(result.decree.id);
    expect(condenacao.anistiaRetroativa.reason).toContain("efeito retroativo");
    expect(condenacao.penaTexto).toContain("1 mês sem beber");
    expect(condenacao.fimPrevisto).toBe("2027-01-17");
    expect(t.tribunalCondenacaoStatus(condenacao, "2026-12-18")).toBe("encerrada-retroativa");
    expect(t.tribunalActiveCondenacoes(result.cases, "2026-12-18")).toHaveLength(0);
    expect(t.tribunalCondenacaoLine(condenacao, "2026-12-18")).toContain("encerrada por canetada retroativa");
    // Multa de horas não é mais devida e não aceita pagamento.
    const progresso = t.tribunalSentencaProgresso(condenacao, "2026-12-18");
    expect(progresso.horasRestantes).toBe(0);
    expect(progresso.status).toBe("encerrada-retroativa");
    expect(t.tribunalRegistrarPagamentoHoras(result.cases[0], 1, "2026-12-18").ok).toBe(false);
  });

  it("sem sentença ativa da lei, não abre canetada retroativa", () => {
    const semSentenca = t.tribunalPresidentRetroactiveDecree(lei(), [], motivo, new Date(), "2026-12-18", "ouro");
    expect(semSentenca.ok).toBe(false);
    expect(semSentenca.error).toBe("sem-sentenca-ativa");
    const outraLei = caso();
    outraLei.condenacao = { ...outraLei.condenacao, lawId: "outra-lei" };
    expect(t.tribunalPresidentRetroactiveDecree(lei(), [outraLei], motivo, new Date(), "2026-12-18", "ouro").ok).toBe(false);
    expect(t.tribunalPresidentRetroactiveDecree(lei(), [caso()], "  ", new Date(), "2026-12-18", "ouro").error).toBe("motivo-vazio");
  });

  it("bronze retroativo passa por votação; sentença encerra na hora", () => {
    const result = t.tribunalPresidentRetroactiveDecree(lei(), [caso()], motivo, new Date("2026-12-18T16:53:44Z"), "2026-12-18", "bronze");
    expect(result.ok).toBe(true);
    expect(result.decree.status).toBe("aguardando-revisao");
    expect(t.tribunalCondenacaoStatus(result.cases[0].condenacao, "2026-12-18")).toBe("encerrada-retroativa");
  });

  it("pauta e página da lei mostram todas as canetadas de ouro valendo", () => {
    expect(app).toContain("for (const waiting of (Array.isArray(law.presidentDecrees)");
    expect(app).toContain("efeito retroativo: sentença ativa encerrada por anistia retroativa");
    expect(app).toContain("for (const waitingDecree of (Array.isArray(law.presidentDecrees)");
  });

  it("sync preserva campos retroativos e derrubada reabre a sentença", () => {
    expect(app).toContain("retroactive: entry.retroactive === true");
    expect(app).toContain("retroactiveSentenceCaseIds:");
    expect(app).toContain("encerradaRetroativaEm: isDate(item.condenacao.encerradaRetroativaEm)");
    expect(app).toContain("anistiaRetroativa:");
    expect(app).toContain("derrubadasRetroativas");
    expect(app).toContain("👑 Sentença encerrada por canetada retroativa");
  });

  it("cache v63", () => {
    expect(sw).toContain("meus-estudos-v75");
  });
});
