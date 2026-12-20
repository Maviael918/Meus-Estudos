// Fase 93 — manutenção diária 2026-12-20: aviso de versão nova com
// botão grande para atualizar, sem precisar fechar a aba no iPhone
// (ideia registrada em 2026-12-12). Nunca recarrega sozinho.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  let start = source.indexOf(`async function ${name}(`);
  if (start < 0) start = source.indexOf(`function ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") { depth -= 1; if (!depth) return source.slice(start, i + 1); }
  }
  throw new Error(name);
}

function fakeElement() {
  const listeners = {};
  const classes = new Set(["hidden"]);
  return {
    listeners,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    click: () => listeners.click?.(),
  };
}

function harness({ controller, waiting = null }) {
  const elements = {
    "app-update-banner": fakeElement(),
    "app-update-reload": fakeElement(),
    "app-update-dismiss": fakeElement(),
  };
  const docListeners = {};
  const document = {
    visibilityState: "visible",
    getElementById: (id) => elements[id] || null,
    addEventListener: (type, fn) => { docListeners[type] = fn; },
  };
  const swListeners = {};
  const registration = {
    waiting,
    installing: null,
    listeners: {},
    updateCalls: 0,
    addEventListener(type, fn) { this.listeners[type] = fn; },
    update() { this.updateCalls += 1; return Promise.resolve(); },
  };
  const navigator = {
    serviceWorker: {
      controller,
      register: async () => registration,
      addEventListener: (type, fn) => { swListeners[type] = fn; },
    },
  };
  let reloads = 0;
  const window = { location: { reload: () => { reloads += 1; } } };
  const run = new Function("document", "navigator", "window",
    "let appUpdateBannerWired = false;" +
    extractFunction(app, "showAppUpdateBanner") + ";" +
    extractFunction(app, "registerAppServiceWorker") + ";" +
    "return registerAppServiceWorker;");
  return {
    elements, registration, swListeners, docListeners,
    register: run(document, navigator, window),
    reloads: () => reloads,
    bannerHidden: () => elements["app-update-banner"].classList.contains("hidden"),
  };
}

describe("Fase 93 — aviso de versão nova", () => {
  it("faixa escondida no HTML, com botão grande e opção Depois", () => {
    expect(html).toContain('id="app-update-banner"');
    expect(html).toContain("Versão nova do Meus Estudos chegou!");
    expect(html).toContain('id="app-update-reload"');
    expect(html).toContain("🔄 Atualizar agora");
    expect(html).toContain('id="app-update-dismiss"');
    expect(html).toMatch(/class="app-update-banner hidden"/);
  });

  it("estilo azul-marinho/dourado, botões de 52px, topo com safe-area", () => {
    expect(css).toContain(".app-update-banner{");
    expect(css).toContain("background:#10233f");
    expect(css).toContain("border:2px solid #d4af37");
    expect(css).toContain("env(safe-area-inset-top");
    expect(css.match(/\.app-update-(reload|dismiss)\{[^}]*min-height:52px/g)).toHaveLength(2);
  });

  it("primeira instalação não avisa (não é versão nova)", async () => {
    const h = harness({ controller: null, waiting: {} });
    await h.register();
    expect(h.bannerHidden()).toBe(true);
  });

  it("versão nova esperando mostra a faixa; Depois esconde; Atualizar recarrega", async () => {
    const h = harness({ controller: {}, waiting: {} });
    await h.register();
    expect(h.bannerHidden()).toBe(false);
    h.elements["app-update-dismiss"].click();
    expect(h.bannerHidden()).toBe(true);
    h.elements["app-update-reload"].click();
    expect(h.reloads()).toBe(1);
  });

  it("updatefound + installed mostra a faixa, sem recarregar sozinho", async () => {
    const h = harness({ controller: {} });
    await h.register();
    expect(h.bannerHidden()).toBe(true);
    const installing = { state: "installing", listeners: {}, addEventListener(t, fn) { this.listeners[t] = fn; } };
    h.registration.installing = installing;
    h.registration.listeners.updatefound();
    installing.state = "installed";
    installing.listeners.statechange();
    expect(h.bannerHidden()).toBe(false);
    expect(h.reloads()).toBe(0);
  });

  it("controllerchange também mostra a faixa", async () => {
    const h = harness({ controller: {} });
    await h.register();
    h.swListeners.controllerchange();
    expect(h.bannerHidden()).toBe(false);
    expect(h.reloads()).toBe(0);
  });

  it("voltar para a tela logo depois não força busca de versão (trava de 15 min)", async () => {
    const h = harness({ controller: {} });
    await h.register();
    h.docListeners.visibilitychange();
    expect(h.registration.updateCalls).toBe(0);
    expect(app).toContain("15 * 60 * 1000");
  });

  it("cache v75 e service worker continua ativando na hora", () => {
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v75";');
    expect(sw).toContain("self.skipWaiting()");
    expect(sw).toContain("self.clients.claim()");
  });
});
