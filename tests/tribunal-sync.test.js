import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../supabase-client.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261207090000_create_tribunal_sync.sql", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  // Tenta primeiro a forma de uma linha (ex.: ["negado", ...]); se não
  // for de uma linha, cai na forma multi-linha terminada por "\n];".
  const single = source.match(new RegExp(`const ${name} = \\[[^\\]]*\\];`))?.[0];
  if (single) return single;
  const found = source.match(new RegExp(`const ${name} = \\[[\\s\\S]*?\\n\\];`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

const lawIdSource = app.match(/const TRIBUNAL_ALCOHOL_LAW_ID = "[^"]+";/)?.[0];
expect(lawIdSource).toBeTruthy();

// Concatenação (não template literal): as funções usam crases e ${}.
const tribunal = new Function(
  lawIdSource + ";" +
  extractFunction(app, "tribunalDefaultLaws") + ";" +
  extractFunction(app, "initialTribunalData") + ";" +
  extractFunction(app, "tribunalCriteriaScore") + ";" +
  extractConst(app, "TRIBUNAL_LAW_STANCES") + ";" +
  extractConst(app, "TRIBUNAL_LAW_POWERS") + ";" +
  extractFunction(app, "normalizeTribunalData") + ";" +
  extractFunction(app, "tribunalSyncStateHasContent") + ";" +
  extractFunction(app, "tribunalResolveSync") + ";" +
  "return { tribunalDefaultLaws, initialTribunalData, normalizeTribunalData, tribunalResolveSync };"
)();

const { tribunalDefaultLaws, initialTribunalData, normalizeTribunalData, tribunalResolveSync } = tribunal;

function state(data, updatedAt) {
  return { data, updatedAt };
}

const localData = { laws: tribunalDefaultLaws(), cases: [{ id: "caso-local", type: "outro", description: "Caso do celular", verdict: "condicoes" }], breaches: [] };
const remoteData = { laws: tribunalDefaultLaws(), cases: [{ id: "caso-pc", type: "outro", description: "Caso do PC", verdict: "permitido" }], breaches: [] };

describe("regra de mesclagem do Tribunal (Fase 12)", () => {
  it("servidor mais novo vence: usa a cópia do servidor", () => {
    const result = tribunalResolveSync(
      state(localData, "2026-12-07T10:00:00.000Z"),
      state(remoteData, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("use-remote");
    expect(result.data).toBe(remoteData);
    expect(result.updatedAt).toBe("2026-12-07T11:00:00.000Z");
  });

  it("local mais novo vence: envia o local", () => {
    const result = tribunalResolveSync(
      state(localData, "2026-12-07T12:00:00.000Z"),
      state(remoteData, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("upload-local");
    expect(result.data).toBe(localData);
    expect(result.updatedAt).toBe("2026-12-07T12:00:00.000Z");
  });

  it("empate fica com o local e não envia nada", () => {
    const result = tribunalResolveSync(
      state(localData, "2026-12-07T11:00:00.000Z"),
      state(remoteData, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("keep-local");
    expect(result.data).toBe(localData);
  });

  it("sem cópia no servidor, envia o local", () => {
    const result = tribunalResolveSync(
      state(localData, "2026-12-07T10:00:00.000Z"),
      null,
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("upload-local");
    expect(result.data).toBe(localData);
  });

  it("sem login, fica o local e não toca na rede", () => {
    const result = tribunalResolveSync(
      state(localData, "2026-12-07T10:00:00.000Z"),
      state(remoteData, "2026-12-07T11:00:00.000Z"),
      { loggedIn: false, online: true }
    );
    expect(result.action).toBe("keep-local");
    expect(result.data).toBe(localData);
    expect(result.reason).toBe("logged-out");
  });

  it("sem conexão, fica o local e não toca na rede", () => {
    const result = tribunalResolveSync(
      state(localData, "2026-12-07T10:00:00.000Z"),
      state(remoteData, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: false }
    );
    expect(result.action).toBe("keep-local");
    expect(result.data).toBe(localData);
    expect(result.reason).toBe("offline");
  });

  it("aparelho novo, sem carimbo local, baixa a cópia do servidor", () => {
    const fresh = initialTribunalData();
    expect(fresh.updatedAt).toBeNull();
    const result = tribunalResolveSync(
      state(fresh, fresh.updatedAt),
      state(remoteData, "2026-12-07T11:00:00.000Z"),
      { loggedIn: true, online: true }
    );
    expect(result.action).toBe("use-remote");
    expect(result.data).toBe(remoteData);
  });
});

describe("carimbo updatedAt (Fase 12)", () => {
  it("dado novo começa sem carimbo", () => {
    expect(initialTribunalData().updatedAt).toBeNull();
  });

  it("preserva um updatedAt válido ao normalizar", () => {
    const data = normalizeTribunalData({ updatedAt: "2026-12-07T10:00:00.000Z", laws: tribunalDefaultLaws(), cases: [], breaches: [] });
    expect(data.updatedAt).toBe("2026-12-07T10:00:00.000Z");
  });

  it("dado antigo, sem updatedAt mas com conteúdo, ganha um carimbo — para não perder para uma cópia vazia", () => {
    const before = Date.now();
    const data = normalizeTribunalData({ laws: tribunalDefaultLaws(), cases: [{ id: "caso-1", type: "outro", description: "Caso antigo" }], breaches: [] });
    expect(data.cases).toHaveLength(1);
    expect(Number.isFinite(Date.parse(data.updatedAt))).toBe(true);
    expect(Date.parse(data.updatedAt)).toBeGreaterThanOrEqual(before);
  });

  it("dado inválido volta para o padrão, sem carimbo", () => {
    const data = normalizeTribunalData({ laws: "lixo" });
    expect(data.updatedAt).toBeNull();
    expect(data.laws).toHaveLength(1);
  });

  it("toda mudança local carimba a hora antes de salvar", () => {
    expect(app).toContain("tribunalData.updatedAt = new Date().toISOString();");
  });
});

describe("migração do Tribunal (Fase 12)", () => {
  it("cria a tabela tribunal_sync: uma linha por usuário, dados em JSONB", () => {
    expect(migration).toContain("create table if not exists public.tribunal_sync");
    expect(migration).toContain("owner_id uuid primary key references auth.users(id)");
    expect(migration).toContain("data jsonb not null");
    expect(migration).toContain("updated_at timestamptz not null default now()");
  });

  it("RLS ativo e políticas só do dono: ler, inserir e atualizar a própria linha", () => {
    expect(migration).toContain("enable row level security");
    expect(migration).toContain("tribunal_sync_owner_select");
    expect(migration).toContain("tribunal_sync_owner_insert");
    expect(migration).toContain("tribunal_sync_owner_update");
    expect(migration).toContain("auth.uid()) = owner_id");
    expect(migration).toContain("grant select, insert, update on public.tribunal_sync to authenticated");
  });

  it("não mistura Bem-estar: só cria a tabela do Tribunal, sem tabela ou coluna de Bem-estar", () => {
    expect(migration.match(/create table if not exists public\.\w+/g)).toEqual(["create table if not exists public.tribunal_sync"]);
    expect(migration.toLowerCase()).not.toContain("bemestar_");
    expect(migration).toContain("Bem-estar continua");
    expect(migration).toContain("somente local e nunca é enviado ao Supabase");
  });
});

describe("cliente Supabase do Tribunal (Fase 12)", () => {
  it("carrega e salva só na tabela tribunal_sync, por owner_id", () => {
    expect(client).toContain("async loadTribunalSync(ownerId)");
    expect(client).toContain("async saveTribunalSync(ownerId, data, updatedAt)");
    expect(client).toContain('from("tribunal_sync")');
    expect(client).toContain('onConflict: "owner_id"');
    expect(client).toContain('select("data,updated_at")');
  });

  it("tabela ainda não criada vira erro próprio, para o app continuar só local", () => {
    expect(client).toContain('error.code === "PGRST205"');
    expect(client).toContain('wrapped.code = "tribunal-sync-table-missing"');
    expect(client).toContain("20261207090000_create_tribunal_sync.sql");
  });
});

describe("sincronização na interface (Fase 12)", () => {
  it("a seção mostra o status e o botão de sincronizar agora", () => {
    expect(page).toContain('id="tribunal-sync-status"');
    expect(page).toContain('id="tribunal-sync-now"');
    expect(page).toContain("Sincronizar agora");
    expect(page).toContain("Só neste aparelho — entre na conta para sincronizar");
    expect(page).toContain("não é aconselhamento médico");
    expect(page).not.toContain("sincronizam com a sua conta no Supabase");
    expect(page).not.toContain("só você vê esses dados");
  });

  it("o app tem os textos de status, o envio com debounce e o envio ao fechar", () => {
    expect(app).toContain('"Sincronizado às "');
    expect(app).toContain('"Sem conexão — salvo só aqui"');
    expect(app).toContain('"Só neste aparelho — entre na conta para sincronizar"');
    expect(app).toContain("const TRIBUNAL_SYNC_MIN_INTERVAL_MS = 30000");
    expect(app).toContain("function tribunalScheduleSyncUpload()");
    expect(app).toContain("function tribunalSyncUploadNow()");
    expect(app).toContain("function tribunalSyncNow(");
    expect(app).toContain("function tribunalSyncOnLogin()");
    expect(app).toContain("function tribunalSyncFlush()");
    expect(app).toContain('window.addEventListener("pagehide", tribunalSyncFlush)');
    expect(app).toContain('byId("tribunal-sync-now").addEventListener("click", () => tribunalSyncNow({ manual: true }))');
    expect(app).toContain("tribunalSyncOnLogin();");
  });

  it("sincroniza só o Tribunal: nenhum dado de Bem-estar vai para o Supabase aqui", () => {
    expect(app).toContain("saveTribunalSync(cloudUser.id, tribunalData");
    expect(app).not.toContain("saveTribunalSync(cloudUser.id, bemestarData");
    expect(app).toContain("tribunalSyncResetLocal();");
  });
});
