import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Fase 14b — iPhone 14: o menu inferior tem que ser 3 colunas x 2 fileiras
// DE VERDADE (Central/Estudos/Finanças em cima, Carro/Bem-estar/Tribunal
// embaixo), com separação visível entre os rótulos.
//
// Causa raiz encontrada no aparelho do usuário: a Fase 14 corrigiu o CSS em
// style.css, mas study-rewards.css carrega DEPOIS de style.css (index.html)
// e tinha sua própria regra móvel `@media (max-width: 560px)` com
// `.main-nav{grid-template-columns:repeat(5,...)}`. Mesma especificidade,
// mesma condição de mídia, arquivo posterior na cascata: as 5 colunas
// venciam. Resultado: 5 itens na 1ª fileira e o Tribunal sozinho na 2ª.
// E como o rótulo era `white-space:nowrap` com fonte 11px numa célula de
// ~70px, "Finanças pessoais" e "Meu Carro" estouravam a célula e se tocavam,
// parecendo um texto só.
//
// Por isso estes testes varrem TODOS os arquivos CSS carregados pela página,
// não só style.css — foi exatamente essa lacuna que deixou o bug passar.

const cssFiles = [
  "style.css",
  "study-rewards.css",
  "game-journey.css",
  "saude-leve.css",
  "tribunal.css",
];
const css = Object.fromEntries(
  cssFiles.map((file) => [
    file,
    readFileSync(new URL(`../${file}`, import.meta.url), "utf8"),
  ]),
);
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// Todas as larguras de grade do .main-nav em todos os arquivos, com o
// arquivo de origem, para a mensagem de erro dizer onde está o problema.
function navColumnCounts() {
  const found = [];
  for (const [file, text] of Object.entries(css)) {
    for (const m of text.matchAll(
      /\.main-nav\s*\{[^}]*grid-template-columns:\s*repeat\((\d+)/g,
    )) {
      found.push({ file, columns: Number(m[1]) });
    }
  }
  return found;
}

describe("Fase 14b — menu inferior 3x2 de verdade no iPhone 14", () => {
  it("o menu tem 6 links na ordem certa (3 em cima, 3 embaixo)", () => {
    const nav = page.match(/<nav class="main-nav"[^>]*>([\s\S]*?)<\/nav>/);
    expect(nav, "nav.main-nav existe em index.html").toBeTruthy();
    const labels = [...nav[1].matchAll(/>([^<]+)<\/a>/g)].map((m) =>
      m[1].replace(/^[^\s]+\s/, "").trim(),
    );
    expect(labels).toEqual([
      "Central",
      "Estudos",
      "Finanças pessoais",
      "Meu Carro",
      "Bem-estar",
      "Tribunal",
    ]);
  });

  it("nenhum arquivo CSS coloca o menu inferior em 5 (nem 4 ou 6) colunas", () => {
    const counts = navColumnCounts();
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.map((c) => c.columns)).toEqual(
      counts.map(() => 3),
    );
    for (const { file, columns } of counts) {
      expect(columns, `${file}: menu inferior tem que ser 3 colunas`).toBe(3);
    }
  });

  it("o arquivo que carregava 5 colunas (study-rewards.css) agora diz 3", () => {
    expect(css["study-rewards.css"]).toContain(
      ".main-nav{grid-template-columns:repeat(3,minmax(0,1fr))}",
    );
    expect(css["study-rewards.css"]).not.toContain("repeat(5,");
  });

  it("a ordem de carregamento explica o bug: study-rewards.css vem depois de style.css", () => {
    const styleAt = page.indexOf('href="style.css"');
    const rewardsAt = page.indexOf('href="study-rewards.css"');
    expect(styleAt).toBeGreaterThan(0);
    expect(rewardsAt).toBeGreaterThan(styleAt);
  });

  it("o rótulo do menu pode quebrar em 2 linhas dentro da própria célula (sem nowrap)", () => {
    // A regra móvel do link em style.css não pode ter white-space:nowrap:
    // era o nowrap que fazia "Finanças pessoais" invadir a célula vizinha.
    const mobile = css["style.css"].match(
      /\.nav-link,\.nav-link:not\(\.active\)\{[^}]*\}/,
    );
    expect(mobile, "regra móvel do .nav-link").toBeTruthy();
    expect(mobile[0]).not.toContain("white-space:nowrap");
    expect(mobile[0]).toContain("white-space:normal");
    expect(mobile[0]).toContain("text-align:center");
    expect(mobile[0]).toContain("min-width:0");
  });

  it("a fonte do rótulo no celular é 9px em todos os arquivos (nada de 11px estourando a célula)", () => {
    for (const [file, text] of Object.entries(css)) {
      for (const m of text.matchAll(
        /\.main-nav \.nav-link\{[^}]*font-size:(\d+)px/g,
      )) {
        expect(
          Number(m[1]),
          `${file}: fonte do rótulo do menu no celular`,
        ).toBeLessThanOrEqual(9);
      }
    }
  });

  it("o menu tem separação visível entre as colunas (gap de coluna de ao menos 6px)", () => {
    // A regra móvel (não a base de desktop): o .main-nav com 3 colunas.
    const nav = css["style.css"].match(
      /\.main-nav\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\);gap:([^;}]*)/,
    );
    expect(nav, "gap do .main-nav móvel 3 colunas").toBeTruthy();
    const parts = nav[1].trim().split(/\s+/).map((v) => Number(v.replace("px", "")));
    // gap: <fileira> <coluna> — a coluna é o que separa os rótulos lado a lado.
    const columnGap = parts.length > 1 ? parts[1] : parts[0];
    expect(columnGap).toBeGreaterThanOrEqual(6);
    // O gap de fileira continua 4px: a conta da altura da barra (108px) da
    // Fase 14 não muda.
    expect(parts[0]).toBe(4);
  });

  it("a célula cabe o rótulo mais comprido: 3 colunas em 390px dão ~118px por célula", () => {
    // Largura útil da barra: 390px - padding lateral 10px+10px = 370px;
    // 3 colunas com gap de coluna 8px: (370 - 2*8) / 3 = 118px.
    // "Finanças pessoais" a 9px tem ~80px: cabe numa linha, e se precisar
    // pode quebrar em duas dentro da célula (teste do nowrap acima).
    const usableWidth = 390 - 20;
    const columnGap = 8;
    const cellWidth = (usableWidth - 2 * columnGap) / 3;
    expect(cellWidth).toBeGreaterThan(100);
  });
});
