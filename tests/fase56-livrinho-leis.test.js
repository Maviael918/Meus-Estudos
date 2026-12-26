import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const decreeCategoriesSource = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
const tribunal = new Function(
  decreeCategoriesSource + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  extractFunction(app, "tribunalLawStatus") + ";" +
  extractFunction(app, "tribunalLawPowerLabel") + ";" +
  extractFunction(app, "tribunalLawNextPower") + ";" +
  extractFunction(app, "tribunalLawReviewOpen") + ";" +
  extractFunction(app, "tribunalPresidentDecreeOpen") + ";" +
  extractFunction(app, "tribunalFormatDate") + ";" +
  extractFunction(app, "tribunalIsValidDate") + ";" +
  extractFunction(app, "tribunalDecreeCategory") + ";" +
  extractFunction(app, "tribunalDecreeCategoryLabel") + ";" +
  extractFunction(app, "tribunalDecreeAppealDate") + ";" +
  extractFunction(app, "tribunalPresidentDecreeWaitingAppeal") + ";" +
  extractFunction(app, "tribunalDecreeAppealAvailable") + ";" +
  extractFunction(app, "tribunalDecreeStatusLine") + ";" +
  extractFunction(app, "tribunalAdvogadoDecreeNote") + ";" +
  extractFunction(app, "tribunalLawBookBadge") + ";" +
  extractFunction(app, "tribunalLawBookShortLine") + ";" +
  "return { tribunalLawBookBadge, tribunalLawBookShortLine };"
)();
const { tribunalLawBookBadge, tribunalLawBookShortLine } = tribunal;

const TODAY = "2026-12-15";
const baseLaw = {
  id: "lei-2", number: 2, title: "Desorganização", status: "ativa",
  startDate: "2026-12-12", endDate: "2027-12-12",
  descricao: "", validade: "", punicao: "", emManutencao: false,
  pendingChange: null, reviewRequests: [], presidentDecrees: []
};
const law = (overrides = {}) => ({ ...baseLaw, ...overrides });

describe("Fase 56 — livrinho de leis: selos do índice", () => {
  it("lei em vigor, em manutenção, proposta, vencida e futura têm selo próprio", () => {
    expect(tribunalLawBookBadge(law(), TODAY)).toEqual({ key: "ativa", label: "✅ Em vigor" });
    expect(tribunalLawBookBadge(law({ emManutencao: true }), TODAY).key).toBe("manutencao");
    expect(tribunalLawBookBadge(law({ emManutencao: true }), TODAY).label).toContain("Em manutenção");
    expect(tribunalLawBookBadge(law({ status: "proposta" }), TODAY).label).toContain("aguardando os 4 ministros");
    expect(tribunalLawBookBadge(law({ endDate: "2026-12-01" }), TODAY).label).toBe("Vencida");
    expect(tribunalLawBookBadge(law({ startDate: "2027-01-01" }), TODAY).label).toBe("Ainda não começou");
  });

  it("canetada aguardando revisão é o selo principal, mesmo em manutenção", () => {
    const withDecree = law({
      emManutencao: true,
      presidentDecrees: [{ id: "c1", status: "aguardando-revisao", reason: "motivo" }]
    });
    expect(tribunalLawBookBadge(withDecree, TODAY)).toEqual({ key: "canetada", label: "🥉 Canetada de bronze aguardando votação" });
    const decided = law({ presidentDecrees: [{ id: "c1", status: "mantida", reason: "motivo" }] });
    expect(tribunalLawBookBadge(decided, TODAY).key).toBe("ativa");
  });
});

describe("Fase 56 — livrinho de leis: linha curta do índice", () => {
  it("descrição curta aparece; descrição longa é cortada em uma linha", () => {
    expect(tribunalLawBookShortLine(law({ descricao: "Manter tudo no lugar." }), TODAY)).toBe("Manter tudo no lugar.");
    const long = tribunalLawBookShortLine(law({ descricao: "a".repeat(200) }), TODAY);
    expect(long.length).toBeLessThanOrEqual(90);
    expect(long.endsWith("…")).toBe(true);
  });

  it("sem descrição mostra 'sem descrição ainda' — nunca texto inventado", () => {
    expect(tribunalLawBookShortLine(law(), TODAY)).toContain("sem descrição ainda");
  });

  it("proposta mostra o próximo poder a votar; canetada/correção/revisão têm linha própria", () => {
    const proposta = law({ status: "proposta", approval: { votes: { religiao: { decision: "aprovado", reason: "ok", date: "2026-12-14" } } } });
    expect(tribunalLawBookShortLine(proposta, TODAY)).toContain("Próximo a votar: Leon — Ministro da Neurociência");
    const canetada = law({ presidentDecrees: [{ id: "c1", status: "aguardando-revisao", reason: "m" }] });
    expect(tribunalLawBookShortLine(canetada, TODAY)).toContain("a corte vota manter ou derrubar");
    expect(tribunalLawBookShortLine(law({ pendingChange: { reason: "x" } }), TODAY)).toContain("Correção em votação");
    const revisao = law({ reviewRequests: [{ id: "r1", status: "aguardando", reason: "x" }] });
    expect(tribunalLawBookShortLine(revisao, TODAY)).toContain("Revisão em votação");
  });
});

describe("Fase 56 — índice compacto, sem despejar a lei inteira", () => {
  const indexSlice = app.slice(app.indexOf("Índice do livrinho:"), app.indexOf("Página da lei: cabeçalho"));

  it("entrada do índice: número, título, selo, uma linha curta e seta", () => {
    expect(indexSlice).toContain("tribunal-law-book-entry");
    expect(indexSlice).toContain("tribunal-law-book-open");
    expect(indexSlice).toContain("tribunalLawNumberLabel(law.number)");
    expect(indexSlice).toContain("tribunalLawBookBadgeElement(law, today)");
    expect(indexSlice).toContain("tribunalLawBookShortLine(law, today)");
    expect(indexSlice).toContain("tribunalOpenLawId = law.id");
  });

  it("índice não despeja descrição, artigos, votos, punição nem botões de ação", () => {
    expect(indexSlice).not.toContain("tribunalLawVoteBox");
    expect(indexSlice).not.toContain("descricaoLine");
    expect(indexSlice).not.toContain("accusationToggle");
    expect(indexSlice).not.toContain("tribunalPresidentDecreeForm");
    expect(indexSlice).not.toContain("Punição:");
  });

  it("capa do livrinho na página Leis, com instrução de toque", () => {
    expect(page).toContain("📖 Livrinho de leis");
    expect(page).toContain('id="tribunal-law-book-intro"');
    expect(page).toContain("toque numa lei para abrir a página dela");
    expect(page).toContain('id="tribunal-laws-list"');
    expect(page).toContain("＋ Criar nova lei");
  });

  it("índice paginado: 5 entradas compactas por página", () => {
    expect(app).toContain('applyListPagination(byId("tribunal-laws-list"), "tribunal-laws", 5);');
  });
});

describe("Fase 56 — página da lei em seções claras", () => {
  it("seções sempre na mesma ordem: o que diz, descrição/validade/punição, votação, ações, histórico", () => {
    const order = [
      "📜 O que diz a lei",
      "📌 Descrição, validade e punição",
      "🗳️ 🏛️ Votação do Ministério dos 4 Poderes",
      "👆 Ações",
      "🗂️ Histórico desta lei"
    ].map((heading) => app.indexOf(`tribunalLawBookSection("${heading}")`));
    expect(order.every((pos) => pos >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("voltar ao índice é fácil: botão no topo e no fim da página", () => {
    expect(app).toContain("← Voltar ao índice do livrinho");
    expect(app.match(/tribunalLawBookBackButton\(\)/g).length).toBeGreaterThanOrEqual(3);
    expect(app).toContain("tribunalOpenLawId = null");
  });

  it("lei aberta esconde índice/criar lei; lei que sai da lista volta ao índice sozinha", () => {
    expect(app).toContain("if (lawBookOpen) continue;");
    expect(app).toContain("!tribunalVisibleLaws(tribunalData.laws).some((law) => law.id === tribunalOpenLawId)");
    expect(app).toContain('"tribunal-law-create-toggle", "tribunal-law-create-gate", "tribunal-law-drafts"');
  });

  it("validade/punição vazias aparecem como 'não definida ainda', sem inventar", () => {
    expect(app).toContain('Validade: ${validadeText || "não definida ainda."}');
    expect(app).toContain('Punição: ${punicaoText || "não definida ainda."}');
    expect(app).toContain("Descrição: sem descrição ainda.");
  });

  it("artigos um por linha na seção 'O que diz a lei'", () => {
    expect(app).toContain("lawSectionWhat.append(articlesLine)");
    expect(app).not.toContain("articles.length > 1");
  });
});

describe("Fase 56 — tudo que existia continua acessível na página da lei", () => {
  it("ações agrupadas: acusar, canetada, revisão, corrigir, descrição completa, História, manutenção", () => {
    for (const label of [
      "Acusar descumprimento",
      "🖊️ Canetada do Presidente",
      "Pedir revisão",
      "Editar/Corrigir lei",
      "📄 Ver descrição completa",
      "📖 História da bebida",
      "🔧 Concluir manutenção"
    ]) expect(app).toContain(label);
    expect(app).toContain("lawSectionActions.append(accusationToggle, accusationBox)");
    expect(app).toContain("lawSectionActions.append(tribunalPresidentDecreeForm(law, today))");
    expect(app).toContain("lawSectionActions.append(reviewToggle, reviewBox)");
    expect(app).toContain("lawSectionActions.append(editToggle, editBox)");
    expect(app).toContain("lawSectionActions.append(descriptionButton)");
    expect(app).toContain("lawSectionActions.append(maintenanceButton)");
  });

  it("ordem fixa das ações: acusar primeiro, manutenção por último", () => {
    const orderSlice = app.slice(app.indexOf("function tribunalLawBookOrderActions"), app.indexOf("function tribunalPresidentDecreeForm"));
    const positions = [
      ".tribunal-accusation-toggle",
      ".tribunal-president-decree",
      ".tribunal-law-review-toggle",
      ".tribunal-law-edit-toggle",
      ".tribunal-law-modal-toggle",
      ".tribunal-historia-toggle",
      ".tribunal-law-maintenance-toggle"
    ].map((selector) => orderSlice.indexOf(selector));
    expect(positions.every((pos) => pos >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("completar descrição da proposta fica na seção de descrição", () => {
    expect(app).toContain("✏️ Escrever descrição, validade e punição");
    expect(app).toContain("lawSectionDetails.append(completeToggle, completeBox)");
    expect(app).toContain("lawSectionDetails.append(descricaoLine)");
    expect(app).toContain("lawSectionDetails.append(summaryLine)");
  });

  it("histórico reúne canetadas/revisões decididas, correções, acusações e condenações", () => {
    expect(app).toContain("lawSectionHistory.append(decreeHistoryLine)");
    expect(app).toContain("lawSectionHistory.append(reviewHistoryLine)");
    expect(app).toContain("lawSectionHistory.append(historyLine)");
    expect(app).toContain("lawSectionHistory.append(accusationsLine)");
    expect(app).toContain("lawSectionHistory.append(condenacoesLine)");
  });
});

describe("Fase 56 — votação e regras intactas", () => {
  it("as 4 votações moram na seção de votação da página da lei", () => {
    for (const kind of ["criacao", "correcao", "revisao", "canetada"]) {
      expect(app).toContain(`lawSectionVotes.append(tribunalLawVoteBox(law, "${kind}", today))`);
    }
    expect(app).toContain("Nenhuma votação em andamento nesta lei");
  });

  it("votação continua abrindo com 'o que você escreveu' e placar colorido", () => {
    expect(app).toContain("📜 O que você escreveu nesta lei — leia antes de votar:");
    expect(app).toContain("Versão de ${next.label} — motivo do voto (obrigatório)");
    expect(app).toContain("tribunalLawScoreboardElement(votes, kind)");
    expect(app).toContain("Um ministro por dia: o próximo ministro só vota amanhã. Vale a maioria: 2 a 1 decide");
  });

  it("Presidente: atalho abre direto a lei da canetada para votar", () => {
    expect(app).toContain("Abrir a lei e votar →");
    expect(app).toContain("tribunalOpenLawId = open[0].id");
    expect(page).toContain("toque na lei em vigor no livrinho");
  });

  it("nenhum dado novo: lei aberta é só memória de tela, mesma chave e sincronização", () => {
    expect(app).toContain("let tribunalOpenLawId = null;");
    expect(app).not.toContain("openLawId:");
    expect(app).toContain('const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1";');
  });
});

describe("Fase 56 — visual do livrinho e cache", () => {
  it("CSS do índice/página/selos nos dois temas, alvos grandes para o iPhone", () => {
    for (const selector of [
      ".tribunal-law-book-entry", ".tribunal-law-book-open", ".tribunal-law-book-number",
      ".tribunal-law-book-badge.is-ativa", ".tribunal-law-book-badge.is-proposta",
      ".tribunal-law-book-badge.is-manutencao", ".tribunal-law-book-badge.is-canetada",
      ".tribunal-law-book-page", ".tribunal-law-book-section", ".tribunal-law-book-back"
    ]) {
      expect(css).toContain(selector);
      expect(darkCss).toContain(selector);
    }
    expect(css).toContain("min-height: 72px");
    expect(css).toContain("min-height: 56px");
  });

  it("service worker atualizado para v38", () => {
    expect(sw).toContain("meus-estudos-v93");
  });
});
