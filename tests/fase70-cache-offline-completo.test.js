// Fase 70 (manutenção diária 2026-12-17): o cache offline (APP_SHELL)
// não incluía game-journey.css, saude-leve.css nem tribunal.css —
// sem internet logo após uma atualização, Tribunal/Saúde/jornada
// podiam abrir sem estilo. Agora todo CSS/JS local ligado no
// index.html precisa estar no APP_SHELL, para não repetir.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const shellBlock = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/)?.[1] || "";
const shell = [...shellBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]);

describe("Fase 70 — cache offline completo", () => {
  it("cache sobe para v52", () => {
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v63"');
  });

  it("inclui os 3 estilos que faltavam (jornada, Saúde, Tribunal)", () => {
    expect(shell).toContain("./game-journey.css");
    expect(shell).toContain("./saude-leve.css");
    expect(shell).toContain("./tribunal.css");
  });

  it("todo CSS/JS local do index.html está no APP_SHELL", () => {
    const linked = [...html.matchAll(/(?:href|src)="([^"#]+)"/g)]
      .map((m) => m[1])
      .filter((u) => /\.(css|js)$/.test(u) && !/^https?:\/\//.test(u));
    expect(linked.length).toBeGreaterThan(0);
    for (const file of linked) {
      expect(shell, file).toContain(`./${file}`);
    }
  });

  it("todo arquivo do APP_SHELL existe no repositório", () => {
    for (const entry of shell) {
      if (entry === "./") continue;
      const path = new URL(`../${entry.slice(2)}`, import.meta.url);
      expect(existsSync(path), entry).toBe(true);
    }
  });

  it("sem duplicados no APP_SHELL", () => {
    expect(new Set(shell).size).toBe(shell.length);
  });
});
