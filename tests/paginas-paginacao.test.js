import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const baseCss = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const tribunalStart = page.indexOf('id="tribunal"');
const tribunalEnd = page.indexOf('id="financas"');
const tribunalSection = page.slice(tribunalStart, tribunalEnd);

// --- DOM falso mínimo, no padrão dos testes do Tribunal ---
class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.className = "";
    this.textContent = "";
    this.disabled = false;
    this.id = "";
    this.dataset = {};
    this.handlers = {};
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        const next = force !== undefined ? force : !classes.has(name);
        if (next) classes.add(name); else classes.delete(name);
        return next;
      }
    };
  }
  append(...nodes) {
    for (const node of nodes) { node.parentNode = this; this.children.push(node); }
  }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  after(node) {
    const parent = this.parentNode;
    const index = parent.children.indexOf(this);
    node.parentNode = parent;
    parent.children.splice(index + 1, 0, node);
  }
  remove() {
    if (!this.parentNode) return;
    const index = this.parentNode.children.indexOf(this);
    if (index >= 0) this.parentNode.children.splice(index, 1);
    this.parentNode = null;
  }
  get nextSibling() {
    if (!this.parentNode) return null;
    const index = this.parentNode.children.indexOf(this);
    return this.parentNode.children[index + 1] || null;
  }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  click() { for (const fn of this.handlers.click || []) fn(); }
  setAttribute(name, value) { this[name] = String(value); }
  scrollIntoView() {}
  querySelector(selector) {
    const matches = (el) => {
      if (selector.startsWith(".")) return (el.className || "").split(" ").includes(selector.slice(1));
      const found = selector.match(/\[data-pagination-action="(\w+)"\]/);
      return found ? el.dataset.paginationAction === found[1] : false;
    };
    const walk = (el) => {
      for (const child of el.children) {
        if (matches(child)) return child;
        const found = walk(child);
        if (found) return found;
      }
      return null;
    };
    return walk(this);
  }
}

function makePaginationHarness() {
  const root = new FakeElement("div");
  const document = {
    createElement: (tag) => new FakeElement(tag),
    getElementById: (id) => {
      const walk = (el) => {
        for (const child of el.children) {
          if (child.id === id) return child;
          const found = walk(child);
          if (found) return found;
        }
        return null;
      };
      return walk(root);
    }
  };
  const sizeSource = app.match(/const PAGINATION_DEFAULT_PAGE_SIZE = \d+;/)?.[0];
  expect(sizeSource).toBeTruthy();
  const pagesSource = app.match(/const paginationPages = \{\};/)?.[0];
  expect(pagesSource).toBeTruthy();
  const api = new Function(
    "document",
    sizeSource + ";" + pagesSource + ";" +
    extractFunction(app, "paginationPageCount") + ";" +
    extractFunction(app, "paginationClampPage") + ";" +
    extractFunction(app, "applyListPagination") + ";" +
    "return { paginationPageCount, paginationClampPage, applyListPagination, paginationPages };"
  )(document);
  const makeList = (count) => {
    const wrap = new FakeElement("div");
    const list = new FakeElement("ul");
    for (let index = 0; index < count; index++) {
      const item = new FakeElement("li");
      item.textContent = `Item ${index + 1}`;
      list.append(item);
    }
    wrap.append(list);
    root.append(wrap);
    return list;
  };
  const visibleTexts = (list) => list.children.filter((item) => !item.classList.contains("hidden")).map((item) => item.textContent);
  return { ...api, root, document, makeList, visibleTexts };
}

describe("Fase 42 — paginação: contas de página", () => {
  it("conta as páginas e prende a página pedida no intervalo válido", () => {
    const { paginationPageCount, paginationClampPage } = makePaginationHarness();
    expect(paginationPageCount(0, 5)).toBe(1);
    expect(paginationPageCount(5, 5)).toBe(1);
    expect(paginationPageCount(6, 5)).toBe(2);
    expect(paginationPageCount(12, 5)).toBe(3);
    expect(paginationPageCount(12, 3)).toBe(4);
    expect(paginationClampPage(1, 12, 5)).toBe(1);
    expect(paginationClampPage(3, 12, 5)).toBe(3);
    expect(paginationClampPage(9, 12, 5)).toBe(3);
    expect(paginationClampPage(0, 12, 5)).toBe(1);
    expect(paginationClampPage(-2, 12, 5)).toBe(1);
    expect(paginationClampPage("x", 12, 5)).toBe(1);
  });
});

describe("Fase 42 — paginação na tela (Anterior/Próxima)", () => {
  it("mostra poucos itens por página, com indicador e botões certos", () => {
    const { applyListPagination, makeList, visibleTexts, document } = makePaginationHarness();
    const list = makeList(12);
    applyListPagination(list, "teste", 5);
    expect(visibleTexts(list)).toEqual(["Item 1", "Item 2", "Item 3", "Item 4", "Item 5"]);
    const controls = document.getElementById("teste-pagination");
    expect(controls).not.toBeNull();
    expect(list.nextSibling).toBe(controls);
    const label = controls.querySelector(".list-pagination-label");
    const prev = controls.querySelector('[data-pagination-action="prev"]');
    const next = controls.querySelector('[data-pagination-action="next"]');
    expect(label.textContent).toBe("Página 1 de 3");
    expect(prev.textContent).toContain("Anterior");
    expect(next.textContent).toContain("Próxima");
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    next.click();
    expect(visibleTexts(list)).toEqual(["Item 6", "Item 7", "Item 8", "Item 9", "Item 10"]);
    expect(label.textContent).toBe("Página 2 de 3");
    expect(prev.disabled).toBe(false);
    expect(next.disabled).toBe(false);

    next.click();
    expect(visibleTexts(list)).toEqual(["Item 11", "Item 12"]);
    expect(label.textContent).toBe("Página 3 de 3");
    expect(next.disabled).toBe(true);

    prev.click();
    expect(label.textContent).toBe("Página 2 de 3");
    expect(visibleTexts(list)).toEqual(["Item 6", "Item 7", "Item 8", "Item 9", "Item 10"]);
  });

  it("lista curta não ganha controles e mostra tudo", () => {
    const { applyListPagination, makeList, visibleTexts, document } = makePaginationHarness();
    const list = makeList(5);
    applyListPagination(list, "curta", 5);
    expect(visibleTexts(list)).toHaveLength(5);
    expect(document.getElementById("curta-pagination")).toBeNull();
  });

  it("lembra a página ao renderizar de novo e prende quando a lista encolhe", () => {
    const { applyListPagination, makeList, visibleTexts, document } = makePaginationHarness();
    const list = makeList(12);
    applyListPagination(list, "memoria", 5);
    const controls = document.getElementById("memoria-pagination");
    controls.querySelector('[data-pagination-action="next"]').click();
    controls.querySelector('[data-pagination-action="next"]').click();
    expect(controls.querySelector(".list-pagination-label").textContent).toBe("Página 3 de 3");

    // Renderiza de novo (filhos novos, mesma lista): continua na página 3.
    const fresh = makeList(0);
    list.replaceChildren(...fresh.children);
    const items = [];
    for (let index = 0; index < 12; index++) {
      const item = new FakeElement("li");
      item.textContent = `Novo ${index + 1}`;
      items.push(item);
    }
    list.replaceChildren(...items);
    applyListPagination(list, "memoria", 5);
    expect(visibleTexts(list)).toEqual(["Novo 11", "Novo 12"]);

    // A lista encolhe para 7: a página é presa na última válida (2 de 2).
    list.replaceChildren(...items.slice(0, 7));
    applyListPagination(list, "memoria", 5);
    expect(controls.querySelector(".list-pagination-label").textContent).toBe("Página 2 de 2");
    expect(visibleTexts(list)).toEqual(["Novo 6", "Novo 7"]);

    // Encolhe para caber numa página: controles somem, tudo visível.
    list.replaceChildren(...items.slice(0, 3));
    applyListPagination(list, "memoria", 5);
    expect(document.getElementById("memoria-pagination")).toBeNull();
    expect(visibleTexts(list)).toEqual(["Novo 1", "Novo 2", "Novo 3"]);
  });
});

describe("Fase 42 — Tribunal em páginas separadas", () => {
  it("tem as abas Início, Audiências, Leis, Presidente, Ministério, Sentenças, Precedentes, Casos e Advogado (Jogar caso removido na Fase 107)", () => {
    expect(tribunalSection).toContain('class="tribunal-tabs"');
    for (const name of ["inicio", "audiencias", "leis", "presidente", "ministerio", "sentencas", "precedentes", "casos", "advogado"]) {
      expect(tribunalSection).toContain(`data-tribunal-page="${name}"`);
      expect(tribunalSection).toContain(`id="tribunal-page-${name}"`);
    }
    expect(tribunalSection).toContain("📅 Audiências");
    expect(tribunalSection).toContain("🏛️ Ministério"); // Fase 65: página do Ministério dos 4 Poderes
    expect(tribunalSection).toContain('class="tribunal-page hidden" id="tribunal-page-ministerio"');
    // Só a página Início começa visível; as outras começam escondidas.
    expect(tribunalSection).toContain('class="tribunal-page" id="tribunal-page-inicio"');
    expect(tribunalSection).toContain('class="tribunal-page hidden" id="tribunal-page-audiencias"');
    expect(tribunalSection).toContain('class="tribunal-page hidden" id="tribunal-page-leis"');
    // Continuam os mesmos 4 painéis de antes — só reorganizados.
    expect(tribunalSection.match(/<section class="panel/g)?.length).toBe(12); // Fase 91: + Corte Maior; Fase 69: + Minha história; Fase 52: + Presidente; Fase 65: + Ministério; Fase 66: + Pauta do dia e Precedentes; Fase 67: + Sentenças
  });

  it("cada página guarda o que já existia, na mesma ordem de antes", () => {
    const at = (id) => tribunalSection.indexOf(`id="${id}"`);
    // Início: sincronização + resumo (a cena 3D saiu na Fase 43).
    expect(at("tribunal-page-inicio")).toBeLessThan(at("tribunal-sync"));
    expect(at("tribunal-sync")).toBeLessThan(at("tribunal-overview"));
    expect(tribunalSection).not.toContain("tribunal-icons-3d");
    // Leis: livro de leis com placar/modal/História da bebida (botões no JS).
    expect(at("tribunal-page-leis")).toBeLessThan(at("tribunal-laws-list"));
    expect(at("tribunal-laws-list")).toBeLessThan(at("tribunal-law-form"));
    // Casos: em andamento + arquivo.
    expect(at("tribunal-page-casos")).toBeLessThan(at("tribunal-history-list"));
    expect(at("tribunal-history-list")).toBeLessThan(at("tribunal-archive-list"));
    // Audiências: pauta separada (marcadas/julgadas) + formulário do júri.
    expect(at("tribunal-page-audiencias")).toBeLessThan(at("tribunal-hearings-list"));
    expect(at("tribunal-hearings-list")).toBeLessThan(at("tribunal-hearings-decided-list"));
    expect(at("tribunal-hearings-decided-list")).toBeLessThan(at("tribunal-hearing-form-box"));
    // Advogado e drama continuam depois, como antes.
    expect(at("tribunal-page-advogado")).toBeLessThan(at("tribunal-advogado-analysis"));
    expect(tribunalSection).not.toContain('data-tribunal-page="jogar"'); // Fase 107: card removido, dados intactos
    expect(at("tribunal-archive-list")).toBeLessThan(at("tribunal-hearings-list"));
    expect(at("tribunal-hearings-list")).toBeLessThan(at("tribunal-advogado-analysis"));
  });

  it("trocar de página só mostra/esconde; entrar no Tribunal cai no Início", () => {
    const show = extractFunction(app, "showTribunalPage");
    expect(show).toContain('byId(`tribunal-page-${name}`)');
    expect(show).toContain('classList.toggle("hidden", name !== normalized)');
    expect(show).toContain('tab.classList.toggle("is-active", active)');
    expect(app).toContain('document.querySelectorAll(".tribunal-tab[data-tribunal-page]")');
    expect(app).toContain('tab.addEventListener("click", () => {'); // Fase 85: aba Leis volta ao índice antes de mostrar
    expect(app).toContain('showTribunalPage("inicio");');
    // Resumo curto do Início com atalhos, sem dado de saúde nem diário.
    const overview = extractFunction(app, "renderTribunalOverview");
    expect(overview).toContain("Audiências");
    expect(overview).toContain("em votação");
    expect(overview).toContain("em andamento");
    expect(overview).toContain("showTribunalPage(row.page)");
    expect(overview).not.toContain("diary");
    expect(overview).not.toContain("bemestar");
  });

  it("as listas do Tribunal são paginadas depois de renderizar", () => {
    const render = extractFunction(app, "renderTribunal");
    expect(render).toContain('applyListPagination(byId("tribunal-laws-list"), "tribunal-laws", 5);');
    expect(render).toContain('applyListPagination(byId("tribunal-history-list"), "tribunal-cases-open", 3);');
    expect(render).toContain('applyListPagination(byId("tribunal-archive-list"), "tribunal-cases-archive", 3);');
    expect(render).toContain('applyListPagination(byId("tribunal-hearings-list"), "tribunal-hearings-pending", 3);');
    expect(render).toContain('applyListPagination(byId("tribunal-hearings-decided-list"), "tribunal-hearings-decided", 3);');
    expect(render).toContain("renderTribunalOverview(today);");
  });
});

describe("Fase 42 — paginação no resto do sistema", () => {
  it("Finanças: movimentações, rotas, contas e categorias paginadas", () => {
    expect(app).toContain('applyListPagination(list, "finance-transactions", 5);');
    expect(app).toContain('applyListPagination(list, `finance-route-${route}`, 5);');
    expect(app).toContain('applyListPagination(list, "finance-route-calendar", 5);');
    expect(app).toContain('"finance-route-transfers"');
    expect(app).toContain('applyListPagination(debtsList, "finance-route-debts", 3);');
    expect(app).toContain('applyListPagination(planningList, "finance-route-planning", 5);');
    expect(app).toContain('applyListPagination(grid, "finance-route-accounts", 6);');
    expect(app).toContain('applyListPagination(list, "finance-accounts", 6);');
    expect(app).toContain('applyListPagination(list, "finance-categories", 6);');
    // Buscar/filtrar/trocar o mês volta para a primeira página.
    expect(app).toContain('paginationPages[`finance-route-${activeFinanceView}`] = 1;');
    expect(app).toContain('paginationPages["finance-transactions"] = 1;');
  });

  it("Carro, Bem-estar e Estudos paginados; fluxos de um item por vez intactos", () => {
    expect(app).toContain('applyListPagination(list, "car-records", 5);');
    expect(app).toContain('applyListPagination(list, "car-types", 5);');
    // Bem-estar: lista inteira paginada, sem o corte antigo de 8.
    expect(app).toContain("applyListPagination(list, elementId, 5);");
    expect(app).not.toContain("slice(0, 8)");
    expect(app).toContain('applyListPagination(grid, "achievement-grid", 6);');
    expect(page).toContain('class="achievement-grid-wrap"');
  });

  it("visual: abas, resumo e controles nos temas claro e escuro; cache novo", () => {
    expect(css).toContain(".tribunal-tabs");
    expect(css).toContain(".tribunal-tab.is-active");
    expect(css).toContain(".tribunal-overview-row");
    expect(baseCss).toContain(".list-pagination");
    expect(baseCss).toContain(".list-pagination-button");
    expect(baseCss).toContain(".list-pagination-label");
    expect(darkCss).toContain(".tribunal-tab.is-active");
    expect(darkCss).toContain(".tribunal-overview-row");
    expect(darkCss).toContain(".list-pagination-label");
    expect(sw).toContain("meus-estudos-v91");
  });
});
