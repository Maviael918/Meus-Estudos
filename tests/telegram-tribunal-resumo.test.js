import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Fase 40 — resumo diário do Tribunal no Telegram. O script mora na
// pasta do objetivo (fora do repo); os testes rodam ele em dry-run
// com estado de mentira, sem tocar no Supabase nem enviar nada.
const SCRIPT = "/home/hatch/workspace/goals/meus-estudos-system-improvement/hidden_files/telegram-tribunal-resumo.py";

function digest(data, now = "2026-12-12T07:10:00-03:00") {
  const dir = mkdtempSync(join(tmpdir(), "resumo-tribunal-"));
  const dataFile = join(dir, "data.json");
  const stateFile = join(dir, "state.json");
  writeFileSync(dataFile, JSON.stringify(data));
  return execFileSync("python3", [
    SCRIPT, "--now", now, "--data-file", dataFile,
    "--state-file", stateFile, "--dry-run"
  ], { encoding: "utf8" });
}

const leiSeca = {
  id: "lei-alcool-zero-1ano", number: 1, title: "Lei Seca",
  startDate: "2026-12-07", endDate: "2027-12-07", status: "ativa",
  pendingChange: null, reviewRequests: [], approval: null, history: []
};

describe("resumo diário do Tribunal no Telegram (Fase 40)", () => {
  it("mostra audiência atrasada, caso em andamento e a trava da lei", () => {
    const output = digest({
      laws: [leiSeca],
      cases: [{
        id: "caso-audiencia", description: "Beber uma cerveja na festa",
        voteDate: "2026-12-09", archived: false, createdAt: "2026-12-09T10:00:00.000Z"
      }],
      hearings: [{
        id: "audiencia-1", caseId: "caso-audiencia",
        caseDescription: "Beber uma cerveja na festa",
        hearingDate: "2026-12-11", status: "aguardando", decision: null
      }]
    });
    expect(output).toContain("Resumo do Tribunal — 12/12/2026");
    expect(output).toContain("ATRASADA há 1 dia (11/12/2026)");
    expect(output).toContain("Casos em andamento: 1");
    expect(output).toContain("Lei nº 001 — Lei Seca: em vigor até 07/12/2027");
    expect(output).toContain("só pode alterar a partir de 06/01/2027 (faltam 25 dias)");
    expect(output).not.toContain("Tribunal em dia");
  });

  it("mostra audiência de hoje e próxima, e veredito de cabeça fria", () => {
    const output = digest({
      laws: [leiSeca],
      cases: [{
        id: "caso-novo", description: "Vontade de vinho no almoço",
        voteDate: "2026-12-12", archived: false, createdAt: "2026-12-12T08:00:00.000Z"
      }],
      hearings: [
        { id: "h1", caseId: "caso-x", caseDescription: "Caso de hoje", hearingDate: "2026-12-12", status: "aguardando", decision: null },
        { id: "h2", caseId: "caso-y", caseDescription: "Caso futuro", hearingDate: "2026-12-18", status: "aguardando", decision: null }
      ]
    });
    expect(output).toContain("HOJE, 12/12/2026 — Caso de hoje");
    expect(output).toContain("18/12/2026 — Caso futuro");
    expect(output).toContain("1 veredito sai amanhã (cabeça fria)");
  });

  it("mostra votações dos 3 poderes: quem vota hoje e o placar", () => {
    const output = digest({
      laws: [
        {
          ...leiSeca,
          pendingChange: {
            votes: { religiao: { decision: "aprovado", reason: "Motivo.", date: "2026-12-11" } }
          }
        },
        {
          id: "lei-2", number: 2, title: "Lei do estresse",
          startDate: "2026-12-12", endDate: "2027-12-12", status: "proposta",
          pendingChange: null, reviewRequests: [], history: [],
          approval: { votes: {
            religiao: { decision: "aprovado", reason: "Motivo.", date: "2026-12-12" },
            ciencia: { decision: "abstencao", reason: "Motivo.", date: "2026-12-12" }
          } }
        },
        {
          id: "lei-3", number: 3, title: "Lei do sono",
          startDate: "2026-12-01", endDate: "2027-12-01", status: "ativa",
          pendingChange: null, approval: null, history: [],
          reviewRequests: [{ id: "rev-1", status: "aguardando", votes: {} }]
        }
      ],
      cases: [], hearings: []
    });
    expect(output).toContain("Correção da Lei nº 001 — Lei Seca: hoje vota Neurociência (placar 1 a 0)");
    expect(output).toContain("Criação da Lei nº 002 — Lei do estresse: próximo voto amanhã (História) (placar 1 a 0, 1 abstenção)");
    expect(output).toContain("Revisão da Lei nº 003 — Lei do sono: hoje vota Religião (placar 0 manter, 0 abrir correção)");
    // Lei 003 entrou em vigor em 01/12: trava até 31/12.
    expect(output).toContain("só pode alterar a partir de 31/12/2026 (faltam 19 dias)");
  });

  it("sem nada pendente, diz que o Tribunal está em dia e mostra a trava vencida", () => {
    const output = digest({
      laws: [{ ...leiSeca, startDate: "2026-01-01", endDate: "2027-01-01" }],
      cases: [{
        id: "caso-velho", description: "Caso já julgado",
        voteDate: "2026-12-01", archived: true, createdAt: "2026-12-01T10:00:00.000Z"
      }],
      hearings: []
    });
    expect(output).toContain("Tribunal em dia");
    expect(output).toContain("pode ser alterada (trava de 30 dias vencida)");
    expect(output).not.toContain("Casos em andamento");
    expect(output).not.toContain("Audiências:");
  });

  it("a trava conta da última correção aprovada", () => {
    const output = digest({
      laws: [{
        ...leiSeca,
        history: [{
          outcome: "aprovado", effectiveDate: "2027-01-08",
          requestedAt: "2027-01-06T10:00:00.000Z", reason: "Ajustar a cota."
        }]
      }],
      cases: [], hearings: []
    }, "2027-01-20T07:10:00-03:00");
    expect(output).toContain("só pode alterar a partir de 07/02/2027 (faltam 18 dias)");
  });

  it("nunca inclui diário nem dados de saúde no resumo", () => {
    const output = digest({
      laws: [leiSeca],
      cases: [], hearings: [],
      diary: [{ id: "d1", date: "2026-12-12", text: "Texto secreto do diário" }],
      bemEstar: [{ date: "2026-12-12", humor: "segredo de saúde" }]
    });
    expect(output).not.toContain("segredo");
    expect(output).not.toContain("diário");
  });
});
