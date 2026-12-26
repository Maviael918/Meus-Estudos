// Cobertura da Fase 46 — página "Manutenção" dentro do Meu Carro:
// agenda do veículo (o que o carro precisa, peça perto de se gastar,
// segurança), NÃO valores. Sem campo de preço, sem registro de gasto,
// sem lançamento em Finanças. A agenda mora em
// studyProgress.carMaintenance, no JSON já sincronizado da conta
// (study_progress.progress) — nenhuma migração nova.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const darkStyles = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

// O bloco puro da Fase 46, avaliado sem DOM.
const pureBlock = app.match(/const CAR_MAINTENANCE_SOON_DAYS[\s\S]*?\/\/ Fim do bloco puro da Fase 46\./)?.[0];
if (!pureBlock) throw new Error("Bloco puro da Fase 46 não encontrado em app.js");
const agenda = new Function(`${pureBlock}\n; return {
  CAR_MAINTENANCE_SOON_DAYS, CAR_MAINTENANCE_SOON_KM, CAR_MAINTENANCE_STATUSES,
  carMaintenanceStatusLabel, carMaintenanceSuggestedItems, carMaintenanceInitialAgenda,
  normalizeCarMaintenanceAgenda, carMaintenanceEnsureAgenda, carMaintenanceTouch,
  carMaintenanceDaysUntil, carMaintenanceEffectiveStatus, carMaintenanceSortItems,
  carMaintenanceSummary, carMaintenanceAddMonths, carMaintenanceNextDueSuggestion,
  carMaintenanceBuildItem, carMaintenanceMarkDone, carMaintenanceReconcile,
  carMaintenanceFormatDate
};`)();

let idCounter = 0;
const makeId = () => `item-${++idCounter}`;
const NOW = "2026-12-13T22:00:00.000Z";
const TODAY = "2026-12-13";

function seededAgenda() {
  return agenda.carMaintenanceEnsureAgenda(agenda.carMaintenanceInitialAgenda(), makeId, NOW).agenda;
}

describe("Fase 46 — página própria dentro do Meu Carro", () => {
  it("tem aba Manutenção entre Resumo e Configurações, com página separada", () => {
    const dashboardTab = page.indexOf('id="car-show-dashboard"');
    const maintenanceTab = page.indexOf('id="car-show-maintenance"');
    const settingsTab = page.indexOf('id="car-show-settings"');
    expect(dashboardTab).toBeGreaterThan(-1);
    expect(maintenanceTab).toBeGreaterThan(dashboardTab);
    expect(settingsTab).toBeGreaterThan(maintenanceTab);
    expect(page).toContain("🔧 Manutenção</button>");
    expect(page).toContain('id="car-maintenance-view"');
    // A página de manutenção fica fora do Resumo (não bagunça lá).
    const dashboardView = page.indexOf('id="car-dashboard-view"');
    const maintenanceView = page.indexOf('id="car-maintenance-view"');
    const settingsView = page.indexOf('id="car-settings-view"');
    expect(maintenanceView).toBeGreaterThan(dashboardView);
    expect(settingsView).toBeGreaterThan(maintenanceView);
    expect(app).toContain('byId("car-show-maintenance").addEventListener("click", () => showCarView("maintenance"))');
    expect(app).toContain('byId("car-maintenance-view").classList.toggle("hidden", !maintenance)');
  });

  it("é agenda, não valores: nenhum campo de preço na página", () => {
    const start = page.indexOf('id="car-maintenance-view"');
    const end = page.indexOf('id="car-settings-view"');
    const section = page.slice(start, end);
    expect(section).toContain("Aqui não é gasto");
    expect(section).not.toContain("R$");
    expect(section).toContain("Sem valores");
    expect(section).not.toContain("car-maintenance-amount");
    expect(section).not.toContain("car-maintenance-price");
    expect(section).not.toContain("car-record-amount");
    // Nada da agenda cria gasto nem lançamento em Finanças.
    const render = app.match(/function renderCarMaintenance\(\) \{[\s\S]*?\n\}/)?.[0];
    expect(render).toBeTruthy();
    expect(render).not.toContain("carData.records");
    expect(render).not.toContain("syncCarRecordFinance");
    expect(render).not.toContain("personalFinanceTransactions");
  });

  it("o botão de gasolina da Fase 45 continua no Resumo", () => {
    expect(page).toContain('id="car-fuel-open"');
    expect(page).toContain("Adicionar gasolina");
    expect(app).toContain("buildCarFuelRecord(amountCents, localDateInputValue(), createFinanceItemId())");
  });
});

describe("Fase 46 — lista inicial sugerida, só uma vez", () => {
  it("nasce com itens comuns de segurança/desgaste, todos a verificar e sem data/km inventados", () => {
    const { agenda: seeded, seeded: didSeed } = agenda.carMaintenanceEnsureAgenda(
      agenda.carMaintenanceInitialAgenda(), makeId, NOW);
    expect(didSeed).toBe(true);
    expect(seeded.initialized).toBe(true);
    const names = seeded.items.map((item) => item.name);
    for (const expected of ["Óleo do motor", "Filtro de óleo", "Pastilhas de freio", "Pneus",
      "Correia dentada", "Bateria", "Alinhamento e balanceamento", "Fluido de freio",
      "Líquido de arrefecimento (radiador)", "Velas de ignição"]) {
      expect(names).toContain(expected);
    }
    for (const item of seeded.items) {
      expect(item.status).toBe("check");
      expect(item.dueDate).toBeNull();
      expect(item.dueKm).toBeNull();
      expect(item.lastDoneDate).toBeNull();
      expect(item.suggested).toBe(true);
    }
    // Recém-sugerida não tem updatedAt: nunca sobrescreve agenda real.
    expect(seeded.updatedAt).toBeNull();
    expect(page).toContain("A lista inicial é só uma sugestão");
    expect(page).toContain("sem nenhuma data ou km inventados");
  });

  it("não recria a lista a cada abertura nem ressuscita item excluído", () => {
    const seeded = seededAgenda();
    const again = agenda.carMaintenanceEnsureAgenda(seeded, makeId, NOW);
    expect(again.seeded).toBe(false);
    expect(again.agenda.items).toHaveLength(seeded.items.length);
    // Ele excluiu tudo de propósito: continua vazia, sem ressuscitar.
    const emptied = agenda.carMaintenanceTouch({ ...seeded, items: [] }, NOW);
    const afterDelete = agenda.carMaintenanceEnsureAgenda(emptied, makeId, NOW);
    expect(afterDelete.seeded).toBe(false);
    expect(afterDelete.agenda.items).toEqual([]);
    // Excluir um item sugerido também não o traz de volta.
    const withoutOil = agenda.carMaintenanceTouch(
      { ...seeded, items: seeded.items.filter((item) => item.name !== "Óleo do motor") }, NOW);
    const reopened = agenda.carMaintenanceEnsureAgenda(withoutOil, makeId, NOW);
    expect(reopened.agenda.items.map((item) => item.name)).not.toContain("Óleo do motor");
  });
});

describe("Fase 46 — situação calculada por data e por km", () => {
  const item = (overrides) => ({
    id: "x", name: "Óleo do motor", status: "ok", dueDate: null, dueKm: null, ...overrides
  });

  it("data passada é vencido, até 30 dias é próximo, longe é em dia", () => {
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueDate: "2026-12-12" }), TODAY, null)).toBe("overdue");
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueDate: "2026-12-13" }), TODAY, null)).toBe("soon");
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueDate: "2027-01-12" }), TODAY, null)).toBe("soon");
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueDate: "2027-01-13" }), TODAY, null)).toBe("ok");
    expect(agenda.carMaintenanceDaysUntil("2027-01-12", TODAY)).toBe(30);
    expect(agenda.carMaintenanceDaysUntil("2026-12-12", TODAY)).toBe(-1);
  });

  it("km passado é vencido, até 1.000 km é próximo, sem km atual não inventa", () => {
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueKm: 149999 }), TODAY, 150000)).toBe("overdue");
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueKm: 150000 }), TODAY, 150000)).toBe("soon");
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueKm: 151000 }), TODAY, 150000)).toBe("soon");
    expect(agenda.carMaintenanceEffectiveStatus(item({ dueKm: 151001 }), TODAY, 150000)).toBe("ok");
    // Sem km atual informado, o vencimento por km não vira alarme.
    expect(agenda.carMaintenanceEffectiveStatus(item({ status: "check", dueKm: 1000 }), TODAY, null)).toBe("check");
  });

  it("vencimento manda sobre o marcado na mão, e o marcado vale sem vencimento", () => {
    expect(agenda.carMaintenanceEffectiveStatus(item({ status: "done", dueDate: "2026-01-01" }), TODAY, null)).toBe("overdue");
    expect(agenda.carMaintenanceEffectiveStatus(item({ status: "check", dueDate: "2026-12-20" }), TODAY, null)).toBe("soon");
    expect(agenda.carMaintenanceEffectiveStatus(item({ status: "overdue", dueDate: "2027-12-20" }), TODAY, null)).toBe("overdue");
    expect(agenda.carMaintenanceEffectiveStatus(item({ status: "check" }), TODAY, null)).toBe("check");
    expect(agenda.carMaintenanceEffectiveStatus(item({ status: "done" }), TODAY, null)).toBe("done");
  });

  it("ordena vencido, próximo, a verificar, em dia, feito; e resume as contagens", () => {
    const items = [
      item({ id: "feito", name: "Bateria", status: "done" }),
      item({ id: "emdia", name: "Velas de ignição", status: "ok", dueDate: "2027-06-01" }),
      item({ id: "verificar", name: "Pneus", status: "check" }),
      item({ id: "proximo", name: "Óleo do motor", status: "ok", dueDate: "2026-12-20" }),
      item({ id: "vencido", name: "Pastilhas de freio", status: "ok", dueDate: "2026-11-01" })
    ];
    expect(agenda.carMaintenanceSortItems(items, TODAY, null).map((entry) => entry.id))
      .toEqual(["vencido", "proximo", "verificar", "emdia", "feito"]);
    expect(agenda.carMaintenanceSummary(items, TODAY, null))
      .toEqual({ overdue: 1, soon: 1, check: 1, ok: 1, done: 1, total: 5, pending: 4, completed: 1 });
    // O resuminho fica na própria página de Manutenção.
    expect(page).toContain('id="car-maintenance-summary"');
    expect(app).toContain("carMaintenanceSummary(agenda.items, today, agenda.currentKm)");
  });
});

describe("Fase 46 — adicionar, editar, feito e excluir", () => {
  it("adiciona item com nome, situação, vencimento e observação, sem valor", () => {
    const created = agenda.carMaintenanceBuildItem({
      name: "  Amortecedores  ", status: "check", dueDate: "2027-03-01",
      dueKm: 160000, intervalMonths: 12, intervalKm: null, note: "barulho na frente"
    }, null, makeId, NOW);
    expect(created.name).toBe("Amortecedores");
    expect(created.status).toBe("check");
    expect(created.dueDate).toBe("2027-03-01");
    expect(created.dueKm).toBe(160000);
    expect(created.intervalMonths).toBe(12);
    expect(created.note).toBe("barulho na frente");
    expect(created).not.toHaveProperty("amountCents");
    expect(agenda.carMaintenanceBuildItem({ name: "   " }, null, makeId, NOW)).toBeNull();
    expect(agenda.carMaintenanceBuildItem({ name: "X", dueDate: "01/03/2027" }, null, makeId, NOW)).toBeNull();
  });

  it("editar mantém id e histórico da última vez, e tira o selo de sugerido", () => {
    const existing = agenda.carMaintenanceBuildItem(
      { name: "Óleo do motor", status: "check" }, null, makeId, NOW);
    existing.lastDoneDate = "2026-06-01";
    existing.suggested = true;
    const edited = agenda.carMaintenanceBuildItem({
      name: "Óleo do motor", status: "ok", dueDate: "2027-01-10", dueKm: null,
      intervalMonths: 6, intervalKm: 10000, note: ""
    }, existing, makeId, NOW);
    expect(edited.id).toBe(existing.id);
    expect(edited.lastDoneDate).toBe("2026-06-01");
    expect(edited.suggested).toBe(false);
    expect(app).toContain('editCarMaintenanceItem(button.dataset.carMaintenanceId)');
  });

  it("marcar como feito registra a data e aceita o próximo vencimento", () => {
    const item = agenda.carMaintenanceBuildItem(
      { name: "Óleo do motor", status: "overdue", dueDate: "2026-12-01", intervalMonths: 6, intervalKm: 10000 },
      null, makeId, NOW);
    const suggestion = agenda.carMaintenanceNextDueSuggestion(item, TODAY, 145000);
    expect(suggestion).toEqual({ dueDate: "2027-06-13", dueKm: 155000 });
    const done = agenda.carMaintenanceMarkDone(item, {
      doneDate: TODAY, doneKm: 145000,
      nextDueDate: suggestion.dueDate, nextDueKm: suggestion.dueKm
    }, NOW);
    expect(done.lastDoneDate).toBe(TODAY);
    expect(done.lastDoneKm).toBe(145000);
    expect(done.dueDate).toBe("2027-06-13");
    expect(done.dueKm).toBe(155000);
    expect(done.status).toBe("ok");
    // Sem próximo vencimento, fica simplesmente "feito".
    const donePlain = agenda.carMaintenanceMarkDone(item, { doneDate: TODAY }, NOW);
    expect(donePlain.status).toBe("done");
    expect(donePlain.dueDate).toBeNull();
    expect(agenda.carMaintenanceMarkDone(item, { doneDate: "13/12/2026" }, NOW)).toBeNull();
    expect(page).toContain('id="car-maintenance-done-modal"');
    expect(app).toContain("carMaintenanceNextDueSuggestion(item, today, agenda.currentKm)");
  });

  it("excluir pede confirmação e não mexe nos registros do carro", () => {
    const remove = app.match(/function deleteCarMaintenanceItem\(itemId\) \{[\s\S]*?\n\}/)?.[0];
    expect(remove).toBeTruthy();
    expect(remove).toContain("window.confirm");
    expect(remove).toContain("da agenda de manutenção?");
    expect(remove).not.toContain("carData.records");
    expect(remove).not.toContain("deleteVehicleRecord");
  });

  it("somar meses respeita o fim do mês", () => {
    expect(agenda.carMaintenanceAddMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(agenda.carMaintenanceAddMonths("2026-12-13", 6)).toBe("2027-06-13");
    expect(agenda.carMaintenanceAddMonths("2026-12-13", 0)).toBeNull();
    expect(agenda.carMaintenanceFormatDate("2027-01-05")).toBe("05/01/2027");
  });
});

describe("Fase 46 — persistência no JSON já sincronizado, sem migração", () => {
  it("a agenda vive em studyProgress.carMaintenance e sobrevive à normalização", () => {
    expect(app).toContain("carMaintenance: carMaintenanceInitialAgenda()");
    expect(app).toContain("carMaintenance: normalizeCarMaintenanceAgenda(value.carMaintenance)");
    const seeded = seededAgenda();
    const roundTrip = agenda.normalizeCarMaintenanceAgenda(JSON.parse(JSON.stringify(seeded)));
    expect(roundTrip.initialized).toBe(true);
    expect(roundTrip.items).toHaveLength(seeded.items.length);
    // Lixo não vira item, e item sem nome/id é descartado.
    expect(agenda.normalizeCarMaintenanceAgenda({ initialized: true, items: [{ name: "Sem id" }, null, "x"] }).items)
      .toEqual([]);
    expect(agenda.normalizeCarMaintenanceAgenda(null)).toEqual(agenda.carMaintenanceInitialAgenda());
  });

  it("salvar a agenda usa o caminho de sincronização que já existe", () => {
    const save = app.match(/function saveCarMaintenanceAgenda\(message\) \{[\s\S]*?\n\}/)?.[0];
    expect(save).toBeTruthy();
    expect(save).toContain("saveStudyProgress()");
    expect(save).not.toContain("upsertVehicleRecord");
    expect(save).not.toContain("saveVehicle");
  });

  it("no login e no tempo real, a agenda mais recente ganha sem apagar a outra", () => {
    const seeded = seededAgenda();
    const edited = agenda.carMaintenanceTouch(
      { ...seeded, items: seeded.items.slice(0, 3) }, "2026-12-13T23:00:00.000Z");
    // Conta sem agenda + aparelho com agenda: fica a do aparelho.
    expect(agenda.carMaintenanceReconcile(edited, agenda.carMaintenanceInitialAgenda()).source).toBe("local");
    // Aparelho recém-sugerido não sobrescreve a agenda da conta.
    expect(agenda.carMaintenanceReconcile(seeded, edited).source).toBe("remote");
    // Edição mais nova neste aparelho ganha da conta mais antiga.
    const newer = agenda.carMaintenanceTouch(edited, "2026-12-14T10:00:00.000Z");
    expect(agenda.carMaintenanceReconcile(newer, edited).source).toBe("local");
    expect(app).toContain("carMaintenanceReconcile(localMaintenanceAgenda, studyProgress.carMaintenance)");
  });
});

describe("Fase 46 — lista paginada e visual", () => {
  it("reaproveita a paginação genérica da Fase 42, 5 por página", () => {
    expect(app).toContain('applyListPagination(list, "car-maintenance", 5)');
    expect(page).toContain('id="car-maintenance-list"');
  });

  it("selos coloridos por situação nos dois temas, botões grandes", () => {
    for (const status of ["overdue", "soon", "check", "ok", "done"]) {
      expect(styles).toContain(`.car-maintenance-seal.is-${status}`);
      expect(darkStyles).toContain(`.car-maintenance-seal.is-${status}`);
    }
    expect(styles).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(styles).toContain(".car-maintenance-actions .subtle-button");
    expect(darkStyles).toContain("var(--tema-ouro)");
  });

  it("service worker sobe para v30 para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v93");
  });
});
