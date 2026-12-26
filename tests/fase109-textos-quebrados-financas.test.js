// Fase 109 — manutenção diária 2026-12-25: mais textos quebrados
// (mojibake) nas Finanças que a varredura da Fase 104 não pegava:
// ela procurava "â€" (euro), mas os caracteres reais eram "â" +
// controle (U+0080–U+00BF). Eram 8 textos visíveis: sinal de menos
// dos valores, seta da transferência, travessão das contas,
// reticências de "carregando/analisando" e aspas do aviso de sync.
// Só texto de tela mudou — nenhum dado, valor ou regra.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const app = read("app.js");
const sw = read("service-worker.js");

// Â/Ã/â seguido de byte de continuação (U+0080–U+00BF) = UTF-8
// lido como Latin-1. Português de verdade nunca tem isso: "â" e
// "ã" são sempre seguidos de letra.
const MOJIBAKE = /[\u00c2\u00c3\u00e2][\u0080-\u00bf]/;

describe("Fase 109 — sem texto quebrado nas Finanças (e no resto)", () => {
  it("nenhum arquivo de tela tem mojibake", () => {
    const files = readdirSync(root)
      .filter((name) => /\.(js|html|css)$/.test(name));
    expect(files.length).toBeGreaterThan(5);
    for (const name of files) {
      expect(read(name), name).not.toMatch(MOJIBAKE);
    }
  });

  it("valores mostram −, transferência mostra → e contas mostram —", () => {
    expect(app.match(/"−"/g)).toHaveLength(2);
    expect(app).toContain("} → ${");
    expect(app).toContain("${account.name} — ${formatBRL(accountBalanceCents(account.id))}");
  });

  it("reticências e aspas do aviso de sincronização estão certas", () => {
    expect(app).toContain("Carregando os dados financeiros da sua conta…");
    expect(app).toContain('button.textContent = "Analisando…"');
    expect(app).toContain("Consultando apenas os totais do período selecionado…");
    expect(app).toContain("use ‘Tentar sincronizar novamente’");
  });

  it("cache v93", () => {
    expect(sw).toContain('const CACHE_NAME = "meus-estudos-v93"');
  });
});
