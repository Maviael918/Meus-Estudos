import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const tema = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const tribunalCss = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const vereditoCss = readFileSync(new URL("../tribunal-veredito.css", import.meta.url), "utf8");
const simuladorCss = readFileSync(new URL("../simulador/simulador.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8");

// Bloco do celular (max-width: 560px) dentro da folha do tema.
const mobileBlock = tema.slice(tema.indexOf("@media (max-width: 560px)"));

describe("Tema escuro — paleta azul-marinho + dourado (Fase 31)", () => {
  it("a paleta é azul-marinho #0b1e3a + dourado #d4af37, nunca preto puro", () => {
    expect(tema).toContain("--tema-navy: #0b1e3a;");
    expect(tema).toContain("--tema-ouro: #d4af37;");
    expect(tema).toContain("--tema-ouro-claro: #f0c75e;");
    expect(tema).not.toContain("#000000");
    expect(tema).not.toContain("background: #000;");
    // Texto do corpo claro, dourado só em acentos.
    expect(tema).toContain("--tema-texto: #eef2f8;");
  });

  it("a folha do tema é carregada por último, depois de todas as outras", () => {
    const links = [...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
    expect(links).toContain("tema-escuro.css");
    expect(links[links.length - 1]).toBe("tema-escuro.css");
    expect(links.indexOf("tema-escuro.css")).toBeGreaterThan(links.indexOf("tribunal-veredito.css"));
    expect(links.indexOf("tema-escuro.css")).toBeGreaterThan(links.indexOf("style.css"));
  });

  it("o fundo da página e das seções principais é azul-marinho, sem resto de tema claro", () => {
    expect(tema).toMatch(/body \{[^}]*background: var\(--tema-navy\);/);
    expect(tema).toMatch(/\.sidebar \{[^}]*background: var\(--tema-navy\);/);
    expect(tema).toMatch(/\.panel,[^}]*background: var\(--tema-cartao\);/s);
    expect(tema).toMatch(/\.quiz-card \{[^}]*background: var\(--tema-navy-2\);/);
    expect(tema).toMatch(/\.modal-backdrop \{[^}]*background: rgb\(4 10 22/);
    expect(tema).toMatch(/\.toast \{[^}]*background: var\(--tema-navy-2\);/);
    // Nenhum fundo claro (#fff, #f5f7f2, #fbfcfa) na folha do tema.
    expect(tema).not.toContain("#f5f7f2");
    expect(tema).not.toContain("#fbfcfa");
    expect(tema).not.toContain("background: #fff");
    // O meta theme-color e o manifest acompanham o tema escuro.
    expect(page).toContain('<meta name="theme-color" content="#0b1e3a">');
    expect(manifest).toContain('"theme_color": "#0b1e3a"');
    expect(manifest).toContain('"background_color": "#0b1e3a"');
  });

  it("todas as seções ficam escuras: Central, Estudos, Finanças, Carro, Bem-estar, Tribunal", () => {
    // Central / lançadores
    expect(tema).toMatch(/\.system-launcher \{[^}]*background: var\(--tema-cartao\);/);
    // Estudos / conquistas
    expect(tema).toMatch(/\.achievement-card \{[^}]*background: var\(--tema-cartao\);/);
    expect(tema).toMatch(/\.achievement-grid \{[^}]*background: linear-gradient\(145deg, var\(--tema-navy-2\)/);
    // Finanças
    expect(tema).toMatch(/\.finance-summary-card,[^}]*background: var\(--tema-cartao\);/s);
    expect(tema).toMatch(/\.finance-transaction-copy strong \{[^}]*color: var\(--tema-texto\);/);
    // Meu Carro
    expect(tema).toMatch(/\.car-summary-card \{[^}]*background: linear-gradient\(145deg, var\(--tema-cartao\)/);
    expect(tema).toMatch(/\.panel,[\s\S]{0,700}\.car-panel,[\s\S]{0,700}background: var\(--tema-cartao\);/);
    // Bem-estar
    expect(tema).toMatch(/\.saude-leve-summary-item,[^}]*background: var\(--tema-cartao\);/s);
    // Tribunal
    expect(tema).toMatch(/\.tribunal-law,\n\.tribunal-case,[^}]*background: var\(--tema-cartao\);/);
    expect(tema).toMatch(/\.tribunal-advogado-analysis,[^}]*background: var\(--tema-cartao\);/s);
  });

  it("o botão primário é dourado com texto escuro; o sutil é escuro com borda dourada no hover", () => {
    expect(tema).toMatch(/\.primary-button \{[^}]*background: var\(--tema-ouro\);[^}]*color: #1a1405;/);
    expect(tema).toMatch(/\.subtle-button:hover \{[^}]*border-color: var\(--tema-ouro\);/);
  });

  it("Finanças é escura sempre e o interruptor claro/escuro some (o escuro é o tema do sistema)", () => {
    expect(tema).toMatch(/#finance-theme-toggle \{[^}]*display: none;/);
    expect(tema).toMatch(/\.finance-side-link \{[^}]*color: var\(--tema-texto-suave\);/);
  });

  it("o selo JULGADO e a pauta de audiências (Fases 29 e 32) ficam em destaque dourado", () => {
    expect(tema).toMatch(/\.tribunal-hearing-line \{[^}]*color: var\(--tema-ouro-claro\) !important;[^}]*border: 1px solid var\(--tema-ouro\);/s);
    expect(tema).toMatch(/\.tribunal-votes li \{[^}]*background: var\(--tema-cartao\);/);
    expect(tema).toMatch(/\.tribunal-report-chip\[aria-pressed="true"\] \{[^}]*border-color: var\(--tema-ouro\);/);
  });

  it("a cena 3D continua visível no fundo escuro (Fase 25) e o canvas não muda de posição", () => {
    expect(tema).toMatch(/\.tribunal-icons-3d \{[^}]*background: linear-gradient\(180deg, var\(--tema-navy-2\)/);
    expect(tribunalCss).toMatch(/\.tribunal-icons-3d canvas \{[^}]*position: absolute;[^}]*inset: 0;/);
    expect(tema).not.toMatch(/\.tribunal-icons-3d canvas \{[^}]*position:/);
  });

  it("o cartão Veredito e o simulador continuam azul-marinho + dourado, sem mudança", () => {
    // O Veredito usa os mesmos tons (azul-marinho #131c33, dourado #f5c518).
    expect(vereditoCss).toContain("#131c33");
    expect(vereditoCss).toContain("#f5c518");
    expect(tema).toMatch(/\.tribunal-veredito-card \{[^}]*border-color: var\(--tema-ouro\);/);
    expect(simuladorCss).toContain("--jogo-navy: #0b1e3a;");
    expect(simuladorCss).toContain("--jogo-gold: #d4af37;");
  });

  it("o service worker guarda a folha do tema e a versão do cache subiu", () => {
    expect(sw).toContain('"./tema-escuro.css"');
    expect(sw).toContain("meus-estudos-v22");
  });
});

describe("Tema escuro — fontes maiores para o iPhone (Fase 31)", () => {
  it("a fonte base do corpo subiu e os textos principais passam de 12px", () => {
    expect(tema).toMatch(/body \{[^}]*font-size: 15px;/);
    expect(tema).toMatch(/\.nav-link \{[^}]*font-size: 15px;/);
    expect(tema).toMatch(/\.question-box > p \{[^}]*font-size: 15px;/);
    expect(tema).toMatch(/\.quiz-option \{[^}]*font-size: 14px;/);
    expect(tema).toMatch(/\.primary-button \{[^}]*font-size: 14px;/);
    expect(tema).toMatch(/\.tribunal-law p,[^}]*font-size: 13px;/s);
    expect(tema).toMatch(/\.system-launcher-label \{[^}]*font-size: 18px;/);
    expect(tema).toMatch(/\.section-heading h2 \{[^}]*font-size: 21px;/);
  });

  it("no celular (390px) os rótulos do menu e os textos continuam legíveis", () => {
    expect(mobileBlock).toMatch(/\.nav-link,\n  \.nav-link:not\(\.active\) \{[^}]*font-size: 11px;/);
    expect(mobileBlock).toMatch(/\.quiz-option \{[^}]*font-size: 14px;/);
    expect(mobileBlock).toMatch(/\.toast \{[^}]*font-size: 13px;/);
    expect(mobileBlock).toMatch(/\.tribunal-law p,[^}]*font-size: 13px;/s);
  });

  it("o respiro da Fase 14 acima da barra inferior continua (108px + área segura)", () => {
    expect(tema).toContain("padding-bottom: calc(28px + 108px + env(safe-area-inset-bottom, 0px));");
    expect(mobileBlock).toContain(".main-content,");
    expect(mobileBlock).toContain(".study-shell .main-content,");
    expect(mobileBlock).toContain(".app-shell.finance-mode .main-content {");
  });

  it("os alvos de toque continuam com pelo menos 48px", () => {
    expect(tribunalCss).toMatch(/\.tribunal-report-chip \{[^}]*min-height: 48px;/);
    expect(tribunalCss).toMatch(/\.tribunal-icons-3d-toggle \{[^}]*min-height: 48px;/);
    expect(css).toMatch(/\.nav-link,.nav-link:not\(\.active\)\{[^}]*height:52px;/);
  });
});

describe("Tema escuro — ambiente dinâmico (Fase 31)", () => {
  it("há transição ao trocar de seção e flutuação suave nos ícones principais", () => {
    expect(tema).toContain("@keyframes tema-section-in");
    expect(tema).toContain("@keyframes tema-flutuar");
    expect(tema).toMatch(/\.main-content > section,\n\.main-content > div \{[^}]*animation: tema-section-in \.28s ease-out;/);
    expect(tema).toMatch(/\.system-launcher-icon \{[^}]*animation: tema-flutuar 3\.4s ease-in-out infinite;/);
    expect(tema).toMatch(/\.brand-icon \{[^}]*animation: tema-flutuar 3\.6s ease-in-out infinite;/);
  });

  it("o item ativo do menu tem brilho dourado e as barras de progresso animam", () => {
    expect(tema).toContain("@keyframes tema-ouro-brilho");
    expect(tema).toMatch(/\.nav-link\.active \{[^}]*animation: tema-ouro-brilho 2\.8s ease-in-out infinite;/);
    expect(tema).toMatch(/\.progress-track span \{[^}]*transition: width \.5s ease;/);
    expect(tema).toMatch(/\.finance-chart-track i,[^}]*transition: width \.5s ease;/s);
  });

  it("com movimento reduzido, tudo fica parado", () => {
    const reduced = tema.slice(tema.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toContain("animation: none !important;");
    expect(reduced).toContain("transition: none !important;");
    expect(reduced).toContain("animation-duration: .01ms !important;");
  });

  it("as animações são rápidas e não bloqueiam o uso", () => {
    const durations = [...tema.matchAll(/tema-section-in ([\d.]+)s/g)].map((m) => Number(m[1]));
    expect(durations.length).toBeGreaterThan(0);
    for (const d of durations) expect(d).toBeLessThanOrEqual(0.5);
    expect(tema).not.toContain("animation: tema-section-in 1s");
  });

  it("nada de jogo, mascote, anjo/diabo ou voz falada no tema novo", () => {
    for (const forbidden of ["speechSynthesis", "anjo", "diabo", "😈", "😇", "localStorage"]) {
      expect(tema).not.toContain(forbidden);
    }
  });
});
