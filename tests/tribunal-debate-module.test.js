import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const moduleSource = readFileSync(new URL("../tribunal-debate.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const seedId = "debate-revisao-regras-em-teste-20261225";
const seedMessageId = "debate-revisao-regras-em-teste-leon-20261225";

function makeApp({ local = {}, remote = null } = {}) {
  const storage = new Map([["tribunal-v1", JSON.stringify(local)]]);
  const list = null;
  const document = {
    getElementById: () => list,
    querySelectorAll: () => [],
    createElement: () => ({ append() {}, classList: { add() {} } })
  };
  const context = {
    console,
    Date,
    Math,
    Set,
    Map,
    JSON,
    document,
    window: { tribunalDebateInternals: null },
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    TRIBUNAL_STORAGE_KEY: "tribunal-v1",
    TRIBUNAL_PAGES: ["inicio", "leis"],
    tribunalData: { cases: local.cases || [], updatedAt: local.updatedAt || null },
    saveCalls: 0,
    normalizeTribunalData(value) {
      // Mimics the legacy app normalizer, which does not know the add-on field.
      return { cases: Array.isArray(value?.cases) ? value.cases : [], updatedAt: value?.updatedAt || null };
    },
    persistTribunalData() {
      storage.set("tribunal-v1", JSON.stringify(context.tribunalData));
      return true;
    },
    saveTribunalData() { context.saveCalls++; return true; },
    tribunalSyncStateHasContent(data) { return Array.isArray(data?.cases) && data.cases.length > 0; },
    tribunalResolveSync(localState, remoteState) {
      if (!remoteState) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt };
      if (!context.tribunalSyncStateHasContent(remoteState.data) && context.tribunalSyncStateHasContent(localState.data)) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt };
      const localTime = Date.parse(localState.updatedAt || "") || 0;
      const remoteTime = Date.parse(remoteState.updatedAt || "") || 0;
      return remoteTime > localTime
        ? { action: "use-remote", data: remoteState.data, updatedAt: remoteState.updatedAt }
        : { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt };
    },
    async tribunalSyncNow() {
      const result = context.tribunalResolveSync(
        { data: context.tribunalData, updatedAt: context.tribunalData.updatedAt },
        remote ? { data: remote.data, updatedAt: remote.updatedAt } : null
      );
      if (result.action === "use-remote") context.tribunalData = context.normalizeTribunalData(result.data);
      return true;
    },
    renderTribunal() { return "rendered"; },
    showTribunalPage() {},
    crypto: { randomUUID: () => "generated-id" }
  };
  vm.createContext(context);
  vm.runInContext(moduleSource, context);
  return context;
}

describe("módulo isolado do debate no Tribunal", () => {
  it("restaura a pauta e respostas locais antigas sem mexer no carimbo ou subir o seed", () => {
    const local = {
      cases: [{ id: "caso-existente" }],
      updatedAt: "2026-12-25T18:00:00.000Z",
      debates: [{ id: seedId, title: "Pauta", messages: [{ id: "fala-malaca-1", author: "malaca-manual", text: "Vamos registrar exceções.", createdAt: "2026-12-25T18:10:00.000Z" }] }]
    };
    const app = makeApp({ local });
    const debate = app.tribunalData.debates.find((item) => item.id === seedId);
    expect(debate.messages.map((message) => message.id)).toEqual([seedMessageId, "fala-malaca-1"]);
    expect(debate.messages[0].text).toContain("14 dias");
    expect(app.tribunalData.cases).toEqual(local.cases);
    expect(app.tribunalData.updatedAt).toBe(local.updatedAt);
    expect(app.saveCalls).toBe(0);
  });

  it("seed automático sozinho não conta como conteúdo pessoal: remoto mais novo vence", () => {
    const app = makeApp({
      local: { cases: [], updatedAt: "2026-12-25T18:00:00.000Z" },
      remote: { data: { cases: [] }, updatedAt: "2026-12-25T19:00:00.000Z" }
    });
    expect(app.window.tribunalDebateInternals.hasRealDebateMessages(app.tribunalData)).toBe(false);
    expect(app.tribunalSyncStateHasContent(app.tribunalData)).toBe(false);
    const result = app.tribunalResolveSync(
      { data: app.tribunalData, updatedAt: app.tribunalData.updatedAt },
      { data: { cases: [] }, updatedAt: "2026-12-25T19:00:00.000Z" }
    );
    expect(result.action).toBe("use-remote");
    expect(app.saveCalls).toBe(0);
  });

  it("mantém falas locais ao aplicar remoto mais novo e salva a mesclagem", async () => {
    const local = {
      cases: [],
      updatedAt: "2026-12-25T18:00:00.000Z",
      debates: [{ id: seedId, title: "Pauta", messages: [{ id: "fala-local", author: "malaca-manual", text: "Registrar exceções sem punição automática.", createdAt: "2026-12-25T18:10:00.000Z" }] }]
    };
    const remote = { data: { cases: [{ id: "caso-remoto" }] }, updatedAt: "2026-12-25T19:00:00.000Z" };
    const app = makeApp({ local, remote });
    await app.tribunalSyncNow();
    expect(app.tribunalData.cases).toEqual(remote.data.cases);
    expect(app.tribunalData.debates[0].messages.some((message) => message.id === "fala-local")).toBe(true);
    expect(app.saveCalls).toBe(1);
  });

  it("carrega a página pelo script isolado e inclui o arquivo no shell offline", () => {
    expect(html).toContain('id="tribunal-page-debate"');
    expect(html).toContain('<script src="tribunal-debate.js"></script>');
    expect(sw).toContain('"./tribunal-debate.js"');
  });
});
