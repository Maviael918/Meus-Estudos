// Fase 69 (pedido dele em 2026-12-17): espaço onde ele conta a
// história dele para a Malaca identificar gatilhos e criar lei
// livremente, sem autorização, mandando para a pauta do Ministério.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const t = new Function(
  ["tribunalMalacaStoriesSorted", "tribunalMalacaStoryAdd", "tribunalMalacaStoryUpdate", "tribunalMalacaStoryDelete"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalMalacaStoriesSorted, tribunalMalacaStoryAdd, tribunalMalacaStoryUpdate, tribunalMalacaStoryDelete };"
)();
const AGORA = new Date("2026-12-17T12:00:00Z");

describe("Fase 69 — Minha história para a Malaca", () => {
  it("salva história com data e título padrão", () => {
    const r = t.tribunalMalacaStoryAdd([], { title: "", text: "  Quase cedi na festa.  " }, AGORA);
    expect(r.ok).toBe(true);
    expect(r.story.title).toBe("Minha história");
    expect(r.story.text).toBe("Quase cedi na festa.");
    expect(r.story.createdAt).toBe("2026-12-17T12:00:00.000Z");
    expect(r.stories).toHaveLength(1);
  });
  it("história vazia não salva", () => {
    expect(t.tribunalMalacaStoryAdd([], { text: "   " }, AGORA).ok).toBe(false);
  });
  it("lista da mais nova para a mais antiga", () => {
    const a = t.tribunalMalacaStoryAdd([], { text: "primeira" }, new Date("2026-12-10T12:00:00Z"));
    const b = t.tribunalMalacaStoryAdd(a.stories, { text: "segunda" }, AGORA);
    expect(t.tribunalMalacaStoriesSorted(b.stories).map((s) => s.text)).toEqual(["segunda", "primeira"]);
  });
  it("edita a própria história mantendo a data de criação", () => {
    const a = t.tribunalMalacaStoryAdd([], { title: "Festa", text: "antes" }, new Date("2026-12-10T12:00:00Z"));
    const r = t.tribunalMalacaStoryUpdate(a.stories, a.story.id, { title: "Festa", text: "depois" }, AGORA);
    expect(r.ok).toBe(true);
    expect(r.stories[0].text).toBe("depois");
    expect(r.stories[0].createdAt).toContain("2026-12-10");
    expect(r.stories[0].updatedAt).toContain("2026-12-17");
  });
  it("apaga a própria história", () => {
    const a = t.tribunalMalacaStoryAdd([], { text: "apagar" }, AGORA);
    expect(t.tribunalMalacaStoryDelete(a.stories, a.story.id)).toHaveLength(0);
  });
  it("histórias sincronizam via tribunal_sync (normalização preserva)", () => {
    expect(app).toContain("malacaStories: []");
    expect(app).toContain("cleanMalacaStories");
    expect(app).toContain("malacaStories: cleanMalacaStories");
    expect(html).toContain("sincronizam com sua conta");
  });
  it("aba e página próprias, com orientação e campo grande", () => {
    expect(html).toContain('data-tribunal-page="historia"');
    expect(html).toContain('id="tribunal-page-historia"');
    expect(html).toContain("📖 Minha história para a Malaca");
    expect(html).toContain("sem você precisar autorizar");
    expect(html).toContain('id="tribunal-malaca-story-text"');
    expect(app).toContain('"historia"');
    expect(css).toContain(".tribunal-story");
  });
  it("lei da Malaca a partir da história nasce identificada e respeita a Fase 68", () => {
    expect(app).toContain('"Ministra Malaca a partir da sua história"');
    expect(app).toContain("tribunal-stories-gate");
    expect(app).toContain("Sua história fica guardada aqui e a lei espera liberar");
    expect(app).toContain("applyListPagination(list, \"tribunal-stories\", 3)");
  });
  it("cache sobe para v51", () => {
    expect(sw).toContain("meus-estudos-v56");
  });
});
