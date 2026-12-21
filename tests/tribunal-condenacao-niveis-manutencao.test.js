import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

function extractObjectConst(source, name) {
  const single = source.match(new RegExp(`const ${name} = \\{[^}]*\\};`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
const lockDaysSource = app.match(/const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = [^;]+;/)?.[0];
const recenteSource = app.match(/const TRIBUNAL_CONDENACAO_RECENTE_DIAS = [^;]+;/)?.[0];
const seloSource = app.match(/const TRIBUNAL_MANUTENCAO_SELO = "[^"]+";/)?.[0];
expect(lawIdSource && lockDaysSource && recenteSource && seloSource).toBeTruthy();

const tribunal = new Function(
  lawIdSource + ";" + lockDaysSource + ";" + recenteSource + ";" + seloSource + ";" +
  extractConst(app, "TRIBUNAL_CORRECTIVE_MEASURES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractObjectConst(app, "TRIBUNAL_LAW_STANCE_LABELS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_NIVEIS_EMBRIAGUEZ") + ";" +
  extractObjectConst(app, "TRIBUNAL_GRAVIDADE_LABELS") + ";" +
  [
    "tribunalDefaultLaws", "tribunalLawStanceLabel", "tribunalLawNumberLabel",
    "tribunalNextLawNumber", "tribunalFormatDate", "tribunalLawStatus",
    "tribunalNormalizeText", "bemestarDayNumber", "tribunalBreachMeasure",
    "tribunalAccusationAdd", "tribunalCreateLaw", "tribunalIsValidDate",
    "tribunalLawChangeLock", "tribunalLawReviewOpen", "tribunalLawModalData",
    "tribunalNivelEmbriaguezLabel", "tribunalGravidadeDoNivel",
    "tribunalDetectGravidade", "tribunalParsePunicao", "tribunalPenaDaLei",
    "tribunalAddMonths", "tribunalPronunciarCondenacao",
    "tribunalCondenacaoStatus", "tribunalCondenacaoLine",
    "tribunalIsVerdictRevealed", "tribunalPendingHearing",
    "tribunalDecidedHearing", "tribunalHasPendingHearing",
    "tribunalIsArchived", "tribunalCanCondenar", "tribunalActiveCondenacoes",
    "tribunalLawMaintenanceLine", "tribunalSetLawMaintenance",
    "tribunalCriteriaScore", "initialTribunalData", "normalizeTribunalData"
  ].map((name) => extractFunction(app, name)).join(";") +
  ";return { TRIBUNAL_ALCOHOL_LAW_ID, TRIBUNAL_MANUTENCAO_SELO, tribunalDefaultLaws, tribunalAccusationAdd, tribunalCreateLaw, tribunalLawModalData, tribunalNivelEmbriaguezLabel, tribunalDetectGravidade, tribunalParsePunicao, tribunalPenaDaLei, tribunalPronunciarCondenacao, tribunalCondenacaoStatus, tribunalCondenacaoLine, tribunalCanCondenar, tribunalActiveCondenacoes, tribunalLawMaintenanceLine, tribunalSetLawMaintenance, normalizeTribunalData };"
)();

const leiSeca = () => tribunal.tribunalDefaultLaws()[0];
const casoNegado = (extra = {}) => ({
  id: "caso-1", type: "alcool", description: "Acusação — Lei Seca: tomei uma cerveja na festa",
  verdict: "negado", lawId: tribunal.TRIBUNAL_ALCOHOL_LAW_ID, voteDate: "2026-12-10",
  archived: false, condenacao: null, nivelEmbriaguez: null, ...extra
});

describe("Fase 43 — ícones 3D retirados do Tribunal", () => {
  it("sem cena, botão, status ou script do 3D na página", () => {
    expect(page).not.toContain("tribunal-icons-3d");
    expect(page).not.toContain("Ícones 3D");
    expect(app).not.toContain("tribunal3d");
    expect(css).not.toContain(".tribunal-icons-3d");
    expect(darkCss).not.toContain(".tribunal-icons-3d");
  });

  it("arquivos do 3D apagados e fora do service worker (cache v29)", () => {
    expect(existsSync(new URL("../tribunal-icons-3d.js", import.meta.url))).toBe(false);
    expect(existsSync(new URL("../three.min.js", import.meta.url))).toBe(false);
    expect(sw).not.toContain("tribunal-icons-3d");
    expect(sw).not.toContain("three.min.js");
    expect(sw).toContain("meus-estudos-v76");
  });

  it("página Início fica com sincronização e resumo, sem cena", () => {
    const inicio = page.slice(page.indexOf('id="tribunal-page-inicio"'), page.indexOf('id="tribunal-page-leis"'));
    expect(inicio).toContain('id="tribunal-sync"');
    expect(inicio).toContain('id="tribunal-overview"');
  });
});

describe("Fase 43 — níveis de embriaguez na lei do álcool", () => {
  it("a Lei Seca nasce com os 3 níveis nos artigos, sem afrouxar a cota", () => {
    const law = leiSeca();
    const textos = law.articles.map((article) => article.text).join(" ");
    expect(textos).toContain("Nível 1 (permitido): leve, consciente e com controle, dentro da cota da lei");
    expect(textos).toContain("Nível 2 (risco): estado consciente, porém de risco");
    expect(textos).toContain("Nível 3 (inconsciência): nunca");
    expect(textos).toContain("no máximo 1 vinho por mês");
    expect(textos).toContain("Tempo de festa: qualquer bebida é proibida");
    expect(law.quotaDosesPerMonth).toBe(1);
    expect(law.niveisEmbriaguez).toBe(true);
  });

  it("backfill: lei antiga ganha os artigos dos níveis uma vez só", () => {
    const antiga = { ...leiSeca(), articles: leiSeca().articles.slice(0, 9) };
    delete antiga.niveisEmbriaguez;
    delete antiga.emManutencao;
    const data = tribunal.normalizeTribunalData({ laws: [antiga], cases: [] });
    const law = data.laws[0];
    expect(law.articles).toHaveLength(16); // + cota cerveja/vinho (Fase 89) + decisão Corte Maior (Fase 91)
    expect(law.articles[9].number).toBe(10);
    expect(law.articles[11].text).toContain("Nível 3");
    // Normalizar de novo não duplica os artigos.
    const again = tribunal.normalizeTribunalData(data);
    expect(again.laws[0].articles).toHaveLength(16); // + cota cerveja/vinho (Fase 89) + decisão Corte Maior (Fase 91)
  });

  it("se ele apagar os artigos dos níveis, o backfill não volta", () => {
    const editada = { ...leiSeca(), articles: leiSeca().articles.slice(0, 9), niveisEmbriaguez: true };
    const data = tribunal.normalizeTribunalData({ laws: [editada], cases: [] });
    expect(data.laws[0].articles).toHaveLength(13); // + cota cerveja/vinho (Fase 89) + decisão Corte Maior (Fase 91)
  });

  it("rótulos dos níveis e gravidade de cada um", () => {
    expect(tribunal.tribunalNivelEmbriaguezLabel(1)).toContain("permitido dentro da cota");
    expect(tribunal.tribunalNivelEmbriaguezLabel(2)).toContain("sinal de parar");
    expect(tribunal.tribunalNivelEmbriaguezLabel(3)).toContain("inconsciência");
    expect(tribunal.tribunalDetectGravidade("", 1).gravidade).toBe("leve");
    expect(tribunal.tribunalDetectGravidade("", 2).gravidade).toBe("media");
    expect(tribunal.tribunalDetectGravidade("", 3).gravidade).toBe("grave");
  });

  it("o relato sobe a gravidade: dirigir e inconsciência são graves", () => {
    expect(tribunal.tribunalDetectGravidade("bebi e voltei dirigindo", 1).gravidade).toBe("grave");
    expect(tribunal.tribunalDetectGravidade("tive embriaguez leve porém dirigindo carro", null).gravidade).toBe("grave");
    expect(tribunal.tribunalDetectGravidade("apaguei e não lembro de nada", null).gravidade).toBe("grave");
    expect(tribunal.tribunalDetectGravidade("passei do ponto, quase perdi o controle", null).gravidade).toBe("media");
    expect(tribunal.tribunalDetectGravidade("tomei uma taça", null).gravidade).toBe("leve");
  });

  it("acusação guarda o nível relatado", () => {
    const result = tribunal.tribunalAccusationAdd([], {
      lawId: tribunal.TRIBUNAL_ALCOHOL_LAW_ID, what: "bebi na festa", outcome: "cedi", nivelEmbriaguez: 2
    }, "2026-12-12");
    expect(result.ok).toBe(true);
    expect(result.entry.nivelEmbriaguez).toBe(2);
    const semNivel = tribunal.tribunalAccusationAdd([], {
      lawId: tribunal.TRIBUNAL_ALCOHOL_LAW_ID, what: "bebi", outcome: "cedi", nivelEmbriaguez: 9
    }, "2026-12-12");
    expect(semNivel.entry.nivelEmbriaguez).toBeNull();
  });
});

describe("Fase 43 — condenação com base na lei", () => {
  it("lê a faixa da punição ditada por ele", () => {
    expect(tribunal.tribunalParsePunicao(leiSeca().punicao)).toEqual({ mesesMin: 1, mesesMax: 6, horasMax: 20 });
    expect(tribunal.tribunalParsePunicao("")).toBeNull();
    expect(tribunal.tribunalParsePunicao("pedir desculpas")).toBeNull();
  });

  it("gravidade define onde a pena cai na faixa da lei", () => {
    const law = leiSeca();
    expect(tribunal.tribunalPenaDaLei(law, "leve")).toMatchObject({ penaMeses: 1, multaHoras: 5 });
    expect(tribunal.tribunalPenaDaLei(law, "media")).toMatchObject({ penaMeses: 4, multaHoras: 10 });
    expect(tribunal.tribunalPenaDaLei(law, "grave")).toMatchObject({ penaMeses: 6, multaHoras: 20 });
    expect(tribunal.tribunalPenaDaLei(law, "grave").texto).toBe("Pena de 6 meses sem beber, com multa de 20 horas alternadas.");
    expect(tribunal.tribunalPenaDaLei(law, "leve").texto).toBe("Pena de 1 mês sem beber, com multa de 5 horas alternadas.");
  });

  it("pronuncia a condenação com fundamentação, início e fim previsto", () => {
    const result = tribunal.tribunalPronunciarCondenacao(
      casoNegado({ description: "Acusação — Lei Seca: embriaguez leve dirigindo carro", nivelEmbriaguez: 2 }),
      leiSeca(), {}, "2026-12-12"
    );
    expect(result.ok).toBe(true);
    // Dirigir sobe para grave mesmo com nível 2 relatado.
    expect(result.condenacao.gravidade).toBe("grave");
    expect(result.condenacao.nivel).toBe(2);
    expect(result.condenacao.penaMeses).toBe(6);
    expect(result.condenacao.multaHoras).toBe(20);
    expect(result.condenacao.inicio).toBe("2026-12-12");
    expect(result.condenacao.fimPrevisto).toBe("2027-06-12");
    expect(result.condenacao.fundamentacao).toContain("Cay descumpriu a Lei nº 001");
    expect(result.condenacao.fundamentacao).toContain("bebeu e dirigiu");
    expect(result.case.condenacao).toEqual(result.condenacao);
  });

  it("nível 1 sem agravante cai no mínimo da faixa", () => {
    const result = tribunal.tribunalPronunciarCondenacao(
      casoNegado({ nivelEmbriaguez: 1 }), leiSeca(), {}, "2026-12-12"
    );
    expect(result.condenacao).toMatchObject({ gravidade: "leve", penaMeses: 1, multaHoras: 5, fimPrevisto: "2027-01-12" });
  });

  it("não condena sem veredito negado, sem punição na lei ou duas vezes", () => {
    expect(tribunal.tribunalPronunciarCondenacao(casoNegado({ verdict: "permitido" }), leiSeca(), {}, "2026-12-12").ok).toBe(false);
    expect(tribunal.tribunalPronunciarCondenacao(casoNegado(), { ...leiSeca(), punicao: "" }, {}, "2026-12-12").error).toBe("lei-sem-punicao");
    const once = tribunal.tribunalPronunciarCondenacao(casoNegado(), leiSeca(), {}, "2026-12-12");
    expect(tribunal.tribunalPronunciarCondenacao(once.case, leiSeca(), {}, "2026-12-13").error).toBe("ja-condenado");
  });

  it("status: ativa até o fim previsto, cumprida depois ou ao registrar", () => {
    const { condenacao } = tribunal.tribunalPronunciarCondenacao(casoNegado({ nivelEmbriaguez: 1 }), leiSeca(), {}, "2026-12-12");
    expect(tribunal.tribunalCondenacaoStatus(condenacao, "2026-12-20")).toBe("ativa");
    // Fase 67: prazo terminado mas multa em horas sem pagar = ainda ativa;
    // com as horas pagas, cumprida.
    expect(tribunal.tribunalCondenacaoStatus(condenacao, "2027-01-13")).toBe("ativa");
    expect(tribunal.tribunalCondenacaoStatus({ ...condenacao, pagamentosHoras: [{ date: "2027-01-10", horas: 5 }] }, "2027-01-13")).toBe("cumprida");
    expect(tribunal.tribunalCondenacaoStatus({ ...condenacao, cumpridaEm: "2026-12-30" }, "2026-12-30")).toBe("cumprida");
    expect(tribunal.tribunalCondenacaoLine(condenacao, "2026-12-20")).toContain("Condenação com base na Lei nº 001");
    expect(tribunal.tribunalCondenacaoLine(condenacao, "2026-12-20")).toContain("ativa");
  });

  it("opção de condenar: só veredito revelado contra o Cay, recente ou em andamento", () => {
    const law = leiSeca();
    // Veredito ainda fechado (cabeça fria): sem botão.
    expect(tribunal.tribunalCanCondenar(casoNegado({ voteDate: "2026-12-12" }), law, "2026-12-12", [])).toBe(false);
    // Revelado e em andamento: com botão.
    expect(tribunal.tribunalCanCondenar(casoNegado(), law, "2026-12-12", [])).toBe(true);
    // Arquivado recente: com botão. Arquivado antigo: sem botão.
    expect(tribunal.tribunalCanCondenar(casoNegado({ archived: true }), law, "2026-12-12", [])).toBe(true);
    expect(tribunal.tribunalCanCondenar(casoNegado({ archived: true, voteDate: "2026-08-01" }), law, "2026-12-12", [])).toBe(false);
    // Permitido ou já condenado: sem botão.
    expect(tribunal.tribunalCanCondenar(casoNegado({ verdict: "condicoes" }), law, "2026-12-12", [])).toBe(false);
    const once = tribunal.tribunalPronunciarCondenacao(casoNegado(), law, {}, "2026-12-12");
    expect(tribunal.tribunalCanCondenar(once.case, law, "2026-12-12", [])).toBe(false);
    // Lei sem punição escrita: sem botão.
    expect(tribunal.tribunalCanCondenar(casoNegado(), { ...law, punicao: "" }, "2026-12-12", [])).toBe(false);
  });

  it("condenações ativas para o resumo do Início", () => {
    const once = tribunal.tribunalPronunciarCondenacao(casoNegado({ nivelEmbriaguez: 3 }), leiSeca(), {}, "2026-12-12");
    const ativas = tribunal.tribunalActiveCondenacoes([once.case, casoNegado({ id: "caso-2" })], "2026-12-20");
    expect(ativas).toHaveLength(1);
    expect(ativas[0].condenacao.penaMeses).toBe(6);
    expect(tribunal.tribunalActiveCondenacoes([once.case], "2027-07-01")).toHaveLength(1);
    const paga = { ...once.case, condenacao: { ...once.case.condenacao, pagamentosHoras: [{ date: "2027-06-01", horas: 20 }] } };
    expect(tribunal.tribunalActiveCondenacoes([paga], "2027-07-01")).toHaveLength(0);
  });

  it("condenação sobrevive à normalização/sync", () => {
    const once = tribunal.tribunalPronunciarCondenacao(casoNegado({ nivelEmbriaguez: 2 }), leiSeca(), {}, "2026-12-12");
    const data = tribunal.normalizeTribunalData({ laws: [leiSeca()], cases: [once.case] });
    expect(data.cases[0].condenacao).toMatchObject({ gravidade: "media", penaMeses: 4, multaHoras: 10, nivel: 2 });
    expect(data.cases[0].nivelEmbriaguez).toBe(2);
  });

  it("modal da lei lista as condenações com base nela", () => {
    const law = leiSeca();
    const once = tribunal.tribunalPronunciarCondenacao(casoNegado({ nivelEmbriaguez: 3 }), law, {}, "2026-12-12");
    const data = tribunal.tribunalLawModalData(law, [law], [], "2026-12-12", [once.case]);
    expect(data.condenacoes).toHaveLength(1);
    expect(data.condenacoes[0].condenacao.penaTexto).toContain("6 meses");
    expect(app).toContain('addSection("Condenações com base nesta lei", condenacaoLines)');
  });

  it("tela: botão de condenar, linha da condenação e resumo com ativas", () => {
    expect(app).toContain("Pronunciar condenação com base na lei");
    expect(app).toContain("tribunalCanCondenar(caseRecord, caseLaw, today, hearings)");
    expect(app).toContain("Registrar pena cumprida");
    expect(app).toContain("tribunalActiveCondenacoes(tribunalData.cases, today)");
    expect(app).toContain('title: "Sentenças"');
    expect(css).toContain(".tribunal-condenacao {");
    expect(darkCss).toContain(".tribunal-condenacao {");
  });
});

describe("Fase 43 — lei em manutenção", () => {
  it("a Lei Seca nasce em manutenção, mas em vigor", () => {
    const law = leiSeca();
    expect(law.emManutencao).toBe(true);
    expect(law.status).toBe("ativa");
    expect(tribunal.TRIBUNAL_MANUTENCAO_SELO).toBe("🔧 Em manutenção — incompleta, mas em vigor");
    expect(tribunal.tribunalLawMaintenanceLine(law)).toContain("continua valendo normalmente");
    expect(tribunal.tribunalLawMaintenanceLine({ ...law, emManutencao: false })).toBe("");
  });

  it("backfill: lei antiga do álcool ganha o selo; escolha dele é respeitada", () => {
    const antiga = { ...leiSeca() };
    delete antiga.emManutencao;
    expect(tribunal.normalizeTribunalData({ laws: [antiga], cases: [] }).laws[0].emManutencao).toBe(true);
    const concluida = { ...leiSeca(), emManutencao: false };
    expect(tribunal.normalizeTribunalData({ laws: [concluida], cases: [] }).laws[0].emManutencao).toBe(false);
  });

  it("concluir/marcar manutenção não muda conteúdo nem status", () => {
    const law = leiSeca();
    const concluida = tribunal.tribunalSetLawMaintenance(law, false);
    expect(concluida.emManutencao).toBe(false);
    expect(concluida.articles).toEqual(law.articles);
    expect(concluida.status).toBe("ativa");
    expect(tribunal.tribunalSetLawMaintenance(concluida, true).emManutencao).toBe(true);
  });

  it("lei nova pode nascer em manutenção pelo formulário", () => {
    const result = tribunal.tribunalCreateLaw([], {
      title: "Lei do estudo", reason: "organização", descricao: "Estudar todo dia",
      validade: "1 ano", punicao: "Pena de 1 a 3 meses sem folga, com multa de até 10 horas alternadas.",
      startDate: "2026-12-12", endDate: "2027-12-12", stance: "condicoes",
      articles: ["Estudar 1 hora por dia."], emManutencao: true
    }, "2026-12-12");
    expect(result.ok).toBe(true);
    expect(result.law.emManutencao).toBe(true);
    expect(page).toContain('id="tribunal-law-maintenance"');
    expect(page).toContain("Lei incompleta — em manutenção (continua valendo normalmente");
  });

  it("tela: selo no cartão e no modal, botão concluir/marcar", () => {
    expect(app).toContain("tribunalLawMaintenanceLine(law)");
    expect(app).toContain("🔧 Concluir manutenção");
    expect(app).toContain("🔧 Marcar em manutenção");
    expect(app).toContain("data.emManutencao ? ` · ${TRIBUNAL_MANUTENCAO_SELO}`");
    expect(css).toContain(".tribunal-law-maintenance {");
    expect(darkCss).toContain(".tribunal-law-maintenance {");
  });
});
