// Cobertura da Fase 50 — botão "Atualizar" também na Central
// (2026-12-14 à noite, depois da Fase 49). Ele disse: "Só está em
// Finanças, precisa estar em toda central do sistema".
//
// Correção: cartão compacto no topo da Central com botão grande
// "🔄 Atualizar tudo", linha de estado honesta e selos por área
// (Estudos/Finanças/Meu Carro/Tribunal), reaproveitando o MESMO
// caminho e o MESMO estado do botão das Finanças — um só
// requestManualSync, um só syncAllSystems, uma só renderização.
// Bem-estar continua local/privado, fora do cartão e da sincronização.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const tema = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const pureBlock = app.match(/\/\/ Fase 48 — sincronização[\s\S]*?\/\/ Fim do bloco puro da Fase 48\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 48/50 não encontrado em app.js");
const fase50 = new Function(`${pureBlock}\n; return { financeSyncStatusText, systemSyncAreaLines, SYSTEM_SYNC_AREAS };`)();

describe("Fase 50 — cartão de sincronização na Central", () => {
  it("cartão compacto no topo da Central, antes do Mapa do jogo", () => {
    const central = page.indexOf('id="central"');
    const card = page.indexOf('id="central-refresh-sync"');
    const journey = page.indexOf('id="game-journey"');
    expect(central).toBeGreaterThan(-1);
    expect(card).toBeGreaterThan(central);
    expect(card).toBeLessThan(journey);
    expect(page).toContain("🔄 Atualizar tudo");
    expect(page).toContain('id="central-sync-status"');
    expect(page).toContain('id="central-sync-areas"');
    for (const area of ["estudos", "financas", "carro", "tribunal"]) {
      expect(page).toContain(`data-sync-area="${area}"`);
    }
  });

  it("botão grande de tocar e tema azul-marinho/dourado", () => {
    expect(styles).toContain(".central-sync-card");
    expect(styles).toContain(".central-sync-button");
    expect(styles).toMatch(/\.central-sync-button \{[^}]*min-height: 64px/);
    expect(tema).toContain(".central-sync-card");
    expect(tema).toContain("var(--tema-ouro)");
  });

  it("Bem-estar fora do cartão e da sincronização, dito na tela", () => {
    expect(page).toContain("Bem-estar continua só neste aparelho.");
    expect(page).not.toContain('data-sync-area="bemestar"');
    expect(fase50.SYSTEM_SYNC_AREAS.map((area) => area.key))
      .toEqual(["estudos", "financas", "carro", "tribunal"]);
    const syncAll = app.match(/async function syncAllSystems[\s\S]*?\n\}/)?.[0] || "";
    expect(syncAll.toLowerCase()).not.toContain("bemestar");
  });
});

describe("Fase 50 — estado honesto igual nas duas telas", () => {
  it("deslogado na Central lista as 4 áreas e manda entrar na conta", () => {
    const text = fase50.financeSyncStatusText({ loggedIn: false }, "sistema");
    expect(text).toContain("não está logado neste aparelho");
    expect(text).toContain("Estudos, Finanças, Meu Carro e Tribunal");
    expect(text).toContain("Toque em Entrar (conta)");
    expect(text).not.toContain("Bem-estar");
  });

  it("offline, atualizando, erro e atualizado com hora (sistema)", () => {
    expect(fase50.financeSyncStatusText({ loggedIn: true, offline: true }, "sistema"))
      .toContain("Sem internet");
    expect(fase50.financeSyncStatusText({ loggedIn: true, syncing: true }, "sistema"))
      .toContain("Atualizando tudo");
    expect(fase50.financeSyncStatusText({ loggedIn: true, error: true }, "sistema"))
      .toContain("🔄 Atualizar tudo de novo");
    expect(fase50.financeSyncStatusText({ loggedIn: true, lastSyncLabel: "22:43" }, "sistema"))
      .toContain("última sincronização às 22:43");
    expect(fase50.financeSyncStatusText({ loggedIn: true }, "sistema"))
      .toContain("🔄 Atualizar tudo");
  });

  it("texto das Finanças continua o mesmo (sem regressão)", () => {
    expect(fase50.financeSyncStatusText({ loggedIn: false })).toContain("as Finanças aqui");
    expect(fase50.financeSyncStatusText({ loggedIn: true, error: true })).toContain("🔄 Atualizar de novo");
    expect(fase50.financeSyncStatusText({ loggedIn: true })).toContain("🔄 Atualizar para buscar");
  });

  it("selos por área: ok, erro, atualizando e aguardando", () => {
    const lines = fase50.systemSyncAreaLines({
      loggedIn: true,
      areas: { estudos: "ok", financas: "error", carro: "syncing", tribunal: "pending" }
    });
    expect(lines.map((line) => line.text)).toEqual([
      "📚 Estudos · ✅ atualizado",
      "💰 Finanças · ⚠️ não atualizou",
      "🚗 Meu Carro · 🔄 atualizando…",
      "⚖️ Tribunal · aguardando atualização"
    ]);
  });

  it("sem login ou sem internet nenhum selo finge estar atualizado", () => {
    const okAreas = { estudos: "ok", financas: "ok", carro: "ok", tribunal: "ok" };
    for (const line of fase50.systemSyncAreaLines({ loggedIn: false, areas: okAreas })) {
      expect(line.text).toContain("só neste aparelho");
    }
    for (const line of fase50.systemSyncAreaLines({ loggedIn: true, offline: true, areas: okAreas })) {
      expect(line.text).toContain("sem internet");
    }
  });
});

describe("Fase 50 — um só caminho, estado compartilhado", () => {
  it("os dois botões chamam o mesmo requestManualSync", () => {
    expect(app).toContain('byId("central-refresh-sync").addEventListener("click", () => requestManualSync("sistema"))');
    expect(app).toContain('byId("finance-refresh-sync").addEventListener("click", () => requestManualSync("financas"))');
    const handler = app.match(/async function requestManualSync[\s\S]*?\n\}/)?.[0] || "";
    expect(handler).toContain('await syncAllSystems("manual", { force: true, announce: true })');
    expect(handler).toContain('await syncFinanceWithCloud("manual", { announce: true })');
    expect(handler).toContain("showAuthModal()");
  });

  it("uma só renderização alimenta Finanças e Central", () => {
    const render = app.match(/function renderFinanceSyncStatus\(\) \{[\s\S]*?\n\}/)?.[0] || "";
    expect(render).toContain('byId("finance-sync-status")');
    expect(render).toContain('byId("central-sync-status")');
    expect(render).toContain('byId("central-refresh-sync")');
    expect(render).toContain("financeSyncing || syncAllInFlight");
    expect(render).toContain('"sistema"');
    expect(render).toContain("systemSyncAreaLines");
  });

  it("syncAllSystems registra resultado por área e a hora só quando tudo ok", () => {
    const syncAll = app.match(/async function syncAllSystems[\s\S]*?\n\}/)?.[0] || "";
    expect(syncAll).toContain("systemSyncAreas = {");
    expect(syncAll).toContain('estudos: areas.estudos ? "ok" : "error"');
    expect(syncAll).toContain('tribunal: tribunalOk ? "ok" : "error"');
    expect(syncAll).toContain("if (allOk) systemSyncLastAt = new Date()");
    expect(syncAll).toContain("systemSyncFailed = !allOk");
    expect(syncAll).toContain("await tribunalSyncUploadNow()");
  });

  it("refresh devolve o resultado por área para os selos", () => {
    expect(app).toContain('addTask("estudos"');
    expect(app).toContain('addTask("financas", refreshPersonalFinanceFromCloud(ownerId))');
    expect(app).toContain('addTask("carro", refreshCarFromCloud(ownerId))');
    expect(app).toContain("return areaResults;");
  });

  it("sair da conta limpa a hora e os selos (nada de estado velho)", () => {
    expect(app).toContain("systemSyncLastAt = null;");
    expect(app).toContain('systemSyncAreas = { estudos: "pending", financas: "pending", carro: "pending", tribunal: "pending" };');
  });

  it("cache novo para o aparelho pegar o cartão", () => {
    expect(sw).toContain("meus-estudos-v36");
  });
});
