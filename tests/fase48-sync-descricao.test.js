// Cobertura da Fase 48 — as duas correções pedidas em 2026-12-14 à
// noite: (1) Finanças iguais no celular e no computador, com
// sincronização automática (abrir, voltar para a tela, ficar online,
// tempo real) e botão grande "🔄 Atualizar" com a hora da última
// sincronização; lançamento só local sobe para a conta sem duplicar
// nem apagar nada. (2) Descrição das leis aguardando aprovação
// visível na lista e na caixa de votação — cada poder lê o que ele
// escreveu e dá a versão dele com motivo; campo vazio é "sem
// descrição ainda", sem inventar texto, com caminho para ele
// escrever na proposta.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const tribunalStyles = readFileSync(new URL("../tribunal.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const pureBlock = app.match(/\/\/ Fase 48 — sincronização[\s\S]*?\/\/ Fim do bloco puro da Fase 48\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 48 não encontrado em app.js");
const fase48 = new Function(`${pureBlock}\n; return {
  financeSyncLocalKey, financeTransactionFingerprint,
  financeLocalOnlyTransactions, financeLocalOnlyBudgets,
  financeSyncStatusText, tribunalLawWrittenLines, tribunalLawCompleteProposal
};`)();

const localTx = (overrides = {}) => ({
  id: "local-1", type: "expense", status: "paid", amountCents: 5000,
  date: "2026-12-14", description: "Gasolina", ...overrides
});
const cloudTx = (overrides = {}) => ({
  id: "cloud-1", transaction_type: "expense", status: "paid", amount_cents: 5000,
  transaction_date: "2026-12-14", description: "Gasolina", idempotency_key: null,
  ...overrides
});

describe("Fase 48 — Finanças: o que só existe num aparelho sobe sem duplicar", () => {
  it("lançamento local que não está na conta é escolhido para subir", () => {
    expect(fase48.financeLocalOnlyTransactions([localTx()], [], new Set())).toHaveLength(1);
    expect(fase48.financeSyncLocalKey("local-1")).toBe("local:local-1");
  });

  it("não duplica: mesmo id, mesma chave local:<id> ou mesmo conteúdo já na conta", () => {
    expect(fase48.financeLocalOnlyTransactions([localTx()], [cloudTx({ id: "local-1" })], new Set())).toHaveLength(0);
    expect(fase48.financeLocalOnlyTransactions([localTx()], [cloudTx({ idempotency_key: "local:local-1" })], new Set())).toHaveLength(0);
    expect(fase48.financeLocalOnlyTransactions([localTx()], [cloudTx()], new Set())).toHaveLength(0);
  });

  it("excluído no outro aparelho não ressuscita (id já sincronizado antes)", () => {
    expect(fase48.financeLocalOnlyTransactions([localTx()], [], new Set(["local-1"]))).toHaveLength(0);
  });

  it("convergência: lançamento de um aparelho e edição do outro coexistem", () => {
    const picked = fase48.financeLocalOnlyTransactions(
      [localTx(), localTx({ id: "local-2", amountCents: 2000, description: "Lanche" })],
      [cloudTx({ id: "cloud-9", amount_cents: 9900, description: "Mercado" })],
      new Set()
    );
    expect(picked.map((item) => item.id)).toEqual(["local-1", "local-2"]);
  });

  it("cota só local sobe; cota igual à da conta não duplica", () => {
    const local = [{ id: "cota-1", name: "Lazer", amountCents: 30000 }];
    expect(fase48.financeLocalOnlyBudgets(local, [], new Set())).toHaveLength(1);
    expect(fase48.financeLocalOnlyBudgets(local, [{ id: "cloud-cota", name: "lazer", amount_cents: 30000 }], new Set())).toHaveLength(0);
    expect(fase48.financeLocalOnlyBudgets(local, [], new Set(["cota-1"]))).toHaveLength(0);
  });

  it("estado honesto: deslogado, offline, erro e atualizado com hora", () => {
    expect(fase48.financeSyncStatusText({ loggedIn: false })).toContain("não está logado neste aparelho");
    expect(fase48.financeSyncStatusText({ loggedIn: true, offline: true })).toContain("Sem internet");
    expect(fase48.financeSyncStatusText({ loggedIn: true, error: true })).toContain("🔄 Atualizar");
    expect(fase48.financeSyncStatusText({ loggedIn: true, lastSyncLabel: "22:31" }))
      .toContain("Tudo atualizado com a sua conta · última sincronização às 22:31");
  });

  it("botão grande Atualizar + estado no cartão MVLsystem, igual nos dois aparelhos", () => {
    expect(page).toContain('id="finance-refresh-sync"');
    expect(page).toContain("🔄 Atualizar");
    expect(page).toContain('id="finance-sync-status"');
    expect(styles).toContain(".finance-central-button.is-sync");
    expect(styles).toContain(".finance-sync-status");
  });

  it("automático: abrir Finanças, voltar para a tela, foco, online e tempo real", () => {
    expect(app).toContain('autoSyncFinance("open-financas")');
    // Fase 49: voltar/foco/online sincronizam o sistema inteiro.
    expect(app).toContain('syncAllSystems("visible")');
    expect(app).toContain('syncAllSystems("focus")');
    expect(app).toContain('syncAllSystems("online", { force: true })');
    expect(app).toContain('syncFinanceWithCloud("realtime")');
    expect(app).toContain("uploadLocalOnlyFinance");
  });

  it("botão sem login abre a entrada em vez de número velho em silêncio", () => {
    expect(app).toContain("Entre com a mesma conta do outro aparelho");
    expect(app).toContain("showAuthModal()");
  });

  it("service worker sobe para v31 para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v88");
  });
});

describe("Fase 48 — Tribunal: descrição da lei aguardando aprovação", () => {
  const proposta = {
    number: 3, title: "Lei de exemplo", status: "proposta",
    descricao: "", validade: "", punicao: "",
    reason: "O motivo que ele escreveu.",
    text: "Art. 1º — texto antigo.",
    articles: [{ number: 1, text: "Regra do artigo." }]
  };

  it("campo vazio aparece como sem descrição ainda, com o que ele escreveu", () => {
    const lines = fase48.tribunalLawWrittenLines(proposta, "criacao");
    expect(lines[0]).toBe("Descrição: sem descrição ainda");
    expect(lines.join("\n")).toContain('O que você escreveu (motivo): "O motivo que ele escreveu."');
    expect(lines.join("\n")).toContain("Art. 1º — Regra do artigo.");
    expect(lines.join("\n")).toContain("Validade: não definida ainda");
    expect(lines.join("\n")).toContain("Punição se descumprir: não definida ainda");
  });

  it("descrição escrita aparece na votação", () => {
    const lines = fase48.tribunalLawWrittenLines(
      { ...proposta, descricao: "O que a lei manda.", validade: "1 ano.", punicao: "Pena escrita por ele." },
      "criacao"
    );
    expect(lines.join("\n")).toContain("Descrição: O que a lei manda.");
    expect(lines.join("\n")).toContain("Punição se descumprir: Pena escrita por ele.");
  });

  it("na correção, o poder lê o texto novo proposto e o motivo", () => {
    const law = {
      ...proposta, status: "ativa", descricao: "Descrição atual.",
      pendingChange: {
        reason: "Motivo da correção.",
        patch: { articles: [{ number: 1, text: "Texto novo do artigo." }], descricao: "Descrição nova." }
      }
    };
    const lines = fase48.tribunalLawWrittenLines(law, "correcao");
    expect(lines.join("\n")).toContain('Motivo da correção que você escreveu: "Motivo da correção."');
    expect(lines.join("\n")).toContain("Art. 1º (novo texto): Texto novo do artigo.");
    expect(lines.join("\n")).toContain("Nova descrição proposta: Descrição nova.");
    expect(lines.join("\n")).toContain("Descrição atual da lei: Descrição atual.");
  });

  it("ele completa a proposta com as palavras dele; lei em vigor não passa por aqui", () => {
    const updated = fase48.tribunalLawCompleteProposal(proposta, {
      descricao: "  Minha descrição. ", validade: "6 meses.", punicao: ""
    });
    expect(updated.descricao).toBe("Minha descrição.");
    expect(updated.validade).toBe("6 meses.");
    expect(updated.status).toBe("proposta");
    expect(fase48.tribunalLawCompleteProposal({ ...proposta, status: "ativa" }, { descricao: "x" })).toBeNull();
    expect(fase48.tribunalLawCompleteProposal(proposta, { descricao: " ", validade: "", punicao: "" })).toBeNull();
  });

  it("lista mostra a descrição e a caixa de votação mostra o que ele escreveu", () => {
    expect(app).toContain("tribunal-law-descricao");
    expect(app).toContain("Descrição: sem descrição ainda.");
    expect(app).toContain("O que você escreveu nesta lei — leia antes de votar:");
    expect(app).toContain("Versão de ${next.label} — motivo do voto (obrigatório)");
    expect(app).toContain("✏️ Escrever descrição, validade e punição");
    expect(tribunalStyles).toContain(".tribunal-law-written");
  });
});
