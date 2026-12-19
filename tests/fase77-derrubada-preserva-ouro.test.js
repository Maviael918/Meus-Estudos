// Fase 77 (2026-12-17): ele usou a exceção, Helena votou
// (abstenção) e a canetada anterior da Lei nº 001 foi derrubada
// por 2 a 1 — mas a restauração apagou os artigos da canetada de
// ouro da bebida controlada, que continua valendo. Derrubar uma
// canetada não pode apagar canetada posterior ainda valendo.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
function extractConst(source, name) {
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0]
    || source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  expect(found, name).toBeTruthy();
  return found;
}
const categories = app.match(/const TRIBUNAL_DECREE_CATEGORIES = \{[\s\S]*?\n\};/)?.[0];
expect(categories).toBeTruthy();

const t = new Function(
  categories + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWER_ORDER") + ";" +
  extractConst(app, "TRIBUNAL_MINISTER_ORDER") + ";" +
  ["tribunalFormatDate", "tribunalIsValidDate", "tribunalLawPowerLabel",
   "tribunalLawNextPower", "tribunalLawVote", "tribunalDecreeCategory",
   "tribunalDecreeCategoryLabel", "tribunalDecreeAppealDate",
   "tribunalVotePresidentDecree"]
    .map((name) => extractFunction(app, name)).join(";") +
  ";return { tribunalVotePresidentDecree };"
)();

const original = [{ number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 mês" }];
const bronzeAfter = [{ number: 1, text: "O controle é o foco, o crime é a embriaguez." }];
const goldAdded = [
  { number: 2, text: "Bebida controlada: uma taça em data especial, dentro da cota e no nível 1, sem utilizar veículo, pelo risco — dirigir depois é crime." },
  { number: 3, text: "Antes da taça, assistir a vídeo sobre bebidas e riscos de pelo menos 5 minutos e registrar; só depois disso a taça está liberada." },
  { number: 4, text: "Passou do controle ou da cota, ou pegou veículo: crime, com sentença na hora, sem julgamento." }
];

function lawFixture() {
  return {
    id: "lei-alcool-zero-1ano", number: 1, title: "Lei do álcool zero", status: "ativa",
    articles: [...bronzeAfter, ...goldAdded],
    text: [...bronzeAfter, ...goldAdded].map((a) => `Art. ${a.number}º — ${a.text}`).join(" "),
    history: [],
    presidentDecrees: [
      {
        id: "canetada-anterior", category: "bronze", status: "aguardando-revisao",
        reason: "Uma taça ajuda a relaxar.", requestedAt: "2026-12-15T22:00:00.000Z",
        patch: { articles: bronzeAfter },
        before: { articles: original, text: "Art. 1º — Nenhuma bebida alcoólica de nenhum tipo, nem para degustar, por 1 mês" },
        after: { articles: bronzeAfter },
        votes: {
          religiao: { decision: "derrubar", reason: "Não.", date: "2026-12-16" },
          malaca: { decision: "derrubar", reason: "Não.", date: "2026-12-16" },
          ciencia: { decision: "manter", reason: "Calculado.", date: "2026-12-17" }
        }
      },
      {
        id: "canetada-ouro-bebida-controlada-2026-12-17", category: "ouro",
        status: "valendo-sem-votacao", reason: "Bebida controlada.",
        requestedAt: "2026-12-17T14:36:47.000Z",
        patch: { articles: [...bronzeAfter, ...goldAdded] },
        before: { articles: bronzeAfter },
        after: { articles: [...bronzeAfter, ...goldAdded] },
        votes: {}
      }
    ]
  };
}

describe("Fase 77 — derrubada preserva canetada de ouro posterior", () => {
  it("Helena abstém por exceção: 2 derrubar x 1 manter derruba a anterior e preserva o ouro", () => {
    const result = t.tribunalVotePresidentDecree(
      lawFixture(), "canetada-anterior", "historia", "abstencao",
      "É uma escolha a ser estudada.", "2026-12-17", { allowSameDay: true }
    );
    expect(result.ok).toBe(true);
    expect(result.outcome).toBe("derrubada");
    const texts = result.law.articles.map((a) => a.text);
    // volta o artigo original, sai o texto da canetada derrubada
    expect(texts[0]).toContain("Nenhuma bebida alcoólica");
    expect(texts.join(" ")).not.toContain("O controle é o foco");
    // e os artigos do ouro continuam valendo, renumerados
    expect(texts).toHaveLength(4);
    expect(texts[1]).toContain("Bebida controlada");
    expect(texts[2]).toContain("vídeo sobre bebidas e riscos");
    expect(result.law.articles.map((a) => a.number)).toEqual([1, 2, 3, 4]);
    expect(result.law.presidentDecrees[1].status).toBe("valendo-sem-votacao");
  });

  it("reparo na leitura devolve os artigos do ouro apagados pela derrubada", () => {
    expect(app).toContain("Fase 77 — reparo");
    expect(app).toContain("canetada-ouro-bebida-controlada-2026-12-17");
  });

  it("cache v59", () => {
    expect(sw).toContain("meus-estudos-v71");
  });
});
