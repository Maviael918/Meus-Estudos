import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

describe("navigation router", () => {
  it("has one central router that clears both view classes before activating a section", () => {
    expect(app).toContain("function showSection(section)");
    expect(app).toContain('mainContent.classList.remove("finance-view", "car-view", "bemestar-view", "tribunal-view");');
    expect(app).toContain('appShell.classList.remove("finance-mode");');
    expect(app).toContain('mainContent.classList.add("finance-view");');
    expect(app).toContain('mainContent.classList.add("car-view");');
    expect(app).toContain('mainContent.classList.add("bemestar-view");');
  });

  it("sets the active nav link, breadcrumb and scroll position per section", () => {
    expect(app).toContain('link.classList.toggle("active", link.hash === `#${normalized}`)');
    expect(app).toContain("breadcrumbTitle.textContent = sectionTitles[normalized];");
    expect(app).toContain('sectionTitles = { central: "Central", estudos: "Estudos", financas: "Financas", carro: "Meu Carro", bemestar: "Bem-estar", tribunal: "Tribunal" }');
    expect(app).toContain('window.scrollTo({ top: 0, behavior: "smooth" });');
    expect(app).toContain('byId("estudos").scrollIntoView({ behavior: "smooth", block: "start" });');
    expect(app).toContain('setActiveReminderSystem("finance")');
    expect(app).toContain('setActiveReminderSystem("vehicle")');
    expect(app).toContain("syncStudyTimerState();");
  });

  it("routes openFinanceSystem through showSection, so Carro -> Financas removes car-view", () => {
    expect(app).toContain('function openFinanceSystem() {\n  showSection("financas");\n}');
    expect(app).toContain('function openCarSystem() {\n  showSection("carro");\n}');
    expect(app).toContain('function openBemestarSystem() {\n  showSection("bemestar");\n}');
    expect(app).toContain('function openTribunalSystem() {\n  showSection("tribunal");\n}');
    expect(app.match(/function openFinanceSystem\(\)/g)).toHaveLength(1);
    expect(app).not.toContain('item.hash === "#central"');
    expect(app).not.toContain("Sistemas pessoais");
  });

  it("rewires nav links, launchers and back buttons through showSection", () => {
    expect(app).toContain('byId("open-my-studies").addEventListener("click", () => showSection("estudos"));');
    expect(app).toContain('byId("open-finances").addEventListener("click", () => showSection("financas"));');
    expect(app).toContain('byId("open-car-system").addEventListener("click", () => showSection("carro"));');
    expect(app).toContain('byId("open-bemestar").addEventListener("click", () => showSection("bemestar"));');
    expect(app).toContain('byId("open-tribunal").addEventListener("click", () => showSection("tribunal"));');
    expect(app).toContain('byId("tribunal-back-to-central").addEventListener("click", () => showSection("central"));');
    expect(app).toContain('byId("finance-back-to-central").addEventListener("click", () => showSection("central"));');
    expect(app).toContain('byId("car-back-to-central").addEventListener("click", () => showSection("central"));');
    expect(app).toContain('byId("bemestar-back-to-central").addEventListener("click", () => showSection("central"));');
    expect(app).toContain('showSection(link.hash.replace("#", "") || "central");');
  });

  it("listens to hashchange without re-entry loops and routes the initial hash", () => {
    expect(app).toContain('window.addEventListener("hashchange", () => {');
    expect(app).toContain('if (section !== currentSection) showSection(section);');
    expect(app).toContain('if (window.location.hash !== `#${normalized}`) window.location.hash = normalized;');
    expect(app).toContain('showSection(window.location.hash.replace("#", "") || "central");');
    expect(app).toContain('showSection("financas");');
    expect(app).toContain('showSection("carro");');
    expect(app).toContain('showSection("estudos");');
  });

  it("keeps every section in the page", () => {
    expect(page).toContain('id="central"');
    expect(page).toContain('id="estudos"');
    expect(page).toContain('id="financas"');
    expect(page).toContain('id="carro"');
    expect(page).toContain('id="bemestar"');
    expect(page).toContain('id="tribunal"');
  });
});
