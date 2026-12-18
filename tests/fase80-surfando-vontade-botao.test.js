// Fase 80 (manutenção diária 2026-12-18): o botão "Registrar
// intensidade deste minuto" e a área do registro em "Surfando a
// vontade" (Saúde) tinham o MESMO id (bemestar-urge-log). Como
// getElementById devolve o primeiro, começar o exercício apagava o
// texto do botão e registrar a intensidade escrevia dentro dele.
// Agora o botão tem id próprio e a área do registro fica com o dela.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

describe("Fase 80 — botão de registrar intensidade da vontade", () => {
  it("cache sobe para v62", () => {
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v65"');
  });

  it("botão e área do registro têm ids diferentes", () => {
    expect(html).toContain(
      '<button class="subtle-button" id="bemestar-urge-log-button" type="button">Registrar intensidade deste minuto</button>'
    );
    expect(html).toContain(
      '<div class="bemestar-urge-log" id="bemestar-urge-log" aria-live="polite"></div>'
    );
  });

  it("nenhum id duplicado no index.html inteiro", () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const duplicated = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect([...new Set(duplicated)]).toEqual([]);
  });

  it("o clique de registrar está ligado no botão, não na área do registro", () => {
    expect(app).toContain(
      'byId("bemestar-urge-log-button").addEventListener("click", logBemestarUrgeIntensity)'
    );
    expect(app).not.toContain(
      'byId("bemestar-urge-log").addEventListener("click", logBemestarUrgeIntensity)'
    );
  });

  it("começar limpa a área do registro e registrar escreve nela (nunca no botão)", () => {
    expect(app).toContain('byId("bemestar-urge-log").replaceChildren()');
    expect(app).toContain('byId("bemestar-urge-log").append(line)');
    expect(app).not.toContain('byId("bemestar-urge-log-button").replaceChildren()');
    expect(app).not.toContain('byId("bemestar-urge-log-button").append(');
  });
});
