// Fase 41 — "História da bebida": conteúdo educativo acessível a partir
// da lei do álcool no Tribunal. Slides simples, linguagem fácil e
// analogias, no estilo das aulas da Fase 38 (texto curto, até 280
// caracteres por slide). Fatos gerais, tom sério e respeitoso, sem
// moralismo pesado, sem diagnóstico e sem nenhum dado de saúde dele —
// a Saúde continua local e privado. Os vídeos foram verificados um
// a um (título e canal conferidos na página de cada um em 2026-12-12).
(function () {
const historia = {
title: "História da bebida",
intro: "De onde a bebida veio, o que ela causou e vídeos para entender melhor. Sem bronca: só conhecimento para a cabeça fria decidir.",
slides: [
{
title: "Uma bebida muito antiga",
text: "Ninguém sabe o dia exato, mas há cerca de 9 mil anos já havia bebida fermentada na China, feita de arroz, mel e frutas. Onde havia fruta madura e grão guardado, o povo descobriu a fermentação.",
analogy: "É mais velha que a escrita: a bebida acompanha a humanidade desde o começo das aldeias."
},
{
title: "Virou hábito de todo dia",
text: "No Egito antigo, cerveja era comida e salário: quem construía as pirâmides recebia cerveja na ração. Na Grécia e em Roma, o vinho estava em toda mesa. Beber virou parte da vida social.",
analogy: "Era como o café de hoje: estava em toda casa, em toda reunião."
},
{
title: "A indústria aprendeu a vender",
text: "Com a destilação surgiram bebidas muito mais fortes: cachaça, uísque, vodca. Depois vieram as fábricas e a propaganda, ligando a bebida a festa, amizade e sucesso. Vender virou um negócio gigante.",
analogy: "O anúncio mostra a festa; ninguém mostra a conta do dia seguinte."
},
{
title: "O que ela faz no corpo",
text: "O álcool mexe com o cérebro — julgamento, memória e equilíbrio —, sobrecarrega o fígado, que pode inflamar e endurecer (cirrose), e aumenta o risco para o coração e para vários cânceres. Também rouba o sono de verdade.",
analogy: "É como um empréstimo: a sensação boa vem na hora, e o corpo cobra depois, com juros."
},
{
title: "O que ela causou nas famílias e nas ruas",
text: "Brigas, violência dentro de casa, dinheiro que some e acidentes de trânsito: boa parte disso tem álcool no meio. No Brasil, a Lei Seca de 2008 nasceu porque beber e dirigir matava demais.",
analogy: "Uma taça a mais pode custar o que nenhum dinheiro compra de volta."
},
{
title: "Dependência é doença, não falta de vergonha",
text: "Com o tempo, o cérebro se acostuma e pede mais: isso é dependência, uma condição de saúde que tem tratamento. Psicólogo, médico, CAPS e grupos como o AA ajudam muita gente a sair.",
analogy: "É como uma estrada que vira trilha de tanto passar: dá para abrir outro caminho, com ajuda."
},
{
title: "Conhecimento é defesa",
text: "Quem conhece a história da bebida enxerga o truque: ela promete alívio rápido e entrega uma conta longa. A lei que você escreveu com a cabeça fria é a sua defesa — o Tribunal só guarda o que você decidiu.",
analogy: "Saber como o anzol funciona não tira a fome, mas ajuda a não morder."
}
],
videos: [
{
title: "Uma breve história do álcool",
channel: "TED-Ed (Rod Phillips) — com legenda em português",
url: "https://www.youtube.com/watch?v=y5XEwTDlriE",
note: "Animação curta: 9 mil anos de história da bebida."
},
{
title: "ÁLCOOL: existe DOSE SEGURA para consumo de bebidas alcoólicas?",
channel: "Dr. Samuel Dalle Laste",
url: "https://www.youtube.com/watch?v=Jqy1bmc0ZdM",
note: "O que o álcool faz no corpo, explicado por um médico."
},
{
title: "DEPENDÊNCIA QUÍMICA DE ÁLCOOL | SÉRIE SAÚDE BRASIL",
channel: "TV Saúde Brasil",
url: "https://www.youtube.com/watch?v=Wb9mY30DqUo",
note: "Dependência e as consequências para a saúde e para a sociedade."
},
{
title: "Alcoolismo | Dicas de Saúde",
channel: "Drauzio Varella",
url: "https://www.youtube.com/watch?v=DoMm9a_QEKE",
note: "Os problemas que caracterizam o alcoolismo, sem rodeio."
}
]
};
if (typeof window !== "undefined") window.tribunalHistoriaBebida = historia;
})();
/* Fase experimental: card de debate embutido no JS já carregado pelo Tribunal.
* Deferido até DOMContentLoaded: app.js declara o modelo antes de instalarmos
* extensões. Não toca leis, votos, prazos ou decisões. */
(() => {
if (typeof document === "undefined") return;
const start = () => {
try {
const KEY = "meus-estudos-tribunal-debate-v1";
const DEBATE_ID = "debate-revisao-regras-em-teste-20261225";
const SEED_ID = `${DEBATE_ID}-leon`;
const SEED = { id: SEED_ID, author: "leon", text: "Malaca, queria propor uma revisão das regras que estão em teste por um prazo definido — por exemplo, 14 dias — com metas pequenas, um registro simples dos obstáculos e uma revisão ao fim do período, sem punição automática por não cumprir. A ideia é reduzir a sobrecarga e ajustar as regras ao cotidiano, sem presumir que isso tenha efeito clínico. Como podemos fechar brechas sem deixar o sistema rígido demais?", createdAt: "2026-12-25T18:00:00.000Z" };
if (typeof normalizeTribunalData !== "function" || !Array.isArray(TRIBUNAL_PAGES) || !tribunalData) return;
const authors = new Set(["leon", "malaca-manual", "maviael-manual"]);
const clean = (value) => (Array.isArray(value) ? value : []).filter((d) => d && typeof d.id === "string").map((d) => ({ id: d.id.slice(0, 80), title: typeof d.title === "string" ? d.title.slice(0, 120) : "Debate", messages: (Array.isArray(d.messages) ? d.messages : []).filter((m) => m && typeof m.id === "string" && authors.has(m.author) && typeof m.text === "string" && m.text.trim()).slice(-100).map((m) => ({ id: m.id.slice(0, 100), author: m.author, text: m.text.trim().slice(0, 2000), createdAt: typeof m.createdAt === "string" ? m.createdAt.slice(0, 30) : "" })) }));
const ensureSeed = (value) => {
const debates = clean(value); let d = debates.find((item) => item.id === DEBATE_ID);
if (!d) { d = { id: DEBATE_ID, title: "Revisar regras em teste sem sobrecarregar", messages: [] }; debates.unshift(d); }
if (!d.messages.some((m) => m.id === SEED_ID)) d.messages.unshift(SEED);
return debates;
};
let cached = [];
try { cached = ensureSeed(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { cached = ensureSeed([]); }
const baseNormalize = normalizeTribunalData;
normalizeTribunalData = function debateSafeNormalize(value) {
const result = baseNormalize(value);
result.debates = ensureSeed(Array.isArray(value?.debates) ? value.debates : cached);
return result;
};
tribunalData = normalizeTribunalData({ ...tribunalData, debates: cached });
persistTribunalData();
try { localStorage.setItem(KEY, JSON.stringify(tribunalData.debates)); } catch { /* o Tribunal principal permanece intacto */ }
if (!TRIBUNAL_PAGES.includes("debate")) TRIBUNAL_PAGES.push("debate");
const hasMessages = (data) => Array.isArray(data?.debates) && data.debates.some((d) => (d.messages || []).some((m) => m.id !== SEED_ID));
const baseHas = tribunalSyncStateHasContent;
tribunalSyncStateHasContent = (data) => baseHas(data) || hasMessages(data);
let uploadMergedDebate = false;
const baseResolve = tribunalResolveSync;
tribunalResolveSync = function debateMerge(local, remote, options) {
const decision = baseResolve(local, remote, options);
if (!remote?.data || !decision?.data) return decision;
const chosen = clean(decision.data.debates); let changed = false;
for (const other of clean((decision.action === "use-remote" ? local?.data : remote.data)?.debates)) {
let dest = chosen.find((d) => d.id === other.id);
if (!dest) { dest = { ...other, messages: [] }; chosen.push(dest); }
const ids = new Set(dest.messages.map((m) => m.id));
for (const m of other.messages) if (!ids.has(m.id)) { dest.messages.push(m); ids.add(m.id); changed = true; }
dest.messages = dest.messages.slice(-100);
}
if (!changed) return decision;
if (decision.action === "use-remote") uploadMergedDebate = true;
return { ...decision, data: { ...decision.data, debates: chosen } };
};
const baseSync = tribunalSyncNow;
tribunalSyncNow = async function debateSync(options) {
uploadMergedDebate = false;
const result = await baseSync(options);
// Re-upload a newer-remote merge through the app's existing save path.
if (result && uploadMergedDebate) { uploadMergedDebate = false; saveTribunalData(); }
if (tribunalData?.debates) { try { localStorage.setItem(KEY, JSON.stringify(tribunalData.debates)); } catch {} }
return result;
};
const tribunal = document.getElementById("tribunal");
const nav = tribunal?.querySelector(".tribunal-tabs");
const pageHost = tribunal?.querySelector(".tribunal-page")?.parentElement;
if (!nav || !pageHost) return;
const tab = document.createElement("button"); tab.type = "button"; tab.className = "tribunal-tab"; tab.dataset.tribunalPage = "debate"; tab.setAttribute("aria-pressed", "false"); tab.textContent = "💬 Debate"; nav.append(tab);
const page = document.createElement("div"); page.className = "tribunal-page hidden"; page.id = "tribunal-page-debate";
const card = document.createElement("section"); card.className = "panel bemestar-card bemestar-wide-card";
const title = document.createElement("h3"); title.textContent = "💬 Debate: regras em teste";
const intro = document.createElement("p"); intro.textContent = "Ideias para conversar — sem efeito nas leis, nos votos ou nas decisões.";
const list = document.createElement("div"); list.setAttribute("aria-live", "polite");
const form = document.createElement("form"); form.className = "tribunal-debate-form";
const authorLabel = document.createElement("label"); authorLabel.textContent = "Quem está sendo registrado?";
const author = document.createElement("select");
for (const [value, label] of [["malaca-manual", "Malaca — resposta registrada manualmente pelo usuário"], ["leon", "Leon — mensagem registrada manualmente"], ["maviael-manual", "Maviael — anotação manual"]]) { const opt = document.createElement("option"); opt.value = value; opt.textContent = label; author.append(opt); }
const textLabel = document.createElement("label"); textLabel.textContent = "Resposta ou próxima fala";
const input = document.createElement("textarea"); input.maxLength = 2000; input.rows = 4; input.required = true;
const submit = document.createElement("button"); submit.type = "submit"; submit.className = "primary-button"; submit.textContent = "＋ Registrar fala nesta pauta";
const note = document.createElement("p"); note.textContent = "Não há resposta automática de Malaca. Uma fala atribuída a ela só aparece quando você a registra manualmente.";
form.append(authorLabel, author, textLabel, input, submit); card.append(title, intro, list, form, note); page.append(card); pageHost.append(page);
const style = document.createElement("style"); style.textContent = ".tribunal-debate-form{display:grid;gap:10px;margin-top:12px}.tribunal-debate-form textarea,.tribunal-debate-form select{box-sizing:border-box;width:100%;min-height:52px;padding:12px;font:inherit}.tribunal-debate-form textarea{min-height:120px}.tribunal-debate-item{padding:12px;margin:10px 0;border:1px solid #8290a3;border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere}"; document.head.append(style);
function render() { list.replaceChildren(); for (const d of clean(tribunalData.debates)) { const h = document.createElement("h4"); h.textContent = d.title; list.append(h); for (const m of d.messages) { const item = document.createElement("article"); item.className = "tribunal-debate-item"; const who = document.createElement("strong"); who.textContent = m.author === "leon" ? "Leon — registrado" : m.author === "malaca-manual" ? "Malaca — resposta registrada manualmente pelo usuário" : "Maviael — anotação manual"; const body = document.createElement("p"); body.textContent = m.text; item.append(who, body); list.append(item); } } }
const baseRender = renderTribunal;
renderTribunal = function (...args) { const result = baseRender.apply(this, args); render(); return result; };
tab.addEventListener("click", () => showTribunalPage("debate"));
document.getElementById("tribunal-debate-open")?.addEventListener("click", () => showTribunalPage("debate"));
form.addEventListener("submit", (event) => { event.preventDefault(); const value = input.value.trim(); if (!value || !authors.has(author.value)) return; const d = tribunalData.debates.find((item) => item.id === DEBATE_ID); d.messages.push({ id: crypto.randomUUID?.() || `debate-${Date.now()}`, author: author.value, text: value.slice(0, 2000), createdAt: new Date().toISOString() }); d.messages = d.messages.slice(-100); tribunalData.debates = clean(tribunalData.debates); try { localStorage.setItem(KEY, JSON.stringify(tribunalData.debates)); } catch {} if (saveTribunalData()) { input.value = ""; render(); } });
render();
} catch (error) { console.error("Extensão de debate não foi ativada; dados do Tribunal preservados.", error); }
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
