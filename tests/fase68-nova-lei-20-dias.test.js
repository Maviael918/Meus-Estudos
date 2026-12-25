// Fase 68 (pedido dele em 2026-12-17): nova lei só depois que não
// houver nenhuma lei/processo em aberto e 20 dias depois da última
// lei criada, "pra não bagunçar a mente". Vale para ele e Malaca.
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
  "const TRIBUNAL_NEW_LAW_MIN_DAYS = 20;" +
  ["tribunalLawNumberLabel", "tribunalFormatDate", "tribunalIsValidDate",
   "tribunalLawReviewOpen", "tribunalPresidentDecreeOpen",
   "tribunalLawExtinctionOpen", "tribunalVisibleLaws",
   "tribunalLawCreatedDate", "tribunalNewLawGate"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalLawCreatedDate, tribunalNewLawGate };"
)();

const lei = (extra = {}) => ({
  id: "lei-1", number: 1, title: "Lei antiga", status: "ativa",
  pendingChange: null, reviewRequests: [], presidentDecrees: [],
  extinctionRequests: [], approval: { proposedAt: "2026-11-01T12:00:00Z", votes: {} },
  ...extra
});
const HOJE = "2026-12-17";

describe("Fase 68 — nova lei só sem processo aberto e após 20 dias", () => {
  it("bloqueia com proposta em votação", () => {
    const gate = t.tribunalNewLawGate([lei({ status: "proposta" })], HOJE);
    expect(gate.allowed).toBe(false);
    expect(gate.open[0].kind).toBe("criacao");
    expect(gate.message).toContain("proposta em votação");
    expect(gate.message).toContain("pra não bagunçar a mente");
  });
  it("bloqueia com correção, revisão, canetada e extinção em aberto", () => {
    const casos = [
      [lei({ pendingChange: { requestedAt: "2026-12-16T12:00:00Z", votes: {} } }), "correcao"],
      [lei({ reviewRequests: [{ status: "aguardando", votes: {} }] }), "revisao"],
      [lei({ presidentDecrees: [{ status: "aguardando-revisao", votes: {} }] }), "canetada"],
      [lei({ extinctionRequests: [{ status: "aguardando", votes: {} }] }), "extincao"]
    ];
    for (const [law, kind] of casos) {
      const gate = t.tribunalNewLawGate([law], HOJE);
      expect(gate.allowed, kind).toBe(false);
      expect(gate.open.map((e) => e.kind)).toContain(kind);
    }
  });
  it("lista todos os processos abertos de uma vez", () => {
    const gate = t.tribunalNewLawGate([
      lei({ presidentDecrees: [{ status: "aguardando-revisao", votes: {} }] }),
      lei({ id: "lei-3", number: 3, title: "Outra", extinctionRequests: [{ status: "aguardando", votes: {} }] })
    ], HOJE);
    expect(gate.open).toHaveLength(2);
    expect(gate.message).toContain("Lei nº 001");
    expect(gate.message).toContain("Lei nº 003");
  });
  it("bloqueia antes de 20 dias mostrando a data de liberação", () => {
    const gate = t.tribunalNewLawGate(
      [lei({ approval: { proposedAt: "2026-12-11T12:00:00Z", votes: {} } })], HOJE);
    expect(gate.allowed).toBe(false);
    expect(gate.lastCreatedDate).toBe("2026-12-11");
    expect(gate.releaseDate).toBe("2026-12-31");
    expect(gate.daysLeft).toBe(14);
    expect(gate.message).toContain("Nova lei liberada a partir de 31/12/2026");
    expect(gate.message).toContain("faltam 14 dias");
  });
  it("libera exatamente aos 20 dias e depois, sem nada aberto", () => {
    const laws = [lei({ approval: { proposedAt: "2026-12-11T12:00:00Z", votes: {} } })];
    expect(t.tribunalNewLawGate(laws, "2026-12-30").allowed).toBe(false);
    expect(t.tribunalNewLawGate(laws, "2026-12-31").allowed).toBe(true);
    expect(t.tribunalNewLawGate(laws, "2027-01-15").message).toContain("Nova lei liberada");
  });
  it("lei antiga sem data de criação não bloqueia", () => {
    expect(t.tribunalNewLawGate([lei({ approval: null })], HOJE).allowed).toBe(true);
    expect(t.tribunalNewLawGate([], HOJE).allowed).toBe(true);
  });
  it("lei extinta não conta como processo aberto", () => {
    const gate = t.tribunalNewLawGate(
      [lei({ status: "extinta", extinctionRequests: [{ status: "aguardando", votes: {} }] })], HOJE);
    expect(gate.allowed).toBe(true);
  });
  it("regra visível e botão desabilitado nos dois lugares de criar lei", () => {
    expect(html).toContain('id="tribunal-law-create-gate"');
    expect(html).toContain('id="tribunal-malaca-propose-gate"');
    expect(app).toContain("function tribunalRenderNewLawGate");
    expect(app).toContain("button.disabled = !gate.allowed");
    expect(css).toContain(".tribunal-new-law-gate");
  });
  it("vale também para a proposta da Malaca e no envio do formulário", () => {
    const submit = app.slice(app.indexOf("function submitTribunalLaw("));
    expect(submit.slice(0, 900)).toContain("tribunalNewLawGate(tribunalData.laws, today)");
    const malacaClick = app.slice(app.indexOf("tribunal-malaca-propose-toggle\")?.addEventListener"));
    expect(malacaClick.slice(0, 400)).toContain("tribunalRenderNewLawGate().allowed");
  });
  it("cache sobe para v50", () => {
    expect(sw).toContain("meus-estudos-v92");
  });
});
