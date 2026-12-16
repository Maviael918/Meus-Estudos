// Cobertura da Fase 55 (pedido dele em 2026-12-15) — a área "Bem-estar"
// virou "Saúde" ❤️ em toda a interface visível e ganhou páginas próprias
// (Hoje, Pausa agora, Registros, Semana), pronta para adicionar/retirar
// coisas depois com ele. Nada foi retirado nesta rodada: todas as funções
// continuam acessíveis, os dados antigos ficam na MESMA chave local
// (meus-estudos-bemestar-v1) e a privacidade continua intacta — só neste
// aparelho, fora de sincronização, PDF, Telegram e Central detalhada.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const simulador = readFileSync(new URL("../simulador/simulador.js", import.meta.url), "utf8");
const saudeCss = readFileSync(new URL("../saude-leve.css", import.meta.url), "utf8");
const darkCss = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));

function extractFunction(source, name) {
  const found = source.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, `função ${name}`).toBeTruthy();
  return found;
}

describe("Fase 55 — Saúde no lugar do Bem-estar", () => {
  it("menu/rodapé, Central e título mostram ❤️ Saúde", () => {
    expect(page).toContain('<a class="nav-link" href="#bemestar"><span>❤️</span> Saúde</a>');
    expect(page).toContain('<span class="system-launcher-icon" aria-hidden="true">❤️</span>');
    expect(page).toContain('<span class="system-launcher-label">Saúde</span>');
    expect(page).toContain('<h2 id="bemestar-title">Saúde <span aria-hidden="true">❤️</span></h2>');
    expect(page).toContain('id="game-quick-checkin-open" type="button">❤️ Check-in rápido');
    expect(app).toContain('bemestar: "Saúde"');
  });

  it("nenhum texto visível ainda chama a área de Bem-estar", () => {
    expect(page).not.toContain("Bem-estar");
    expect(page).not.toContain("BEM-ESTAR");
    expect(app).not.toContain("Bem-estar");
    expect(simulador).not.toContain("Bem-estar");
    // As 6 janelinhas de exercício agora dizem SAÚDE.
    expect(page.match(/>SAÚDE<\/span>/g)).toHaveLength(6);
    // Textos que mandam para a área usam o nome novo.
    expect(app).toContain("abra a Saúde e ligue para alguém de confiança");
    expect(app).toContain("Marque as 3 tarefas do dia na Saúde");
    expect(page).toContain("Apagar todos os dados de Saúde");
    expect(app).toContain("Apagar TODOS os dados de Saúde deste dispositivo?");
  });

  it("Central diz que a Saúde continua só neste aparelho, fora da sincronização", () => {
    expect(page).toContain("Saúde continua só neste aparelho.");
    expect(page).not.toContain('data-sync-area="bemestar"');
    expect(page).not.toContain('data-sync-area="saude"');
    expect(page).toContain("Tudo aqui fica somente neste dispositivo e não é enviado para a nuvem.");
    expect(page).toContain("não é aconselhamento médico e não faz diagnóstico");
  });

  it("páginas da Saúde: 4 abas grandes na ordem certa", () => {
    const nav = page.match(/<nav class="saude-tabs"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
    const tabs = [...nav.matchAll(/data-saude-page="([^"]+)"[^>]*>([^<]+)</g)]
      .map((m) => [m[1], m[2].trim()]);
    expect(tabs).toEqual([
      ["hoje", "🏠 Hoje"],
      ["pausa", "🆘 Pausa agora"],
      ["registros", "📝 Registros"],
      ["semana", "📊 Semana"],
    ]);
    expect(nav).toContain('aria-pressed="true"');
  });

  it("todos os 12 cartões existentes continuam, cada um numa página", () => {
    const counts = {};
    for (const m of page.matchAll(/data-saude-page-section="([^"]+)"/g)) {
      counts[m[1]] = (counts[m[1]] || 0) + 1;
    }
    expect(counts).toEqual({ hoje: 5, pausa: 1, registros: 3, semana: 3 });
    // Nenhuma função foi retirada ou escondida sem volta nesta rodada.
    for (const id of [
      "bemestar-today-summary", "bemestar-daily-tasks", "bemestar-motivation",
      "bemestar-checkin-form", "bemestar-balance-label", "bemestar-charts-toggle",
      "bemestar-trigger-form", "bemestar-alcohol-form", "bemestar-intimacy-form",
      "bemestar-delete-all", "bemestar-open-breathing", "bemestar-open-grounding",
      "bemestar-open-urge", "bemestar-open-halt", "bemestar-open-stop",
      "bemestar-open-focus", "bemestar-impulsive-add", "bemestar-healthy-menu",
      "bemestar-routine-status", "bemestar-review-form",
    ]) {
      expect(page, id).toContain(`id="${id}"`);
    }
    // Exercícios ficam na página Pausa agora (acesso rápido no aperto).
    expect(page).toContain('aria-labelledby="bemestar-exercises-title" data-saude-page-section="pausa"');
    expect(page).toContain('id="bemestar-today-summary" data-saude-page-section="hoje" aria-labelledby="bemestar-today-title"');
    expect(page).toContain('aria-labelledby="bemestar-alcohol-title" data-saude-page-section="registros"');
    expect(page).toContain('aria-labelledby="bemestar-charts-title" data-saude-page-section="semana"');
  });

  it("showSaudePage mostra só a página pedida e volta para Hoje se inválida", () => {
    const pages = app.match(/const SAUDE_PAGES = \[[^\]]*\];/)?.[0];
    const fn = extractFunction(app, "showSaudePage");
    const makeCard = (section) => ({
      dataset: { saudePageSection: section },
      hidden: false,
      classList: { toggle(cls, on) { if (cls === "hidden") this.owner.hidden = on; } },
    });
    const cards = ["hoje", "pausa", "registros", "semana"].map((name) => {
      const card = makeCard(name);
      card.classList.owner = card;
      return card;
    });
    const tabs = ["hoje", "pausa", "registros", "semana"].map((name) => ({
      dataset: { saudePage: name },
      pressed: null,
      active: false,
      classList: { toggle(cls, on) { if (cls === "is-active") this.owner.active = on; } },
      setAttribute(attr, value) { if (attr === "aria-pressed") this.pressed = value; },
    }));
    tabs.forEach((tab) => { tab.classList.owner = tab; });
    const documentStub = {
      querySelectorAll(selector) {
        return selector.includes("data-saude-page-section") ? cards : tabs;
      },
    };
    const run = new Function("document", `${pages}; let activeSaudePage = "hoje"; ${fn}; return { showSaudePage, get active() { return activeSaudePage; } };`);
    const saude = run(documentStub);
    saude.showSaudePage("registros");
    expect(saude.active).toBe("registros");
    expect(cards.map((c) => c.hidden)).toEqual([true, true, false, true]);
    expect(tabs.map((t) => t.active)).toEqual([false, false, true, false]);
    expect(tabs.map((t) => t.pressed)).toEqual(["false", "false", "true", "false"]);
    saude.showSaudePage("pagina-que-nao-existe");
    expect(saude.active).toBe("hoje");
    expect(cards.map((c) => c.hidden)).toEqual([false, true, true, true]);
  });

  it("entrar na Saúde cai na página Hoje e as abas estão ligadas", () => {
    const showSection = extractFunction(app, "showSection");
    expect(showSection).toContain('renderBemestar();');
    expect(showSection).toContain('showSaudePage("hoje");');
    expect(app).toContain('document.querySelectorAll(".saude-tab[data-saude-page]")');
    expect(app).toContain("showSaudePage(tab.dataset.saudePage)");
    // A rota interna continua a mesma (#bemestar): atalhos antigos funcionam.
    expect(app).toContain('["central", "estudos", "financas", "carro", "bemestar", "tribunal"]');
  });

  it("dados antigos preservados: mesma chave local, nenhuma chave nova", () => {
    expect(app).toContain('const bemestarStorageKey = "meus-estudos-bemestar-v1";');
    expect(app).toContain("localStorage.getItem(bemestarStorageKey)");
    expect(app).toContain("localStorage.setItem(bemestarStorageKey, JSON.stringify(bemestarData))");
    expect(app).not.toContain("meus-estudos-saude");
    // Registro antigo (check-in, gatilho, álcool) sobrevive à normalização.
    const tags = app.match(/const BEMESTAR_TRIGGER_TAGS = \[[^\]]*\];/)?.[0];
    const pool = app.match(/const BEMESTAR_DAILY_TASK_POOL = \[[\s\S]*?\n\];/)?.[0];
    const initial = extractFunction(app, "initialBemestarData");
    const normalize = extractFunction(app, "normalizeBemestarData");
    const normalizeBemestarData = new Function(
      `${tags}; ${pool}; ${initial}; ${normalize}; return normalizeBemestarData;`,
    )();
    const kept = normalizeBemestarData({
      checkins: [{ date: "2026-12-14", mood: 4, energy: 3, stress: 2, sleepHours: 7.5, sleepQuality: 4, note: "dia bom" }],
      triggers: [{ id: "t1", date: "2026-12-14", what: "festa", tag: "festa", urge: 6 }],
      alcohol: [{ id: "a1", date: "2026-12-13", doses: 1, type: "vinho" }],
    });
    expect(kept.checkins).toHaveLength(1);
    expect(kept.checkins[0].note).toBe("dia bom");
    expect(kept.triggers).toHaveLength(1);
    expect(kept.alcohol).toHaveLength(1);
  });

  it("privacidade intacta: nada da Saúde vai para nuvem, PDF ou Telegram", () => {
    const save = extractFunction(app, "saveBemestarData");
    expect(save).not.toContain("supabase");
    expect(app).not.toContain("supabaseApp.saveBemestar");
    expect(app).not.toContain("bemestar_sync");
    expect(migrations.filter((name) => /bemestar|saude|wellbeing/i.test(name))).toEqual([]);
    const syncAll = extractFunction(app, "syncAllSystems");
    expect(syncAll.toLowerCase()).not.toContain("bemestar");
    const realtime = extractFunction(app, "refreshRealtimeChanges");
    expect(realtime).not.toContain("bemestar");
  });

  it("abas grandes no iPhone e douradas no tema escuro", () => {
    expect(saudeCss).toContain(".saude-tabs {");
    expect(saudeCss).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(saudeCss).toMatch(/\.saude-tab \{[^}]*min-height: 56px;/);
    expect(saudeCss).toMatch(/\.saude-tab \{[^}]*font-size: 16px;/);
    expect(saudeCss).toContain("grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(darkCss).toMatch(/\.saude-tab\.is-active \{[^}]*var\(--tema-ouro\)/);
  });

  it("service worker atualizado para v38", () => {
    expect(sw).toContain("meus-estudos-v44");
  });
});
