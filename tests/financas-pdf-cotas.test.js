// Cobertura da Fase 47 — Finanças como banco central MVLsystem:
// cartão com a logomarca no Dashboard, botão "⚡ Gasto rápido"
// (R$ 20/50/100 + valor digitado com vírgula, cota ou categoria,
// despesa paga de hoje, sem duplicar no toque duplo/retry), cotas de
// gasto do mês (criar/editar/excluir, usado/restante, aviso a partir
// de 80% e ao estourar, sem bloquear lançamento) e PDF de verdade
// gerado no navegador com a marca MVLsystem, resumo, categorias,
// origens, cotas e lançamentos do período.
//
// As cotas são os orçamentos mensais que já existiam
// (finance_budgets sincronizado / extras locais do visitante): nada
// de migração nova, orçamento antigo vira cota e excluir a cota não
// apaga lançamento. O gasto do carro/gasolina já cai nas Finanças
// pelo sync idempotente de sempre — aqui ele só é lido por origem e
// conta na cota Gasolina/Carro, contado uma vez só.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const logo = readFileSync(new URL("../mvlsystem-logo.svg", import.meta.url), "utf8");

// O bloco puro da Fase 47, avaliado sem DOM.
const pureBlock = app.match(/\/\/ Fase 47 — Finanças[\s\S]*?\/\/ Fim do bloco puro da Fase 47\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 47 não encontrado em app.js");
const fin = new Function(`${pureBlock}\n; return {
  MVL_SYSTEM_NAME, FINANCE_QUICK_FIXED_AMOUNTS_CENTS, FINANCE_QUICK_INVALID_MESSAGE,
  FINANCE_QUOTA_WARN_PERCENT, parseFinanceAmountCents, financeNormalizeKey,
  financeTransactionOriginLabel, financeQuotaMatchesTransaction, financeQuotaUsage,
  financeQuotaStateLabel, financeFormatBRLText, financeMonthLabel,
  financeCentralSummary, financePdfFileName, buildFinancePdfReport
};`)();

const MONTH = "2026-12";
const tx = (overrides) => ({
  id: overrides.id, type: "expense", status: "paid", amountCents: 1000,
  date: "2026-12-10", description: "Gasto", categoryId: null, categoryName: "",
  ...overrides
});

describe("Fase 47 — logomarca MVLsystem (não existia; foi criada)", () => {
  it("a logo é um SVG azul-marinho/dourado com o nome MVLsystem", () => {
    expect(logo).toContain("MVL");
    expect(logo).toContain("system");
    expect(logo).toContain("#0b1f3a");
    expect(logo).toContain("#d9b55d");
    expect(fin.MVL_SYSTEM_NAME).toBe("MVLsystem");
  });

  it("o cartão do banco central mostra a logo e os três botões grandes", () => {
    expect(page).toContain('src="mvlsystem-logo.svg"');
    expect(page).toContain('alt="Logomarca MVLsystem"');
    expect(page).toContain("Banco central das suas finanças");
    expect(page).toContain('id="finance-quick-open-main"');
    expect(page).toContain('id="finance-pdf-button"');
    expect(page).toContain("Gerar PDF");
    expect(page).toContain('id="finance-quotas-open"');
    expect(page).toContain('data-finance-page="quotas"');
    expect(styles).toContain(".finance-central-card");
    expect(darkStyles).toContain(".finance-central-card");
  });

  it("a logo entra no cache do service worker v30", () => {
    expect(sw).toContain("meus-estudos-v44");
    expect(sw).toContain('"./mvlsystem-logo.svg"');
  });
});

describe("Fase 47 — gasto rápido: valores fixos e digitado", () => {
  it("os valores fixos são R$ 20, R$ 50 e R$ 100, em centavos", () => {
    expect(fin.FINANCE_QUICK_FIXED_AMOUNTS_CENTS).toEqual([2000, 5000, 10000]);
    expect(page).toContain('data-finance-quick-amount="2000"');
    expect(page).toContain('data-finance-quick-amount="5000"');
    expect(page).toContain('data-finance-quick-amount="10000"');
    expect(page).toContain(">R$ 20</button>");
    expect(page).toContain(">R$ 50</button>");
    expect(page).toContain(">R$ 100</button>");
    // O que o botão fixo escreve no campo volta como o mesmo valor.
    for (const cents of fin.FINANCE_QUICK_FIXED_AMOUNTS_CENTS) {
      expect(fin.parseFinanceAmountCents((cents / 100).toFixed(2).replace(".", ","))).toBe(cents);
    }
  });

  it("aceita valor digitado com vírgula brasileira", () => {
    expect(fin.parseFinanceAmountCents("35")).toBe(3500);
    expect(fin.parseFinanceAmountCents("35,50")).toBe(3550);
    expect(fin.parseFinanceAmountCents("35,5")).toBe(3550);
    expect(fin.parseFinanceAmountCents("R$ 20")).toBe(2000);
    expect(fin.parseFinanceAmountCents("1.234,56")).toBe(123456);
    expect(page).toContain('id="finance-quick-amount" type="text" inputmode="decimal"');
  });

  it("valor inválido não salva: aviso antes de qualquer lançamento", () => {
    for (const bad of ["", "  ", "0", "0,00", "-20", "abc", "20,555", null, undefined, 20]) {
      expect(fin.parseFinanceAmountCents(bad)).toBeNull();
    }
    const save = app.match(/async function saveFinanceQuickExpense\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toBeTruthy();
    expect(save.indexOf("FINANCE_QUICK_INVALID_MESSAGE"))
      .toBeLessThan(save.indexOf("insertFinanceCloudRow"));
    expect(save).toContain('status: "paid"');
    expect(save).toContain("transaction_date: today");
  });

  it("sem toque duplo e retry sem duplicar (mesmo id, 23505 = já salvo)", () => {
    const save = app.match(/async function saveFinanceQuickExpense\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toContain("if (financeQuickSaving) return;");
    expect(save).toContain("financeQuickPendingId");
    expect(save).toContain('error?.code === "23505"');
    expect(save).toContain("personalFinanceTransactions.some((item) => item.id === (saved.id || id))");
    expect(app).toContain("function setFinanceQuickSaving(saving)");
  });

  it("a janelinha deixa escolher cota ou categoria e a conta", () => {
    expect(page).toContain('id="finance-quick-target"');
    expect(page).toContain('id="finance-quick-account"');
    expect(app).toContain('group.label = "Minhas cotas"');
    expect(app).toContain('group.label = "Categorias"');
    expect(app).toContain("faltam ${formatBRL(usage.remainingCents)}");
  });
});

describe("Fase 47 — cotas: uso, restante, aviso de 80% e estouro", () => {
  const lazer = { id: "q-lazer", name: "Lazer", category_id: "cat-lazer", amount_cents: 30000 };

  it("soma só despesa paga do mês na categoria da cota", () => {
    const usage = fin.financeQuotaUsage(lazer, [
      tx({ id: "1", amountCents: 5000, categoryId: "cat-lazer", categoryName: "Lazer" }),
      tx({ id: "2", amountCents: 3000, categoryName: "lazer" }),
      tx({ id: "3", amountCents: 9000, categoryId: "cat-lazer", status: "pending" }),
      tx({ id: "4", amountCents: 9000, categoryId: "cat-lazer", date: "2026-11-10" }),
      tx({ id: "5", amountCents: 9000, categoryId: "cat-mercado", categoryName: "Mercado" }),
      tx({ id: "6", amountCents: 9000, type: "income", status: "received", categoryId: "cat-lazer" }),
      tx({ id: "7", amountCents: 9000, categoryId: null, categoryName: "" })
    ], MONTH);
    expect(usage.usedCents).toBe(8000);
    expect(usage.remainingCents).toBe(22000);
    expect(usage.percent).toBe(27);
    expect(usage.state).toBe("ok");
    expect(usage.count).toBe(2);
  });

  it("avisa a partir de 80%, no limite exato e ao estourar — sem bloquear", () => {
    expect(fin.FINANCE_QUOTA_WARN_PERCENT).toBe(80);
    const at = (used) => fin.financeQuotaUsage(lazer, [
      tx({ id: "1", amountCents: used, categoryId: "cat-lazer" })
    ], MONTH);
    expect(at(23999).state).toBe("ok");
    expect(at(24000).state).toBe("warn");
    expect(at(24000).percent).toBe(80);
    expect(at(30000).state).toBe("warn");
    expect(fin.financeQuotaStateLabel(at(30000))).toContain("exatamente no limite");
    expect(at(30001).state).toBe("over");
    expect(at(35000).remainingCents).toBe(-5000);
    expect(fin.financeQuotaStateLabel(at(35000))).toContain("Estourou a cota em R$ 50,00");
    expect(fin.financeQuotaStateLabel(at(24000))).toContain("já usou 80% da cota");
    // O gasto rápido salva mesmo estourando: o aviso é depois de salvar.
    const save = app.match(/async function saveFinanceQuickExpense\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(save.indexOf("insertFinanceCloudRow")).toBeLessThan(save.indexOf("estourou em"));
  });

  it("cota Gasolina conta o abastecimento do carro e a categoria Combustível", () => {
    const gasolina = { id: "q-gas", name: "Gasolina", category_id: "cat-gasolina", amount_cents: 40000 };
    const usage = fin.financeQuotaUsage(gasolina, [
      tx({ id: "1", amountCents: 10000, description: "[Carro] Gasolina", notes: "Registro do veículo: Combustível", sourceSystem: "vehicle" }),
      tx({ id: "2", amountCents: 5000, categoryName: "Combustível" }),
      tx({ id: "3", amountCents: 7000, description: "[Carro] Troca de óleo", notes: "Registro do veículo: Manutenção", sourceSystem: "vehicle" })
    ], MONTH);
    expect(usage.usedCents).toBe(15000);
    expect(usage.count).toBe(2);
  });

  it("cota antiga sem categoria conta todas as despesas pagas (orçamento antigo)", () => {
    const geral = { id: "q-geral", name: "Limite do mês", category_id: null, amount_cents: 100000 };
    const usage = fin.financeQuotaUsage(geral, [
      tx({ id: "1", amountCents: 1000, categoryName: "Lazer" }),
      tx({ id: "2", amountCents: 2000 }),
      tx({ id: "3", amountCents: 4000, status: "pending" })
    ], MONTH);
    expect(usage.usedCents).toBe(3000);
  });

  it("criar/editar/excluir cota usa finance_budgets, sem migração e sem apagar lançamento", () => {
    expect(app).toContain('insertFinanceCloudRow("finance_budgets"');
    expect(app).toContain('updateFinanceCloudRow("finance_budgets", quotaId');
    expect(app).toContain("{ is_active: false }");
    expect(app).toContain("Os lançamentos continuam nas Finanças — só a cota sai.");
    expect(app).toContain("window.confirm(`Excluir a cota");
    expect(app).toContain("alert_thresholds: [FINANCE_QUOTA_WARN_PERCENT, 100]");
    // Categoria com o nome da cota é reaproveitada ou criada sozinha.
    expect(app).toContain("async function financeEnsureQuotaCategory(name)");
    expect(app).toContain('autoOption.value = "__auto__"');
    // Nome repetido e limite inválido não criam cota.
    expect(app).toContain("Já existe uma cota chamada");
    expect(app).toContain("parseFinanceAmountCents(String(values.get(\"limit\")");
  });

  it("página de cotas com barra de progresso, estados e paginação", () => {
    expect(app).toContain('if (route === "quotas")');
    expect(app).toContain("function renderFinanceQuotasPage(root)");
    expect(app).toContain('applyListPagination(list, "finance-quotas", 5);');
    expect(app).toContain('track.setAttribute("role", "progressbar")');
    expect(styles).toContain(".finance-quota-card.is-over");
    expect(styles).toContain(".finance-quota-card.is-warn");
    expect(darkStyles).toContain(".finance-quota-state.is-over");
    // Planejamento aponta para as cotas em vez de duplicar orçamento.
    expect(app).toContain("Abrir minhas cotas");
    expect(app).not.toContain("Criar orçamento mensal");
  });

  it("lançamento manual liga à cota pela categoria (nota no formulário)", () => {
    expect(page).toContain("A categoria liga o gasto à cota");
  });
});

describe("Fase 47 — banco central: resumo por categoria e origem", () => {
  it("entradas, saídas, saldo e origem sem contar o carro duas vezes", () => {
    const summary = fin.financeCentralSummary([
      tx({ id: "1", type: "income", status: "received", amountCents: 300000, categoryName: "Salário" }),
      tx({ id: "2", amountCents: 10000, description: "[Carro] Gasolina", sourceSystem: "vehicle" }),
      tx({ id: "3", amountCents: 5000, categoryName: "Lazer" }),
      tx({ id: "4", amountCents: 9999, status: "pending", categoryName: "Lazer" }),
      tx({ id: "5", amountCents: 7777, date: "2026-11-30", categoryName: "Lazer" })
    ], MONTH);
    expect(summary.incomeCents).toBe(300000);
    expect(summary.expenseCents).toBe(15000);
    expect(summary.balanceCents).toBe(285000);
    expect(summary.byOrigin).toEqual([
      { name: "Meu Carro", cents: 10000 },
      { name: "Finanças", cents: 5000 }
    ]);
    expect(summary.byCategory).toEqual([
      { name: "Carro", cents: 10000 },
      { name: "Lazer", cents: 5000 }
    ]);
    expect(fin.financeTransactionOriginLabel({ sourceSystem: "vehicle" })).toBe("Meu Carro");
    expect(app).toContain("function renderFinanceCentralCard()");
    expect(app).toContain("renderFinanceCentralCard();");
  });
});

describe("Fase 47 — PDF MVLsystem de verdade, gerado no navegador", () => {
  const transactions = [
    tx({ id: "1", type: "income", status: "received", amountCents: 300000, date: "2026-12-05", description: "Salário", categoryName: "Salário" }),
    tx({ id: "2", amountCents: 5000, date: "2026-12-14", description: "[Carro] Gasolina", notes: "Registro do veículo: Combustível", sourceSystem: "vehicle" }),
    tx({ id: "3", amountCents: 12345, date: "2026-12-10", description: "Cinema (sessão)", categoryId: "cat-lazer", categoryName: "Lazer" })
  ];
  const quotas = [
    { id: "q1", name: "Lazer", category_id: "cat-lazer", categoryName: "Lazer", amount_cents: 15000 },
    { id: "q2", name: "Gasolina", category_id: "cat-gas", categoryName: "Gasolina", amount_cents: 4000 }
  ];
  const bytes = fin.buildFinancePdfReport({
    month: MONTH, transactions, quotas,
    generatedAtLabel: "Gerado em 14/12/2026", totalBalanceCents: 282655
  });
  const pdfText = Buffer.from(bytes).toString("latin1");

  it("é um PDF válido: cabeçalho, EOF e xref apontando para a tabela", () => {
    expect(pdfText.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfText.trimEnd().endsWith("%%EOF")).toBe(true);
    const startxref = Number(pdfText.match(/startxref\n(\d+)\n%%EOF/)?.[1]);
    expect(pdfText.slice(startxref, startxref + 4)).toBe("xref");
    expect(pdfText).toContain("/Type /Catalog");
    expect(pdfText).toContain("/BaseFont /Helvetica-Bold");
    expect(fin.financePdfFileName(MONTH)).toBe("mvlsystem-financas-2026-12.pdf");
  });

  it("tem a logomarca MVLsystem e o período no cabeçalho", () => {
    expect(pdfText).toContain("(MVL)");
    expect(pdfText).toContain("(system)");
    expect(pdfText).toContain("Banco central das suas finan");
    expect(pdfText).toContain("dezembro de 2026");
    expect(pdfText).toContain("/Producer (MVLsystem)");
    expect(pdfText).toContain("P");
  });

  it("traz resumo, categorias, origens, cotas e lançamentos com os totais", () => {
    expect(pdfText).toContain("Resumo do per");
    expect(pdfText).toContain("R$ 3.000,00");
    expect(pdfText).toContain("R$ 173,45");
    expect(pdfText).toContain("R$ 2.826,55");
    expect(pdfText).toContain("Gastos por categoria");
    expect(pdfText).toContain("Gastos por origem");
    expect(pdfText).toContain("Meu Carro \\(gasolina e gastos do carro\\)");
    expect(pdfText).toContain("Cotas do m");
    expect(pdfText).toContain("R$ 123,45 de R$ 150,00");
    expect(pdfText).toContain("82%");
    expect(pdfText).toContain("Estourou a cota em R$ 10,00.");
    expect(pdfText).toContain("Cinema \\(sess");
    expect(pdfText).toContain("-R$ 50,00");
  });

  it("muitos lançamentos paginam sem perder o rodapé com a marca", () => {
    const many = Array.from({ length: 80 }, (_, index) => tx({
      id: `m${index}`, amountCents: 1000 + index, categoryName: "Lazer",
      description: `Gasto número ${index} com descrição longa para paginar o relatório`
    }));
    const bigPdf = Buffer.from(fin.buildFinancePdfReport({ month: MONTH, transactions: many, quotas: [] })).toString("latin1");
    expect(bigPdf).toContain("/Count 3");
    expect(bigPdf).toContain("de 3)");
    expect(bigPdf).toContain("Nenhuma cota criada ainda");
  });

  it("mês vazio gera PDF com os vazios explicados, sem quebrar", () => {
    const emptyPdf = Buffer.from(fin.buildFinancePdfReport({ month: MONTH, transactions: [], quotas: [] })).toString("latin1");
    expect(emptyPdf.startsWith("%PDF-1.4")).toBe(true);
    expect(emptyPdf).toContain("Nenhum gasto pago neste per");
    expect(emptyPdf).toContain("Nenhum lan");
  });

  it("entrega no iPhone: compartilhar quando dá, senão baixar; sem biblioteca/CDN", () => {
    expect(app).toContain("navigator.canShare?.({ files: [file] })");
    expect(app).toContain("navigator.share({ files: [file]");
    expect(app).toContain('new Blob([bytes], { type: "application/pdf" })');
    expect(app).toContain("link.download = fileName");
    expect(page).not.toMatch(/jspdf|pdfmake|cdn/i);
  });

  it("Bem-estar não entra no PDF nem nas cotas", () => {
    const pdfBlock = app.match(/async function generateFinancePdf\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(pdfBlock).toBeTruthy();
    expect(pdfBlock).not.toContain("bemestar");
    expect(pureBlock).not.toContain("bemestarStorageKey");
  });
});

describe("Fase 47 — formatação de valores e mês", () => {
  it("formata centavos no padrão brasileiro", () => {
    expect(fin.financeFormatBRLText(0)).toBe("R$ 0,00");
    expect(fin.financeFormatBRLText(123456)).toBe("R$ 1.234,56");
    expect(fin.financeFormatBRLText(-5000)).toBe("-R$ 50,00");
    expect(fin.financeMonthLabel("2026-12")).toBe("dezembro de 2026");
    expect(fin.financeNormalizeKey("Combustível")).toBe("combustivel");
  });
});
