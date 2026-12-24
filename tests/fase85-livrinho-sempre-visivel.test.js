import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

// Fase 85 — relato dele (2026-12-19): ao clicar em Leis, às vezes os
// livros somem e fica só a mensagem de que a criação está bloqueada.
// O bloqueio (20 dias/processo aberto) é só do botão "Criar nova lei";
// o livrinho tem que listar as leis sempre.
describe("Fase 85 — criação bloqueada não esconde o livrinho", () => {
  it("gate bloqueado desabilita só o botão de criar e escreve o aviso — nunca mexe na lista", () => {
    const gate = extractFunction(app, "tribunalRenderNewLawGate");
    expect(gate).toContain('button.disabled = !gate.allowed');
    expect(gate).toContain("note.textContent = gate.message");
    expect(gate).not.toContain("tribunal-laws-list");
    expect(gate).not.toContain("lawsList");
  });

  it("aviso de bloqueio mora junto do botão de criar, depois da lista no HTML", () => {
    const listPos = page.indexOf('id="tribunal-laws-list"');
    const buttonPos = page.indexOf('id="tribunal-law-create-toggle"');
    const gatePos = page.indexOf('id="tribunal-law-create-gate"');
    expect(listPos).toBeGreaterThan(-1);
    expect(buttonPos).toBeGreaterThan(listPos);
    expect(gatePos).toBeGreaterThan(buttonPos);
  });

  it("com uma lei aberta, o aviso de bloqueio some junto do botão de criar", () => {
    expect(app).toContain('"tribunal-law-book-intro", "tribunal-law-create-toggle", "tribunal-law-create-gate", "tribunal-law-drafts"');
  });

  it("tocar na aba Leis volta ao índice e redesenha a lista na hora", () => {
    const tabSlice = app.slice(app.indexOf('document.querySelectorAll(".tribunal-tab[data-tribunal-page]")'));
    expect(tabSlice).toContain('if (tab.dataset.tribunalPage === "leis")');
    expect(tabSlice).toContain("tribunalOpenLawId = null;");
    expect(tabSlice).toContain("renderTribunal();");
    expect(tabSlice).toContain("showTribunalPage(tab.dataset.tribunalPage);");
  });

  it("tela vizinha que falha ao desenhar não deixa o livrinho vazio", () => {
    expect(app).toContain("try { renderTribunalStories(today); }");
    expect(app).toContain("try { renderTribunalLawyerConsultations(); }");
  });

  it("selo/linha curta com dado estranho não derrubam o índice", () => {
    expect(app).toContain('catch { badge = { key: "ativa", label: "📖 Lei" }; }');
    expect(app).toContain('catch { shortLine.textContent = "toque para abrir a lei."; }');
    expect(app).toContain('entryTitle.textContent = law.title || "Lei sem título";');
  });

  it("rede de segurança: existindo lei visível, a lista nunca fica vazia", () => {
    expect(app).toContain("if (!lawsList.children.length && visibleLaws.length)");
  });

  it("antes de desenhar, a lista mostra carregando — nunca tela vazia", () => {
    expect(page).toContain("📖 Carregando suas leis…");
  });

  it("regra dos 20 dias/processo aberto continua valendo para criar", () => {
    expect(app).toContain("🔒 Criação de nova lei bloqueada por enquanto.");
    expect(app).toContain("const TRIBUNAL_NEW_LAW_MIN_DAYS = 20;");
  });

  it("cache atualizado para v67", () => {
    expect(sw).toContain("meus-estudos-v89");
  });
});
