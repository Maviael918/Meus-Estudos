// Fase 108 — item pendente/a verificar/comprar não aparece ativado/concluído.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const dark = readFileSync(new URL("../tema-escuro.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");
const pureBlock = app.match(/const CAR_MAINTENANCE_SOON_DAYS[\s\S]*?\/\/ Fim do bloco puro da Fase 46\./)?.[0];
const m = new Function(`${pureBlock}\n; return { carMaintenancePresentation, carMaintenanceNextPendingId, carMaintenanceBuildItem, carMaintenanceMarkDone, carMaintenanceSummary };`)();
const TODAY="2026-12-24";
const item=(o)=>({id:"x",name:"Peça",status:"check",dueDate:null,dueKm:null,lastDoneDate:null,...o});
describe("Fase 108 — pendente não é concluído",()=>{
  it("item futuro a verificar/comprar é pendente, sem selo de feito",()=>{
    const p=m.carMaintenancePresentation(item({dueDate:"2027-03-01"}),TODAY,null);
    expect(p.pending).toBe(true); expect(p.seal).toContain("⏳ Pendente"); expect(p.seal).not.toContain("✅");
  });
  it("próximo vencimento após feito continua pendente (não ativado/em dia verde)",()=>{
    const done=m.carMaintenanceMarkDone(item({intervalMonths:6}),{doneDate:"2026-12-01",nextDueDate:"2027-06-01"},"2026-12-01T00:00:00Z");
    const p=m.carMaintenancePresentation(done,TODAY,null);
    expect(p.pending).toBe(true); expect(p.seal).toContain("ainda não feito");
  });
  it("concluído só marcado como feito, com data no selo",()=>{
    const done=m.carMaintenanceMarkDone(item({}),{doneDate:"2026-12-20"},"2026-12-20T00:00:00Z");
    const p=m.carMaintenancePresentation(done,TODAY,null);
    expect(p.kind).toBe("done"); expect(p.seal).toBe("✅ Concluído em 20/12/2026");
    const born=m.carMaintenanceBuildItem({name:"Nova peça",status:"done",dueDate:"2027-01-10"},null,()=>"n1","2026-12-24T00:00:00Z");
    expect(born.status).toBe("check");
    expect(m.carMaintenancePresentation(born,TODAY,null).pending).toBe(true);
  });
  it("próximo item é o primeiro pendente; concluído não é próximo",()=>{
    const items=[item({id:"done",status:"done",lastDoneDate:"2026-12-01"}),item({id:"next",dueDate:"2027-01-05"}),item({id:"later",dueDate:"2027-05-01"})];
    expect(m.carMaintenanceNextPendingId(items,TODAY,null)).toBe("next");
    expect(m.carMaintenanceSummary(items,TODAY,null).pending).toBe(2);
  });
  it("tela separa estados e botão não finge feito; cache v93",()=>{
    expect(page).toContain("⏳ Não — pendente, a verificar ou comprar");
    expect(page).toContain("só vira <strong>✅ concluído</strong>");
    expect(app).toContain('done.textContent = "Marcar como feito"');
    expect(app).not.toContain('done.textContent = "✅ Feito"');
    expect(app).toContain("▶ Próximo item — ainda não feito");
    expect(dark).toContain(".car-maintenance-item.is-next");
    expect(sw).toContain("meus-estudos-v93");
  });
});
