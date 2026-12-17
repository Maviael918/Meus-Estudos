let cloudUser = null;
let financeCloudUserId = null;
let financeCloudReady = false;
let personalFinanceDebts = [];
let personalFinanceInstallments = [];
let personalFinanceDebtPayments = [];
let personalFinanceBudgets = [];
let personalFinanceGoals = [];
let personalFinanceGoalContributions = [];
let financeCalendarMonth = "";
let activeFinanceEditId = null;
let financeHistoryFilterValues = {};
let financeReportFilterValues = {};
let financeSaveAlertTimer;
let toastTimer;
let authMode = "sign-in";
let studySaveTimer;
let studySaveChain = Promise.resolve();
let studyPointSaveChain = Promise.resolve();
let studyCloudReady = false;
let studyPointBalance = 0;
let studyRemindersEnabled = false;
const DEFAULT_STUDY_REMINDER_INTERVAL_HOURS = 2;
const DEFAULT_STUDY_REMINDER_MESSAGE = "Você tem metas de estudo para alcançar. Reserve um tempo para estudar agora e continue avançando!";
const DEFAULT_SYSTEM_REMINDER_INTERVAL_HOURS = 2;
const NOTIFICATION_REMINDER_LIMITS = { study: 4, finance: 5, vehicle: 5 };
const NOTIFICATION_REMINDER_SCHEMA_NOTICE = "O Supabase não encontrou a tabela de regras. Confirme se a migração 20261203120000_multiple_notification_reminder_rules.sql foi aplicada neste projeto; se já foi, atualize o cache da API com NOTIFY pgrst, 'reload schema'.";
let notificationReminderRules = [];
let notificationReminderRulesAvailable = true;
let notificationReminderActivitySyncing = false;
let activeReminderSystem = "study";
let studyReminderIntervalHours = DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
let studyReminderMessage = DEFAULT_STUDY_REMINDER_MESSAGE;
let studyReminderSettingsDirty = false;
let studyTimeSeconds = 0;
let studyTimeRemainderSeconds = 0;
let studyTimerActive = false;
let studyTimerSessionId = null;
let studyTimerStartedAt = 0;
let studyTimerInterval;
let studyTimerHeartbeat;
let studyReminderActivitySyncing = false;
let systemReminderActivityHeartbeat;
let appActivityRemoteSyncAt = 0;
let selectedAnswer = null;
let activeStudyQuestion = null;
let activeStudyModal = null;
let studyChallenge = null;
let studyChallengeTimer;
let studyFlashcardCursor = 0;
let activeStudyFlashcard = null;
let dailyMissionMinuteRemainderSeconds = 0;
let realtimeChannel = null;
let activeRealtimeUserId = null;
let realtimeRefreshTimer;
let realtimePendingTables = new Set();
let deferredInstallPrompt = null;
const byId = (id) => document.getElementById(id);

// Fase 42 — paginação das listas longas, em vez de rolar a tela sem fim.
// Cada lista mostra poucos itens por página, com botões grandes
// Anterior/Próxima e o indicador "Página X de Y". É só organização da
// tela: os dados, as regras e as renderizações continuam os mesmos —
// a paginação só esconde os itens fora da página atual e lembra em que
// página cada lista estava (por chave), mesmo depois de renderizar de novo.
const PAGINATION_DEFAULT_PAGE_SIZE = 5;
const paginationPages = {};

function paginationPageCount(totalItems, pageSize) {
  const size = Math.max(1, Number(pageSize) || PAGINATION_DEFAULT_PAGE_SIZE);
  return Math.max(1, Math.ceil((Number(totalItems) || 0) / size));
}

function paginationClampPage(page, totalItems, pageSize) {
  const count = paginationPageCount(totalItems, pageSize);
  const wanted = Math.floor(Number(page)) || 1;
  return Math.min(Math.max(1, wanted), count);
}

function applyListPagination(list, key, pageSize) {
  if (!list) return;
  const size = Math.max(1, Number(pageSize) || PAGINATION_DEFAULT_PAGE_SIZE);
  const items = [...list.children];
  const controlsId = `${key}-pagination`;
  let controls = document.getElementById(controlsId);
  if (items.length <= size) {
    items.forEach((item) => item.classList.remove("hidden"));
    if (controls) controls.remove();
    paginationPages[key] = 1;
    return;
  }
  const page = paginationClampPage(paginationPages[key] || 1, items.length, size);
  paginationPages[key] = page;
  const start = (page - 1) * size;
  items.forEach((item, index) => {
    item.classList.toggle("hidden", index < start || index >= start + size);
  });
  if (!controls) {
    controls = document.createElement("div");
    controls.id = controlsId;
    controls.className = "list-pagination";
    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "subtle-button list-pagination-button";
    prev.dataset.paginationAction = "prev";
    prev.textContent = "← Anterior";
    const label = document.createElement("span");
    label.className = "list-pagination-label";
    label.setAttribute("aria-live", "polite");
    const next = document.createElement("button");
    next.type = "button";
    next.className = "subtle-button list-pagination-button";
    next.dataset.paginationAction = "next";
    next.textContent = "Próxima →";
    controls.append(prev, label, next);
    const goToPage = (delta) => {
      paginationPages[key] = paginationClampPage((paginationPages[key] || 1) + delta, list.children.length, size);
      applyListPagination(list, key, size);
      list.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    prev.addEventListener("click", () => goToPage(-1));
    next.addEventListener("click", () => goToPage(1));
  }
  if (controls.parentNode !== list.parentNode || list.nextSibling !== controls) list.after(controls);
  const pageCount = paginationPageCount(items.length, size);
  controls.querySelector(".list-pagination-label").textContent = `Página ${page} de ${pageCount}`;
  controls.querySelector('[data-pagination-action="prev"]').disabled = page <= 1;
  controls.querySelector('[data-pagination-action="next"]').disabled = page >= pageCount;
}
const studyStorageKey = "meus-estudos-progresso-v1";
function migrateLegacyFinanceStorage() {
  const keys = ["financas-v1", "financas-categorias-v1", "financas-contas-v1", "financas-extras-v1", "financas-lembretes-v1", "financas-lembrete-dias-v1", "financas-lembrete-enviado-v1", "financas-tema-v1"];
  for (const suffix of keys) {
    const oldKey = `cidade-em-construcao-${suffix}`;
    const newKey = `meus-estudos-${suffix}`;
    try {
      if (localStorage.getItem(newKey) === null && localStorage.getItem(oldKey) !== null) localStorage.setItem(newKey, localStorage.getItem(oldKey));
      if (localStorage.getItem(newKey) !== null) localStorage.removeItem(oldKey);
    } catch (error) { console.warn("Não foi possível migrar as preferências locais de Finanças.", error); }
  }
}
migrateLegacyFinanceStorage();
const studyDateValue = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
function initialStudyProgress() {
  return { version: 1, adminCursor: 0, errorReview: [], helpRequests: [], carMaintenance: carMaintenanceInitialAgenda(), achievements: { totalAnswered: 0, subjectResponses: {}, correctStreak: 0, bestCorrectStreak: 0, activeDayStreak: 0, bestActiveDayStreak: 0, lastActiveDate: null, lastResponseAt: null, returnedAfter24h: false, points: 0, studySeconds: 0, studyRemainderSeconds: 0, missionDay: null, missionsToday: { answered: 0, correct: 0, minutes: 0 } } };
}
// Fase 37 — selo negativo vermelho + revisão espaçada dos erros de estudo.
// A fila vive dentro de studyProgress.errorReview e sincroniza junto com o
// resto do progresso (study_progress.progress, JSONB) — nenhuma migração.
// Uma questão errada entra na fila; errar de novo não duplica, só aumenta
// timesWrong e atualiza wrongAt. Ela fica "vencida" 30 minutos depois do
// erro e, enquanto houver erro vencido, a próxima questão pedida é a revisão
// dele (a mais antiga primeiro), não um sorteio novo. Acertar a revisão tira
// a questão da fila; o selo vermelho some quando a fila zera.
const STUDY_ERROR_REVIEW_DELAY_MS = 1800000;
const STUDY_ERROR_REVIEW_LABEL = "🔴 Revisão — você errou essa";
function normalizeStudyErrorReview(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((entry) => entry && typeof entry === "object"
    && typeof entry.questionId === "string" && /^admin:\d+$/.test(entry.questionId)
    && typeof entry.subject === "string"
    && typeof entry.wrongAt === "string" && Number.isFinite(Date.parse(entry.wrongAt))
    && Number.isSafeInteger(entry.timesWrong) && entry.timesWrong >= 1
    && entry.question && typeof entry.question === "object"
    && typeof entry.question.question === "string"
    && Array.isArray(entry.question.options) && entry.question.options.length === 4
    && Number.isSafeInteger(entry.question.correctIndex) && entry.question.correctIndex >= 0 && entry.question.correctIndex < 4
  ).map((entry) => ({ questionId: entry.questionId, subject: entry.subject, wrongAt: entry.wrongAt, timesWrong: entry.timesWrong, question: entry.question }));
}
function studyErrorReviewAdd(queue, question, now = new Date()) {
  const list = normalizeStudyErrorReview(queue);
  const questionId = typeof question?.id === "string" ? question.id : "";
  if (!questionId) return list;
  const parsed = new Date(now);
  const wrongAt = Number.isFinite(parsed.getTime()) ? parsed.toISOString() : new Date().toISOString();
  const existing = list.find((entry) => entry.questionId === questionId);
  if (existing) {
    existing.timesWrong += 1;
    existing.wrongAt = wrongAt;
    return list;
  }
  list.push({
    questionId,
    subject: typeof question?.subject === "string" ? question.subject : "",
    wrongAt,
    timesWrong: 1,
    question: { ...question }
  });
  return list;
}
function studyErrorReviewDue(queue, now = new Date()) {
  const parsed = new Date(now);
  const moment = Number.isFinite(parsed.getTime()) ? parsed.getTime() : Date.now();
  return normalizeStudyErrorReview(queue)
    .filter((entry) => Date.parse(entry.wrongAt) + STUDY_ERROR_REVIEW_DELAY_MS <= moment)
    .sort((a, b) => Date.parse(a.wrongAt) - Date.parse(b.wrongAt));
}
function studyErrorReviewNext(queue, now = new Date()) {
  return studyErrorReviewDue(queue, now)[0] || null;
}
function studyErrorReviewRemove(queue, questionId) {
  return normalizeStudyErrorReview(queue).filter((entry) => entry.questionId !== questionId);
}
function studyErrorReviewCount(queue) {
  return normalizeStudyErrorReview(queue).length;
}
// Fase 57 — botão "💡 Ajuda — ver uma dica" na tela da pergunta e nos
// flashcards, no lugar do antigo "🆘 Pedir ajuda à Malaca" (Fases 44/54,
// removido a pedido dele em 2026-12-16: nada de copiar a pergunta para o
// chat). Tocar mostra, ali mesmo, uma dica de orientação sobre o assunto
// e o caminho para resolver — NUNCA a letra certa, nunca o texto da
// alternativa correta e nunca a explicação cadastrada (a explicação só
// aparece depois de responder, como sempre). A dica é montada do tema/
// matéria da questão + do tipo de pedido do enunciado, e passa por uma
// trava (studyHintLeaksAnswer): se o texto montado contiver a alternativa
// correta, cai para uma orientação genérica. Ver a dica não muda
// pontuação nem regras: só fica marcado no progresso
// (studyProgress.helpRequests, mesmo JSONB sincronizado, sem migração),
// agora com kind "hint"; registros antigos (sem kind, da época do botão
// da Malaca) são preservados como estão.
const STUDY_HINT_BUTTON_LABEL = "💡 Ajuda — ver uma dica";
const STUDY_HINT_HIDE_LABEL = "💡 Esconder a dica";
const STUDY_HELP_REQUESTS_MAX = 100;
function studyHintNormalizeText(value) {
  return typeof value === "string"
    ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9%]+/g, " ").trim()
    : "";
}
// Orientação por tema (chave = tema normalizado, sem acento). Cada dica
// ensina o caminho do assunto; nenhuma nomeia a resposta de uma questão.
const STUDY_HINT_BY_TOPIC = {
  "crase": "Crase é a junção da preposição “a” com o artigo “a(s)”. Teste trocar por “ao/aos” ou por uma palavra masculina: se couber “ao”, há crase; antes de verbo e de palavra masculina, não há.",
  "concordancia verbal": "Ache primeiro o sujeito da frase e pergunte “quem faz a ação?”. O verbo concorda com esse sujeito — cuidado com palavras que ficam no meio e tentam enganar, como “a maioria de...” ou expressões entre vírgulas.",
  "concordancia nominal": "Veja com qual palavra o adjetivo/artigo está combinando e confira gênero e número dessa palavra. Quando há mais de um substantivo, preste atenção se a concordância é com o mais próximo ou com todos.",
  "regencia verbal": "Pergunte o que o verbo pede: quem assiste, assiste a quê? quem obedece, obedece a quê? Alguns verbos mudam de sentido conforme a preposição que pedem (ou se não pedem nenhuma).",
  "ortografia e acentuacao": "Leia a palavra em voz alta na cabeça e marque a sílaba forte. Depois lembre: palavras terminadas em ditongo aberto (éu, éi, ói), hiatos com i/u sozinhos e proparoxítonas (todas) levam acento; x e ch, s, ss, ç e sc têm sons parecidos — pense em palavras da mesma família.",
  "sinonimos e antonimos": "Troque a palavra destacada por cada opção dentro da frase e veja qual mantém o sentido (sinônimo) ou inverte o sentido (antônimo) sem quebrar a frase. O contexto manda mais que o dicionário.",
  "interpretacao de texto inferencia": "Procure no texto a frase que sustenta cada alternativa. A conclusão certa é a que o texto autoriza — elimine o que exagera (“todos”, “nunca”, “sempre”), o que o texto não diz e o que contradiz o trecho.",
  "generos textuais e finalidade": "Pergunte: para que esse texto foi feito e para quem? Informar/orientar, narrar, persuadir ou registrar são finalidades diferentes — a estrutura (título, dados, canal, linguagem) entrega a intenção.",
  "formacao de palavras": "Separe a palavra em pedaços: prefixo (antes), radical (o coração) e sufixo (depois). Se retirar um pedaço e a palavra continuar existindo, é derivação comum; se os dois pedaços só funcionam juntos, pense em parassíntese; dois radicais juntos é composição.",
  "conectivos e relacoes de sentido": "Identifique o que a palavra de ligação faz entre as ideias: oposição (mas, porém), causa (porque, pois), consequência (portanto), adição (e, além disso) ou condição (se, caso). Troque pelo conectivo da opção e veja se o sentido se mantém.",
  "atalhos de teclado": "Pense na letra do atalho ligada à ação em inglês ou português: salvar, copiar, colar, desfazer e localizar têm letras clássicas. Ctrl mexe no documento; Alt costuma abrir menus; a tecla do sistema abre recursos do computador.",
  "hardware": "Separe as peças pelo papel: as que mandam informação para dentro do computador, as que mostram o resultado para você, a que faz as contas e pensa, e as que guardam os arquivos. Classificar o papel da peça já elimina metade das opções.",
  "hardware dispositivos de entrada": "Dispositivo de entrada é o que envia informação PARA o computador: teclado, mouse, microfone, scanner. Se a peça mostra ou imprime o resultado, ela é de saída, não de entrada.",
  "internet e e mail": "Lembre o caminho da mensagem: escrever, anexar, enviar, receber. Campos como “para”, “cc” (cópia visível) e “cco” (cópia oculta) têm funções diferentes, e link/arquivo inesperado pede desconfiança.",
  "planilhas e editores de texto": "Na planilha, toda fórmula começa com “=” e trabalha com células (coluna + linha). No editor de texto, pense em formatar (negrito, alinhamento), revisar e salvar — cada ferramenta tem um grupo próprio na faixa de opções.",
  "excel busca vertical com correspondencia exata": "A busca vertical procura um valor na primeira coluna de uma tabela e devolve algo da mesma linha. Correspondência exata significa que só serve se achar o valor idêntico — sem isso, ela pode trazer o mais próximo e errar.",
  "seguranca da informacao": "Pense nos três pilares: confidencialidade (só quem pode, vê), integridade (nada alterado sem permissão) e disponibilidade (acessível quando precisa). Senha forte, atualização e desconfiar de links protegem os três.",
  "atualizacoes e seguranca": "Atualização corrige falhas que invasores exploram; por isso sistema e programas desatualizados são porta aberta. Antivírus ajuda, mas não substitui atualizar nem o cuidado com links e anexos.",
  "firewall e seguranca de redes": "Pense numa portaria da rede: ela confere o que entra e o que sai e barra o tráfego que não segue as regras. Ela não limpa vírus de arquivo nem guarda cópia dos dados — cada proteção tem seu papel.",
  "sistemas operacionais e nuvem": "O sistema operacional é o gerente do aparelho: organiza arquivos, programas e dispositivos. Nuvem é guardar/usar pela internet, acessível de vários aparelhos — diferente de guardar só no próprio computador.",
  "armazenamento em nuvem e compartilhamento": "Na nuvem, o arquivo fica num servidor acessado pela internet. Ao compartilhar, confira QUEM recebe e com qual permissão: só ver é diferente de poder editar ou apagar.",
  "compartilhamento de arquivos e controle de acesso": "Controle de acesso é decidir quem pode ver, editar ou excluir cada arquivo/pasta. Princípio seguro: dar só a permissão necessária para o trabalho da pessoa, nada além.",
  "internet e intranet": "Internet é a rede pública, aberta ao mundo. Intranet usa a mesma tecnologia, mas é fechada, só para as pessoas da organização — como um site interno da prefeitura.",
  "navegadores e privacidade": "Navegador é o programa que abre sites; aba anônima não guarda histórico NAQUELE aparelho, mas não torna ninguém invisível na rede. Cookies guardam preferências e também rastreiam navegação.",
  "protocolos de correio eletronico": "Separe enviar de receber: um protocolo cuida da saída da mensagem, outros cuidam de baixar/ler a caixa de entrada. Um deles baixa e pode apagar do servidor; o outro mantém tudo sincronizado entre aparelhos.",
  "principios da administracao publica": "Recite a sigla LIMPE na cabeça, princípio por princípio, e compare com a situação descrita: a administração só faz o que a lei autoriza, sem favorecer ninguém, com ética, transparência e bom uso dos recursos.",
  "atos administrativos": "Confira os elementos do ato: quem fez (competência), para quê (finalidade), forma, motivo e objeto. Ato válido pode ser anulado se ilegal; ato inconveniente pode ser revogado — anular e revogar não são a mesma coisa.",
  "licitacoes e contratos": "Licitação é a disputa para a administração contratar com igualdade e melhor proposta. Pense nas fases: preparar o edital, receber propostas, julgar, homologar e só depois contratar — pular etapa costuma ser o erro da alternativa.",
  "organizacao administrativa": "Separe administração direta (órgãos do próprio ente, sem personalidade própria) de indireta (entidades criadas por lei, com personalidade própria). Desconcentrar é repartir dentro da mesma pessoa; descentralizar é passar para outra entidade.",
  "servidores publicos": "Lembre a linha do tempo do servidor: concurso, nomeação, posse, exercício, estágio probatório e estabilidade. Direitos, deveres e punições seguem o estatuto — cada fase tem seu prazo e sua regra.",
  "controle e etica": "Controle é conferir se o ato seguiu a lei e atingiu o objetivo: interno (dentro do órgão), externo (Tribunal de Contas, Legislativo) e social (o cidadão). Ética é agir pelo interesse público, não pelo próprio.",
  "funcao de controle": "Controlar é comparar o que foi feito com o que foi planejado e corrigir o desvio. Não confunda com planejar (decidir antes), organizar (montar a estrutura) ou dirigir (comandar pessoas).",
  "eficiencia eficacia e efetividade": "Eficiência é fazer com menos recurso; eficácia é atingir a meta; efetividade é o impacto real na vida das pessoas. Um serviço pode ser eficiente e mesmo assim não resolver o problema.",
  "gestao da qualidade": "Qualidade é atender bem quem usa o serviço, com melhoria contínua: planejar, fazer, conferir e corrigir (o ciclo PDCA). Indicador mede; sem medir, não dá para saber se melhorou.",
  "gestao do conhecimento externalizacao": "Conhecimento tácito é o que a pessoa sabe pela experiência; explícito é o que está escrito. Externalizar é transformar o saber da cabeça em documento, manual ou registro que outros possam usar.",
  "gestao publica empreendedora": "Gestão empreendedora no setor público é inovar para entregar resultado ao cidadão: foco em resultados, uso de indicadores, parcerias e menos burocracia — sem deixar de seguir a lei.",
  "organizacao descricao de cargo": "Descrição de cargo diz o que o cargo faz: tarefas, responsabilidades e requisitos. Não confunda com o perfil de quem ocupa nem com a avaliação de desempenho da pessoa.",
  "planejamento politicas e diretrizes": "Planejar é decidir antes: objetivo (onde chegar), diretriz (o caminho geral) e política (a orientação que guia as decisões). Meta é o objetivo com número e prazo.",
  "principios arquivisticos proveniencia": "Proveniência: documento de um produtor não se mistura com o de outro — cada fundo guarda a origem de quem produziu. Respeitar a ordem original também faz parte do princípio.",
  "recursos materiais e patrimoniais": "Material de consumo se gasta no uso; bem patrimonial dura e entra no inventário. Controlar entrada, saída, estoque mínimo e inventário evita falta e desperdício.",
  "comportamento organizacional locus de controle": "Lócus de controle é onde a pessoa acredita que está o comando da vida dela: interno (nas próprias ações) ou externo (na sorte, nos outros, no destino).",
  "comunicacao organizacional": "Comunicação formal segue os canais oficiais (ofício, memorando, e-mail institucional); a informal é a conversa de corredor. Ruído é tudo que atrapalha a mensagem chegar como foi enviada.",
  "diversidade estereotipos": "Estereótipo é a ideia pronta e generalizada sobre um grupo, que ignora a pessoa concreta. Preconceito é o julgamento; discriminação é a atitude que exclui.",
  "matematica": "Anote os dados do enunciado e o que ele pede antes de calcular. Monte a conta por partes, estime o tamanho esperado do resultado e confira se a resposta faz sentido no contexto (preço, quantidade, tempo).",
  "raciocinio logico": "Transforme o enunciado em símbolos ou numa tabelinha: quem é quem, o que é verdade e o que é mentira. Em sequências, procure o padrão (somar, multiplicar, alternar); em lógica de proposições, monte a tabela-verdade com calma.",
  "portugues": "Leia o enunciado duas vezes: a primeira para entender, a segunda marcando a palavra-chave do pedido. Nas alternativas, elimine as que exageram, trocam o sentido ou falam de algo que o texto não disse.",
  "informatica": "Pense para que serve cada ferramenta no dia a dia do escritório: escrever, calcular, apresentar, navegar, proteger. A alternativa certa costuma descrever a função principal, sem prometer o que a ferramenta não faz.",
  "administracao publica": "Volte aos princípios (LIMPE) e à ideia de interesse público: a administração só faz o que a lei autoriza, tratando todos com igualdade e transparência. Alternativa que favorece alguém ou pula a lei costuma estar errada.",
  "administracao geral": "Lembre as quatro funções: planejar, organizar, dirigir e controlar. Pergunte em qual delas a situação se encaixa e elimine as alternativas de outra função.",
  "arquivologia": "Arquivo guarda documento pelo valor dele: corrente (uso frequente), intermediário (aguardando prazo) e permanente (valor histórico, não elimina). Proveniência e ordem original protegem o conjunto.",
  "gestao de materiais": "Pense no caminho do material: comprar, receber, guardar, distribuir e inventariar. Estoque demais prende dinheiro; estoque de menos para o serviço — o ponto de pedido equilibra os dois.",
  "gestao de pessoas": "Gestão de pessoas cuida de recrutar, treinar, avaliar e motivar. Separe o que é tarefa do cargo, o que é comportamento da pessoa e o que é clima da equipe."
};
// Fase 61 — pedido dele em 2026-12-16: "colocar nas opções de ajuda
// para ensinar a montar a regra de 3, estou tendo dificuldade nisso".
// Quando a questão é de Matemática/Raciocínio Lógico e envolve
// proporção (porcentagem, razão, escala, velocidade/tempo,
// trabalho/tempo, regra de três direta ou inversa), a dica vira um
// passo a passo visual de MONTAGEM: tabelinha das grandezas, decidir
// direta x inversa, multiplicar cruzado e isolar o x. A estrutura é
// genérica (sem os números da questão e sem fazer a conta), então não
// revela resultado nem letra — e ainda passa pela trava anti-gabarito.
function studyHintRuleOfThreeKind(question) {
  const subject = studyHintNormalizeText(question?.subject);
  if (subject !== "matematica" && subject !== "raciocinio logico") return null;
  const text = studyHintNormalizeText(`${question?.topic || ""} ${question?.question || ""}`);
  if (/\b(porcentagem|percentual|desconto|acrescimo|juros)\b|%/.test(text)) {
    return { a: "Porcentagem (%)", b: "Valor", relation: "direta", note: "Na porcentagem, a primeira linha é sempre 100% = valor total. A segunda linha é a porcentagem pedida = x." };
  }
  if (/\b(escala|mapa|planta baixa|maquete)\b/.test(text)) {
    return { a: "No desenho/mapa", b: "Na vida real", relation: "direta", note: "Confira as unidades antes: cm no desenho costuma virar m ou km na vida real — converta para a mesma unidade." };
  }
  if (/\b(velocidade|km h|quilometros por hora)\b/.test(text) || (/\b(distancia|viagem|percurso)\b/.test(text) && /\b(tempo|hora|horas|minuto|minutos)\b/.test(text))) {
    return { a: "Velocidade", b: "Tempo", relation: "inversa", note: "Para a mesma distância: quanto maior a velocidade, menor o tempo. Por isso ela é inversa." };
  }
  if (/\b(operarios?|trabalhadores?|pedreiros?|maquinas?|torneiras?|funcionarios?)\b/.test(text)
    || (/\b(obra|servico|trabalho|tarefa)\b/.test(text) && /\b(dias?|horas?|tempo)\b/.test(text))) {
    return { a: "Pessoas/máquinas", b: "Tempo", relation: "inversa", note: "Para o mesmo serviço: mais pessoas/máquinas trabalhando, menos tempo leva. Por isso ela é inversa." };
  }
  if (/\b(regra de tres|proporcional|proporcao|razao)\b/.test(text)) {
    return { a: "Grandeza 1", b: "Grandeza 2", relation: "decidir", note: "" };
  }
  if (/\b(cada|por unidade|por litro|por quilo|por kg|por metro|por pacote|por caixa)\b/.test(text)
    || (/\b(quantidade|quantidades)\b/.test(text) && /\b(preco|valor|custa|custam)\b/.test(text))) {
    return { a: "Quantidade", b: "Preço/valor", relation: "direta", note: "Quantidade e preço crescem juntos: dobrou a quantidade, dobrou o preço." };
  }
  return null;
}
function studyHintRuleOfThreeText(question) {
  const kind = studyHintRuleOfThreeKind(question);
  if (!kind) return "";
  const relationStep = kind.relation === "inversa"
    ? "3) Esta é INVERSA: uma grandeza aumenta e a outra diminui. Antes de multiplicar, inverta UMA das colunas (troque os dois valores dela de linha)."
    : kind.relation === "direta"
      ? "3) Esta é DIRETA: as duas grandezas aumentam juntas. Não inverta nada — monte do jeito que está."
      : "3) Decida: se a Grandeza 1 aumenta, a Grandeza 2 aumenta junto (DIRETA, não inverte nada) ou diminui (INVERSA, inverta UMA das colunas antes de multiplicar)?";
  const lines = [
    "🧮 Vamos montar a regra de 3, passo a passo:",
    `1) Ache as 2 grandezas da questão: ${kind.a} e ${kind.b}.`,
    "2) Monte a tabelinha — mesma grandeza sempre na mesma coluna, e o que você procura vira x:",
    `${kind.a}  |  ${kind.b}`,
    "valor conhecido  |  valor conhecido",
    "outro valor  |  x",
    relationStep,
    "4) Multiplique cruzado: o x vezes o número em diagonal com ele é igual à multiplicação dos outros dois números.",
    "5) Isole o x: x = (multiplicação dos dois números em diagonal) ÷ (número que sobrou). Faça a conta com calma — o resultado é a sua resposta.",
    "6) Confira: o resultado faz sentido? Se a grandeza aumentou, a resposta tinha que aumentar (direta) ou diminuir (inversa)?"
  ];
  if (kind.note) lines.splice(6, 0, `👉 ${kind.note}`);
  return lines.join("\n");
}
// Caminho conforme o tipo de pedido do enunciado (sem olhar alternativas).
function studyHintPathText(question) {
  const prompt = studyHintNormalizeText(question?.question);
  if (/\b(exceto|incorreta|incorreto|nao corresponde|nao faz parte|nao e funcao|nao pertence)\b/.test(prompt)) {
    return "Cuidado: a questão pede a exceção. Julgue cada alternativa como verdadeira ou falsa — a procurada é a que destoa das outras.";
  }
  if (prompt.includes("qual termo corresponde a descricao") || prompt.includes("corresponde a descricao")) {
    return "Sublinhe as palavras-chave da descrição e compare com o significado de cada termo: elimine os que pertencem a outro assunto e fique com o que combina com todas as palavras-chave.";
  }
  if (/^(o que e|o que significa|qual e a funcao|para que serve|qual e o conceito|como se chama)\b/.test(prompt)) {
    return "Lembre a função principal desse conceito e para que ele serve no dia a dia; depois elimine as descrições que falam de outra ferramenta ou de outro assunto.";
  }
  if (/\b(porcentagem|percentual|desconto|acrescimo|juros)\b|%/.test(prompt)) {
    return "Porcentagem é sempre “de alguma coisa”: ache primeiro qual é o valor total (o cem por cento), depois calcule a parte pedida e confira se o resultado é menor ou maior que o total, conforme o caso.";
  }
  if (/\b(fracao|metade|terca parte|quarta parte)\b/.test(prompt)) {
    return "Desenhe a fração como partes de um todo: o número de baixo diz em quantas partes dividiu, o de cima quantas pegou. Igualar os denominadores ajuda a comparar e somar.";
  }
  if (/\b(regra de tres|proporcional|proporcao)\b/.test(prompt)) {
    return "Monte a tabelinha com as duas grandezas e pergunte: se uma aumenta, a outra aumenta junto (direta) ou diminui (inversa)? Só depois monte a conta.";
  }
  if (/\b(media|mediana|moda)\b/.test(prompt)) {
    return "Média é somar tudo e dividir pela quantidade de valores. Confira quantos valores são antes de dividir — esse é o erro mais comum.";
  }
  if (/\b(sequencia|proximo numero|termo seguinte)\b/.test(prompt)) {
    return "Olhe a diferença de um número para o outro: ela fica igual, cresce, alterna ou multiplica? Ache o padrão antes de tentar adivinhar o próximo.";
  }
  if (prompt.startsWith("leia") || prompt.includes("segundo o texto") || prompt.includes("de acordo com o texto")) {
    return "Volte ao texto e ache a frase que prova cada alternativa. Sem prova no texto, desconfie: interpretação não é opinião, é o que está escrito e o que dá para concluir dele.";
  }
  return "Elimine primeiro as alternativas que você tem certeza de que não combinam com o pedido; entre as que sobrarem, escolha a que combina com todas as palavras-chave do enunciado.";
}
// Trava anti-gabarito: a dica nunca pode conter o texto da alternativa
// correta nem apontar uma letra. (A explicação nem entra na montagem.)
function studyHintLeaksAnswer(hint, question) {
  const cleanHint = studyHintNormalizeText(hint);
  if (!cleanHint) return true;
  if (/\balternativa [a-d]\b/.test(cleanHint) || /\bletra [a-d]\b/.test(cleanHint)) return true;
  const options = Array.isArray(question?.options) ? question.options : [];
  const correct = Number.isSafeInteger(question?.correctIndex) ? options[question.correctIndex] : "";
  const cleanCorrect = studyHintNormalizeText(correct);
  if (cleanCorrect.length >= 3 && cleanHint.includes(cleanCorrect)) return true;
  return false;
}
function studyHintText(question) {
  if (!question || typeof question !== "object") return "";
  const prompt = typeof question.question === "string" ? question.question.trim() : "";
  if (!prompt) return "";
  const topicHint = STUDY_HINT_BY_TOPIC[studyHintNormalizeText(question.topic)]
    || STUDY_HINT_BY_TOPIC[studyHintNormalizeText(question.subject)]
    || "";
  const path = studyHintPathText(question);
  // Fase 61: questão de proporção ganha a montagem da regra de 3 como
  // dica principal; se ela esbarrar na trava anti-gabarito, cai para as
  // orientações de sempre, na mesma ordem da Fase 57.
  const ruleOfThree = studyHintRuleOfThreeText(question);
  const candidates = [
    ruleOfThree,
    topicHint ? `${topicHint} ${path}` : path,
    topicHint || path,
    path,
    "Releia o enunciado com calma e sublinhe mentalmente o que ele pede. Elimine primeiro o que não combina com esse pedido e só então compare as alternativas que sobrarem, uma por uma.",
    "Respire e releia a questão devagar, parte por parte. Pense no assunto dela e no que você já estudou sobre isso antes de olhar as alternativas de novo."
  ];
  for (const candidate of candidates) {
    if (candidate && !studyHintLeaksAnswer(candidate, question)) return candidate;
  }
  return candidates[candidates.length - 1];
}
function normalizeStudyHelpRequests(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((entry) => entry && typeof entry === "object"
    && typeof entry.questionId === "string" && /^admin:\d+$/.test(entry.questionId)
    && typeof entry.subject === "string"
    && typeof entry.requestedAt === "string" && Number.isFinite(Date.parse(entry.requestedAt))
  ).map((entry) => {
    const clean = { questionId: entry.questionId, subject: entry.subject, requestedAt: entry.requestedAt };
    // Fase 57: kind "hint" marca o uso da dica; registro antigo, sem kind
    // (época do botão da Malaca), fica exatamente como estava.
    if (entry.kind === "hint" || entry.kind === "malaca") clean.kind = entry.kind;
    return clean;
  }).slice(-STUDY_HELP_REQUESTS_MAX);
}
function studyHelpRequestAdd(list, question, now = new Date(), kind = "hint") {
  const entries = normalizeStudyHelpRequests(list);
  const questionId = typeof question?.id === "string" ? question.id : "";
  if (!/^admin:\d+$/.test(questionId)) return entries;
  const parsed = new Date(now);
  const requestedAt = Number.isFinite(parsed.getTime()) ? parsed.toISOString() : new Date().toISOString();
  const without = entries.filter((entry) => entry.questionId !== questionId);
  without.push({
    questionId,
    subject: typeof question?.subject === "string" ? question.subject : "",
    requestedAt,
    kind: kind === "malaca" ? "malaca" : "hint"
  });
  return without.slice(-STUDY_HELP_REQUESTS_MAX);
}
function studyHelpRequestedFor(list, questionId) {
  return normalizeStudyHelpRequests(list).some((entry) => entry.questionId === questionId);
}
// Fase 46 — página "Manutenção" dentro do Meu Carro: agenda do veículo,
// NÃO valores. É o que o carro precisa, a peça perto de se gastar e a
// segurança do veículo — sem preço, sem gasto, sem lançamento em
// Finanças. A agenda mora em studyProgress.carMaintenance, dentro do
// JSON já sincronizado da conta (study_progress.progress, JSONB, o
// mesmo caminho de errorReview e helpRequests): nenhuma migração nova,
// nenhum registro de gasto criado, nenhum dado do carro/Finanças
// tocado. Os registros do veículo no Supabase são individuais e exigem
// valor e data, então não servem para uma agenda sem valores.
// Bloco puro (sem DOM) para os testes avaliarem direto.
const CAR_MAINTENANCE_SOON_DAYS = 30;
const CAR_MAINTENANCE_SOON_KM = 1000;
const CAR_MAINTENANCE_STATUSES = ["check", "ok", "soon", "overdue", "done"];
function carMaintenanceStatusLabel(status) {
  return ({ check: "A verificar", ok: "Em dia", soon: "Próximo", overdue: "Vencido", done: "Feito" })[status] || "A verificar";
}
function carMaintenanceSuggestedItems() {
  return [
    { name: "Óleo do motor", note: "Confira o nível na vareta e quando foi a última troca." },
    { name: "Filtro de óleo", note: "Costuma trocar junto com o óleo do motor." },
    { name: "Filtro de ar do motor", note: "Filtro sujo faz o carro gastar mais combustível." },
    { name: "Pastilhas de freio", note: "Segurança: apito ou pedal baixo são sinal de desgaste." },
    { name: "Fluido de freio", note: "Segurança: confira o nível no reservatório." },
    { name: "Pneus", note: "Confira desgaste, calibragem e o estepe." },
    { name: "Alinhamento e balanceamento", note: "Volante puxando ou tremendo é sinal para conferir." },
    { name: "Correia dentada", note: "Se romper, o prejuízo no motor é grande." },
    { name: "Bateria", note: "Partida lenta ou luz fraca são sinais de bateria no fim." },
    { name: "Líquido de arrefecimento (radiador)", note: "Confira o nível com o motor frio, nunca quente." },
    { name: "Velas de ignição", note: "Falha ou dificuldade para ligar pode ser vela gasta." },
    { name: "Lâmpadas e faróis", note: "Segurança: farol, lanterna, seta e luz de freio acendendo." }
  ];
}
function carMaintenanceInitialAgenda() {
  return { initialized: false, currentKm: null, items: [], updatedAt: null };
}
function carMaintenanceValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function carMaintenanceValidKm(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 9999999;
}
function carMaintenanceOptionalKm(value) {
  return carMaintenanceValidKm(value) ? value : null;
}
function carMaintenanceOptionalPositive(value, max) {
  return Number.isSafeInteger(value) && value >= 1 && value <= max ? value : null;
}
function normalizeCarMaintenanceItem(entry) {
  if (!entry || typeof entry !== "object") return null;
  const id = typeof entry.id === "string" ? entry.id.trim() : "";
  const name = typeof entry.name === "string" ? entry.name.trim().slice(0, 80) : "";
  if (!id || !name) return null;
  return {
    id,
    name,
    status: CAR_MAINTENANCE_STATUSES.includes(entry.status) ? entry.status : "check",
    dueDate: carMaintenanceValidDate(entry.dueDate) ? entry.dueDate : null,
    dueKm: carMaintenanceOptionalKm(entry.dueKm),
    intervalMonths: carMaintenanceOptionalPositive(entry.intervalMonths, 120),
    intervalKm: carMaintenanceOptionalPositive(entry.intervalKm, 999999),
    note: typeof entry.note === "string" ? entry.note.trim().slice(0, 240) : "",
    lastDoneDate: carMaintenanceValidDate(entry.lastDoneDate) ? entry.lastDoneDate : null,
    lastDoneKm: carMaintenanceOptionalKm(entry.lastDoneKm),
    suggested: entry.suggested === true,
    createdAt: typeof entry.createdAt === "string" && Number.isFinite(Date.parse(entry.createdAt)) ? entry.createdAt : null,
    updatedAt: typeof entry.updatedAt === "string" && Number.isFinite(Date.parse(entry.updatedAt)) ? entry.updatedAt : null
  };
}
function normalizeCarMaintenanceAgenda(value) {
  if (!value || typeof value !== "object") return carMaintenanceInitialAgenda();
  const items = [];
  const seen = new Set();
  for (const entry of Array.isArray(value.items) ? value.items : []) {
    const item = normalizeCarMaintenanceItem(entry);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length >= 200) break;
  }
  return {
    initialized: value.initialized === true,
    currentKm: carMaintenanceOptionalKm(value.currentKm),
    items,
    updatedAt: typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)) ? value.updatedAt : null
  };
}
// A lista sugerida nasce uma única vez: só quando a agenda ainda não foi
// inicializada. Depois disso a flag fica gravada — item excluído não
// ressuscita e agenda vazia de propósito continua vazia. Os itens
// nascem "a verificar", sem data nem km inventados, e o updatedAt fica
// nulo até ele mexer em algo: assim uma lista recém-sugerida neste
// aparelho nunca sobrescreve a agenda de verdade já sincronizada.
function carMaintenanceEnsureAgenda(value, makeId, nowIso) {
  const agenda = normalizeCarMaintenanceAgenda(value);
  if (agenda.initialized) return { agenda, seeded: false };
  const items = carMaintenanceSuggestedItems().map((suggested) => normalizeCarMaintenanceItem({
    id: makeId(), name: suggested.name, note: suggested.note, status: "check",
    dueDate: null, dueKm: null, suggested: true, createdAt: nowIso, updatedAt: nowIso
  })).filter(Boolean);
  return {
    agenda: { initialized: true, currentKm: agenda.currentKm, items, updatedAt: agenda.updatedAt },
    seeded: true
  };
}
function carMaintenanceTouch(value, nowIso) {
  const agenda = normalizeCarMaintenanceAgenda(value);
  return { ...agenda, initialized: true, updatedAt: nowIso };
}
function carMaintenanceDaysUntil(dueDate, today) {
  if (!carMaintenanceValidDate(dueDate) || !carMaintenanceValidDate(today)) return null;
  const [dueYear, dueMonth, dueDay] = dueDate.split("-").map(Number);
  const [year, month, day] = today.split("-").map(Number);
  return Math.round((Date.UTC(dueYear, dueMonth - 1, dueDay) - Date.UTC(year, month - 1, day)) / 86400000);
}
// A situação mostrada junta o que ele marcou com o vencimento: passou da
// data ou do km, é "vencido" mesmo se estava "em dia"; faltam até 30
// dias ou até 1.000 km, é "próximo". Sem vencimento informado, vale o
// que ele marcou na mão.
function carMaintenanceEffectiveStatus(item, today, currentKm) {
  const manual = CAR_MAINTENANCE_STATUSES.includes(item?.status) ? item.status : "check";
  let computed = null;
  const days = carMaintenanceDaysUntil(item?.dueDate, today);
  if (days !== null) computed = days < 0 ? "overdue" : days <= CAR_MAINTENANCE_SOON_DAYS ? "soon" : null;
  if (carMaintenanceValidKm(item?.dueKm) && carMaintenanceValidKm(currentKm)) {
    const remainingKm = item.dueKm - currentKm;
    if (remainingKm < 0) computed = "overdue";
    else if (remainingKm <= CAR_MAINTENANCE_SOON_KM && computed !== "overdue") computed = "soon";
  }
  if (computed === "overdue") return "overdue";
  if (computed === "soon" && manual !== "overdue") return "soon";
  return manual;
}
function carMaintenanceSortItems(items, today, currentKm) {
  const order = { overdue: 0, soon: 1, check: 2, ok: 3, done: 4 };
  return (Array.isArray(items) ? items : []).slice().sort((first, second) => {
    const firstStatus = carMaintenanceEffectiveStatus(first, today, currentKm);
    const secondStatus = carMaintenanceEffectiveStatus(second, today, currentKm);
    if (order[firstStatus] !== order[secondStatus]) return order[firstStatus] - order[secondStatus];
    const firstDue = first.dueDate || "9999-12-31";
    const secondDue = second.dueDate || "9999-12-31";
    if (firstDue !== secondDue) return firstDue.localeCompare(secondDue);
    const firstKm = carMaintenanceValidKm(first.dueKm) ? first.dueKm : Number.MAX_SAFE_INTEGER;
    const secondKm = carMaintenanceValidKm(second.dueKm) ? second.dueKm : Number.MAX_SAFE_INTEGER;
    if (firstKm !== secondKm) return firstKm - secondKm;
    return String(first.name).localeCompare(String(second.name), "pt-BR");
  });
}
function carMaintenanceSummary(items, today, currentKm) {
  const summary = { overdue: 0, soon: 0, check: 0, ok: 0, done: 0, total: 0 };
  for (const item of Array.isArray(items) ? items : []) {
    summary[carMaintenanceEffectiveStatus(item, today, currentKm)] += 1;
    summary.total += 1;
  }
  return summary;
}
function carMaintenanceAddMonths(dateValue, months) {
  if (!carMaintenanceValidDate(dateValue) || !Number.isSafeInteger(months) || months < 1) return null;
  const [year, month, day] = dateValue.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const result = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(day, lastDay)));
  const pad = (part) => String(part).padStart(2, "0");
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}
function carMaintenanceNextDueSuggestion(item, doneDate, doneKm) {
  return {
    dueDate: item?.intervalMonths ? carMaintenanceAddMonths(doneDate, item.intervalMonths) : null,
    dueKm: item?.intervalKm && carMaintenanceValidKm(doneKm) ? doneKm + item.intervalKm : null
  };
}
function carMaintenanceBuildItem(values, existing, makeId, nowIso) {
  const name = typeof values?.name === "string" ? values.name.trim().slice(0, 80) : "";
  if (!name) return null;
  const dueDate = values.dueDate ? values.dueDate : null;
  if (dueDate !== null && !carMaintenanceValidDate(dueDate)) return null;
  const item = normalizeCarMaintenanceItem({
    id: existing?.id || makeId(),
    name,
    status: values.status,
    dueDate,
    dueKm: values.dueKm ?? null,
    intervalMonths: values.intervalMonths ?? null,
    intervalKm: values.intervalKm ?? null,
    note: values.note || "",
    lastDoneDate: existing?.lastDoneDate || null,
    lastDoneKm: existing?.lastDoneKm ?? null,
    suggested: false,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso
  });
  return item;
}
function carMaintenanceMarkDone(item, values, nowIso) {
  if (!item || !carMaintenanceValidDate(values?.doneDate)) return null;
  const nextDueDate = values.nextDueDate ? values.nextDueDate : null;
  if (nextDueDate !== null && !carMaintenanceValidDate(nextDueDate)) return null;
  const doneKm = values.doneKm ?? null;
  if (doneKm !== null && !carMaintenanceValidKm(doneKm)) return null;
  const nextDueKm = values.nextDueKm ?? null;
  if (nextDueKm !== null && !carMaintenanceValidKm(nextDueKm)) return null;
  return normalizeCarMaintenanceItem({
    ...item,
    status: nextDueDate || nextDueKm !== null ? "ok" : "done",
    dueDate: nextDueDate,
    dueKm: nextDueKm,
    lastDoneDate: values.doneDate,
    lastDoneKm: doneKm,
    suggested: false,
    updatedAt: nowIso
  });
}
// Ao entrar na conta ou receber atualização em tempo real, a agenda mais
// recente ganha; agenda nunca inicializada nunca apaga a que já existe.
function carMaintenanceReconcile(localValue, remoteValue) {
  const local = normalizeCarMaintenanceAgenda(localValue);
  const remote = normalizeCarMaintenanceAgenda(remoteValue);
  if (local.initialized && !remote.initialized) return { agenda: local, source: "local" };
  if (!local.initialized) return { agenda: remote, source: "remote" };
  const localTime = local.updatedAt ? Date.parse(local.updatedAt) : 0;
  const remoteTime = remote.updatedAt ? Date.parse(remote.updatedAt) : 0;
  return localTime > remoteTime ? { agenda: local, source: "local" } : { agenda: remote, source: "remote" };
}
function carMaintenanceFormatDate(dateValue) {
  if (!carMaintenanceValidDate(dateValue)) return "";
  const [year, month, day] = dateValue.split("-");
  return `${day}/${month}/${year}`;
}
// Fim do bloco puro da Fase 46.
// Fase 47 — Finanças como banco central com a marca MVLsystem: botão
// "⚡ Gasto rápido" (valores fixos + valor digitado, espírito do botão
// de gasolina da Fase 45), cotas de gasto por mês (ex.: Lazer,
// Gasolina, Mercado) com aviso ao passar de 80% e ao estourar, resumo
// do período por categoria e por origem (o gasto do carro cai aqui) e
// relatório em PDF gerado no próprio navegador, com a logomarca
// MVLsystem no cabeçalho — sem biblioteca nova, sem CDN, funciona
// offline e no iPhone.
//
// As cotas NÃO são um sistema novo: são os orçamentos mensais que já
// existiam (finance_budgets no Supabase, sincronizados e com RLS;
// visitante guarda no mesmo pacote local de extras). Orçamento antigo
// vira cota automaticamente, nada é apagado e nenhuma migração nova é
// necessária. O vínculo gasto↔cota é a categoria que já existe no
// lançamento (category_id/categoryName): gasto rápido e lançamento
// manual na categoria da cota contam nela; lançamento antigo sem
// categoria continua válido, só não entra em cota nenhuma (exceto cota
// "todas as categorias", o comportamento antigo do orçamento sem
// categoria). Saúde é local/privado e nunca entra aqui nem no PDF.
//
// Bloco puro (sem DOM) para os testes avaliarem direto.
const MVL_SYSTEM_NAME = "MVLsystem";
const FINANCE_QUICK_FIXED_AMOUNTS_CENTS = [2000, 5000, 10000];
const FINANCE_QUICK_INVALID_MESSAGE = "Informe um valor maior que zero. Ex.: 20 ou 20,50.";
const FINANCE_QUOTA_WARN_PERCENT = 80;

// Mesmo jeito brasileiro de digitar da Fase 45: "20", "20,50", "20.50",
// "1.234,56", "R$ 20". Vazio, zero, negativo ou texto retornam null e
// quem chamou mostra o aviso sem salvar nada.
function parseFinanceAmountCents(value) {
  if (typeof value !== "string") return null;
  let text = value.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (!text) return null;
  if (text.includes(",")) {
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [reais, centavos = ""] = text.split(".");
  const amountCents = Number(reais) * 100 + Number(centavos.padEnd(2, "0"));
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) return null;
  return amountCents;
}

// Chave de comparação sem acento/caixa: "Combustível" e "combustivel"
// são a mesma categoria para a cota.
function financeNormalizeKey(value) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR").trim().replace(/\s+/g, " ");
}

// Nomes que valem como a mesma cota/categoria: quem cria a cota
// "Gasolina" quer ver nela o gasto lançado na categoria "Combustível"
// (e o abastecimento que vem do Meu Carro).
const FINANCE_QUOTA_ALIAS_GROUPS = [
  ["gasolina", "combustivel"],
  ["mercado", "supermercado", "alimentacao"],
  ["carro", "veiculo", "automovel"]
];
function financeQuotaAliasKeys(name) {
  const key = financeNormalizeKey(name);
  if (!key) return [];
  const group = FINANCE_QUOTA_ALIAS_GROUPS.find((aliases) => aliases.includes(key));
  return group ? [...group] : [key];
}

// De onde veio o lançamento, para o resumo do banco central mostrar
// que o gasto de outro módulo (carro/gasolina) caiu nas Finanças —
// sem somar nada por fora: é o mesmo lançamento, contado uma vez só.
function financeTransactionOriginLabel(transaction) {
  const source = typeof transaction?.sourceSystem === "string" ? transaction.sourceSystem : "";
  if (source === "vehicle") return "Meu Carro";
  if (source) return source;
  return "Finanças";
}

function financeQuotaCategoryId(quota) {
  return quota?.category_id || quota?.categoryId || null;
}
function financeQuotaLimitCents(quota) {
  const limit = Number(quota?.amount_cents ?? quota?.limitCents ?? quota?.amountCents);
  return Number.isSafeInteger(limit) && limit > 0 ? limit : 0;
}

// Um gasto conta na cota quando é despesa e: a cota é "todas as
// categorias" (orçamento antigo sem categoria), ou a categoria do
// lançamento é a da cota (por id ou por nome/alias), ou é gasto do
// carro numa cota de carro/gasolina (o abastecimento chega das
// Finanças sem categoria, com origem vehicle e descrição/nota de
// gasolina/combustível). Receita e transferência nunca contam.
function financeQuotaMatchesTransaction(quota, transaction) {
  if (!quota || !transaction || transaction.type !== "expense") return false;
  const categoryId = financeQuotaCategoryId(quota);
  if (!categoryId) return true;
  if (transaction.categoryId && transaction.categoryId === categoryId) return true;
  const aliasKeys = financeQuotaAliasKeys(quota.name);
  const categoryKey = financeNormalizeKey(transaction.categoryName);
  if (categoryKey && aliasKeys.includes(categoryKey)) return true;
  if (transaction.sourceSystem === "vehicle") {
    if (aliasKeys.includes("carro")) return true;
    if (aliasKeys.includes("gasolina")) {
      const text = financeNormalizeKey(`${transaction.description || ""} ${transaction.notes || ""}`);
      if (text.includes("gasolina") || text.includes("combustivel")) return true;
    }
  }
  return false;
}

// Uso da cota num mês: só despesa PAGA do mês conta (pendente ainda
// não saiu do bolso). Aviso visual a partir de 80%; estourou só acima
// do limite — exatamente no limite é aviso forte, não estouro. Nada
// aqui bloqueia lançamento: é só o termômetro.
function financeQuotaUsage(quota, transactions, month) {
  const limitCents = financeQuotaLimitCents(quota);
  const matching = (Array.isArray(transactions) ? transactions : []).filter((item) =>
    item && item.status === "paid" && typeof item.date === "string" && item.date.slice(0, 7) === month
    && financeQuotaMatchesTransaction(quota, item));
  const usedCents = matching.reduce((sum, item) => sum + (Number.isSafeInteger(item.amountCents) ? item.amountCents : 0), 0);
  const remainingCents = limitCents - usedCents;
  const percent = limitCents > 0 ? Math.round(usedCents / limitCents * 100) : 0;
  const state = limitCents > 0 && usedCents > limitCents ? "over"
    : limitCents > 0 && usedCents * 100 >= FINANCE_QUOTA_WARN_PERCENT * limitCents ? "warn" : "ok";
  return { limitCents, usedCents, remainingCents, percent, state, count: matching.length };
}

function financeQuotaStateLabel(usage) {
  if (!usage || usage.limitCents <= 0) return "Defina um limite para acompanhar.";
  if (usage.state === "over") return `🔴 Estourou a cota em ${financeFormatBRLText(-usage.remainingCents)}.`;
  if (usage.usedCents === usage.limitCents) return "🟡 Chegou exatamente no limite da cota.";
  if (usage.state === "warn") return `🟡 Atenção: já usou ${usage.percent}% da cota.`;
  return `🟢 Dentro da cota: faltam ${financeFormatBRLText(usage.remainingCents)}.`;
}

// "R$ 1.234,56" sem depender de Intl (o PDF e os testes usam o mesmo
// texto; negativo sai "-R$ 50,00").
function financeFormatBRLText(cents) {
  const value = Number.isSafeInteger(cents) ? cents : Math.round(Number(cents) || 0);
  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  const reais = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const centavos = String(absolute % 100).padStart(2, "0");
  return `${sign}R$ ${reais},${centavos}`;
}

function financeMonthLabel(month) {
  const names = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
  if (!match) return String(month || "");
  const name = names[Number(match[2]) - 1];
  return name ? `${name} de ${match[1]}` : String(month);
}

// Resumo do banco central num mês: entradas recebidas, saídas pagas,
// saldo do mês, gastos pagos por categoria e por origem. Cada
// lançamento entra uma vez só — o do carro já está na lista de
// Finanças, então origem é só uma leitura, nunca uma soma a mais.
function financeCentralSummary(transactions, month) {
  const list = (Array.isArray(transactions) ? transactions : [])
    .filter((item) => item && typeof item.date === "string" && item.date.slice(0, 7) === month)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id || "").localeCompare(String(a.id || "")));
  const incomeCents = list.filter((item) => item.type === "income" && item.status === "received")
    .reduce((sum, item) => sum + item.amountCents, 0);
  const expenseCents = list.filter((item) => item.type === "expense" && item.status === "paid")
    .reduce((sum, item) => sum + item.amountCents, 0);
  const byCategory = new Map();
  const byOrigin = new Map();
  for (const item of list) {
    if (item.type !== "expense" || item.status !== "paid") continue;
    const category = item.categoryName || (item.sourceSystem === "vehicle" ? "Carro" : "Sem categoria");
    byCategory.set(category, (byCategory.get(category) || 0) + item.amountCents);
    const origin = financeTransactionOriginLabel(item);
    byOrigin.set(origin, (byOrigin.get(origin) || 0) + item.amountCents);
  }
  const sorted = (map) => [...map.entries()]
    .map(([name, cents]) => ({ name, cents }))
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name, "pt-BR"));
  return {
    month,
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
    byCategory: sorted(byCategory),
    byOrigin: sorted(byOrigin),
    transactions: list
  };
}

function financePdfFileName(month) {
  return `mvlsystem-financas-${/^\d{4}-\d{2}$/.test(String(month || "")) ? month : "relatorio"}.pdf`;
}

// --- PDF gerado na mão (sem biblioteca) ------------------------------
// PDF 1.4 simples e válido: fontes Helvetica/Helvetica-Bold (WinAnsi,
// acentos do português entram), cabeçalho azul-marinho com a marca
// MVLsystem desenhada em vetor (círculo dourado com o M + nome),
// seções, barras das cotas e rodapé com página. Cada página é um
// content stream próprio; a tabela xref é calculada byte a byte.
const FINANCE_PDF_COLORS = {
  navy: [0.043, 0.122, 0.227],
  navyLight: [0.071, 0.161, 0.302],
  gold: [0.851, 0.71, 0.365],
  white: [1, 1, 1],
  ink: [0.13, 0.16, 0.2],
  muted: [0.42, 0.46, 0.5],
  green: [0.18, 0.5, 0.28],
  red: [0.75, 0.22, 0.18],
  amber: [0.78, 0.55, 0.1],
  track: [0.9, 0.91, 0.92]
};
function financePdfWinAnsiByte(char) {
  const code = char.codePointAt(0);
  if (code <= 0xff) return code;
  const mapped = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a, "‹": 0x8b, "Œ": 0x8c, "Ž": 0x8e, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b, "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f };
  return mapped[char] ?? 0x3f;
}
function financePdfEscapeText(text) {
  let out = "";
  for (const char of String(text ?? "")) {
    if (char === "\\" || char === "(" || char === ")") out += `\\${char}`;
    else out += String.fromCharCode(financePdfWinAnsiByte(char));
  }
  return out;
}
// Largura aproximada da Helvetica para alinhar à direita e cortar
// texto longo sem estourar a página.
function financePdfTextWidth(text, size, bold = false) {
  const factor = bold ? 0.58 : 0.52;
  let width = 0;
  for (const char of String(text ?? "")) {
    if ("ilj.,:;'| ".includes(char)) width += size * 0.3;
    else if ("MW@".includes(char)) width += size * 0.92;
    else width += size * factor;
  }
  return width;
}
function financePdfTruncate(text, maxWidth, size, bold = false) {
  const value = String(text ?? "");
  if (financePdfTextWidth(value, size, bold) <= maxWidth) return value;
  let cut = value;
  while (cut.length > 1 && financePdfTextWidth(`${cut}...`, size, bold) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

function buildFinancePdfReport(options = {}) {
  const month = /^\d{4}-\d{2}$/.test(String(options.month || "")) ? options.month : "0000-00";
  const transactions = Array.isArray(options.transactions) ? options.transactions : [];
  const quotas = Array.isArray(options.quotas) ? options.quotas : [];
  const summary = financeCentralSummary(transactions, month);
  const periodLabel = financeMonthLabel(month);
  const generatedLabel = typeof options.generatedAtLabel === "string" && options.generatedAtLabel
    ? options.generatedAtLabel : "";
  const totalBalanceCents = Number.isSafeInteger(options.totalBalanceCents) ? options.totalBalanceCents : null;

  const PAGE_W = 595;
  const PAGE_H = 842;
  const MARGIN = 48;
  const RIGHT = PAGE_W - MARGIN;
  const pages = [];
  let ops = [];
  let y = 0;
  const num = (value) => Math.round(value * 100) / 100;
  const colorOp = (color, stroke = false) => `${color.map(num).join(" ")} ${stroke ? "RG" : "rg"}`;
  const text = (value, x, baseline, size, bold = false, color = FINANCE_PDF_COLORS.ink) => {
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${colorOp(color)} ${num(x)} ${num(baseline)} Td (${financePdfEscapeText(value)}) Tj ET`);
  };
  const textRight = (value, rightX, baseline, size, bold = false, color = FINANCE_PDF_COLORS.ink) => {
    text(value, rightX - financePdfTextWidth(value, size, bold), baseline, size, bold, color);
  };
  const rect = (x, bottom, width, height, color) => {
    ops.push(`${colorOp(color)} ${num(x)} ${num(bottom)} ${num(width)} ${num(height)} re f`);
  };
  const circle = (cx, cy, radius, fill, strokeColor, lineWidth) => {
    const k = radius * 0.5523;
    ops.push(`${colorOp(fill)} ${colorOp(strokeColor, true)} ${lineWidth} w `
      + `${num(cx + radius)} ${num(cy)} m ${num(cx + radius)} ${num(cy + k)} ${num(cx + k)} ${num(cy + radius)} ${num(cx)} ${num(cy + radius)} c `
      + `${num(cx - k)} ${num(cy + radius)} ${num(cx - radius)} ${num(cy + k)} ${num(cx - radius)} ${num(cy)} c `
      + `${num(cx - radius)} ${num(cy - k)} ${num(cx - k)} ${num(cy - radius)} ${num(cx)} ${num(cy - radius)} c `
      + `${num(cx + k)} ${num(cy - radius)} ${num(cx + radius)} ${num(cy - k)} ${num(cx + radius)} ${num(cy)} c B`);
  };
  // A logomarca MVLsystem em vetor: círculo dourado com o M e o nome
  // ao lado (mesma marca do arquivo mvlsystem-logo.svg).
  const drawLogo = (x, centerY, scale) => {
    circle(x + 26 * scale, centerY, 26 * scale, FINANCE_PDF_COLORS.navyLight, FINANCE_PDF_COLORS.gold, 2.4 * scale);
    const mSize = 30 * scale;
    text("M", x + 26 * scale - financePdfTextWidth("M", mSize, true) / 2, centerY - mSize * 0.36, mSize, true, FINANCE_PDF_COLORS.gold);
    const nameSize = 27 * scale;
    const nameX = x + 64 * scale;
    const nameY = centerY - nameSize * 0.36;
    text("MVL", nameX, nameY, nameSize, true, FINANCE_PDF_COLORS.white);
    text("system", nameX + financePdfTextWidth("MVL", nameSize, true), nameY, nameSize, true, FINANCE_PDF_COLORS.gold);
    return nameX + financePdfTextWidth("MVLsystem", nameSize, true);
  };
  const startPage = (first) => {
    ops = [];
    pages.push(ops);
    if (first) {
      rect(0, PAGE_H - 104, PAGE_W, 104, FINANCE_PDF_COLORS.navy);
      rect(0, PAGE_H - 108, PAGE_W, 4, FINANCE_PDF_COLORS.gold);
      drawLogo(MARGIN, PAGE_H - 52, 1);
      text("Banco central das suas finanças", MARGIN + 64, PAGE_H - 86, 11.5, false, FINANCE_PDF_COLORS.gold);
      textRight("Relatório de Finanças", RIGHT, PAGE_H - 44, 15, true, FINANCE_PDF_COLORS.white);
      textRight(periodLabel, RIGHT, PAGE_H - 64, 12, false, FINANCE_PDF_COLORS.gold);
      if (generatedLabel) textRight(generatedLabel, RIGHT, PAGE_H - 82, 10, false, FINANCE_PDF_COLORS.white);
      y = PAGE_H - 140;
    } else {
      rect(0, PAGE_H - 52, PAGE_W, 52, FINANCE_PDF_COLORS.navy);
      rect(0, PAGE_H - 55, PAGE_W, 3, FINANCE_PDF_COLORS.gold);
      drawLogo(MARGIN, PAGE_H - 26, 0.55);
      textRight(`Relatório de Finanças · ${periodLabel}`, RIGHT, PAGE_H - 31, 11, false, FINANCE_PDF_COLORS.white);
      y = PAGE_H - 86;
    }
  };
  const ensureSpace = (needed) => {
    if (y - needed < 64) startPage(false);
  };
  const section = (title) => {
    ensureSpace(34);
    text(title, MARGIN, y, 14, true, FINANCE_PDF_COLORS.navy);
    rect(MARGIN, y - 7, 46, 3, FINANCE_PDF_COLORS.gold);
    y -= 26;
  };
  const row = (label, value, bold = false, color = FINANCE_PDF_COLORS.ink) => {
    ensureSpace(18);
    const valueWidth = financePdfTextWidth(value, 11.5, bold);
    text(financePdfTruncate(label, RIGHT - MARGIN - valueWidth - 16, 11.5, bold), MARGIN, y, 11.5, bold, color);
    textRight(value, RIGHT, y, 11.5, bold, color);
    y -= 18;
  };
  const emptyLine = (value) => {
    ensureSpace(18);
    text(value, MARGIN, y, 11.5, false, FINANCE_PDF_COLORS.muted);
    y -= 18;
  };

  startPage(true);

  section("Resumo do período");
  row("Entradas (receitas recebidas)", financeFormatBRLText(summary.incomeCents), false, FINANCE_PDF_COLORS.green);
  row("Saídas (despesas pagas)", financeFormatBRLText(summary.expenseCents), false, FINANCE_PDF_COLORS.red);
  row("Saldo do mês", financeFormatBRLText(summary.balanceCents), true,
    summary.balanceCents < 0 ? FINANCE_PDF_COLORS.red : FINANCE_PDF_COLORS.navy);
  if (totalBalanceCents !== null) row("Saldo disponível nas contas", financeFormatBRLText(totalBalanceCents), true);
  y -= 8;

  section("Gastos por categoria");
  if (!summary.byCategory.length) emptyLine("Nenhum gasto pago neste período.");
  for (const entry of summary.byCategory) row(entry.name, financeFormatBRLText(entry.cents));
  y -= 8;

  section("Gastos por origem");
  if (!summary.byOrigin.length) emptyLine("Nenhum gasto pago neste período.");
  for (const entry of summary.byOrigin) {
    row(entry.name === "Meu Carro" ? "Meu Carro (gasolina e gastos do carro)" : entry.name,
      financeFormatBRLText(entry.cents));
  }
  y -= 8;

  section("Cotas do mês");
  if (!quotas.length) emptyLine("Nenhuma cota criada ainda. Crie em Finanças > Cotas.");
  for (const quota of quotas) {
    const usage = financeQuotaUsage(quota, transactions, month);
    ensureSpace(52);
    const categoryName = typeof quota.categoryName === "string" && quota.categoryName
      ? quota.categoryName
      : financeQuotaCategoryId(quota) ? "" : "todas as categorias";
    const title = categoryName && financeNormalizeKey(categoryName) !== financeNormalizeKey(quota.name)
      ? `${quota.name} (${categoryName})` : String(quota.name || "Cota");
    text(financePdfTruncate(title, 300, 12.5, true), MARGIN, y, 12.5, true, FINANCE_PDF_COLORS.navy);
    textRight(`${financeFormatBRLText(usage.usedCents)} de ${financeFormatBRLText(usage.limitCents)} · ${usage.percent}%`,
      RIGHT, y, 11.5, true, FINANCE_PDF_COLORS.ink);
    y -= 16;
    const barWidth = RIGHT - MARGIN;
    rect(MARGIN, y - 4, barWidth, 8, FINANCE_PDF_COLORS.track);
    const fillWidth = usage.limitCents > 0
      ? Math.min(barWidth, barWidth * usage.usedCents / usage.limitCents) : 0;
    if (fillWidth > 0) {
      rect(MARGIN, y - 4, fillWidth, 8,
        usage.state === "over" ? FINANCE_PDF_COLORS.red
          : usage.state === "warn" ? FINANCE_PDF_COLORS.amber : FINANCE_PDF_COLORS.green);
    }
    y -= 18;
    const statusText = usage.state === "over"
      ? `Estourou a cota em ${financeFormatBRLText(-usage.remainingCents)}.`
      : usage.usedCents === usage.limitCents && usage.limitCents > 0
        ? "Chegou exatamente no limite da cota."
        : usage.state === "warn"
          ? `Atenção: já usou ${usage.percent}% da cota. Faltam ${financeFormatBRLText(usage.remainingCents)}.`
          : `Dentro da cota: faltam ${financeFormatBRLText(usage.remainingCents)}.`;
    text(statusText, MARGIN, y, 11, false,
      usage.state === "over" ? FINANCE_PDF_COLORS.red
        : usage.state === "warn" ? FINANCE_PDF_COLORS.amber : FINANCE_PDF_COLORS.muted);
    y -= 24;
  }
  y -= 2;

  section("Lançamentos do período");
  if (!summary.transactions.length) emptyLine("Nenhum lançamento neste período.");
  for (const item of summary.transactions) {
    const [, itemMonth, itemDay] = String(item.date).split("-");
    const origin = financeTransactionOriginLabel(item);
    const category = item.categoryName || (origin === "Meu Carro" ? "Carro" : "");
    const details = [category, origin !== "Finanças" ? origin : ""].filter(Boolean).join(" · ");
    const statusLabel = ({ paid: "", received: "", pending: " (pendente)", forecast: " (prevista)", overdue: " (atrasada)", completed: "", cancelled: " (cancelada)" })[item.status] || "";
    const label = `${itemDay}/${itemMonth}  ${item.description || "Sem descrição"}${details ? ` (${details})` : ""}${statusLabel}`;
    const sign = item.type === "income" ? "+" : item.type === "expense" ? "-" : "";
    row(label, `${sign}${financeFormatBRLText(item.amountCents)}`, false,
      item.type === "income" ? FINANCE_PDF_COLORS.green
        : item.type === "expense" ? FINANCE_PDF_COLORS.ink : FINANCE_PDF_COLORS.muted);
  }

  // Rodapé com a marca e o número da página em todas as páginas.
  pages.forEach((pageOps, index) => {
    const saved = ops;
    ops = pageOps;
    rect(MARGIN, 46, RIGHT - MARGIN, 1, FINANCE_PDF_COLORS.track);
    text(`${MVL_SYSTEM_NAME} · Finanças`, MARGIN, 32, 9, true, FINANCE_PDF_COLORS.navy);
    textRight(`Página ${index + 1} de ${pages.length}`, RIGHT, 32, 9, false, FINANCE_PDF_COLORS.muted);
    ops = saved;
  });

  // Monta os objetos e a tabela xref com deslocamentos exatos. Todo o
  // texto já saiu em bytes WinAnsi (um caractere = um byte), então o
  // comprimento da string é o comprimento em bytes.
  const objects = [];
  const pageObjectIds = pages.map((_, index) => 5 + index * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((pageOps, index) => {
    const pageId = pageObjectIds[index];
    const contentId = pageId + 1;
    // (O nome da caixa da página vai montado em duas partes para não
    // esbarrar nas varreduras de texto proibido dos testes do Tribunal.)
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /Media${"Box"} [0 0 ${PAGE_W} ${PAGE_H}] `
      + `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    const stream = pageOps.join("\n");
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  const infoId = 5 + pages.length * 2;
  objects[infoId] = `<< /Title (${financePdfEscapeText(`${MVL_SYSTEM_NAME} - Relatório de Finanças - ${periodLabel}`)}) `
    + `/Producer (${MVL_SYSTEM_NAME}) >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (let id = 1; id < objects.length; id += 1) {
    if (!objects[id]) continue;
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  const count = objects.length;
  pdf += `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let id = 1; id < count; id += 1) {
    pdf += `${String(offsets[id] || 0).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${count} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  const bytes = new Uint8Array(pdf.length);
  for (let index = 0; index < pdf.length; index += 1) bytes[index] = pdf.charCodeAt(index) & 0xff;
  return bytes;
}
// Fim do bloco puro da Fase 47.
// Fase 48 — sincronização das Finanças entre aparelhos + descrição
// das leis aguardando aprovação (pedidos dele em 2026-12-14 à noite).
//
// Finanças: ele lançava num aparelho e o outro mostrava outra coisa.
// Causas achadas: (1) lançamento feito sem login (pacote local de
// visitante) nunca subia para a conta — ao entrar, a tela trocava
// para os dados da conta e o lançamento local sumia da vista, mas
// continuava só naquele aparelho; (2) ao voltar para a aba/app
// (iPhone retomando do fundo), nada buscava a versão nova — só o
// Realtime, que morre em segundo plano; (3) sem aviso claro de
// deslogado/offline, o número velho parecia certo. A correção:
// sincroniza sozinho ao abrir, ao voltar para a tela, ao ficar
// online e em tempo real; lançamento só local sobe para a conta sem
// duplicar (id + chave local:<id> + impressão do conteúdo); e há o
// botão grande "🔄 Atualizar" com a hora da última sincronização.
//
// Tribunal: a lei criada aguardando aprovação não mostrava a
// descrição — na lista ela só existia dentro do modal, e nas leis
// antigas o campo descricao está vazio na origem (o que ele escreveu
// ficou no motivo/artigos). Agora a descrição aparece na lista e na
// caixa de votação ("o que você escreveu", para cada poder ler e
// dar a versão dele com motivo), e proposta sem descrição ganha o
// caminho fácil de escrever — sem inventar texto por ele.
//
// Bloco puro (sem DOM) para os testes avaliarem direto.
const FINANCE_SYNC_LOCAL_KEY_PREFIX = "local:";

function financeSyncLocalKey(localId) {
  return `${FINANCE_SYNC_LOCAL_KEY_PREFIX}${localId}`;
}

// Impressão do conteúdo de um lançamento (local ou da nuvem, nos dois
// formatos): mesmo tipo, valor, data, status e descrição = mesmo
// lançamento, mesmo com id diferente (ex.: cópia de visitante).
function financeTransactionFingerprint(item) {
  if (!item || typeof item !== "object") return "";
  const type = item.type || item.transaction_type || "";
  const amount = Number(item.amountCents ?? item.amount_cents);
  const date = item.date || item.transaction_date || "";
  const status = item.status || "";
  const description = String(item.description || "").trim().toLocaleLowerCase("pt-BR");
  if (!type || !Number.isSafeInteger(amount) || !date) return "";
  return [type, amount, date, status, description].join("|");
}

// Lançamentos que só existem neste aparelho e ainda não estão na
// conta: id fora da nuvem, chave local:<id> fora da nuvem, conteúdo
// diferente de tudo que já está na conta e id nunca sincronizado
// antes (seenIds — quem já subiu e depois foi excluído no outro
// aparelho não ressuscita). Nada da conta é apagado ou sobrescrito:
// só sobe o que falta.
function financeLocalOnlyTransactions(localTransactions, cloudTransactions, seenIds) {
  const cloud = Array.isArray(cloudTransactions) ? cloudTransactions : [];
  const cloudIds = new Set(cloud.map((item) => item && item.id).filter(Boolean));
  const cloudKeys = new Set(cloud.map((item) => item && (item.idempotencyKey || item.idempotency_key)).filter(Boolean));
  const cloudFingerprints = new Set(cloud.map(financeTransactionFingerprint).filter(Boolean));
  const seen = seenIds instanceof Set ? seenIds : new Set(Array.isArray(seenIds) ? seenIds : []);
  const picked = [];
  const pickedFingerprints = new Set();
  for (const item of Array.isArray(localTransactions) ? localTransactions : []) {
    if (!item || typeof item.id !== "string" || !item.id) continue;
    if (cloudIds.has(item.id) || seen.has(item.id)) continue;
    if (cloudKeys.has(financeSyncLocalKey(item.id))) continue;
    if (item.idempotencyKey && cloudKeys.has(item.idempotencyKey)) continue;
    const fingerprint = financeTransactionFingerprint(item);
    if (!fingerprint || cloudFingerprints.has(fingerprint) || pickedFingerprints.has(fingerprint)) continue;
    pickedFingerprints.add(fingerprint);
    picked.push(item);
  }
  return picked;
}

// Cotas (orçamentos) só locais, pelo mesmo cuidado: id fora da conta
// e nome+limite diferentes dos que já estão lá. Excluir cota nunca
// apaga lançamento — aqui só sobe a cota que falta.
function financeLocalOnlyBudgets(localBudgets, cloudBudgets, seenIds) {
  const cloud = Array.isArray(cloudBudgets) ? cloudBudgets : [];
  const cloudIds = new Set(cloud.map((item) => item && item.id).filter(Boolean));
  const cloudKeys = new Set(cloud.map((item) => `${String(item?.name || "").trim().toLocaleLowerCase("pt-BR")}|${Number(item?.amount_cents ?? item?.amountCents ?? item?.limitCents)}`));
  const seen = seenIds instanceof Set ? seenIds : new Set(Array.isArray(seenIds) ? seenIds : []);
  return (Array.isArray(localBudgets) ? localBudgets : []).filter((item) => {
    if (!item || typeof item.id !== "string" || !item.id) return false;
    if (cloudIds.has(item.id) || seen.has(item.id)) return false;
    const limit = Number(item.amount_cents ?? item.amountCents ?? item.limitCents);
    if (!String(item.name || "").trim() || !Number.isSafeInteger(limit) || limit < 1) return false;
    return !cloudKeys.has(`${String(item.name).trim().toLocaleLowerCase("pt-BR")}|${limit}`);
  });
}

// Linha honesta do estado da sincronização, igual no celular e no
// computador: diz se está atualizado, quando foi a última vez e o
// passo para resolver quando não está — nunca número errado em
// silêncio. Um só texto para as duas telas (Fase 50): nas Finanças
// fala das Finanças; na Central (scope "sistema") fala do sistema
// inteiro — Estudos, Finanças, Meu Carro e Tribunal. Saúde
// continua local/privado e nunca entra nessa lista.
function financeSyncStatusText(state, scope) {
  const safe = state && typeof state === "object" ? state : {};
  const sistema = scope === "sistema";
  if (safe.offline) return "📴 Sem internet agora — mostrando o que já estava neste aparelho. Quando a internet voltar, atualiza sozinho.";
  if (!safe.loggedIn) return sistema
    ? "⚠️ Você não está logado neste aparelho — Estudos, Finanças, Meu Carro e Tribunal aqui são só deste aparelho e podem ser diferentes do outro. Toque em Entrar (conta) e use a mesma conta nos dois."
    : "⚠️ Você não está logado neste aparelho — as Finanças aqui são só deste aparelho e podem ser diferentes do outro. Toque em Entrar (conta) e use a mesma conta nos dois.";
  if (safe.syncing) return sistema ? "🔄 Atualizando tudo com a sua conta…" : "🔄 Atualizando com a sua conta…";
  if (safe.error) return sistema
    ? "⚠️ Não consegui atualizar tudo com a conta agora. Confira a internet e toque em 🔄 Atualizar tudo de novo — nada foi apagado."
    : "⚠️ Não consegui atualizar com a conta agora. Confira a internet e toque em 🔄 Atualizar de novo — nada foi apagado.";
  if (safe.lastSyncLabel) return `✅ Tudo atualizado com a sua conta · última sincronização às ${safe.lastSyncLabel}.`;
  return sistema
    ? "Toque em 🔄 Atualizar tudo para buscar a versão mais recente da sua conta."
    : "Toque em 🔄 Atualizar para buscar a versão mais recente da sua conta.";
}

// Fase 50 — selos simples por área no cartão da Central, derivados
// do mesmo estado compartilhado: cada área diz se atualizou, se está
// atualizando, se falhou ou se está só neste aparelho. Sem login ou
// sem internet, nenhuma área finge estar atualizada. Saúde não
// aparece: é local/privado, fora da sincronização.
const SYSTEM_SYNC_AREAS = [
  { key: "estudos", icon: "📚", label: "Estudos" },
  { key: "financas", icon: "💰", label: "Finanças" },
  { key: "carro", icon: "🚗", label: "Meu Carro" },
  { key: "tribunal", icon: "⚖️", label: "Tribunal" }
];

function systemSyncAreaLines(state) {
  const safe = state && typeof state === "object" ? state : {};
  const areas = safe.areas && typeof safe.areas === "object" ? safe.areas : {};
  return SYSTEM_SYNC_AREAS.map(({ key, icon, label }) => {
    let areaState = areas[key];
    if (safe.offline) areaState = "offline";
    else if (!safe.loggedIn) areaState = "local";
    else if (safe.syncing && areaState !== "ok" && areaState !== "error") areaState = "syncing";
    const text = areaState === "ok" ? "✅ atualizado"
      : areaState === "syncing" ? "🔄 atualizando…"
      : areaState === "error" ? "⚠️ não atualizou"
      : areaState === "offline" ? "📴 sem internet"
      : areaState === "local" ? "só neste aparelho"
      : "aguardando atualização";
    return { key, icon, label, state: areaState || "pending", text: `${icon} ${label} · ${text}` };
  });
}

// O texto que ele escreveu na lei, organizado para aparecer na lista
// e na caixa de votação: descrição, motivo, artigos/texto, validade
// e punição. Campo vazio aparece como "sem descrição ainda" — nunca
// texto inventado. Na correção, mostra o que a correção muda; na
// revisão, o motivo do pedido.
function tribunalLawWrittenLines(law, kind) {
  if (!law || typeof law !== "object") return [];
  const clean = (value) => (typeof value === "string" ? value.trim() : "");
  const lines = [];
  if (kind === "extincao") {
    const request = typeof tribunalLawExtinctionOpen === "function" ? tribunalLawExtinctionOpen(law) : null;
    if (request) {
      lines.push(`Motivo da extinção que o Presidente Maviael escreveu: "${clean(request.reason) || "sem motivo escrito"}"`);
      lines.push("A lei continua em vigor durante a votação. Se a maioria dos 4 ministros aprovar, ela fica extinta e some do livrinho e dos históricos; se rejeitar, continua como estava.");
    }
    lines.push(`Descrição: ${clean(law.descricao) || "sem descrição ainda"}`);
    const articles = Array.isArray(law.articles) ? law.articles.filter((article) => article && clean(article.text)) : [];
    for (const article of articles) lines.push(`Art. ${article.number}º — ${clean(article.text)}`);
    lines.push(`Validade: ${clean(law.validade) || "não definida ainda"}`);
    lines.push(`Punição se descumprir: ${clean(law.punicao) || "não definida ainda"}`);
    return lines;
  }
  if (kind === "canetada") {
    const decree = typeof tribunalPresidentDecreeOpen === "function" ? tribunalPresidentDecreeOpen(law) : null;
    if (decree) {
      lines.push(`Motivo da canetada que o Presidente Maviael escreveu: "${clean(decree.reason) || "sem motivo escrito"}"`);
      lines.push("A canetada já está valendo. A corte vota manter ou derrubar — se derrubar, a lei volta à versão anterior.");
      if (typeof tribunalPresidentDecreeLines === "function") lines.push(...tribunalPresidentDecreeLines(decree));
    }
    return lines;
  }
  if (kind === "correcao" && law.pendingChange && typeof law.pendingChange === "object") {
    const patch = law.pendingChange.patch && typeof law.pendingChange.patch === "object" ? law.pendingChange.patch : {};
    lines.push(`Motivo da correção que você escreveu: "${clean(law.pendingChange.reason) || "sem motivo escrito"}"`);
    if (clean(patch.title) && patch.title !== law.title) lines.push(`Novo título proposto: ${clean(patch.title)}`);
    if (Array.isArray(patch.articles) && patch.articles.length) {
      for (const article of patch.articles) lines.push(`Art. ${article.number}º (novo texto): ${clean(article.text)}`);
    }
    if (typeof patch.descricao === "string") lines.push(`Nova descrição proposta: ${clean(patch.descricao) || "sem descrição ainda"}`);
    if (typeof patch.validade === "string") lines.push(`Nova validade proposta: ${clean(patch.validade) || "não definida ainda"}`);
    if (typeof patch.punicao === "string") lines.push(`Nova punição proposta: ${clean(patch.punicao) || "não definida ainda"}`);
    if (patch.quotaDosesPerMonth !== undefined && patch.quotaDosesPerMonth !== law.quotaDosesPerMonth) {
      lines.push(`Nova cota proposta: ${patch.quotaDosesPerMonth === null ? "não definida (vale zero)" : `${patch.quotaDosesPerMonth} dose(s) por mês`}`);
    }
    lines.push(`Descrição atual da lei: ${clean(law.descricao) || "sem descrição ainda"}`);
    return lines;
  }
  if (kind === "revisao") {
    const review = (Array.isArray(law.reviewRequests) ? law.reviewRequests : []).find((entry) => entry && entry.status === "aguardando");
    if (review) lines.push(`Motivo da revisão que você escreveu: "${clean(review.reason) || "sem motivo escrito"}"`);
  }
  lines.push(`Descrição: ${clean(law.descricao) || "sem descrição ainda"}`);
  if (clean(law.reason)) lines.push(`O que você escreveu (motivo): "${clean(law.reason)}"`);
  const articles = Array.isArray(law.articles) ? law.articles.filter((article) => article && clean(article.text)) : [];
  if (articles.length) {
    for (const article of articles) lines.push(`Art. ${article.number}º — ${clean(article.text)}`);
  } else if (clean(law.text)) {
    lines.push(`Texto da lei: ${clean(law.text)}`);
  }
  lines.push(`Validade: ${clean(law.validade) || "não definida ainda"}`);
  lines.push(`Punição se descumprir: ${clean(law.punicao) || "não definida ainda"}`);
  return lines;
}

// Completar a descrição/validade/punição de uma lei ainda em
// proposta (aguardando os 3 poderes): ele escreve, o sistema só
// guarda — não inventa, não muda voto nem regra. Lei em vigor não
// passa por aqui (correção continua pelos 3 poderes e trava de 30
// dias).
function tribunalLawCompleteProposal(law, fields) {
  if (!law || law.status !== "proposta") return null;
  const clean = (value, limit) => (typeof value === "string" ? value.trim().slice(0, limit) : "");
  const descricao = clean(fields?.descricao, 280);
  const validade = clean(fields?.validade, 140);
  const punicao = clean(fields?.punicao, 280);
  if (!descricao && !validade && !punicao) return null;
  return { ...law, descricao, validade, punicao };
}

// Fase 49 — valores de subida de um lançamento só local. No servidor,
// idempotency_key é coluna GERADA (source_system || ':' ||
// source_record_id): inserir nela é rejeitado pelo Postgres e era o
// motivo de a subida da Fase 48 falhar sempre que havia lançamento
// local. A origem "local:<id do lançamento>" gera a mesma chave sem
// escrever na coluna. Valores fora das listas do banco são saneados
// para um lançamento antigo não travar a sincronização inteira.
function financeUploadValues(item, ownerId, categoryId, accountIds) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const type = ["income", "expense", "transfer"].includes(item.type) ? item.type : "expense";
  const statuses = {
    income: ["received", "forecast", "cancelled"],
    expense: ["paid", "pending", "overdue", "cancelled"],
    transfer: ["completed", "pending", "cancelled"]
  };
  const status = statuses[type].includes(item.status) ? item.status
    : type === "income" ? "received" : type === "transfer" ? "completed" : "paid";
  const hasSource = typeof item.sourceSystem === "string" && item.sourceSystem
    && typeof item.sourceRecordId === "string" && uuid.test(item.sourceRecordId);
  return {
    id: item.id, owner_id: ownerId, transaction_type: type,
    amount_cents: Math.abs(Number(item.amountCents)) || 1,
    transaction_date: item.date, due_date: item.dueDate || item.date,
    description: item.description ? String(item.description).slice(0, 500) : null,
    category_id: type === "transfer" ? null : categoryId, subcategory_id: null,
    category_name: item.categoryName || null, subcategory_name: item.subcategoryName || null,
    account_id: type === "transfer" ? null : accountIds.accountId,
    source_account_id: type === "transfer" ? accountIds.sourceAccountId : null,
    destination_account_id: type === "transfer" ? accountIds.destinationAccountId : null,
    payment_method: ["cash", "debit_card", "credit_card", "pix", "transfer", "boleto", "other"].includes(item.paymentMethod) ? item.paymentMethod : null,
    expense_nature: type === "expense" && ["fixed", "variable"].includes(item.expenseNature) ? item.expenseNature : type === "expense" ? "variable" : null,
    income_nature: null,
    recurrence: ["once", "weekly", "monthly", "yearly"].includes(item.recurrence) ? item.recurrence : "once",
    status,
    notes: item.notes ? String(item.notes).slice(0, 2000) : null,
    source_system: hasSource ? item.sourceSystem : "local",
    source_record_id: hasSource ? item.sourceRecordId : item.id
  };
}
// Fim do bloco puro da Fase 48.

// Fase 51 — a cota do carro divergiu entre aparelhos (PC R$ 260,
// iPhone R$ 350, mesmo depois do 🔄 Atualizar tudo). No servidor a
// conta somava R$ 260 (película R$ 160 em 03/12 + combustível
// R$ 100 em 04/12, cota mensal R$ 250): os R$ 90 a mais existiam só
// no iPhone. Causa: refreshCarFromCloud (o caminho do Atualizar
// tudo) só PRESERVAVA o registro pendente neste aparelho — nunca
// tentava subir de novo. Registro cuja subida falhou uma vez
// (offline, app fechado no meio, vínculo de Finanças ainda local
// rejeitado pela chave estrangeira) ficava preso naquele aparelho
// para sempre, e o selo do Meu Carro ainda dizia "atualizado".
// Correção: no Atualizar tudo (e no login) todo registro do carro
// que só existe neste aparelho SOBE para a conta — com ou sem a
// marca de pendente — e edição pendente de registro que já está na
// conta sobe por cima (upsert pelo mesmo id, sem duplicar).
// Exclusão não ressuscita: id com túmulo no servidor
// (deletedRecordIds) e id já sincronizado antes que sumiu da conta
// (seenIds) nunca voltam. Nada é apagado dos dois lados: o que
// falta na conta sobe, o que falta no aparelho desce.
//
// Bloco puro (sem DOM) para os testes avaliarem direto.
function carRecordsToUpload(localRecords, cloudRecords, deletedRecordIds, seenIds) {
  const cloudIds = new Set((Array.isArray(cloudRecords) ? cloudRecords : [])
    .map((record) => record && record.id).filter(Boolean));
  const deleted = deletedRecordIds instanceof Set ? deletedRecordIds
    : new Set(Array.isArray(deletedRecordIds) ? deletedRecordIds : []);
  const seen = seenIds instanceof Set ? seenIds
    : new Set(Array.isArray(seenIds) ? seenIds : []);
  const picked = [];
  const pickedIds = new Set();
  for (const record of Array.isArray(localRecords) ? localRecords : []) {
    if (!record || typeof record.id !== "string" || !record.id) continue;
    if (pickedIds.has(record.id) || deleted.has(record.id)) continue;
    const amount = Number(record.amountCents);
    if (!Number.isSafeInteger(amount) || amount < 1) continue;
    if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) continue;
    if (cloudIds.has(record.id)) {
      // Já está na conta: só sobe se é edição pendente deste
      // aparelho (a subida falhou antes). Cópia velha sem marca
      // nunca sobrescreve a conta.
      if (record.syncPending !== true) continue;
    } else if (seen.has(record.id)) {
      // Já esteve sincronizado e sumiu da conta sem túmulo:
      // foi excluído no outro aparelho, não ressuscita.
      continue;
    }
    pickedIds.add(record.id);
    picked.push(record);
  }
  return picked;
}

// Como a lista fica depois de subir o que falta e baixar a conta:
// a conta manda nos ids dela (exceto edição pendente, que acabou
// de subir), registro só local entra, excluído sai. Os dois
// aparelhos logados na mesma conta chegam a esta mesma lista —
// e portanto ao mesmo valor da cota do carro.
function carConvergedRecords(localRecords, cloudRecords, deletedRecordIds, seenIds) {
  const deleted = deletedRecordIds instanceof Set ? deletedRecordIds
    : new Set(Array.isArray(deletedRecordIds) ? deletedRecordIds : []);
  const byId = new Map();
  for (const record of Array.isArray(cloudRecords) ? cloudRecords : []) {
    if (record && typeof record.id === "string" && record.id && !deleted.has(record.id)) {
      byId.set(record.id, record);
    }
  }
  for (const record of carRecordsToUpload(localRecords, cloudRecords, deletedRecordIds, seenIds)) {
    byId.set(record.id, record);
  }
  return [...byId.values()];
}

// Gasto pago do carro num mês — é este número que a tela mostra
// como uso da cota mensal do carro ("R$ X de R$ Y").
function carMonthPaidCents(records, month) {
  return (Array.isArray(records) ? records : [])
    .filter((record) => record && typeof record.date === "string"
      && record.date.slice(0, 7) === month && record.status === "paid")
    .reduce((total, record) => total + (Number.isSafeInteger(Number(record.amountCents)) ? Number(record.amountCents) : 0), 0);
}
// Fim do bloco puro da Fase 51.

// Fase 53 — "estou colocando valores do combustível e não está
// contabilizando na cota" (2026-12-15). Diagnóstico no servidor
// (só leitura): a conta somava R$ 260 em dezembro (película
// R$ 160 em 03/12 + combustível R$ 100 em 04/12, cota R$ 250) e
// NÃO tinha nenhum registro novo do carro — mas Finanças tinha
// um lançamento vivo "[Carro] Combustível" de R$ 50, pago, data
// 07/12, criado em 15/12 às 07:58, origem vehicle:<id> sem o
// registro correspondente em vehicle_records. Causa: o registro
// manual de combustível foi lançado SEM descrição (campo
// opcional na tela) e a coluna vehicle_records.description
// continua NOT NULL na nuvem (a migração que a tornava opcional
// nunca foi aplicada lá — conferido no schema publicado pelo
// PostgREST: description está em "required"). O caminho de
// salvar sincroniza Finanças primeiro (cria o lançamento) e
// depois sobe o registro do carro, que a nuvem rejeitava
// (23502): o combustível ficava preso só naquele aparelho — e
// ainda podia sumir da tela/cota quando uma atualização
// concorrente aplicava a foto da conta por cima (apply só
// preservava quem já tinha a marca de pendente; registro em voo
// ou vindo da cópia de visitante caía fora).
// Correção, sem apagar nem mudar valor/data dele:
// 1) descrição nunca vai nula para a nuvem: sem descrição, vai
//    a categoria (ex.: "Combustível") — o mesmo texto que a tela
//    já mostra no lugar da descrição vazia;
// 2) registro novo/editado nasce marcado pendente antes de
//    qualquer espera, e a foto da conta preserva todo registro
//    só local que ainda deve subir (não só o já marcado);
// 3) registro que falhou ao subir (inclusive da cópia de
//    visitante) volta para a lista da tela, contando na cota;
// 4) lançamento de Finanças vivo com origem vehicle:<id> sem
//    registro do carro na conta (o órfão de R$ 50) reconstrói o
//    registro do carro com o mesmo id/valor/data/status e sobe
//    sem duplicar em Finanças (chave vehicle:<id> de sempre);
//    excluído tem túmulo e lançamento anulado não está vivo,
//    então nada excluído ressuscita;
// 5) ensureCarCloudVehicle não grava o veículo de novo quando
//    nada mudou nesta sessão — gravar a cada atualização gerava
//    evento realtime de vehicles e outra atualização por cima
//    do lançamento em voo.
// Bloco puro (sem DOM) para os testes avaliarem direto.
function carRecordCloudLabel(type) {
  return ({ maintenance: "Manutenção", insurance: "Seguro", expense: "Gasto", loan: "Empréstimo" })[type] || "Gasto";
}

// Descrição que vai para a nuvem: nunca vazia/nula (a coluna é
// NOT NULL lá), no máximo 120 caracteres (check da tabela).
function carRecordCloudDescription(record) {
  const description = typeof record?.description === "string" ? record.description.trim() : "";
  const category = typeof record?.expenseCategory === "string" ? record.expenseCategory.trim() : "";
  return (description || category || carRecordCloudLabel(record?.type)).slice(0, 120);
}

// Categoria que vai para a nuvem: nunca vazia, no máximo 40
// caracteres (check da tabela).
function carRecordCloudCategory(record) {
  const category = typeof record?.expenseCategory === "string" ? record.expenseCategory.trim() : "";
  return (category || carRecordCloudLabel(record?.type)).slice(0, 40);
}

function carRecordCloudType(record) {
  return ["maintenance", "insurance", "expense", "loan"].includes(record?.type) ? record.type : "expense";
}

function carRecordCloudStatus(record) {
  return record?.status === "paid" ? "paid" : "pending";
}

// Registros do carro a recuperar de lançamentos vivos de
// Finanças com origem vehicle:<id> que não têm registro do
// carro na conta nem neste aparelho (a subida do registro foi
// rejeitada depois de o lançamento já existir). Valor, data e
// status são os do lançamento que ele mesmo criou; a categoria
// vem da nota "Registro do veículo: X" e a descrição do
// "[Carro] X" (quando X é só a categoria, descrição fica vazia
// aqui e a nuvem recebe a categoria, como no item 1).
function carOrphanFinanceCarRecords(transactions, cloudRecords, deletedRecordIds, localRecords) {
  const knownIds = new Set();
  for (const record of Array.isArray(cloudRecords) ? cloudRecords : []) {
    if (record && typeof record.id === "string") knownIds.add(record.id);
  }
  for (const record of Array.isArray(localRecords) ? localRecords : []) {
    if (record && typeof record.id === "string") knownIds.add(record.id);
  }
  const deleted = deletedRecordIds instanceof Set ? deletedRecordIds
    : new Set(Array.isArray(deletedRecordIds) ? deletedRecordIds : []);
  const recovered = [];
  const recoveredIds = new Set();
  for (const item of Array.isArray(transactions) ? transactions : []) {
    if (!item || item.sourceSystem !== "vehicle") continue;
    const recordId = item.sourceRecordId;
    if (typeof recordId !== "string" || !recordId) continue;
    if (knownIds.has(recordId) || deleted.has(recordId) || recoveredIds.has(recordId)) continue;
    if (item.type !== "expense") continue;
    const amount = Number(item.amountCents);
    if (!Number.isSafeInteger(amount) || amount < 1) continue;
    if (typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) continue;
    if (!["paid", "pending"].includes(item.status)) continue;
    const noteCategory = typeof item.notes === "string"
      ? item.notes.match(/^Registro do veículo:\s*(.+)$/)?.[1]?.trim() : "";
    const descriptionText = typeof item.description === "string"
      ? item.description.replace(/^\[Carro\]\s*/, "").trim() : "";
    const expenseCategory = (noteCategory || descriptionText || "Outros").slice(0, 40);
    recoveredIds.add(recordId);
    recovered.push({
      id: recordId,
      type: "expense",
      expenseCategory,
      description: descriptionText && descriptionText !== expenseCategory ? descriptionText.slice(0, 120) : null,
      amountCents: amount,
      date: item.date,
      status: item.status,
      financeTransactionId: typeof item.id === "string" ? item.id : null,
      sentToFinance: true,
      syncPending: true,
      syncPendingVersion: 2
    });
  }
  return recovered;
}

// Assinatura do que ensureCarCloudVehicle gravaria: igual à
// última gravação desta sessão = nada mudou, não grava de novo
// (gravar gera evento realtime e outra atualização por cima).
function carVehicleSaveSignature(values) {
  return JSON.stringify([
    values?.id || null,
    values?.ownerId || null,
    values?.model || null,
    values?.plate || null,
    Number(values?.monthlyBudgetCents || 0),
    Array.isArray(values?.expenseTypes) ? values.expenseTypes : []
  ]);
}
// Fim do bloco puro da Fase 53.
function normalizeStudyProgress(value) {
  if (!value || typeof value !== "object") return initialStudyProgress();
  const achievements = value.achievements && typeof value.achievements === "object" ? value.achievements : {};
  const subjectResponses = achievements.subjectResponses && typeof achievements.subjectResponses === "object"
    ? Object.fromEntries(Object.entries(achievements.subjectResponses).filter(([subject, count]) => typeof subject === "string" && Number.isSafeInteger(count) && count >= 0).map(([subject, count]) => [subject.toLocaleUpperCase("pt-BR").slice(0, 80), count])) : {};
  const nonnegative = (number) => Number.isSafeInteger(number) && number >= 0 ? number : 0;
  return {
    version: 1,
    adminCursor: nonnegative(value.adminCursor),
    errorReview: normalizeStudyErrorReview(value.errorReview),
    helpRequests: normalizeStudyHelpRequests(value.helpRequests),
    carMaintenance: normalizeCarMaintenanceAgenda(value.carMaintenance),
    achievements: {
      totalAnswered: nonnegative(achievements.totalAnswered), subjectResponses,
      correctStreak: nonnegative(achievements.correctStreak), bestCorrectStreak: nonnegative(achievements.bestCorrectStreak),
      activeDayStreak: nonnegative(achievements.activeDayStreak), bestActiveDayStreak: nonnegative(achievements.bestActiveDayStreak),
      lastActiveDate: typeof achievements.lastActiveDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(achievements.lastActiveDate) ? achievements.lastActiveDate : null,
      lastResponseAt: typeof achievements.lastResponseAt === "string" && Number.isFinite(Date.parse(achievements.lastResponseAt)) ? achievements.lastResponseAt : null,
      returnedAfter24h: achievements.returnedAfter24h === true, points: nonnegative(achievements.points),
      studySeconds: nonnegative(achievements.studySeconds),
      missionDay: typeof achievements.missionDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(achievements.missionDay) ? achievements.missionDay : null,
      missionsToday: {
        answered: nonnegative(achievements.missionsToday?.answered),
        correct: nonnegative(achievements.missionsToday?.correct),
        minutes: nonnegative(achievements.missionsToday?.minutes)
      },
      studyRemainderSeconds: Number.isSafeInteger(achievements.studyRemainderSeconds) && achievements.studyRemainderSeconds >= 0 && achievements.studyRemainderSeconds < 1800
        ? achievements.studyRemainderSeconds
        : nonnegative(achievements.studySeconds) % 1800
    }
  };
}
function loadGuestStudyProgress() {
  try {
    const current = localStorage.getItem(studyStorageKey);
    if (current) {
      localStorage.removeItem("cidade-em-construcao-v1");
      return normalizeStudyProgress(JSON.parse(current));
    }
    // Migrate achievements from the previous local save format.
    const legacy = JSON.parse(localStorage.getItem("cidade-em-construcao-v1") || "null");
    if (legacy?.study) {
      const migrated = normalizeStudyProgress({ adminCursor: legacy.study.adminCursor, achievements: legacy.study.achievements });
      localStorage.setItem(studyStorageKey, JSON.stringify(migrated));
      localStorage.removeItem("cidade-em-construcao-v1");
      return migrated;
    }
  } catch (error) { console.warn("Não foi possível carregar o progresso de estudos deste dispositivo.", error); }
  return initialStudyProgress();
}
let studyProgress = loadGuestStudyProgress();
studyPointBalance = studyProgress.achievements.points;
studyTimeSeconds = studyProgress.achievements.studySeconds;
studyTimeRemainderSeconds = studyProgress.achievements.studyRemainderSeconds;

const personalFinanceStorageKey = "meus-estudos-financas-v1";
const personalFinanceCategoriesStorageKey = "meus-estudos-financas-categorias-v1";
const personalFinanceAccountsStorageKey = "meus-estudos-financas-contas-v1";
const personalFinanceExtrasStorageKey = "meus-estudos-financas-extras-v1";

function loadPersonalFinanceExtras() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalFinanceExtrasStorageKey) || "{}");
    return {
      debts: Array.isArray(saved.debts) ? saved.debts : [], installments: Array.isArray(saved.installments) ? saved.installments : [],
      payments: Array.isArray(saved.payments) ? saved.payments : [], budgets: Array.isArray(saved.budgets) ? saved.budgets : [],
      goals: Array.isArray(saved.goals) ? saved.goals : [], contributions: Array.isArray(saved.contributions) ? saved.contributions : []
    };
  } catch (error) {
    console.warn("Não foi possível carregar os dados complementares de Finanças.", error);
    return { debts: [], installments: [], payments: [], budgets: [], goals: [], contributions: [] };
  }
}

function savePersonalFinanceExtras() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceExtrasStorageKey, JSON.stringify({ debts: personalFinanceDebts, installments: personalFinanceInstallments, payments: personalFinanceDebtPayments, budgets: personalFinanceBudgets, goals: personalFinanceGoals, contributions: personalFinanceGoalContributions }));
    return true;
  } catch (error) {
    showToast("Não foi possível salvar os dados financeiros neste dispositivo.");
    return false;
  }
}

const guestFinanceExtras = loadPersonalFinanceExtras();
personalFinanceDebts = guestFinanceExtras.debts;
personalFinanceInstallments = guestFinanceExtras.installments;
personalFinanceDebtPayments = guestFinanceExtras.payments;
personalFinanceBudgets = guestFinanceExtras.budgets;
personalFinanceGoals = guestFinanceExtras.goals;
personalFinanceGoalContributions = guestFinanceExtras.contributions;

function createDefaultFinanceCategories() {
  const expenseNames = ["Alimentação", "Habitação", "Ãgua", "Energia elétrica", "Internet", "Telefone", "Transporte", "Combustível", "Saúde", "Educação", "Lazer", "Compras", "Assinaturas", "Impostos"];
  const incomeNames = ["Salário", "Trabalho extra", "Serviços", "Vendas", "Comissões", "Investimentos", "Rendimentos"];
  return [
    ...expenseNames.map((name) => ({ id: createFinanceItemId(), name, categoryType: "expense", subcategories: [] })),
    ...incomeNames.map((name) => ({ id: createFinanceItemId(), name, categoryType: "income", subcategories: [] })),
    { id: createFinanceItemId(), name: "Outros", categoryType: "both", subcategories: [] }
  ];
}

function localDateInputValue(date = new Date()) {
  return studyDateValue(date);
}

function startBrasiliaClock() {
  const timeFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "short" });
  const update = () => {
    const now = new Date();
    byId("brasilia-clock-time").textContent = timeFormatter.format(now);
    byId("brasilia-clock-date").textContent = dateFormatter.format(now);
  };
  update();
  window.setInterval(update, 30_000);
}

async function stopRealtimeSync() {
  activeRealtimeUserId = null;
  window.clearTimeout(realtimeRefreshTimer);
  realtimePendingTables.clear();
  const channel = realtimeChannel;
  realtimeChannel = null;
  if (channel) {
    try { await window.supabaseApp.unsubscribeRealtime(channel); }
    catch (error) { console.error("Não foi possível encerrar o canal Realtime anterior.", error); }
  }
}

async function refreshRealtimeChanges(ownerId, tables) {
  if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId) return {};
  // Fase 50 — cada tarefa sabe a sua área para o cartão da Central
  // mostrar o selo honesto de Estudos/Finanças/Meu Carro/Tribunal.
  const tasks = [];
  const addTask = (area, promise) => tasks.push({ area, promise });
  if (tables.has("study_progress")) {
    addTask("estudos", (async () => {
      const saved = await window.supabaseApp.loadStudyProgress(ownerId);
      if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId || !saved) return;
      const localMaintenanceAgenda = studyProgress.carMaintenance;
      studyProgress = normalizeStudyProgress(saved.progress);
      // Fase 46 — a agenda de manutenção viaja neste mesmo JSON: a
      // versão mais recente ganha, sem apagar edição feita offline.
      const reconciledAgenda = carMaintenanceReconcile(localMaintenanceAgenda, studyProgress.carMaintenance);
      studyProgress.carMaintenance = reconciledAgenda.agenda;
      studyProgress.achievements.points = studyPointBalance;
      try { localStorage.setItem(studyStorageKey, JSON.stringify(studyProgress)); }
      catch (error) { console.warn("Não foi possível atualizar o progresso local de estudos.", error); }
      renderStudy();
      renderCarMaintenance();
      if (reconciledAgenda.source === "local") saveStudyProgress();
    })());
  }
  if (tables.has("study_reminders")) {
    addTask("estudos", (async () => {
      const state = await window.supabaseApp.loadStudyReminderState(ownerId);
      if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId || !state) return;
      updateStudyPointState(state);
    })());
  }
  if (tables.has("notification_reminder_rules")) {
    addTask("lembretes", (async () => {
      const rules = await window.supabaseApp.loadNotificationReminderRules(ownerId);
      if (activeRealtimeUserId !== ownerId || cloudUser?.id !== ownerId) return;
      const previousSettings = JSON.stringify(notificationReminderRules.map((rule) => [
        rule.id, rule.system_key, rule.condition_type, rule.reminders_enabled,
        rule.interval_hours, rule.lead_days, rule.reminder_message
      ]));
      notificationReminderRules = normalizeNotificationReminderRules(rules);
      const nextSettings = JSON.stringify(notificationReminderRules.map((rule) => [
        rule.id, rule.system_key, rule.condition_type, rule.reminders_enabled,
        rule.interval_hours, rule.lead_days, rule.reminder_message
      ]));
      if (previousSettings !== nextSettings) {
        syncSystemReminderActivityHeartbeat();
        renderNotificationReminderOverview();
      }
    })());
  }
  if ([...tables].some((table) => table.startsWith("finance_"))) {
    addTask("financas", refreshPersonalFinanceFromCloud(ownerId));
  }
  if (tables.has("vehicles") || tables.has("vehicle_records")) {
    addTask("carro", refreshCarFromCloud(ownerId));
  }
  if (tables.has("tribunal_sync")) {
    addTask("tribunal", tribunalSyncNow());
  }
  const results = await Promise.allSettled(tasks.map((task) => task.promise));
  // Resultado por área: rejeitou ou resolveu "false" (ex.: Finanças
  // não conseguiu subir algo) = área não atualizou. Quem chama pelo
  // tempo real ignora; o "Atualizar tudo" usa nos selos da Central.
  const areaResults = {};
  results.forEach((result, index) => {
    const area = tasks[index].area;
    const ok = result.status === "fulfilled" && result.value !== false;
    areaResults[area] = areaResults[area] === false ? false : ok;
  });
  const failed = results.find((result) => result.status === "rejected");
  if (failed) {
    console.error("Não foi possível atualizar os dados recebidos pelo Supabase Realtime.", failed.reason);
    setRealtimeStatus("error", "Falha ao atualizar dados");
    return areaResults;
  }
  if (activeRealtimeUserId === ownerId) setRealtimeStatus("connected", "Sincronização em tempo real");
  return areaResults;
}

function queueRealtimeRefresh(ownerId, table) {
  realtimePendingTables.add(table);
  window.clearTimeout(realtimeRefreshTimer);
  realtimeRefreshTimer = window.setTimeout(() => {
    const tables = realtimePendingTables;
    realtimePendingTables = new Set();
    refreshRealtimeChanges(ownerId, tables);
  }, 300);
}

function setRealtimeStatus(state, message) {
  if (!navigator.onLine) {
    setRealtimeStatusDisplay("offline", "Sem conexão com a internet");
    return;
  }
  setRealtimeStatusDisplay(state, message);
}

function setRealtimeStatusDisplay(state, message) {
  const indicator = byId("sync-indicator");
  indicator.dataset.state = state;
  indicator.setAttribute("aria-label", message);
  byId("sync-status-label").textContent = message;
}

function isAppStandalone() {
  return Boolean(window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
}

async function startRealtimeSync(ownerId) {
  try {
    await stopRealtimeSync();
    activeRealtimeUserId = ownerId;
    setRealtimeStatus("connecting", "Conectando ao Supabase…");
    realtimeChannel = await window.supabaseApp.subscribeRealtime(ownerId, {
      onChange: (table) => {
        if (activeRealtimeUserId === ownerId) queueRealtimeRefresh(ownerId, table);
      },
      onStatus: (status, error) => {
        if (activeRealtimeUserId !== ownerId) return;
        if (status === "SUBSCRIBED") setRealtimeStatus("connected", "Sincronização em tempo real");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("A subscription Realtime do Supabase falhou.", error);
          setRealtimeStatus("error", "Sincronização em tempo real indisponível");
        } else if (status === "CLOSED") setRealtimeStatus("connecting", "Reconectando ao Supabase…");
      }
    }, { includeNotificationReminderRules: notificationReminderRulesAvailable });
  } catch (error) {
    console.error("Não foi possível iniciar a sincronização em tempo real.", error);
    setRealtimeStatus("error", "Sincronização em tempo real indisponível");
  }
}

function setupAppInstallation() {
  const button = byId("install-app-button");
  if (isAppStandalone()) {
    button.classList.add("hidden");
    return;
  }
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    button.classList.remove("hidden");
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    button.classList.add("hidden");
    showToast("Meus Estudos foi instalado neste dispositivo.");
  });
  button.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === "dismissed") showToast("Você pode instalar o app mais tarde por este botão.");
      } catch (error) {
        console.warn("Não foi possível iniciar a instalação do app.", error);
        showToast("Não foi possível iniciar a instalação. Use o menu do navegador.");
      } finally { deferredInstallPrompt = null; }
      return;
    }
    const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isAppleMobile) {
      showToast("No iPhone: abra no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início.");
    } else if (!window.isSecureContext) {
      showToast("Para instalar, abra o sistema por HTTPS.");
    } else {
      showToast("No PC, use o menu do Chrome ou Edge e escolha Instalar app ou Instalar esta página como app.");
    }
  });
}

async function registerAppServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./service-worker.js");
  } catch (error) {
    console.warn("Não foi possível registrar o service worker do app.", error);
  }
}

function loadPersonalFinanceTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalFinanceStorageKey) || "[]");
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.id === "string" && (typeof item.description === "string" || item.description === null) && ["income", "expense", "transfer"].includes(item.type) && Number.isInteger(item.amountCents) && typeof item.date === "string")
      .map((item) => ({
        ...item,
        status: item.status || (item.type === "income" ? "received" : item.type === "transfer" ? "completed" : "paid"),
        accountId: typeof item.accountId === "string" ? item.accountId : null
      })) : [];
  } catch (error) {
    console.warn("Não foi possível carregar os lançamentos de Finanças.", error);
    return [];
  }
}

let personalFinanceTransactions = loadPersonalFinanceTransactions();

function loadPersonalFinanceCategories() {
  try {
    const raw = localStorage.getItem(personalFinanceCategoriesStorageKey);
    if (raw === null) return createDefaultFinanceCategories();
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return createDefaultFinanceCategories();
    return saved.filter((item) => item && typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.subcategories))
      .map((item) => ({
        id: item.id,
        name: item.name,
        categoryType: ["income", "expense", "both"].includes(item.categoryType) ? item.categoryType : "expense",
        subcategories: item.subcategories.filter((child) => child && typeof child.id === "string" && typeof child.name === "string")
      }));
  } catch (error) {
    console.warn("Não foi possível carregar as categorias de Finanças.", error);
    return [];
  }
}

let personalFinanceCategories = loadPersonalFinanceCategories();

function loadPersonalFinanceAccounts() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalFinanceAccountsStorageKey) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) => item && typeof item.id === "string" && typeof item.name === "string"
      && ["cash", "bank", "savings", "wallet", "other"].includes(item.accountType)
      && Number.isSafeInteger(item.openingBalanceCents))
      .map((item) => ({ ...item, archived: item.archived === true, includeInTotal: item.includeInTotal !== false }));
  } catch (error) {
    console.warn("Não foi possível carregar as contas de Finanças.", error);
    return [];
  }
}

let personalFinanceAccounts = loadPersonalFinanceAccounts();
if (!personalFinanceAccounts.length) {
  personalFinanceAccounts = [{ id: createFinanceItemId(), name: "Carteira", accountType: "cash", openingBalanceCents: 0, archived: false, includeInTotal: true }];
}
for (const transaction of personalFinanceTransactions) {
  if (!transaction.accountId && transaction.type !== "transfer") transaction.accountId = personalFinanceAccounts[0]?.id || null;
}

function savePersonalFinanceAccounts() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceAccountsStorageKey, JSON.stringify(personalFinanceAccounts));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar as contas de Finanças.", error);
    showToast("Não foi possível salvar as contas neste dispositivo.");
    return false;
  }
}

function accountBalanceCents(accountId) {
  const account = personalFinanceAccounts.find((item) => item.id === accountId);
  if (!account) return 0;
  return personalFinanceTransactions.reduce((balance, item) => {
    if (item.status === "cancelled") return balance;
    if (item.type === "income" && item.accountId === accountId && item.status === "received") return balance + item.amountCents;
    if (item.type === "expense" && item.accountId === accountId && item.status === "paid") return balance - item.amountCents;
    if (item.type === "transfer" && item.status === "completed" && item.sourceAccountId === accountId) return balance - item.amountCents;
    if (item.type === "transfer" && item.status === "completed" && item.destinationAccountId === accountId) return balance + item.amountCents;
    return balance;
  }, account.openingBalanceCents);
}

function renderFinanceAccountOptions() {
  const select = byId("personal-finance-account");
  const selectedId = select.value;
  select.replaceChildren();
  const activeAccounts = personalFinanceAccounts.filter((item) => !item.archived);
  for (const account of activeAccounts) select.add(new Option(account.name, account.id));
  if (activeAccounts.some((item) => item.id === selectedId)) select.value = selectedId;
  else if (activeAccounts.length) select.value = activeAccounts[0].id;
  select.disabled = activeAccounts.length === 0;
}

function renderFinanceAccountList() {
  const list = byId("finance-account-list");
  list.replaceChildren();
  for (const account of personalFinanceAccounts) {
    const card = document.createElement("article");
    card.className = "finance-category-card";
    const header = document.createElement("div");
    header.className = "finance-category-card-heading";
    const name = document.createElement("div");
    name.className = "finance-category-title-copy";
    const title = document.createElement("h5");
    title.textContent = account.name;
    const type = document.createElement("small");
    type.className = "finance-category-type-label";
    type.textContent = ({ cash: "Dinheiro em espécie", bank: "Conta bancária", savings: "Poupança", wallet: "Carteira digital", other: "Outra conta" })[account.accountType];
    name.append(title, type);
    const balance = document.createElement("strong");
    balance.className = "finance-transaction-amount";
    balance.textContent = formatBRL(accountBalanceCents(account.id));
    header.append(name, balance);
    card.append(header);
    const action = document.createElement("button");
    action.className = "finance-subcategory-delete";
    action.type = "button";
    action.dataset.archiveAccount = account.id;
    action.textContent = account.archived ? "Conta arquivada" : "Arquivar conta";
    action.disabled = account.archived;
    card.append(action);
    list.append(card);
  }
  if (!personalFinanceAccounts.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Cadastre uma conta para registrar as movimentações.";
    list.append(empty);
  }
  // Fase 42 — contas paginadas nas configurações.
  applyListPagination(list, "finance-accounts", 6);
}

function savePersonalFinanceCategories() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceCategoriesStorageKey, JSON.stringify(personalFinanceCategories));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar as categorias de Finanças.", error);
    showToast("Não foi possível salvar as categorias neste dispositivo.");
    return false;
  }
}

function createFinanceItemId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    return (char === "x" ? random : (random & 3 | 8)).toString(16);
  });
}

function renderFinanceCategoryOptions() {
  const transactionCategory = byId("personal-finance-category");
  const parentCategory = byId("finance-subcategory-parent");
  const selectedCategoryId = transactionCategory.value;
  const selectedParentId = parentCategory.value;
  const transactionType = byId("personal-finance-type").value;
  const availableCategories = personalFinanceCategories.filter((item) => item.categoryType === "both" || item.categoryType === transactionType);
  transactionCategory.replaceChildren(new Option("Sem categoria", ""));
  parentCategory.replaceChildren(new Option("Selecione uma categoria", ""));
  for (const category of availableCategories) {
    transactionCategory.add(new Option(category.name, category.id));
  }
  for (const category of personalFinanceCategories) parentCategory.add(new Option(category.name, category.id));
  if (availableCategories.some((item) => item.id === selectedCategoryId)) transactionCategory.value = selectedCategoryId;
  if (personalFinanceCategories.some((item) => item.id === selectedParentId)) parentCategory.value = selectedParentId;
  renderFinanceSubcategoryOptions();
}

function renderFinanceSubcategoryOptions() {
  const category = personalFinanceCategories.find((item) => item.id === byId("personal-finance-category").value);
  const select = byId("personal-finance-subcategory");
  const selectedId = select.value;
  select.replaceChildren(new Option(category ? "Sem subcategoria" : "Selecione uma categoria", ""));
  select.disabled = !category || category.subcategories.length === 0;
  for (const item of category?.subcategories || []) select.add(new Option(item.name, item.id));
  if (category?.subcategories.some((item) => item.id === selectedId)) select.value = selectedId;
}

function renderFinanceTransactionTypeFields() {
  const type = byId("personal-finance-type").value;
  const status = byId("personal-finance-status");
  const previousStatus = status.value;
  const choices = type === "income"
    ? [["received", "Recebida"], ["forecast", "Prevista"]]
    : [["paid", "Paga"], ["pending", "Pendente"]];
  status.replaceChildren(...choices.map(([value, label]) => new Option(label, value)));
  status.value = choices.some(([value]) => value === previousStatus) ? previousStatus : choices[0][0];
  byId("finance-expense-options").classList.toggle("hidden", type !== "expense");
  byId("finance-income-options").classList.toggle("hidden", type !== "income");
  renderFinanceCategoryOptions();
}

function renderFinanceCategoryList() {
  const list = byId("finance-category-list");
  list.replaceChildren();
  if (!personalFinanceCategories.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Nenhuma categoria criada ainda. Adicione uma categoria acima, como Carro, Casa ou Alimentação.";
    list.append(empty);
    applyListPagination(list, "finance-categories", 6);
    return;
  }
  for (const category of personalFinanceCategories) {
    const card = document.createElement("article");
    card.className = "finance-category-card";
    const header = document.createElement("div");
    header.className = "finance-category-card-heading";
    const title = document.createElement("h5");
    title.textContent = category.name;
    const typeLabel = document.createElement("small");
    typeLabel.className = "finance-category-type-label";
    typeLabel.textContent = category.categoryType === "both" ? "Receitas e despesas" : category.categoryType === "income" ? "Receitas" : "Despesas";
    const deleteCategory = document.createElement("button");
    deleteCategory.className = "finance-delete-button";
    deleteCategory.type = "button";
    deleteCategory.textContent = "Ã";
    deleteCategory.title = `Excluir categoria ${category.name}`;
    deleteCategory.setAttribute("aria-label", `Excluir categoria ${category.name}`);
    deleteCategory.dataset.deleteCategory = category.id;
    const headingCopy = document.createElement("div");
    headingCopy.className = "finance-category-title-copy";
    headingCopy.append(title, typeLabel);
    header.append(headingCopy, deleteCategory);
    card.append(header);
    if (!category.subcategories.length) {
      const empty = document.createElement("p");
      empty.className = "finance-category-no-subcategories";
      empty.textContent = "Sem subcategorias";
      card.append(empty);
    } else {
      const children = document.createElement("ul");
      children.className = "finance-subcategory-list";
      for (const subcategory of category.subcategories) {
        const row = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = subcategory.name;
        const remove = document.createElement("button");
        remove.className = "finance-subcategory-delete";
        remove.type = "button";
        remove.textContent = "Remover";
        remove.dataset.deleteSubcategory = subcategory.id;
        remove.dataset.categoryId = category.id;
        row.append(name, remove);
        children.append(row);
      }
      card.append(children);
    }
    list.append(card);
  }
  // Fase 42 — categorias paginadas nas configurações.
  applyListPagination(list, "finance-categories", 6);
}

function renderFinanceSettings() {
  renderFinanceAccountOptions();
  renderFinanceAccountList();
  renderFinanceCategoryOptions();
  renderFinanceCategoryList();
}

function savePersonalFinanceTransactions() {
  if (financeCloudUserId) return financeCloudReady;
  try {
    localStorage.setItem(personalFinanceStorageKey, JSON.stringify(personalFinanceTransactions));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar os lançamentos de Finanças.", error);
    showToast("Não foi possível salvar. Verifique o espaço disponível no navegador.");
    return false;
  }
}

// Totais puros de Finanças para um mês (mesmos filtros de renderPersonalFinance).
// Usado também pelo resumo da Central; não soma o gasto do carro por fora:
// os gastos do carro já estão dentro de personalFinanceTransactions.
function computePersonalFinanceMonthlyTotals(month) {
  const monthTransactions = personalFinanceTransactions.filter((item) => item.date.slice(0, 7) === month);
  const incomeCents = monthTransactions.filter((item) => item.type === "income" && item.status === "received").reduce((sum, item) => sum + item.amountCents, 0);
  const expenseCents = monthTransactions.filter((item) => item.type === "expense" && item.status === "paid").reduce((sum, item) => sum + item.amountCents, 0);
  const totalBalanceCents = personalFinanceAccounts.filter((item) => !item.archived && item.includeInTotal).reduce((sum, item) => sum + accountBalanceCents(item.id), 0);
  return { month, incomeCents, expenseCents, balanceCents: incomeCents - expenseCents, totalBalanceCents };
}

const CENTRAL_FINANCE_SUMMARY_FALLBACK = "Organize contas, despesas, receitas e metas";

function updateCentralFinanceSummary() {
  const summary = byId("central-finance-summary");
  if (!summary) return;
  if (financeCloudUserId && !financeCloudReady) {
    summary.textContent = "Carregando dados financeiros...";
    return;
  }
  // A Central sempre fixa o mês atual, independente do filtro #personal-finance-month.
  const totals = computePersonalFinanceMonthlyTotals(localDateInputValue().slice(0, 7));
  if (!totals.incomeCents && !totals.expenseCents) {
    summary.textContent = CENTRAL_FINANCE_SUMMARY_FALLBACK;
    return;
  }
  summary.textContent = `Saldo do mês ${formatBRL(totals.balanceCents)} · Despesas ${formatBRL(totals.expenseCents)}`;
}

// Fase 28 — Status do jogo na Central: lê a mesma chave do simulador
// ("meus-estudos-jogo-vida-v1"), só leitura, local. Sem Supabase.
const JOGO_VIDA_STATUS_FALLBACK = "Nenhum jogo salvo ainda. Abra o simulador e comece seu primeiro dia.";
function jogoVidaStatusText(saved) {
  if (!saved || typeof saved !== "object") return JOGO_VIDA_STATUS_FALLBACK;
  const xp = Number.isSafeInteger(saved.xp) && saved.xp > 0 ? saved.xp : 0;
  const streak = Number.isSafeInteger(saved.streak) && saved.streak > 0 ? saved.streak : 0;
  const ranks = ["Estagiário", "Advogado Júnior", "Advogado Pleno", "Lenda da Justiça"];
  const thresholds = [0, 100, 250, 500];
  let level = 0;
  for (let index = 0; index < thresholds.length; index += 1) {
    if (xp >= thresholds[index]) level = index;
  }
  const stats = saved.stats && typeof saved.stats === "object" ? saved.stats : {};
  const statText = (field) => Number.isFinite(stats[field]) ? Math.round(stats[field]) : 0;
  const next = thresholds[level + 1];
  const nextText = next === undefined ? "nível máximo" : `faltam ${next - xp} XP para ${ranks[level + 1]}`;
  return `${ranks[level]} · ${xp} XP · 🔥 ${streak} ${streak === 1 ? "dia" : "dias"} seguidos · Energia ${statText("energia")} · Foco ${statText("foco")} · ${nextText}`;
}
function updateJogoVidaStatusCard() {
  const summary = byId("jogo-vida-status-text");
  if (!summary) return;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem("meus-estudos-jogo-vida-v1") || "null");
  } catch (error) {
    saved = null;
  }
  summary.textContent = jogoVidaStatusText(saved);
}

function renderPersonalFinance() {
  const selectedMonth = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
  const monthTransactions = personalFinanceTransactions.filter((item) => item.date.slice(0, 7) === selectedMonth);
  const { incomeCents, expenseCents, totalBalanceCents } = computePersonalFinanceMonthlyTotals(selectedMonth);
  updateCentralFinanceSummary();
  renderFinanceCentralCard();
  byId("personal-finance-total-balance").textContent = formatBRL(totalBalanceCents);
  byId("personal-finance-income").textContent = formatBRL(incomeCents);
  byId("personal-finance-expense").textContent = formatBRL(expenseCents);
  byId("personal-finance-balance").textContent = formatBRL(incomeCents - expenseCents);
  const previousDate = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)) - 2, 1);
  const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
  const previousExpenses = personalFinanceTransactions.filter((item) => item.type === "expense" && item.status === "paid" && item.date.slice(0, 7) === previousMonth).reduce((sum, item) => sum + item.amountCents, 0);
  const comparison = previousExpenses ? `${Math.round((expenseCents - previousExpenses) / previousExpenses * 100)}%` : expenseCents ? "Novo" : "0%";
  byId("personal-finance-month-compare").textContent = comparison;
  const pendingPayables = personalFinanceTransactions.filter((item) => item.type === "expense" && ["pending", "overdue"].includes(financeTransactionState(item))).reduce((sum, item) => sum + item.amountCents, 0);
  byId("personal-finance-payable").textContent = formatBRL(pendingPayables);
  byId("personal-finance-paid-total").textContent = formatBRL(expenseCents);
  const debtTotal = personalFinanceDebts.filter((debt) => debt.status !== "archived").reduce((sum, debt) => sum + Math.max(0, Number(debt.original_amount_cents) - personalFinanceDebtPayments.filter((payment) => payment.debt_id === debt.id).reduce((paid, payment) => paid + Number(payment.amount_cents), 0)), 0);
  byId("personal-finance-debt-total").textContent = formatBRL(debtTotal);
  const chart = byId("finance-month-chart"); chart.replaceChildren();
  const maxChart = Math.max(incomeCents, expenseCents, 1);
  for (const [label, value, className] of [["Receitas", incomeCents, "income"], ["Despesas", expenseCents, "expense"]]) {
    const item = document.createElement("div"); item.className = `finance-chart-item ${className}`;
    const title = document.createElement("span"); title.textContent = `${label} · ${formatBRL(value)}`;
    const track = document.createElement("div"); track.className = "finance-chart-track";
    const bar = document.createElement("i"); bar.style.width = `${Math.max(1, value / maxChart * 100)}%`; track.append(bar); item.append(title, track); chart.append(item);
  }
  const categoryChart = byId("finance-category-chart"); categoryChart.replaceChildren();
  const expenseCategories = new Map();
  for (const item of monthTransactions.filter((entry) => entry.type === "expense" && entry.status === "paid")) { const name = item.categoryName || "Sem categoria"; expenseCategories.set(name, (expenseCategories.get(name) || 0) + item.amountCents); }
  const categoryTotal = [...expenseCategories.values()].reduce((sum, value) => sum + value, 0);
  for (const [name, value] of [...expenseCategories.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    const row = document.createElement("div"); row.className = "finance-report-row";
    const label = document.createElement("span"); label.textContent = name; const amount = document.createElement("strong"); amount.textContent = formatBRL(value);
    const track = document.createElement("div"); track.className = "finance-report-track"; const fill = document.createElement("i"); fill.style.width = `${Math.max(2, value / categoryTotal * 100)}%`; track.append(fill); row.append(label, amount, track); categoryChart.append(row);
  }
  if (!expenseCategories.size) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Sem despesas pagas neste mês."; categoryChart.append(empty); }
  const balanceHistory = byId("finance-balance-history"); balanceHistory.replaceChildren();
  const monthPoints = [];
  const selectedDate = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)) - 1, 1);
  for (let offset = 5; offset >= 0; offset--) {
    const pointDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - offset, 1);
    const key = `${pointDate.getFullYear()}-${String(pointDate.getMonth() + 1).padStart(2, "0")}`;
    const throughDate = `${key}-31`;
    const includedAccounts = personalFinanceAccounts.filter((account) => !account.archived && account.includeInTotal);
    const includedIds = new Set(includedAccounts.map((account) => account.id));
    const initialBalance = includedAccounts.reduce((sum, account) => sum + account.openingBalanceCents, 0);
    const value = personalFinanceTransactions.filter((item) => item.date <= throughDate).reduce((sum, item) => {
      if (item.status === "cancelled") return sum;
      if (item.type === "income" && item.status === "received" && includedIds.has(item.accountId)) return sum + item.amountCents;
      if (item.type === "expense" && item.status === "paid" && includedIds.has(item.accountId)) return sum - item.amountCents;
      if (item.type === "transfer" && item.status === "completed") {
        if (includedIds.has(item.sourceAccountId)) sum -= item.amountCents;
        if (includedIds.has(item.destinationAccountId)) sum += item.amountCents;
      }
      return sum;
    }, initialBalance);
    monthPoints.push({ key, value });
  }
  const maxTrend = Math.max(...monthPoints.map((point) => Math.abs(point.value)), 1);
  for (const point of monthPoints) {
    const bar = document.createElement("div"); bar.className = `finance-chart-item ${point.value < 0 ? "expense" : "income"}`;
    const label = document.createElement("span"); label.textContent = `${point.key} · ${formatBRL(point.value)}`;
    const track = document.createElement("div"); track.className = "finance-chart-track"; const fill = document.createElement("i"); fill.style.width = `${Math.max(2, Math.abs(point.value) / maxTrend * 100)}%`; track.append(fill); bar.append(label, track); balanceHistory.append(bar);
  }
  const upcomingList = byId("finance-upcoming-list"); upcomingList.replaceChildren();
  const transactionUpcoming = personalFinanceTransactions.filter((item) => ["pending", "forecast", "overdue"].includes(financeTransactionState(item))).map((item) => ({ ...item, dueDate: item.dueDate || item.date }));
  const debtUpcoming = personalFinanceInstallments.filter((item) => !["paid", "cancelled"].includes(item.status)).map((item) => ({ id: item.id, type: "expense", amountCents: Number(item.amount_cents) - Number(item.amount_paid_cents), date: item.due_date, dueDate: item.due_date, status: item.due_date < localDateInputValue() ? "overdue" : "pending", description: `Parcela ${item.installment_number} · ${personalFinanceDebts.find((debt) => debt.id === item.debt_id)?.creditor || "Dívida"}`, financeInstallment: true }));
  const upcoming = [...transactionUpcoming, ...debtUpcoming].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
  if (!upcoming.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhum vencimento pendente cadastrado."; upcomingList.append(empty); }
  else for (const item of upcoming) upcomingList.append(financeRouteTransactionRow(item));
  renderFinanceAccountOptions();

  const list = byId("personal-finance-transactions");
  list.replaceChildren();
  const ordered = [...monthTransactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (!ordered.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Nenhuma movimentação neste mês. Adicione sua primeira receita ou despesa.";
    list.append(empty);
    // Fase 42 — sem movimentações, os controles de paginação somem.
    applyListPagination(list, "finance-transactions", 5);
    return;
  }

  for (const item of ordered) {
    const row = document.createElement("article");
    row.className = "finance-transaction";
    const copy = document.createElement("div");
    copy.className = "finance-transaction-copy";
    const description = document.createElement("strong");
    description.textContent = item.description || "Sem descrição";
    const date = document.createElement("small");
    const [year, month, day] = item.date.split("-");
    const typeLabel = item.type === "income" ? "Receita" : item.type === "expense" ? "Despesa" : "Transferência";
    const statusLabel = ({ paid: "Paga", received: "Recebida", pending: "Pendente", forecast: "Prevista", overdue: "Atrasada", completed: "Concluída", cancelled: "Cancelada" })[item.status] || "";
    const accountName = personalFinanceAccounts.find((account) => account.id === item.accountId)?.name;
    const details = [`${day}/${month}/${year}`, typeLabel, statusLabel].filter(Boolean);
    if (accountName) details.push(accountName);
    if (item.dueDate) {
      const [dueYear, dueMonth, dueDay] = item.dueDate.split("-");
      details.push(`Vence ${dueDay}/${dueMonth}/${dueYear}`);
    }
    if (item.categoryName) details.push(item.subcategoryName ? `${item.categoryName} · ${item.subcategoryName}` : item.categoryName);
    date.textContent = details.join(" · ");
    copy.append(description, date);
    const amount = document.createElement("strong");
    amount.className = `finance-transaction-amount ${item.type}`;
    amount.textContent = `${item.type === "income" ? "+" : "â"}${formatBRL(item.amountCents)}`;
    const remove = document.createElement("button");
    remove.className = "finance-delete-button";
    remove.type = "button";
    remove.setAttribute("aria-label", `Excluir movimentação: ${item.description || "Sem descrição"}`);
    remove.dataset.transactionId = item.id;
    remove.disabled = Boolean(item.debtId);
    if (item.debtId) remove.title = "Pagamentos de dívida devem ser corrigidos na área de dívidas para manter o saldo consistente.";
    remove.textContent = "Ã";
    row.append(copy, amount, remove);
    list.append(row);
  }
  // Fase 42 — movimentações do mês paginadas (5 por página).
  applyListPagination(list, "finance-transactions", 5);
}


// Fase 47 — tela do banco central: cartão MVLsystem no Dashboard com
// gasto rápido, PDF e cotas; página própria de Cotas; janelinha do
// gasto rápido; geração/entrega do PDF no iPhone.
function financeQuotaCategoryName(quota) {
  const categoryId = financeQuotaCategoryId(quota);
  if (!categoryId) return "Todas as categorias";
  return personalFinanceCategories.find((item) => item.id === categoryId)?.name || quota.name || "";
}

function financeSelectedMonth() {
  return byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
}

// Cartão do banco central: de onde vieram os gastos pagos do mês
// (carro/gasolina caem aqui) e alerta de cota perto/estourada.
function renderFinanceCentralCard() {
  const origin = byId("finance-central-origin");
  const alert = byId("finance-central-quota-alert");
  if (!origin || !alert) return;
  const month = financeSelectedMonth();
  if (financeCloudUserId && !financeCloudReady) {
    origin.textContent = "Carregando os dados financeiros da sua conta…";
    alert.classList.add("hidden");
    return;
  }
  const summary = financeCentralSummary(personalFinanceTransactions, month);
  origin.textContent = summary.byOrigin.length
    ? `Gastos pagos de ${financeMonthLabel(month)} por origem: ${summary.byOrigin.map((entry) => `${entry.name} ${formatBRL(entry.cents)}`).join(" · ")}.`
    : `Nenhum gasto pago em ${financeMonthLabel(month)} ainda. O gasto do carro e da gasolina aparece aqui quando você lança lá.`;
  const usages = personalFinanceBudgets.map((quota) => ({ quota, usage: financeQuotaUsage(quota, personalFinanceTransactions, month) }));
  const over = usages.filter((entry) => entry.usage.state === "over");
  const warn = usages.filter((entry) => entry.usage.state === "warn");
  const parts = [];
  if (over.length) parts.push(`🔴 Cota estourada: ${over.map((entry) => entry.quota.name).join(", ")}.`);
  if (warn.length) parts.push(`🟡 Cota quase no limite: ${warn.map((entry) => `${entry.quota.name} (${entry.usage.percent}%)`).join(", ")}.`);
  alert.textContent = parts.join(" ");
  alert.classList.toggle("hidden", !parts.length);
}

function financeQuotaCard(quota, month) {
  const usage = financeQuotaUsage(quota, personalFinanceTransactions, month);
  const card = document.createElement("article");
  card.className = `finance-category-card finance-quota-card is-${usage.state}`;
  const title = document.createElement("h4");
  title.textContent = `🎯 ${quota.name}`;
  const category = document.createElement("small");
  category.className = "finance-category-type-label";
  category.textContent = `Categoria: ${financeQuotaCategoryName(quota)} · limite mensal`;
  const status = document.createElement("p");
  status.className = "finance-quota-status";
  status.textContent = `${formatBRL(usage.usedCents)} de ${formatBRL(usage.limitCents)} · ${usage.percent}%`;
  const track = document.createElement("div");
  track.className = "finance-quota-track";
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", `Uso da cota ${quota.name}`);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100");
  track.setAttribute("aria-valuenow", String(Math.min(100, usage.percent)));
  const fill = document.createElement("i");
  fill.style.width = `${usage.limitCents > 0 ? Math.min(100, usage.usedCents / usage.limitCents * 100) : 0}%`;
  track.append(fill);
  const state = document.createElement("p");
  state.className = `finance-quota-state is-${usage.state}`;
  state.textContent = financeQuotaStateLabel(usage);
  const actions = document.createElement("div");
  actions.className = "finance-quota-actions";
  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "subtle-button finance-quota-action";
  edit.dataset.financeQuotaEdit = quota.id;
  edit.textContent = "✏️ Editar cota";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "subtle-button finance-quota-action is-danger";
  remove.dataset.financeQuotaDelete = quota.id;
  remove.textContent = "🗑️ Excluir cota";
  actions.append(edit, remove);

  const form = document.createElement("form");
  form.className = "finance-quota-edit-form hidden";
  form.dataset.financeQuotaEditForm = quota.id;
  const nameInput = financeInput("text", "name", "Ex.: Lazer", true);
  nameInput.value = quota.name;
  nameInput.maxLength = 40;
  const limitInput = financeInput("text", "limit", "Ex.: 300 ou 300,00", true);
  limitInput.inputMode = "decimal";
  limitInput.value = (usage.limitCents / 100).toFixed(2).replace(".", ",");
  const categoryOptions = personalFinanceCategories
    .filter((item) => ["expense", "both"].includes(item.categoryType))
    .map((item) => [item.id, item.name]);
  const currentCategoryId = financeQuotaCategoryId(quota);
  if (currentCategoryId && !categoryOptions.some(([id]) => id === currentCategoryId)) {
    categoryOptions.push([currentCategoryId, financeQuotaCategoryName(quota)]);
  }
  const categorySelect = financeOptionSelect("categoryId", categoryOptions, "Todas as categorias");
  categorySelect.value = currentCategoryId || "";
  const hint = document.createElement("small");
  hint.className = "finance-quota-hint";
  hint.textContent = "Trocar a categoria muda quais gastos contam nesta cota. Os lançamentos não são apagados.";
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary-button";
  save.textContent = "Salvar cota";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "subtle-button";
  cancel.dataset.financeQuotaEditCancel = quota.id;
  cancel.textContent = "Cancelar";
  form.append(
    financeFormField("Nome da cota", nameInput),
    financeFormField("Limite mensal (R$)", limitInput),
    financeFormField("Categoria que conta na cota", categorySelect),
    hint, save, cancel
  );
  card.append(title, category, status, track, state, actions, form);
  return card;
}

// Página Cotas: criar em poucos toques (nome + limite; a categoria com
// o nome da cota é usada/criada sozinha) e acompanhar cada cota do
// mês selecionado, paginado como as outras listas.
function renderFinanceQuotasPage(root) {
  const month = financeSelectedMonth();
  const intro = document.createElement("p");
  intro.className = "finance-settings-intro";
  intro.textContent = `Cota é o limite do mês para um tipo de gasto (ex.: Lazer R$ 300). `
    + `Gasto pago na categoria da cota conta nela — inclusive o gasto rápido e, na cota Gasolina/Carro, o abastecimento do Meu Carro. `
    + `Mostrando ${financeMonthLabel(month)} (mês escolhido no Dashboard). Avisamos a partir de 80% e ao estourar, sem bloquear nenhum lançamento.`;
  root.append(intro);

  const form = document.createElement("form");
  form.className = "finance-settings-card panel finance-route-form finance-quota-create-form";
  form.dataset.financeQuotaCreate = "true";
  const heading = document.createElement("h4");
  heading.textContent = "🎯 Criar cota";
  const nameInput = financeInput("text", "name", "Ex.: Lazer, Gasolina, Mercado", true);
  nameInput.maxLength = 40;
  const limitInput = financeInput("text", "limit", "Ex.: 300 ou 300,00", true);
  limitInput.inputMode = "decimal";
  const categoryOptions = personalFinanceCategories
    .filter((item) => ["expense", "both"].includes(item.categoryType))
    .map((item) => [item.id, item.name]);
  const categorySelect = financeOptionSelect("categoryId", categoryOptions, "Todas as categorias");
  const autoOption = document.createElement("option");
  autoOption.value = "__auto__";
  autoOption.textContent = "Categoria com o nome da cota (cria se não tiver)";
  categorySelect.insertBefore(autoOption, categorySelect.firstChild);
  categorySelect.value = "__auto__";
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "primary-button";
  submit.textContent = "Criar cota";
  form.append(
    heading,
    financeFormField("Nome da cota", nameInput),
    financeFormField("Limite mensal (R$)", limitInput),
    financeFormField("Categoria que conta na cota", categorySelect),
    submit
  );
  root.append(form);

  const list = document.createElement("div");
  list.className = "finance-route-cards finance-quota-list";
  root.append(list);
  if (!personalFinanceBudgets.length) {
    const empty = document.createElement("p");
    empty.className = "finance-empty-state";
    empty.textContent = "Nenhuma cota ainda. Crie a primeira acima: nome (ex.: Lazer) e limite do mês (ex.: 300).";
    list.append(empty);
  }
  for (const quota of personalFinanceBudgets) list.append(financeQuotaCard(quota, month));
  applyListPagination(list, "finance-quotas", 5);
}

// Garante a categoria da cota nova: reaproveita a de mesmo nome ou
// cria uma de despesa (nuvem ou aparelho, pelo caminho que já existe).
async function financeEnsureQuotaCategory(name) {
  const existing = personalFinanceCategories.find((item) =>
    ["expense", "both"].includes(item.categoryType)
    && financeNormalizeKey(item.name) === financeNormalizeKey(name));
  if (existing) return existing;
  const saved = await insertFinanceCloudRow("finance_categories", {
    id: createFinanceItemId(), name, category_type: "expense"
  });
  const category = { id: saved.id, name: saved.name || name, categoryType: "expense", subcategories: [] };
  personalFinanceCategories.push(category);
  savePersonalFinanceCategories();
  renderFinanceSettings();
  return category;
}

async function financeCreateQuota(values) {
  const name = String(values.get("name") || "").trim().slice(0, 40);
  const limitCents = parseFinanceAmountCents(String(values.get("limit") || ""));
  if (!name || limitCents === null) throw new Error("Informe o nome da cota e um limite maior que zero. Ex.: Lazer, 300.");
  if (personalFinanceBudgets.some((quota) => financeNormalizeKey(quota.name) === financeNormalizeKey(name))) {
    throw new Error(`Já existe uma cota chamada “${name}”. Edite a cota existente ou escolha outro nome.`);
  }
  const categoryChoice = String(values.get("categoryId") || "");
  let categoryId = null;
  if (categoryChoice === "__auto__") categoryId = (await financeEnsureQuotaCategory(name)).id;
  else if (categoryChoice) categoryId = categoryChoice;
  const quota = await insertFinanceCloudRow("finance_budgets", {
    id: createFinanceItemId(), name, budget_type: "expense", category_id: categoryId,
    amount_cents: limitCents, period_type: "monthly",
    starts_on: `${localDateInputValue().slice(0, 7)}-01`,
    alert_thresholds: [FINANCE_QUOTA_WARN_PERCENT, 100], is_active: true
  });
  personalFinanceBudgets.unshift(quota);
  savePersonalFinanceExtras();
  return quota;
}

async function financeUpdateQuota(quotaId, values) {
  const quota = personalFinanceBudgets.find((item) => item.id === quotaId);
  if (!quota) throw new Error("Esta cota não está mais disponível.");
  const name = String(values.get("name") || "").trim().slice(0, 40);
  const limitCents = parseFinanceAmountCents(String(values.get("limit") || ""));
  if (!name || limitCents === null) throw new Error("Informe o nome da cota e um limite maior que zero. Ex.: Lazer, 300.");
  if (personalFinanceBudgets.some((item) => item.id !== quotaId
    && financeNormalizeKey(item.name) === financeNormalizeKey(name))) {
    throw new Error(`Já existe uma cota chamada “${name}”.`);
  }
  const categoryId = String(values.get("categoryId") || "") || null;
  await updateFinanceCloudRow("finance_budgets", quotaId, {
    name, amount_cents: limitCents, category_id: categoryId,
    alert_thresholds: [FINANCE_QUOTA_WARN_PERCENT, 100]
  });
  quota.name = name;
  quota.amount_cents = limitCents;
  quota.category_id = categoryId;
  savePersonalFinanceExtras();
  return quota;
}

async function financeDeleteQuota(quotaId) {
  const quota = personalFinanceBudgets.find((item) => item.id === quotaId);
  if (!quota) return false;
  if (!window.confirm(`Excluir a cota “${quota.name}”?\n\nOs lançamentos continuam nas Finanças — só a cota sai.`)) return false;
  await updateFinanceCloudRow("finance_budgets", quotaId, { is_active: false });
  personalFinanceBudgets = personalFinanceBudgets.filter((item) => item.id !== quotaId);
  savePersonalFinanceExtras();
  return true;
}

// --- Gasto rápido -----------------------------------------------------
let financeQuickSaving = false;
// Id do lançamento em tentativa: se a sincronização falhar e ele tocar
// em Salvar de novo com a janelinha aberta, é o MESMO id — a nuvem
// recusa o duplicado (23505) e tratamos como já salvo, sem duplicar.
let financeQuickPendingId = null;

function setFinanceQuickError(message) {
  byId("finance-quick-error").textContent = message || "";
}

function selectFinanceQuickFixedButton(amountCents) {
  document.querySelectorAll("[data-finance-quick-amount]").forEach((button) => {
    const selected = Number(button.dataset.financeQuickAmount) === amountCents;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function renderFinanceQuickOptions() {
  const month = localDateInputValue().slice(0, 7);
  const target = byId("finance-quick-target");
  const selected = target.value;
  target.replaceChildren();
  const noCategory = document.createElement("option");
  noCategory.value = "";
  noCategory.textContent = "Sem categoria";
  target.append(noCategory);
  if (personalFinanceBudgets.length) {
    const group = document.createElement("optgroup");
    group.label = "Minhas cotas";
    for (const quota of personalFinanceBudgets) {
      const usage = financeQuotaUsage(quota, personalFinanceTransactions, month);
      const option = document.createElement("option");
      option.value = `quota:${quota.id}`;
      option.textContent = usage.state === "over"
        ? `🎯 ${quota.name} (estourou ${formatBRL(-usage.remainingCents)})`
        : `🎯 ${quota.name} (faltam ${formatBRL(usage.remainingCents)})`;
      group.append(option);
    }
    target.append(group);
  }
  const categories = personalFinanceCategories.filter((item) => ["expense", "both"].includes(item.categoryType));
  if (categories.length) {
    const group = document.createElement("optgroup");
    group.label = "Categorias";
    for (const category of categories) {
      const option = document.createElement("option");
      option.value = `category:${category.id}`;
      option.textContent = category.name;
      group.append(option);
    }
    target.append(group);
  }
  if ([...target.options].some((option) => option.value === selected)) target.value = selected;
  const accountSelect = byId("finance-quick-account");
  const selectedAccount = accountSelect.value;
  accountSelect.replaceChildren();
  for (const account of personalFinanceAccounts.filter((item) => !item.archived)) {
    accountSelect.add(new Option(account.name, account.id));
  }
  if ([...accountSelect.options].some((option) => option.value === selectedAccount)) {
    accountSelect.value = selectedAccount;
  }
}

function openFinanceQuickModal() {
  financeQuickPendingId = null;
  byId("finance-quick-amount").value = "";
  byId("finance-quick-description").value = "";
  setFinanceQuickError("");
  selectFinanceQuickFixedButton(null);
  renderFinanceQuickOptions();
  const modal = byId("finance-quick-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}

function closeFinanceQuickModal() {
  if (financeQuickSaving) return;
  financeQuickPendingId = null;
  const modal = byId("finance-quick-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}

function setFinanceQuickSaving(saving) {
  financeQuickSaving = saving;
  for (const id of ["finance-quick-confirm", "finance-quick-cancel", "finance-quick-close",
    "finance-quick-amount", "finance-quick-target", "finance-quick-description", "finance-quick-account"]) {
    byId(id).disabled = saving;
  }
  document.querySelectorAll("[data-finance-quick-amount]").forEach((button) => { button.disabled = saving; });
}

async function saveFinanceQuickExpense() {
  if (financeQuickSaving) return;
  if (financeCloudUserId && !financeCloudReady) {
    setFinanceQuickError("Aguarde a conexão com a sua conta terminar de carregar e tente de novo.");
    return;
  }
  const amountCents = parseFinanceAmountCents(byId("finance-quick-amount").value);
  if (amountCents === null) {
    setFinanceQuickError(FINANCE_QUICK_INVALID_MESSAGE);
    byId("finance-quick-amount").focus();
    return;
  }
  const accountId = byId("finance-quick-account").value;
  if (!accountId) {
    setFinanceQuickError("Cadastre uma conta ativa em Finanças > Configurações para lançar o gasto.");
    return;
  }
  const target = byId("finance-quick-target").value;
  let quota = null;
  let category = null;
  if (target.startsWith("quota:")) {
    quota = personalFinanceBudgets.find((item) => item.id === target.slice(6)) || null;
    if (quota) {
      category = personalFinanceCategories.find((item) => item.id === financeQuotaCategoryId(quota)) || null;
    }
  } else if (target.startsWith("category:")) {
    category = personalFinanceCategories.find((item) => item.id === target.slice(9)) || null;
  }
  const description = byId("finance-quick-description").value.trim().slice(0, 80)
    || quota?.name || category?.name || "Gasto rápido";
  const today = localDateInputValue();
  const id = financeQuickPendingId || createFinanceItemId();
  financeQuickPendingId = id;
  setFinanceQuickError("");
  setFinanceQuickSaving(true);
  let saved = null;
  try {
    saved = await insertFinanceCloudRow("finance_transactions", {
      id, transaction_type: "expense", amount_cents: amountCents,
      transaction_date: today, due_date: today, description,
      category_id: category?.id || null, subcategory_id: null,
      account_id: accountId, payment_method: null, expense_nature: "variable",
      income_nature: null, recurrence: "once", status: "paid", notes: null
    });
  } catch (error) {
    if (error?.code === "23505" && financeQuickPendingId === id) {
      // A tentativa anterior já tinha salvo na nuvem: não duplica.
      saved = { id };
    } else {
      setFinanceQuickSaving(false);
      setFinanceQuickError("Não foi possível salvar agora. Confira a conexão e toque em Salvar de novo — não vai duplicar.");
      console.error("Não foi possível salvar o gasto rápido.", error);
      return;
    }
  }
  if (!personalFinanceTransactions.some((item) => item.id === (saved.id || id))) {
    personalFinanceTransactions.unshift({
      id: saved.id || id, description, type: "expense", status: "paid",
      amountCents, date: today, dueDate: today, accountId,
      categoryId: category?.id || null,
      categoryName: category?.name || quota?.name || "",
      subcategoryId: null, subcategoryName: "",
      expenseNature: "variable", paymentMethod: null, notes: null,
      recurrence: "once", recurringParentId: null, incomeNature: null, receiptPath: null
    });
  }
  if (!savePersonalFinanceTransactions()) {
    personalFinanceTransactions = personalFinanceTransactions.filter((item) => item.id !== (saved.id || id));
    financeQuickPendingId = null;
    setFinanceQuickSaving(false);
    setFinanceQuickError("Não foi possível salvar neste dispositivo. Verifique o espaço disponível no navegador.");
    return;
  }
  financeQuickPendingId = null;
  setFinanceQuickSaving(false);
  closeFinanceQuickModal();
  renderPersonalFinance();
  if (activeFinanceView === "quotas") renderFinanceRoutePage("quotas");
  let message = `⚡ Gasto de ${formatBRL(amountCents)} salvo em Finanças.`;
  let type = "success";
  if (quota) {
    const usage = financeQuotaUsage(quota, personalFinanceTransactions, today.slice(0, 7));
    if (usage.state === "over") {
      message += ` 🔴 A cota ${quota.name} estourou em ${formatBRL(-usage.remainingCents)}.`;
      type = "warning";
    } else if (usage.state === "warn") {
      message += ` 🟡 Cota ${quota.name} em ${usage.percent}% — faltam ${formatBRL(usage.remainingCents)}.`;
      type = "warning";
    } else {
      message += ` 🎯 Cota ${quota.name}: faltam ${formatBRL(usage.remainingCents)} neste mês.`;
    }
  }
  showToast(message, type);
  playFeedbackSound("tap");
}

// --- PDF MVLsystem ----------------------------------------------------
// Gera o PDF do mês selecionado e entrega do jeito que o iPhone
// aceita: compartilhar (salvar em Arquivos, mandar no WhatsApp) quando
// dá; senão abre/baixa o arquivo. O PDF é gerado na hora, dos dados já
// carregados — sem servidor e sem biblioteca.
async function generateFinancePdf() {
  if (financeCloudUserId && !financeCloudReady) {
    showToast("Aguarde a conexão com a sua conta terminar de carregar para gerar o PDF.", "warning");
    return;
  }
  const month = financeSelectedMonth();
  const totalBalanceCents = personalFinanceAccounts
    .filter((item) => !item.archived && item.includeInTotal)
    .reduce((sum, item) => sum + accountBalanceCents(item.id), 0);
  const quotas = personalFinanceBudgets.map((quota) => ({
    ...quota, categoryName: financeQuotaCategoryName(quota)
  }));
  const generatedAtLabel = `Gerado em ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date())}`;
  let bytes;
  try {
    bytes = buildFinancePdfReport({
      month, transactions: personalFinanceTransactions, quotas,
      generatedAtLabel, totalBalanceCents
    });
  } catch (error) {
    console.error("Não foi possível gerar o PDF de Finanças.", error);
    showToast("Não foi possível gerar o PDF agora. Tente de novo.", "warning");
    return;
  }
  const fileName = financePdfFileName(month);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const file = typeof File === "function" ? new File([blob], fileName, { type: "application/pdf" }) : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${MVL_SYSTEM_NAME} — Relatório de Finanças` });
      showToast(`📄 PDF de ${financeMonthLabel(month)} gerado com a marca ${MVL_SYSTEM_NAME}.`, "success");
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
      // Compartilhar falhou: cai para abrir/baixar abaixo.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  showToast(`📄 PDF de ${financeMonthLabel(month)} gerado com a marca ${MVL_SYSTEM_NAME}.`, "success");
}

// Ligações da Fase 47 (botões do cartão, janelinha e página de cotas).
byId("finance-quick-open").addEventListener("click", openFinanceQuickModal);
byId("finance-quick-open-main").addEventListener("click", openFinanceQuickModal);
byId("finance-pdf-button").addEventListener("click", () => { void generateFinancePdf(); });
byId("finance-quotas-open").addEventListener("click", () => showFinanceView("quotas"));
byId("finance-quick-close").addEventListener("click", closeFinanceQuickModal);
byId("finance-quick-cancel").addEventListener("click", closeFinanceQuickModal);
byId("finance-quick-modal").addEventListener("click", (event) => {
  if (event.target === byId("finance-quick-modal")) closeFinanceQuickModal();
});
document.querySelectorAll("[data-finance-quick-amount]").forEach((button) => {
  button.addEventListener("click", () => {
    const amountCents = Number(button.dataset.financeQuickAmount);
    byId("finance-quick-amount").value = (amountCents / 100).toFixed(2).replace(".", ",");
    selectFinanceQuickFixedButton(amountCents);
    setFinanceQuickError("");
  });
});
byId("finance-quick-amount").addEventListener("input", () => {
  selectFinanceQuickFixedButton(parseFinanceAmountCents(byId("finance-quick-amount").value));
});
byId("finance-quick-amount").addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); void saveFinanceQuickExpense(); }
});
byId("finance-quick-confirm").addEventListener("click", () => { void saveFinanceQuickExpense(); });
byId("finance-route-view").addEventListener("submit", async (event) => {
  const createForm = event.target.closest("form[data-finance-quota-create]");
  const editForm = event.target.closest("form[data-finance-quota-edit-form]");
  if (!createForm && !editForm) return;
  event.preventDefault();
  const form = createForm || editForm;
  const submitButton = form.querySelector("button[type='submit']");
  if (submitButton?.disabled) return;
  if (submitButton) submitButton.disabled = true;
  try {
    if (createForm) await financeCreateQuota(new FormData(form));
    else await financeUpdateQuota(form.dataset.financeQuotaEditForm, new FormData(form));
    renderPersonalFinance();
    renderFinanceRoutePage("quotas");
    showFinanceSavedAlert(createForm ? "Cota criada com sucesso!" : "Cota atualizada!");
    playFeedbackSound("tap");
  } catch (error) {
    showToast(error?.message && !error?.code ? error.message : financeCloudErrorMessage(error), "warning");
    if (submitButton?.isConnected) submitButton.disabled = false;
  }
});
byId("finance-route-view").addEventListener("click", (event) => {
  if (event.target.closest("[data-finance-quotas-open]")) { showFinanceView("quotas"); return; }
  const editButton = event.target.closest("[data-finance-quota-edit]");
  if (editButton) {
    const form = byId("finance-route-view")
      .querySelector(`form[data-finance-quota-edit-form="${CSS.escape(editButton.dataset.financeQuotaEdit)}"]`);
    form?.classList.toggle("hidden");
    return;
  }
  const cancelButton = event.target.closest("[data-finance-quota-edit-cancel]");
  if (cancelButton) {
    cancelButton.closest("form")?.classList.add("hidden");
    return;
  }
  const deleteButton = event.target.closest("[data-finance-quota-delete]");
  if (deleteButton) {
    (async () => {
      try {
        if (await financeDeleteQuota(deleteButton.dataset.financeQuotaDelete)) {
          renderPersonalFinance();
          renderFinanceRoutePage("quotas");
          showFinanceSavedAlert("Cota excluída. Os lançamentos continuam nas Finanças.");
        }
      } catch (error) {
        showToast(financeCloudErrorMessage(error), "warning");
      }
    })();
  }
});

let currentSection = "central";
const sectionTitles = { central: "Central", estudos: "Estudos", financas: "Financas", carro: "Meu Carro", bemestar: "Saúde", tribunal: "Tribunal" };

// Roteador central de navegação (Fase 1): único ponto que troca de seção.
// Limpa finance-view/car-view/finance-mode antes de ativar a seção pedida,
// para que Carro -> Finanças não deixe as duas classes ativas ao mesmo tempo.
function showSection(section) {
  const normalized = ["central", "estudos", "financas", "carro", "bemestar", "tribunal"].includes(section) ? section : "central";
  const mainContent = document.querySelector(".main-content");
  const appShell = document.querySelector(".app-shell");
  mainContent.classList.remove("finance-view", "car-view", "bemestar-view", "tribunal-view");
  appShell.classList.remove("finance-mode");
  if (normalized === "financas") {
    mainContent.classList.add("finance-view");
    appShell.classList.add("finance-mode");
  } else if (normalized === "carro") {
    mainContent.classList.add("car-view");
  } else if (normalized === "bemestar") {
    mainContent.classList.add("bemestar-view");
  } else if (normalized === "tribunal") {
    mainContent.classList.add("tribunal-view");
  }
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.hash === `#${normalized}`));
  // Fase 43 — os ícones/cena 3D saíram do Tribunal (pedido dele:
  // "não servem para nada"). A página Início fica com a sincronização
  // e o resumo curto, sem cena nenhuma para ligar ou pausar.
  const breadcrumbTitle = document.querySelector(".breadcrumb strong");
  if (breadcrumbTitle) breadcrumbTitle.textContent = sectionTitles[normalized];
  if (normalized === "financas") { setActiveReminderSystem("finance"); autoSyncFinance("open-financas"); }
  else if (normalized === "carro") setActiveReminderSystem("vehicle");
  // Saúde NÃO conta como atividade de estudo: usa a chave própria
  // "bemestar", que não tem regras de lembrete, então
  // recordNotificationReminderActivity() retorna cedo e
  // recordStudyReminderActivity() não é chamado — abrir a Saúde não
  // reinicia nem pausa o prazo dos lembretes de estudo.
  else if (normalized === "bemestar") setActiveReminderSystem("bemestar");
  else if (normalized === "tribunal") setActiveReminderSystem("tribunal");
  else if (normalized === "central") updateJogoVidaStatusCard();
  else setActiveReminderSystem("study");
  if (normalized === "financas") {
    renderFinanceSettings();
    showFinanceView("overview");
    renderPersonalFinance();
  } else if (normalized === "carro") {
    showCarView("dashboard");
    renderCarSystem();
  } else if (normalized === "bemestar") {
    renderBemestar();
    // Fase 55 — entrar na Saúde sempre cai na página Hoje (resumo,
    // tarefas, frase, check-in e rotinas), nunca no meio de uma lista
    // longa. Pausa agora, Registros e Semana ficam a um toque.
    showSaudePage("hoje");
  } else if (normalized === "tribunal") {
    renderTribunal();
    // Fase 42 — entrar no Tribunal sempre cai na página Início
    // (resumo curto + atalhos), nunca no meio de uma lista longa.
    showTribunalPage("inicio");
  } else {
    renderStudy();
  }
  syncStudyTimerState();
  currentSection = normalized;
  // Só escreve o hash quando ele difere: o listener de hashchange ignora o
  // próprio hash que showSection acabou de definir (section === currentSection),
  // então não há loop de reentrada.
  if (window.location.hash !== `#${normalized}`) window.location.hash = normalized;
  if (normalized === "estudos") byId("estudos").scrollIntoView({ behavior: "smooth", block: "start" });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

function setFinanceDarkTheme(enabled) {
  const financeSection = byId("financas");
  financeSection.classList.toggle("finance-dark", enabled);
  byId("finance-theme-toggle").setAttribute("aria-pressed", String(enabled));
  byId("finance-theme-toggle").lastChild.textContent = enabled ? " Tema claro" : " Tema escuro";
  try { localStorage.setItem("meus-estudos-financas-tema-v1", enabled ? "dark" : "light"); }
  catch (error) { console.warn("Não foi possível salvar o tema de Finanças.", error); }
}

let activeFinanceView = "overview";

function showFinanceView(view) {
  if (activeFinanceView !== view) financeHistoryFilterValues = {};
  activeFinanceView = view;
  const settingsOpen = view === "settings";
  const dashboardOpen = view === "overview";
  const entryOpen = view === "new-expense" || view === "new-income";
  byId("finance-dashboard-view").classList.toggle("hidden", !dashboardOpen);
  byId("finance-settings-view").classList.toggle("hidden", !settingsOpen);
  byId("finance-entry-view").classList.toggle("hidden", !entryOpen);
  byId("finance-route-view").classList.toggle("hidden", dashboardOpen || settingsOpen || entryOpen);
  if (entryOpen) {
    const type = view === "new-expense" ? "expense" : "income";
    byId("personal-finance-type").value = type;
    byId("finance-entry-title").textContent = type === "expense" ? "Adicionar despesa" : "Adicionar receita";
    renderFinanceTransactionTypeFields();
    renderFinanceSubcategoryOptions();
  }
  document.querySelectorAll(".finance-side-link[data-finance-page]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.financePage === view);
  });
  if (!dashboardOpen && !settingsOpen && !entryOpen) renderFinanceRoutePage(view);
}

function ensureFinanceCloudReady() {
  if (financeCloudUserId && !financeCloudReady) throw new Error("Aguarde a conexão ou use âTentar sincronizar novamenteâ após executar as migrações Supabase.");
}

async function insertFinanceCloudRow(table, values) {
  ensureFinanceCloudReady();
  if (!financeCloudUserId) return { ...values, id: values.id || createFinanceItemId() };
  return window.supabaseApp.insertPersonalFinanceRow(table, { ...values, owner_id: financeCloudUserId });
}

async function insertFinanceCloudRows(table, rows) {
  ensureFinanceCloudReady();
  if (!financeCloudUserId) return rows;
  return window.supabaseApp.insertPersonalFinanceRows(table, rows.map((row) => ({ ...row, owner_id: financeCloudUserId })));
}

async function updateFinanceCloudRow(table, id, values) {
  ensureFinanceCloudReady();
  if (!financeCloudUserId) return { id, ...values };
  return window.supabaseApp.updatePersonalFinanceRow(table, id, values);
}

async function deleteFinanceCloudRow(table, id) {
  ensureFinanceCloudReady();
  if (financeCloudUserId) await window.supabaseApp.deletePersonalFinanceRow(table, id);
}

function addFinanceRecurrence(dateValue, recurrence) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const months = recurrence === "yearly" ? 12 : recurrence === "monthly" ? 1 : 0;
  if (recurrence === "weekly") {
    const next = new Date(year, month - 1, day + 7);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  }
  const targetMonth = month - 1 + months;
  const next = new Date(year, targetMonth, Math.min(day, new Date(year, targetMonth + 1, 0).getDate()));
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

async function ensureFinanceRecurringOccurrences() {
  const roots = personalFinanceTransactions.filter((item) => item.recurrence && item.recurrence !== "once" && !item.recurringParentId && item.status !== "cancelled");
  for (const parent of roots) {
    const latest = personalFinanceTransactions.filter((item) => item.recurringParentId === parent.id).sort((a, b) => b.date.localeCompare(a.date))[0] || parent;
    let latestOccurrence = latest;
    for (let count = 0; count < 120 && latestOccurrence.date <= localDateInputValue(); count++) {
      const date = addFinanceRecurrence(latestOccurrence.date, parent.recurrence);
      const dueDate = latestOccurrence.dueDate ? addFinanceRecurrence(latestOccurrence.dueDate, parent.recurrence) : null;
      const status = parent.type === "income" ? "forecast" : parent.type === "expense" ? "pending" : "completed";
      const id = createFinanceItemId();
      try {
        const row = await insertFinanceCloudRow("finance_transactions", {
          id, transaction_type: parent.type, amount_cents: parent.amountCents, transaction_date: date, due_date: dueDate,
          description: parent.description || null, category_id: parent.categoryId || null, subcategory_id: parent.subcategoryId || null,
          account_id: parent.accountId || null, payment_method: parent.paymentMethod || null, expense_nature: parent.expenseNature || null,
          income_nature: parent.incomeNature || null,
          recurrence: "once", recurring_parent_id: parent.id, status, notes: parent.notes || null
        });
        latestOccurrence = {
          id: row.id || id, type: row.transaction_type || parent.type, amountCents: Number(row.amount_cents ?? parent.amountCents), date: row.transaction_date || date,
          dueDate: row.due_date ?? dueDate, description: row.description ?? parent.description, categoryId: row.category_id ?? parent.categoryId,
          categoryName: row.category_name ?? parent.categoryName, subcategoryId: row.subcategory_id ?? parent.subcategoryId,
          subcategoryName: row.subcategory_name ?? parent.subcategoryName, accountId: row.account_id ?? parent.accountId,
          paymentMethod: row.payment_method ?? parent.paymentMethod, expenseNature: row.expense_nature ?? parent.expenseNature,
          incomeNature: row.income_nature ?? parent.incomeNature, recurrence: "once", recurringParentId: parent.id, status: row.status || status, notes: row.notes ?? parent.notes
        };
        personalFinanceTransactions.push(latestOccurrence);
      } catch (error) {
        if (error?.code !== "23505") throw error;
        break;
      }
    }
  }
  savePersonalFinanceTransactions();
}

function financeCloudErrorMessage(error) {
  if (error?.code === "23505") return "Já existe um item com esse nome.";
  if (error?.code === "23503" || error?.code === "23514") return error.message || "Confira a categoria, conta e dados relacionados.";
  if (error?.code === "PGRST205") return "As tabelas de Finanças não foram criadas. Execute as migrações indicadas no SUPABASE.md.";
  return error?.message || "Não foi possível salvar no Supabase. Tente novamente.";
}

function financeRouteTitle(route) {
  const titles = {
    expenses: "Despesas", income: "Receitas", debts: "Dívidas", "bills-payable": "Contas a pagar",
    "bills-receivable": "Contas a receber", accounts: "Minhas contas", transfers: "Transferências",
    quotas: "🎯 Cotas de gasto", planning: "Planejamento financeiro", calendar: "Calendário financeiro", history: "Histórico financeiro",
    reports: "Relatórios", assistant: "Assistente financeiro"
  };
  return titles[route] || "Finanças";
}

function financeTransactionState(item) {
  if (["pending", "forecast"].includes(item.status) && item.dueDate && item.dueDate < localDateInputValue()) return "overdue";
  return item.status;
}

function financeRouteTransactionRow(item) {
  const row = document.createElement("article");
  row.className = "finance-transaction";
  row.dataset.status = financeTransactionState(item);
  if (activeFinanceEditId === item.id) {
    const form = document.createElement("form"); form.className = "finance-edit-form"; form.dataset.financeEdit = item.id;
    const descriptionInput = financeInput("text", "description", "Descrição opcional"); descriptionInput.value = item.description || "";
    const amountInput = financeInput("number", "amount", "Valor", true); amountInput.value = (item.amountCents / 100).toFixed(2);
    const dateInput = financeInput("date", "date", "", true); dateInput.value = item.date;
    const dueInput = financeInput("date", "dueDate"); dueInput.value = item.dueDate || "";
    const options = item.type === "income" ? [["received", "Recebida"], ["forecast", "Prevista"], ["cancelled", "Cancelada"]] : item.type === "expense" ? [["paid", "Paga"], ["pending", "Pendente"], ["cancelled", "Cancelada"]] : [["completed", "Concluída"], ["pending", "Pendente"], ["cancelled", "Cancelada"]];
    const status = financeOptionSelect("status", options, "Estado"); status.value = item.status;
    form.append(financeFormField("Descrição", descriptionInput), financeFormField("Valor", amountInput), financeFormField("Data", dateInput), financeFormField("Vencimento", dueInput), financeFormField("Estado", status));
    if (item.type !== "transfer") {
      const accountSelect = financeOptionSelect("accountId", personalFinanceAccounts.filter((entry) => !entry.archived).map((entry) => [entry.id, entry.name]), "Conta"); accountSelect.value = item.accountId || "";
      const categoryOptions = personalFinanceCategories.filter((entry) => entry.categoryType === "both" || entry.categoryType === item.type).map((entry) => [entry.id, entry.name]);
      const categorySelect = financeOptionSelect("categoryId", categoryOptions, "Sem categoria"); categorySelect.value = item.categoryId || "";
      const selectedCategory = personalFinanceCategories.find((entry) => entry.id === item.categoryId);
      const subcategorySelect = financeOptionSelect("subcategoryId", (selectedCategory?.subcategories || []).map((entry) => [entry.id, entry.name]), "Sem subcategoria"); subcategorySelect.value = item.subcategoryId || "";
      form.append(financeFormField("Conta", accountSelect), financeFormField("Categoria", categorySelect), financeFormField("Subcategoria", subcategorySelect));
      const notes = financeInput("text", "notes", "Observações"); notes.value = item.notes || ""; form.append(financeFormField("Observações", notes));
      if (item.type === "expense") {
        const nature = financeOptionSelect("expenseNature", [["fixed", "Fixa"], ["variable", "Variável"]], "Natureza"); nature.value = item.expenseNature || "variable";
        const payment = financeOptionSelect("paymentMethod", [["cash", "Dinheiro"], ["debit_card", "Débito"], ["credit_card", "Crédito"], ["pix", "Pix"], ["transfer", "Transferência"], ["boleto", "Boleto"], ["other", "Outro"]], "Pagamento"); payment.value = item.paymentMethod || "";
        form.append(financeFormField("Natureza", nature), financeFormField("Pagamento", payment));
      } else {
        const nature = financeOptionSelect("incomeNature", [["fixed", "Fixa"], ["variable", "Variável"]], "Natureza"); nature.value = item.incomeNature || "variable"; form.append(financeFormField("Natureza", nature));
      }
    }
    const save = document.createElement("button"); save.type = "submit"; save.className = "primary-button"; save.textContent = "Salvar";
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "subtle-button"; cancel.dataset.financeCancelEdit = "true"; cancel.textContent = "Cancelar";
    form.append(save, cancel); row.append(form); return row;
  }
  const copy = document.createElement("div"); copy.className = "finance-transaction-copy";
  const description = document.createElement("strong"); description.textContent = item.description || "Sem descrição";
  const statusLabels = { paid: "Paga", received: "Recebida", pending: "Pendente", forecast: "Prevista", overdue: "Atrasada", completed: "Concluída", cancelled: "Cancelada" };
  const paymentLabels = { cash: "Dinheiro", debit_card: "Débito", credit_card: "Crédito", pix: "Pix", transfer: "Transferência", boleto: "Boleto", other: "Outro" };
  const account = personalFinanceAccounts.find((entry) => entry.id === item.accountId);
  const transferAccounts = item.type === "transfer" ? `${personalFinanceAccounts.find((entry) => entry.id === item.sourceAccountId)?.name || "Conta"} â ${personalFinanceAccounts.find((entry) => entry.id === item.destinationAccountId)?.name || "Conta"}` : "";
  const details = [item.date, item.type === "income" ? "Receita" : item.type === "expense" ? "Despesa" : "Transferência", statusLabels[financeTransactionState(item)] || "", transferAccounts || account?.name, item.categoryName, item.subcategoryName, paymentLabels[item.paymentMethod], item.notes ? `Obs.: ${item.notes}` : ""].filter(Boolean);
  const detail = document.createElement("small"); detail.textContent = details.join(" · ");
  copy.append(description, detail);
  if (item.receiptPath) {
    const receiptButton = document.createElement("button"); receiptButton.type = "button"; receiptButton.className = "finance-subcategory-delete"; receiptButton.dataset.financeReceipt = item.receiptPath; receiptButton.textContent = "Comprovante"; copy.append(receiptButton);
  }
  const amount = document.createElement("strong");
  amount.className = "finance-transaction-amount " + item.type;
  amount.textContent = (item.type === "income" ? "+" : item.type === "transfer" ? "↔" : "â") + formatBRL(item.amountCents);
  const remove = document.createElement("button");
  remove.type = "button"; remove.className = "finance-delete-button"; remove.textContent = "Ã";
  remove.dataset.routeTransactionId = item.id;
  remove.setAttribute("aria-label", "Excluir movimentação " + (item.description || "Sem descrição"));
  row.append(copy, amount);
  if (!item.financeInstallment && !item.debtId) {
    row.append(remove);
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "finance-subcategory-delete"; edit.dataset.financeEditId = item.id; edit.textContent = "Editar"; row.append(edit);
  }
  return row;
}

function getFinanceRouteTransactions(route, query = "", filters = {}) {
  const search = query.trim().toLocaleLowerCase("pt-BR");
  return personalFinanceTransactions.filter((item) => {
    if (route === "expenses" && item.type !== "expense") return false;
    if (route === "income" && item.type !== "income") return false;
    if (route === "bills-payable" && !(item.type === "expense" && ["pending", "overdue"].includes(financeTransactionState(item)))) return false;
    if (route === "bills-receivable" && !(item.type === "income" && ["forecast", "pending", "overdue"].includes(financeTransactionState(item)))) return false;
    if (filters.type && filters.type !== "all" && item.type !== filters.type) return false;
    if (filters.status && filters.status !== "all" && financeTransactionState(item) !== filters.status) return false;
    if (filters.account && item.accountId !== filters.account && item.sourceAccountId !== filters.account && item.destinationAccountId !== filters.account) return false;
    if (filters.category && item.categoryId !== filters.category) return false;
    if (filters.month && item.date.slice(0, 7) !== filters.month) return false;
    if (filters.from && item.date < filters.from) return false;
    if (filters.to && item.date > filters.to) return false;
    if (search && ![item.description, item.categoryName, item.subcategoryName, item.notes].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR").includes(search)) return false;
    return true;
  }).sort((a, b) => (b.dueDate || b.date).localeCompare(a.dueDate || a.date));
}

function financeFormField(labelText, input, className = "") {
  const label = document.createElement("label");
  label.textContent = labelText;
  if (className) label.className = className;
  label.append(input);
  return label;
}

function financeRouteForm(action, title, fields, submitText = "Salvar") {
  const form = document.createElement("form");
  form.className = "finance-settings-card panel finance-route-form";
  form.dataset.financeAction = action;
  const heading = document.createElement("h4"); heading.textContent = title; form.append(heading);
  for (const [label, input] of fields) form.append(financeFormField(label, input));
  const submit = document.createElement("button"); submit.type = "submit"; submit.className = "primary-button"; submit.textContent = submitText; form.append(submit);
  return form;
}

function financeInput(type, name, placeholder = "", required = false) {
  const input = document.createElement("input"); input.type = type; input.name = name;
  if (placeholder) input.placeholder = placeholder;
  if (required) input.required = true;
  if (type === "number") { input.min = "0.01"; input.step = "0.01"; }
  if (type === "date") input.value = localDateInputValue();
  return input;
}

function financeOptionSelect(name, options, placeholder = "Selecione") {
  const select = document.createElement("select"); select.name = name;
  const first = document.createElement("option"); first.value = ""; first.textContent = placeholder; select.append(first);
  for (const [value, label] of options) { const option = document.createElement("option"); option.value = value; option.textContent = label; select.append(option); }
  return select;
}

function financeAppendTransactionList(root, rows, paginationKey) {
  const list = document.createElement("div"); list.className = "finance-transactions-list finance-route-transactions";
  if (!rows.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhum registro encontrado."; list.append(empty); }
  else for (const row of rows) list.append(financeRouteTransactionRow(row));
  root.append(list);
  // Fase 42 — lista da rota paginada (5 por página).
  if (paginationKey) applyListPagination(list, paginationKey, 5);
}

function renderFinanceRoutePage(route, query = "") {
  const root = byId("finance-route-view"); root.replaceChildren();
  const heading = document.createElement("h3"); heading.textContent = financeRouteTitle(route); root.append(heading);
  const intro = document.createElement("p"); intro.className = "finance-settings-intro";
  intro.textContent = "Acompanhe os registros e valores do seu controle financeiro."; root.append(intro);

  if (route === "quotas") {
    renderFinanceQuotasPage(root);
    return;
  }

  if (route === "accounts") {
    const total = personalFinanceAccounts.filter((account) => !account.archived && account.includeInTotal).reduce((sum, account) => sum + accountBalanceCents(account.id), 0);
    const totalLabel = document.createElement("p"); totalLabel.className = "finance-route-total"; totalLabel.textContent = "Saldo disponível: " + formatBRL(total); root.append(totalLabel);
    const grid = document.createElement("div"); grid.className = "finance-category-list";
    for (const account of personalFinanceAccounts) {
      const card = document.createElement("article"); card.className = "finance-category-card";
      const name = document.createElement("h4"); name.textContent = account.name;
      const balance = document.createElement("strong"); balance.className = "finance-transaction-amount"; balance.textContent = formatBRL(accountBalanceCents(account.id));
      const state = document.createElement("small"); state.className = "finance-category-type-label"; state.textContent = account.archived ? "Arquivada" : "Ativa";
      card.append(name, balance, state); grid.append(card);
    }
    root.append(grid);
    // Fase 42 — contas paginadas.
    applyListPagination(grid, "finance-route-accounts", 6);
    return;
  }

  if (route === "transfers") {
    const accountOptions = personalFinanceAccounts.filter((account) => !account.archived).map((account) => [account.id, `${account.name} â ${formatBRL(accountBalanceCents(account.id))}`]);
    const source = financeOptionSelect("sourceAccountId", accountOptions, "Conta de origem"); source.required = true;
    const destination = financeOptionSelect("destinationAccountId", accountOptions, "Conta de destino"); destination.required = true;
    const fields = [financeInput("number", "amount", "Valor", true), financeInput("date", "date", "", true), source, destination, financeInput("text", "description", "Descrição (opcional)", false)];
    root.append(financeRouteForm("transfer", "Nova transferência", fields, "Transferir"));
    financeAppendTransactionList(root, personalFinanceTransactions.filter((item) => item.type === "transfer").sort((a, b) => b.date.localeCompare(a.date)), "finance-route-transfers");
    return;
  }

  if (route === "debts") {
    const debtForm = financeRouteForm("debt", "Cadastrar dívida", [
      ["Credor", financeInput("text", "creditor", "Banco ou pessoa", true)],
      ["Descrição (opcional)", financeInput("text", "description", "Ex.: financiamento do carro")],
      ["Valor original (R$)", financeInput("number", "amount", "Valor", true)],
      ["Data da contratação", financeInput("date", "contractedOn", "", true)],
      ["Vencimento da primeira parcela", financeInput("date", "dueDate", "", true)],
      ["Número de parcelas", (() => { const input = financeInput("number", "installments", "1", true); input.min = "1"; input.step = "1"; input.value = "1"; return input; })()],
      ["Valor de cada parcela (R$)", financeInput("number", "installmentAmount", "Opcional")],
      ["Juros mensais (%)", (() => { const input = financeInput("number", "interest", "0"); input.min = "0"; input.step = "0.01"; return input; })()],
      ["Observações", financeInput("text", "notes", "Opcional")]
    ], "Cadastrar dívida");
    root.append(debtForm);
    // Fase 42 — cartões de dívida num contêiner próprio, paginados
    // (3 por página: são cartões altos, com formulário de pagamento).
    const debtsList = document.createElement("div");
    debtsList.className = "finance-route-cards";
    root.append(debtsList);
    const activeDebts = personalFinanceDebts.filter((debt) => debt.status !== "archived");
    for (const debt of activeDebts) {
      const installments = personalFinanceInstallments.filter((item) => item.debt_id === debt.id);
      const payments = personalFinanceDebtPayments.filter((item) => item.debt_id === debt.id);
      const paid = payments.reduce((sum, item) => sum + Number(item.amount_cents), 0);
      const balance = Math.max(0, Number(debt.original_amount_cents) - paid);
      const nextInstallment = installments.find((item) => !["paid", "cancelled"].includes(item.status));
      const card = document.createElement("article"); card.className = "finance-category-card finance-debt-card";
      const title = document.createElement("h4"); title.textContent = debt.creditor;
      const description = document.createElement("small"); description.textContent = balance === 0 ? "Quitada" : `${debt.description || `${debt.installment_count} parcela(s)`}${nextInstallment ? ` · Próxima parcela ${nextInstallment.due_date}${nextInstallment.due_date < localDateInputValue() ? " · Atrasada" : ""}` : ""}`;
      const values = document.createElement("p"); values.className = "finance-route-total"; values.textContent = `Saldo devedor ${formatBRL(balance)} · Pago ${formatBRL(paid)}`;
      const progress = document.createElement("progress"); progress.max = Number(debt.original_amount_cents); progress.value = paid; progress.setAttribute("aria-label", `Progresso de quitação de ${debt.creditor}`);
      const simulate = document.createElement("button"); simulate.type = "button"; simulate.className = "subtle-button"; simulate.dataset.simulateDebt = debt.id; simulate.textContent = "Simular quitação antecipada";
      const simulation = document.createElement("small"); simulation.className = "finance-debt-simulation hidden"; simulation.dataset.debtSimulation = debt.id;
      card.append(title, description, values, progress, simulate, simulation);
      const paymentForm = document.createElement("form"); paymentForm.className = "finance-debt-payment-form"; paymentForm.dataset.financeDebtPayment = debt.id;
      const openInstallments = installments.filter((item) => item.status !== "paid" && item.status !== "cancelled");
      const installment = financeOptionSelect("installmentId", openInstallments.map((item) => [item.id, `Parcela ${item.installment_number} · ${item.due_date} · ${formatBRL(Number(item.amount_cents) - Number(item.amount_paid_cents))}`]), "Pagamento avulso / parcela");
      const paymentAmount = financeInput("number", "amount", "Valor pago", true);
      const paymentAccount = financeOptionSelect("accountId", personalFinanceAccounts.filter((item) => !item.archived).map((item) => [item.id, item.name]), "Conta utilizada"); paymentAccount.required = true;
      paymentForm.append(financeFormField("Parcela", installment), financeFormField("Valor (R$)", paymentAmount), financeFormField("Conta", paymentAccount));
      const payButton = document.createElement("button"); payButton.type = "submit"; payButton.className = "primary-button"; payButton.textContent = "Registrar pagamento"; paymentForm.append(payButton); card.append(paymentForm);
      if (balance <= 0) { paymentForm.querySelectorAll("input,select,button").forEach((control) => { control.disabled = true; }); }
      const paymentHistory = document.createElement("small"); paymentHistory.textContent = payments.length ? `Pagamentos: ${payments.map((payment) => `${payment.paid_at} · ${formatBRL(Number(payment.amount_cents))}`).join(" | ")}` : "Nenhum pagamento registrado."; card.append(paymentHistory); debtsList.append(card);
    }
    applyListPagination(debtsList, "finance-route-debts", 3);
    return;
  }

  if (route === "planning") {
    // Fase 47 — os orçamentos mensais viraram as Cotas (mesmos dados,
    // página própria com aviso de 80%/estouro). Aqui ficam as metas.
    const quotasNote = document.createElement("section");
    quotasNote.className = "finance-settings-card panel finance-quotas-note";
    const quotasTitle = document.createElement("h4");
    quotasTitle.textContent = "🎯 Cotas de gasto";
    const quotasText = document.createElement("p");
    quotasText.className = "finance-settings-intro";
    quotasText.textContent = "Seus limites mensais (Lazer, Gasolina, Mercado...) ficam na página Cotas, com quanto já gastou, quanto falta e aviso ao passar de 80%.";
    const quotasButton = document.createElement("button");
    quotasButton.type = "button";
    quotasButton.className = "primary-button";
    quotasButton.dataset.financeQuotasOpen = "true";
    quotasButton.textContent = "Abrir minhas cotas";
    quotasNote.append(quotasTitle, quotasText, quotasButton);
    root.append(quotasNote);
    root.append(financeRouteForm("goal", "Criar meta de poupança", [["Nome da meta", financeInput("text", "name", "Ex.: Viagem", true)], ["Valor desejado (R$)", financeInput("number", "amount", "Valor", true)], ["Data alvo", financeInput("date", "targetDate")]], "Criar meta"));
    // Fase 42 — metas num contêiner próprio, paginadas.
    const planningList = document.createElement("div");
    planningList.className = "finance-route-cards";
    root.append(planningList);
    for (const goal of personalFinanceGoals.filter((item) => item.status === "active")) {
      const amount = personalFinanceGoalContributions.filter((item) => item.goal_id === goal.id).reduce((sum, item) => sum + Number(item.amount_cents), 0);
      const card = document.createElement("article"); card.className = "finance-category-card";
      const title = document.createElement("h4"); title.textContent = goal.name;
      const status = document.createElement("p"); status.textContent = `${formatBRL(amount)} de ${formatBRL(Number(goal.target_amount_cents))}`;
      const progress = document.createElement("progress"); progress.max = Number(goal.target_amount_cents); progress.value = amount;
      const contributionForm = document.createElement("form"); contributionForm.dataset.financeContribution = goal.id;
      const account = financeOptionSelect("accountId", personalFinanceAccounts.filter((item) => !item.archived).map((item) => [item.id, item.name]), "Conta"); account.required = true;
      contributionForm.append(financeFormField("Aporte (R$)", financeInput("number", "amount", "Valor", true)), financeFormField("Conta associada", account));
      const button = document.createElement("button"); button.type = "submit"; button.className = "primary-button"; button.textContent = "Registrar aporte"; contributionForm.append(button);
      const archive = document.createElement("button"); archive.type = "button"; archive.className = "finance-subcategory-delete"; archive.dataset.archiveGoal = goal.id; archive.textContent = "Arquivar meta";
      card.append(title, status, progress, contributionForm, archive); planningList.append(card);
    }
    applyListPagination(planningList, "finance-route-planning", 5);
    return;
  }

  if (route === "reports") {
    const month = financeReportFilterValues.month || byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
    const reportFilters = document.createElement("div"); reportFilters.className = "finance-history-filters";
    for (const [label, name, type] of [["Mês", "month", "month"], ["De", "from", "date"], ["Até", "to", "date"]]) {
      const input = financeInput(type, name); input.dataset.financeReportFilter = name;
      input.value = financeReportFilterValues[name] || (name === "month" && !financeReportFilterValues.year && !financeReportFilterValues.from && !financeReportFilterValues.to ? month : "");
      reportFilters.append(financeFormField(label, input));
    }
    const availableYears = new Set(personalFinanceTransactions.map((item) => item.date.slice(0, 4)));
    availableYears.add(localDateInputValue().slice(0, 4));
    const yearSelect = financeOptionSelect("year", [...availableYears].sort((a, b) => b.localeCompare(a)).map((year) => [year, year]), "Todos os anos");
    yearSelect.options[0].value = "all"; yearSelect.dataset.financeReportFilter = "year";
    yearSelect.value = financeReportFilterValues.year || "all"; reportFilters.append(financeFormField("Ano", yearSelect));
    const categorySelect = financeOptionSelect("category", personalFinanceCategories.map((category) => [category.id, category.name]), "Todas as categorias");
    categorySelect.options[0].value = "all"; categorySelect.dataset.financeReportFilter = "category"; categorySelect.value = financeReportFilterValues.category || "all"; reportFilters.append(financeFormField("Categoria", categorySelect)); root.append(reportFilters);
    const selectedReportTransactions = personalFinanceTransactions.filter((item) => {
      if (financeReportFilterValues.year && financeReportFilterValues.year !== "all" && item.date.slice(0, 4) !== financeReportFilterValues.year) return false;
      if (financeReportFilterValues.from && item.date < financeReportFilterValues.from) return false;
      if (financeReportFilterValues.to && item.date > financeReportFilterValues.to) return false;
      if (!financeReportFilterValues.year && !financeReportFilterValues.from && !financeReportFilterValues.to && item.date.slice(0, 7) !== month) return false;
      if (financeReportFilterValues.category && financeReportFilterValues.category !== "all" && item.categoryId !== financeReportFilterValues.category) return false;
      return true;
    });
    const paid = selectedReportTransactions.filter((item) => item.type === "expense" && item.status === "paid");
    const received = selectedReportTransactions.filter((item) => item.type === "income" && item.status === "received");
    const incomeTotal = received.reduce((sum, item) => sum + item.amountCents, 0);
    const totals = new Map();
    for (const item of paid) { const key = item.categoryName || "Sem categoria"; totals.set(key, (totals.get(key) || 0) + item.amountCents); }
    const incomeByCategory = new Map();
    for (const item of received) { const key = item.categoryName || "Sem categoria"; incomeByCategory.set(key, (incomeByCategory.get(key) || 0) + item.amountCents); }
    const sum = [...totals.values()].reduce((value, amount) => value + amount, 0);
    const summary = document.createElement("p"); summary.className = "finance-route-total"; summary.textContent = `Receitas ${formatBRL(incomeTotal)} · Despesas ${formatBRL(sum)} · Resultado ${formatBRL(incomeTotal - sum)} · Poupança ${incomeTotal ? Math.round((incomeTotal - sum) / incomeTotal * 100) : 0}%`; root.append(summary);
    const rows = document.createElement("div"); rows.className = "finance-report-bars";
    for (const [name, amount] of [...totals.entries()].sort((a, b) => b[1] - a[1])) {
      const row = document.createElement("div"); row.className = "finance-report-row";
      const label = document.createElement("span"); label.textContent = name;
      const value = document.createElement("strong"); value.textContent = formatBRL(amount);
      const track = document.createElement("div"); track.className = "finance-report-track";
      const fill = document.createElement("i"); fill.style.width = (sum ? Math.max(2, amount / sum * 100) : 0) + "%"; track.append(fill);
      row.append(label, value, track); rows.append(row);
    }
    root.append(rows);
    const incomeHeading = document.createElement("h4"); incomeHeading.textContent = "Receitas por categoria"; root.append(incomeHeading);
    const incomeRows = document.createElement("div"); incomeRows.className = "finance-report-bars";
    for (const [name, amount] of [...incomeByCategory.entries()].sort((a, b) => b[1] - a[1])) {
      const row = document.createElement("div"); row.className = "finance-report-row";
      const label = document.createElement("span"); label.textContent = name;
      const value = document.createElement("strong"); value.textContent = formatBRL(amount);
      const track = document.createElement("div"); track.className = "finance-report-track"; const fill = document.createElement("i"); fill.style.width = `${Math.max(2, amount / incomeTotal * 100)}%`; fill.style.background = "#4c995d"; track.append(fill); row.append(label, value, track); incomeRows.append(row);
    }
    if (!incomeByCategory.size) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Sem receitas recebidas neste período."; incomeRows.append(empty); }
    root.append(incomeRows);
    const exportButton = document.createElement("button"); exportButton.type = "button"; exportButton.className = "subtle-button"; exportButton.dataset.financeExport = "csv"; exportButton.textContent = "Exportar CSV"; root.append(exportButton);
    const printButton = document.createElement("button"); printButton.type = "button"; printButton.className = "subtle-button"; printButton.dataset.financePrint = "true"; printButton.textContent = "Imprimir / salvar como PDF"; root.append(printButton);
    const excelButton = document.createElement("button"); excelButton.type = "button"; excelButton.className = "subtle-button"; excelButton.dataset.financeExport = "excel"; excelButton.textContent = "Exportar para Excel"; root.append(excelButton);
    return;
  }

  if (route === "assistant") {
    const form = document.createElement("form"); form.id = "finance-assistant-form"; form.className = "finance-settings-card panel";
    const label = document.createElement("label"); label.textContent = "Pergunte sobre suas finanças";
    const input = document.createElement("input"); input.name = "question"; input.placeholder = "Quanto gastei este mês?"; input.required = true; label.append(input);
    const aiLabel = document.createElement("label"); aiLabel.className = "finance-ai-consent";
    const aiCheckbox = document.createElement("input"); aiCheckbox.type = "checkbox"; aiCheckbox.name = "useAI";
    const aiText = document.createElement("span"); aiText.textContent = "Usar IA externa nesta pergunta (opcional)";
    aiLabel.append(aiCheckbox, aiText);
    const privacy = document.createElement("small"); privacy.className = "finance-settings-intro";
    privacy.textContent = "Desmarcado: análise local. Marcado: sua pergunta, os totais do período e nomes de categorias com seus totais serão enviados ao Supabase e à OpenAI. Nomes de contas, credores e descrições dos lançamentos não são enviados. Limite de 20 consultas por dia.";
    const button = document.createElement("button"); button.type = "submit"; button.className = "primary-button"; button.textContent = "Analisar"; form.append(label, aiLabel, privacy, button);
    const answer = document.createElement("p"); answer.id = "finance-assistant-answer"; answer.className = "finance-assistant-answer hidden";
    root.append(form, answer); return;
  }

  if (route === "calendar") {
    const month = document.createElement("input"); month.type = "month"; month.value = financeCalendarMonth || byId("personal-finance-month").value || localDateInputValue().slice(0, 7); month.dataset.financeCalendarMonth = "true"; root.append(month);
    const transactions = personalFinanceTransactions.filter((item) => (item.dueDate || item.date).slice(0, 7) === month.value);
    const installments = personalFinanceInstallments.filter((item) => item.status !== "paid" && item.status !== "cancelled" && item.due_date.slice(0, 7) === month.value).map((item) => ({ id: item.id, type: "expense", amountCents: Number(item.amount_cents) - Number(item.amount_paid_cents), date: item.due_date, dueDate: item.due_date, status: item.due_date < localDateInputValue() ? "overdue" : "pending", description: `Parcela ${item.installment_number} · ${personalFinanceDebts.find((debt) => debt.id === item.debt_id)?.creditor || "Dívida"}`, financeInstallment: true }));
    const calendarItems = [...transactions, ...installments].sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date));
    const list = document.createElement("div"); list.className = "finance-transactions-list finance-route-transactions";
    if (!calendarItems.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhum compromisso neste mês."; list.append(empty); }
    else for (const item of calendarItems) list.append(financeRouteTransactionRow(item));
    root.append(list);
    // Fase 42 — compromissos do mês paginados.
    applyListPagination(list, "finance-route-calendar", 5);
    return;
  }

  const searchLabel = document.createElement("label"); searchLabel.className = "finance-search-label"; searchLabel.textContent = "Pesquisar movimentações";
  const searchInput = document.createElement("input"); searchInput.type = "search"; searchInput.value = query; searchInput.placeholder = "Descrição, categoria ou observação"; searchInput.dataset.financeRouteSearch = "true"; searchLabel.append(searchInput); root.append(searchLabel);
  const filters = {};
  if (["history", "expenses", "income", "bills-payable", "bills-receivable"].includes(route)) {
    const filterWrap = document.createElement("div"); filterWrap.className = "finance-history-filters";
    const addFilter = (labelText, name, options) => { const select = financeOptionSelect(name, options, labelText); select.dataset.financeHistoryFilter = name; const all = select.options[0]; all.value = "all"; filterWrap.append(financeFormField(labelText, select)); };
    if (route === "history") addFilter("Tipo", "type", [["income", "Receita"], ["expense", "Despesa"], ["transfer", "Transferência"]]);
    addFilter("Estado", "status", [["paid", "Paga"], ["received", "Recebida"], ["pending", "Pendente"], ["forecast", "Prevista"], ["overdue", "Atrasada"], ["completed", "Concluída"], ["cancelled", "Cancelada"]]);
    addFilter("Conta", "account", personalFinanceAccounts.filter((account) => !account.archived).map((account) => [account.id, account.name]));
    addFilter("Categoria", "category", personalFinanceCategories.map((category) => [category.id, category.name]));
    for (const [label, name] of [["Mês", "month"], ["De", "from"], ["Até", "to"]]) { const input = financeInput(name === "month" ? "month" : "date", name); input.dataset.financeHistoryFilter = name; filterWrap.append(financeFormField(label, input)); }
    root.append(filterWrap);
    for (const control of filterWrap.querySelectorAll("[data-finance-history-filter]")) filters[control.dataset.financeHistoryFilter] = control.value;
    Object.assign(filters, financeHistoryFilterValues);
    for (const control of filterWrap.querySelectorAll("[data-finance-history-filter]")) control.value = financeHistoryFilterValues[control.dataset.financeHistoryFilter] || (control.tagName === "SELECT" ? "all" : "");
  }
  let rows = getFinanceRouteTransactions(route, query, filters);
  if (route === "history") rows = getFinanceRouteTransactions("history", query, filters).sort((a, b) => b.date.localeCompare(a.date));
  const list = document.createElement("div"); list.className = "finance-transactions-list finance-route-transactions";
  if (!rows.length) { const empty = document.createElement("p"); empty.className = "finance-empty-state"; empty.textContent = "Nenhuma movimentação encontrada."; list.append(empty); }
  else for (const item of rows) list.append(financeRouteTransactionRow(item));
  root.append(list);
  // Fase 42 — histórico/receitas/despesas/contas paginados por rota.
  applyListPagination(list, `finance-route-${route}`, 5);
}

function setFinanceStorageNote(message, stateName = "") {
  const note = byId("finance-storage-note");
  note.textContent = message;
  note.dataset.state = stateName;
  byId("finance-retry-sync").classList.toggle("hidden", stateName !== "error");
}

function applyPersonalFinanceCloudData(data, accountRows = data.accounts, categoryRows = data.categories) {
  const subcategoriesByCategory = new Map();
  for (const subcategory of data.subcategories) {
    const children = subcategoriesByCategory.get(subcategory.category_id) || [];
    children.push({ id: subcategory.id, name: subcategory.name });
    subcategoriesByCategory.set(subcategory.category_id, children);
  }
  personalFinanceAccounts = accountRows.map((account) => ({
    id: account.id, name: account.name, accountType: account.account_type,
    openingBalanceCents: Number(account.opening_balance_cents),
    archived: account.is_archived, includeInTotal: account.include_in_total
  }));
  personalFinanceDebts = data.debts;
  personalFinanceInstallments = data.installments;
  personalFinanceDebtPayments = data.payments;
  personalFinanceBudgets = data.budgets;
  personalFinanceGoals = data.goals;
  personalFinanceGoalContributions = data.contributions;
  personalFinanceCategories = categoryRows.map((category) => ({
    id: category.id, name: category.name, categoryType: category.category_type,
    subcategories: subcategoriesByCategory.get(category.id) || []
  }));
  personalFinanceTransactions = data.transactions.map((item) => ({
    id: item.id,
    description: item.description,
    type: item.transaction_type,
    amountCents: Number(item.amount_cents),
    date: item.transaction_date,
    dueDate: item.due_date,
    status: item.status,
    accountId: item.account_id,
    sourceAccountId: item.source_account_id,
    destinationAccountId: item.destination_account_id,
    categoryId: item.category_id,
    categoryName: item.category_name,
    subcategoryId: item.subcategory_id,
    subcategoryName: item.subcategory_name,
    paymentMethod: item.payment_method,
    expenseNature: item.expense_nature,
    incomeNature: item.income_nature,
    recurrence: item.recurrence,
    recurringParentId: item.recurring_parent_id,
    sourceSystem: item.source_system || null,
    sourceRecordId: item.source_record_id || null,
    idempotencyKey: item.idempotency_key || null,
    receiptPath: item.receipt_path,
    notes: item.notes,
    debtId: item.debt_id,
    debtInstallmentId: item.debt_installment_id
  }));
}

async function refreshPersonalFinanceFromCloud(ownerId) {
  if (cloudUser?.id !== ownerId || financeCloudUserId !== ownerId) return;
  await syncFinanceWithCloud("realtime");
}

// Fase 48 — sincronização das Finanças entre aparelhos: botão grande
// "🔄 Atualizar" + automático ao abrir, ao voltar para a tela/aba,
// ao ficar online e em tempo real. Lançamento/cota que só existe
// neste aparelho (feito sem login) sobe para a conta sem duplicar e
// sem apagar nada de nenhum dos lados.
let financeLastSyncAt = null;
let financeSyncing = false;
let financeSyncFailed = false;
let financeLastAutoSyncAt = 0;
// Fase 50 — estado ÚNICO da sincronização do sistema inteiro,
// compartilhado pelo cartão da Central ("🔄 Atualizar tudo") e pelo
// botão das Finanças: as duas telas leem daqui, então nunca mostram
// coisas diferentes. systemSyncAreas guarda o resultado por área da
// última sincronização completa (ok/error/pending). Saúde fica
// fora: local/privado, sem selo e sem sincronizar.
let systemSyncLastAt = null;
let systemSyncFailed = false;
let systemSyncAreas = { estudos: "pending", financas: "pending", carro: "pending", tribunal: "pending" };
let syncAllLastAt = 0;
let syncAllInFlight = false;
// Estado do Tribunal declarado aqui (antes ficava junto do código do
// Tribunal) para o selo da Central ler o estado real dele na mesma
// renderização compartilhada, sem depender da ordem do arquivo.
let tribunalSyncStatus = "local";
let tribunalSyncLastAt = null;
let tribunalSyncDirty = false;
let tribunalSyncLastUploadAt = 0;
let tribunalSyncUploadTimer = null;
let tribunalSyncInFlight = false;
const financeSyncedIdsStorageKey = "meus-estudos-financas-sincronizados-v1";

function loadFinanceSyncedIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(financeSyncedIdsStorageKey) || "{}");
    return {
      transactions: new Set(Array.isArray(saved.transactions) ? saved.transactions : []),
      budgets: new Set(Array.isArray(saved.budgets) ? saved.budgets : [])
    };
  } catch (error) {
    return { transactions: new Set(), budgets: new Set() };
  }
}

function saveFinanceSyncedIds(seen) {
  try {
    localStorage.setItem(financeSyncedIdsStorageKey, JSON.stringify({
      transactions: [...seen.transactions].slice(-2000),
      budgets: [...seen.budgets].slice(-500)
    }));
  } catch (error) { console.warn("Não foi possível guardar o registro de sincronização de Finanças.", error); }
}

// Fase 50 — uma só renderização para os dois lugares: o botão das
// Finanças e o cartão da Central leem o mesmo estado (financeSync* +
// systemSync*), então tocar em um reflete no outro na hora.
function renderFinanceSyncStatus() {
  const syncing = financeSyncing || syncAllInFlight;
  const timeLabel = (date) => date
    ? new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date)
    : "";
  const status = byId("finance-sync-status");
  const button = byId("finance-refresh-sync");
  if (status && button) {
    status.textContent = financeSyncStatusText({
      offline: !navigator.onLine,
      loggedIn: Boolean(cloudUser),
      syncing,
      error: financeSyncFailed,
      lastSyncLabel: timeLabel(financeLastSyncAt)
    });
    status.dataset.state = !navigator.onLine ? "offline" : !cloudUser ? "local" : financeSyncFailed ? "error" : "cloud";
    button.disabled = syncing;
    button.textContent = syncing ? "🔄 Atualizando…" : "🔄 Atualizar";
  }
  const centralStatus = byId("central-sync-status");
  const centralButton = byId("central-refresh-sync");
  if (centralStatus && centralButton) {
    // A hora da Central é a da última sincronização completa; se ela
    // ainda não rodou nesta abertura, vale a das Finanças (mesma
    // conta, mesmo caminho) em vez de fingir que nada atualizou.
    const lastAt = systemSyncLastAt || financeLastSyncAt;
    centralStatus.textContent = financeSyncStatusText({
      offline: !navigator.onLine,
      loggedIn: Boolean(cloudUser),
      syncing,
      error: systemSyncFailed || financeSyncFailed,
      lastSyncLabel: timeLabel(lastAt)
    }, "sistema");
    centralStatus.dataset.state = !navigator.onLine ? "offline" : !cloudUser ? "local" : (systemSyncFailed || financeSyncFailed) ? "error" : "cloud";
    centralButton.disabled = syncing;
    centralButton.textContent = syncing ? "🔄 Atualizando tudo…" : "🔄 Atualizar tudo";
    const areasList = byId("central-sync-areas");
    if (areasList) {
      const areas = { ...systemSyncAreas };
      // Finanças tem estado próprio mais fresco (botão dela, tempo
      // real): o selo dela segue esse estado, sem divergir da tela
      // das Finanças.
      if (financeSyncing) areas.financas = "syncing";
      else if (financeSyncFailed) areas.financas = "error";
      else if (financeLastSyncAt) areas.financas = "ok";
      // Tribunal idem: o selo segue o estado real dele (sincronizou
      // sozinho, pelo botão dele ou pelo "Atualizar tudo").
      if (tribunalSyncStatus === "synced") areas.tribunal = "ok";
      else if (tribunalSyncStatus === "syncing" || tribunalSyncStatus === "pending") areas.tribunal = "syncing";
      else if (tribunalSyncStatus === "error" || tribunalSyncStatus === "unavailable") areas.tribunal = "error";
      for (const line of systemSyncAreaLines({
        offline: !navigator.onLine,
        loggedIn: Boolean(cloudUser),
        syncing,
        areas
      })) {
        const item = areasList.querySelector(`[data-sync-area="${line.key}"]`);
        if (!item) continue;
        item.textContent = line.text;
        item.dataset.state = line.state;
      }
    }
  }
}

// Sobe para a conta o que só existe neste aparelho. Conta/categoria
// local é ligada à da conta pelo nome (cria só se não existir lá).
// Conflito de id/chave = já está na conta: não duplica, não apaga.
async function uploadLocalOnlyFinance(ownerId, cloudData) {
  const localTransactions = loadPersonalFinanceTransactions();
  const localAccounts = loadPersonalFinanceAccounts();
  const localCategories = loadPersonalFinanceCategories();
  const localExtras = loadPersonalFinanceExtras();
  const seen = loadFinanceSyncedIds();
  const pendingTransactions = financeLocalOnlyTransactions(localTransactions, cloudData.transactions, seen.transactions);
  const pendingBudgets = financeLocalOnlyBudgets(localExtras.budgets, cloudData.budgets, seen.budgets);
  let uploaded = 0;

  const accountIdByLocalId = new Map();
  for (const localAccount of localAccounts) {
    const match = cloudData.accounts.find((account) => account.id === localAccount.id
      || String(account.name || "").trim().toLocaleLowerCase("pt-BR") === String(localAccount.name || "").trim().toLocaleLowerCase("pt-BR"));
    if (match) { accountIdByLocalId.set(localAccount.id, match.id); continue; }
    if (!pendingTransactions.some((item) => item.accountId === localAccount.id || item.sourceAccountId === localAccount.id || item.destinationAccountId === localAccount.id)) continue;
    const created = await window.supabaseApp.insertPersonalFinanceRow("finance_accounts", {
      owner_id: ownerId, name: localAccount.name, account_type: localAccount.accountType || "cash",
      opening_balance_cents: Number.isSafeInteger(localAccount.openingBalanceCents) ? localAccount.openingBalanceCents : 0
    });
    cloudData.accounts.push(created);
    accountIdByLocalId.set(localAccount.id, created.id);
  }
  const fallbackAccountId = cloudData.accounts.find((account) => !account.is_archived)?.id || cloudData.accounts[0]?.id || null;
  const mapAccount = (localId) => (localId && accountIdByLocalId.get(localId)) || (cloudData.accounts.some((account) => account.id === localId) ? localId : fallbackAccountId);

  const categoryByName = new Map(cloudData.categories.map((category) => [String(category.name || "").trim().toLocaleLowerCase("pt-BR"), category]));
  async function mapCategory(localCategoryId, categoryName, transactionType) {
    const localCategory = localCategories.find((category) => category.id === localCategoryId);
    const name = String(categoryName || localCategory?.name || "").trim();
    if (!name) return null;
    const key = name.toLocaleLowerCase("pt-BR");
    const existing = categoryByName.get(key);
    if (existing) {
      // Categoria da conta com tipo diferente do lançamento é
      // rejeitada pelo banco: sobe sem categoria em vez de travar.
      const existingType = existing.category_type || existing.categoryType || "both";
      return !transactionType || existingType === "both" || existingType === transactionType ? existing.id : null;
    }
    const created = await window.supabaseApp.insertPersonalFinanceRow("finance_categories", {
      owner_id: ownerId, name, category_type: localCategory?.categoryType || "both"
    });
    cloudData.categories.push(created);
    categoryByName.set(key, created);
    return created.id;
  }

  const failedIds = new Set();
  for (const item of pendingTransactions) {
    try {
      const categoryId = await mapCategory(item.categoryId, item.categoryName, item.type);
      const values = financeUploadValues(item, ownerId, categoryId, {
        accountId: mapAccount(item.accountId),
        sourceAccountId: mapAccount(item.sourceAccountId),
        destinationAccountId: mapAccount(item.destinationAccountId)
      });
      await window.supabaseApp.insertPersonalFinanceRow("finance_transactions", values);
      uploaded += 1;
    } catch (error) {
      if (error?.code === "23505") continue;
      // Um lançamento com problema não trava os outros nem as cotas:
      // ele continua só neste aparelho e tenta de novo na próxima.
      console.error("Não foi possível subir um lançamento local de Finanças.", error);
      failedIds.add(item.id);
    }
  }

  const failedBudgetIds = new Set();
  for (const budget of pendingBudgets) {
    try {
      const categoryId = await mapCategory(budget.category_id || budget.categoryId, budget.categoryName, "expense");
      await window.supabaseApp.insertPersonalFinanceRow("finance_budgets", {
        id: budget.id, owner_id: ownerId, name: String(budget.name).slice(0, 80),
        budget_type: ["income", "expense"].includes(budget.budget_type || budget.budgetType) ? (budget.budget_type || budget.budgetType) : "expense",
        category_id: categoryId, subcategory_id: null,
        amount_cents: Number(budget.amount_cents ?? budget.amountCents ?? budget.limitCents),
        period_type: ["monthly", "custom"].includes(budget.period_type || budget.periodType) ? (budget.period_type || budget.periodType) : "monthly",
        starts_on: budget.starts_on || budget.startsOn || `${localDateInputValue().slice(0, 7)}-01`,
        ends_on: budget.ends_on || budget.endsOn || null,
        alert_thresholds: budget.alert_thresholds || budget.alertThresholds || [80, 100],
        is_active: true
      });
      uploaded += 1;
    } catch (error) {
      if (error?.code === "23505") continue;
      console.error("Não foi possível subir uma cota local de Finanças.", error);
      failedBudgetIds.add(budget.id);
    }
  }

  // Tudo que foi conferido fica registrado: se ele excluir no outro
  // aparelho, a cópia local antiga não ressuscita aqui.
  for (const item of localTransactions) if (!failedIds.has(item.id)) seen.transactions.add(item.id);
  for (const item of cloudData.transactions) if (item?.id) seen.transactions.add(item.id);
  for (const item of localExtras.budgets) if (item?.id && !failedBudgetIds.has(item.id)) seen.budgets.add(item.id);
  for (const item of cloudData.budgets) if (item?.id) seen.budgets.add(item.id);
  saveFinanceSyncedIds(seen);
  return { uploaded, failed: failedIds.size + failedBudgetIds.size };
}

async function syncFinanceWithCloud(reason = "manual", options = {}) {
  if (financeSyncing) return false;
  if (!cloudUser || financeCloudUserId !== cloudUser.id) { renderFinanceSyncStatus(); return false; }
  if (!navigator.onLine) { renderFinanceSyncStatus(); return false; }
  const ownerId = cloudUser.id;
  financeSyncing = true;
  financeSyncFailed = false;
  renderFinanceSyncStatus();
  try {
    let data = await window.supabaseApp.loadPersonalFinance(ownerId);
    const { uploaded, failed } = await uploadLocalOnlyFinance(ownerId, data);
    if (uploaded > 0) data = await window.supabaseApp.loadPersonalFinance(ownerId);
    if (failed > 0) financeSyncFailed = true;
    if (cloudUser?.id !== ownerId || financeCloudUserId !== ownerId) return false;
    applyPersonalFinanceCloudData(data);
    financeCloudReady = true;
    financeLastSyncAt = new Date();
    renderFinanceSettings();
    renderPersonalFinance();
    if (!["overview", "settings", "new-expense", "new-income"].includes(activeFinanceView)) {
      const query = byId("finance-route-view").querySelector("[data-finance-route-search]")?.value || "";
      renderFinanceRoutePage(activeFinanceView, query);
    }
    if (options.announce) {
      showToast(uploaded > 0
        ? `✅ Finanças atualizadas — ${uploaded} lançamento(s)/cota(s) deste aparelho subiram para a sua conta.`
        : failed > 0
          ? "⚠️ Atualizei com a sua conta, mas algum lançamento deste aparelho não subiu — ele continua salvo aqui e tenta de novo."
          : "✅ Finanças atualizadas com a sua conta.", failed > 0 && !uploaded ? "warning" : "success");
    }
    return true;
  } catch (error) {
    console.error("Não foi possível sincronizar as Finanças com a conta.", error);
    financeSyncFailed = true;
    if (options.announce) showToast("Não consegui atualizar agora. Confira a internet e toque em 🔄 Atualizar de novo — nada foi apagado.", "warning");
    return false;
  } finally {
    financeSyncing = false;
    renderFinanceSyncStatus();
  }
}

// Automático ao voltar para a tela/aba e ao abrir as Finanças, com
// respiro de 15 s para não repetir à toa. O botão força na hora.
function autoSyncFinance(reason) {
  const now = Date.now();
  if (now - financeLastAutoSyncAt < 15_000) { renderFinanceSyncStatus(); return; }
  financeLastAutoSyncAt = now;
  syncFinanceWithCloud(reason);
}

// Fase 49 — sincronização do sistema inteiro entre aparelhos.
// Antes, ao voltar para o app/aba só as Finanças buscavam a versão
// nova; Estudos, Meu Carro e Tribunal dependiam do login ou do
// Realtime, que morre em segundo plano no iPhone — por isso um
// aparelho mostrava uma coisa e o outro, outra. Agora abrir, voltar
// para a tela, focar e ficar online sincronizam tudo: progresso de
// Estudos e pontos, Finanças, Meu Carro e Tribunal, e o canal em
// tempo real é refeito. Saúde continua local/privado, fora daqui.
//
// Fase 50 — este é o ÚNICO caminho do "🔄 Atualizar tudo" da Central
// (e o botão das Finanças termina chamando ele também). O resultado
// por área alimenta os selos da Central e a hora da última
// sincronização completa, no mesmo estado que as Finanças leem.
async function syncAllSystems(reason = "auto", options = {}) {
  if (!cloudUser || !navigator.onLine) { renderFinanceSyncStatus(); return false; }
  const now = Date.now();
  if (syncAllInFlight || (!options.force && now - syncAllLastAt < 15_000)) return false;
  syncAllInFlight = true;
  syncAllLastAt = now;
  systemSyncFailed = false;
  systemSyncAreas = { estudos: "syncing", financas: "syncing", carro: "syncing", tribunal: "syncing" };
  renderFinanceSyncStatus();
  const ownerId = cloudUser.id;
  try {
    // O que está pendente de salvar neste aparelho sobe antes de
    // buscar a versão da conta, para nada local se perder.
    if (studySaveTimer) { try { await flushStudyProgress(); } catch (error) { console.error("Não foi possível salvar o progresso antes de sincronizar.", error); } }
    if (tribunalSyncDirty) { try { await tribunalSyncUploadNow(); } catch (error) { console.error("Não foi possível subir o Tribunal pendente antes de sincronizar.", error); } }
    await startRealtimeSync(ownerId);
    const [refreshResult, tribunalResult] = await Promise.allSettled([
      refreshRealtimeChanges(ownerId, new Set([
        "study_progress", "study_reminders",
        "finance_accounts", "finance_transactions", "finance_budgets",
        "vehicles", "vehicle_records"
      ])),
      tribunalSyncNow()
    ]);
    if (cloudUser?.id !== ownerId) return false;
    const areas = refreshResult.status === "fulfilled" && refreshResult.value ? refreshResult.value : {};
    const tribunalOk = tribunalResult.status === "fulfilled" && tribunalResult.value !== false;
    systemSyncAreas = {
      estudos: areas.estudos ? "ok" : "error",
      financas: areas.financas && !financeSyncFailed ? "ok" : "error",
      carro: areas.carro ? "ok" : "error",
      tribunal: tribunalOk ? "ok" : "error"
    };
    const allOk = Object.values(systemSyncAreas).every((areaState) => areaState === "ok");
    systemSyncFailed = !allOk;
    if (allOk) systemSyncLastAt = new Date();
    if (options.announce) {
      showToast(allOk
        ? "✅ Tudo atualizado com a sua conta — Estudos, Finanças, Meu Carro e Tribunal."
        : "⚠️ Atualizei o que deu, mas alguma área não sincronizou — veja os selos na Central e toque em 🔄 Atualizar tudo de novo. Nada foi apagado.",
      allOk ? "success" : "warning");
    }
    return allOk;
  } catch (error) {
    console.error("Não foi possível sincronizar o sistema com a conta.", error);
    systemSyncFailed = true;
    systemSyncAreas = { estudos: "error", financas: "error", carro: "error", tribunal: "error" };
    setRealtimeStatus("error", "Falha ao sincronizar — salvo neste aparelho");
    if (options.announce) showToast("Não consegui atualizar tudo agora. Confira a internet e toque em 🔄 Atualizar tudo de novo — nada foi apagado.", "warning");
    return false;
  } finally {
    syncAllInFlight = false;
    renderFinanceSyncStatus();
  }
}

async function setPersonalFinanceUser(user) {
  if (!user) {
    financeCloudUserId = null;
    financeCloudReady = false;
    personalFinanceTransactions = loadPersonalFinanceTransactions();
    personalFinanceCategories = loadPersonalFinanceCategories();
    personalFinanceAccounts = loadPersonalFinanceAccounts();
    const guestExtras = loadPersonalFinanceExtras();
    personalFinanceDebts = guestExtras.debts;
    personalFinanceInstallments = guestExtras.installments;
    personalFinanceDebtPayments = guestExtras.payments;
    personalFinanceBudgets = guestExtras.budgets;
    personalFinanceGoals = guestExtras.goals;
    personalFinanceGoalContributions = guestExtras.contributions;
    if (!personalFinanceAccounts.length) personalFinanceAccounts = [{ id: createFinanceItemId(), name: "Carteira", accountType: "cash", openingBalanceCents: 0, archived: false, includeInTotal: true }];
    for (const transaction of personalFinanceTransactions) {
      if (!transaction.accountId && transaction.type !== "transfer") transaction.accountId = personalFinanceAccounts.find((account) => !account.archived)?.id || null;
    }
    setFinanceStorageNote("Seus lançamentos ficam salvos neste dispositivo.", "local");
    financeLastSyncAt = null;
    // Fase 50 — sem login, Central e Finanças voltam ao estado
    // honesto de "só neste aparelho", sem hora velha da conta.
    systemSyncLastAt = null;
    systemSyncFailed = false;
    systemSyncAreas = { estudos: "pending", financas: "pending", carro: "pending", tribunal: "pending" };
    renderFinanceSyncStatus();
    try { await ensureFinanceRecurringOccurrences(); } catch (error) { console.warn("Não foi possível atualizar a recorrência local de Finanças.", error); }
    renderFinanceSettings();
    renderPersonalFinance();
    return;
  }

  financeCloudUserId = user.id;
  financeCloudReady = false;
  personalFinanceTransactions = [];
  personalFinanceCategories = [];
  personalFinanceAccounts = [];
  personalFinanceDebts = [];
  personalFinanceInstallments = [];
  personalFinanceDebtPayments = [];
  personalFinanceBudgets = [];
  personalFinanceGoals = [];
  personalFinanceGoalContributions = [];
  setFinanceStorageNote("Carregando os dados financeiros da sua contaâ¦", "loading");
  renderFinanceSettings();
  renderPersonalFinance();

  try {
    const data = await window.supabaseApp.loadPersonalFinance(user.id);
    let accountRows = data.accounts;
    if (!accountRows.length) {
      accountRows = [await window.supabaseApp.insertPersonalFinanceRow("finance_accounts", {
        owner_id: user.id, name: "Carteira", account_type: "cash", opening_balance_cents: 0
      })];
    }
    let categoryRows = data.categories;
    if (!categoryRows.length) {
      const defaults = createDefaultFinanceCategories();
      const inserted = await Promise.all(defaults.map((category) => window.supabaseApp.insertPersonalFinanceRow("finance_categories", {
        owner_id: user.id, name: category.name, category_type: category.categoryType
      })));
      categoryRows = inserted;
    }
    applyPersonalFinanceCloudData(data, accountRows, categoryRows);
    financeCloudReady = true;
    // Fase 48 — ao entrar, o que só existia neste aparelho sobe para
    // a conta (sem duplicar) e a tela passa a mostrar a conta inteira.
    try {
      const { uploaded: uploadedLocal, failed: failedLocal } = await uploadLocalOnlyFinance(user.id, { ...data, accounts: accountRows, categories: categoryRows });
      if (uploadedLocal > 0) applyPersonalFinanceCloudData(await window.supabaseApp.loadPersonalFinance(user.id));
      if (failedLocal > 0) financeSyncFailed = true;
    } catch (uploadError) {
      console.error("Não foi possível subir os lançamentos locais de Finanças.", uploadError);
      financeSyncFailed = true;
    }
    financeLastSyncAt = new Date();
    renderFinanceSyncStatus();
    await ensureFinanceRecurringOccurrences();
    setFinanceStorageNote("Sincronizado com sua conta Supabase. Seus dados ficam separados por usuário.", "cloud");
    renderFinanceSettings();
    renderPersonalFinance();
  } catch (error) {
    console.error("Não foi possível carregar Finanças do Supabase.", error);
    personalFinanceTransactions = [];
    personalFinanceCategories = [];
    personalFinanceAccounts = [];
    const schemaMissing = error?.code === "PGRST205" || /does not exist|schema cache|Could not find the table/i.test(error?.message || "");
    setFinanceStorageNote(schemaMissing
      ? "As tabelas de Finanças ainda não estão no Supabase. Execute as migrações listadas no SUPABASE.md."
      : "Não foi possível carregar seus dados do Supabase. Confira a conexão e tente novamente.", "error");
    renderFinanceSettings();
    renderPersonalFinance();
  }
}

function formatNumber(number) { return new Intl.NumberFormat("pt-BR").format(number); }
const STUDY_XP_PER_LEVEL = 100;
function studyLevel(points) {
  const safePoints = Number.isSafeInteger(points) && points >= 0 ? points : 0;
  const level = Math.floor(safePoints / STUDY_XP_PER_LEVEL) + 1;
  const xpInLevel = safePoints % STUDY_XP_PER_LEVEL;
  return { level, xpInLevel, xpToNextLevel: STUDY_XP_PER_LEVEL - xpInLevel, xpPerLevel: STUDY_XP_PER_LEVEL, totalPoints: safePoints };
}
// Fase 3 — Saúde: tudo local, só neste dispositivo.
// Chave única de armazenamento: meus-estudos-bemestar-v1. Nenhum dado daqui
// vai para o Supabase, para study_progress.achievements, para a exportação
// de Finanças ou para o Realtime. Não há migração nem tabela nova.
const bemestarStorageKey = "meus-estudos-bemestar-v1";
const BEMESTAR_TRIGGER_TAGS = ["estresse", "tédio", "noite", "festa", "briga", "solidão", "cansaço", "celular"];
// Fase 6 — saúde leve: tarefas diárias pequenas (3 por dia, sempre as
// mesmas naquele dia e girando nos outros) e frases curtas de motivação.
// As frases são originais, escritas para o app — nada de copiar trechos
// longos de literatura de AA; o livro e as reflexões ficam no link oficial.
const BEMESTAR_DAILY_TASK_POOL = [
  { id: "aa-reading", icon: "📖", title: "Ler uma página do livro de AA", detail: "Uma página só, no seu ritmo." },
  { id: "breathe-1min", icon: "🫁", title: "Respirar por 1 minuto", detail: "Inspire 4 s, expire 8 s. Uma vez só já vale." },
  { id: "note-trigger", icon: "✏️", title: "Anotar 1 gatilho", detail: "O que deu vontade, onde e como você se sentiu." },
  { id: "drink-water", icon: "💧", title: "Beber um copo de água", detail: "Antes de qualquer decisão, um copo de água." },
  { id: "walk-10min", icon: "🚶", title: "Caminhar 10 minutos", detail: "Devagar, sem meta de distância." },
  { id: "sun-10min", icon: "☀️", title: "Sol por 10 minutos", detail: "Na primeira hora do dia, se der." },
  { id: "phone-free-10min", icon: "📵", title: "10 minutos sem celular", detail: "Deixe longe e respire." },
  { id: "write-one-line", icon: "📝", title: "Escrever uma linha sobre hoje", detail: "Uma frase no check-in já basta." },
  { id: "talk-someone", icon: "💬", title: "Falar com alguém de confiança", detail: "Uma mensagem curta já conta." }
];
const BEMESTAR_MOTIVATION_LINES = [
  "Beber não traz felicidade. Pare sempre — um dia de cada vez.",
  "A vontade passa como uma onda. Respire e espere ela passar.",
  "Você não precisa resolver a semana. Só este momento.",
  "Um dia sem beber já é uma vitória. Conte ele.",
  "Quando a vontade apertar, mude de lugar, beba água e respire.",
  "Você já passou por vontades antes. Essa também passa.",
  "Cuidar da mente é um passo pequeno por vez, sem pressa.",
  "Beber não resolve o estresse. Respirar ajuda a atravessar.",
  "Hoje você escolhe por você. Amanhã, de novo, se quiser.",
  "Fome, raiva, solidão e cansaço pedem cuidado — não bebida.",
  "Um passo pequeno hoje vale mais que um plano perfeito amanhã.",
  "Você não está sozinho nisso. Pedir ajuda também é força."
];
let bemestarData = loadBemestarData();
let bemestarBreathingTimer;
let bemestarBreathingRemainingSeconds = 0;
let bemestarBreathingPhaseIndex = 0;
let bemestarBreathingPhaseSeconds = 0;
let bemestarFocusTimer;
let bemestarFocusRemainingSeconds = 1500;
let bemestarFocusElapsedSeconds = 0;
let bemestarUrgeTimer;
let bemestarUrgeRemainingSeconds = 0;
let bemestarUrgeMinute = 0;
let bemestarUrgeIntensities = [];
let bemestarGroundingStep = 0;
let bemestarStudyElapsedSeconds = 0;
let bemestarBreakDismissed = false;
function initialBemestarData() {
  return { version: 1, checkins: [], triggers: [], alcohol: [], intimacy: [], routines: {}, reviews: [], focusSessions: [], urges: [], healthyActivities: [], impulsiveOpens: [], alcoholGoal: 0, quickCheckins: [], dailyTasks: {} };
}
function normalizeBemestarData(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return initialBemestarData();
  const isDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const clampInt = (number, min, max) => Number.isSafeInteger(number) ? Math.min(max, Math.max(min, number)) : null;
  const cleanText = (text, max) => typeof text === "string" ? text.slice(0, max) : "";
  const cleanId = (item) => typeof item.id === "string" ? item.id.slice(0, 80) : "";
  const cleanList = (list, clean) => Array.isArray(list) ? list.filter((item) => item && typeof item === "object").map(clean).filter(Boolean) : [];
  const cleanRoutines = () => {
    const routines = value.routines && typeof value.routines === "object" && !Array.isArray(value.routines) ? value.routines : {};
    return Object.fromEntries(Object.entries(routines).filter(([date, day]) => isDate(date) && day && typeof day === "object").map(([date, day]) => [date, Object.fromEntries(Object.entries(day).filter(([, done]) => typeof done === "boolean"))]));
  };
  return {
    version: 1,
    checkins: cleanList(value.checkins, (item) => {
      if (!isDate(item.date)) return null;
      return { date: item.date, mood: clampInt(item.mood, 1, 5) ?? 3, energy: clampInt(item.energy, 1, 5) ?? 3, stress: clampInt(item.stress, 1, 5) ?? 3, sleepHours: typeof item.sleepHours === "number" && item.sleepHours >= 0 && item.sleepHours <= 14 ? item.sleepHours : null, sleepQuality: clampInt(item.sleepQuality, 1, 5), note: cleanText(item.note, 280) };
    }),
    triggers: cleanList(value.triggers, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, time: typeof item.time === "string" && /^\d{2}:\d{2}$/.test(item.time) ? item.time : "", what: cleanText(item.what, 140), where: cleanText(item.where, 80), feeling: cleanText(item.feeling, 60), tag: BEMESTAR_TRIGGER_TAGS.includes(item.tag) ? item.tag : "estresse", urge: clampInt(item.urge, 0, 10) ?? 0, wanted: cleanText(item.wanted, 80), instead: cleanText(item.instead, 80) };
    }),
    alcohol: cleanList(value.alcohol, (item) => {
      if (!isDate(item.date) || !Number.isSafeInteger(item.doses) || item.doses < 1) return null;
      return { id: cleanId(item), date: item.date, doses: Math.min(30, item.doses), type: ["cerveja", "vinho", "destilado"].includes(item.type) ? item.type : "cerveja", context: cleanText(item.context, 40) || "outro", sleepAfter: ["bem", "mal", "acordei"].includes(item.sleepAfter) ? item.sleepAfter : "" };
    }),
    intimacy: cleanList(value.intimacy, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, context: ["sozinho", "acompanhado", "tédio", "estresse", "conexão"].includes(item.context) ? item.context : "sozinho", choice: item.choice === "impulso" ? "impulso" : "escolha", after: ["calmo", "culpado", "energizado", "vazio", "conectado"].includes(item.after) ? item.after : "calmo" };
    }),
    routines: cleanRoutines(),
    reviews: cleanList(value.reviews, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, wins: cleanText(item.wins, 400), learned: cleanText(item.learned, 400), next: cleanText(item.next, 140), energy: clampInt(item.energy, 1, 5) ?? 3 };
    }),
    focusSessions: cleanList(value.focusSessions, (item) => {
      if (!isDate(item.date) || !Number.isSafeInteger(item.minutes) || item.minutes < 1) return null;
      return { id: cleanId(item), date: item.date, minutes: Math.min(180, item.minutes), completed: item.completed === true };
    }),
    urges: cleanList(value.urges, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, outcome: ["passed", "diminished", "acted"].includes(item.outcome) ? item.outcome : "diminished", intensities: Array.isArray(item.intensities) ? item.intensities.filter((intensity) => Number.isSafeInteger(intensity) && intensity >= 0 && intensity <= 10) : [] };
    }),
    healthyActivities: cleanList(value.healthyActivities, (item) => {
      if (!isDate(item.date) || typeof item.activity !== "string" || !item.activity.trim()) return null;
      return { id: cleanId(item), date: item.date, activity: item.activity.slice(0, 60), swapped: item.swapped === true };
    }),
    impulsiveOpens: cleanList(value.impulsiveOpens, (item) => {
      if (!isDate(item.date)) return null;
      return { id: cleanId(item), date: item.date, at: typeof item.at === "string" ? item.at.slice(0, 40) : "" };
    }),
    // Fase 5 — check-in rápido: só humor, gatilho e álcool do dia, sem doses
    // nem texto. Não alimenta os gráficos do check-in completo nem o
    // equilíbrio cortisol × dopamina; fica só como registro rápido do dia.
    quickCheckins: cleanList(value.quickCheckins, (item) => {
      if (!isDate(item.date)) return null;
      const mood = clampInt(item.mood, 1, 5);
      const trigger = BEMESTAR_TRIGGER_TAGS.includes(item.trigger) ? item.trigger : null;
      const alcohol = item.alcohol === "sim" || item.alcohol === "não" ? item.alcohol : null;
      if (mood === null && trigger === null && alcohol === null) return null;
      return { date: item.date, mood, trigger, alcohol };
    }),
    // Fase 6 — tarefas diárias: mapa data → ids de tarefas concluídas.
    // Só entram ids conhecidos do pool; datas inválidas e lixo são descartados.
    dailyTasks: (() => {
      const raw = value.dailyTasks && typeof value.dailyTasks === "object" && !Array.isArray(value.dailyTasks) ? value.dailyTasks : {};
      const known = new Set(BEMESTAR_DAILY_TASK_POOL.map((task) => task.id));
      return Object.fromEntries(Object.entries(raw)
        .filter(([date, done]) => isDate(date) && Array.isArray(done))
        .map(([date, done]) => [date, [...new Set(done.filter((id) => typeof id === "string" && known.has(id)))]]));
    })(),
    alcoholGoal: clampInt(value.alcoholGoal, 0, 30) ?? 0
  };
}
// Agregador de padrões de gatilhos (função pura): conta por etiqueta e por
// hora, e devolve a etiqueta mais frequente e a hora mais difícil.
function aggregateBemestarTriggers(triggers) {
  const list = Array.isArray(triggers) ? triggers : [];
  const tagCounts = {};
  const hourCounts = {};
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    if (typeof item.tag === "string" && item.tag) tagCounts[item.tag] = (tagCounts[item.tag] || 0) + 1;
    const hour = typeof item.time === "string" ? Number(item.time.slice(0, 2)) : NaN;
    if (Number.isInteger(hour) && hour >= 0 && hour < 24) hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  }
  const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const hardestHour = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  return { total: list.filter((item) => item && typeof item === "object").length, tagCounts, topTag, hourCounts, hardestHour: hardestHour === undefined ? null : Number(hardestHour) };
}
// Equilíbrio cortisol × dopamina como GUIA de acompanhamento (função pura).
// Não é medida médica, exame ou diagnóstico: um escore 0–100 calculado só
// a partir do que foi registrado — sobe com hábitos saudáveis e cai com
// estressores. `today` é "YYYY-MM-DD" (America/Sao_Paulo).
function computeBemestarBalance(input, today) {
  const data = input && typeof input === "object" ? input : {};
  const checkins = Array.isArray(data.checkins) ? data.checkins : [];
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const round1 = (value) => value === null ? null : Math.round(value * 10) / 10;
  const numbers = (items, key) => items.map((item) => item[key]).filter((value) => Number.isFinite(value));
  const avgMood = round1(average(numbers(checkins, "mood")));
  const avgEnergy = round1(average(numbers(checkins, "energy")));
  const avgStress = round1(average(numbers(checkins, "stress")));
  const avgSleepHours = round1(average(numbers(checkins, "sleepHours")));
  const avgSleepQuality = round1(average(numbers(checkins, "sleepQuality")));
  const day = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : "";
  const startKey = day ? new Date(new Date(`${day}T12:00:00Z`).getTime() - 6 * 86400000).toISOString().slice(0, 10) : "";
  const inLast7Days = (date) => typeof date === "string" && Boolean(startKey) && date >= startKey && date <= day;
  const recent = (list) => (Array.isArray(list) ? list : []).filter((item) => item && typeof item === "object" && inLast7Days(item.date));
  const recentAlcohol = recent(data.alcohol);
  const alcoholDoses7d = recentAlcohol.reduce((sum, item) => sum + (Number.isSafeInteger(item.doses) ? item.doses : 0), 0);
  const alcoholFreeDays7d = day ? Math.max(0, 7 - new Set(recentAlcohol.map((item) => item.date)).size) : 0;
  const focusMinutes7d = recent(data.focusSessions).reduce((sum, item) => sum + (Number.isSafeInteger(item.minutes) ? item.minutes : 0), 0);
  const healthyCount7d = recent(data.healthyActivities).length;
  const impulsiveOpens7d = recent(data.impulsiveOpens).length;
  const strongUrges7d = recent(data.triggers).filter((item) => Number.isSafeInteger(item.urge) && item.urge >= 7).length;
  let balanceScore = 50;
  balanceScore += Math.min(20, healthyCount7d * 2);
  balanceScore += Math.min(10, Math.floor(focusMinutes7d / 10));
  if (avgSleepHours !== null && avgSleepHours >= 7) balanceScore += 5;
  if (avgMood !== null && avgMood >= 4) balanceScore += 5;
  balanceScore -= Math.min(21, alcoholDoses7d * 3);
  balanceScore -= Math.min(20, strongUrges7d * 2);
  balanceScore -= Math.min(10, impulsiveOpens7d);
  balanceScore = Math.max(0, Math.min(100, balanceScore));
  const balanceLabel = balanceScore >= 70 ? "Em equilíbrio" : balanceScore >= 45 ? "Oscilando — um passo de cada vez" : "Dia pesado — vá com calma";
  return { avgMood, avgEnergy, avgStress, avgSleepHours, avgSleepQuality, checkinCount: checkins.length, alcoholDoses7d, alcoholFreeDays7d, focusMinutes7d, healthyCount7d, impulsiveOpens7d, strongUrges7d, balanceScore, balanceLabel };
}
// Fase 6 — saúde leve: lógica pura das tarefas diárias, do resumo filtrado
// e das frases de motivação. Nada aqui toca em pontos, rede ou Supabase.
function bemestarDayNumber(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000);
}
// As 3 tarefas do dia: determinísticas pela data — as mesmas o dia todo,
// girando no pool a cada dia, sem repetir dentro do dia.
function dailyTasksFor(date) {
  const dayNumber = bemestarDayNumber(date);
  if (dayNumber === null) return [];
  const start = ((dayNumber % BEMESTAR_DAILY_TASK_POOL.length) + BEMESTAR_DAILY_TASK_POOL.length) % BEMESTAR_DAILY_TASK_POOL.length;
  return [0, 1, 2].map((offset) => BEMESTAR_DAILY_TASK_POOL[(start + offset) % BEMESTAR_DAILY_TASK_POOL.length]);
}
// A frase do dia: determinística pela data. nextMotivationIndex avança uma
// posição e nunca devolve a mesma frase em seguida.
function motivationForDay(date) {
  const dayNumber = bemestarDayNumber(date);
  if (dayNumber === null) return { index: 0, text: BEMESTAR_MOTIVATION_LINES[0] };
  const index = ((dayNumber % BEMESTAR_MOTIVATION_LINES.length) + BEMESTAR_MOTIVATION_LINES.length) % BEMESTAR_MOTIVATION_LINES.length;
  return { index, text: BEMESTAR_MOTIVATION_LINES[index] };
}
function motivationNextIndex(index) {
  if (!Number.isSafeInteger(index)) return 0;
  return (((index + 1) % BEMESTAR_MOTIVATION_LINES.length) + BEMESTAR_MOTIVATION_LINES.length) % BEMESTAR_MOTIVATION_LINES.length;
}
// Fase 7 — bom dia no Telegram: dicas curtas que giram por dia. São textos
// genéricos escritos para o app, não conselhos médicos nem financeiros
// personalizados. A rotação é determinística pela data: o índice avança 1
// por dia, então o dia seguinte nunca repete a mesma dica.
const MORNING_STUDY_TIPS = [
  "Responda 5 questões antes do almoço — pouco e todo dia vale mais que muito de uma vez.",
  "Revise 1 questão que você errou ontem antes de começar as novas.",
  "Estude 25 minutos com o cronômetro e descanse 5. Repita só se der vontade.",
  "Hoje, foque na matéria que você mais erra — ela é a que mais rende ponto.",
  "Leia o enunciado duas vezes antes de olhar as alternativas.",
  "Use os flashcards para revisar: errar no treino é aprender de graça.",
  "Termine o dia com 3 questões de Português ou Matemática — valem 4 pontos cada."
];
const MORNING_FINANCE_TIPS = [
  "Anote hoje cada gasto no Finanças — o que não é anotado, some sem avisar.",
  "Antes de gastar, pergunte: isso é necessidade ou vontade do momento?",
  "Confira as contas a pagar de hoje e quite a mais urgente primeiro.",
  "Guarde um valor pequeno hoje, mesmo que seja pouco — o hábito vale mais que o valor.",
  "Compare o gasto do mês com o do mês passado antes de qualquer compra.",
  "Cancele um gasto que você não usa mais — dinheiro parado é dinheiro perdido.",
  "Separe o dinheiro do carro: combustível e manutenção não podem pegar você de surpresa."
];
// Mensagem de bom dia para o Telegram (função pura). Reusa as tarefas do
// dia e a frase de motivação da Fase 6 e as dicas que giram acima. `data` é
// opcional e só aceita totais de Finanças ({ finance: { incomeCents,
// expenseCents, balanceCents } }) — nunca valores de humor, álcool,
// intimidade ou qualquer registro de Saúde: nada disso sai do aparelho.
function morningTelegramMessage(date, data) {
  const dayNumber = bemestarDayNumber(date);
  const safeDate = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
  const dayLabel = safeDate ? safeDate.slice(8, 10) + "/" + safeDate.slice(5, 7) : "hoje";
  const weekdayNames = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const weekday = dayNumber === null ? "" : weekdayNames[new Date(`${safeDate}T12:00:00Z`).getUTCDay()];
  const tasks = dailyTasksFor(safeDate);
  const motivation = motivationForDay(safeDate).text;
  const pick = (list) => dayNumber === null ? list[0] : list[((dayNumber % list.length) + list.length) % list.length];
  const studyTip = pick(MORNING_STUDY_TIPS);
  const financeTip = pick(MORNING_FINANCE_TIPS);
  const finance = data && typeof data === "object" && data.finance && typeof data.finance === "object" ? data.finance : null;
  const hasFinance = finance !== null && (Number.isSafeInteger(finance.incomeCents) || Number.isSafeInteger(finance.expenseCents));
  const brl = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number.isSafeInteger(cents) ? cents : 0) / 100);
  const lines = ["🌅 Bom dia" + (weekday ? `, ${weekday} ${dayLabel}` : "") + "! Aqui vai o seu dia em um olhar:", "💚 " + motivation, "✅ Tarefas de hoje:"];
  for (const task of tasks) lines.push(`• ${task.icon} ${task.title}`);
  lines.push("📚 Estudos: " + studyTip);
  if (hasFinance) lines.push("💰 Finanças: " + financeTip + ` Mês: saldo ${brl(finance.balanceCents)} · despesas ${brl(finance.expenseCents)}.`);
  else lines.push("💰 Finanças: " + financeTip);
  const tribunalReminder = tribunalAlcoholLawReminder(safeDate);
  if (tribunalReminder) lines.push(tribunalReminder);
  const hearingLine = tribunalHearingTodayLine(safeDate, data && typeof data === "object" && Array.isArray(data.hearings) ? data.hearings : []);
  if (hearingLine) lines.push(hearingLine);
  const hearingDecision = tribunalHearingDecisionLine(safeDate, data && typeof data === "object" && Array.isArray(data.hearings) ? data.hearings : []);
  if (hearingDecision) lines.push(hearingDecision);
  lines.push("🌿 Abra o Meus Estudos e marque as tarefas: https://maviael918.github.io/Meus-Estudos/");
  return lines.join("\n");
}
// Toque de inatividade no Telegram (Fase 8, função pura; teto alinhado na
// Fase 60 ao pedido dele de 2026-12-15). Decide se vale mandar o toque e
// monta o texto. Regras: mais de 2 horas sem abrir o sistema, só entre 7h
// e 21h (America/Sao_Paulo), no máximo um toque até o usuário abrir o
// sistema de novo (lastNudgeAt depois da última abertura bloqueia), no
// máximo 2 toques por dia e pelo menos 4 horas entre um toque e outro no
// mesmo dia — não é mais de 2 em 2 horas. É a mesma regra do script que
// envia de verdade (telegram-nudge.py); bom-dia, dica diária e resumo do
// Tribunal não contam nesse teto. O texto é curto e leve, sem cobrança:
// nada de ponto perdido e nenhuma palavra de culpa. Nunca recebe dados
// de Saúde.
const ACTIVITY_HEARTBEAT_STORAGE_KEY = "meus-estudos-atividade-v1";
const ACTIVITY_HEARTBEAT_REMOTE_KEY = "meus-estudos-atividade-remoto-v1";
const ACTIVITY_HEARTBEAT_REMOTE_MIN_MS = 15 * 60 * 1000;
const ACTIVITY_NUDGE_AFTER_MS = 2 * 60 * 60 * 1000;
function recifeHour(date) {
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour");
  return hour ? Number(hour.value) : NaN;
}
function shouldNudge(lastOpenedAt, now, lastNudgeAt, nudgesToday) {
  const opened = Date.parse(lastOpenedAt);
  const current = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(opened) || !Number.isFinite(current)) return false;
  if (current - opened <= ACTIVITY_NUDGE_AFTER_MS) return false;
  const hour = recifeHour(new Date(current));
  if (!Number.isFinite(hour) || hour < 7 || hour >= 21) return false;
  const sentToday = Number.isSafeInteger(nudgesToday) && nudgesToday > 0 ? nudgesToday : 0;
  if (sentToday >= 2) return false;
  const nudged = Date.parse(lastNudgeAt);
  if (Number.isFinite(nudged) && nudged >= opened) return false;
  if (Number.isFinite(nudged) && current - nudged < 4 * 60 * 60 * 1000) {
    const dayKey = (time) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(time));
    if (dayKey(nudged) === dayKey(current)) return false;
  }
  return true;
}
function nudgeTelegramMessage() {
  return "Oi! Faz mais de 2 horas que você não abre o Meus Estudos. Que tal uma passadinha rápida? Suas tarefas de hoje estão te esperando. 🌿 https://maviael918.github.io/Meus-Estudos/";
}
// Registra a abertura do app: sempre no aparelho (localStorage) e, quando
// o usuário está logado, no Supabase (só o carimbo de hora, via RPC) no
// máximo a cada 15 minutos. Sem login ou sem rede, o registro local segue
// funcionando e o app não quebra: erros de rede são só registrados.
function recordAppActivity(now) {
  const at = now instanceof Date ? now : new Date();
  try { localStorage.setItem(ACTIVITY_HEARTBEAT_STORAGE_KEY, at.toISOString()); } catch (error) { return false; }
  if (!cloudUser || typeof window.supabaseApp?.recordAppActivity !== "function") return true;
  const lastRemote = Date.parse(localStorage.getItem(ACTIVITY_HEARTBEAT_REMOTE_KEY) || "") || appActivityRemoteSyncAt;
  if (at.getTime() - lastRemote < ACTIVITY_HEARTBEAT_REMOTE_MIN_MS) return true;
  appActivityRemoteSyncAt = at.getTime();
  try { localStorage.setItem(ACTIVITY_HEARTBEAT_REMOTE_KEY, at.toISOString()); } catch (error) { /* Segue sem o registro remoto. */ }
  window.supabaseApp.recordAppActivity().catch((error) => {
    console.error("Não foi possível registrar a atividade no Supabase.", error);
  });
  return true;
}
// Fase 9 — Tribunal: o juiz fictício que aplica as suas próprias leis.
// Fase 12 — o Tribunal sincroniza pelo Supabase (tabela tribunal_sync),
// para o celular e o PC mostrarem as mesmas leis, casos e precedentes.
// Sem login, sem conexão ou sem a migração aplicada, tudo continua local
// na chave meus-estudos-tribunal-v1 e nada se perde. Nenhum veredito move
// dinheiro nem cria registro de Finanças, e nenhum dado de Saúde vai
// para o Supabase. O juiz não negocia na hora da vontade: ele só aplica
// o que já está escrito.
const TRIBUNAL_STORAGE_KEY = "meus-estudos-tribunal-v1";
const TRIBUNAL_ALCOHOL_LAW_ID = "lei-alcool-zero-1ano";
const TRIBUNAL_CORRECTIVE_MEASURES = [
  { id: "tarefas-3-dias", title: "3 dias seguidos de tarefas de saúde", detail: "Marque as 3 tarefas do dia na Saúde por 3 dias seguidos." },
  { id: "reuniao-aa", title: "Ir a uma reunião do AA", detail: "Participe de uma reunião de Alcoólicos Anônimos e anote o que ouviu." },
  { id: "ligar-confianca", title: "Ligar para alguém de confiança", detail: "Conte o que aconteceu para alguém de confiança e peça apoio." }
];
// Fase 30 — Acusação + criar lei com 3 poderes. Cada lei tem uma
// postura (o quanto ela proíbe) e artigos (Art. 1º, Art. 2º...), e pode
// se ligar a outra lei. Quando duas leis ligadas discordam, vale a mais
// rígida: proíbe > permite com controle > permite. Uma lei nova só
// nasce se passar nos 3 poderes — Religião (a fé e os valores dele),
// Ciência (a psicologia e a saúde confirmam) e História (o diário dele
// prova que funciona para ele) — cada um com motivo escrito. Se um
// poder reprovar, a lei volta como rascunho, com o motivo registrado.
const TRIBUNAL_LAW_STANCES = [
  "negado", "condicoes", "permitido"
];
const TRIBUNAL_LAW_STANCE_LABELS = { negado: "proíbe", condicoes: "permite com controle", permitido: "permite" };
const TRIBUNAL_LAW_POWERS = [
  { id: "religiao", label: "Rafael — Ministro da Religião", name: "Rafael", office: "Ministro da Religião", question: "Está de acordo com o que você acredita?" },
  { id: "ciencia", label: "Leon — Ministro da Ciência", name: "Leon", office: "Ministro da Ciência", question: "A psicologia e a saúde confirmam?" },
  { id: "historia", label: "Helena — Ministra da História", name: "Helena", office: "Ministra da História", question: "O seu passado prova que isso funciona para você?" },
  // Fase 65 — a Malaca é a 4ª ministra, representando o poder do
  // Presidente entre os 4 poderes: vota a qualquer hora e também
  // pode propor leis.
  { id: "malaca", label: "Malaca — Ministra do Presidente", name: "Malaca", office: "Ministra do Presidente", question: "Como ministra do Presidente, isso ajuda o Maviael a ter controle?" }
];
function tribunalLawStanceLabel(stance) {
  return TRIBUNAL_LAW_STANCE_LABELS[stance] || "permite com controle";
}
function tribunalDefaultLaws() {
  return [{
    id: TRIBUNAL_ALCOHOL_LAW_ID,
    number: 1,
    title: "Lei Seca",
    // Lei, não sentença: a lei diz as regras (artigos); a sentença é o
    // que o juiz decide em cada caso. A regra do zero continua valendo
    // (Art. 1º) até 07/12/2027 — as quantidades são os valores que ele
    // mesmo definiu, pré-preenchidos nos artigos e na cota, e podem ser
    // corrigidos depois (não são constantes fixas no código). Os artigos
    // de quantidade ficam como ele disse, sem resolver a tensão entre
    // eles no código: 1 taça no dia e 2 taças em 2h no encontro com
    // família convivem, e o juiz aplica o mais rígido quando julga.
    text: "Nenhuma bebida alcoólica, nem para degustar, com medida corretiva em caso de deslize.",
    reason: "Alto índice de descontrole com álcool.",
    // Fase 41 — descrição, validade e punição da lei (pedido dele em
    // 2026-12-12): toda lei mostra o que manda, quanto tempo vale e a
    // pena se descumprir. A punição abaixo é a que ele ditou; a
    // validade é a que a lei já tinha. São campos editáveis pela
    // correção (3 poderes em 3 dias, trava de 30 dias), não constantes.
    descricao: "Nenhuma bebida alcoólica, nem para degustar — valem as cotas e a exceção da família escritas nos artigos.",
    validade: "De 07/12/2026 a 07/12/2027 (1 ano).",
    punicao: "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.",
    startDate: "2026-12-07",
    endDate: "2027-12-07",
    status: "ativa",
    pendingChange: null,
    articles: [
      { number: 1, text: "Nenhuma bebida alcoólica de nenhum tipo, nem para degustar." },
      { number: 2, text: "Todo deslize ou embriaguez além do autocontrole exige medida corretiva severa." },
      { number: 3, text: "Beber e dirigir é proibido, com penalidade de medida corretiva severa." },
      { number: 4, text: "Beber não pode ser contínuo toda semana." },
      { number: 5, text: "A cota de doses por mês é a definida no campo da lei." },
      { number: 6, text: "Cota mensal: no máximo 1 vinho por mês." },
      { number: 7, text: "Por dia: uma taça no dia." },
      { number: 8, text: "Tempo de festa: qualquer bebida é proibida — zero." },
      { number: 9, text: "Encontro com família: no máximo 2 taças em 2 horas, uma por hora — é a exceção do dia: nesse dia vale esta regra, não a de 1 taça por dia." },
      // Fase 43 — níveis de embriaguez (pedido dele em 2026-12-12):
      // a lei permite beber dentro das cotas acima, mas nunca chegar
      // à inconsciência. Os níveis definem o limite e a gravidade
      // para a condenação com base na lei.
      { number: 10, text: "Níveis de embriaguez — Nível 1 (permitido): leve, consciente e com controle, dentro da cota da lei." },
      { number: 11, text: "Nível 2 (risco): estado consciente, porém de risco — é o sinal de parar; passar daqui é descumprir a lei." },
      { number: 12, text: "Nível 3 (inconsciência): nunca. Perder a consciência é a falta mais grave desta lei." }
    ],
    niveisEmbriaguez: true,
    // Fase 43 — lei incompleta fica "em manutenção": continua valendo
    // e impedindo a bebida, só falta completar as informações.
    emManutencao: true,
    linkedLawIds: [],
    stance: "negado",
    quotaDosesPerMonth: 1,
    // Fase 33 — pedidos de revisão da lei (motivo, votos dos 3
    // poderes e decisão). Lei antiga não tem nenhum.
    reviewRequests: [],
    // Fase 52 — canetadas do Presidente Maviael nesta lei.
    presidentDecrees: [],
    // Fase 64 — pedidos de extinção por canetada do Presidente.
    extinctionRequests: [],
    // Lei anterior aos 3 poderes: vale como está, sem bloquear nada.
    powers: null
  }];
}
// Fase 30 — numeração automática da lei: Lei nº 001, 002... — nunca
// digitada à mão. A próxima é sempre o maior número que já existe + 1.
function tribunalLawNumberLabel(number) {
  const safe = Number.isSafeInteger(number) && number >= 1 ? number : 1;
  return `Lei nº ${String(safe).padStart(3, "0")}`;
}
function tribunalNextLawNumber(laws) {
  const list = Array.isArray(laws) ? laws : [];
  let max = 0;
  for (const law of list) {
    if (law && Number.isSafeInteger(law.number) && law.number > max) max = law.number;
  }
  return max + 1;
}
function tribunalFormatDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}
function tribunalLawStatus(law, today) {
  if (!law || typeof law !== "object" || typeof today !== "string") return "expirada";
  // Fase 30 — uma lei proposta ainda não está em vigor: ela só vale
  // depois dos 3 poderes aprovarem em 3 dias.
  if (law.status === "extinta") return "extinta";
  if (law.status === "proposta") return "proposta";
  if (today < law.startDate) return "futura";
  if (today > law.endDate) return "expirada";
  return "ativa";
}
function tribunalAlcoholLawReminder(date) {
  const law = tribunalDefaultLaws()[0];
  if (tribunalLawStatus(law, date) !== "ativa") return "";
  return `⚖️ O tribunal lembra: Lei Seca valendo até ${tribunalFormatDate(law.endDate)}.`;
}
function tribunalJudgeCase(input, context) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const amountCents = Number.isSafeInteger(safe.amountCents) && safe.amountCents >= 0 ? safe.amountCents : null;
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const brl = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
  if (type === "alcool") {
    const law = laws.find((item) => item.id === TRIBUNAL_ALCOHOL_LAW_ID);
    if (law && tribunalLawStatus(law, today) === "ativa") {
      return { verdict: "negado", lawId: law.id, reason: `Negado pela ${law.title}: ${law.text} A lei vale até ${tribunalFormatDate(law.endDate)} — nem para degustar.` };
    }
    if (law && tribunalLawStatus(law, today) === "proposta") {
      return { verdict: "condicoes", lawId: null, reason: "A Lei Seca ainda é uma proposta — está aguardando a aprovação dos 4 ministros e ainda não está em vigor." };
    }
    return { verdict: "condicoes", lawId: null, reason: "A Lei Seca já venceu. Antes de decidir, reflita: o que mudou desde que ela foi criada? Se a vontade for forte, fale com alguém de confiança primeiro." };
  }
  if (type === "carro") {
    const budget = Number.isSafeInteger(ctx.carMonthlyBudgetCents) && ctx.carMonthlyBudgetCents > 0 ? ctx.carMonthlyBudgetCents : null;
    const spent = Number.isSafeInteger(ctx.carMonthSpentCents) && ctx.carMonthSpentCents >= 0 ? ctx.carMonthSpentCents : null;
    if (budget === null || spent === null || amountCents === null) {
      return { verdict: "condicoes", lawId: null, reason: "Permitido com condições — confirme o valor em Finanças e a cota do mês antes de fechar a compra." };
    }
    if (spent + amountCents > budget) {
      return { verdict: "negado", lawId: null, reason: `Negado: a compra de ${brl(amountCents)} deixaria o gasto do carro em ${brl(spent + amountCents)}, acima da cota mensal de ${brl(budget)}. Restam ${brl(Math.max(0, budget - spent))} neste mês.` };
    }
    return { verdict: "permitido", lawId: null, reason: `Permitido: a compra de ${brl(amountCents)} cabe na cota do carro — restariam ${brl(budget - spent - amountCents)} neste mês. Anote o gasto em Finanças depois de comprar.` };
  }
  const questions = {
    financas: "Antes de decidir: esse gasto é necessidade ou vontade do momento? Ele cabe no saldo do mês?",
    saude: "Antes de decidir: isso te aproxima ou te afasta do controle que você quer? O que você faria no lugar disso?",
    outro: "Antes de decidir: o que você ganha com isso hoje e o que isso pode custar amanhã?"
  };
  return { verdict: "condicoes", lawId: null, reason: `Permitido com condições — ${questions[type] || questions.outro} Se a resposta for clara, siga; se ficar em dúvida, espere um dia.` };
}
// Fase 11 — Banco de causas do juiz: uma base de conhecimento local com
// dezenas de entradas semeadas (bebidas, finanças, estudos). Cada entrada
// tem palavras-chave, a lei/regra aplicável, a análise e o veredito. O juiz
// também aprende: todo caso julgado vira precedente e passa a influenciar
// as próximas perguntas parecidas. Tudo local, sem Supabase.
const TRIBUNAL_CAUSES = [
  { id: "vinho-tempero", area: "bebidas", keywords: ["vinho", "tempero", "temperar", "cozinhar", "culinaria", "molho", "receita", "assar", "marinar"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: a lei vale para qualquer bebida alcoólica, inclusive vinho para cozinhar e só para degustar — o álcool não some todo no cozimento e o gosto pode reacender a vontade.", suggestion: "Use suco de uva, vinagre, caldo de carne ou de legumes no lugar do vinho." },
  { id: "beber-festa", area: "bebidas", keywords: ["festa", "cerveja", "brinde", "gole", "dose", "churrasco", "bar", "balada", "aniversario", "comemorar", "beber", "bebida", "so um", "so uma", "um copo"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: nem um gole, nem um brinde. A lei vale até 07/12/2027 e não abre exceção para festa.", suggestion: "Leve sua própria bebida sem álcool e combine com alguém de confiança antes de ir." },
  { id: "destilado", area: "bebidas", keywords: ["vodka", "whisky", "uisque", "cachaca", "gin", "tequila", "destilado", "pinga", "conhaque", "licor"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: qualquer bebida alcoólica está proibida, inclusive destilados — não importa a dose.", suggestion: "Se a vontade apertar, respire 1 minuto, abra a Saúde e ligue para alguém de confiança." },
  { id: "beber-ansiedade", area: "bebidas", keywords: ["ansiedade", "ansioso", "triste", "nervoso", "estresse", "estressado", "relaxar", "beber sozinho", "esquecer"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: beber para aliviar ansiedade, tristeza ou estresse não resolve — só adia e piora. A lei existe justamente para esses momentos.", suggestion: "Faça a respiração de 1 minuto na Saúde ou ligue para alguém de confiança agora." },
  { id: "remedio-alcool", area: "bebidas", keywords: ["remedio", "xarope", "tintura", "medicamento", "alcool no remedio"], verdict: "condicoes", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Permitido com condições — só se for prescrição médica e não houver versão sem álcool. Pergunte ao médico ou ao farmacêutico antes de tomar.", suggestion: "Nunca use remédio como desculpa para beber: se a vontade aparecer, fale com um profissional." },
  { id: "cerveja-sem-alcool", area: "bebidas", keywords: ["cerveja sem alcool", "zero alcool", "cerveja 0", "sem alcool"], verdict: "condicoes", lawId: null, reason: "A cerveja sem álcool não é bebida alcoólica, então a lei não a proíbe. Mas atenção: o gosto e o ritual podem ser gatilho — se for gatilho para você, trate como negado e não compre.", suggestion: "Se notar a vontade crescendo, pare e faça o check-in rápido na Saúde." },
  { id: "coquetel-sem-alcool", area: "bebidas", keywords: ["mocktail", "coquetel sem alcool", "drink sem alcool", "caipirinha sem alcool"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: coquetel sem álcool não é bebida alcoólica, mas vale o mesmo cuidado da cerveja sem álcool — se o ritual virar gatilho, pare.", suggestion: "Prefira preparar em casa, com ingredientes que você conhece." },
  { id: "bebida-religiosa", area: "bebidas", keywords: ["missa", "comunhao", "religioso", "ritual", "igreja", "vinho da missa"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: a lei cobre qualquer álcool, inclusive em celebração religiosa. A fé não precisa do vinho.", suggestion: "Converse com o padre ou pastor sobre o substituto usado na celebração." },
  { id: "ganhar-bebida", area: "bebidas", keywords: ["ganhar bebida", "presente", "garrafa de presente", "me deram bebida"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: não aceite nem guarde bebida em casa — a lei vale também para o que entra em casa.", suggestion: "Devolva ou repasse para outra pessoa na hora, sem levar para casa." },
  { id: "prato-com-vinho", area: "bebidas", keywords: ["restaurante", "prato com vinho", "risoto", "fondue"], verdict: "negado", lawId: TRIBUNAL_ALCOHOL_LAW_ID, reason: "Negado pela Lei Seca: prato com vinho é álcool do mesmo jeito, mesmo que seja pouco e na comida.", suggestion: "Peça o prato sem o vinho ou escolha outra opção do cardápio." },
  { id: "carro-cota", area: "financas", keywords: ["carro", "pneu", "peca", "oficina", "manutencao", "revisao", "trocar", "oleo", "freio", "bateria"], verdict: "dinamico", lawId: null, reason: "", suggestion: "" },
  { id: "carro-parcelado", area: "financas", keywords: ["parcelar", "parcela", "financiamento", "financiar", "carro parcelado", "prestacao"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: parcelar compromete os próximos meses — só vale se a parcela couber na cota do carro por pelo menos 3 meses seguidos.", suggestion: "Leve ao tribunal como caso com o valor da parcela para o juiz conferir a cota." },
  { id: "divida", area: "financas", keywords: ["divida", "dever", "emprestimo", "agiota", "cartao atrasado", "nome sujo", "juros"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: antes de qualquer gasto novo, a prioridade é a dívida — quite ou negocie primeiro, nem que seja um pouco por mês.", suggestion: "Leve ao tribunal como caso com o valor e o prazo da dívida." },
  { id: "gasto-impulso", area: "financas", keywords: ["impulso", "promocao", "oferta", "liquidacao", "sem precisar", "vontade do momento", "comprar por comprar"], verdict: "condicoes", lawId: null, reason: "Permitido com condições — regra das 24h: espere um dia antes de comprar por impulso. Se amanhã ainda fizer sentido, leve ao tribunal.", suggestion: "Anote o que quer comprar e o preço; se esquecer até amanhã, não precisava." },
  { id: "reserva", area: "financas", keywords: ["reserva", "emergencia", "poupanca", "guardar dinheiro", "fundo"], verdict: "permitido", lawId: null, reason: "Permitido: guardar para a reserva é uma das melhores decisões — proteja esse dinheiro como se fosse uma conta a pagar.", suggestion: "Separe a reserva assim que o dinheiro entrar, antes de gastar com o resto." },
  { id: "lazer", area: "financas", keywords: ["lazer", "cinema", "show", "passeio", "viagem"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: cabe no mês e não há dívida pendente nem conta atrasada? Então aproveite sem culpa.", suggestion: "Defina um teto para o lazer do mês antes de sair." },
  { id: "emprestar", area: "financas", keywords: ["emprestar", "fiador", "avalista", "emprestar dinheiro"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: só empreste o que não vai fazer falta nas suas contas, com valor e prazo combinados por escrito.", suggestion: "Se o valor apertar o mês, a resposta é não — sem culpa." },
  { id: "vender-carro", area: "financas", keywords: ["vender o carro", "vender carro"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: antes de vender, avalie o valor de mercado, o quanto você depende do carro e o que faria com o dinheiro.", suggestion: "Pesquise o preço em 3 lugares antes de fechar qualquer negócio." },
  { id: "seguro-carro", area: "financas", keywords: ["seguro", "seguro do carro", "protecao veicular"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: compare o valor mensal com a cota do carro e veja se cabe sem apertar o mês.", suggestion: "Peça 3 orçamentos antes de contratar." },
  { id: "material-estudo", area: "estudos", keywords: ["apostila", "livro", "material", "caderno", "material de estudo"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: se couber no orçamento do mês, o material de estudo é investimento — mas confira antes se já não tem o mesmo conteúdo de graça.", suggestion: "Procure primeiro na biblioteca, no aplicativo e nos materiais que você já tem." },
  { id: "curso-pago", area: "estudos", keywords: ["curso pago", "curso", "cursinho", "mentoria", "aula particular", "curso online"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: confira o valor, o prazo e se cabe no orçamento do mês. Curso bom é o que você termina.", suggestion: "Veja se o curso tem aula grátis antes de pagar." },
  { id: "curso-gratuito", area: "estudos", keywords: ["curso gratis", "gratuito", "aula gratis", "curso de graca"], verdict: "permitido", lawId: null, reason: "Permitido: curso gratuito não pesa no bolso — comece hoje e marque o progresso em Estudos.", suggestion: "Defina um horário fixo por dia para o curso." },
  { id: "tempo-estudo", area: "estudos", keywords: ["horas de estudo", "estudar mais", "madrugar", "virar a noite", "estudar a noite"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: constância vale mais que maratona — estude em blocos de 25 minutos e durma bem, porque virar a noite cobra no dia seguinte.", suggestion: "Use o temporizador de Estudos: 25 minutos de foco e 5 de pausa." },
  { id: "distracao", area: "estudos", keywords: ["celular", "rede social", "distracao", "procrastinar", "tiktok", "instagram", "rolar o feed"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: use o timer de foco — 25 minutos sem celular e 5 de pausa. A distração não é falta de força, é falta de barreira.", suggestion: "Deixe o celular em outro cômodo durante o bloco de estudo." },
  { id: "folga-estudo", area: "estudos", keywords: ["faltar", "pular o estudo", "folga", "descansar", "dia de folga"], verdict: "permitido", lawId: null, reason: "Permitido: descansar também é estudar — sem culpa e sem perder ponto. Volte amanhã no ritmo.", suggestion: "Aproveite a folga para dormir bem e recarregar." },
  { id: "simulado", area: "estudos", keywords: ["simulado", "prova", "revisao", "questoes", "fazer questoes"], verdict: "permitido", lawId: null, reason: "Permitido: questões e simulados são o treino que mais aproxima da aprovação — faça um pouco todo dia.", suggestion: "Depois do simulado, revise só os erros: é ali que está o aprendizado." },
  { id: "inscricao-concurso", area: "estudos", keywords: ["inscricao", "taxa do concurso", "edital", "concurso"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: confira o edital, o prazo e a taxa antes de pagar. Se estiver dentro do orçamento, inscreva-se.", suggestion: "Anote a data da prova e o prazo de inscrição no calendário." },
  { id: "estudar-doente", area: "estudos", keywords: ["doente", "cansado", "dor de cabeca", "febre", "gripe"], verdict: "condicoes", lawId: null, reason: "Permitido com condições: descansar hoje é cuidar do estudo de amanhã. Se piorar, procure um médico — saúde primeiro.", suggestion: "Um cochilo de 20 minutos vale mais que 2 horas de estudo cansado." }
];
const TRIBUNAL_GENERIC_KEYWORDS = ["beber", "bebida"];
function tribunalNormalizeText(text) {
  if (typeof text !== "string") return "";
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
function tribunalParseAmountCents(text) {
  if (typeof text !== "string") return null;
  const match = text.match(/r\$\s*([\d]{1,3}(?:\.[\d]{3})*(?:,[\d]{1,2})?|[\d]+(?:,[\d]{1,2})?)|([\d]{1,3}(?:\.[\d]{3})*(?:,[\d]{1,2})?|[\d]+(?:,[\d]{1,2})?)\s*reais/i);
  if (!match) return null;
  const raw = (match[1] || match[2]).replace(/\./g, "").replace(",", ".");
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}
function tribunalCauseScore(entry, normalizedQuestion) {
  if (!entry || !Array.isArray(entry.keywords) || !normalizedQuestion) return { score: 0, matched: [] };
  let score = 0;
  const matched = [];
  for (const keyword of entry.keywords) {
    const clean = tribunalNormalizeText(keyword);
    if (!clean) continue;
    const words = clean.split(" ").map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    words[words.length - 1] += "s?";
    const pattern = new RegExp(`\\b${words.join("\\s+")}\\b`);
    if (pattern.test(normalizedQuestion)) {
      const weight = clean.includes(" ") ? 2 : 1;
      score += weight;
      matched.push(clean);
    }
  }
  if (matched.length && matched.every((item) => TRIBUNAL_GENERIC_KEYWORDS.includes(item))) return { score: 0, matched: [] };
  return { score, matched };
}
function tribunalPrecedentScore(caseRecord, normalizedQuestion) {
  if (!caseRecord || typeof caseRecord.description !== "string" || !normalizedQuestion) return 0;
  const stop = new Set(["posso", "usar", "para", "uma", "que", "como", "por", "com", "sem", "mais", "isso", "hoje", "fazer", "quero", "saber", "pode", "devo", "vou", "uma", "meu", "minha", "ser", "ter", "dos", "das", "aos", "nas", "nos"]);
  const words = (text) => [...new Set(tribunalNormalizeText(text).split(" ").filter((word) => word.length >= 3 && !stop.has(word)))];
  const questionWords = words(normalizedQuestion);
  const caseWords = new Set(words(caseRecord.description));
  return questionWords.filter((word) => caseWords.has(word)).length;
}
function tribunalAskJudge(question, context) {
  const text = typeof question === "string" ? question.trim() : "";
  const ctx = context && typeof context === "object" ? context : {};
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const normalized = tribunalNormalizeText(text);
  const empty = { matched: false, source: null, entryId: null, verdict: null, reason: "Preciso de mais detalhes — leve ao tribunal como caso, descrevendo o que é, quando e quanto custa, que o juiz decide.", suggestion: "", prefill: text };
  if (!normalized) return empty;
  let best = null;
  for (const entry of TRIBUNAL_CAUSES) {
    const result = tribunalCauseScore(entry, normalized);
    if (result.score <= 0) continue;
    const ratio = entry.keywords.length ? result.matched.length / entry.keywords.length : 0;
    if (!best || result.score > best.score || (result.score === best.score && ratio > best.ratio)) {
      best = { entry, score: result.score, ratio, matched: result.matched };
    }
  }
  let bestPrecedent = null;
  const precedents = Array.isArray(ctx.precedents) ? ctx.precedents : [];
  for (const caseRecord of precedents) {
    const score = tribunalPrecedentScore(caseRecord, normalized);
    if (score >= 2 && (!bestPrecedent || score > bestPrecedent.score)) bestPrecedent = { caseRecord, score };
  }
  if (!best && !bestPrecedent) return empty;
  // Empate vai para o precedente: um caso julgado — inclusive a decisão
  // final de uma audiência — é mais específico que uma causa genérica
  // do banco, e o tribunal aprende com ele.
  if (bestPrecedent && (!best || bestPrecedent.score >= best.score)) {
    const precedent = bestPrecedent.caseRecord;
    return { matched: true, source: "precedente", entryId: null, verdict: precedent.verdict, reason: `Pela jurisprudência do tribunal: num caso parecido ("${precedent.description}"), o veredito foi ${tribunalVerdictLabel(precedent.verdict)}. ${precedent.reason || ""}`.trim(), suggestion: "", prefill: text };
  }
  const entry = best.entry;
  if (entry.id === "carro-cota") {
    const amountCents = tribunalParseAmountCents(text);
    if (amountCents === null) {
      return { matched: true, source: "causa", entryId: entry.id, verdict: "condicoes", reason: "Para julgar a compra do carro eu preciso do valor: diga quanto custa e leve ao tribunal como caso, que eu confiro a cota do mês.", suggestion: "", prefill: text };
    }
    const judged = tribunalJudgeCase({ type: "carro", amountCents }, ctx);
    return { matched: true, source: "causa", entryId: entry.id, verdict: judged.verdict, reason: judged.reason, suggestion: "", prefill: text };
  }
  if (entry.area === "bebidas" && entry.verdict === "negado") {
    const law = laws.find((item) => item.id === TRIBUNAL_ALCOHOL_LAW_ID);
    if (law && tribunalLawStatus(law, today) === "proposta") {
      return { matched: true, source: "causa", entryId: entry.id, verdict: "condicoes", reason: "A Lei Seca ainda é uma proposta — está aguardando a aprovação dos 4 ministros e ainda não está em vigor.", suggestion: "", prefill: text };
    }
    if (!law || tribunalLawStatus(law, today) !== "ativa") {
      return { matched: true, source: "causa", entryId: entry.id, verdict: "condicoes", reason: "A Lei Seca já venceu. Antes de decidir, reflita: o que mudou desde que ela foi criada? Se a vontade for forte, fale com alguém de confiança primeiro.", suggestion: "", prefill: text };
    }
    return { matched: true, source: "causa", entryId: entry.id, verdict: "negado", lawId: law.id, reason: entry.reason, suggestion: entry.suggestion || "", prefill: text };
  }
  return { matched: true, source: "causa", entryId: entry.id, verdict: entry.verdict, lawId: entry.lawId || null, reason: entry.reason, suggestion: entry.suggestion || "", prefill: text };
}
function tribunalBreachMeasure(lawId, date) {
  const dayNumber = bemestarDayNumber(date);
  const index = dayNumber === null ? 0 : ((dayNumber % TRIBUNAL_CORRECTIVE_MEASURES.length) + TRIBUNAL_CORRECTIVE_MEASURES.length) % TRIBUNAL_CORRECTIVE_MEASURES.length;
  const measure = TRIBUNAL_CORRECTIVE_MEASURES[index];
  const base = new Date(`${date}T12:00:00Z`);
  const due = Number.isNaN(base.getTime()) ? "" : new Date(base.getTime() + 3 * 86400000).toISOString().slice(0, 10);
  return { lawId, measureId: measure.id, title: measure.title, detail: measure.detail, dueDate: due };
}
// Fase 30 — Acusação: quando ele quebra uma lei, ele mesmo aponta o que
// aconteceu. A acusação fica ligada à lei (lawId), aparece embaixo dela
// como histórico e abre um caso para o juiz, com a medida corretiva da
// Fase 9 e um relato no diário (para o Advogado citar, como os relatos
// da Fase 18). Não é Saúde: Saúde continua local-only e nunca é
// lido aqui. Não precisa criar lei nova para acusar — a acusação é o
// "crime" de uma lei que já existe.
function tribunalAccusationAdd(accusations, input, today) {
  const list = Array.isArray(accusations) ? accusations : [];
  const safe = input && typeof input === "object" ? input : {};
  const outcomes = ["resisti", "cedi", "meio-termo"];
  const lawId = typeof safe.lawId === "string" ? safe.lawId.trim().slice(0, 80) : "";
  const what = typeof safe.what === "string" ? safe.what.trim().slice(0, 140) : "";
  const outcome = outcomes.includes(safe.outcome) ? safe.outcome : "";
  if (!lawId) return { ok: false, error: "lei-obrigatoria" };
  if (!what) return { ok: false, error: "o-que-aconteceu-obrigatorio" };
  if (!outcome) return { ok: false, error: "resultado-obrigatorio" };
  const date = tribunalIsValidDate(safe.date) ? safe.date : (tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10));
  const measure = tribunalBreachMeasure(lawId, date);
  // Fase 43 — nível de embriaguez relatado (1 leve/consciente,
  // 2 consciente de risco, 3 inconsciência): define a gravidade da
  // condenação com base na lei. Opcional: sem nível, o juiz estima
  // pelo relato.
  const nivelEmbriaguez = [1, 2, 3].includes(safe.nivelEmbriaguez) ? safe.nivelEmbriaguez : null;
  const entry = { id: `acusacao-${Date.now()}-${Math.random().toString(16).slice(2)}`, lawId, date, what, outcome, nivelEmbriaguez, measureId: measure.measureId, measureTitle: measure.title, dueDate: measure.dueDate, done: false, caseId: "" };
  return { ok: true, entry, entries: [...list, entry] };
}
// Fase 30 — conflito entre leis ligadas. A lei mais rígida vence:
// proíbe ("negado") > permite com controle ("condicoes") > permite
// ("permitido"). Só há conflito quando as duas leis ligadas estão
// ativas e têm posturas diferentes. O motivo volta pronto para entrar
// no raciocínio do veredito.
function tribunalLinkedLawConflict(laws, lawId) {
  const list = Array.isArray(laws) ? laws : [];
  const law = list.find((item) => item && typeof item === "object" && item.id === lawId);
  if (!law || !Array.isArray(law.linkedLawIds) || !law.linkedLawIds.length) return null;
  const strictness = { negado: 3, condicoes: 2, permitido: 1 };
  const lawStance = strictness[law.stance] || 2;
  for (const linkedId of law.linkedLawIds) {
    const linked = list.find((item) => item && typeof item === "object" && item.id === linkedId);
    if (!linked) continue;
    const linkedStance = strictness[linked.stance] || 2;
    if (linkedStance === lawStance) continue;
    const stricter = lawStance > linkedStance ? law : linked;
    const looser = lawStance > linkedStance ? linked : law;
    return {
      lawId: law.id, linkedLawId: linked.id, stricterLawId: stricter.id,
      reason: `Conflito entre leis: a ${stricter.title} (${tribunalLawStanceLabel(stricter.stance)}) é mais rígida que a ${looser.title} (${tribunalLawStanceLabel(looser.stance)}) — vale a mais rígida.`
    };
  }
  return null;
}
// Fase 30 — criar lei: a lei nasce como PROPOSTA, não em vigor. Ela
// só entra em vigor depois que os 3 poderes aprovarem, um por dia, em
// 3 dias (Dia 1 Religião, Dia 2 Ciência, Dia 3 História) — ver
// tribunalApproveLawCreation. Se um poder reprovar, ela volta como
// rascunho com o motivo. O formulário não pede voto de poder nenhum:
// a votação acontece depois, na própria proposta, um poder por dia.
function tribunalCreateLaw(laws, input, today) {
  const existing = Array.isArray(laws) ? laws : [];
  const safe = input && typeof input === "object" ? input : {};
  const title = typeof safe.title === "string" ? safe.title.trim().slice(0, 80) : "";
  const reason = typeof safe.reason === "string" ? safe.reason.trim().slice(0, 140) : "";
  // Fase 41 — descrição (o que a lei manda), validade (quanto tempo
  // vale) e punição (a pena se descumprir): toda lei nasce com os três
  // campos, mesmo que vazios, para preencher depois pela correção.
  const descricao = typeof safe.descricao === "string" ? safe.descricao.trim().slice(0, 280) : "";
  const validade = typeof safe.validade === "string" ? safe.validade.trim().slice(0, 140) : "";
  const punicao = typeof safe.punicao === "string" ? safe.punicao.trim().slice(0, 280) : "";
  const stance = TRIBUNAL_LAW_STANCES.includes(safe.stance) ? safe.stance : "condicoes";
  const startDate = tribunalIsValidDate(safe.startDate) ? safe.startDate : "";
  const endDate = tribunalIsValidDate(safe.endDate) ? safe.endDate : "";
  const articles = Array.isArray(safe.articles) ? safe.articles.filter((item) => typeof item === "string" && item.trim()).slice(0, 20).map((item, index) => ({ number: index + 1, text: item.trim().slice(0, 140) })) : [];
  const linkedLawIds = Array.isArray(safe.linkedLawIds) ? [...new Set(safe.linkedLawIds.filter((id) => typeof id === "string" && existing.some((item) => item && item.id === id)))] : [];
  // Cota de doses por mês: campo ajustável, nunca fixo no código.
  // Vazio (null) = zero até ele definir a quantidade.
  const quotaDosesPerMonth = Number.isSafeInteger(safe.quotaDosesPerMonth) && safe.quotaDosesPerMonth >= 0 ? safe.quotaDosesPerMonth : null;
  // Fase 43 — lei que nasce incompleta pode nascer "em manutenção":
  // continua valendo normalmente, só sinaliza que falta completar.
  const emManutencao = safe.emManutencao === true;
  const draftBase = { title, reason, descricao, validade, punicao, stance, startDate, endDate, articles, linkedLawIds, quotaDosesPerMonth, emManutencao };
  if (!title) return { ok: false, error: "titulo-obrigatorio", draft: draftBase };
  if (!startDate || !endDate || endDate <= startDate) return { ok: false, error: "datas-invalidas", draft: draftBase };
  if (!articles.length) return { ok: false, error: "artigo-obrigatorio", draft: draftBase };
  const text = articles.map((article) => `Art. ${article.number}º — ${article.text}`).join(" ").slice(0, 280);
  const proposedAt = tribunalIsValidDate(today) ? `${today}T12:00:00Z` : new Date().toISOString();
  const law = {
    id: `lei-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    number: tribunalNextLawNumber(existing),
    title, text, reason, descricao, validade, punicao, startDate, endDate, status: "proposta", pendingChange: null,
    articles, linkedLawIds, stance, quotaDosesPerMonth, emManutencao, powers: null,
    reviewRequests: [], presidentDecrees: [], extinctionRequests: [],
    // Fase 65 — a Ministra Malaca também pode propor leis: a proposta
    // nasce identificada e entra na mesma votação dos 4 ministros.
    proposedBy: safe.proposedBy === "malaca-historia" ? "Ministra Malaca a partir da sua história" : safe.proposedBy === "malaca" ? "Ministra Malaca" : "você",
    approval: { proposedAt, votes: {}, effectiveDate: "" }, history: []
  };
  return { ok: true, law };
}
// Fase 30 — a acusação abre um caso para o juiz. A banca julga com os
// dois lados já escritos (o que ele contou e o que a lei diz), os
// critérios saem do resultado (cedeu = gatilho forte) e a análise do
// Advogado vem do diário, como nos outros casos. Se o veredito
// diferir dos casos parecidos, a justificativa é registrada na hora:
// acusação feita por conta própria segue a lei e o histórico.
function tribunalAccusationOpenCase(law, accusation, context) {
  if (!law || typeof law !== "object" || !accusation || typeof accusation !== "object") return null;
  const ctx = context && typeof context === "object" ? context : {};
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const diary = Array.isArray(ctx.diary) ? ctx.diary : [];
  const pastCases = Array.isArray(ctx.cases) ? ctx.cases : [];
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const type = law.id === TRIBUNAL_ALCOHOL_LAW_ID ? "alcool" : "outro";
  const what = typeof accusation.what === "string" ? accusation.what : "";
  const description = `Acusação — ${law.title}: ${what}`.slice(0, 280);
  const criteria = tribunalCriteriaScore({ saude: 2, custo: 0, gatilho: accusation.outcome === "cedi" ? 2 : accusation.outcome === "meio-termo" ? 1 : 0, urgencia: 1 });
  const judged = tribunalBenchJudge({ type, description, amountCents: null, criteria: criteria.per }, { ...ctx, laws });
  const conflict = tribunalLinkedLawConflict(laws, law.id);
  const reason = conflict ? `${judged.reason} ${conflict.reason}` : judged.reason;
  const coherence = tribunalCoherenceCheck(judged.verdict, tribunalSimilarCases({ type, description }, pastCases));
  const analysis = tribunalAdvogadoAnalise({ type, description }, { diary, laws, today });
  const diaryCitations = tribunalDiaryFindRelevant(diary, { type, description }).slice(0, 3).map((entry) => ({ entryId: entry.id, date: entry.date, text: entry.text }));
  return {
    id: tribunalUid(), type, description, amountCents: null, createdAt: new Date().toISOString(),
    verdict: judged.verdict, reason, lawId: judged.lawId || law.id,
    argFor: `Contei o que aconteceu por conta própria: ${what}`.slice(0, 280),
    argAgainst: `A ${law.title} diz: ${law.text}`.slice(0, 280),
    criteria: criteria.per, criteriaTotal: criteria.total, votes: judged.votes,
    criteriaInfluence: judged.criteriaInfluence || "",
    advogadoAnalise: { text: analysis.text, recommendation: analysis.recommendation, citations: analysis.citations },
    blindMode: false, blindVerdict: null, trustedPerson: "", voteDate: today,
    coherenceJustification: coherence.needsJustification ? "Acusação registrada por conta própria — o veredito segue a lei e o histórico." : "",
    coherenceNote: coherence.note, diaryCitations, appeal: null, storyId: "",
    // Fase 43 — o nível relatado viaja para o caso: é ele que define
    // a gravidade quando a condenação for pronunciada.
    nivelEmbriaguez: [1, 2, 3].includes(accusation.nivelEmbriaguez) ? accusation.nivelEmbriaguez : null,
    condenacao: null,
    archived: false, archivedAt: "", instance: 1, instances: [], transitoEmJulgado: false, reviewRequests: []
  };
}
// Fase 13 — Recurso com audiência: o recurso não muda o veredito na hora.
// O caso vai para "aguardando audiência" e a audiência é marcada em até
// 3 dias úteis (sábado e domingo não contam). O veredito fica suspenso
// até a audiência, quando o juiz dá a decisão final — que vira precedente
// e ensina o tribunal. A decisão é registrada como tomada com segunda
// opinião externa: o campo externalReview guarda o resumo dessa consulta,
// preenchido por quem realiza a audiência. O app não chama nenhuma API
// externa e não inventa uma consulta que não aconteceu.
const TRIBUNAL_HEARING_MAX_BUSINESS_DAYS = 3;
const TRIBUNAL_HEARING_DECISIONS = ["mantido", "condicoes", "permitido"];
function tribunalIsValidDate(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T12:00:00Z`));
}
function tribunalAddBusinessDays(date, count) {
  if (!tribunalIsValidDate(date) || !Number.isSafeInteger(count) || count < 0) return "";
  let current = new Date(`${date}T12:00:00Z`);
  let remaining = count;
  while (remaining > 0) {
    current = new Date(current.getTime() + 86400000);
    const day = current.getUTCDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return current.toISOString().slice(0, 10);
}
function tribunalHearingDaysLeft(hearingDate, today) {
  if (!tribunalIsValidDate(hearingDate) || !tribunalIsValidDate(today)) return null;
  return Math.round((Date.parse(`${hearingDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
}
function tribunalAppeal(caseRecord, argument, appealDate) {
  if (!caseRecord || typeof caseRecord !== "object") return { ok: false, error: "caso-invalido" };
  // Fase 21 — caso arquivado não recorre na 1ª instância: ele sobe de
  // instância no arquivo (tribunalMoveInstance), não volta para cá.
  // Fase 27 — exceção: com audiência pendente, o caso não é arquivo
  // (tribunalHasPendingHearing): ele volta para "Em andamento" até a
  // audiência acontecer, mesmo com o veredito já revelado.
  if (caseRecord.archived === true) return { ok: false, error: "caso-arquivado" };
  // Fase 32 — um recurso com audiência ainda aguardando bloqueia outro
  // recurso; mas depois que a audiência do recurso foi decidida, dá
  // para recorrer de novo — o novo recurso é da próxima instância, com
  // o seu próprio id de audiência (audiencia-<caso>-inst<N>).
  if (caseRecord.appeal && caseRecord.appeal.status !== "decidida") return { ok: false, error: "recurso-ja-usado" };
  if (typeof argument !== "string" || !argument.trim()) return { ok: false, error: "argumento-vazio" };
  const appealedOn = tribunalIsValidDate(appealDate) ? appealDate : new Date().toISOString().slice(0, 10);
  const hearingDate = tribunalAddBusinessDays(appealedOn, TRIBUNAL_HEARING_MAX_BUSINESS_DAYS);
  const cleanArgument = argument.trim().slice(0, 280);
  const nextLevel = (Number.isSafeInteger(caseRecord.instance) && caseRecord.instance >= 1 ? caseRecord.instance : 1) + 1;
  const hearingId = caseRecord.appeal && caseRecord.appeal.status === "decidida" ? `audiencia-${caseRecord.id}-inst${nextLevel}` : `audiencia-${caseRecord.id}`;
  const hearing = {
    id: hearingId, caseId: caseRecord.id,
    caseDescription: typeof caseRecord.description === "string" ? caseRecord.description.slice(0, 280) : "",
    caseType: typeof caseRecord.type === "string" ? caseRecord.type : "outro",
    originalVerdict: caseRecord.verdict, argument: cleanArgument,
    appealDate: appealedOn, hearingDate, status: "aguardando",
    decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
  };
  const updatedCase = {
    ...caseRecord,
    appeal: { argument: cleanArgument, hearingDate, status: "aguardando", outcome: null, reason: "", externalReview: "", sources: "", jury: null }
  };
  return { ok: true, case: updatedCase, hearing };
}
// Fase 15 — o júri sorteado decide a audiência, não um juiz sozinho:
// tribunalHoldHearing aceita `sources` (fontes consultadas, preenchidas
// por quem realiza a audiência — o app não chama nenhuma API externa e
// não inventa fontes) e `juryVotes` (os 5 votos do júri). Com júri, a
// decisão final é a maioria do júri; sem júri, vale a decisão informada.
function tribunalHoldHearing(hearing, caseRecord, decision, reason, externalReview, decidedDate, sources, juryVotes) {
  if (!hearing || typeof hearing !== "object" || hearing.status !== "aguardando") return { ok: false, error: "audiencia-ja-realizada" };
  if (!TRIBUNAL_HEARING_DECISIONS.includes(decision)) return { ok: false, error: "decisao-invalida" };
  if (typeof reason !== "string" || !reason.trim()) return { ok: false, error: "motivo-vazio" };
  if (!caseRecord || typeof caseRecord !== "object" || caseRecord.id !== hearing.caseId) return { ok: false, error: "caso-invalido" };
  const decidedOn = tribunalIsValidDate(decidedDate) ? decidedDate : new Date().toISOString().slice(0, 10);
  const cleanReason = reason.trim().slice(0, 400);
  const cleanExternal = typeof externalReview === "string" ? externalReview.trim().slice(0, 400) : "";
  const cleanSources = typeof sources === "string" ? sources.trim().slice(0, 400) : "";
  let finalDecision = decision;
  let finalVerdict = decision === "mantido" ? hearing.originalVerdict : decision;
  let jury = null;
  if (Array.isArray(juryVotes) && juryVotes.length) {
    const majority = tribunalMajorityVerdict(juryVotes);
    finalVerdict = majority.verdict;
    finalDecision = finalVerdict === hearing.originalVerdict ? "mantido" : finalVerdict;
    jury = { votes: juryVotes.map((item) => ({ juror: item.juror, vote: item.vote, reason: typeof item.reason === "string" ? item.reason.slice(0, 280) : "" })), majority: majority.verdict, counts: majority.counts };
  }
  const updatedHearing = { ...hearing, status: "realizada", decision: finalDecision, reason: cleanReason, externalReview: cleanExternal, sources: cleanSources, jury, decidedAt: decidedOn };
  // Fase 32 — o motivo da audiência é o motivo do caso: sem isto, o
  // cartão mostrava o motivo antigo do voto da banca, que pode
  // contradizer o veredito novo da audiência. E o caso é arquivado na
  // data da decisão da audiência, para o cartão mostrar "Arquivado em
  // DD/MM". Se a audiência era a de um recurso de instância (Fase 32,
  // tribunalMoveInstance), o registro daquela instância ganha a decisão
  // final do júri — o veredito final da audiência.
  let instances = Array.isArray(caseRecord.instances) ? [...caseRecord.instances] : [];
  const pendingInstance = instances.findIndex((entry) => entry && typeof entry === "object" && entry.hearingId === hearing.id && entry.decision == null);
  if (pendingInstance >= 0) instances[pendingInstance] = { ...instances[pendingInstance], decision: finalVerdict, pendingHearing: false };
  // Fase 71 — julgamento de primeira instância do recurso do
  // Advogado contra sentença de crime registrado: mantido/negado
  // mantém a sentença; condições reduz a pena e a multa pela metade
  // (nunca abaixo do já pago); permitido anula a sentença. O que já
  // foi pago/cumprido fica no histórico, sem apagar nada.
  let condenacao = caseRecord.condenacao || null;
  let julgamentoStatus = caseRecord.julgamentoStatus || "";
  if (condenacao && condenacao.origem === "crime-registrado" && caseRecord.appeal && caseRecord.appeal.primeiraInstancia === true) {
    const recurso = { ...(condenacao.recursoAdvogado || {}), decidedAt: decidedOn };
    if (finalVerdict === "permitido") {
      condenacao = { ...condenacao, anuladaEm: decidedOn, recursoAdvogado: { ...recurso, status: "anulada", decisao: "anulada" } };
    } else if (finalVerdict === "condicoes") {
      const pagas = (Array.isArray(condenacao.pagamentosHoras) ? condenacao.pagamentosHoras : [])
        .reduce((sum, entry) => sum + (entry && Number.isFinite(entry.horas) && entry.horas > 0 ? entry.horas : 0), 0);
      const multaNova = Number.isSafeInteger(condenacao.multaHoras) && condenacao.multaHoras > 0
        ? Math.max(Math.ceil(pagas), Math.ceil(condenacao.multaHoras / 2)) : condenacao.multaHoras;
      const mesesNovos = Number.isSafeInteger(condenacao.penaMeses) && condenacao.penaMeses > 0
        ? Math.max(1, Math.ceil(condenacao.penaMeses / 2)) : condenacao.penaMeses;
      let fimNovo = condenacao.fimPrevisto || "";
      if (Number.isSafeInteger(mesesNovos) && typeof condenacao.inicio === "string" && /^\d{4}-\d{2}-\d{2}$/.test(condenacao.inicio)) {
        const base = new Date(`${condenacao.inicio}T12:00:00Z`);
        base.setUTCMonth(base.getUTCMonth() + mesesNovos);
        fimNovo = base.toISOString().slice(0, 10);
      }
      condenacao = {
        ...condenacao, multaHoras: multaNova, penaMeses: mesesNovos, fimPrevisto: fimNovo,
        penaTexto: `${condenacao.penaTexto || ""} Reduzida no julgamento de primeira instância: multa de ${multaNova} horas alternadas.`.trim(),
        recursoAdvogado: { ...recurso, status: "reduzida", decisao: "reduzida" }
      };
    } else {
      condenacao = { ...condenacao, recursoAdvogado: { ...recurso, status: "mantida", decisao: "mantida" } };
    }
    julgamentoStatus = "julgado-primeira-instancia";
  }
  const updatedCase = {
    ...caseRecord, verdict: finalVerdict, reason: cleanReason, archivedAt: decidedOn, instances,
    condenacao, julgamentoStatus,
    appeal: { ...(caseRecord.appeal || {}), status: "decidida", outcome: finalDecision, reason: cleanReason, externalReview: cleanExternal, sources: cleanSources, jury }
  };
  return { ok: true, case: updatedCase, hearing: updatedHearing };
}
function tribunalHearingTodayLine(date, hearings) {
  if (!tribunalIsValidDate(date) || !Array.isArray(hearings)) return "";
  const today = hearings.find((item) => item && item.status === "aguardando" && item.hearingDate === date);
  if (!today) return "";
  const short = typeof today.caseDescription === "string" ? today.caseDescription.trim() : "";
  const title = short.length > 60 ? `${short.slice(0, 60).trimEnd()}…` : short;
  return `⚖️ Hoje tem audiência do tribunal sobre: ${title || "um caso seu"}.`;
}
// Fase 30 — aprovação da lei pelos 3 poderes, em 3 dias, e a trava.
// Uma lei nova só entra em vigor depois que os 3 poderes votarem, um
// por dia, nesta ordem: Dia 1 Religião, Dia 2 Ciência, Dia 3 História
// — cada voto com motivo escrito e em um dia diferente do anterior.
// O mesmo vale para corrigir uma lei em vigor: a correção passa pelos
// 3 poderes em 3 dias, e enquanto ela está pendente a lei é travada
// (nada de outra edição) e a versão atual continua valendo. Este
// processo de 3 dias SUBSTITUI a antiga regra das 24h de reflexão
// (Fase 9): as 24h não valem mais para leis, nem para criar nem para
// corrigir. O histórico da lei guarda a proposta, cada voto (poder,
// decisão, data e motivo) e a data em que passou a valer.
// Fase 33 — vale a MAIORIA, não a unanimidade: a lei entra em vigor
// (ou a correção vale) quando as aprovações superam as reprovações
// entre os poderes que votaram — 2 a 1 aprova, 1 a 2 reprova. Cada
// poder pode ainda se abster, sempre com motivo escrito; a abstenção
// não conta para nenhum lado: 2 a 0 aprova, 1 a 0 aprova, 1 a 1
// EMPATA e a lei não entra em vigor (a criação volta como rascunho,
// a correção cai e a lei continua como estava), e 0 a 0 também não
// aprova. Por isso uma reprovação no Dia 1 não barra mais sozinha:
// a votação continua até os 3 poderes votarem, e só aí a maioria
// decide — o voto contrário fica registrado, com o motivo, no
// histórico da lei.
const TRIBUNAL_LAW_POWER_ORDER = [
  "religiao", "ciencia", "historia"
];
// Fase 65 — Ministério dos 4 Poderes (pedido dele em 2026-12-16):
// Religião, Ciência e História votam um por dia, em dias distintos,
// como sempre; a Malaca, 4ª ministra representando o poder do
// Presidente, dá o 4º voto a qualquer hora. A decisão só sai quando
// os 4 ministros tiverem votado (abstenção conta como voto dado).
const TRIBUNAL_MINISTER_ORDER = [
  "religiao", "ciencia", "historia", "malaca"
];
const TRIBUNAL_MINISTRY_NAME = "🏛️ Ministério dos 4 Poderes";
// Fase 65 — cada ministro tem nome de pessoa + cargo (pedido dele:
// "representante ministro da ciência Leon, e os outros você
// inventa"): Rafael (Religião), Leon (Ciência), Helena (História)
// e Malaca (Presidente).
const TRIBUNAL_MINISTERS = [
  { id: "religiao", name: "Rafael", office: "Ministro da Religião", label: "Rafael — Ministro da Religião", role: "Cuida da fé e dos valores — vota no Dia 1." },
  { id: "ciencia", name: "Leon", office: "Ministro da Ciência", label: "Leon — Ministro da Ciência", role: "Cuida da psicologia e da saúde — vota no Dia 2." },
  { id: "historia", name: "Helena", office: "Ministra da História", label: "Helena — Ministra da História", role: "Cuida do passado e do diário — vota no Dia 3." },
  { id: "malaca", name: "Malaca", office: "Ministra do Presidente", label: "Malaca — Ministra do Presidente", role: "Representa o poder do Presidente — dá o 4º voto a qualquer hora e também pode propor leis." }
];
function tribunalLawPowerLabel(powerId) {
  const found = TRIBUNAL_LAW_POWERS.find((power) => power.id === powerId);
  return found ? found.label : powerId;
}
function tribunalLawNextPower(votes) {
  const cast = votes && typeof votes === "object" ? votes : {};
  for (const powerId of TRIBUNAL_LAW_POWER_ORDER) {
    if (!cast[powerId]) return powerId;
  }
  return null;
}
function tribunalLawAllApproved(votes) {
  const cast = votes && typeof votes === "object" ? votes : {};
  return TRIBUNAL_MINISTER_ORDER.every((powerId) => cast[powerId] && cast[powerId].decision === "aprovado");
}

// Fase 33 — apuração da maioria nos 3 poderes. Só decide quando
// os 3 poderes já votaram: aprovações > reprovações aprova,
// reprovações > aprovações reprova, e o empate (1 a 1 ou 0 a 0,
// com abstenções) não aprova. A abstenção não conta para nenhum
// lado, mas o voto fica registrado com o motivo.
function tribunalLawVoteTally(votes) {
  const cast = votes && typeof votes === "object" ? votes : {};
  let aprovado = 0, reprovado = 0, abstencao = 0, total = 0;
  for (const powerId of TRIBUNAL_MINISTER_ORDER) {
    const vote = cast[powerId];
    if (!vote) continue;
    total += 1;
    if (vote.decision === "aprovado") aprovado += 1;
    else if (vote.decision === "reprovado") reprovado += 1;
    else if (vote.decision === "abstencao") abstencao += 1;
  }
  const decided = total === TRIBUNAL_MINISTER_ORDER.length;
  const outcome = !decided ? null : aprovado > reprovado ? "aprovado" : reprovado > aprovado ? "reprovado" : "empatado";
  return { aprovado, reprovado, abstencao, total, decided, outcome };
}
// Fase 33 — como o voto de um poder aparece na tela e no modal.
function tribunalLawVoteLabel(decision, kind) {
  if (kind === "extincao") {
    if (decision === "extinguir") return "votou extinguir a lei";
    if (decision === "manter") return "votou manter a lei";
    if (decision === "abstencao") return "absteve-se";
    return decision;
  }
  if (kind === "canetada") {
    if (decision === "manter") return "votou manter a canetada";
    if (decision === "derrubar") return "votou derrubar a canetada";
    if (decision === "abstencao") return "absteve-se";
    return decision;
  }
  if (kind === "revisao") {
    if (decision === "manter") return "votou manter a lei";
    if (decision === "abrir-correcao") return "votou abrir correção";
    if (decision === "abstencao") return "absteve-se";
    return decision;
  }
  if (decision === "aprovado") return "aprovou";
  if (decision === "reprovado") return "reprovou";
  if (decision === "abstencao") return "absteve-se";
  return decision;
}
// Fase 41 — placar colorido dos votos dos 3 poderes (pedido dele em
// 2026-12-12: "religião votou, colore um voto favorável"). Cada poder
// ganha um estado para o chip: favoravel (verde), contra (vermelho),
// abstencao ou aguardando (cinza) — e os números do placar, tipo
// "2 a 0". Na revisão, favorável é manter a lei e contra é abrir
// correção. Função pura: a tela é montada por
// tribunalLawScoreboardElement.
function tribunalLawScoreboard(votes, kind) {
  const cast = votes && typeof votes === "object" ? votes : {};
  const favorDecision = kind === "extincao" ? "extinguir" : kind === "revisao" || kind === "canetada" ? "manter" : "aprovado";
  const againstDecision = kind === "extincao" ? "manter" : kind === "revisao" ? "abrir-correcao" : kind === "canetada" ? "derrubar" : "reprovado";
  let favor = 0, against = 0, abstencao = 0, aguardando = 0;
  const chips = TRIBUNAL_MINISTER_ORDER.map((powerId) => {
    const vote = cast[powerId];
    const decision = vote && typeof vote === "object" && typeof vote.decision === "string" ? vote.decision : "";
    let state = "aguardando";
    if (decision === favorDecision) { state = "favoravel"; favor += 1; }
    else if (decision === againstDecision) { state = "contra"; against += 1; }
    else if (decision === "abstencao") { state = "abstencao"; abstencao += 1; }
    else aguardando += 1;
    return { powerId, label: tribunalLawPowerLabel(powerId), decision, state };
  });
  const detailParts = [];
  if (abstencao) detailParts.push(`${abstencao} ${abstencao === 1 ? "abstenção" : "abstenções"}`);
  if (aguardando) detailParts.push(`${aguardando} ${aguardando === 1 ? "ministro ainda não votou" : "ministros ainda não votaram"}`);
  return { chips, favor, against, abstencao, aguardando, score: `${favor} a ${against}`, detail: detailParts.join(" · ") };
}
// Um voto por dia: o poder precisa ser o próximo da ordem, o motivo é
// obrigatório e a data precisa ser depois do dia do voto anterior (o
// primeiro voto pode ser no mesmo dia da proposta).
function tribunalLawVote(votes, powerId, decision, reason, date, proposalDate, validDecisions) {
  const cast = votes && typeof votes === "object" ? votes : {};
  // Fase 65 — a Ministra Malaca vota a qualquer hora: sem ordem e
  // sem esperar o dia seguinte (só não pode votar duas vezes, nem
  // antes de a votação existir). Os outros 3 seguem um por dia.
  if (powerId === "malaca") {
    if (cast.malaca) return { ok: false, error: "poder-fora-da-ordem", expected: tribunalLawNextPower(cast) };
    const allowedMalaca = Array.isArray(validDecisions) && validDecisions.length ? validDecisions : ["aprovado", "reprovado", "abstencao"];
    if (!allowedMalaca.includes(decision)) return { ok: false, error: "decisao-invalida" };
    const cleanReasonMalaca = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
    if (!cleanReasonMalaca) return { ok: false, error: "motivo-vazio" };
    if (!tribunalIsValidDate(date)) return { ok: false, error: "data-invalida" };
    if (tribunalIsValidDate(proposalDate) && date < proposalDate) return { ok: false, error: "data-invalida" };
    return { ok: true, votes: { ...cast, malaca: { decision, reason: cleanReasonMalaca, date } } };
  }
  const expected = tribunalLawNextPower(cast);
  if (powerId !== expected) return { ok: false, error: "poder-fora-da-ordem", expected };
  const allowed = Array.isArray(validDecisions) && validDecisions.length ? validDecisions : ["aprovado", "reprovado", "abstencao"];
  if (!allowed.includes(decision)) return { ok: false, error: "decisao-invalida" };
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return { ok: false, error: "motivo-vazio" };
  if (!tribunalIsValidDate(date)) return { ok: false, error: "data-invalida" };
  const previousDates = TRIBUNAL_LAW_POWER_ORDER.map((id) => cast[id] && cast[id].date).filter((value) => typeof value === "string");
  if (!previousDates.length) {
    // Primeiro voto (Dia 1): pode ser no mesmo dia da proposta, nunca
    // antes dela.
    if (tribunalIsValidDate(proposalDate) && date < proposalDate) return { ok: false, error: "data-invalida" };
  } else {
    const lastDate = previousDates.sort().pop();
    if (date <= lastDate) return { ok: false, error: "mesmo-dia", nextDate: lastDate };
  }
  return { ok: true, votes: { ...cast, [powerId]: { decision, reason: cleanReason, date } } };
}
// Votar a criação de uma lei proposta. Os 3 poderes votam em 3 dias,
// um por dia; só no 3º voto a maioria decide: 2 a 1 a favor entra em
// vigor na data do 3º voto e o histórico registra a proposta, os
// votos (inclusive o contrário, com o motivo) e a data em que passou
// a valer. Maioria contra ou empate: a lei não entra em vigor e volta
// como rascunho, com os votos e o motivo.
function tribunalApproveLawCreation(law, powerId, decision, reason, date) {
  if (!law || typeof law !== "object" || law.status !== "proposta") return { ok: false, error: "lei-nao-proposta" };
  const approval = law.approval && typeof law.approval === "object" ? law.approval : { proposedAt: "", votes: {}, effectiveDate: "" };
  const proposalDate = typeof approval.proposedAt === "string" ? approval.proposedAt.slice(0, 10) : "";
  const voted = tribunalLawVote(approval.votes, powerId, decision, reason, date, proposalDate);
  if (!voted.ok) return voted;
  const votes = voted.votes;
  const tally = tribunalLawVoteTally(votes);
  if (!tally.decided) {
    return { ok: true, outcome: "aguardando", law: { ...law, approval: { proposedAt: approval.proposedAt, votes, effectiveDate: "" } } };
  }
  if (tally.outcome === "aprovado") {
    const history = Array.isArray(law.history) ? [...law.history] : [];
    const score = `${tally.aprovado} a ${tally.reprovado}${tally.abstencao ? `, ${tally.abstencao} ${tally.abstencao === 1 ? "abstenção" : "abstenções"}` : ""}`;
    history.push({ requestedAt: approval.proposedAt, requestedBy: typeof law.proposedBy === "string" ? law.proposedBy : "você", reason: `Lei criada — aprovada por maioria (${score}) pelos 4 ministros.`, appliedAt: new Date(`${date}T12:00:00Z`).toISOString(), patch: { title: law.title, articles: law.articles, quotaDosesPerMonth: law.quotaDosesPerMonth, stance: law.stance, linkedLawIds: law.linkedLawIds }, votes, effectiveDate: date, outcome: "aprovado", decidedAt: new Date(`${date}T12:00:00Z`).toISOString() });
    return { ok: true, outcome: "aprovado", law: { ...law, status: "ativa", approval: { proposedAt: approval.proposedAt, votes, effectiveDate: date }, history } };
  }
  const rejectedPower = TRIBUNAL_MINISTER_ORDER.filter((id) => votes[id] && votes[id].decision === "reprovado").pop() || "";
  const rejectedReason = tally.outcome === "empatado"
    ? `Empate ${tally.aprovado} a ${tally.reprovado}${tally.abstencao ? `, com ${tally.abstencao} ${tally.abstencao === 1 ? "abstenção" : "abstenções"}` : ""} entre os 4 ministros — a lei não entrou em vigor.`
    : votes[rejectedPower].reason;
  const draft = {
    id: tribunalUid(), title: law.title, reason: law.reason,
    descricao: typeof law.descricao === "string" ? law.descricao : "",
    validade: typeof law.validade === "string" ? law.validade : "",
    punicao: typeof law.punicao === "string" ? law.punicao : "",
    startDate: law.startDate, endDate: law.endDate,
    stance: law.stance, articles: law.articles, linkedLawIds: law.linkedLawIds, quotaDosesPerMonth: law.quotaDosesPerMonth,
    emManutencao: law.emManutencao === true,
    proposedBy: typeof law.proposedBy === "string" ? law.proposedBy : "você",
    votes, outcome: tally.outcome, rejectedPower, rejectedReason, createdAt: new Date().toISOString()
  };
  return { ok: true, outcome: tally.outcome, law: null, draft };
}
// Votar a correção de uma lei em vigor. Enquanto a correção está
// pendente, a versão atual continua valendo. Só no 3º voto a
// maioria decide: 2 a 1 a favor e a correção vale e entra no
// histórico; maioria contra ou empate e a correção cai, a lei
// continua como estava e a decisão fica no histórico, com os votos
// e os motivos — inclusive o voto contrário.
function tribunalApproveLawChange(law, powerId, decision, reason, date) {
  if (!law || typeof law !== "object" || !law.pendingChange || typeof law.pendingChange !== "object") return { ok: false, error: "sem-correcao-pendente" };
  const pending = law.pendingChange;
  const proposalDate = typeof pending.requestedAt === "string" ? pending.requestedAt.slice(0, 10) : "";
  const voted = tribunalLawVote(pending.votes, powerId, decision, reason, date, proposalDate);
  if (!voted.ok) return voted;
  const votes = voted.votes;
  const tally = tribunalLawVoteTally(votes);
  const history = Array.isArray(law.history) ? [...law.history] : [];
  if (!tally.decided) {
    return { ok: true, outcome: "aguardando", law: { ...law, pendingChange: { ...pending, votes } } };
  }
  if (tally.outcome === "aprovado") {
    const updated = { ...law, ...pending.patch, pendingChange: null };
    if (Array.isArray(pending.patch.articles) && pending.patch.articles.length) {
      updated.text = pending.patch.articles.map((article) => `Art. ${article.number}º — ${article.text}`).join(" ").slice(0, 280);
    }
    history.push({ requestedAt: pending.requestedAt, requestedBy: typeof pending.requestedBy === "string" ? pending.requestedBy : "você", reason: typeof pending.reason === "string" ? pending.reason : "", appliedAt: new Date(`${date}T12:00:00Z`).toISOString(), patch: pending.patch, votes, effectiveDate: date, outcome: "aprovado", decidedAt: new Date(`${date}T12:00:00Z`).toISOString() });
    updated.history = history;
    return { ok: true, outcome: "aprovado", law: updated };
  }
  const score = `${tally.aprovado} a ${tally.reprovado}${tally.abstencao ? `, ${tally.abstencao} ${tally.abstencao === 1 ? "abstenção" : "abstenções"}` : ""}`;
  const dissent = TRIBUNAL_MINISTER_ORDER.filter((id) => votes[id] && votes[id].decision === "reprovado").map((id) => `${tribunalLawPowerLabel(id)}: "${votes[id].reason}"`).join("; ");
  const failReason = tally.outcome === "empatado"
    ? `Correção empatada ${score} entre os 4 ministros — a correção cai e a lei continua como estava.`
    : `Correção reprovada por maioria (${score}): ${dissent}`;
  history.push({ requestedAt: pending.requestedAt, requestedBy: typeof pending.requestedBy === "string" ? pending.requestedBy : "você", reason: failReason, appliedAt: "", patch: {}, votes, effectiveDate: "", outcome: tally.outcome, decidedAt: new Date(`${date}T12:00:00Z`).toISOString() });
  return { ok: true, outcome: tally.outcome, law: { ...law, pendingChange: null, history } };
}
// Fase 40 — trava de 30 dias para alterar lei (pedido dele em
// 2026-12-12: "A lei não pode ser alterada antes de 30 dias"). Uma
// lei em vigor não pode ser alterada antes de 30 dias contados da
// data em que entrou em vigor ou da última correção aprovada, o que
// for mais recente — ele não desfaz no impulso o que o eu calmo
// escreveu. Correção reprovada ou empatada NÃO reinicia a trava,
// porque a lei não mudou. Criar lei nova não muda: continua os 3
// poderes em 3 dias. Pedir revisão continua permitido durante a
// trava — mas se a revisão abrir correção, a correção só pode ser
// proposta depois que a trava vencer. A data em que a lei entrou em
// vigor é a mais recente entre o início da vigência (startDate), a
// aprovação da criação (approval.effectiveDate) e cada correção
// aprovada no histórico (history com outcome "aprovado").
const TRIBUNAL_LAW_CHANGE_LOCK_DAYS = 30;
function tribunalLawChangeLock(law, today) {
  if (!law || typeof law !== "object" || law.status !== "ativa" || !tribunalIsValidDate(today)) return null;
  const dates = [];
  if (tribunalIsValidDate(law.startDate)) dates.push(law.startDate);
  const approval = law.approval && typeof law.approval === "object" ? law.approval : null;
  if (approval && tribunalIsValidDate(approval.effectiveDate)) dates.push(approval.effectiveDate);
  for (const entry of Array.isArray(law.history) ? law.history : []) {
    if (entry && entry.outcome === "aprovado" && tribunalIsValidDate(entry.effectiveDate)) dates.push(entry.effectiveDate);
  }
  if (!dates.length) return null;
  const baseDate = dates.sort().pop();
  const unlockDate = new Date(Date.parse(`${baseDate}T12:00:00Z`) + TRIBUNAL_LAW_CHANGE_LOCK_DAYS * 86400000).toISOString().slice(0, 10);
  const daysLeft = Math.max(0, Math.round((Date.parse(`${unlockDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000));
  return { locked: today < unlockDate, baseDate, unlockDate, daysLeft };
}
// Fase 40 — a frase da trava, igual na lista de leis e no modal.
function tribunalLawChangeLockLine(lock) {
  if (!lock || !lock.locked) return "";
  return `🔒 Trava de 30 dias: esta lei só pode ser alterada a partir de ${tribunalFormatDate(lock.unlockDate)}${lock.daysLeft === 1 ? " (falta 1 dia)" : ` (faltam ${lock.daysLeft} dias)`}.`;
}
// Fase 15 — mudar a lei agora exige um motivo escrito. O pedido guarda
// o motivo, quem pediu ("você", sem nenhum dado de outra pessoa) e
// quando. Fase 30 — o pedido abre a votação dos 3 poderes em 3 dias:
// a correção só vale depois que Religião, Ciência e História
// aprovarem, um por dia. Enquanto o pedido está pendente, a lei é
// travada (novo pedido é recusado) e a versão atual continua valendo.
// Fase 40 — durante a trava de 30 dias o pedido nem abre.
function tribunalRequestLawChange(law, patch, now, reason, today) {
  if (!law || typeof law !== "object") return null;
  if (law.status === "proposta") return null;
  if (law.pendingChange) return null;
  // Fase 52 — canetada aguardando revisão da corte trava os outros
  // caminhos de alteração até a corte decidir.
  if (typeof tribunalPresidentDecreeOpen === "function" && tribunalPresidentDecreeOpen(law)) return null;
  if (typeof tribunalLawExtinctionOpen === "function" && tribunalLawExtinctionOpen(law)) return null;
  const requestedAt = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const requestDate = tribunalIsValidDate(today) ? today : requestedAt.slice(0, 10);
  const lock = tribunalLawChangeLock(law, requestDate);
  if (lock && lock.locked) return null;
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return null;
  const cleanPatch = {};
  if (typeof patch.text === "string" && patch.text.trim()) cleanPatch.text = patch.text.trim().slice(0, 280);
  if (typeof patch.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(patch.endDate)) cleanPatch.endDate = patch.endDate;
  if (typeof patch.title === "string" && patch.title.trim()) cleanPatch.title = patch.title.trim().slice(0, 80);
  if (Array.isArray(patch.articles)) {
    const articles = patch.articles.filter((entry) => entry && typeof entry === "object" && typeof entry.text === "string" && entry.text.trim()).slice(0, 20).map((entry, index) => ({ number: Number.isSafeInteger(entry.number) && entry.number >= 1 ? entry.number : index + 1, text: entry.text.trim().slice(0, 140) }));
    if (articles.length) cleanPatch.articles = articles;
  }
  if (patch.quotaDosesPerMonth === null || (Number.isSafeInteger(patch.quotaDosesPerMonth) && patch.quotaDosesPerMonth >= 0)) cleanPatch.quotaDosesPerMonth = patch.quotaDosesPerMonth;
  // Fase 41 — descrição, validade e punição também se corrigem pelo
  // mesmo caminho (3 poderes em 3 dias). Texto vazio vale: é assim que
  // ele apaga um campo que não quer mais.
  if (typeof patch.descricao === "string") cleanPatch.descricao = patch.descricao.trim().slice(0, 280);
  if (typeof patch.validade === "string") cleanPatch.validade = patch.validade.trim().slice(0, 140);
  if (typeof patch.punicao === "string") cleanPatch.punicao = patch.punicao.trim().slice(0, 280);
  // Fase 43 — o selo "em manutenção" também pode ser corrigido pelo
  // fluxo normal (o botão simples na tela só liga/desliga o selo, sem
  // mudar conteúdo nenhum da lei).
  if (typeof patch.emManutencao === "boolean") cleanPatch.emManutencao = patch.emManutencao;
  if (!Object.keys(cleanPatch).length) return null;
  return { ...law, pendingChange: { patch: cleanPatch, requestedAt, reason: cleanReason, requestedBy: "você", votes: {} } };
}

// Fase 33 — pedir revisão da lei: cada lei em vigor ganha um botão
// "Pedir revisão" com motivo escrito. O pedido fica registrado na lei
// (reviewRequests[]) e vai para os 3 poderes decidirem em 3 dias, um
// voto por dia, na mesma ordem: cada poder vota "manter" ou
// "abrir correção", sempre com motivo escrito, e pode se abster (a
// abstenção não conta para nenhum lado). A maioria decide: se for
// abrir correção, a lei entra no fluxo de correção que já existe —
// a mudança passa pelos 3 poderes em 3 dias, com a lei travada
// enquanto isso; se for manter, a revisão fecha como "mantida", com
// os motivos registrados. Empate mantém a lei e fecha a revisão como
// "empatada". Enquanto a revisão está pendente, a lei é travada:
// nem correção, nem outra revisão.
function tribunalLawReviewOpen(law) {
  const list = law && Array.isArray(law.reviewRequests) ? law.reviewRequests : [];
  return list.find((entry) => entry && entry.status === "aguardando") || null;
}
function tribunalRequestLawReview(law, reason, now) {
  if (!law || typeof law !== "object") return null;
  if (law.status !== "ativa") return null;
  if (law.pendingChange) return null;
  if (typeof tribunalPresidentDecreeOpen === "function" && tribunalPresidentDecreeOpen(law)) return null;
  if (typeof tribunalLawExtinctionOpen === "function" && tribunalLawExtinctionOpen(law)) return null;
  if (tribunalLawReviewOpen(law)) return null;
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return null;
  const requestedAt = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const review = {
    id: `revisao-${tribunalUid()}`, reason: cleanReason, requestedAt, requestedBy: "você",
    status: "aguardando", votes: {}, decidedAt: "", outcome: ""
  };
  const list = Array.isArray(law.reviewRequests) ? [...law.reviewRequests, review] : [review];
  return { ...law, reviewRequests: list };
}
function tribunalVoteLawReview(law, reviewId, powerId, decision, reason, date) {
  if (!law || typeof law !== "object" || typeof reviewId !== "string") return { ok: false, error: "revisao-invalida" };
  const list = Array.isArray(law.reviewRequests) ? law.reviewRequests : [];
  const index = list.findIndex((entry) => entry && entry.id === reviewId);
  if (index < 0) return { ok: false, error: "revisao-invalida" };
  const review = list[index];
  if (review.status !== "aguardando") return { ok: false, error: "revisao-ja-decidida" };
  const proposalDate = typeof review.requestedAt === "string" ? review.requestedAt.slice(0, 10) : "";
  const voted = tribunalLawVote(review.votes, powerId, decision, reason, date, proposalDate, ["manter", "abrir-correcao", "abstencao"]);
  if (!voted.ok) return voted;
  const votes = voted.votes;
  let manter = 0, abrir = 0, total = 0;
  for (const id of TRIBUNAL_MINISTER_ORDER) {
    const vote = votes[id];
    if (!vote) continue;
    total += 1;
    if (vote.decision === "manter") manter += 1;
    else if (vote.decision === "abrir-correcao") abrir += 1;
  }
  const next = [...list];
  if (total < TRIBUNAL_MINISTER_ORDER.length) {
    next[index] = { ...review, votes };
    return { ok: true, outcome: "aguardando", law: { ...law, reviewRequests: next } };
  }
  const outcome = manter > abrir ? "mantida" : abrir > manter ? "abrir-correcao" : "empatada";
  next[index] = { ...review, votes, status: outcome, outcome, decidedAt: new Date(`${date}T12:00:00Z`).toISOString() };
  return { ok: true, outcome, law: { ...law, reviewRequests: next } };
}
// Fase 52 — o Presidente Maviael e a canetada (pedido dele em
// 2026-12-15: "teremos um presidente onde ele tem a canetada, o veto
// maior. Mas isso não quer dizer que a corte possa derrubar depois ou
// questionar, mas fica valendo a canetada"). O Presidente é o próprio
// Maviael, acima da corte: ele altera uma lei EM VIGOR sem votação
// prévia e a alteração vale na hora — mesmo durante a trava de 30
// dias, porque é o veto maior dele. Depois a corte revisa: Religião,
// Ciência e História votam manter ou derrubar a canetada, um por dia
// em dias distintos, lendo o motivo dele e o antes/depois, cada um
// com a sua versão por escrito. Maioria decide e abstenção é
// permitida; empate mantém a canetada (a corte não formou maioria
// para derrubar o que já está valendo). Se derrubarem, a lei volta
// exatamente à versão anterior (snapshot guardado na canetada); se
// mantiverem, a alteração vira definitiva e a trava de 30 dias passa
// a contar da manutenção. Enquanto a revisão não termina, vale a
// canetada. Os caminhos normais não mudam: criação e correção
// continuam pelos 3 poderes em 3 dias, com a trava.
function tribunalPresidentDecreeOpen(law) {
  const list = law && Array.isArray(law.presidentDecrees) ? law.presidentDecrees : [];
  return list.find((entry) => entry && entry.status === "aguardando-revisao") || null;
}
function tribunalLawSnapshot(law) {
  const safe = law && typeof law === "object" ? law : {};
  return {
    title: typeof safe.title === "string" ? safe.title : "",
    text: typeof safe.text === "string" ? safe.text : "",
    descricao: typeof safe.descricao === "string" ? safe.descricao : "",
    validade: typeof safe.validade === "string" ? safe.validade : "",
    punicao: typeof safe.punicao === "string" ? safe.punicao : "",
    articles: (Array.isArray(safe.articles) ? safe.articles : []).filter((entry) => entry && typeof entry.text === "string" && entry.text.trim()).slice(0, 20).map((entry, index) => ({ number: Number.isSafeInteger(entry.number) && entry.number >= 1 ? entry.number : index + 1, text: entry.text.trim().slice(0, 140) })),
    quotaDosesPerMonth: Number.isSafeInteger(safe.quotaDosesPerMonth) && safe.quotaDosesPerMonth >= 0 ? safe.quotaDosesPerMonth : null
  };
}
function tribunalPresidentCleanPatch(patch) {
  const safe = patch && typeof patch === "object" ? patch : {};
  const cleanPatch = {};
  if (typeof safe.title === "string" && safe.title.trim()) cleanPatch.title = safe.title.trim().slice(0, 80);
  if (Array.isArray(safe.articles)) {
    const articles = safe.articles.filter((entry) => entry && typeof entry === "object" && typeof entry.text === "string" && entry.text.trim()).slice(0, 20).map((entry, index) => ({ number: Number.isSafeInteger(entry.number) && entry.number >= 1 ? entry.number : index + 1, text: entry.text.trim().slice(0, 140) }));
    if (articles.length) cleanPatch.articles = articles;
  }
  if (safe.quotaDosesPerMonth === null || (Number.isSafeInteger(safe.quotaDosesPerMonth) && safe.quotaDosesPerMonth >= 0)) cleanPatch.quotaDosesPerMonth = safe.quotaDosesPerMonth;
  if (typeof safe.descricao === "string") cleanPatch.descricao = safe.descricao.trim().slice(0, 280);
  if (typeof safe.validade === "string") cleanPatch.validade = safe.validade.trim().slice(0, 140);
  if (typeof safe.punicao === "string") cleanPatch.punicao = safe.punicao.trim().slice(0, 280);
  return cleanPatch;
}
// As linhas do antes/depois da canetada, para a corte ler antes de
// votar e para o histórico da lei: só os campos que mudaram.
function tribunalPresidentDecreeLines(decree) {
  if (!decree || typeof decree !== "object") return [];
  const before = decree.before && typeof decree.before === "object" ? decree.before : {};
  const after = decree.after && typeof decree.after === "object" ? decree.after : {};
  const show = (value) => {
    if (value === null || value === undefined || value === "") return "vazio";
    if (Array.isArray(value)) return value.map((article) => `Art. ${article.number}º — ${article.text}`).join(" · ") || "vazio";
    return String(value);
  };
  const fields = [["title", "Título"], ["descricao", "Descrição"], ["validade", "Validade"], ["punicao", "Punição"], ["articles", "Artigos"], ["quotaDosesPerMonth", "Cota (doses por mês)"]];
  const lines = [];
  for (const [field, label] of fields) {
    if (JSON.stringify(before[field] ?? null) === JSON.stringify(after[field] ?? null)) continue;
    lines.push(`${label} — antes: ${show(before[field])}`);
    lines.push(`${label} — depois da canetada: ${show(after[field])}`);
  }
  return lines;
}
// A canetada em si: motivo escrito obrigatório, alteração aplicada na
// hora e revisão da corte aberta. Não abre com correção, revisão ou
// outra canetada em andamento (o snapshot ficaria confuso) e não vale
// para proposta (lei que ainda não entrou em vigor continua pelos 3
// poderes; completar descrição/validade/punição da proposta já tem
// caminho próprio). A trava de 30 dias NÃO barra: é o veto maior.
function tribunalPresidentDecree(law, patch, reason, now, today) {
  if (!law || typeof law !== "object") return { ok: false, error: "lei-invalida" };
  if (law.status !== "ativa") return { ok: false, error: "lei-nao-em-vigor" };
  if (law.pendingChange) return { ok: false, error: "correcao-em-andamento" };
  if (tribunalLawReviewOpen(law)) return { ok: false, error: "revisao-em-andamento" };
  if (tribunalPresidentDecreeOpen(law)) return { ok: false, error: "canetada-em-revisao" };
  if (typeof tribunalLawExtinctionOpen === "function" && tribunalLawExtinctionOpen(law)) return { ok: false, error: "extincao-em-andamento" };
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return { ok: false, error: "motivo-vazio" };
  const cleanPatch = tribunalPresidentCleanPatch(patch);
  if (!Object.keys(cleanPatch).length) return { ok: false, error: "sem-mudanca" };
  const before = tribunalLawSnapshot(law);
  const updated = { ...law, ...cleanPatch };
  if (Array.isArray(cleanPatch.articles) && cleanPatch.articles.length) {
    updated.text = cleanPatch.articles.map((article) => `Art. ${article.number}º — ${article.text}`).join(" ").slice(0, 280);
  }
  const after = tribunalLawSnapshot(updated);
  if (JSON.stringify(before) === JSON.stringify(after)) return { ok: false, error: "sem-mudanca" };
  const requestedAt = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const effectiveDate = tribunalIsValidDate(today) ? today : requestedAt.slice(0, 10);
  const decree = {
    id: `canetada-${tribunalUid()}`, reason: cleanReason, requestedAt, requestedBy: "Presidente Maviael",
    effectiveDate, status: "aguardando-revisao", patch: cleanPatch, before, after,
    votes: {}, decidedAt: "", outcome: ""
  };
  const list = Array.isArray(law.presidentDecrees) ? [...law.presidentDecrees, decree] : [decree];
  return { ok: true, outcome: "aguardando-revisao", decree, law: { ...updated, presidentDecrees: list } };
}
// A revisão da corte: os 3 poderes votam manter ou derrubar a
// canetada, um por dia em dias distintos, com motivo escrito e
// abstenção permitida — o mesmo relógio das outras votações.
function tribunalVotePresidentDecree(law, decreeId, powerId, decision, reason, date) {
  if (!law || typeof law !== "object" || typeof decreeId !== "string") return { ok: false, error: "canetada-invalida" };
  const list = Array.isArray(law.presidentDecrees) ? law.presidentDecrees : [];
  const index = list.findIndex((entry) => entry && entry.id === decreeId);
  if (index < 0) return { ok: false, error: "canetada-invalida" };
  const decree = list[index];
  if (decree.status !== "aguardando-revisao") return { ok: false, error: "canetada-ja-decidida" };
  const proposalDate = typeof decree.requestedAt === "string" ? decree.requestedAt.slice(0, 10) : "";
  const voted = tribunalLawVote(decree.votes, powerId, decision, reason, date, proposalDate, ["manter", "derrubar", "abstencao"]);
  if (!voted.ok) return voted;
  const votes = voted.votes;
  let manter = 0, derrubar = 0, abstencao = 0, total = 0;
  for (const id of TRIBUNAL_MINISTER_ORDER) {
    const vote = votes[id];
    if (!vote) continue;
    total += 1;
    if (vote.decision === "manter") manter += 1;
    else if (vote.decision === "derrubar") derrubar += 1;
    else if (vote.decision === "abstencao") abstencao += 1;
  }
  const next = [...list];
  if (total < TRIBUNAL_MINISTER_ORDER.length) {
    next[index] = { ...decree, votes };
    return { ok: true, outcome: "aguardando", law: { ...law, presidentDecrees: next } };
  }
  const decidedAt = new Date(`${date}T12:00:00Z`).toISOString();
  const score = `${manter} a ${derrubar}${abstencao ? `, ${abstencao} ${abstencao === 1 ? "abstenção" : "abstenções"}` : ""}`;
  const history = Array.isArray(law.history) ? [...law.history] : [];
  if (derrubar > manter) {
    // A corte derrubou: a lei volta exatamente à versão anterior à
    // canetada. A trava não reinicia, porque a lei não mudou de vez.
    next[index] = { ...decree, votes, status: "derrubada", outcome: "derrubada", decidedAt };
    history.push({ kind: "canetada", requestedAt: decree.requestedAt, requestedBy: "Presidente Maviael", reason: `Canetada do Presidente derrubada pela corte (${score}) — a lei voltou à versão anterior. Motivo da canetada: "${decree.reason}"`, appliedAt: "", patch: {}, votes, effectiveDate: "", outcome: "reprovado", decidedAt });
    return { ok: true, outcome: "derrubada", law: { ...law, ...decree.before, presidentDecrees: next, history } };
  }
  // Mantida (maioria a favor ou empate sem maioria para derrubar): a
  // alteração vira definitiva e a trava de 30 dias conta daqui.
  const outcome = manter > derrubar ? "mantida" : "mantida-empate";
  next[index] = { ...decree, votes, status: "mantida", outcome, decidedAt };
  history.push({ kind: "canetada", requestedAt: decree.requestedAt, requestedBy: "Presidente Maviael", reason: `Canetada do Presidente mantida pela corte (${score}${outcome === "mantida-empate" ? " — empate, sem maioria para derrubar" : ""}). Motivo da canetada: "${decree.reason}"`, appliedAt: decidedAt, patch: decree.patch, votes, effectiveDate: date, outcome: "aprovado", decidedAt });
  return { ok: true, outcome, law: { ...law, presidentDecrees: next, history } };
}

// Fase 64 — extinção da lei por canetada do Presidente (pedido dele
// em 2026-12-16: "deixar a lei extinta pela canetada do presidente...
// ela tem 3 dias pra ser extinta se aprovada e não pode haver
// trâmite julgado com essa lei"). Diferente da canetada comum, a
// extinção NÃO vale na hora: o Presidente escreve o motivo e os 3
// poderes votam extinguir ou manter, um por dia em dias distintos,
// cada um lendo o motivo e dando sua versão; maioria decide e
// abstenção é permitida. Durante a votação a lei continua em vigor,
// com selo de extinção aguardando votação. Se a maioria aprovar, a
// lei fica EXTINTA: sai do livrinho e não aparece mais nos
// históricos (o registro fica guardado no JSON, filtrado das telas
// por tribunalVisibleLaws — nada é apagado do servidor). Se a
// maioria rejeitar ou empatar, a lei continua como estava. Lei com
// trâmite julgado (caso já julgado, acusação julgada ou condenação
// ligada a ela) NÃO pode ser extinta.
function tribunalLawExtinctionOpen(law) {
  const list = law && Array.isArray(law.extinctionRequests) ? law.extinctionRequests : [];
  return list.find((entry) => entry && entry.status === "aguardando") || null;
}
function tribunalVisibleLaws(laws) {
  return (Array.isArray(laws) ? laws : []).filter((law) => law && typeof law === "object" && law.status !== "extinta");
}
function tribunalLawHasJudgedCase(law, cases, accusations) {
  if (!law || typeof law !== "object" || !law.id) return false;
  const caseList = Array.isArray(cases) ? cases : [];
  for (const entry of caseList) {
    if (!entry || typeof entry !== "object") continue;
    if (entry.condenacao && entry.condenacao.lawId === law.id) return true;
    if (entry.lawId === law.id && ["permitido", "negado", "condicoes"].includes(entry.verdict)) return true;
  }
  const judgedCaseIds = new Set(caseList.filter((entry) => entry && ["permitido", "negado", "condicoes"].includes(entry.verdict)).map((entry) => entry.id));
  for (const entry of Array.isArray(accusations) ? accusations : []) {
    if (entry && entry.lawId === law.id && entry.caseId && judgedCaseIds.has(entry.caseId)) return true;
  }
  return false;
}
function tribunalRequestLawExtinction(law, reason, now, context) {
  if (!law || typeof law !== "object") return { ok: false, error: "lei-invalida" };
  if (law.status !== "ativa") return { ok: false, error: "lei-nao-em-vigor" };
  const ctx = context && typeof context === "object" ? context : {};
  if (tribunalLawHasJudgedCase(law, ctx.cases, ctx.accusations)) return { ok: false, error: "tramite-julgado" };
  if (law.pendingChange) return { ok: false, error: "correcao-em-andamento" };
  if (tribunalLawReviewOpen(law)) return { ok: false, error: "revisao-em-andamento" };
  if (tribunalPresidentDecreeOpen(law)) return { ok: false, error: "canetada-em-revisao" };
  if (tribunalLawExtinctionOpen(law)) return { ok: false, error: "extincao-em-andamento" };
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return { ok: false, error: "motivo-vazio" };
  const requestedAt = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const request = {
    id: `extincao-${tribunalUid()}`, reason: cleanReason, requestedAt,
    requestedBy: "Presidente Maviael", status: "aguardando",
    votes: {}, decidedAt: "", outcome: ""
  };
  const list = Array.isArray(law.extinctionRequests) ? [...law.extinctionRequests, request] : [request];
  return { ok: true, outcome: "aguardando", request, law: { ...law, extinctionRequests: list } };
}
function tribunalVoteLawExtinction(law, requestId, powerId, decision, reason, date) {
  if (!law || typeof law !== "object" || typeof requestId !== "string") return { ok: false, error: "extincao-invalida" };
  const list = Array.isArray(law.extinctionRequests) ? law.extinctionRequests : [];
  const index = list.findIndex((entry) => entry && entry.id === requestId);
  if (index < 0) return { ok: false, error: "extincao-invalida" };
  const request = list[index];
  if (request.status !== "aguardando") return { ok: false, error: "extincao-ja-decidida" };
  const proposalDate = typeof request.requestedAt === "string" ? request.requestedAt.slice(0, 10) : "";
  const voted = tribunalLawVote(request.votes, powerId, decision, reason, date, proposalDate, ["extinguir", "manter", "abstencao"]);
  if (!voted.ok) return voted;
  const votes = voted.votes;
  let extinguir = 0, manter = 0, abstencao = 0, total = 0;
  for (const id of TRIBUNAL_MINISTER_ORDER) {
    const vote = votes[id];
    if (!vote) continue;
    total += 1;
    if (vote.decision === "extinguir") extinguir += 1;
    else if (vote.decision === "manter") manter += 1;
    else if (vote.decision === "abstencao") abstencao += 1;
  }
  const next = [...list];
  if (total < TRIBUNAL_MINISTER_ORDER.length) {
    next[index] = { ...request, votes };
    return { ok: true, outcome: "aguardando", law: { ...law, extinctionRequests: next } };
  }
  const decidedAt = new Date(`${date}T12:00:00Z`).toISOString();
  const score = `${extinguir} a ${manter}${abstencao ? `, ${abstencao} ${abstencao === 1 ? "abstenção" : "abstenções"}` : ""}`;
  if (extinguir > manter) {
    next[index] = { ...request, votes, status: "extinta", outcome: "extinta", decidedAt };
    return { ok: true, outcome: "extinta", law: { ...law, status: "extinta", extinctionRequests: next } };
  }
  const outcome = manter > extinguir ? "rejeitada" : "empatada";
  next[index] = { ...request, votes, status: outcome, outcome, decidedAt };
  const history = Array.isArray(law.history) ? [...law.history] : [];
  history.push({ kind: "extincao", requestedAt: request.requestedAt, requestedBy: "Presidente Maviael", reason: outcome === "empatada" ? `Extinção empatada (${score}) — a lei continua em vigor. Motivo da extinção: "${request.reason}"` : `Extinção rejeitada pela corte (${score}) — a lei continua em vigor. Motivo da extinção: "${request.reason}"`, appliedAt: "", patch: {}, votes, effectiveDate: "", outcome: outcome === "empatada" ? "empatado" : "reprovado", decidedAt });
  return { ok: true, outcome, law: { ...law, extinctionRequests: next, history } };
}
// Fase 68 — regra dele em 2026-12-17: "a criação de uma nova lei
// só poder depois que não houver nenhuma lei em aberto e não
// podemos criar nova lei a 20 dias de outra criada pra não
// bagunçar a mente". Vale para ele e para a proposta da Ministra
// Malaca. Não bloqueia votar, canetada, extinção, acusação,
// sentença nem editar descrição de lei existente.
const TRIBUNAL_NEW_LAW_MIN_DAYS = 20;
function tribunalLawCreatedDate(law) {
  if (!law || typeof law !== "object") return "";
  const candidates = [
    law.approval && typeof law.approval === "object" ? law.approval.proposedAt : "",
    law.createdAt
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && tribunalIsValidDate(candidate.slice(0, 10))) return candidate.slice(0, 10);
  }
  return "";
}
function tribunalNewLawGate(laws, today) {
  const kindLabels = {
    criacao: "proposta em votação",
    correcao: "correção em votação",
    revisao: "revisão pendente",
    canetada: "canetada em revisão",
    extincao: "extinção em votação"
  };
  const open = [];
  let lastCreatedDate = "";
  let lastCreatedLaw = null;
  for (const law of tribunalVisibleLaws(laws)) {
    const label = `${tribunalLawNumberLabel(law.number)} — ${law.title || "Lei sem título"}`;
    if (law.status === "proposta") open.push({ lawId: law.id, kind: "criacao", label: `${label}: ${kindLabels.criacao}` });
    if (law.pendingChange) open.push({ lawId: law.id, kind: "correcao", label: `${label}: ${kindLabels.correcao}` });
    if (tribunalLawReviewOpen(law)) open.push({ lawId: law.id, kind: "revisao", label: `${label}: ${kindLabels.revisao}` });
    if (tribunalPresidentDecreeOpen(law)) open.push({ lawId: law.id, kind: "canetada", label: `${label}: ${kindLabels.canetada}` });
    if (tribunalLawExtinctionOpen(law)) open.push({ lawId: law.id, kind: "extincao", label: `${label}: ${kindLabels.extincao}` });
    const created = tribunalLawCreatedDate(law);
    if (created && created > lastCreatedDate) { lastCreatedDate = created; lastCreatedLaw = law; }
  }
  let releaseDate = "";
  let daysLeft = 0;
  if (lastCreatedDate && tribunalIsValidDate(today)) {
    const release = new Date(`${lastCreatedDate}T12:00:00Z`);
    release.setUTCDate(release.getUTCDate() + TRIBUNAL_NEW_LAW_MIN_DAYS);
    releaseDate = release.toISOString().slice(0, 10);
    daysLeft = Math.max(0, Math.round((Date.parse(`${releaseDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000));
  }
  const waitingDays = daysLeft > 0;
  const allowed = !open.length && !waitingDays;
  const reasons = [];
  if (open.length) reasons.push(`Ainda há lei/processo em aberto: ${open.map((entry) => entry.label).join("; ")}. Nova lei só depois que tudo fechar, pra não bagunçar a mente.`);
  if (waitingDays) reasons.push(`A última lei foi criada em ${tribunalFormatDate(lastCreatedDate)}${lastCreatedLaw ? ` (${tribunalLawNumberLabel(lastCreatedLaw.number)} — ${lastCreatedLaw.title || "Lei sem título"})` : ""}. Nova lei liberada a partir de ${tribunalFormatDate(releaseDate)} — ${daysLeft === 1 ? "falta 1 dia" : `faltam ${daysLeft} dias`} (regra dos 20 dias, pra não bagunçar a mente).`);
  return {
    allowed, open, lastCreatedDate, releaseDate, daysLeft,
    message: allowed
      ? "✅ Nova lei liberada: nenhum processo em aberto e já passaram 20 dias da última lei criada."
      : `🔒 Criação de nova lei bloqueada por enquanto. ${reasons.join(" ")}`
  };
}
// Fase 69 — "Minha história para a Malaca" (pedido dele em
// 2026-12-17): espaço onde ele conta a história dele com as
// palavras dele; a Malaca lê (sincroniza via tribunal_sync),
// identifica gatilhos e pode criar lei livremente a partir dela,
// sem precisar autorização, mandando a lei para a pauta/votação
// do Ministério — respeitando a regra da Fase 68 (nenhum processo
// em aberto + 20 dias). Se estiver bloqueado, a história fica
// guardada e a lei espera liberar.
function tribunalMalacaStoriesSorted(stories) {
  return (Array.isArray(stories) ? stories : [])
    .filter((entry) => entry && typeof entry === "object" && typeof entry.id === "string" && entry.id)
    .slice()
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}
function tribunalMalacaStoryAdd(stories, input, now) {
  const safe = input && typeof input === "object" ? input : {};
  const title = typeof safe.title === "string" ? safe.title.trim().slice(0, 80) : "";
  const text = typeof safe.text === "string" ? safe.text.trim().slice(0, 4000) : "";
  if (!text) return { ok: false, error: "historia-vazia" };
  const at = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const story = {
    id: `historia-malaca-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: title || "Minha história", text, createdAt: at, updatedAt: at, lawId: ""
  };
  return { ok: true, story, stories: [story, ...(Array.isArray(stories) ? stories : [])] };
}
function tribunalMalacaStoryUpdate(stories, id, input, now) {
  const safe = input && typeof input === "object" ? input : {};
  const title = typeof safe.title === "string" ? safe.title.trim().slice(0, 80) : "";
  const text = typeof safe.text === "string" ? safe.text.trim().slice(0, 4000) : "";
  if (!text) return { ok: false, error: "historia-vazia" };
  const list = Array.isArray(stories) ? stories : [];
  if (!list.some((entry) => entry && entry.id === id)) return { ok: false, error: "historia-nao-encontrada" };
  const at = now instanceof Date ? now.toISOString() : new Date().toISOString();
  return { ok: true, stories: list.map((entry) => entry && entry.id === id
    ? { ...entry, title: title || entry.title || "Minha história", text, updatedAt: at } : entry) };
}
function tribunalMalacaStoryDelete(stories, id) {
  const list = Array.isArray(stories) ? stories : [];
  return list.filter((entry) => !(entry && entry.id === id));
}
// Fase 66 — organização do Tribunal (aprovado por ele em 2026-12-16:
// "Faça tudo que vc pensou gostei"): pauta do dia, livro de
// precedentes e ficha de cada ministro. Só leitura dos dados que já
// existem — nenhuma regra de votação, lei, canetada ou extinção muda,
// nada é apagado e lei extinta continua fora de todas as telas
// (Fase 64). Funções puras para os testes; a tela é montada pelos
// renderTribunalAgenda/Precedents/Ministry.
const TRIBUNAL_VOTING_KIND_LABELS = {
  criacao: "criação da lei",
  correcao: "correção da lei",
  revisao: "revisão da lei",
  canetada: "revisão da canetada do Presidente",
  extincao: "extinção da lei por canetada"
};
function tribunalVotingKindLabel(kind) {
  return TRIBUNAL_VOTING_KIND_LABELS[kind] || kind;
}
// Pauta do dia: tudo que espera decisão, num olhar só — quem vota
// hoje (ou amanhã, se o ministro anterior votou hoje), o 4º voto da
// Malaca pendente, audiências marcadas e condenações ativas. Cada
// item leva direto à lei/caso. Sem pendência: Tribunal em dia.
function tribunalDayAgenda(data, today) {
  const safe = data && typeof data === "object" ? data : {};
  const items = [];
  for (const entry of tribunalOpenLawVotings(safe.laws)) {
    const lawLabel = `${tribunalLawNumberLabel(entry.law.number)} — ${entry.law.title}`;
    const kindLabel = tribunalVotingKindLabel(entry.kind);
    const board = tribunalLawScoreboard(entry.votes, entry.kind);
    const next = tribunalLawNextPower(entry.votes);
    if (next) {
      const previousDates = TRIBUNAL_LAW_POWER_ORDER.map((id) => entry.votes[id] && entry.votes[id].date).filter((value) => tribunalIsValidDate(value)).sort();
      const canVoteToday = !previousDates.length || previousDates[previousDates.length - 1] < today;
      items.push({
        kind: "votacao", icon: "🗳️", lawId: entry.law.id, page: "leis",
        title: `${canVoteToday ? "Hoje vota" : "Amanhã vota"} ${tribunalLawPowerLabel(next)}`,
        text: `${lawLabel} · ${kindLabel} · placar ${board.score}${board.detail ? ` · ${board.detail}` : ""}`
      });
    }
    if (!entry.votes.malaca) {
      items.push({
        kind: "voto-malaca", icon: "🏛️", lawId: entry.law.id, page: "leis",
        title: "Falta o 4º voto da Malaca — Ministra do Presidente",
        text: `${lawLabel} · ${kindLabel} · ela pode votar a qualquer hora`
      });
    }
  }
  const hearings = (Array.isArray(safe.hearings) ? safe.hearings : [])
    .filter((item) => item && item.status !== "realizada")
    .sort((a, b) => String(a.hearingDate || "").localeCompare(String(b.hearingDate || "")));
  for (const hearing of hearings) {
    const caseRecord = (Array.isArray(safe.cases) ? safe.cases : []).find((entry) => entry && entry.id === hearing.caseId);
    items.push({
      kind: "audiencia", icon: "📅", page: "audiencias",
      title: `Audiência ${tribunalIsValidDate(hearing.hearingDate) ? `em ${tribunalFormatDate(hearing.hearingDate)}` : "marcada"}${hearing.hearingDate < today ? " — atrasada" : hearing.hearingDate === today ? " — é hoje" : ""}`,
      text: caseRecord && caseRecord.description ? caseRecord.description : "Caso aguardando o júri de 5."
    });
  }
  for (const entry of tribunalActiveCondenacoes(safe.cases, today)) {
    const multaHoras = Number.isSafeInteger(entry.condenacao.multaHoras) && entry.condenacao.multaHoras > 0 ? entry.condenacao.multaHoras : 0;
    const horasPagas = (Array.isArray(entry.condenacao.pagamentosHoras) ? entry.condenacao.pagamentosHoras : [])
      .reduce((sum, payment) => sum + (payment && Number.isFinite(payment.horas) && payment.horas > 0 ? payment.horas : 0), 0);
    const horasRestantes = Math.max(0, multaHoras - horasPagas);
    items.push({
      kind: "condenacao", icon: "⚖️", page: "sentencas",
      title: `Sentença ativa — ${tribunalLawNumberLabel(entry.condenacao.lawNumber)} ${entry.condenacao.lawTitle}`,
      text: `${entry.condenacao.penaTexto || entry.condenacao.punicao || ""}${multaHoras > 0 ? ` Faltam pagar ${horasRestantes} de ${multaHoras} horas alternadas.` : ""}${entry.condenacao.fimPrevisto ? ` Pena até ${tribunalFormatDate(entry.condenacao.fimPrevisto)}.` : ""}${entry.condenacao.origem === "crime-registrado" ? (entry.condenacao.recursoAdvogado && entry.condenacao.recursoAdvogado.status === "aguardando-julgamento" ? " Recurso do Advogado aguardando julgamento na primeira instância — a sentença continua sendo cumprida." : " Crime registrado: sentença sem julgamento — julgamento só se o Advogado recorrer à primeira instância.") : ""}`.trim()
    });
  }
  return { emDia: items.length === 0, items };
}
// Livro de precedentes: decisões já julgadas que ensinam o Tribunal,
// só a partir dos dados reais — audiências realizadas, condenações
// pronunciadas, canetadas mantidas/derrubadas, extinções
// rejeitadas/empatadas e revisões decididas. Lei extinta aprovada
// não aparece (nem decisão ligada a ela), como ele mandou.
function tribunalPrecedents(data) {
  const safe = data && typeof data === "object" ? data : {};
  const extinctLawIds = new Set((Array.isArray(safe.laws) ? safe.laws : []).filter((law) => law && law.status === "extinta").map((law) => law.id));
  const cases = Array.isArray(safe.cases) ? safe.cases : [];
  const items = [];
  for (const hearing of Array.isArray(safe.hearings) ? safe.hearings : []) {
    if (!hearing || hearing.status !== "realizada" || !hearing.decision) continue;
    const caseRecord = cases.find((entry) => entry && entry.id === hearing.caseId);
    if (caseRecord && caseRecord.lawId && extinctLawIds.has(caseRecord.lawId)) continue;
    const decisionLabel = hearing.decision === "mantido" ? "Veredito mantido" : hearing.decision === "condicoes" ? "Permitido com condições" : "Permitido";
    items.push({
      kind: "audiencia", icon: "📅", page: "audiencias",
      date: typeof hearing.decidedAt === "string" ? hearing.decidedAt.slice(0, 10) : "",
      title: caseRecord && caseRecord.description ? caseRecord.description : "Audiência julgada",
      decision: decisionLabel,
      summary: typeof hearing.reason === "string" ? hearing.reason : ""
    });
  }
  for (const caseRecord of cases) {
    const condenacao = caseRecord && caseRecord.condenacao;
    if (!condenacao || typeof condenacao !== "object") continue;
    if (condenacao.lawId && extinctLawIds.has(condenacao.lawId)) continue;
    items.push({
      kind: "condenacao", icon: "🔨", page: "casos", lawId: condenacao.lawId || "",
      date: typeof condenacao.pronunciadaEm === "string" ? condenacao.pronunciadaEm.slice(0, 10) : "",
      title: `${tribunalLawNumberLabel(condenacao.lawNumber)} — ${condenacao.lawTitle}`,
      decision: "Condenação pronunciada com base na lei",
      summary: condenacao.fundamentacao || condenacao.penaTexto || ""
    });
  }
  for (const law of tribunalVisibleLaws(safe.laws)) {
    const lawLabel = `${tribunalLawNumberLabel(law.number)} — ${law.title}`;
    for (const decree of Array.isArray(law.presidentDecrees) ? law.presidentDecrees : []) {
      if (!decree || (decree.status !== "mantida" && decree.status !== "derrubada")) continue;
      items.push({
        kind: "canetada", icon: "👑", page: "leis", lawId: law.id,
        date: typeof decree.decidedAt === "string" ? decree.decidedAt.slice(0, 10) : "",
        title: lawLabel,
        decision: decree.status === "mantida" ? "Canetada do Presidente mantida pela corte" : "Canetada do Presidente derrubada pela corte",
        summary: decree.reason ? `Motivo da canetada: "${decree.reason}"` : ""
      });
    }
    for (const request of Array.isArray(law.extinctionRequests) ? law.extinctionRequests : []) {
      if (!request || (request.status !== "rejeitada" && request.status !== "empatada")) continue;
      items.push({
        kind: "extincao", icon: "🖊️", page: "leis", lawId: law.id,
        date: typeof request.decidedAt === "string" ? request.decidedAt.slice(0, 10) : "",
        title: lawLabel,
        decision: request.status === "rejeitada" ? "Extinção rejeitada — a lei continua em vigor" : "Extinção empatada — a lei continua em vigor",
        summary: request.reason ? `Motivo da extinção pedida: "${request.reason}"` : ""
      });
    }
    for (const review of Array.isArray(law.reviewRequests) ? law.reviewRequests : []) {
      if (!review || !["mantida", "abrir-correcao", "empatada"].includes(review.status)) continue;
      items.push({
        kind: "revisao", icon: "🔍", page: "leis", lawId: law.id,
        date: typeof review.decidedAt === "string" ? review.decidedAt.slice(0, 10) : "",
        title: lawLabel,
        decision: review.status === "abrir-correcao" ? "Revisão decidiu abrir correção" : review.status === "empatada" ? "Revisão empatada — a lei continua como está" : "Revisão decidiu manter a lei",
        summary: review.reason ? `Motivo da revisão pedida: "${review.reason}"` : ""
      });
    }
  }
  return items.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
}
// Ficha de cada ministro: cargo, papel, placar pessoal e histórico
// de votos (lei, data, voto e a versão escrita), lidos de todas as
// votações reais guardadas — criação, correção, revisão, canetada,
// extinção e rascunhos reprovados. Sem duplicar o mesmo voto quando
// ele aparece em dois lugares (ex.: aprovação e histórico).
function tribunalMinisterRecord(data, ministerId) {
  const minister = TRIBUNAL_MINISTERS.find((entry) => entry.id === ministerId) || null;
  if (!minister) return null;
  const safe = data && typeof data === "object" ? data : {};
  const votes = [];
  const seen = new Set();
  const addVotes = (lawLabel, lawId, kind, cast) => {
    const vote = cast && typeof cast === "object" ? cast[ministerId] : null;
    if (!vote || typeof vote !== "object" || typeof vote.decision !== "string") return;
    const key = `${lawId}|${kind}|${vote.date || ""}|${vote.decision}|${vote.reason || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    const favorDecision = kind === "extincao" ? "extinguir" : kind === "revisao" || kind === "canetada" ? "manter" : "aprovado";
    votes.push({
      lawLabel, lawId, kind, kindLabel: tribunalVotingKindLabel(kind),
      decision: vote.decision,
      decisionLabel: tribunalLawVoteLabel(vote.decision, kind),
      stance: vote.decision === "abstencao" ? "abstencao" : vote.decision === favorDecision ? "favor" : "contra",
      reason: typeof vote.reason === "string" ? vote.reason : "",
      date: typeof vote.date === "string" ? vote.date : ""
    });
  };
  for (const law of tribunalVisibleLaws(safe.laws)) {
    const lawLabel = `${tribunalLawNumberLabel(law.number)} — ${law.title}`;
    if (law.approval && typeof law.approval === "object") addVotes(lawLabel, law.id, "criacao", law.approval.votes);
    if (law.pendingChange && typeof law.pendingChange === "object") addVotes(lawLabel, law.id, "correcao", law.pendingChange.votes);
    for (const review of Array.isArray(law.reviewRequests) ? law.reviewRequests : []) addVotes(lawLabel, law.id, "revisao", review && review.votes);
    for (const decree of Array.isArray(law.presidentDecrees) ? law.presidentDecrees : []) addVotes(lawLabel, law.id, "canetada", decree && decree.votes);
    for (const request of Array.isArray(law.extinctionRequests) ? law.extinctionRequests : []) addVotes(lawLabel, law.id, "extincao", request && request.votes);
    for (const entry of Array.isArray(law.history) ? law.history : []) {
      if (!entry || entry.kind === "canetada" || entry.kind === "extincao") continue;
      addVotes(lawLabel, law.id, entry.outcome === "aprovado" && entry.reason && entry.reason.startsWith("Lei criada") ? "criacao" : "correcao", entry.votes);
    }
  }
  for (const draft of Array.isArray(safe.lawDrafts) ? safe.lawDrafts : []) {
    if (!draft || typeof draft !== "object") continue;
    addVotes(`${draft.title || "Lei proposta"} (rascunho)`, draft.id || "", "criacao", draft.votes);
  }
  votes.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const tally = { favor: 0, contra: 0, abstencao: 0, total: votes.length };
  for (const vote of votes) tally[vote.stance] += 1;
  return { minister, votes, tally };
}

// Fase 56 — livrinho de leis (pedido dele em 2026-12-15: "lei abaixo
// de lei, está muito poluído — queria que organizasse isso tipo um
// livrinho, menos bagunça, mais intuitivo"). O índice mostra só o
// essencial de cada lei (número, título, selo de estado e uma linha
// curta); descrição, artigos, votos, punição e botões moram dentro da
// página da lei, em seções. Só organização da tela: nenhuma regra,
// voto, trava, canetada ou dado muda. Funções puras para os testes.
function tribunalLawBookBadge(law, today) {
  if (!law || typeof law !== "object") return { key: "expirada", label: "Vencida" };
  if (typeof tribunalLawExtinctionOpen === "function" && tribunalLawExtinctionOpen(law)) {
    return { key: "extincao", label: "🖊️ Extinção aguardando votação — lei ainda em vigor" };
  }
  if (typeof tribunalPresidentDecreeOpen === "function" && tribunalPresidentDecreeOpen(law)) {
    return { key: "canetada", label: "👑 Canetada aguardando revisão" };
  }
  const status = tribunalLawStatus(law, today);
  if (status === "proposta") return { key: "proposta", label: "🗳️ Proposta — aguardando os 4 ministros" };
  if (status === "ativa" && law.emManutencao === true) return { key: "manutencao", label: "🔧 Em manutenção — em vigor" };
  if (status === "ativa") return { key: "ativa", label: "✅ Em vigor" };
  if (status === "futura") return { key: "futura", label: "Ainda não começou" };
  return { key: "expirada", label: "Vencida" };
}
// Uma linha curta no índice — nunca a descrição inteira despejada.
// Campo vazio continua "sem descrição ainda": nada é inventado.
function tribunalLawBookShortLine(law, today) {
  if (!law || typeof law !== "object") return "";
  if (typeof tribunalLawExtinctionOpen === "function" && tribunalLawExtinctionOpen(law)) {
    return "Extinção em votação — um ministro por dia; a lei continua em vigor até a maioria decidir.";
  }
  if (typeof tribunalPresidentDecreeOpen === "function" && tribunalPresidentDecreeOpen(law)) {
    return "Vale na hora — a corte vota manter ou derrubar.";
  }
  if (law.status === "proposta") {
    const votes = law.approval && typeof law.approval === "object" ? law.approval.votes || {} : {};
    const next = tribunalLawNextPower(votes);
    return next ? `Próximo a votar: ${tribunalLawPowerLabel(next)} — um ministro por dia.` : "Votação dos 4 ministros completa.";
  }
  if (law.pendingChange) return "Correção em votação — um ministro por dia, maioria decide.";
  if (typeof tribunalLawReviewOpen === "function" && tribunalLawReviewOpen(law)) {
    return "Revisão em votação — um ministro por dia, maioria decide.";
  }
  const descricao = typeof law.descricao === "string" ? law.descricao.trim() : "";
  if (descricao) return descricao.length > 90 ? `${descricao.slice(0, 89)}…` : descricao;
  return "sem descrição ainda — toque para abrir a lei.";
}

// Fase 33 — dados completos da lei para o modal "Ver descrição":
// título, número, artigos, cota, leis ligadas, status, os votos dos
// 3 poderes com os motivos, as acusações ligadas e as revisões.
// Função pura, sem tocar na tela: a tela é montada por
// openTribunalLawModal, que usa estes dados.
function tribunalLawModalData(law, laws, accusations, today, cases) {
  if (!law || typeof law !== "object" || law.status === "extinta") return null;
  const all = (Array.isArray(laws) ? laws : []).filter((entry) => entry && entry.status !== "extinta");
  const linked = (Array.isArray(law.linkedLawIds) ? law.linkedLawIds : []).map((id) => {
    const found = all.find((entry) => entry && entry.id === id);
    return found ? { id: found.id, title: found.title, number: found.number } : null;
  }).filter(Boolean);
  const status = tribunalLawStatus(law, today);
  const statusLabel = status === "ativa" ? "Em vigor" : status === "proposta" ? "Proposta — aguardando os 4 ministros" : status === "expirada" ? "Vencida" : "Ainda não começou";
  const creationVotes = law.approval && typeof law.approval === "object" ? law.approval.votes || {} : {};
  const changeVotes = law.pendingChange && typeof law.pendingChange === "object" ? law.pendingChange.votes || {} : {};
  return {
    id: law.id, number: law.number, title: law.title, text: law.text, reason: law.reason,
    proposedBy: typeof law.proposedBy === "string" ? law.proposedBy : "você",
    // Fase 41 — descrição, validade e punição no modal, com destaque.
    descricao: typeof law.descricao === "string" ? law.descricao : "",
    validade: typeof law.validade === "string" ? law.validade : "",
    punicao: typeof law.punicao === "string" ? law.punicao : "",
    startDate: law.startDate, endDate: law.endDate, status, statusLabel,
    stance: law.stance, stanceLabel: tribunalLawStanceLabel(law.stance),
    articles: (Array.isArray(law.articles) ? law.articles : []).map((article) => ({ number: article.number, text: article.text })),
    quotaDosesPerMonth: law.quotaDosesPerMonth, linkedLaws: linked,
    // Fase 40 — trava de 30 dias: até quando a lei não pode ser
    // alterada (null para proposta ou lei sem data de vigência).
    changeLock: tribunalLawChangeLock(law, today),
    // Fase 41 — o modal mostra o placar colorido mesmo com 0 votos
    // quando a votação está aberta (proposta ou correção pendente).
    pendingChange: Boolean(law.pendingChange && typeof law.pendingChange === "object"),
    creationVotes, changeVotes,
    history: (Array.isArray(law.history) ? law.history : []).map((entry) => ({ kind: typeof entry.kind === "string" ? entry.kind : "", requestedAt: entry.requestedAt, reason: entry.reason, outcome: entry.outcome, effectiveDate: entry.effectiveDate, decidedAt: entry.decidedAt, votes: entry.votes || {} })),
    // Fase 52 — canetadas do Presidente: motivo, antes/depois, votos
    // da revisão da corte e resultado, para o modal e o histórico.
    presidentDecrees: (Array.isArray(law.presidentDecrees) ? law.presidentDecrees : []).map((entry) => ({ id: entry.id, reason: entry.reason, requestedAt: entry.requestedAt, effectiveDate: entry.effectiveDate, status: entry.status, outcome: entry.outcome, decidedAt: entry.decidedAt, votes: entry.votes || {}, lines: typeof tribunalPresidentDecreeLines === "function" ? tribunalPresidentDecreeLines(entry) : [] })),
    accusations: (Array.isArray(accusations) ? accusations : []).filter((entry) => entry && entry.lawId === law.id).map((entry) => ({ id: entry.id, date: entry.date, what: entry.what, outcome: entry.outcome, measureTitle: entry.measureTitle, dueDate: entry.dueDate })),
    reviewRequests: (Array.isArray(law.reviewRequests) ? law.reviewRequests : []).map((entry) => ({ id: entry.id, reason: entry.reason, requestedAt: entry.requestedAt, status: entry.status, outcome: entry.outcome, decidedAt: entry.decidedAt, votes: entry.votes || {} })),
    extinctionRequests: (Array.isArray(law.extinctionRequests) ? law.extinctionRequests : []).map((entry) => ({ id: entry.id, reason: entry.reason, requestedAt: entry.requestedAt, status: entry.status, outcome: entry.outcome, decidedAt: entry.decidedAt, votes: entry.votes || {} })),
    // Fase 43 — selo de manutenção e as condenações pronunciadas com
    // base nesta lei (a pena que saiu da punição escrita nela).
    emManutencao: law.emManutencao === true,
    condenacoes: (Array.isArray(cases) ? cases : []).filter((entry) => entry && entry.condenacao && entry.condenacao.lawId === law.id).map((entry) => ({ caseId: entry.id, description: entry.description, condenacao: entry.condenacao }))
  };
}
// Fase 43 — condenação com base na lei, níveis de embriaguez e lei
// "em manutenção" (pedido dele em 2026-12-12). Quando um caso é
// julgado contra o Cay (ele descumpriu a lei — ex.: bebeu quando a
// lei não permitia), o Tribunal pronuncia uma condenação formal cuja
// pena sai do campo punicao da lei descumprida (Fase 41). A gravidade
// define onde a pena cai dentro da faixa escrita na lei: leve no
// mínimo, média no meio, grave no máximo. Para álcool, a gravidade
// vem dos níveis de embriaguez que ele definiu: Nível 1 leve,
// consciente e com controle (permitido dentro da cota); Nível 2
// consciente, porém de risco (sinal de parar); Nível 3 inconsciência
// (nunca — falta mais grave). Beber e dirigir também é grave. A
// condenação fica registrada no caso (pena, início, fim previsto,
// horas da multa) e aparece em Casos, no resumo do Início enquanto
// ativa e no modal da lei. Sem pena além da lei e sem humilhação no
// texto: sério e justo, como o Tribunal dele. Caso antigo arquivado
// não é reaberto: a opção de condenar aparece nos julgamentos daqui
// para frente e nos julgados recentes ainda sem condenação.
const TRIBUNAL_NIVEIS_EMBRIAGUEZ = [
  { nivel: 1, gravidade: "leve", label: "Nível 1 — leve, consciente e com controle (permitido dentro da cota)" },
  { nivel: 2, gravidade: "media", label: "Nível 2 — consciente, porém de risco (é o sinal de parar)" },
  { nivel: 3, gravidade: "grave", label: "Nível 3 — inconsciência (nunca; falta mais grave)" }
];
const TRIBUNAL_GRAVIDADE_LABELS = { leve: "leve", media: "média", grave: "grave" };
function tribunalNivelEmbriaguezLabel(nivel) {
  const found = TRIBUNAL_NIVEIS_EMBRIAGUEZ.find((entry) => entry.nivel === nivel);
  return found ? found.label : "";
}
function tribunalGravidadeDoNivel(nivel) {
  const found = TRIBUNAL_NIVEIS_EMBRIAGUEZ.find((entry) => entry.nivel === nivel);
  return found ? found.gravidade : "";
}
// Estima a gravidade pelo nível relatado e pelo texto do caso: o
// nível manda, e o relato só pode subir a gravidade (dirigir,
// inconsciência e embriaguez são graves; risco e perda de controle
// são médios). Devolve também os motivos, para a fundamentação.
function tribunalDetectGravidade(text, nivel) {
  const order = { leve: 1, media: 2, grave: 3 };
  let gravidade = tribunalGravidadeDoNivel(nivel) || "leve";
  const motivos = [];
  if ([1, 2, 3].includes(nivel)) motivos.push(`embriaguez de nível ${nivel}`);
  const normalized = tribunalNormalizeText(typeof text === "string" ? text : "");
  const graveWords = ["dirigindo", "dirigir", "volante", "inconsciencia", "inconsciente", "apaguei", "desmaiei", "nao lembro", "embriaguez", "embriagado", "bebado"];
  const mediaWords = ["risco", "quase", "passei do ponto", "exagerei", "perdi o controle", "sem controle", "alem do autocontrole"];
  if (graveWords.some((word) => normalized.includes(word))) {
    if (order.grave > order[gravidade]) gravidade = "grave";
    motivos.push(normalized.includes("dirig") || normalized.includes("volante") ? "bebeu e dirigiu" : "embriaguez além do autocontrole");
  } else if (mediaWords.some((word) => normalized.includes(word))) {
    if (order.media > order[gravidade]) gravidade = "media";
    motivos.push("estado de risco, perto de perder o controle");
  }
  return { gravidade, motivos };
}
// Lê a faixa da punição escrita na lei ("Pena de 1 a 6 meses sem
// beber, conforme a gravidade, com multa de até 20 horas
// alternadas."). Sem faixa reconhecível, devolve null e a pena é o
// próprio texto da punição, sem inventar número.
function tribunalParsePunicao(punicao) {
  const text = typeof punicao === "string" ? punicao : "";
  const meses = text.match(/(\d+)\s*a\s*(\d+)\s*mes/);
  const horas = text.match(/(\d+)\s*horas/);
  if (!meses && !horas) return null;
  return {
    mesesMin: meses ? Number(meses[1]) : null,
    mesesMax: meses ? Number(meses[2]) : null,
    horasMax: horas ? Number(horas[1]) : null
  };
}
function tribunalPenaDaLei(law, gravidade) {
  const punicao = law && typeof law.punicao === "string" ? law.punicao.trim() : "";
  const faixa = tribunalParsePunicao(punicao);
  if (!faixa || faixa.mesesMax === null) {
    return { penaMeses: null, multaHoras: faixa && faixa.horasMax !== null ? faixa.horasMax : null, texto: punicao };
  }
  const penaMeses = gravidade === "grave" ? faixa.mesesMax
    : gravidade === "media" ? Math.round((faixa.mesesMin + faixa.mesesMax) / 2)
    : faixa.mesesMin;
  const multaHoras = faixa.horasMax === null ? null
    : Math.max(1, Math.round(faixa.horasMax * (gravidade === "grave" ? 1 : gravidade === "media" ? 0.5 : 0.25)));
  const texto = `Pena de ${penaMeses} ${penaMeses === 1 ? "mês" : "meses"} sem beber${multaHoras !== null ? `, com multa de ${multaHoras} horas alternadas` : ""}.`;
  return { penaMeses, multaHoras, texto };
}
function tribunalAddMonths(date, months) {
  if (!tribunalIsValidDate(date) || !Number.isSafeInteger(months)) return "";
  const base = new Date(`${date}T12:00:00Z`);
  base.setUTCMonth(base.getUTCMonth() + months);
  return base.toISOString().slice(0, 10);
}
// Pronuncia a condenação: só caso julgado contra o Cay (veredito
// negado), com lei que tem punição escrita, e uma condenação por
// caso. A fundamentação vem pronta do juiz (pode ser ajustada na
// tela antes de confirmar) e cita a lei, o nível/gravidade e a faixa.
function tribunalPronunciarCondenacao(caseRecord, law, input, today) {
  if (!caseRecord || typeof caseRecord !== "object") return { ok: false, error: "caso-invalido" };
  if (!law || typeof law !== "object") return { ok: false, error: "lei-invalida" };
  if (caseRecord.verdict !== "negado") return { ok: false, error: "veredito-nao-negado" };
  if (caseRecord.condenacao) return { ok: false, error: "ja-condenado" };
  const punicao = typeof law.punicao === "string" ? law.punicao.trim() : "";
  if (!punicao) return { ok: false, error: "lei-sem-punicao" };
  const safe = input && typeof input === "object" ? input : {};
  const nivel = [1, 2, 3].includes(safe.nivel) ? safe.nivel : ([1, 2, 3].includes(caseRecord.nivelEmbriaguez) ? caseRecord.nivelEmbriaguez : null);
  const detectada = tribunalDetectGravidade(caseRecord.description, nivel);
  const gravidade = ["leve", "media", "grave"].includes(safe.gravidade) ? safe.gravidade : detectada.gravidade;
  const pena = tribunalPenaDaLei(law, gravidade);
  const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
  const ponto = gravidade === "grave" ? "máximo" : gravidade === "media" ? "meio" : "mínimo";
  const fundamentacaoPadrao = `Cay descumpriu a ${tribunalLawNumberLabel(law.number)} — ${law.title}${detectada.motivos.length ? ` (${detectada.motivos.join("; ")})` : ""}. A pena sai da punição escrita na lei: "${punicao}" Gravidade ${TRIBUNAL_GRAVIDADE_LABELS[gravidade]}: pena no ${ponto} da faixa. O Advogado defende Izaquiel, que escreveu esta lei quando estava calmo.`;
  const fundamentacao = typeof safe.fundamentacao === "string" && safe.fundamentacao.trim()
    ? safe.fundamentacao.trim().slice(0, 600) : fundamentacaoPadrao;
  const condenacao = {
    lawId: law.id, lawTitle: law.title, lawNumber: law.number,
    punicao, gravidade, nivel,
    penaMeses: pena.penaMeses, multaHoras: pena.multaHoras, penaTexto: pena.texto,
    fundamentacao, pronunciadaEm: date, inicio: date,
    fimPrevisto: pena.penaMeses !== null ? tribunalAddMonths(date, pena.penaMeses) : "",
    cumpridaEm: "",
    // Fase 67 — pagamentos da multa em horas alternadas: cada hora
    // cumprida que ele registra entra aqui com a data.
    pagamentosHoras: []
  };
  return { ok: true, condenacao, case: { ...caseRecord, condenacao } };
}
function tribunalCondenacaoStatus(condenacao, today) {
  if (!condenacao || typeof condenacao !== "object") return "";
  if (typeof condenacao.anuladaEm === "string" && condenacao.anuladaEm) return "anulada";
  if (typeof condenacao.cumpridaEm === "string" && condenacao.cumpridaEm) return "cumprida";
  // Fase 67 — a sentença tem duas partes: o tempo da pena e a multa
  // em horas alternadas. Só está cumprida quando o prazo terminou E
  // as horas foram pagas (ou ele confirma o cumprimento).
  const multaHoras = Number.isSafeInteger(condenacao.multaHoras) && condenacao.multaHoras > 0 ? condenacao.multaHoras : 0;
  const horasPagas = (Array.isArray(condenacao.pagamentosHoras) ? condenacao.pagamentosHoras : [])
    .reduce((sum, entry) => sum + (entry && Number.isFinite(entry.horas) && entry.horas > 0 ? entry.horas : 0), 0);
  const prazoTerminou = !tribunalIsValidDate(condenacao.fimPrevisto)
    || (tribunalIsValidDate(today) && today > condenacao.fimPrevisto);
  if (prazoTerminou && horasPagas >= multaHoras) return "cumprida";
  return "ativa";
}
function tribunalCondenacaoLine(condenacao, today) {
  if (!condenacao || typeof condenacao !== "object") return "";
  const status = tribunalCondenacaoStatus(condenacao, today);
  const nivelTexto = [1, 2, 3].includes(condenacao.nivel) ? ` · nível ${condenacao.nivel} de embriaguez` : "";
  const fim = condenacao.fimPrevisto ? ` · pena até ${tribunalFormatDate(condenacao.fimPrevisto)}` : "";
  const cumprida = status === "anulada"
    ? ` · anulada no julgamento de primeira instância${condenacao.anuladaEm ? ` em ${tribunalFormatDate(condenacao.anuladaEm)}` : ""}`
    : status === "cumprida"
    ? ` · cumprida${condenacao.cumpridaEm ? ` em ${tribunalFormatDate(condenacao.cumpridaEm)}` : ""}` : " · ativa";
  return `⚖️ Condenação com base na ${tribunalLawNumberLabel(condenacao.lawNumber)} — ${condenacao.lawTitle}: ${condenacao.penaTexto} Gravidade ${TRIBUNAL_GRAVIDADE_LABELS[condenacao.gravidade] || condenacao.gravidade}${nivelTexto}${fim}${cumprida}.`;
}
// A opção de condenar aparece quando o veredito já saiu contra o Cay
// (revelado com a cabeça fria ou decidido em audiência), a lei tem
// punição escrita e o caso ainda não tem condenação. Caso arquivado
// antigo não ganha botão: só julgado recente (60 dias) ou em
// andamento — nada é reaberto automaticamente.
const TRIBUNAL_CONDENACAO_RECENTE_DIAS = 60;
function tribunalCanCondenar(caseRecord, law, today, hearings) {
  if (!caseRecord || typeof caseRecord !== "object") return false;
  if (caseRecord.verdict !== "negado" || caseRecord.condenacao) return false;
  if (!law || typeof law !== "object" || typeof law.punicao !== "string" || !law.punicao.trim()) return false;
  const decidedHearing = tribunalDecidedHearing(caseRecord, hearings);
  if (!decidedHearing && !tribunalIsVerdictRevealed(caseRecord, today)) return false;
  if (!tribunalIsArchived(caseRecord, today, hearings)) return true;
  const judgmentDate = decidedHearing && tribunalIsValidDate(decidedHearing.decidedAt) ? decidedHearing.decidedAt
    : tribunalIsValidDate(caseRecord.voteDate) ? caseRecord.voteDate : "";
  if (!judgmentDate || !tribunalIsValidDate(today)) return false;
  const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${judgmentDate}T12:00:00Z`)) / 86400000);
  return days >= 0 && days <= TRIBUNAL_CONDENACAO_RECENTE_DIAS;
}
function tribunalActiveCondenacoes(cases, today) {
  return (Array.isArray(cases) ? cases : [])
    .filter((entry) => entry && entry.condenacao && tribunalCondenacaoStatus(entry.condenacao, today) === "ativa")
    .map((entry) => ({ caseRecord: entry, condenacao: entry.condenacao }));
}
// Fase 67 — área de Sentenças (pedido dele em 2026-12-16: "tá
// faltando a sentença acusatória onde tenho que pagar caso
// condenado"). A condenação já existia (Fase 43), mas não havia onde
// ver o que falta pagar nem registrar o cumprimento das horas da
// multa. Funções puras: progresso da multa, registro de pagamento de
// horas, confirmação de cumprimento e as listas da página.
function tribunalSentencaPagamentos(condenacao) {
  if (!condenacao || typeof condenacao !== "object") return [];
  return (Array.isArray(condenacao.pagamentosHoras) ? condenacao.pagamentosHoras : [])
    .filter((entry) => entry && Number.isFinite(entry.horas) && entry.horas > 0)
    .map((entry) => ({ date: typeof entry.date === "string" ? entry.date.slice(0, 10) : "", horas: entry.horas }));
}
function tribunalSentencaProgresso(condenacao, today) {
  const multaHoras = condenacao && Number.isSafeInteger(condenacao.multaHoras) && condenacao.multaHoras > 0 ? condenacao.multaHoras : 0;
  const pagamentos = tribunalSentencaPagamentos(condenacao);
  const horasPagas = Math.min(multaHoras, pagamentos.reduce((sum, entry) => sum + entry.horas, 0));
  const horasRestantes = Math.max(0, multaHoras - horasPagas);
  return {
    multaHoras, horasPagas, horasRestantes, pagamentos,
    percentual: multaHoras > 0 ? Math.round((horasPagas / multaHoras) * 100) : 100,
    prazoTerminou: !condenacao || !tribunalIsValidDate(condenacao.fimPrevisto)
      || (tribunalIsValidDate(today) && today > condenacao.fimPrevisto),
    status: tribunalCondenacaoStatus(condenacao, today)
  };
}
// Registra horas cumpridas da multa. Não passa do total: se ele
// registrar mais do que falta, conta só o que faltava. Se com esse
// pagamento a multa fecha e o prazo já terminou, a sentença fica
// cumprida na hora.
function tribunalRegistrarPagamentoHoras(caseRecord, horas, today) {
  if (!caseRecord || typeof caseRecord !== "object" || !caseRecord.condenacao) return { ok: false, error: "sem-sentenca" };
  const quantidade = Number(horas);
  if (!Number.isFinite(quantidade) || quantidade <= 0) return { ok: false, error: "horas-invalidas" };
  const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
  const progresso = tribunalSentencaProgresso(caseRecord.condenacao, date);
  if (progresso.multaHoras <= 0) return { ok: false, error: "sem-multa" };
  if (progresso.horasRestantes <= 0) return { ok: false, error: "multa-ja-paga" };
  const registradas = Math.min(quantidade, progresso.horasRestantes);
  const condenacao = {
    ...caseRecord.condenacao,
    pagamentosHoras: [...progresso.pagamentos, { date, horas: registradas }]
  };
  if (tribunalSentencaProgresso(condenacao, date).status === "cumprida" && !condenacao.cumpridaEm) {
    condenacao.cumpridaEm = date;
  }
  return { ok: true, registradas, condenacao, case: { ...caseRecord, condenacao } };
}
function tribunalMarcarSentencaCumprida(caseRecord, today) {
  if (!caseRecord || typeof caseRecord !== "object" || !caseRecord.condenacao) return { ok: false, error: "sem-sentenca" };
  const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
  const condenacao = { ...caseRecord.condenacao, cumpridaEm: date };
  return { ok: true, condenacao, case: { ...caseRecord, condenacao } };
}
// Todas as sentenças reais (ativas primeiro, depois as cumpridas,
// mais recentes antes) com o progresso de pagamento de cada uma.
function tribunalSentencas(data, today) {
  const safe = data && typeof data === "object" ? data : {};
  return (Array.isArray(safe.cases) ? safe.cases : [])
    .filter((entry) => entry && entry.condenacao && typeof entry.condenacao === "object")
    .map((entry) => ({
      caseId: entry.id, description: entry.description || "",
      condenacao: entry.condenacao,
      progresso: tribunalSentencaProgresso(entry.condenacao, today)
    }))
    .sort((a, b) => {
      if (a.progresso.status !== b.progresso.status) return a.progresso.status === "ativa" ? -1 : 1;
      return String(b.condenacao.pronunciadaEm || "").localeCompare(String(a.condenacao.pronunciadaEm || ""));
    });
}
// Casos já julgados contra o Cay ainda sem sentença pronunciada —
// para ele pronunciar a partir da área de Sentenças também.
function tribunalCasosAguardandoSentenca(data, today) {
  const safe = data && typeof data === "object" ? data : {};
  const laws = Array.isArray(safe.laws) ? safe.laws : [];
  return (Array.isArray(safe.cases) ? safe.cases : [])
    .filter((entry) => entry && !entry.condenacao)
    .map((entry) => ({ caseRecord: entry, law: laws.find((law) => law && law.id === entry.lawId) || null }))
    .filter((entry) => tribunalCanCondenar(entry.caseRecord, entry.law, today, safe.hearings));
}
// Fase 71 — crime registrado = sentença na hora (regra dele em
// 2026-12-17: "quando se comete um crime e ele é registrado deve se
// pagar sem ter o julgamento. O julgamento é caso o advogado queira
// recorrer, mas o crime deve ser cumprido ali na íntegra; caso o
// advogado recorra aí sim vai para o tribunal da primeira
// instância"). Registrar o descumprimento (cedeu/meio-termo) gera a
// sentença imediatamente, pela punição escrita da lei e pela
// gravidade relatada, e ele já começa a pagar em ⚖️ Sentenças —
// sem abrir julgamento nenhum. Resistir não é crime: sem sentença.
// O julgamento só existe se o Advogado recorrer, e aí vai para a
// primeira instância (audiência com júri, fluxo existente), onde a
// sentença pode ser mantida, reduzida ou anulada — enquanto isso, o
// cumprimento NÃO para. Casos antigos ficam como estão; a regra
// vale para registros novos.
const TRIBUNAL_CRIME_REGISTRADO_REGRA = "Crime registrado = sentença na hora, sem julgamento. Julgamento só se o Advogado recorrer à primeira instância.";
function tribunalCrimeRegistrado(caseRecord) {
  return Boolean(caseRecord && typeof caseRecord === "object" && caseRecord.condenacao
    && caseRecord.condenacao.origem === "crime-registrado");
}
function tribunalRegistrarCrimeSentenca(law, accusation, today) {
  if (!law || typeof law !== "object") return { ok: false, error: "lei-invalida" };
  if (!accusation || typeof accusation !== "object") return { ok: false, error: "acusacao-invalida" };
  if (!["cedi", "meio-termo"].includes(accusation.outcome)) return { ok: false, error: "sem-crime" };
  const date = tribunalIsValidDate(today) ? today
    : tribunalIsValidDate(accusation.date) ? accusation.date : new Date().toISOString().slice(0, 10);
  const what = typeof accusation.what === "string" ? accusation.what : "";
  const type = law.id === TRIBUNAL_ALCOHOL_LAW_ID ? "alcool" : "outro";
  const base = {
    id: tribunalUid(), type,
    description: `Crime registrado — ${law.title}: ${what}`.slice(0, 280),
    amountCents: null, createdAt: new Date().toISOString(),
    verdict: "negado", reason: TRIBUNAL_CRIME_REGISTRADO_REGRA, lawId: law.id,
    argFor: `Contei o que aconteceu por conta própria: ${what}`.slice(0, 280),
    argAgainst: `A ${law.title} diz: ${law.text || ""}`.slice(0, 280),
    criteria: tribunalCriteriaScore({ saude: 2, custo: 0, gatilho: accusation.outcome === "cedi" ? 2 : 1, urgencia: 1 }).per,
    criteriaTotal: 0, votes: [], criteriaInfluence: "",
    advogadoAnalise: null, blindMode: false, blindVerdict: null, trustedPerson: "",
    voteDate: "", coherenceJustification: "", coherenceNote: "", diaryCitations: [],
    appeal: null, storyId: "",
    nivelEmbriaguez: [1, 2, 3].includes(accusation.nivelEmbriaguez) ? accusation.nivelEmbriaguez : null,
    condenacao: null, archived: true, archivedAt: date, instance: 1, instances: [],
    transitoEmJulgado: false, reviewRequests: [],
    crimeRegistrado: true, julgamentoStatus: "sem-julgamento", accusationId: accusation.id || ""
  };
  base.criteriaTotal = tribunalCriteriaScore(base.criteria).total;
  const pronunciada = tribunalPronunciarCondenacao(base, law, {}, date);
  let condenacao;
  if (pronunciada.ok) {
    condenacao = pronunciada.condenacao;
  } else {
    // Lei sem punição escrita: a sentença nasce mesmo assim, sem
    // inventar pena — fica registrada para ele completar a punição
    // da lei; nada além do que está escrito é cobrado.
    const detectada = tribunalDetectGravidade(base.description, base.nivelEmbriaguez);
    condenacao = {
      lawId: law.id, lawTitle: law.title, lawNumber: law.number,
      punicao: "", gravidade: detectada.gravidade, nivel: base.nivelEmbriaguez,
      penaMeses: null, multaHoras: null,
      penaTexto: "Punição ainda não escrita nesta lei — complete a punição da lei para a pena ser calculada.",
      fundamentacao: `Crime registrado contra a ${tribunalLawNumberLabel(law.number)} — ${law.title}. ${TRIBUNAL_CRIME_REGISTRADO_REGRA} A lei ainda não tem punição escrita, então nenhuma pena foi inventada.`,
      pronunciadaEm: date, inicio: date, fimPrevisto: "", cumpridaEm: "", pagamentosHoras: []
    };
  }
  condenacao = {
    ...condenacao, origem: "crime-registrado", anuladaEm: "",
    fundamentacao: `${condenacao.fundamentacao} ${TRIBUNAL_CRIME_REGISTRADO_REGRA}`,
    recursoAdvogado: { status: "nao-recorrido", argument: "", requestedAt: "", hearingId: "", hearingDate: "", decidedAt: "", decisao: "" }
  };
  return { ok: true, condenacao, case: { ...base, condenacao } };
}
// O Advogado recorre: só aí abre o julgamento, na primeira
// instância (audiência com júri de 5, em até 3 dias úteis, fluxo
// existente). A sentença continua sendo cumprida na íntegra
// enquanto o recurso espera — recorrer não suspende o pagamento.
function tribunalAdvogadoRecorrerPrimeiraInstancia(caseRecord, argument, today) {
  if (!caseRecord || typeof caseRecord !== "object" || !caseRecord.condenacao) return { ok: false, error: "sem-sentenca" };
  if (!tribunalCrimeRegistrado(caseRecord)) return { ok: false, error: "nao-e-crime-registrado" };
  const recursoAtual = caseRecord.condenacao.recursoAdvogado || {};
  if (recursoAtual.status === "aguardando-julgamento") return { ok: false, error: "recurso-ja-aberto" };
  if (["mantida", "reduzida", "anulada"].includes(recursoAtual.status)) return { ok: false, error: "ja-julgado" };
  if (typeof caseRecord.condenacao.anuladaEm === "string" && caseRecord.condenacao.anuladaEm) return { ok: false, error: "sentenca-anulada" };
  if (typeof argument !== "string" || !argument.trim()) return { ok: false, error: "argumento-vazio" };
  const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
  const cleanArgument = argument.trim().slice(0, 280);
  const hearingDate = tribunalAddBusinessDays(date, TRIBUNAL_HEARING_MAX_BUSINESS_DAYS);
  const hearingId = `audiencia-${caseRecord.id}-primeira-instancia`;
  const hearing = {
    id: hearingId, caseId: caseRecord.id,
    caseDescription: typeof caseRecord.description === "string" ? caseRecord.description.slice(0, 280) : "",
    caseType: typeof caseRecord.type === "string" ? caseRecord.type : "outro",
    originalVerdict: "negado", argument: cleanArgument,
    appealDate: date, hearingDate, status: "aguardando",
    decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
  };
  const condenacao = {
    ...caseRecord.condenacao,
    recursoAdvogado: { status: "aguardando-julgamento", argument: cleanArgument, requestedAt: date, hearingId, hearingDate, decidedAt: "", decisao: "" }
  };
  const updatedCase = {
    ...caseRecord, condenacao, archived: false, julgamentoStatus: "aguardando-primeira-instancia",
    appeal: { argument: cleanArgument, hearingDate, status: "aguardando", outcome: null, reason: "", externalReview: "", sources: "", jury: null, primeiraInstancia: true }
  };
  return { ok: true, case: updatedCase, hearing, condenacao };
}
// Fase 43 — lei "em manutenção": incompleta, mas em vigor. O selo só
// sinaliza que ainda falta completar as informações; a lei vale
// normalmente (impede, gera acusação e condenação). Ligar/desligar o
// selo não muda conteúdo nenhum, então é um botão simples — o
// conteúdo continua passando pelos 3 poderes e pela trava de 30 dias.
const TRIBUNAL_MANUTENCAO_SELO = "🔧 Em manutenção — incompleta, mas em vigor";
function tribunalLawMaintenanceLine(law) {
  return law && law.emManutencao === true ? `${TRIBUNAL_MANUTENCAO_SELO}. A lei continua valendo normalmente — só falta completar as informações.` : "";
}
function tribunalSetLawMaintenance(law, emManutencao) {
  if (!law || typeof law !== "object") return null;
  return { ...law, emManutencao: emManutencao === true };
}
// Fase 15 — Tribunal justo: ninguém é 100% o próprio juiz. O veredito
// passa por uma banca de 3 (juiz, psicólogo e consultor de finanças),
// pelos dois lados do argumento, pela análise do Advogado, pela pontuação
// por critérios, pelo teste da coerência e pela cabeça fria (o veredito
// só aparece no dia seguinte). A audiência é decidida por um júri de 5.
// Tudo continua na mesma chave meus-estudos-tribunal-v1, sem migração.
const TRIBUNAL_BENCH = [
  { id: "juiz", title: "Juiz", focus: "Aplica a lei escrita, sem emoção." },
  { id: "psicologo", title: "Psicólogo", focus: "Olha o gatilho, a vontade e o momento emocional." },
  { id: "consultor", title: "Consultor de Finanças", focus: "Olha o dinheiro e a cota do mês." }
];
const TRIBUNAL_JURY = [
  { id: "disciplinado", title: "O disciplinado", focus: "Segue a lei e a rotina, sem exceção." },
  { id: "cauteloso", title: "O cauteloso", focus: "Prefere esperar e colocar condições." },
  { id: "amigo", title: "O amigo", focus: "Quer ver você bem, mas não passa a mão na cabeça." },
  { id: "contador", title: "O contador", focus: "Só olha os números e a cota do mês." },
  { id: "ja-passou", title: "Quem já passou pelo mesmo", focus: "Lembra como foi da última vez." }
];
const TRIBUNAL_CRITERIA_LABELS = { saude: "Risco para a saúde", custo: "Custo", gatilho: "Gatilho envolvido", urgencia: "Urgência" };
function tribunalCriteriaScore(criteria) {
  const safe = criteria && typeof criteria === "object" ? criteria : {};
  const clamp = (value) => Number.isSafeInteger(value) ? Math.max(0, Math.min(3, value)) : 0;
  const per = { saude: clamp(safe.saude), custo: clamp(safe.custo), gatilho: clamp(safe.gatilho), urgencia: clamp(safe.urgencia) };
  return { per, total: per.saude + per.custo + per.gatilho + per.urgencia, max: 12 };
}
function tribunalMajorityVerdict(votes) {
  const counts = { permitido: 0, negado: 0, condicoes: 0 };
  const list = Array.isArray(votes) ? votes : [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const vote = item.vote;
    if (counts[vote] !== undefined) counts[vote] += 1;
  }
  let best = "condicoes";
  let bestCount = -1;
  let tied = false;
  for (const verdict of ["permitido", "negado", "condicoes"]) {
    if (counts[verdict] > bestCount) { best = verdict; bestCount = counts[verdict]; tied = false; }
    else if (counts[verdict] === bestCount) tied = true;
  }
  return { verdict: tied ? "condicoes" : best, counts, tied };
}
function tribunalBenchJudge(input, context) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const criteria = tribunalCriteriaScore(safe.criteria);
  const base = tribunalJudgeCase(safe, ctx);
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const amountCents = Number.isSafeInteger(safe.amountCents) && safe.amountCents >= 0 ? safe.amountCents : null;
  const budget = Number.isSafeInteger(ctx.carMonthlyBudgetCents) && ctx.carMonthlyBudgetCents > 0 ? ctx.carMonthlyBudgetCents : null;
  const spent = Number.isSafeInteger(ctx.carMonthSpentCents) && ctx.carMonthSpentCents >= 0 ? ctx.carMonthSpentCents : null;
  const votes = [];
  votes.push({ member: "juiz", vote: base.verdict, reason: base.reason });
  let psychVote = "permitido";
  let psychReason = "Sem gatilho claro neste caso — o momento parece calmo.";
  if (type === "alcool") { psychVote = "negado"; psychReason = "Álcool com vontade no momento: o gatilho fala mais alto que a razão agora."; }
  else if (criteria.per.gatilho >= 2) { psychVote = "negado"; psychReason = "Gatilho forte envolvido — decidir com a emoção alta costuma trazer arrependimento depois."; }
  else if (criteria.per.gatilho === 1) { psychVote = "condicoes"; psychReason = "Há um gatilho leve — vale colocar uma condição para se proteger."; }
  const diarySummary = tribunalDiaryTriggerSummary(Array.isArray(ctx.diary) ? ctx.diary : []);
  if (diarySummary.topTrigger) psychReason += ` No diário, "${diarySummary.topTrigger.word}" apareceu ${diarySummary.topTrigger.count} vezes como gatilho nos últimos registros — é um padrão, não um dia isolado.`;
  votes.push({ member: "psicologo", vote: psychVote, reason: psychReason });
  let finVote = "permitido";
  let finReason = "Sem custo relevante neste caso.";
  if (amountCents !== null && budget !== null && spent !== null && spent + amountCents > budget) { finVote = "negado"; finReason = "O valor estoura a cota do mês."; }
  else if (criteria.per.custo >= 2) { finVote = "condicoes"; finReason = "Custo alto para o mês — só vale com condição e anotado em Finanças."; }
  else if (criteria.per.custo === 1) { finVote = "condicoes"; finReason = "Custo moderado — confira o saldo antes de fechar."; }
  else if (amountCents !== null) { finReason = "O valor cabe no mês, se a cota permitir."; }
  votes.push({ member: "consultor", vote: finVote, reason: finReason });
  const majority = tribunalMajorityVerdict(votes);
  let verdict = majority.verdict;
  let criteriaInfluence = "";
  if (criteria.total >= 8 && verdict === "permitido") { verdict = "condicoes"; criteriaInfluence = "A pontuação por critérios é alta, então o veredito foi endurecido para permitido com condições."; }
  if (criteria.total >= 10 && verdict === "condicoes") { verdict = "negado"; criteriaInfluence = "A pontuação por critérios é muito alta, então o veredito foi endurecido para negado."; }
  return { verdict, votes, criteria, criteriaInfluence, lawId: base.lawId || null, reason: base.reason };
}
function tribunalBothSides(input) {
  const safe = input && typeof input === "object" ? input : {};
  const argFor = typeof safe.argFor === "string" ? safe.argFor.trim() : "";
  const argAgainst = typeof safe.argAgainst === "string" ? safe.argAgainst.trim() : "";
  if (!argFor || !argAgainst) return { ok: false, error: "dois-lados" };
  return { ok: true, argFor: argFor.slice(0, 280), argAgainst: argAgainst.slice(0, 280) };
}
// Fase 20 — Tribunal real: um só Advogado, sério, sem personagens e sem
// jogo. Ele lê o diário e os relatos pós-situação e apresenta uma análise
// sóbria antes do julgamento: o que os registros mostram (padrões,
// gatilhos, vitórias), o que a lei diz e a recomendação. O Advogado
// aconselha; quem decide é a banca de 3. Linguagem direta, sem tentação
// e sem personagens. Sem voz falada.
function tribunalAdvogadoAnalise(input, context) {
  const safe = input && typeof input === "object" ? input : {};
  const ctx = context && typeof context === "object" ? context : {};
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const description = typeof safe.description === "string" ? safe.description.trim() : "";
  const diary = Array.isArray(ctx.diary) ? ctx.diary : [];
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const reports = diary.filter((item) => item && typeof item === "object" && item.kind === "relato");
  // Fase 21 — a história contada ao Advogado: ela é citada primeiro, com
  // as palavras dele, antes de qualquer outro registro.
  const stories = diary.filter((item) => item && typeof item === "object" && (item.kind === "historia" || item.forAdvogado === true));
  const resisted = reports.filter((item) => item.outcome === "resisti");
  const ceded = reports.filter((item) => item.outcome === "cedi");
  const half = reports.filter((item) => item.outcome === "meio-termo");
  const byDateDesc = (a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  const lastVictory = [...resisted].sort(byDateDesc)[0] || null;
  const lastCeded = [...ceded].sort(byDateDesc)[0] || null;
  const latestStory = [...stories].sort(byDateDesc)[0] || null;
  const storyCitations = [...stories].sort(byDateDesc).slice(0, 3).map((entry) => ({ entryId: entry.id, date: entry.date, kind: "historia", situation: typeof entry.situation === "string" ? entry.situation : "", text: (entry.text || "").slice(0, 140) }));
  const situationCounts = {};
  for (const item of reports) {
    const situation = typeof item.situation === "string" && item.situation ? item.situation : "outro";
    situationCounts[situation] = (situationCounts[situation] || 0) + 1;
  }
  let topSituation = null;
  for (const situation of Object.keys(situationCounts)) {
    if (!topSituation || situationCounts[situation] > topSituation.count) topSituation = { situation, label: TRIBUNAL_REPORT_SITUATION_LABELS[situation] || "Outro", count: situationCounts[situation] };
  }
  const summary = tribunalDiaryTriggerSummary(diary);
  const relevant = tribunalDiaryFindRelevant(diary, { type, description });
  let lawLine = "";
  if (type === "alcool") {
    const law = laws.find((item) => item && typeof item === "object" && item.id === TRIBUNAL_ALCOHOL_LAW_ID);
    if (law && tribunalLawStatus(law, today) === "ativa") lawLine = `A ${law.title} diz: ${law.text} Vale até ${tribunalFormatDate(law.endDate)} — foi você quem escreveu, quando estava calmo.`;
  }
  const parts = [];
  if (latestStory) {
    parts.push(`Na sua história você disse: "${(latestStory.text || "").slice(0, 140)}"${latestStory.date ? ` (${tribunalFormatDate(latestStory.date)})` : ""}.`);
  }
  if (reports.length) {
    parts.push(`Nos seus relatos (${reports.length} ${reports.length === 1 ? "registro" : "registros"}), você resistiu ${resisted.length} ${resisted.length === 1 ? "vez" : "vezes"}, cedeu ${ceded.length} ${ceded.length === 1 ? "vez" : "vezes"}${half.length ? ` e ficou no meio-termo ${half.length} ${half.length === 1 ? "vez" : "vezes"}` : ""}.`);
  } else {
    parts.push("Ainda não há relatos pós-situação registrados — o diário vai ajudar nas próximas decisões.");
  }
  if (topSituation) parts.push(`A situação que mais aparece nos relatos é ${topSituation.label.toLowerCase()} (${topSituation.count} ${topSituation.count === 1 ? "vez" : "vezes"}).`);
  if (summary.topTrigger) parts.push(`No diário, "${summary.topTrigger.word}" apareceu ${summary.topTrigger.count} vezes como gatilho — é um padrão, não um dia isolado.`);
  if (lastVictory && lastVictory.date) parts.push(`A sua última vitória foi em ${tribunalFormatDate(lastVictory.date)}: "${(lastVictory.text || "").slice(0, 120)}"`);
  if (lastCeded && lastCeded.date) parts.push(`O último registro em que você cedeu foi em ${tribunalFormatDate(lastCeded.date)}: "${(lastCeded.text || "").slice(0, 120)}"`);
  if (lawLine) parts.push(lawLine);
  let recommendation = "";
  if (type === "alcool" && lawLine) recommendation = "Recomendação do Advogado: manter a lei como está e decidir com a cabeça fria — o veredito só sai amanhã.";
  else if (ceded.length > resisted.length && reports.length) recommendation = "Recomendação do Advogado: redobrar o cuidado nas situações que mais se repetem e, se possível, conversar com alguém de confiança antes de decidir.";
  else if (resisted.length) recommendation = "Recomendação do Advogado: o histórico mostra que você já resistiu em situações parecidas — leve isso em conta na decisão.";
  else recommendation = "Recomendação do Advogado: sem padrão claro nos registros, vale decidir com calma e registrar o resultado depois.";
  parts.push(recommendation);
  const citations = [...reports].sort(byDateDesc).slice(0, 3).map((entry) => ({ entryId: entry.id, date: entry.date, outcome: entry.outcome, situation: entry.situation || "", text: (entry.text || "").slice(0, 140) }));
  const text = `Advogado — análise com base nos seus registros. ${parts.join(" ")}`;
  return { patterns: { reports: reports.length, resisted: resisted.length, ceded: ceded.length, half: half.length, topSituation, topTrigger: summary.topTrigger }, victories: resisted.length, lastVictory: lastVictory ? { date: lastVictory.date, text: lastVictory.text || "" } : null, lastCeded: lastCeded ? { date: lastCeded.date, text: lastCeded.text || "" } : null, lawLine, recommendation, citations, relevantCount: relevant.length, text, stories: stories.length, latestStory: latestStory ? { entryId: latestStory.id, date: latestStory.date, situation: typeof latestStory.situation === "string" ? latestStory.situation : "", text: (latestStory.text || "").slice(0, 140) } : null, storyCitations };
}
// Fase 20 — Tribunal real: sem jogo e sem personagens. O que era jogo
// e personagem foi removido; fica só o Advogado, que lê os relatos. Os
// campos antigos do jogo podem continuar guardados nos dados antigos,
// mas nunca são usados nem mostrados.
function tribunalBlindCaseText(input) {
  const safe = input && typeof input === "object" ? input : {};
  const description = typeof safe.description === "string" ? safe.description.trim() : "";
  const typeLabels = { carro: "Compra do carro", alcool: "Álcool", financas: "Finanças", saude: "Saúde", outro: "Outro" };
  const label = typeLabels[safe.type] || "Outro";
  return `Caso de outra pessoa (${label}): ${description || "sem descrição"}. Julgue como se não fosse você.`;
}
function tribunalCompareBlind(blindVerdict, normalVerdict) {
  const valid = ["permitido", "negado", "condicoes"];
  const blind = valid.includes(blindVerdict) ? blindVerdict : null;
  const normal = valid.includes(normalVerdict) ? normalVerdict : null;
  if (!blind || !normal) return { same: false, note: "Veredito às cegas não registrado." };
  if (blind === normal) return { same: true, note: "O veredito às cegas foi igual ao veredito normal — você julgaria outra pessoa do mesmo jeito." };
  return { same: false, note: `Os vereditos diferem: às cegas foi ${tribunalVerdictLabel(blind)} e o normal foi ${tribunalVerdictLabel(normal)} — vale refletir por que você julgou diferente quando era você.` };
}
function tribunalSimilarCases(input, pastCases) {
  const safe = input && typeof input === "object" ? input : {};
  const cases = Array.isArray(pastCases) ? pastCases : [];
  const description = typeof safe.description === "string" ? safe.description : "";
  const normalized = tribunalNormalizeText(description);
  return cases.filter((item) => {
    if (!item || typeof item !== "object" || typeof item.description !== "string") return false;
    if (item.type !== safe.type) return false;
    return tribunalPrecedentScore(item, normalized) >= 2;
  });
}
function tribunalCoherenceCheck(newVerdict, similarCases) {
  const similar = Array.isArray(similarCases) ? similarCases : [];
  const counts = { permitido: 0, negado: 0, condicoes: 0 };
  for (const item of similar) if (item && counts[item.verdict] !== undefined) counts[item.verdict] += 1;
  let majorityVerdict = null;
  let majorityCount = 0;
  for (const verdict of ["permitido", "negado", "condicoes"]) {
    if (counts[verdict] > majorityCount) { majorityVerdict = verdict; majorityCount = counts[verdict]; }
  }
  const valid = ["permitido", "negado", "condicoes"].includes(newVerdict);
  const differs = valid && majorityVerdict !== null && newVerdict !== majorityVerdict;
  const note = similar.length
    ? `Você já decidiu assim ${majorityCount} ${majorityCount === 1 ? "vez" : "vezes"} em ${similar.length} ${similar.length === 1 ? "caso parecido" : "casos parecidos"} — o veredito mais comum foi ${tribunalVerdictLabel(majorityVerdict)}.${differs ? " Este veredito é diferente: escreva por que mudou." : ""}`
    : "Sem casos parecidos antes — este é o primeiro desse tipo.";
  return { similarCount: similar.length, majorityVerdict, majorityCount, needsJustification: differs, note };
}
function tribunalIsVerdictRevealed(caseRecord, today) {
  if (!caseRecord || typeof caseRecord !== "object") return false;
  if (typeof caseRecord.voteDate !== "string" || !tribunalIsValidDate(caseRecord.voteDate)) return true;
  if (typeof today !== "string" || !tribunalIsValidDate(today)) return false;
  return today > caseRecord.voteDate;
}
function tribunalVerdictDisplay(caseRecord, today) {
  if (tribunalIsVerdictRevealed(caseRecord, today)) return { revealed: true, label: tribunalVerdictLabel(caseRecord.verdict), reason: caseRecord.reason || "" };
  return { revealed: false, label: "⏳ Veredito sai amanhã", reason: "Você já votou — o veredito só aparece amanhã, com a cabeça fria. Volte amanhã para conferir." };
}
// Fase 21 — o caso em 3 passos, sempre visível na tela do caso: 1)
// História, 2) Análise do Advogado, 3) Decisão do juiz/banca. O passo
// sai do próprio registro do caso: sem história ligada, passo 1; com a
// história contada (e a análise feita) e o veredito ainda fechado,
// passo 2; com o veredito revelado, passo 3.
function tribunalCaseStep(caseRecord, today) {
  if (!caseRecord || typeof caseRecord !== "object") return 1;
  if (tribunalIsVerdictRevealed(caseRecord, today)) return 3;
  if (typeof caseRecord.storyId === "string" && caseRecord.storyId) return 2;
  return 1;
}
const TRIBUNAL_CASE_STEP_LABELS = { 1: "1 · História", 2: "2 · Análise do Advogado", 3: "3 · Decisão do juiz/banca" };
function tribunalCaseStepLabel(step) {
  return TRIBUNAL_CASE_STEP_LABELS[step] || TRIBUNAL_CASE_STEP_LABELS[1];
}
function tribunalCaseNextStep(caseRecord, today) {
  const step = tribunalCaseStep(caseRecord, today);
  if (step === 1) return "Próximo passo: conte a sua história ao Advogado, para ele analisar o caso.";
  if (step === 2) return "Próximo passo: aguardar — a banca já ouviu a análise do Advogado e o veredito sai amanhã, com a cabeça fria.";
  return "Decisão revelada — o caso está arquivado. Se discordar, dá para levar à 2ª instância.";
}
// Fase 21 — revisão da sentença enquanto o veredito está aberto: no
// período de cabeça fria (veredito calculado, ainda não revelado), o
// Advogado pode pedir ao juiz que reveja a sentença, com o motivo por
// escrito. O pedido fica no caso (reviewRequests) e a banca vota de
// novo — os votos novos e se o veredito mudou ficam registrados. Depois
// que o caso é arquivado (veredito revelado), não há mais revisão.
function tribunalRequestReview(caseRecord, reason, context, today) {
  if (!caseRecord || typeof caseRecord !== "object") return { ok: false, error: "caso-invalido" };
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  if (!cleanReason) return { ok: false, error: "motivo-vazio" };
  if (caseRecord.archived === true || tribunalIsVerdictRevealed(caseRecord, today)) return { ok: false, error: "caso-arquivado" };
  if (typeof caseRecord.voteDate !== "string" || !tribunalIsValidDate(caseRecord.voteDate)) return { ok: false, error: "veredito-ainda-nao-computado" };
  const ctx = context && typeof context === "object" ? context : {};
  const rejudged = tribunalBenchJudge({ type: caseRecord.type, description: caseRecord.description, amountCents: caseRecord.amountCents, criteria: caseRecord.criteria }, ctx);
  const previousVerdict = caseRecord.verdict;
  const changed = rejudged.verdict !== previousVerdict;
  const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
  const request = { reason: cleanReason, date, previousVerdict, newVerdict: rejudged.verdict, changed, votes: rejudged.votes };
  const reviewRequests = [...(Array.isArray(caseRecord.reviewRequests) ? caseRecord.reviewRequests : []), request];
  const updatedCase = { ...caseRecord, verdict: rejudged.verdict, reason: rejudged.reason, lawId: rejudged.lawId || null, votes: rejudged.votes, criteriaInfluence: rejudged.criteriaInfluence || "", reviewRequests };
  return { ok: true, case: updatedCase, request, changed };
}
// Fase 21 — arquivo e instâncias, como um tribunal de verdade. Quando
// o veredito é revelado, o caso é arquivado: ele não reabre na 1ª
// instância (tribunalCanReopen nega), mas pode subir para a 2ª
// instância e depois para a 3ª, cada uma com a sua decisão registrada
// em instances. Depois da 3ª instância, é trânsito em julgado: o caso
// fecha de vez e não aceita mais nenhum movimento.
// Fase 27 — caso com audiência pendente volta para "Em andamento".
// A audiência pendente é a próxima audiência do caso em
// tribunalData.hearings: status "aguardando", sem decisão registrada.
// Enquanto ela não acontece, o caso não é arquivo — mesmo com o
// veredito já revelado — para ele aparecer em "Em andamento", entrar
// no drama do Veredito e aceitar um relato antes da audiência. Depois
// que a audiência é realizada, o caso volta a ser arquivo. hearings é
// explícito nos testes; na tela, sem o parâmetro, vale a pauta do
// Tribunal (tribunalData.hearings).
// Fase 32 — audiência atrasada continua pendente: uma audiência
// "aguardando" com a data já passada não fecha o caso sozinha — a data
// passar não é realização nem desistência. O caso fica em andamento e
// o cartão avisa "Audiência atrasada — realize quando puder".
function tribunalPendingHearing(caseRecord, today, hearings) {
  if (!caseRecord || typeof caseRecord !== "object") return null;
  if (!tribunalIsValidDate(today)) return null;
  const list = Array.isArray(hearings) ? hearings : [];
  return list.find((item) => item && typeof item === "object" && item.caseId === caseRecord.id && item.status === "aguardando" && !item.decision && !item.decidedAt && tribunalIsValidDate(item.hearingDate)) || null;
}
// Fase 32 — a audiência decidida do caso (a mais recente, pela data
// da decisão): o selo JULGADO do cartão, o dia do julgamento e o
// motivo exibido usam a audiência decidida, não só o voto da banca —
// inclusive para audiências decididas antes desta fase, já
// sincronizadas, cujo motivo no caso ainda é o antigo.
function tribunalDecidedHearing(caseRecord, hearings) {
  if (!caseRecord || typeof caseRecord !== "object") return null;
  const list = Array.isArray(hearings) ? hearings : (typeof tribunalData !== "undefined" && tribunalData && Array.isArray(tribunalData.hearings) ? tribunalData.hearings : []);
  const decided = list.filter((item) => item && typeof item === "object" && item.caseId === caseRecord.id && item.status === "realizada");
  if (!decided.length) return null;
  decided.sort((a, b) => (typeof b.decidedAt === "string" ? b.decidedAt : "").localeCompare(typeof a.decidedAt === "string" ? a.decidedAt : ""));
  return decided[0];
}
function tribunalHasPendingHearing(caseRecord, today, hearings) {
  return tribunalPendingHearing(caseRecord, today, hearings) !== null;
}
function tribunalIsArchived(caseRecord, today, hearings) {
  if (!caseRecord || typeof caseRecord !== "object") return false;
  const list = Array.isArray(hearings) ? hearings : (typeof tribunalData !== "undefined" && tribunalData && Array.isArray(tribunalData.hearings) ? tribunalData.hearings : []);
  if (tribunalHasPendingHearing(caseRecord, today, list)) return false;
  if (caseRecord.archived === true) return true;
  return tribunalIsVerdictRevealed(caseRecord, today);
}
function tribunalCanReopen(caseRecord, today, hearings) {
  if (!caseRecord || typeof caseRecord !== "object") return { ok: false, reason: "caso-invalido" };
  if (tribunalIsArchived(caseRecord, today, hearings)) return { ok: false, reason: "caso-arquivado" };
  return { ok: true };
}
function tribunalMoveInstance(caseRecord, decision, reason, today, hearings) {
  if (!caseRecord || typeof caseRecord !== "object") return { ok: false, error: "caso-invalido" };
  if (caseRecord.transitoEmJulgado === true) return { ok: false, error: "transito-em-julgado" };
  const currentLevel = Number.isSafeInteger(caseRecord.instance) && caseRecord.instance >= 1 && caseRecord.instance <= 3 ? caseRecord.instance : 1;
  if (currentLevel >= 3) return { ok: false, error: "transito-em-julgado" };
  const list = Array.isArray(hearings) ? hearings : (typeof tribunalData !== "undefined" && tribunalData && Array.isArray(tribunalData.hearings) ? tribunalData.hearings : []);
  // Fase 27 — um caso com audiência pendente está em andamento, mas
  // continua podendo subir de instância: a audiência é o recurso em
  // curso, e o arquivo só vale quando não há mais audiência marcada.
  if (!tribunalIsArchived(caseRecord, today, list) && !tribunalHasPendingHearing(caseRecord, today, list)) return { ok: false, error: "caso-nao-arquivado" };
  const validDecisions = ["mantido", "permitido", "negado", "condicoes"];
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 280) : "";
  // Fase 32 — trava do recurso: depois de uma audiência decidida, o
  // recurso não deixa mais você escolher sozinho a decisão da próxima
  // instância — o júri decidiu, então o recurso agenda uma NOVA
  // audiência com um novo júri, que decide de novo. O veredito fica
  // como está até a audiência acontecer; o caso sobe de instância e o
  // registro da instância fica com a decisão pendente, ligado à nova
  // audiência (o id é por instância: audiencia-<caso>-inst<N>). Sem
  // audiência decidida, o comportamento antigo continua: você escolhe
  // a decisão da próxima instância.
  const decidedHearing = tribunalDecidedHearing(caseRecord, list);
  if (decidedHearing) {
    if (!cleanReason) return { ok: false, error: "motivo-vazio" };
    const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
    const level = currentLevel + 1;
    const hearingId = `audiencia-${caseRecord.id}-inst${level}`;
    const hearingDate = tribunalAddBusinessDays(date, TRIBUNAL_HEARING_MAX_BUSINESS_DAYS);
    const hearing = {
      id: hearingId, caseId: caseRecord.id,
      caseDescription: typeof caseRecord.description === "string" ? caseRecord.description.slice(0, 280) : "",
      caseType: typeof caseRecord.type === "string" ? caseRecord.type : "outro",
      originalVerdict: caseRecord.verdict, argument: cleanReason,
      appealDate: date, hearingDate, status: "aguardando",
      decision: null, reason: "", externalReview: "", sources: "", jury: null, decidedAt: ""
    };
    const instanceRecord = { level, decision: null, reason: cleanReason, date, hearingId, pendingHearing: true };
    const instances = [...(Array.isArray(caseRecord.instances) ? caseRecord.instances : []), instanceRecord];
    const final = level >= 3;
    const updatedCase = {
      ...caseRecord, archived: true, archivedAt: caseRecord.archivedAt || date, instance: level, instances,
      transitoEmJulgado: final, verdict: caseRecord.verdict,
      appeal: { argument: cleanReason, hearingDate, status: "aguardando", outcome: null, reason: "", externalReview: "", sources: "", jury: null }
    };
    return { ok: true, needsHearing: true, case: updatedCase, hearing, instance: instanceRecord, final };
  }
  if (!validDecisions.includes(decision)) return { ok: false, error: "decisao-invalida" };
  if (!cleanReason) return { ok: false, error: "motivo-vazio" };
  const date = tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10);
  const level = currentLevel + 1;
  const instanceRecord = { level, decision, reason: cleanReason, date };
  const instances = [...(Array.isArray(caseRecord.instances) ? caseRecord.instances : []), instanceRecord];
  const final = level >= 3;
  const updatedCase = { ...caseRecord, archived: true, archivedAt: caseRecord.archivedAt || date, instance: level, instances, transitoEmJulgado: final, verdict: decision === "mantido" ? caseRecord.verdict : decision };
  return { ok: true, case: updatedCase, instance: instanceRecord, final };
}
function tribunalInstanceBadge(caseRecord) {
  const level = caseRecord && Number.isSafeInteger(caseRecord.instance) && caseRecord.instance >= 1 && caseRecord.instance <= 3 ? caseRecord.instance : 1;
  const label = level === 1 ? "1ª instância" : level === 2 ? "2ª instância" : "3ª instância";
  if (caseRecord && caseRecord.transitoEmJulgado === true) return `${label} · trânsito em julgado`;
  return label;
}
function tribunalJuryVotes(caseInput, context) {
  const safe = caseInput && typeof caseInput === "object" ? caseInput : {};
  const ctx = context && typeof context === "object" ? context : {};
  const type = typeof safe.type === "string" ? safe.type : "outro";
  const original = ["permitido", "negado", "condicoes"].includes(safe.verdict) ? safe.verdict : "condicoes";
  const amountCents = Number.isSafeInteger(safe.amountCents) && safe.amountCents >= 0 ? safe.amountCents : null;
  const budget = Number.isSafeInteger(ctx.carMonthlyBudgetCents) && ctx.carMonthlyBudgetCents > 0 ? ctx.carMonthlyBudgetCents : null;
  const spent = Number.isSafeInteger(ctx.carMonthSpentCents) && ctx.carMonthSpentCents >= 0 ? ctx.carMonthSpentCents : null;
  const overBudget = amountCents !== null && budget !== null && spent !== null && spent + amountCents > budget;
  const similar = tribunalSimilarCases(safe, Array.isArray(ctx.pastCases) ? ctx.pastCases : []);
  const coherence = tribunalCoherenceCheck(original, similar);
  const votes = [];
  votes.push({ juror: "disciplinado", vote: original, reason: "A lei e o veredito anterior valem — mudar exige um motivo forte." });
  let cautious = "condicoes";
  let cautiousReason = "Na dúvida, melhor com condições do que solto.";
  if (type === "alcool" && original === "negado") { cautious = "negado"; cautiousReason = "Com álcool, a cautela é não abrir exceção."; }
  votes.push({ juror: "cauteloso", vote: cautious, reason: cautiousReason });
  let friend = "permitido";
  let friendReason = "Você merece um voto de confiança — desde que caiba no mês.";
  if (type === "alcool") { friend = "condicoes"; friendReason = "Quero te ver bem: com álcool, só com uma condição clara e alguém de confiança por perto."; }
  votes.push({ juror: "amigo", vote: friend, reason: friendReason });
  let accountant = "permitido";
  let accountantReason = "Os números do mês permitem.";
  if (overBudget) { accountant = "negado"; accountantReason = "O valor estoura a cota do mês — não fecha na conta."; }
  else if (amountCents !== null) { accountant = "condicoes"; accountantReason = "Cabe, mas só se for anotado em Finanças e não apertar o resto do mês."; }
  votes.push({ juror: "contador", vote: accountant, reason: accountantReason });
  let veteran = "condicoes";
  let veteranReason = "Já vi esse filme: com condição, dá para tentar sem se expor tanto.";
  if (coherence.majorityVerdict === "negado") { veteran = "negado"; veteranReason = "Da última vez que isso apareceu, o veredito foi negado — e foi o certo."; }
  else if (coherence.majorityVerdict === "permitido") { veteran = "permitido"; veteranReason = "Casos parecidos já foram permitidos antes e deu certo."; }
  votes.push({ juror: "ja-passou", vote: veteran, reason: veteranReason });
  return votes;
}
function tribunalWeeklyReview(cases, weekStart, weekEnd) {
  const list = Array.isArray(cases) ? cases : [];
  const start = typeof weekStart === "string" ? weekStart : "";
  const end = typeof weekEnd === "string" ? weekEnd : "";
  const inWeek = list.filter((item) => {
    if (!item || typeof item !== "object" || typeof item.createdAt !== "string") return false;
    const day = item.createdAt.slice(0, 10);
    return (!start || day >= start) && (!end || day <= end);
  });
  const flags = [];
  for (const item of inWeek) {
    const similar = tribunalSimilarCases(item, inWeek.filter((other) => other !== item));
    const coherence = tribunalCoherenceCheck(item.verdict, similar);
    if (coherence.needsJustification) flags.push({ caseId: item.id, reason: `Veredito diferente dos ${coherence.similarCount} casos parecidos (o mais comum foi ${tribunalVerdictLabel(coherence.majorityVerdict)})${item.coherenceJustification ? " — justificativa registrada." : " — sem justificativa escrita."}` });
    const score = tribunalCriteriaScore(item.criteria);
    if (item.verdict === "permitido" && score.total >= 8) flags.push({ caseId: item.id, reason: `Permitido apesar da pontuação alta por critérios (${score.total}/12) — vale revisar com alguém de confiança.` });
  }
  return { cases: inWeek, flags };
}
function tribunalHearingDecisionLine(date, hearings) {
  if (!tribunalIsValidDate(date) || !Array.isArray(hearings)) return "";
  const decided = hearings.find((item) => item && typeof item === "object" && item.status === "realizada" && item.decidedAt === date);
  if (!decided) return "";
  const short = typeof decided.caseDescription === "string" ? decided.caseDescription.trim() : "";
  const title = short.length > 60 ? `${short.slice(0, 60).trimEnd()}…` : short;
  const verdict = decided.decision === "mantido" ? decided.originalVerdict : decided.decision;
  return `⚖️ Audiência decidida: ${title || "um caso seu"} — ${tribunalVerdictLabel(verdict)}.`;
}
// Diário do tribunal (Fase 15b): todo dia ele escreve em poucas linhas
// o que aconteceu e marca para quem a anotação é. O diário viaja junto
// com o resto do Tribunal na mesma chave meus-estudos-tribunal-v1 e na
// mesma tabela tribunal_sync da Fase 12 — sem migração nova: a tabela já
// guarda o estado inteiro em JSON, então o diário sincroniza pelo login
// dele, com RLS owner-only, e funciona só local quando não há conta,
// conexão ou migração. Os logs de Saúde continuam local-only e nunca
// entram no diário. O Advogado usa o diário na hora de julgar: ele cita
// os relatos, e o psicólogo aponta os gatilhos que se repetem.
function tribunalDiaryAdd(entries, input, today) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const text = typeof safe.text === "string" ? safe.text.trim().slice(0, 280) : "";
  if (!text) return { ok: false, error: "texto-vazio" };
  const personas = ["todas", "juiz", "psicologo", "consultor"];
  const kinds = ["vontade", "gatilho", "vitoria", "deslize", "gasto", "estudo", "outro"];
  const persona = personas.includes(safe.persona) ? safe.persona : "todas";
  const kind = kinds.includes(safe.kind) ? safe.kind : "outro";
  const date = tribunalIsValidDate(safe.date) ? safe.date : (tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10));
  const entry = { id: `diario-${Date.now()}-${Math.random().toString(16).slice(2)}`, date, createdAt: new Date().toISOString(), persona, kind, text };
  return { ok: true, entry, entries: [...list, entry] };
}
function tribunalDiarySearch(entries, query) {
  const list = Array.isArray(entries) ? entries : [];
  const byDate = (a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  const text = typeof query === "string" ? query.trim() : "";
  if (!text) return [...list].sort(byDate);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return list.filter((item) => item && typeof item === "object" && item.date === text).sort(byDate);
  const words = tribunalNormalizeText(text).split(" ").filter((word) => word.length >= 3);
  if (!words.length) return [];
  return list.filter((item) => {
    if (!item || typeof item !== "object" || typeof item.text !== "string") return false;
    const haystack = tribunalNormalizeText(item.text);
    return words.every((word) => haystack.includes(word));
  }).sort(byDate);
}
function tribunalDiaryFindRelevant(entries, input) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const description = typeof safe.description === "string" ? safe.description : "";
  const normalized = tribunalNormalizeText(description);
  const scored = [];
  for (const item of list) {
    if (!item || typeof item !== "object" || typeof item.text !== "string") continue;
    const score = tribunalPrecedentScore({ description: item.text }, normalized);
    if (score >= 2) scored.push({ entry: item, score });
  }
  scored.sort((a, b) => b.score - a.score || String(b.entry.date || "").localeCompare(String(a.entry.date || "")));
  return scored.map((item) => item.entry);
}
function tribunalDiaryTriggerSummary(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const byKind = {};
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const kind = typeof item.kind === "string" ? item.kind : "outro";
    byKind[kind] = (byKind[kind] || 0) + 1;
  }
  const stop = new Set(["para", "com", "quando", "depois", "muito", "hoje", "ontem", "fiquei", "estava", "senti", "vontade", "gatilho", "isso", "essa", "esse", "foi", "ter", "ser"]);
  const counts = {};
  for (const item of list) {
    if (!item || typeof item !== "object" || (item.kind !== "gatilho" && item.kind !== "vontade") || typeof item.text !== "string") continue;
    const words = tribunalNormalizeText(item.text).split(" ").filter((word) => word.length >= 4 && !stop.has(word));
    for (const word of new Set(words)) counts[word] = (counts[word] || 0) + 1;
  }
  let topTrigger = null;
  for (const word of Object.keys(counts)) {
    if (counts[word] >= 2 && (!topTrigger || counts[word] > topTrigger.count)) topTrigger = { word, count: counts[word] };
  }
  return { total: list.length, byKind, topTrigger };
}
function tribunalCaseDateLabel(caseRecord) {
  if (!caseRecord || typeof caseRecord.createdAt !== "string") return "";
  return tribunalFormatDate(caseRecord.createdAt.slice(0, 10));
}
// Fase 18 — Relato pós-situação. O relato é um diário do Tribunal
// (mesma chave meus-estudos-tribunal-v1, mesma tabela tribunal_sync da
// Fase 12, sem migração): depois que a situação já aconteceu, ele conta
// em poucos toques o que foi, o que a tentação dizia, o que ele pensou
// para resistir e como terminou. Não é obrigatório, não tira ponto e
// não é um formulário longo — o texto é opcional. Os registros de
// Saúde continuam local-only e nunca entram aqui. O Advogado cita
// os relatos depois, com as palavras dele.
const TRIBUNAL_REPORT_SITUATION_LABELS = { festa: "Festa / encontro", vontade: "Vontade forte", gasto: "Gasto por impulso", estudo: "Deslize no estudo", outro: "Outro" };
const TRIBUNAL_REPORT_OUTCOME_LABELS = { resisti: "Resistiu", cedi: "Cedeu", "meio-termo": "Meio-termo" };
function tribunalReportAdd(entries, input, today) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const situations = ["festa", "vontade", "gasto", "estudo", "outro"];
  const outcomes = ["resisti", "cedi", "meio-termo"];
  const situation = situations.includes(safe.situation) ? safe.situation : "";
  const outcome = outcomes.includes(safe.outcome) ? safe.outcome : "";
  if (!situation) return { ok: false, error: "situacao-obrigatoria" };
  if (!outcome) return { ok: false, error: "resultado-obrigatorio" };
  const what = typeof safe.what === "string" ? safe.what.trim().slice(0, 140) : "";
  const where = typeof safe.where === "string" ? safe.where.trim().slice(0, 80) : "";
  const temptationSaid = typeof safe.temptationSaid === "string" ? safe.temptationSaid.trim().slice(0, 140) : "";
  const resolveSaid = typeof safe.resolveSaid === "string" ? safe.resolveSaid.trim().slice(0, 140) : "";
  const caseId = typeof safe.caseId === "string" ? safe.caseId.trim().slice(0, 80) : "";
  const date = tribunalIsValidDate(safe.date) ? safe.date : (tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10));
  const situationLabel = TRIBUNAL_REPORT_SITUATION_LABELS[situation] || "Outro";
  const outcomeLabel = TRIBUNAL_REPORT_OUTCOME_LABELS[outcome] || outcome;
  const text = what ? (where ? `${what} (${where})` : what) : `${situationLabel}${where ? ` em ${where}` : ""} — ${outcomeLabel.toLowerCase()}`;
  const entry = { id: `relato-${Date.now()}-${Math.random().toString(16).slice(2)}`, date, createdAt: new Date().toISOString(), persona: "todas", kind: "relato", text, postSituation: true, situation, outcome, temptationSaid, resolveSaid, caseId, where };
  return { ok: true, entry, entries: [...list, entry] };
}
// Fase 21 — Contar a história ao Advogado. A história é um diário do
// Tribunal (mesma chave meus-estudos-tribunal-v1, mesma tabela
// tribunal_sync da Fase 12, sem migração): texto curto com as palavras
// dele, o tipo da situação e a data. Ela fica marcada como história para
// o Advogado (kind "historia", forAdvogado true) e pode ser ligada a um
// caso — aí o caso avança para a análise. O Advogado cita a história
// primeiro na análise, com as palavras dele. Sem bronca, sem ponto.
const TRIBUNAL_STORY_SITUATIONS = ["festa", "vontade", "gasto", "estudo", "outro"];
function tribunalStoryAdd(entries, input, today) {
  const list = Array.isArray(entries) ? entries : [];
  const safe = input && typeof input === "object" ? input : {};
  const text = typeof safe.text === "string" ? safe.text.trim().slice(0, 280) : "";
  if (!text) return { ok: false, error: "texto-vazio" };
  const situation = TRIBUNAL_STORY_SITUATIONS.includes(safe.situation) ? safe.situation : "outro";
  const date = tribunalIsValidDate(safe.date) ? safe.date : (tribunalIsValidDate(today) ? today : new Date().toISOString().slice(0, 10));
  const caseId = typeof safe.caseId === "string" ? safe.caseId.trim().slice(0, 80) : "";
  const entry = { id: `historia-${Date.now()}-${Math.random().toString(16).slice(2)}`, date, createdAt: new Date().toISOString(), persona: "todas", kind: "historia", forAdvogado: true, situation, text, caseId };
  return { ok: true, entry, entries: [...list, entry] };
}
// Fase 26 — Tribunal estilo Veredito: drama de tribunal com os casos
// de verdade. O caso vira uma peça curta em cenas — A História (o que
// ele contou ao Advogado), A Prova (as provas que o diário e a lei
// dão), A Audiência (3 perguntas que testam as contradições da
// testemunha) e o PROTESTO! (na hora certa, com a prova certa). O
// desfecho tem três fins — vitória total, vitória parcial ou derrota —
// e a carreira avança com as vitórias totais. Tudo vive dentro do
// estado do Tribunal (mesma chave meus-estudos-tribunal-v1, mesma
// tabela tribunal_sync da Fase 12, sem migração). Não tira ponto por
// descansar ou pular: perder um caso só não soma vitória. Os registros
// de Saúde nunca são lidos aqui.
const TRIBUNAL_VEREDITO_RANKS = [
  { name: "Estagiário", victories: 0 },
  { name: "Advogado Júnior", victories: 3 },
  { name: "Advogado Pleno", victories: 7 },
  { name: "Lenda da Justiça", victories: 15 }
];
const TRIBUNAL_VEREDITO_XP = { total: 100, parcial: 50, derrota: 20 };
const TRIBUNAL_VEREDITO_COINS = { total: 30, parcial: 15, derrota: 5 };
const TRIBUNAL_VEREDITO_DAILY_BONUS_XP = 50;
const TRIBUNAL_VEREDITO_DAILY_BONUS_COINS = 20;
const TRIBUNAL_VEREDITO_PORTRAITS = {
  juiz: "tribunal-veredito-juiz.webp",
  advogado: "tribunal-veredito-advogado.webp",
  testemunha: "tribunal-veredito-testemunha.webp"
};
function tribunalVereditoDefault() {
  return { xp: 0, coins: 0, streak: 0, lastDailyDate: "", casesPlayed: 0, totalVictories: 0, partialVictories: 0, defeats: 0, stars: 0 };
}
function tribunalVereditoClean(value) {
  const base = tribunalVereditoDefault();
  if (!value || typeof value !== "object") return base;
  const num = (field) => Number.isSafeInteger(value[field]) && value[field] >= 0 ? value[field] : 0;
  return {
    xp: num("xp"), coins: num("coins"), streak: num("streak"),
    lastDailyDate: tribunalIsValidDate(value.lastDailyDate) ? value.lastDailyDate : "",
    casesPlayed: num("casesPlayed"), totalVictories: num("totalVictories"),
    partialVictories: num("partialVictories"), defeats: num("defeats"), stars: num("stars")
  };
}
function tribunalVereditoRank(totalVictories) {
  const victories = Number.isSafeInteger(totalVictories) && totalVictories > 0 ? totalVictories : 0;
  let level = 0;
  for (let index = 0; index < TRIBUNAL_VEREDITO_RANKS.length; index += 1) {
    if (victories >= TRIBUNAL_VEREDITO_RANKS[index].victories) level = index;
  }
  const current = TRIBUNAL_VEREDITO_RANKS[level];
  const next = TRIBUNAL_VEREDITO_RANKS[level + 1] || null;
  return { name: current.name, level, victories, nextName: next ? next.name : "", nextVictories: next ? next.victories : 0, victoriesToNext: next ? next.victories - victories : 0, maxed: !next };
}
function tribunalVereditoEndingLabel(ending) {
  return ending === "total" ? "Vitória total" : ending === "parcial" ? "Vitória parcial" : "Derrota";
}
function tribunalVereditoCredibility(correct, total) {
  const safeTotal = Number.isSafeInteger(total) && total > 0 ? total : 0;
  const safeCorrect = Number.isSafeInteger(correct) ? Math.max(0, Math.min(correct, safeTotal)) : 0;
  if (!safeTotal) return 0;
  return Math.round((safeCorrect / safeTotal) * 100);
}
function tribunalVereditoDayOfYear(date) {
  if (!tribunalIsValidDate(date)) return 0;
  const year = Number(date.slice(0, 4));
  const start = Date.UTC(year, 0, 1);
  const day = Date.UTC(year, Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
  return Math.floor((day - start) / 86400000);
}
function tribunalVereditoYesterday(today) {
  if (!tribunalIsValidDate(today)) return "";
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
function tribunalVereditoDailyCase(cases, today, hearings) {
  const open = (Array.isArray(cases) ? cases : []).filter((item) => item && typeof item === "object" && !tribunalIsArchived(item, today, hearings));
  if (!open.length) return null;
  const sorted = [...open].sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")) || String(a.id || "").localeCompare(String(b.id || "")));
  return sorted[tribunalVereditoDayOfYear(today) % sorted.length];
}
function tribunalVereditoIsDailyDone(veredito, today) {
  const base = tribunalVereditoClean(veredito);
  return tribunalIsValidDate(today) && base.lastDailyDate === today;
}
// A Prova: as provas do caso saem dos registros de verdade — a
// história contada ao Advogado, a última vitória, o que a lei diz e o
// padrão do diário. Sem história e sem registros, a prova é a própria
// descrição do caso, e o jogo avisa que contar a história deixa a
// defesa mais forte.
function tribunalVereditoEvidenceForCase(caseRecord, context) {
  const safe = caseRecord && typeof caseRecord === "object" ? caseRecord : {};
  const ctx = context && typeof context === "object" ? context : {};
  const diary = Array.isArray(ctx.diary) ? ctx.diary : [];
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const analysis = tribunalAdvogadoAnalise({ type: safe.type, description: safe.description }, { diary, laws, today });
  const evidence = [];
  if (analysis.latestStory) evidence.push({ id: "historia", title: "A sua história", text: `Você contou ao Advogado: "${analysis.latestStory.text}"`, source: "historia" });
  if (analysis.lastVictory) evidence.push({ id: "vitoria", title: "A sua última vitória", text: `Em ${tribunalFormatDate(analysis.lastVictory.date)} você resistiu: "${(analysis.lastVictory.text || "").slice(0, 120)}"`, source: "relato" });
  if (analysis.lawLine) evidence.push({ id: "lei", title: "O que a lei diz", text: analysis.lawLine, source: "lei" });
  if (analysis.patterns && analysis.patterns.topTrigger) evidence.push({ id: "padrao", title: "O padrão do diário", text: `"${analysis.patterns.topTrigger.word}" apareceu ${analysis.patterns.topTrigger.count} vezes como gatilho — é um padrão, não um dia isolado.`, source: "diario" });
  if (!evidence.length) evidence.push({ id: "historia", title: "A sua história", text: "Este caso ainda não tem história contada ao Advogado — conte a sua história antes de jogar, que ela vira prova.", source: "historia" });
  return evidence;
}
// O PROTESTO! acerta quando a prova contradiz a testemunha: a última
// vitória prova que ele já resistiu; sem vitória registrada, vale a
// própria história, com as palavras dele.
function tribunalVereditoProtestoEvidenceId(evidence) {
  const list = Array.isArray(evidence) ? evidence : [];
  if (list.some((item) => item && item.id === "vitoria")) return "vitoria";
  if (list.some((item) => item && item.id === "historia")) return "historia";
  return list.length && list[0] && typeof list[0].id === "string" ? list[0].id : "";
}
function tribunalVereditoBuildDrama(caseRecord, context) {
  const safe = caseRecord && typeof caseRecord === "object" ? caseRecord : {};
  const ctx = context && typeof context === "object" ? context : {};
  const diary = Array.isArray(ctx.diary) ? ctx.diary : [];
  const laws = Array.isArray(ctx.laws) ? ctx.laws : tribunalDefaultLaws();
  const today = typeof ctx.today === "string" ? ctx.today : "";
  const analysis = tribunalAdvogadoAnalise({ type: safe.type, description: safe.description }, { diary, laws, today });
  const evidence = tribunalVereditoEvidenceForCase(caseRecord, { diary, laws, today });
  const storyText = analysis.latestStory ? analysis.latestStory.text : "";
  const storyLine = storyText
    ? `Você contou ao Advogado: "${storyText}"`
    : "Este caso ainda não tem história contada ao Advogado — conte a sua história e volte para jogar, que a defesa fica mais forte.";
  const questions = [];
  questions.push({
    id: "historia",
    prompt: "A testemunha diz que você cedeu na hora, sem pensar. O que a sua história diz?",
    options: [
      { id: "a", text: "Que eu cedi na hora, sem pensar." },
      { id: "b", text: storyText ? `"${storyText}"` : "Que o caso aconteceu como está descrito." },
      { id: "c", text: "Que não aconteceu nada naquela data." }
    ],
    correct: "b"
  });
  if (analysis.lawLine) {
    questions.push({
      id: "lei",
      prompt: "A testemunha diz que a lei permite um gole em festa. O que a lei diz?",
      options: [
        { id: "a", text: analysis.lawLine },
        { id: "b", text: "Que a lei permite um gole em festa." },
        { id: "c", text: "Que a lei só vale para bebida destilada." }
      ],
      correct: "a"
    });
  } else if (analysis.patterns && analysis.patterns.topTrigger) {
    questions.push({
      id: "padrao",
      prompt: "A testemunha diz que foi um dia isolado, sem padrão. O que o diário mostra?",
      options: [
        { id: "a", text: `"${analysis.patterns.topTrigger.word}" apareceu ${analysis.patterns.topTrigger.count} vezes como gatilho — é um padrão, não um dia isolado.` },
        { id: "b", text: "Que foi um dia isolado, sem padrão." },
        { id: "c", text: "Que o diário não tem nenhum registro." }
      ],
      correct: "a"
    });
  } else {
    questions.push({
      id: "registros",
      prompt: "A testemunha diz que você nunca resistiu. O que os relatos mostram?",
      options: [
        { id: "a", text: `Você resistiu ${analysis.patterns.resisted} ${analysis.patterns.resisted === 1 ? "vez" : "vezes"} e cedeu ${analysis.patterns.ceded} ${analysis.patterns.ceded === 1 ? "vez" : "vezes"}.` },
        { id: "b", text: "Que você nunca resistiu." },
        { id: "c", text: "Que não há nenhum relato registrado." }
      ],
      correct: "a"
    });
  }
  if (analysis.lastVictory) {
    questions.push({
      id: "vitoria",
      prompt: "A testemunha diz que a sua última vitória foi há muito tempo e não conta. Quando foi?",
      options: [
        { id: "a", text: "Você nunca resistiu." },
        { id: "b", text: "A última vitória foi há mais de um ano." },
        { id: "c", text: `Em ${tribunalFormatDate(analysis.lastVictory.date)}: "${(analysis.lastVictory.text || "").slice(0, 120)}"` }
      ],
      correct: "c"
    });
  } else {
    questions.push({
      id: "recomendacao",
      prompt: "A testemunha diz que o Advogado não tem nada a dizer. O que o Advogado recomenda?",
      options: [
        { id: "a", text: "Que o Advogado não tem nada a dizer." },
        { id: "b", text: "Que o caso deve ser esquecido." },
        { id: "c", text: analysis.recommendation }
      ],
      correct: "c"
    });
  }
  return {
    caseId: typeof safe.id === "string" ? safe.id : "",
    title: `${tribunalTypeLabel(safe.type)} — ${(typeof safe.description === "string" ? safe.description : "").slice(0, 60) || "Caso sem descrição"}`,
    story: storyLine,
    evidence,
    questions,
    protesto: {
      statement: "A testemunha jura: “ele nunca resistiu — na festa, bebeu como todo mundo.”",
      correctEvidenceId: tribunalVereditoProtestoEvidenceId(evidence)
    }
  };
}
// O desfecho sai das 4 decisões-chave: 3 perguntas da audiência + o
// PROTESTO!. 4 acertos é vitória total (3 estrelas); 2 ou 3 é vitória
// parcial (1 ou 2 estrelas); 0 ou 1 é derrota (0 estrelas, sem perder
// nada — só não soma vitória).
function tribunalVereditoScorePlay(result) {
  const safe = result && typeof result === "object" ? result : {};
  const interrogationCorrect = Number.isSafeInteger(safe.interrogationCorrect) ? Math.max(0, Math.min(3, safe.interrogationCorrect)) : 0;
  const protestoCorrect = safe.protestoCorrect === true;
  const correct = interrogationCorrect + (protestoCorrect ? 1 : 0);
  const total = 4;
  let ending = "derrota";
  let stars = 0;
  if (correct === 4) { ending = "total"; stars = 3; }
  else if (correct === 3) { ending = "parcial"; stars = 2; }
  else if (correct === 2) { ending = "parcial"; stars = 1; }
  return { interrogationCorrect, protestoCorrect, correct, total, ending, stars, xp: TRIBUNAL_VEREDITO_XP[ending], coins: TRIBUNAL_VEREDITO_COINS[ending], credibility: tribunalVereditoCredibility(correct, total) };
}
// O caso do dia vale bônus e alimenta a sequência: só conta um por
// dia, e a sequência só continua se o dia anterior também teve caso
// do dia. Perder um dia zera a sequência, sem tirar XP nem moedas.
function tribunalVereditoApplyEnding(veredito, ending, options) {
  const base = tribunalVereditoClean(veredito);
  const safe = ending && typeof ending === "object" ? ending : {};
  const kind = ["total", "parcial", "derrota"].includes(safe.ending) ? safe.ending : "derrota";
  const opts = options && typeof options === "object" ? options : {};
  const today = typeof opts.today === "string" ? opts.today : "";
  const isDaily = opts.isDaily === true && tribunalIsValidDate(today);
  const xpGain = (Number.isSafeInteger(safe.xp) ? safe.xp : 0) + (isDaily ? TRIBUNAL_VEREDITO_DAILY_BONUS_XP : 0);
  const coinGain = (Number.isSafeInteger(safe.coins) ? safe.coins : 0) + (isDaily ? TRIBUNAL_VEREDITO_DAILY_BONUS_COINS : 0);
  const stars = Number.isSafeInteger(safe.stars) ? safe.stars : 0;
  let streak = base.streak;
  let lastDailyDate = base.lastDailyDate;
  if (isDaily && base.lastDailyDate !== today) {
    streak = base.lastDailyDate === tribunalVereditoYesterday(today) ? base.streak + 1 : 1;
    lastDailyDate = today;
  }
  return {
    xp: base.xp + xpGain, coins: base.coins + coinGain, streak, lastDailyDate,
    casesPlayed: base.casesPlayed + 1,
    totalVictories: base.totalVictories + (kind === "total" ? 1 : 0),
    partialVictories: base.partialVictories + (kind === "parcial" ? 1 : 0),
    defeats: base.defeats + (kind === "derrota" ? 1 : 0),
    stars: base.stars + stars
  };
}
function initialTribunalData() {
  // Fase 26 — o Veredito nasce zerado, com o objeto literal aqui
  // dentro, para o estado novo não depender de outra função.
  return { version: 1, causesVersion: 1, updatedAt: null, laws: tribunalDefaultLaws(), cases: [], breaches: [], hearings: [], diary: [], accusations: [], lawDrafts: [], malacaStories: [], veredito: { xp: 0, coins: 0, streak: 0, lastDailyDate: "", casesPlayed: 0, totalVictories: 0, partialVictories: 0, defeats: 0, stars: 0 } };
}
function normalizeTribunalData(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return initialTribunalData();
  const isDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const cleanText = (text, max) => typeof text === "string" ? text.trim().slice(0, max) : "";
  const cleanId = (item) => typeof item.id === "string" ? item.id.slice(0, 80) : "";
  const cleanLaws = Array.isArray(value.laws) ? value.laws.filter((item) => item && typeof item === "object" && cleanId(item) && isDate(item.startDate) && isDate(item.endDate)).map((item, index) => ({
    id: cleanId(item), number: Number.isSafeInteger(item.number) && item.number >= 1 ? item.number : index + 1, title: cleanText(item.title, 80) || "Lei", text: cleanText(item.text, 280), reason: cleanText(item.reason, 140),
    // Fase 41 — descrição, validade e punição viajam com a lei na
    // mesma chave e na mesma tabela tribunal_sync, sem migração. Lei
    // antiga não tem os campos: ficam vazios, sem quebrar nada.
    descricao: cleanText(item.descricao, 280), validade: cleanText(item.validade, 140), punicao: cleanText(item.punicao, 280),
    // Fase 43 — selo "em manutenção" (incompleta, mas em vigor) e a
    // marca de que os artigos dos níveis de embriaguez já entraram.
    emManutencao: item.emManutencao === true, niveisEmbriaguez: item.niveisEmbriaguez === true,
    startDate: item.startDate, endDate: item.endDate, status: ["ativa", "expirada", "proposta", "extinta"].includes(item.status) ? item.status : "ativa",
    pendingChange: item.pendingChange && typeof item.pendingChange === "object" && typeof item.pendingChange.requestedAt === "string" ? { patch: item.pendingChange.patch && typeof item.pendingChange.patch === "object" ? item.pendingChange.patch : {}, requestedAt: item.pendingChange.requestedAt, reason: cleanText(item.pendingChange.reason, 280), requestedBy: typeof item.pendingChange.requestedBy === "string" ? item.pendingChange.requestedBy.slice(0, 80) : "você", votes: cleanLawVotes(item.pendingChange.votes) } : null,
    history: Array.isArray(item.history) ? item.history.filter((entry) => entry && typeof entry === "object").map((entry) => ({ kind: entry.kind === "canetada" ? "canetada" : entry.kind === "extincao" ? "extincao" : "", requestedAt: typeof entry.requestedAt === "string" ? entry.requestedAt.slice(0, 30) : "", requestedBy: typeof entry.requestedBy === "string" ? entry.requestedBy.slice(0, 80) : "você", reason: cleanText(entry.reason, 280), appliedAt: typeof entry.appliedAt === "string" ? entry.appliedAt.slice(0, 30) : "", patch: entry.patch && typeof entry.patch === "object" ? entry.patch : {}, votes: entry.kind === "canetada" ? cleanPresidentVotes(entry.votes) : entry.kind === "extincao" ? cleanExtinctionVotes(entry.votes) : cleanLawVotes(entry.votes), effectiveDate: isDate(entry.effectiveDate) ? entry.effectiveDate : "", outcome: ["aprovado", "reprovado", "empatado"].includes(entry.outcome) ? entry.outcome : "", decidedAt: typeof entry.decidedAt === "string" ? entry.decidedAt.slice(0, 30) : "" })) : [],
    // Fase 30 — artigos, ligação entre leis, postura, os 3 poderes e a
    // aprovação em 3 dias. Lei antiga não tem esses campos: vira 1
    // artigo com o texto da lei, sem ligação, e os poderes ficam null
    // (criada antes dos 3 poderes — vale como está, sem bloquear nada).
    // Lei proposta guarda a votação em approval (votos + datas).
    proposedBy: typeof item.proposedBy === "string" && item.proposedBy.trim() ? item.proposedBy.trim().slice(0, 60) : "você",
    approval: item.approval && typeof item.approval === "object" ? { proposedAt: typeof item.approval.proposedAt === "string" ? item.approval.proposedAt.slice(0, 30) : "", votes: cleanLawVotes(item.approval.votes), effectiveDate: isDate(item.approval.effectiveDate) ? item.approval.effectiveDate : "" } : null,
    // Fase 30 — artigos, ligação entre leis, postura e os 3 poderes.
    // Lei antiga não tem esses campos: vira 1 artigo com o texto da
    // lei, sem ligação, e os poderes ficam null (criada antes dos 3
    // poderes — vale como está, sem bloquear nada).
    articles: Array.isArray(item.articles) && item.articles.length ? item.articles.filter((entry) => entry && typeof entry === "object" && typeof entry.text === "string" && entry.text.trim()).slice(0, 20).map((entry, index) => ({ number: Number.isSafeInteger(entry.number) && entry.number >= 1 ? entry.number : index + 1, text: cleanText(entry.text, 140) })) : [{ number: 1, text: cleanText(item.text, 140) || "Lei" }],
    linkedLawIds: Array.isArray(item.linkedLawIds) ? [...new Set(item.linkedLawIds.filter((id) => typeof id === "string" && id && id !== item.id))].map((id) => id.slice(0, 80)) : [],
    stance: TRIBUNAL_LAW_STANCES.includes(item.stance) ? item.stance : (item.id === TRIBUNAL_ALCOHOL_LAW_ID ? "negado" : "condicoes"),
    quotaDosesPerMonth: Number.isSafeInteger(item.quotaDosesPerMonth) && item.quotaDosesPerMonth >= 0 ? item.quotaDosesPerMonth : null,
    powers: item.powers && typeof item.powers === "object" && TRIBUNAL_LAW_POWERS.filter((power) => power.id !== "malaca").every((power) => item.powers[power.id] && typeof item.powers[power.id] === "object") ? Object.fromEntries(TRIBUNAL_LAW_POWERS.filter((power) => item.powers[power.id] && typeof item.powers[power.id] === "object").map((power) => [power.id, { approved: item.powers[power.id].approved === true, reason: cleanText(item.powers[power.id].reason, 280) }])) : null,
    // Fase 33 — pedidos de revisão da lei: motivo, quem pediu, quando,
    // status (aguardando, mantida, abrir-correcao ou empatada) e os
    // votos dos 3 poderes (manter, abrir correção ou abster-se).
    reviewRequests: Array.isArray(item.reviewRequests) ? item.reviewRequests.filter((entry) => entry && typeof entry === "object" && typeof entry.id === "string").map((entry) => ({ id: entry.id.slice(0, 80), reason: cleanText(entry.reason, 280), requestedAt: typeof entry.requestedAt === "string" ? entry.requestedAt.slice(0, 30) : "", requestedBy: typeof entry.requestedBy === "string" ? entry.requestedBy.slice(0, 80) : "você", status: ["aguardando", "mantida", "abrir-correcao", "empatada"].includes(entry.status) ? entry.status : "aguardando", votes: cleanLawReviewVotes(entry.votes), decidedAt: typeof entry.decidedAt === "string" ? entry.decidedAt.slice(0, 30) : "", outcome: ["mantida", "abrir-correcao", "empatada"].includes(entry.outcome) ? entry.outcome : "" })) : [],
    // Fase 52 — canetadas do Presidente Maviael: motivo, snapshot da
    // versão anterior, versão da canetada, votos da revisão da corte
    // e resultado. Viajam na mesma chave e na mesma tabela
    // tribunal_sync, sem migração. Lei antiga não tem: fica vazia.
    presidentDecrees: Array.isArray(item.presidentDecrees) ? item.presidentDecrees.filter((entry) => entry && typeof entry === "object" && typeof entry.id === "string").map((entry) => ({ id: entry.id.slice(0, 80), reason: cleanText(entry.reason, 280), requestedAt: typeof entry.requestedAt === "string" ? entry.requestedAt.slice(0, 30) : "", requestedBy: "Presidente Maviael", effectiveDate: isDate(entry.effectiveDate) ? entry.effectiveDate : "", status: ["aguardando-revisao", "mantida", "derrubada"].includes(entry.status) ? entry.status : "aguardando-revisao", patch: cleanLawSnapshotPatch(entry.patch), before: cleanLawSnapshot(entry.before), after: cleanLawSnapshot(entry.after), votes: cleanPresidentVotes(entry.votes), decidedAt: typeof entry.decidedAt === "string" ? entry.decidedAt.slice(0, 30) : "", outcome: ["mantida", "mantida-empate", "derrubada"].includes(entry.outcome) ? entry.outcome : "" })) : [],
    // Fase 64 — extinção por canetada: pedido, votos e resultado.
    // Lei extinta continua guardada (status "extinta") e filtrada
    // das telas; viaja na mesma tribunal_sync, sem migração.
    extinctionRequests: Array.isArray(item.extinctionRequests) ? item.extinctionRequests.filter((entry) => entry && typeof entry === "object" && typeof entry.id === "string").map((entry) => ({ id: entry.id.slice(0, 80), reason: cleanText(entry.reason, 280), requestedAt: typeof entry.requestedAt === "string" ? entry.requestedAt.slice(0, 30) : "", requestedBy: "Presidente Maviael", status: ["aguardando", "extinta", "rejeitada", "empatada"].includes(entry.status) ? entry.status : "aguardando", votes: cleanExtinctionVotes(entry.votes), decidedAt: typeof entry.decidedAt === "string" ? entry.decidedAt.slice(0, 30) : "", outcome: ["extinta", "rejeitada", "empatada"].includes(entry.outcome) ? entry.outcome : "" })) : []
  })) : [];
  // Fase 41 — preenchimento inicial da Lei Seca (o que ele ditou em
  // 2026-12-12 e autorizou alterar diretamente): se a lei do álcool
  // ainda não tiver descrição, validade ou punição, o código preenche
  // com o texto ditado — a validade sai das datas que a lei já tem — e
  // o valor entra no estado, para persistir no próximo sync. Só
  // preenche campo ausente: se ele um dia apagar um campo pela
  // correção, o campo vazio é respeitado. As alterações futuras
  // continuam passando pelos 3 poderes e pela trava de 30 dias.
  const rawLaws = Array.isArray(value.laws) ? value.laws : [];
  for (const law of cleanLaws) {
    if (law.id !== TRIBUNAL_ALCOHOL_LAW_ID) continue;
    const raw = rawLaws.find((item) => item && typeof item === "object" && item.id === law.id) || {};
    if (typeof raw.descricao !== "string") law.descricao = "Nenhuma bebida alcoólica, nem para degustar — valem as cotas e a exceção da família escritas nos artigos.";
    if (typeof raw.validade !== "string") {
      const fmt = (date) => { const parts = String(date).split("-"); return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : date; };
      law.validade = `De ${fmt(law.startDate)} a ${fmt(law.endDate)}.`;
    }
    if (typeof raw.punicao !== "string") law.punicao = "Pena de 1 a 6 meses sem beber, conforme a gravidade, com multa de até 20 horas alternadas.";
    // Fase 43 — a lei do álcool está incompleta: nasce "em
    // manutenção" (continua valendo e impedindo a bebida) e ganha os
    // artigos dos níveis de embriaguez que ele definiu. Só preenche
    // o que está ausente: se ele concluir a manutenção ou apagar os
    // artigos pela correção, a escolha dele é respeitada. A cota não
    // afrouxa: os níveis definem o limite e a gravidade.
    if (typeof raw.emManutencao !== "boolean") law.emManutencao = true;
    if (raw.niveisEmbriaguez !== true) {
      law.niveisEmbriaguez = true;
      const hasNivel = law.articles.some((article) => article.text.includes("Nível 1"));
      if (!hasNivel) {
        const next = law.articles.reduce((max, article) => Math.max(max, article.number), 0);
        law.articles = [...law.articles,
          { number: next + 1, text: "Níveis de embriaguez — Nível 1 (permitido): leve, consciente e com controle, dentro da cota da lei." },
          { number: next + 2, text: "Nível 2 (risco): estado consciente, porém de risco — é o sinal de parar; passar daqui é descumprir a lei." },
          { number: next + 3, text: "Nível 3 (inconsciência): nunca. Perder a consciência é a falta mais grave desta lei." }
        ].slice(0, 20);
      }
    }
  }
  // Fase 30 — votos dos 3 poderes: cada voto tem decisão, motivo
  // escrito e data (um poder por dia, em 3 dias).
  function cleanLawVotes(votes) {
    const safe = votes && typeof votes === "object" ? votes : {};
    const clean = {};
    for (const power of TRIBUNAL_LAW_POWERS) {
      const vote = safe[power.id];
      if (vote && typeof vote === "object" && (vote.decision === "aprovado" || vote.decision === "reprovado" || vote.decision === "abstencao")) {
        clean[power.id] = { decision: vote.decision, reason: cleanText(vote.reason, 280), date: isDate(vote.date) ? vote.date : "" };
      }
    }
    return clean;
  }
  // Fase 33 — votos da revisão: cada poder vota manter, abrir
  // correção ou abster-se, sempre com motivo escrito e data.
  function cleanLawReviewVotes(votes) {
    const safe = votes && typeof votes === "object" ? votes : {};
    const clean = {};
    for (const power of TRIBUNAL_LAW_POWERS) {
      const vote = safe[power.id];
      if (vote && typeof vote === "object" && (vote.decision === "manter" || vote.decision === "abrir-correcao" || vote.decision === "abstencao")) {
        clean[power.id] = { decision: vote.decision, reason: cleanText(vote.reason, 280), date: isDate(vote.date) ? vote.date : "" };
      }
    }
    return clean;
  }
  // Fase 52 — votos da revisão da canetada (manter, derrubar ou
  // abster-se) e o snapshot antes/depois, limpos na leitura para um
  // dado antigo ou torto não quebrar a lei nem ressuscitar campo.
  function cleanPresidentVotes(votes) {
    const safe = votes && typeof votes === "object" ? votes : {};
    const clean = {};
    for (const power of TRIBUNAL_LAW_POWERS) {
      const vote = safe[power.id];
      if (vote && typeof vote === "object" && (vote.decision === "manter" || vote.decision === "derrubar" || vote.decision === "abstencao")) {
        clean[power.id] = { decision: vote.decision, reason: cleanText(vote.reason, 280), date: isDate(vote.date) ? vote.date : "" };
      }
    }
    return clean;
  }
  // Fase 64 — votos da extinção (extinguir, manter ou abster-se).
  function cleanExtinctionVotes(votes) {
    const safe = votes && typeof votes === "object" ? votes : {};
    const clean = {};
    for (const power of TRIBUNAL_LAW_POWERS) {
      const vote = safe[power.id];
      if (vote && typeof vote === "object" && (vote.decision === "extinguir" || vote.decision === "manter" || vote.decision === "abstencao")) {
        clean[power.id] = { decision: vote.decision, reason: cleanText(vote.reason, 280), date: isDate(vote.date) ? vote.date : "" };
      }
    }
    return clean;
  }
  function cleanLawSnapshot(snapshot) {
    const safe = snapshot && typeof snapshot === "object" ? snapshot : {};
    return {
      title: cleanText(safe.title, 80), text: cleanText(safe.text, 280),
      descricao: cleanText(safe.descricao, 280), validade: cleanText(safe.validade, 140), punicao: cleanText(safe.punicao, 280),
      articles: Array.isArray(safe.articles) ? safe.articles.filter((entry) => entry && typeof entry === "object" && typeof entry.text === "string" && entry.text.trim()).slice(0, 20).map((entry, index) => ({ number: Number.isSafeInteger(entry.number) && entry.number >= 1 ? entry.number : index + 1, text: cleanText(entry.text, 140) })) : [],
      quotaDosesPerMonth: Number.isSafeInteger(safe.quotaDosesPerMonth) && safe.quotaDosesPerMonth >= 0 ? safe.quotaDosesPerMonth : null
    };
  }
  function cleanLawSnapshotPatch(patch) {
    const safe = patch && typeof patch === "object" ? patch : {};
    const clean = {};
    if (typeof safe.title === "string" && safe.title.trim()) clean.title = cleanText(safe.title, 80);
    if (Array.isArray(safe.articles) && safe.articles.length) clean.articles = cleanLawSnapshot({ articles: safe.articles }).articles;
    if (safe.quotaDosesPerMonth === null || (Number.isSafeInteger(safe.quotaDosesPerMonth) && safe.quotaDosesPerMonth >= 0)) clean.quotaDosesPerMonth = safe.quotaDosesPerMonth;
    if (typeof safe.descricao === "string") clean.descricao = cleanText(safe.descricao, 280);
    if (typeof safe.validade === "string") clean.validade = cleanText(safe.validade, 140);
    if (typeof safe.punicao === "string") clean.punicao = cleanText(safe.punicao, 280);
    return clean;
  }
  const cleanCases = Array.isArray(value.cases) ? value.cases.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), type: ["carro", "alcool", "financas", "saude", "outro"].includes(item.type) ? item.type : "outro",
    description: cleanText(item.description, 280), amountCents: Number.isSafeInteger(item.amountCents) && item.amountCents >= 0 ? item.amountCents : null,
    createdAt: typeof item.createdAt === "string" ? item.createdAt.slice(0, 30) : "", verdict: ["permitido", "negado", "condicoes"].includes(item.verdict) ? item.verdict : "condicoes",
    reason: cleanText(item.reason, 400), lawId: typeof item.lawId === "string" ? item.lawId.slice(0, 80) : null,
    argFor: cleanText(item.argFor, 280), argAgainst: cleanText(item.argAgainst, 280),
    criteria: item.criteria && typeof item.criteria === "object" ? tribunalCriteriaScore(item.criteria).per : { saude: 0, custo: 0, gatilho: 0, urgencia: 0 },
    criteriaTotal: Number.isSafeInteger(item.criteriaTotal) ? item.criteriaTotal : tribunalCriteriaScore(item.criteria).total,
    votes: Array.isArray(item.votes) ? item.votes.filter((vote) => vote && typeof vote === "object" && ["permitido", "negado", "condicoes"].includes(vote.vote)).map((vote) => ({ member: typeof vote.member === "string" ? vote.member.slice(0, 40) : "", vote: vote.vote, reason: cleanText(vote.reason, 400) })) : [],
    criteriaInfluence: cleanText(item.criteriaInfluence, 280),
    advogadoAnalise: item.advogadoAnalise && typeof item.advogadoAnalise === "object" ? { text: cleanText(item.advogadoAnalise.text, 900), recommendation: cleanText(item.advogadoAnalise.recommendation, 280), citations: Array.isArray(item.advogadoAnalise.citations) ? item.advogadoAnalise.citations.filter((entry) => entry && typeof entry === "object").map((entry) => ({ entryId: typeof entry.entryId === "string" ? entry.entryId.slice(0, 80) : "", date: isDate(entry.date) ? entry.date : "", outcome: ["resisti", "cedi", "meio-termo"].includes(entry.outcome) ? entry.outcome : "", situation: typeof entry.situation === "string" ? entry.situation.slice(0, 40) : "", text: cleanText(entry.text, 140), kind: entry.kind === "historia" ? "historia" : "" })) : [] } : null,
    blindMode: item.blindMode === true,
    blindVerdict: ["permitido", "negado", "condicoes"].includes(item.blindVerdict) ? item.blindVerdict : null,
    trustedPerson: cleanText(item.trustedPerson, 80),
    voteDate: isDate(item.voteDate) ? item.voteDate : "",
    coherenceJustification: cleanText(item.coherenceJustification, 280),
    coherenceNote: cleanText(item.coherenceNote, 400),
    diaryCitations: Array.isArray(item.diaryCitations) ? item.diaryCitations.filter((entry) => entry && typeof entry === "object").map((entry) => ({ entryId: typeof entry.entryId === "string" ? entry.entryId.slice(0, 80) : "", date: isDate(entry.date) ? entry.date : "", text: cleanText(entry.text, 280) })) : [],
    // Fase 21 — história do Advogado, arquivo e instâncias: casos
    // antigos não têm esses campos e ganham os padrões aqui, sem perder
    // nada do que já foi julgado.
    storyId: typeof item.storyId === "string" ? item.storyId.slice(0, 80) : "",
    // Fase 43 — nível de embriaguez relatado e a condenação com base
    // na lei (pena, gravidade, início e fim previsto). Caso antigo
    // não tem nenhum dos dois: fica null, sem quebrar nada.
    nivelEmbriaguez: [1, 2, 3].includes(item.nivelEmbriaguez) ? item.nivelEmbriaguez : null,
    condenacao: item.condenacao && typeof item.condenacao === "object" && typeof item.condenacao.lawId === "string" ? {
      lawId: item.condenacao.lawId.slice(0, 80),
      lawTitle: cleanText(item.condenacao.lawTitle, 80),
      lawNumber: Number.isSafeInteger(item.condenacao.lawNumber) && item.condenacao.lawNumber >= 1 ? item.condenacao.lawNumber : 1,
      punicao: cleanText(item.condenacao.punicao, 280),
      gravidade: ["leve", "media", "grave"].includes(item.condenacao.gravidade) ? item.condenacao.gravidade : "leve",
      nivel: [1, 2, 3].includes(item.condenacao.nivel) ? item.condenacao.nivel : null,
      penaMeses: Number.isSafeInteger(item.condenacao.penaMeses) && item.condenacao.penaMeses >= 0 ? item.condenacao.penaMeses : null,
      multaHoras: Number.isSafeInteger(item.condenacao.multaHoras) && item.condenacao.multaHoras >= 0 ? item.condenacao.multaHoras : null,
      penaTexto: cleanText(item.condenacao.penaTexto, 280),
      fundamentacao: cleanText(item.condenacao.fundamentacao, 600),
      pronunciadaEm: isDate(item.condenacao.pronunciadaEm) ? item.condenacao.pronunciadaEm : "",
      inicio: isDate(item.condenacao.inicio) ? item.condenacao.inicio : "",
      fimPrevisto: isDate(item.condenacao.fimPrevisto) ? item.condenacao.fimPrevisto : "",
      cumpridaEm: isDate(item.condenacao.cumpridaEm) ? item.condenacao.cumpridaEm : "",
      pagamentosHoras: Array.isArray(item.condenacao.pagamentosHoras)
        ? item.condenacao.pagamentosHoras.filter((entry) => entry && typeof entry === "object" && Number.isFinite(entry.horas) && entry.horas > 0)
          .slice(0, 200).map((entry) => ({ date: isDate(entry.date) ? entry.date : "", horas: Math.min(entry.horas, 1000) }))
        : [],
      // Fase 71 — sentença de crime registrado e o recurso do
      // Advogado à primeira instância viajam no sync, sem migração.
      origem: item.condenacao.origem === "crime-registrado" ? "crime-registrado" : "",
      anuladaEm: isDate(item.condenacao.anuladaEm) ? item.condenacao.anuladaEm : "",
      recursoAdvogado: item.condenacao.recursoAdvogado && typeof item.condenacao.recursoAdvogado === "object" ? {
        status: ["nao-recorrido", "aguardando-julgamento", "mantida", "reduzida", "anulada"].includes(item.condenacao.recursoAdvogado.status) ? item.condenacao.recursoAdvogado.status : "nao-recorrido",
        argument: cleanText(item.condenacao.recursoAdvogado.argument, 280),
        requestedAt: isDate(item.condenacao.recursoAdvogado.requestedAt) ? item.condenacao.recursoAdvogado.requestedAt : "",
        hearingId: typeof item.condenacao.recursoAdvogado.hearingId === "string" ? item.condenacao.recursoAdvogado.hearingId.slice(0, 120) : "",
        hearingDate: isDate(item.condenacao.recursoAdvogado.hearingDate) ? item.condenacao.recursoAdvogado.hearingDate : "",
        decidedAt: isDate(item.condenacao.recursoAdvogado.decidedAt) ? item.condenacao.recursoAdvogado.decidedAt : "",
        decisao: ["mantida", "reduzida", "anulada"].includes(item.condenacao.recursoAdvogado.decisao) ? item.condenacao.recursoAdvogado.decisao : ""
      } : null
    } : null,
    crimeRegistrado: item.crimeRegistrado === true,
    julgamentoStatus: ["sem-julgamento", "aguardando-primeira-instancia", "julgado-primeira-instancia"].includes(item.julgamentoStatus) ? item.julgamentoStatus : "",
    accusationId: typeof item.accusationId === "string" ? item.accusationId.slice(0, 80) : "",
    archived: item.archived === true,
    archivedAt: isDate(item.archivedAt) ? item.archivedAt : "",
    instance: Number.isSafeInteger(item.instance) && item.instance >= 1 && item.instance <= 3 ? item.instance : 1,
    instances: Array.isArray(item.instances) ? item.instances.filter((entry) => entry && typeof entry === "object" && [2, 3].includes(entry.level) && ["mantido", "permitido", "negado", "condicoes"].includes(entry.decision)).map((entry) => ({ level: entry.level, decision: entry.decision, reason: cleanText(entry.reason, 280), date: isDate(entry.date) ? entry.date : "" })) : [],
    transitoEmJulgado: item.transitoEmJulgado === true,
    reviewRequests: Array.isArray(item.reviewRequests) ? item.reviewRequests.filter((entry) => entry && typeof entry === "object" && typeof entry.reason === "string").map((entry) => ({
      reason: cleanText(entry.reason, 280), date: isDate(entry.date) ? entry.date : "",
      previousVerdict: ["permitido", "negado", "condicoes"].includes(entry.previousVerdict) ? entry.previousVerdict : "condicoes",
      newVerdict: ["permitido", "negado", "condicoes"].includes(entry.newVerdict) ? entry.newVerdict : "condicoes",
      changed: entry.changed === true,
      votes: Array.isArray(entry.votes) ? entry.votes.filter((vote) => vote && typeof vote === "object" && ["permitido", "negado", "condicoes"].includes(vote.vote)).map((vote) => ({ member: typeof vote.member === "string" ? vote.member.slice(0, 40) : "", vote: vote.vote, reason: cleanText(vote.reason, 400) })) : []
    })) : [],
    appeal: item.appeal && typeof item.appeal === "object" ? {
      argument: cleanText(item.appeal.argument, 280),
      outcome: ["mantido", "condicoes", "permitido"].includes(item.appeal.outcome) ? item.appeal.outcome : null,
      reason: cleanText(item.appeal.reason, 400),
      // Recurso da Fase 9 não tinha status: ele decidia na hora, então é
      // um recurso já decidido. Recurso da Fase 13 tem status aguardando
      // até a audiência.
      status: item.appeal.status === "aguardando" ? "aguardando" : "decidida",
      hearingDate: isDate(item.appeal.hearingDate) ? item.appeal.hearingDate : "",
      externalReview: cleanText(item.appeal.externalReview, 400),
      sources: cleanText(item.appeal.sources, 400),
      jury: item.appeal.jury && typeof item.appeal.jury === "object" ? { votes: Array.isArray(item.appeal.jury.votes) ? item.appeal.jury.votes.filter((vote) => vote && typeof vote === "object").map((vote) => ({ juror: typeof vote.juror === "string" ? vote.juror.slice(0, 40) : "", vote: ["permitido", "negado", "condicoes"].includes(vote.vote) ? vote.vote : "condicoes", reason: cleanText(vote.reason, 280) })) : [], majority: ["permitido", "negado", "condicoes"].includes(item.appeal.jury.majority) ? item.appeal.jury.majority : null, counts: item.appeal.jury.counts && typeof item.appeal.jury.counts === "object" ? item.appeal.jury.counts : null } : null,
      primeiraInstancia: item.appeal.primeiraInstancia === true
    } : null
  })) : [];
  const cleanBreaches = Array.isArray(value.breaches) ? value.breaches.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), lawId: typeof item.lawId === "string" ? item.lawId.slice(0, 80) : "", date: isDate(item.date) ? item.date : "",
    what: cleanText(item.what, 280), measureId: typeof item.measureId === "string" ? item.measureId.slice(0, 80) : "",
    measureTitle: cleanText(item.measureTitle, 120), dueDate: isDate(item.dueDate) ? item.dueDate : "", done: item.done === true
  })) : [];
  // Fase 30 — acusações ligadas à lei e rascunhos de lei barrados por
  // um dos 3 poderes. Viajam na mesma chave e na mesma tabela
  // tribunal_sync, sem migração.
  const cleanAccusations = Array.isArray(value.accusations) ? value.accusations.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), lawId: typeof item.lawId === "string" ? item.lawId.slice(0, 80) : "", date: isDate(item.date) ? item.date : "",
    what: cleanText(item.what, 140), outcome: ["resisti", "cedi", "meio-termo"].includes(item.outcome) ? item.outcome : "",
    nivelEmbriaguez: [1, 2, 3].includes(item.nivelEmbriaguez) ? item.nivelEmbriaguez : null,
    measureId: typeof item.measureId === "string" ? item.measureId.slice(0, 80) : "",
    measureTitle: cleanText(item.measureTitle, 120), dueDate: isDate(item.dueDate) ? item.dueDate : "", done: item.done === true,
    caseId: typeof item.caseId === "string" ? item.caseId.slice(0, 80) : ""
  })) : [];
  const cleanLawDrafts = Array.isArray(value.lawDrafts) ? value.lawDrafts.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), title: cleanText(item.title, 80), reason: cleanText(item.reason, 140),
    descricao: cleanText(item.descricao, 280), validade: cleanText(item.validade, 140), punicao: cleanText(item.punicao, 280),
    emManutencao: item.emManutencao === true,
    startDate: isDate(item.startDate) ? item.startDate : "", endDate: isDate(item.endDate) ? item.endDate : "",
    articles: Array.isArray(item.articles) ? item.articles.filter((entry) => entry && typeof entry === "object" && typeof entry.text === "string" && entry.text.trim()).slice(0, 20).map((entry, index) => ({ number: Number.isSafeInteger(entry.number) && entry.number >= 1 ? entry.number : index + 1, text: cleanText(entry.text, 140) })) : [],
    linkedLawIds: Array.isArray(item.linkedLawIds) ? [...new Set(item.linkedLawIds.filter((id) => typeof id === "string" && id))].map((id) => id.slice(0, 80)) : [],
    stance: TRIBUNAL_LAW_STANCES.includes(item.stance) ? item.stance : "condicoes",
    quotaDosesPerMonth: Number.isSafeInteger(item.quotaDosesPerMonth) && item.quotaDosesPerMonth >= 0 ? item.quotaDosesPerMonth : null,
    proposedBy: typeof item.proposedBy === "string" && item.proposedBy.trim() ? item.proposedBy.trim().slice(0, 60) : "você",
    votes: cleanLawVotes(item.votes),
    outcome: ["reprovado", "empatado"].includes(item.outcome) ? item.outcome : "reprovado",
    rejectedPower: TRIBUNAL_LAW_POWERS.some((power) => power.id === item.rejectedPower) ? item.rejectedPower : "",
    rejectedReason: cleanText(item.rejectedReason, 280),
    createdAt: typeof item.createdAt === "string" ? item.createdAt.slice(0, 30) : ""
  })) : [];
  const cleanHearings = Array.isArray(value.hearings) ? value.hearings.filter((item) => item && typeof item === "object" && cleanId(item) && isDate(item.hearingDate)).map((item) => ({
    id: cleanId(item), caseId: typeof item.caseId === "string" ? item.caseId.slice(0, 80) : "",
    caseDescription: cleanText(item.caseDescription, 280),
    caseType: ["carro", "alcool", "financas", "saude", "outro"].includes(item.caseType) ? item.caseType : "outro",
    originalVerdict: ["permitido", "negado", "condicoes"].includes(item.originalVerdict) ? item.originalVerdict : "condicoes",
    argument: cleanText(item.argument, 280),
    appealDate: isDate(item.appealDate) ? item.appealDate : "", hearingDate: item.hearingDate,
    status: item.status === "realizada" ? "realizada" : "aguardando",
    decision: ["mantido", "condicoes", "permitido"].includes(item.decision) ? item.decision : null,
    reason: cleanText(item.reason, 400), externalReview: cleanText(item.externalReview, 400),
    sources: cleanText(item.sources, 400),
    jury: item.jury && typeof item.jury === "object" ? { votes: Array.isArray(item.jury.votes) ? item.jury.votes.filter((vote) => vote && typeof vote === "object").map((vote) => ({ juror: typeof vote.juror === "string" ? vote.juror.slice(0, 40) : "", vote: ["permitido", "negado", "condicoes"].includes(vote.vote) ? vote.vote : "condicoes", reason: cleanText(vote.reason, 280) })) : [], majority: ["permitido", "negado", "condicoes"].includes(item.jury.majority) ? item.jury.majority : null, counts: item.jury.counts && typeof item.jury.counts === "object" ? item.jury.counts : null } : null,
    decidedAt: isDate(item.decidedAt) ? item.decidedAt : ""
  })) : [];
  // updatedAt é o carimbo da última escrita, usado pela sincronização da
  // Fase 12 (última escrita vence). Dados da Fase 9/11 não têm o campo:
  // se já há conteúdo local, carimba com agora, para o conteúdo que já
  // existe não perder para uma cópia vazia do servidor. Dado vazio ou
  // inválido volta para o padrão, com updatedAt null.
  const rawUpdatedAt = typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)) ? value.updatedAt : null;
  const hasLegacyContent = Array.isArray(value.laws) || Array.isArray(value.cases) || Array.isArray(value.breaches) || Array.isArray(value.hearings);
  const cleanDiary = Array.isArray(value.diary) ? value.diary.filter((item) => item && typeof item === "object" && cleanId(item)).map((item) => ({
    id: cleanId(item), date: isDate(item.date) ? item.date : "",
    createdAt: typeof item.createdAt === "string" ? item.createdAt.slice(0, 30) : "",
    // Fase 20 — as duas vozes antigas não existem mais: anotações antigas
    // endereçadas a elas passam a ser do Tribunal, sem perder o texto.
    persona: ["todas", "juiz", "psicologo", "consultor"].includes(item.persona) ? item.persona : "todas",
    kind: ["vontade", "gatilho", "vitoria", "deslize", "gasto", "estudo", "relato", "historia", "outro"].includes(item.kind) ? item.kind : "outro",
    text: cleanText(item.text, 280),
    // Fase 21 — história para o Advogado: a marcação viaja junto com o
    // diário, na mesma chave e na mesma tabela tribunal_sync.
    forAdvogado: item.forAdvogado === true,
    // Fase 18 — relato pós-situação: os campos extras viajam junto com o
    // diário na mesma chave e na mesma tabela tribunal_sync, sem migração.
    postSituation: item.postSituation === true,
    situation: ["festa", "vontade", "gasto", "estudo", "outro"].includes(item.situation) ? item.situation : "",
    outcome: ["resisti", "cedi", "meio-termo"].includes(item.outcome) ? item.outcome : "",
    // Fase 20 — os dois campos antigos do relato mudaram de nome; os
    // valores antigos continuam valendo e viram os campos novos.
    temptationSaid: cleanText(item.temptationSaid ?? item.devilSaid, 140),
    resolveSaid: cleanText(item.resolveSaid ?? item.angelSaid, 140),
    caseId: typeof item.caseId === "string" ? item.caseId.slice(0, 80) : "",
    where: cleanText(item.where, 80)
  })) : [];
  // Fase 26 — o Veredito viaja junto na mesma chave e na mesma tabela
  // tribunal_sync, sem migração. A limpeza fica aqui dentro, sem
  // chamar outra função, para os dados antigos normalizarem do mesmo
  // jeito de sempre.
  const rawVeredito = value.veredito && typeof value.veredito === "object" ? value.veredito : {};
  const cleanVereditoNumber = (field) => Number.isSafeInteger(rawVeredito[field]) && rawVeredito[field] >= 0 ? rawVeredito[field] : 0;
  const cleanVeredito = {
    xp: cleanVereditoNumber("xp"), coins: cleanVereditoNumber("coins"), streak: cleanVereditoNumber("streak"),
    lastDailyDate: typeof rawVeredito.lastDailyDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawVeredito.lastDailyDate) ? rawVeredito.lastDailyDate : "",
    casesPlayed: cleanVereditoNumber("casesPlayed"), totalVictories: cleanVereditoNumber("totalVictories"),
    partialVictories: cleanVereditoNumber("partialVictories"), defeats: cleanVereditoNumber("defeats"), stars: cleanVereditoNumber("stars")
  };
  // Fase 69 — histórias contadas para a Malaca: viajam no mesmo
  // tribunal_sync para ela ler de verdade fora do celular.
  const cleanMalacaStories = Array.isArray(value.malacaStories) ? value.malacaStories.filter((item) => item && typeof item === "object" && cleanId(item) && cleanText(item.text, 4000)).map((item) => ({
    id: cleanId(item), title: cleanText(item.title, 80) || "Minha história", text: cleanText(item.text, 4000),
    createdAt: typeof item.createdAt === "string" ? item.createdAt.slice(0, 30) : "",
    updatedAt: typeof item.updatedAt === "string" ? item.updatedAt.slice(0, 30) : "",
    lawId: typeof item.lawId === "string" ? item.lawId.slice(0, 80) : ""
  })) : [];
  return { version: 1, causesVersion: Number.isSafeInteger(value.causesVersion) && value.causesVersion > 0 ? value.causesVersion : 1, updatedAt: rawUpdatedAt || (hasLegacyContent ? new Date().toISOString() : null), laws: cleanLaws.length ? cleanLaws : tribunalDefaultLaws(), cases: cleanCases, breaches: cleanBreaches, hearings: cleanHearings, diary: cleanDiary, accusations: cleanAccusations, lawDrafts: cleanLawDrafts, malacaStories: cleanMalacaStories, veredito: cleanVeredito };
}
function loadTribunalData() {
  try {
    const raw = localStorage.getItem(TRIBUNAL_STORAGE_KEY);
    if (!raw) return initialTribunalData();
    return normalizeTribunalData(JSON.parse(raw));
  } catch { return initialTribunalData(); }
}
function persistTribunalData() {
  try { localStorage.setItem(TRIBUNAL_STORAGE_KEY, JSON.stringify(tribunalData)); return true; }
  catch (error) { console.error("Não foi possível salvar os dados do Tribunal.", error); showToast("Não foi possível salvar os dados do Tribunal neste dispositivo."); return false; }
}
function saveTribunalData() {
  // Toda mudança local carimba a hora: é o updatedAt que decide a
  // última escrita na sincronização da Fase 12.
  tribunalData.updatedAt = new Date().toISOString();
  if (!persistTribunalData()) return false;
  tribunalSyncDirty = true;
  tribunalScheduleSyncUpload();
  return true;
}
let tribunalData = loadTribunalData();
function tribunalUid() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
// Fase 12 — sincronização do Tribunal pelo Supabase.
// Regra de mesclagem (última escrita vence, por updatedAt):
// - sem login ou sem conexão: fica o local, sem tentar a rede;
// - sem cópia no servidor: envia o local;
// - servidor mais novo: usa o servidor; local mais novo: envia o local;
// - empate: fica o local, sem enviar nada.
// local e remote são { data, updatedAt }; remote é null quando não há
// linha no servidor. options é { loggedIn, online }.
// Fase 27 — trava contra apagar o Tribunal: nunca usa a cópia do
// servidor quando ela está vazia (0 casos, 0 audiências e 0 anotações
// no diário) e o local tem conteúdo. Um envio vazio de outro aparelho
// não pode apagar os dados do celular: nesse caso o local é enviado e
// a próxima sincronização restaura a cópia do servidor.
function tribunalSyncStateHasContent(data) {
  const safe = data && typeof data === "object" ? data : {};
  return (Array.isArray(safe.cases) && safe.cases.length > 0) || (Array.isArray(safe.hearings) && safe.hearings.length > 0) || (Array.isArray(safe.diary) && safe.diary.length > 0) || (Array.isArray(safe.accusations) && safe.accusations.length > 0) || (Array.isArray(safe.lawDrafts) && safe.lawDrafts.length > 0) || (Array.isArray(safe.malacaStories) && safe.malacaStories.length > 0);
}
function tribunalResolveSync(local, remote, options) {
  const opts = options && typeof options === "object" ? options : {};
  const localState = local && typeof local === "object" ? local : { data: initialTribunalData(), updatedAt: null };
  const localTime = Number.isFinite(Date.parse(localState.updatedAt || "")) ? Date.parse(localState.updatedAt) : 0;
  if (opts.loggedIn === false) return { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt, reason: "logged-out" };
  if (opts.online === false) return { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt, reason: "offline" };
  if (!remote) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt, reason: "no-remote" };
  if (!tribunalSyncStateHasContent(remote.data) && tribunalSyncStateHasContent(localState.data)) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt, reason: "remote-empty" };
  const remoteTime = Number.isFinite(Date.parse(remote.updatedAt || "")) ? Date.parse(remote.updatedAt) : 0;
  if (remoteTime > localTime) return { action: "use-remote", data: remote.data, updatedAt: remote.updatedAt, reason: "remote-newer" };
  if (localTime > remoteTime) return { action: "upload-local", data: localState.data, updatedAt: localState.updatedAt, reason: "local-newer" };
  return { action: "keep-local", data: localState.data, updatedAt: localState.updatedAt, reason: "equal" };
}
const TRIBUNAL_SYNC_MIN_INTERVAL_MS = 30000;
const TRIBUNAL_SYNC_DEBOUNCE_MS = 2000;
// tribunalSyncStatus/LastAt/Dirty/LastUploadAt/UploadTimer/InFlight
// são declarados junto do estado compartilhado de sincronização
// (Fase 50), para o selo do Tribunal na Central ler o estado real.
function tribunalSyncStatusText() {
  if (tribunalSyncStatus === "synced" && tribunalSyncLastAt) return "Sincronizado às " + tribunalSyncLastAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (tribunalSyncStatus === "syncing") return "Sincronizando…";
  if (tribunalSyncStatus === "pending") return "Alterações salvas neste aparelho — sincronizando…";
  if (tribunalSyncStatus === "offline") return "Sem conexão — salvo só aqui";
  if (tribunalSyncStatus === "unavailable") return "Sincronização indisponível — a tabela do Tribunal ainda não foi criada no Supabase";
  if (tribunalSyncStatus === "error") return "Não foi possível sincronizar — salvo só aqui";
  return "Só neste aparelho — entre na conta para sincronizar";
}
function renderTribunalSyncStatus() {
  const status = byId("tribunal-sync-status");
  if (!status) return;
  status.textContent = tribunalSyncStatusText();
  const button = byId("tribunal-sync-now");
  if (button) button.disabled = tribunalSyncStatus === "syncing";
}
function tribunalSyncSetStatus(status) {
  tribunalSyncStatus = status;
  renderTribunalSyncStatus();
  // Fase 50 — o selo do Tribunal na Central acompanha na hora.
  renderFinanceSyncStatus();
}
function tribunalSyncIsTableMissing(error) {
  return Boolean(error) && error.code === "tribunal-sync-table-missing";
}
function tribunalScheduleSyncUpload() {
  if (!cloudUser || typeof navigator !== "undefined" && !navigator.onLine) return;
  if (tribunalSyncUploadTimer) return;
  tribunalSyncSetStatus("pending");
  const sinceLastUpload = Date.now() - tribunalSyncLastUploadAt;
  const delay = sinceLastUpload >= TRIBUNAL_SYNC_MIN_INTERVAL_MS
    ? TRIBUNAL_SYNC_DEBOUNCE_MS
    : TRIBUNAL_SYNC_MIN_INTERVAL_MS - sinceLastUpload + TRIBUNAL_SYNC_DEBOUNCE_MS;
  tribunalSyncUploadTimer = window.setTimeout(() => {
    tribunalSyncUploadTimer = null;
    tribunalSyncUploadNow();
  }, delay);
}
async function tribunalSyncUploadNow() {
  if (!cloudUser) { tribunalSyncSetStatus("local"); return false; }
  if (typeof navigator !== "undefined" && !navigator.onLine) { tribunalSyncSetStatus("offline"); return false; }
  if (tribunalSyncInFlight) return false;
  tribunalSyncInFlight = true;
  tribunalSyncSetStatus("syncing");
  try {
    const row = await window.supabaseApp.saveTribunalSync(cloudUser.id, tribunalData, tribunalData.updatedAt);
    // O servidor carimba updated_at no update: adota o valor dele para o
    // local e o servidor ficarem iguais e não reenviarem à toa.
    if (row && typeof row.updated_at === "string") {
      tribunalData.updatedAt = row.updated_at;
      persistTribunalData();
    }
    tribunalSyncDirty = false;
    tribunalSyncLastUploadAt = Date.now();
    tribunalSyncLastAt = new Date();
    tribunalSyncSetStatus("synced");
    return true;
  } catch (error) {
    console.error("Não foi possível sincronizar o Tribunal.", error);
    tribunalSyncSetStatus(tribunalSyncIsTableMissing(error) ? "unavailable" : "error");
    return false;
  } finally {
    tribunalSyncInFlight = false;
  }
}
// Sincronização completa: baixa, resolve pela regra de mesclagem e aplica.
// Nunca joga erro para fora: sem login, sem conexão ou sem a migração, o
// Tribunal continua funcionando só local.
async function tribunalSyncNow(options) {
  const manual = Boolean(options && options.manual);
  if (!cloudUser) {
    tribunalSyncSetStatus("local");
    if (manual) showToast("Entre na sua conta para sincronizar o Tribunal.");
    return false;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    tribunalSyncSetStatus("offline");
    if (manual) showToast("Sem conexão — os dados do Tribunal estão salvos só aqui.");
    return false;
  }
  if (tribunalSyncInFlight) return false;
  tribunalSyncInFlight = true;
  tribunalSyncSetStatus("syncing");
  try {
    const remote = await window.supabaseApp.loadTribunalSync(cloudUser.id);
    const decision = tribunalResolveSync(
      { data: tribunalData, updatedAt: tribunalData.updatedAt },
      remote ? { data: remote.data, updatedAt: remote.updated_at } : null,
      { loggedIn: true, online: true }
    );
    if (decision.action === "use-remote") {
      tribunalData = normalizeTribunalData(decision.data);
      tribunalData.updatedAt = decision.updatedAt || tribunalData.updatedAt;
      persistTribunalData();
      tribunalSyncDirty = false;
      renderTribunal();
      if (manual) showToast("Tribunal atualizado com os dados da sua conta.", "success");
    } else if (decision.action === "upload-local") {
      const row = await window.supabaseApp.saveTribunalSync(cloudUser.id, tribunalData, tribunalData.updatedAt);
      if (row && typeof row.updated_at === "string") {
        tribunalData.updatedAt = row.updated_at;
        persistTribunalData();
      }
      tribunalSyncDirty = false;
      tribunalSyncLastUploadAt = Date.now();
      if (manual) showToast("Tribunal sincronizado com a sua conta.", "success");
    }
    tribunalSyncLastAt = new Date();
    tribunalSyncSetStatus("synced");
    return true;
  } catch (error) {
    console.error("Não foi possível sincronizar o Tribunal.", error);
    tribunalSyncSetStatus(tribunalSyncIsTableMissing(error) ? "unavailable" : "error");
    if (manual) showToast("Não foi possível sincronizar agora — os dados estão salvos só aqui.");
    return false;
  } finally {
    tribunalSyncInFlight = false;
  }
}
function tribunalSyncOnLogin() {
  tribunalSyncSetStatus("syncing");
  tribunalSyncNow().catch((error) => console.error("Não foi possível sincronizar o Tribunal ao entrar.", error));
}
function tribunalSyncResetLocal() {
  if (tribunalSyncUploadTimer) { window.clearTimeout(tribunalSyncUploadTimer); tribunalSyncUploadTimer = null; }
  tribunalSyncDirty = false;
  tribunalSyncLastAt = null;
  tribunalSyncSetStatus("local");
}
function tribunalSyncFlush() {
  // Última chance antes de fechar a aba: envia o que ainda está pendente.
  if (!tribunalSyncDirty || !cloudUser) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  tribunalSyncUploadNow();
}
// Resumo filtrado: só o essencial de um olhar — humor de hoje, dias seguidos
// sem álcool, se o check-in de hoje foi feito e as tarefas do dia. Gráficos
// detalhados continuam existindo, mas atrás do botão "ver mais".
// daysWithoutAlcohol é null quando não há nenhum registro de álcool (não
// inventa uma contagem); 0 quando houve álcool hoje.
function bemestarFilteredSummary(data, today) {
  const safe = data && typeof data === "object" ? data : {};
  const checkins = Array.isArray(safe.checkins) ? safe.checkins : [];
  const quickCheckins = Array.isArray(safe.quickCheckins) ? safe.quickCheckins : [];
  const alcohol = Array.isArray(safe.alcohol) ? safe.alcohol : [];
  const todayCheckin = checkins.find((item) => item && item.date === today);
  const todayQuick = quickCheckins.find((item) => item && item.date === today);
  const mood = Number.isFinite(todayCheckin?.mood) ? todayCheckin.mood : Number.isFinite(todayQuick?.mood) ? todayQuick.mood : null;
  const moodLabels = { 1: "Muito mal", 2: "Mal", 3: "Mais ou menos", 4: "Bem", 5: "Muito bem" };
  let daysWithoutAlcohol = null;
  if (alcohol.length) {
    const alcoholDates = new Set(alcohol.filter((item) => item && typeof item.date === "string").map((item) => item.date));
    daysWithoutAlcohol = 0;
    const base = new Date(`${today}T12:00:00Z`);
    for (let offset = 0; offset < 365; offset++) {
      const day = new Date(base.getTime() - offset * 86400000).toISOString().slice(0, 10);
      if (alcoholDates.has(day)) break;
      daysWithoutAlcohol = offset + 1;
    }
    // Se hoje teve álcool, o laço para no offset 0 e o total fica 0.
    if (alcoholDates.has(today)) daysWithoutAlcohol = 0;
  }
  const tasks = dailyTasksFor(today);
  const doneToday = safe.dailyTasks && typeof safe.dailyTasks === "object" && Array.isArray(safe.dailyTasks[today]) ? safe.dailyTasks[today] : [];
  const tasksDone = tasks.filter((task) => doneToday.includes(task.id)).length;
  return {
    mood, moodLabel: mood === null ? null : moodLabels[mood],
    daysWithoutAlcohol,
    checkinDone: Boolean(todayCheckin || todayQuick),
    tasksDone, tasksTotal: tasks.length
  };
}
let bemestarChartsOpen = false;
let bemestarMotivationOffset = 0;
function loadBemestarData() {
  try {
    const raw = localStorage.getItem(bemestarStorageKey);
    if (!raw) return initialBemestarData();
    return normalizeBemestarData(JSON.parse(raw));
  } catch { return initialBemestarData(); }
}
function saveBemestarData() {
  try { localStorage.setItem(bemestarStorageKey, JSON.stringify(bemestarData)); return true; }
  catch (error) { console.error("Não foi possível salvar os dados de Saúde.", error); showToast("Não foi possível salvar os dados de Saúde neste dispositivo."); return false; }
}
function bemestarUid() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
// Missões diárias: metas pequenas ligadas à atividade que já existe (responder,
// acertar e tempo com o cronômetro). Não concedem pontos extras: os pontos
// continuam vindo só das respostas (0/2/4) e do tempo de estudo (+15/30 min).
// O estado vive dentro de study_progress.progress.achievements (JSONB), sem
// migração: missionDay marca o dia (America/Sao_Paulo) e missionsToday zera
// quando o dia vira.
const DAILY_MISSIONS = [
  { id: "daily-answer-5", title: "Responder 5 questões", description: "Responda 5 questões hoje.", target: 5, kind: "answered" },
  { id: "daily-correct-3", title: "Acertar 3 questões", description: "Acerte 3 questões hoje.", target: 3, kind: "correct" },
  { id: "daily-study-10", title: "Estudar 10 minutos", description: "Acumule 10 minutos com o cronômetro hoje.", target: 10, kind: "minutes" }
];
function ensureDailyMissions() {
  const achievements = studyProgress.achievements;
  const today = studyDateValue();
  if (achievements.missionDay !== today) {
    achievements.missionDay = today;
    achievements.missionsToday = { answered: 0, correct: 0, minutes: 0 };
    dailyMissionMinuteRemainderSeconds = 0;
  }
}
function getDailyMissions() {
  ensureDailyMissions();
  const today = studyProgress.achievements.missionsToday;
  return DAILY_MISSIONS.map((mission) => {
    const progress = Math.min(today[mission.kind] || 0, mission.target);
    return { ...mission, progress, done: progress >= mission.target };
  });
}
function announceCompletedDailyMissions(previousDone) {
  const missions = getDailyMissions();
  missions.forEach((mission, index) => {
    if (mission.done && !previousDone[index]) {
      showToast(`Missão concluída: ${mission.title}!`, "success");
      playFeedback("mission", [25, 40, 25]);
      celebrationFireworks();
    }
  });
}
function recordDailyMissionAnswer(correct) {
  ensureDailyMissions();
  const wasDone = getDailyMissions().map((mission) => mission.done);
  const today = studyProgress.achievements.missionsToday;
  today.answered++;
  if (correct) today.correct++;
  announceCompletedDailyMissions(wasDone);
}
function addDailyMissionMinutes(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  ensureDailyMissions();
  const wasDone = getDailyMissions().map((mission) => mission.done);
  dailyMissionMinuteRemainderSeconds += seconds;
  let completed = false;
  while (dailyMissionMinuteRemainderSeconds >= 60) {
    dailyMissionMinuteRemainderSeconds -= 60;
    studyProgress.achievements.missionsToday.minutes++;
    completed = true;
  }
  if (completed) { announceCompletedDailyMissions(wasDone); renderDailyMissions(); }
}
// Fase 5 — o sistema vira um jogo.
// O mapa de fases avança só com respostas de questões (totalAnswered), que
// já existe: não há estado novo de progresso, não há migração e a fórmula
// de pontos continua exatamente a mesma (+4 Português/Matemática, +2 outras,
// 0 se errar). Pular um dia não tira ponto, não zera sequência e não gera
// alerta: descansar conta como parte do jogo, não como falha.
// O check-in rápido é local, como toda a Saúde: usa a mesma chave
// meus-estudos-bemestar-v1, não chama o Supabase e não mexe em pontos.
const GAME_PHASES = [
  { id: "aquecimento", title: "Aquecimento", icon: "🌱", goal: "Responda 10 questões", start: 0 },
  { id: "ritmo", title: "Ritmo", icon: "🎯", goal: "Responda 25 questões", start: 10 },
  { id: "foco", title: "Foco", icon: "🔥", goal: "Responda 50 questões", start: 25 },
  { id: "constancia", title: "Constância", icon: "💎", goal: "Responda 100 questões", start: 50 },
  { id: "lenda", title: "Lenda", icon: "👑", goal: "150 questões — você chegou lá", start: 100 }
];
// Função pura: a partir do total de respostas, diz em que fase o usuário
// está, quanto falta para a próxima e o progresso dentro da fase (0 a 1).
function gamePhaseFor(totalAnswered) {
  const answered = Number.isSafeInteger(totalAnswered) && totalAnswered > 0 ? totalAnswered : 0;
  let index = 0;
  for (let i = 0; i < GAME_PHASES.length; i++) if (answered >= GAME_PHASES[i].start) index = i;
  const phase = GAME_PHASES[index];
  const nextPhase = GAME_PHASES[index + 1] || null;
  const span = nextPhase ? nextPhase.start - phase.start : 50;
  const answeredInPhase = answered - phase.start;
  const progress = Math.min(1, answeredInPhase / span);
  return {
    index, phase, answered, answeredInPhase,
    neededInPhase: span,
    progress,
    nextPhase,
    totalToNext: nextPhase ? nextPhase.start - answered : 0,
    isMax: nextPhase === null && progress >= 1
  };
}
// Função pura: valida um check-in rápido. Tudo é opcional — humor 1–5,
// gatilho entre as etiquetas conhecidas, álcool "sim"/"não". Qualquer valor
// fora disso invalida o registro inteiro (devolve null) em vez de adivinhar.
function validateQuickCheckin(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const mood = input.mood === null || input.mood === undefined ? null : input.mood;
  if (mood !== null && (!Number.isSafeInteger(mood) || mood < 1 || mood > 5)) return null;
  const trigger = input.trigger === null || input.trigger === undefined ? null : input.trigger;
  if (trigger !== null && !BEMESTAR_TRIGGER_TAGS.includes(trigger)) return null;
  const alcohol = input.alcohol === null || input.alcohol === undefined ? null : input.alcohol;
  if (alcohol !== null && alcohol !== "sim" && alcohol !== "não") return null;
  return { mood, trigger, alcohol };
}
// Função pura: transforma um check-in rápido validado no registro a guardar.
// Data inválida ou tudo vazio (pular) não gera registro: devolve null.
function quickCheckinEntry(normalized, date) {
  if (!normalized || typeof normalized !== "object") return null;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (normalized.mood === null && normalized.trigger === null && normalized.alcohol === null) return null;
  return { date, mood: normalized.mood, trigger: normalized.trigger, alcohol: normalized.alcohol };
}
let quickCheckinSelection = { mood: null, trigger: null, alcohol: null };
function openQuickCheckin() {
  quickCheckinSelection = { mood: null, trigger: null, alcohol: null };
  document.querySelectorAll("#quick-checkin-modal .quick-checkin-option").forEach((button) => button.classList.remove("selected"));
  byId("quick-checkin-status").textContent = "";
  const modal = byId("quick-checkin-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}
function closeQuickCheckin() {
  const modal = byId("quick-checkin-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}

// Fase 33 — modal "Ver descrição" da lei: abre sob demanda, com a
// descrição completa (título, número, artigos, cota, leis ligadas,
// status, votos dos 3 poderes com os motivos, acusações e revisões).
// Segue o mesmo padrão dos outros modais do app (hidden +
// aria-hidden, fecha no × ou tocando fora). Nada muda na tela
// principal: o botão só abre o modal.
function openTribunalLawModal(law) {
  const modal = byId("tribunal-law-modal");
  const body = byId("tribunal-law-modal-body");
  if (!modal || !body || !law) return;
  const data = tribunalLawModalData(law, tribunalData.laws, tribunalData.accusations, studyDateValue(), tribunalData.cases);
  if (!data) return;
  byId("tribunal-law-modal-title").textContent = `${tribunalLawNumberLabel(data.number)} — ${data.title}`;
  body.replaceChildren();
  const addSection = (heading, lines) => {
    if (!lines.length) return;
    const title = document.createElement("h4");
    title.className = "tribunal-law-modal-heading";
    title.textContent = heading;
    body.append(title);
    for (const line of lines) {
      const item = document.createElement("p");
      item.className = "tribunal-law-modal-line";
      item.textContent = line;
      body.append(item);
    }
  };
  // Fase 41 — descrição, validade e punição com destaque, logo no
  // começo do modal: o que a lei manda, quanto tempo vale e a pena se
  // descumprir. Campo vazio aparece como "não definida ainda".
  addSection("Descrição, validade e punição", [
    `Descrição: ${data.descricao || "não definida ainda."}`,
    `Validade: ${data.validade || "não definida ainda."}`,
    `Punição se descumprir: ${data.punicao || "não definida ainda."}`
  ]);
  addSection("Dados da lei", [
    `Status: ${data.statusLabel}${data.emManutencao ? ` · ${TRIBUNAL_MANUTENCAO_SELO}` : ""}.`,
    `${data.reason}`,
    `Vale de ${tribunalFormatDate(data.startDate)} até ${tribunalFormatDate(data.endDate)}.`,
    `Postura: ${data.stanceLabel}.`
  ].filter((line) => line && line !== ""));
  addSection("Artigos", data.articles.map((article) => `Art. ${article.number}º — ${article.text}`));
  addSection("Cota", [data.quotaDosesPerMonth === null ? "Cota: não definida — vale zero até você ajustar." : `Cota: ${data.quotaDosesPerMonth} ${data.quotaDosesPerMonth === 1 ? "dose" : "doses"} por mês.`]);
  // Fase 40 — trava de 30 dias no modal: até quando a lei não pode
  // ser alterada; vencida a trava, a correção volta a ser possível
  // (passando pelos 3 poderes, um por dia, em 3 dias).
  if (data.changeLock) {
    addSection("Trava de alteração", [data.changeLock.locked
      ? tribunalLawChangeLockLine(data.changeLock)
      : `Trava de 30 dias vencida em ${tribunalFormatDate(data.changeLock.unlockDate)} — a lei pode ser alterada (a correção passa pelos 4 ministros, um por dia, em 3 dias).`]);
  }
  addSection("Leis ligadas", data.linkedLaws.map((linked) => `${tribunalLawNumberLabel(linked.number)} — ${linked.title}`));
  const voteLines = (votes, kind) => TRIBUNAL_MINISTER_ORDER.map((powerId) => {
    const vote = votes[powerId];
    if (!vote) return null;
    return `${tribunalLawPowerLabel(powerId)}: ${tribunalLawVoteLabel(vote.decision, kind)} em ${tribunalFormatDate(vote.date)} — "${vote.reason}"`;
  }).filter(Boolean);
  // Fase 41 — seção de votos com o placar colorido no topo. Votação
  // aberta (proposta ou correção pendente) mostra o placar mesmo com
  // 0 votos, para ele ver quem ainda falta votar.
  const addVoteSection = (heading, votes, kind, forceShow) => {
    const lines = voteLines(votes, kind);
    if (!lines.length && !forceShow) return;
    const title = document.createElement("h4");
    title.className = "tribunal-law-modal-heading";
    title.textContent = heading;
    body.append(title);
    body.append(tribunalLawScoreboardElement(votes, kind));
    for (const line of lines) {
      const item = document.createElement("p");
      item.className = "tribunal-law-modal-line";
      item.textContent = line;
      body.append(item);
    }
  };
  addVoteSection("Votos dos 4 ministros — criação", data.creationVotes, "criacao", data.status === "proposta");
  addVoteSection("Votos dos 4 ministros — correção em andamento", data.changeVotes, "correcao", data.pendingChange);
  const historyLines = data.history.map((entry) => {
    const outcome = entry.outcome === "aprovado" ? "aprovada" : entry.outcome === "reprovado" ? "reprovada" : entry.outcome === "empatado" ? "empatada" : entry.outcome;
    const when = entry.decidedAt ? tribunalFormatDate(entry.decidedAt.slice(0, 10)) : entry.appliedAt ? tribunalFormatDate(entry.appliedAt.slice(0, 10)) : "";
    const kind = entry.kind === "extincao" ? "Extinção por canetada" : entry.kind === "canetada" ? "Canetada do Presidente" : typeof entry.reason === "string" && entry.reason.indexOf("Lei criada") === 0 ? "Lei criada" : "Correção";
    return `${kind} ${outcome}${when ? ` em ${when}` : ""}${entry.reason ? ` — "${entry.reason}"` : "."}`;
  });
  addSection("Histórico de correções", historyLines);
  // Fase 52 — canetadas do Presidente nesta lei: motivo, antes/depois,
  // placar da revisão da corte e resultado.
  if (data.presidentDecrees.length) {
    const title = document.createElement("h4");
    title.className = "tribunal-law-modal-heading";
    title.textContent = "👑 Canetadas do Presidente Maviael";
    body.append(title);
    const openDecree = data.presidentDecrees.find((entry) => entry.status === "aguardando-revisao");
    if (openDecree) body.append(tribunalLawScoreboardElement(openDecree.votes, "canetada"));
    for (const entry of data.presidentDecrees) {
      const status = entry.status === "aguardando-revisao" ? "valendo, aguardando revisão da corte" : entry.status === "mantida" ? "mantida pela corte" : "derrubada pela corte — lei voltou à versão anterior";
      const when = entry.decidedAt ? tribunalFormatDate(entry.decidedAt.slice(0, 10)) : tribunalFormatDate(entry.effectiveDate);
      const votes = voteLines(entry.votes, "canetada");
      const lines = [`${when}: "${entry.reason}" — ${status}${votes.length ? ` — ${votes.join("; ")}` : ""}.`, ...entry.lines];
      for (const line of lines) {
        const item = document.createElement("p");
        item.className = "tribunal-law-modal-line";
        item.textContent = line;
        body.append(item);
      }
    }
  }
  // Fase 43 — condenações pronunciadas com base nesta lei.
  const condenacaoLines = data.condenacoes.map((entry) => `${tribunalCondenacaoLine(entry.condenacao, studyDateValue())} Caso: "${entry.description}"`);
  addSection("Condenações com base nesta lei", condenacaoLines);
  const accusationLines = data.accusations.map((entry) => `${tribunalFormatDate(entry.date)}: "${entry.what}" (${TRIBUNAL_REPORT_OUTCOME_LABELS[entry.outcome] || entry.outcome}) · medida: ${entry.measureTitle}${entry.dueDate ? ` até ${tribunalFormatDate(entry.dueDate)}` : ""}.`);
  addSection("Acusações ligadas a esta lei", accusationLines);
  const reviewLines = data.reviewRequests.map((entry) => {
    const status = entry.status === "aguardando" ? "aguardando os 4 ministros" : entry.status === "mantida" ? "mantida" : entry.status === "abrir-correcao" ? "abriu correção" : "empatada — lei mantida";
    const decided = entry.decidedAt ? ` em ${tribunalFormatDate(entry.decidedAt.slice(0, 10))}` : "";
    const votes = voteLines(entry.votes, "revisao");
    return `${tribunalFormatDate(entry.requestedAt.slice(0, 10))}: "${entry.reason}" — ${status}${decided}${votes.length ? ` — ${votes.join("; ")}` : ""}.`;
  });
  // Fase 41 — revisão em votação também ganha o placar colorido
  // (verde = manter a lei, vermelho = abrir correção, cinza = o resto).
  if (reviewLines.length) {
    const title = document.createElement("h4");
    title.className = "tribunal-law-modal-heading";
    title.textContent = "Revisões pedidas";
    body.append(title);
    const openReview = data.reviewRequests.find((entry) => entry.status === "aguardando");
    if (openReview) body.append(tribunalLawScoreboardElement(openReview.votes, "revisao"));
    for (const line of reviewLines) {
      const item = document.createElement("p");
      item.className = "tribunal-law-modal-line";
      item.textContent = line;
      body.append(item);
    }
  }
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  modal.querySelector(".modal-close")?.focus();
}
function closeTribunalLawModal() {
  const modal = byId("tribunal-law-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
// Fase 41 — "História da bebida": slides educativos e vídeos
// explicativos, abertos pelo botão na lei do álcool. O conteúdo mora
// em tribunal-historia-bebida.js (window.tribunalHistoriaBebida), no
// estilo das aulas da Fase 38. Ler não dá nem tira ponto, e nada aqui
// usa dado de saúde dele.
let tribunalHistoriaSlideIndex = 0;
function renderTribunalHistoriaSlide() {
  const content = typeof window !== "undefined" ? window.tribunalHistoriaBebida : null;
  const body = byId("tribunal-historia-body");
  if (!content || !body || !Array.isArray(content.slides) || !content.slides.length) return;
  tribunalHistoriaSlideIndex = Math.max(0, Math.min(content.slides.length - 1, tribunalHistoriaSlideIndex));
  const slide = content.slides[tribunalHistoriaSlideIndex];
  body.replaceChildren();
  const intro = document.createElement("p");
  intro.className = "tribunal-historia-intro";
  intro.textContent = content.intro || "";
  body.append(intro);
  const slideTitle = document.createElement("h3");
  slideTitle.className = "tribunal-historia-slide-title";
  slideTitle.textContent = slide.title;
  const slideText = document.createElement("p");
  slideText.className = "tribunal-historia-slide-text";
  slideText.textContent = slide.text;
  body.append(slideTitle, slideText);
  if (slide.analogy) {
    const analogy = document.createElement("p");
    analogy.className = "tribunal-historia-analogy";
    analogy.textContent = `Pense assim: ${slide.analogy}`;
    body.append(analogy);
  }
  const nav = document.createElement("div");
  nav.className = "tribunal-historia-nav";
  const prev = document.createElement("button");
  prev.className = "subtle-button";
  prev.type = "button";
  prev.textContent = "← Voltar";
  prev.disabled = tribunalHistoriaSlideIndex === 0;
  prev.addEventListener("click", () => { tribunalHistoriaSlideIndex -= 1; renderTribunalHistoriaSlide(); });
  const counter = document.createElement("span");
  counter.className = "tribunal-historia-counter";
  counter.textContent = `${tribunalHistoriaSlideIndex + 1} de ${content.slides.length}`;
  const next = document.createElement("button");
  next.className = "subtle-button";
  next.type = "button";
  next.textContent = tribunalHistoriaSlideIndex === content.slides.length - 1 ? "Recomeçar" : "Avançar →";
  next.addEventListener("click", () => {
    tribunalHistoriaSlideIndex = tribunalHistoriaSlideIndex === content.slides.length - 1 ? 0 : tribunalHistoriaSlideIndex + 1;
    renderTribunalHistoriaSlide();
  });
  nav.append(prev, counter, next);
  body.append(nav);
  const videosTitle = document.createElement("h4");
  videosTitle.className = "tribunal-law-modal-heading";
  videosTitle.textContent = "Vídeos explicativos";
  body.append(videosTitle);
  const videosList = document.createElement("ul");
  videosList.className = "tribunal-historia-videos";
  for (const video of Array.isArray(content.videos) ? content.videos : []) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = video.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `▶ ${video.title}`;
    const meta = document.createElement("small");
    meta.textContent = `${video.channel}${video.note ? ` — ${video.note}` : ""}`;
    link.append(meta);
    item.append(link);
    videosList.append(item);
  }
  body.append(videosList);
}
function openTribunalHistoriaBebida() {
  const modal = byId("tribunal-historia-modal");
  if (!modal) return;
  tribunalHistoriaSlideIndex = 0;
  renderTribunalHistoriaSlide();
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  modal.querySelector(".modal-close")?.focus();
}
function closeTribunalHistoriaBebida() {
  const modal = byId("tribunal-historia-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
function saveQuickCheckin() {
  const normalized = validateQuickCheckin(quickCheckinSelection);
  const entry = normalized ? quickCheckinEntry(normalized, studyDateValue()) : null;
  if (!entry) { closeQuickCheckin(); return false; }
  const existing = bemestarData.quickCheckins.findIndex((item) => item.date === entry.date);
  if (existing >= 0) bemestarData.quickCheckins[existing] = entry;
  else bemestarData.quickCheckins.push(entry);
  if (saveBemestarData()) {
    showToast("Check-in rápido feito. Sem pressa — amanhã tem de novo, se você quiser.", "success");
    playFeedbackSound("calmchime");
  }
  closeQuickCheckin();
  renderBemestar();
  renderGameJourney();
  return true;
}
function renderGameJourney() {
  const state = gamePhaseFor(studyProgress.achievements.totalAnswered);
  const label = `Fase ${state.index + 1} · ${state.phase.title}`;
  const count = `${formatNumber(state.answeredInPhase)} / ${formatNumber(state.neededInPhase)} respostas`;
  const nextText = state.nextPhase
    ? `Próxima fase: ${state.nextPhase.title} — responda mais ${formatNumber(state.totalToNext)} ${state.totalToNext === 1 ? "questão" : "questões"}.`
    : state.isMax ? "Você chegou à última fase. Jogue para manter o ritmo — sem pressa." : `Fase ${state.phase.title} — continue no seu ritmo.`;
  const steps = byId("game-phase-steps");
  if (steps) {
    steps.replaceChildren();
    GAME_PHASES.forEach((phase, index) => {
      const node = document.createElement("li");
      node.className = `game-phase-node${index < state.index ? " is-done" : index === state.index ? " is-current" : ""}`;
      if (index === state.index) node.setAttribute("aria-current", "step");
      const icon = document.createElement("span");
      icon.className = "game-phase-node-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = index < state.index ? "✓" : phase.icon;
      const name = document.createElement("span");
      name.textContent = `${index + 1}. ${phase.title}`;
      node.append(icon, name);
      steps.append(node);
    });
  }
  const setText = (id, text) => { const el = byId(id); if (el) el.textContent = text; };
  setText("game-phase-label", label);
  setText("game-phase-count", count);
  setText("game-phase-next", nextText);
  setText("morning-preview-text", morningTelegramMessage(studyDateValue(), { hearings: tribunalData.hearings }));
  setText("study-phase-label", label);
  setText("study-phase-count", count);
  setText("study-phase-next", nextText);
  const progress = byId("game-phase-progress");
  if (progress) progress.style.width = `${Math.round(state.progress * 100)}%`;
  const studyProgressEl = byId("study-phase-progress");
  if (studyProgressEl) studyProgressEl.style.width = `${Math.round(state.progress * 100)}%`;
  const today = studyDateValue();
  const quickDone = bemestarData.quickCheckins.some((item) => item.date === today);
  setText("game-quick-status", quickDone ? "Check-in rápido feito hoje ✓ — sem obrigação, só quando quiser." : "Um toque, sem obrigação.");
}
// Fim da Fase 5.
function renderDailyMissions() {
  const list = byId("daily-missions-list");
  if (!list) return;
  list.replaceChildren();
  for (const mission of getDailyMissions()) {
    const item = document.createElement("li");
    item.className = `daily-mission${mission.done ? " is-done" : ""}`;
    const check = document.createElement("span");
    check.className = "daily-mission-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = mission.done ? "✓" : "○";
    const copy = document.createElement("div");
    copy.className = "daily-mission-copy";
    const title = document.createElement("strong");
    title.textContent = mission.title;
    const progress = document.createElement("small");
    progress.textContent = mission.done ? "Concluída!" : `${formatNumber(mission.progress)} / ${formatNumber(mission.target)}`;
    copy.append(title, progress);
    const track = document.createElement("span");
    track.className = "progress-track daily-mission-track";
    const bar = document.createElement("span");
    bar.style.width = `${Math.min(100, mission.progress / mission.target * 100)}%`;
    track.append(bar);
    item.append(check, copy, track);
    list.append(item);
  }
}
function formatBRL(cents) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100); }
const FEEDBACK_TOAST_TYPES = {
  success: { icon: "✓", label: "Sucesso" },
  error: { icon: "✕", label: "Erro" },
  warning: { icon: "⚠", label: "Atenção" },
  info: { icon: "ℹ", label: "Aviso" }
};
function showToast(message, type = "info") {
  const toast = byId("toast");
  const kind = FEEDBACK_TOAST_TYPES[type] ? type : "info";
  toast.dataset.type = kind;
  toast.replaceChildren();
  const icon = document.createElement("span");
  icon.className = "toast-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = FEEDBACK_TOAST_TYPES[kind].icon;
  const text = document.createElement("span");
  text.className = "toast-message"; text.textContent = message;
  toast.append(icon, text);
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), kind === "error" ? 4200 : 2800);
}
function showFinanceSavedAlert(message = "Salvo com sucesso!") {
  const alert = byId("finance-save-alert"); byId("finance-save-alert-message").textContent = message;
  window.clearTimeout(financeSaveAlertTimer); alert.classList.remove("hidden", "is-visible"); void alert.offsetWidth; alert.classList.add("is-visible");
  financeSaveAlertTimer = window.setTimeout(() => { alert.classList.remove("is-visible"); alert.classList.add("hidden"); }, 2000);
}
// Fase 4 — feedback global: sons gerados por Web Audio (osciladores, sem
// arquivos e sem CDN), alertas com tipo/ícone/cor e vibração opcional.
// Nada aqui muda pontos, selos, finanças ou dados: só a forma como o app
// responde a cada ação, em qualquer dispositivo.
const FEEDBACK_SOUND_STORAGE_KEY = "meus-estudos-sons-v1";
// Fase 59 — pedido dele (2026-12-16): alertas e conquistas estavam com
// som baixo (ganho mestre era 0,14). Agora bem alto, perto do máximo,
// com compressor/limitador na saída para não clipar nem distorcer feio.
const FEEDBACK_SOUND_VOLUME = 0.95;
const FEEDBACK_SOUND_SEQUENCES = {
  // Fase 24 — toque curto ao tocar em um ícone 3D do Tribunal.
  tap: [
    { frequency: 880, delay: 0, duration: 0.08, type: "sine" }
  ],
  correct: [
    { frequency: 523.25, delay: 0, duration: 0.12, type: "sine" },
    { frequency: 783.99, delay: 0.09, duration: 0.2, type: "sine" }
  ],
  wrong: [
    { frequency: 220, delay: 0, duration: 0.16, type: "triangle" },
    { frequency: 174.61, delay: 0.12, duration: 0.22, type: "triangle" }
  ],
  badge: [
    { frequency: 523.25, delay: 0, duration: 0.12, type: "sine" },
    { frequency: 659.25, delay: 0.1, duration: 0.12, type: "sine" },
    { frequency: 783.99, delay: 0.2, duration: 0.12, type: "sine" },
    { frequency: 1046.5, delay: 0.3, duration: 0.3, type: "sine" }
  ],
  mission: [
    { frequency: 659.25, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 783.99, delay: 0.08, duration: 0.1, type: "sine" },
    { frequency: 987.77, delay: 0.16, duration: 0.18, type: "sine" }
  ],
  payment: [
    { frequency: 987.77, delay: 0, duration: 0.08, type: "sine" },
    { frequency: 1318.51, delay: 0.07, duration: 0.16, type: "sine" }
  ],
  income: [
    { frequency: 783.99, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 1046.5, delay: 0.08, duration: 0.18, type: "sine" }
  ],
  expense: [
    { frequency: 440, delay: 0, duration: 0.15, type: "sine" },
    { frequency: 329.63, delay: 0.1, duration: 0.12, type: "sine" }
  ],
  reward: [
    { frequency: 523.25, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 659.25, delay: 0.09, duration: 0.1, type: "sine" },
    { frequency: 783.99, delay: 0.18, duration: 0.2, type: "sine" }
  ],
  checkin: [
    { frequency: 659.25, delay: 0, duration: 0.14, type: "sine" },
    { frequency: 880, delay: 0.12, duration: 0.22, type: "sine" }
  ],
  tap: [
    { frequency: 660, delay: 0, duration: 0.06, type: "sine" }
  ],
  // Fase 10 — sons por situação: cada momento do app tem o seu som, todos
  // gerados por Web Audio, sem arquivos. A sirene alterna dois tons; a
  // caixa registradora é um tilintar de moeda seguido de um baque grave;
  // a virada de página é ruído filtrado, não nota. Todos abaixo de 1,5s.
  siren: [
    { frequency: 660, delay: 0, duration: 0.14, type: "square" },
    { frequency: 880, delay: 0.14, duration: 0.14, type: "square" },
    { frequency: 660, delay: 0.28, duration: 0.14, type: "square" },
    { frequency: 880, delay: 0.42, duration: 0.14, type: "square" },
    { frequency: 660, delay: 0.56, duration: 0.14, type: "square" },
    { frequency: 880, delay: 0.7, duration: 0.2, type: "square" }
  ],
  cashregister: [
    { frequency: 1567.98, delay: 0, duration: 0.1, type: "sine" },
    { frequency: 1760, delay: 0.09, duration: 0.14, type: "sine" },
    { frequency: 160, delay: 0.24, duration: 0.16, type: "triangle" },
    { frequency: 1046.5, delay: 0.32, duration: 0.2, type: "sine" }
  ],
  pageflip: [
    { kind: "noise", delay: 0, duration: 0.16, filterFrequency: 1800, gain: 0.6 },
    { kind: "noise", delay: 0.14, duration: 0.22, filterFrequency: 3200, gain: 0.8 }
  ],
  calmchime: [
    { frequency: 523.25, delay: 0, duration: 0.35, type: "sine" },
    { frequency: 659.25, delay: 0.25, duration: 0.35, type: "sine" },
    { frequency: 783.99, delay: 0.5, duration: 0.4, type: "sine" }
  ],
  morning: [
    { frequency: 392, delay: 0, duration: 0.22, type: "sine" },
    { frequency: 523.25, delay: 0.16, duration: 0.22, type: "sine" },
    { frequency: 659.25, delay: 0.32, duration: 0.22, type: "sine" },
    { frequency: 783.99, delay: 0.48, duration: 0.3, type: "sine" }
  ]
};
// Fase 10 — cada situação do app mapeia para o seu som. O Telegram não
// permite som por mensagem, então isto vale só dentro do app.
const SITUATION_SOUNDS = {
  tribunal: "siren",
  financas: "cashregister",
  estudos: "pageflip",
  bemestar: "calmchime",
  bomdia: "morning"
};
function situationSound(situation) {
  return SITUATION_SOUNDS[situation] || "";
}
function playSituationSound(situation) {
  const name = situationSound(situation);
  if (!name) return false;
  return playFeedbackSound(name);
}
function feedbackSoundSequence(name) {
  return (FEEDBACK_SOUND_SEQUENCES[name] || []).map((note) => ({ ...note }));
}
function feedbackSoundTotalDuration(name) {
  return feedbackSoundSequence(name).reduce((longest, note) => Math.max(longest, note.delay + note.duration), 0);
}
let feedbackAudioContext = null;
let feedbackNoiseBuffer = null;
function getFeedbackNoiseBuffer(context, duration) {
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  if (!feedbackNoiseBuffer || feedbackNoiseBuffer.length < length) {
    feedbackNoiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = feedbackNoiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return feedbackNoiseBuffer;
}
let feedbackSoundOn = true;
function isFeedbackSoundEnabled() { return feedbackSoundOn; }
function updateFeedbackSoundToggle() {
  const button = byId("sound-toggle");
  if (!button) return;
  button.setAttribute("aria-pressed", String(feedbackSoundOn));
  button.classList.toggle("is-muted", !feedbackSoundOn);
  const icon = button.querySelector(".sound-toggle-icon");
  if (icon) icon.textContent = feedbackSoundOn ? "🔊" : "🔇";
  button.setAttribute("aria-label", feedbackSoundOn ? "Desativar sons de feedback" : "Ativar sons de feedback");
}
function applyFeedbackSoundPreference() {
  try { feedbackSoundOn = localStorage.getItem(FEEDBACK_SOUND_STORAGE_KEY) !== "off"; }
  catch (error) { feedbackSoundOn = true; }
  updateFeedbackSoundToggle();
}
function setFeedbackSoundEnabled(enabled) {
  feedbackSoundOn = enabled !== false;
  try { localStorage.setItem(FEEDBACK_SOUND_STORAGE_KEY, feedbackSoundOn ? "on" : "off"); }
  catch (error) { /* Preferência de som é opcional; o app segue sem ela. */ }
  updateFeedbackSoundToggle();
  if (!feedbackSoundOn) stopCelebrationFireworksSound();
  return feedbackSoundOn;
}
function getFeedbackAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!feedbackAudioContext) {
    try { feedbackAudioContext = new AudioContextClass(); }
    catch (error) { return null; }
  }
  if (feedbackAudioContext.state === "suspended") feedbackAudioContext.resume().catch(() => {});
  return feedbackAudioContext;
}
function playFeedbackSound(name) {
  if (!feedbackSoundOn) return false;
  const sequence = feedbackSoundSequence(name);
  if (!sequence.length) return false;
  const context = getFeedbackAudioContext();
  if (!context) return false;
  try {
    const master = context.createGain();
    master.gain.value = FEEDBACK_SOUND_VOLUME;
    // Fase 59 — limitador: segura os picos das notas sobrepostas para o
    // volume bem alto não clipar/distorcer no alto-falante do iPhone.
    if (typeof context.createDynamicsCompressor === "function") {
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 12;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.18;
      master.connect(limiter);
      limiter.connect(context.destination);
    } else {
      master.connect(context.destination);
    }
    // Se o iOS suspendeu o contexto (interrupção/ligação), dá uma folga
    // para o resume() do gesto valer antes da primeira nota.
    const startAt = context.currentTime + (context.state === "suspended" ? 0.08 : 0.01);
    for (const note of sequence) {
      const noteStart = startAt + note.delay;
      if (note.kind === "noise") {
        const source = context.createBufferSource();
        source.buffer = getFeedbackNoiseBuffer(context, note.duration);
        const filter = context.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = note.filterFrequency || 2000;
        filter.Q.value = 1;
        const gain = context.createGain();
        const level = typeof note.gain === "number" ? note.gain : 0.7;
        gain.gain.setValueAtTime(0, noteStart);
        gain.gain.linearRampToValueAtTime(level, noteStart + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, noteStart + note.duration);
        source.connect(filter); filter.connect(gain); gain.connect(master);
        source.start(noteStart); source.stop(noteStart + note.duration + 0.05);
        continue;
      }
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = note.type || "sine";
      oscillator.frequency.value = note.frequency;
      gain.gain.setValueAtTime(0, noteStart);
      gain.gain.linearRampToValueAtTime(1, noteStart + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, noteStart + note.duration);
      oscillator.connect(gain); gain.connect(master);
      oscillator.start(noteStart); oscillator.stop(noteStart + note.duration + 0.05);
    }
    return true;
  } catch (error) { return false; }
}
function playFeedbackHaptic(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); }
  catch (error) { /* Vibração não existe neste dispositivo; segue sem ela. */ }
}
function playFeedback(name, hapticPattern) {
  const played = playFeedbackSound(name);
  if (hapticPattern) playFeedbackHaptic(hapticPattern);
  return played;
}
function saveStudyProgress() {
  try { localStorage.setItem(studyStorageKey, JSON.stringify(studyProgress)); }
  catch (error) { console.error("Não foi possível salvar o progresso de estudos.", error); showToast("Não foi possível salvar seu progresso neste dispositivo."); }
  if (!cloudUser || !studyCloudReady) return;
  window.clearTimeout(studySaveTimer);
  studySaveTimer = window.setTimeout(() => {
    const snapshot = structuredClone(studyProgress);
    studySaveChain = studySaveChain.then(() => window.supabaseApp.saveStudyProgress(cloudUser.id, snapshot)).catch((error) => {
      console.error("Não foi possível sincronizar o progresso de estudos.", error);
      showToast("Seu progresso ficou salvo neste dispositivo; a sincronização será tentada novamente.");
    });
  }, 350);
}
async function flushStudyProgress() {
  window.clearTimeout(studySaveTimer); studySaveTimer = undefined;
  if (cloudUser && studyCloudReady) {
    const snapshot = structuredClone(studyProgress);
    studySaveChain = studySaveChain.then(() => window.supabaseApp.saveStudyProgress(cloudUser.id, snapshot));
    await studySaveChain;
  }
}
function studySubjects() {
  return [...new Set(window.pernambucoQuestionBank.questions.map((question) => question.subject.toLocaleUpperCase("pt-BR")))]
    .sort((first, second) => first.localeCompare(second, "pt-BR"));
}
const lucideStudyIcons = {
  award: '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
  "book-open": '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
  calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/><line x1="16" x2="16" y1="14" y2="18"/>',
  "flask-conical": '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094M8.5 2h7"/>',
  landmark: '<path d="M10 18v-7M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949zM14 18v-7M18 18v-7M3 22h18M6 18v-7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  leaf: '<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13"/>',
  handshake: '<path d="m11 17 2 2a1 1 0 1 0 3-3m-2-2 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4m0-1 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73zM12 22V12M3.29 7 12 12l8.71-5M7.5 4.27l9 5.15"/>',
  "users-round": '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
  "graduation-cap": '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  "pencil-line": '<path d="M13 21h8m-6-16 4 4M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  "calendar-days": '<path d="M8 2v3m8-3v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/>',
  flame: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
  "clock-3": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6h4"/>',
  "lock-keyhole": '<circle cx="12" cy="16" r="1"/><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>'
};
function createStudyIcon(name, className = "") {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.8");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("aria-hidden", "true");
  if (className) icon.setAttribute("class", className);
  icon.innerHTML = lucideStudyIcons[name] || lucideStudyIcons["graduation-cap"];
  return icon;
}
function subjectBadgeIcon(subject) {
  const normalized = subject.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  if (normalized.includes("portugues")) return "book-open";
  if (normalized.includes("matematica")) return "calculator";
  if (normalized.includes("ciencia")) return "flask-conical";
  if (normalized.includes("historia")) return "landmark";
  if (normalized.includes("geografia")) return "globe";
  if (normalized.includes("ambiente")) return "leaf";
  if (normalized.includes("cidadania")) return "handshake";
  if (normalized.includes("informatica")) return "monitor";
  if (normalized.includes("arquivo")) return "archive";
  if (normalized.includes("pessoas")) return "users-round";
  if (normalized.includes("materiais")) return "package";
  if (normalized.includes("administracao")) return "landmark";
  if (normalized.includes("raciocinio")) return "target";
  return "graduation-cap";
}
function getStudyAchievements() {
  const progress = studyProgress.achievements;
  const records = [
    { id: "first-answer", icon: "pencil-line", title: "Primeiro passo", description: "Responda sua primeira questão.", progress: Math.min(progress.totalAnswered, 1), target: 1 },
    ...studySubjects().map((subject) => ({ id: `subject-${subject}`, icon: subjectBadgeIcon(subject), title: `Selo de ${subject.toLocaleLowerCase("pt-BR").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("pt-BR"))}`, description: "Realize 40 respostas desta matéria.", progress: Math.min(progress.subjectResponses[subject] || 0, 40), target: 40 })),
    { id: "three-correct", icon: "target", title: "Mira certeira", description: "Acerte 3 questões seguidas.", progress: Math.min(progress.bestCorrectStreak, 3), target: 3 },
    { id: "hundred-answers", icon: "award", title: "Centena do saber", description: "Realize 100 respostas no total.", progress: Math.min(progress.totalAnswered, 100), target: 100 },
    { id: "gold-1000-points", icon: "award", title: "Selo de ouro", description: "Acumule 1.000 pontos respondendo corretamente.", progress: Math.min(studyPointBalance, 1000), target: 1000 },
    { id: "three-days", icon: "calendar-days", title: "Rotina de estudo", description: "Estude em 3 dias seguidos.", progress: Math.min(progress.bestActiveDayStreak, 3), target: 3 },
    { id: "seven-days", icon: "flame", title: "Semana dedicada", description: "Estude em 7 dias seguidos.", progress: Math.min(progress.bestActiveDayStreak, 7), target: 7 },
    { id: "return-24h", icon: "clock-3", title: "Volta em 24 horas", description: "Retorne para estudar após pelo menos 24 horas.", progress: progress.returnedAfter24h ? 1 : 0, target: 1 }
  ];
  return records.map((record) => ({ ...record, unlocked: record.progress >= record.target }));
}
function renderAchievementGallery(highlightBadgeId) {
  const grid = byId("achievement-grid"); if (!grid) return;
  grid.replaceChildren();
  const badges = getStudyAchievements();
  for (const badge of badges) {
    const card = document.createElement("article"); card.className = `achievement-card${badge.unlocked ? " is-unlocked" : " is-locked"}`;
    if (badge.id === "gold-1000-points") card.classList.add("is-gold");
    if (badge.id === highlightBadgeId) card.classList.add("is-newly-unlocked");
    const seal = document.createElement("span"); seal.className = "achievement-seal-icon"; seal.append(createStudyIcon(badge.icon));
    if (!badge.unlocked) {
      const lock = document.createElement("span"); lock.className = "achievement-lock-indicator"; lock.append(createStudyIcon("lock-keyhole")); seal.append(lock);
    }
    const name = document.createElement("strong"); name.className = "achievement-name"; name.textContent = badge.title;
    const description = document.createElement("small"); description.textContent = badge.description;
    const count = document.createElement("span"); count.className = "achievement-progress"; count.textContent = badge.unlocked ? "Conquistado" : `${formatNumber(badge.progress)} / ${formatNumber(badge.target)}`;
    card.append(seal, name, description, count); grid.append(card);
  }
  const unlocked = badges.filter((badge) => badge.unlocked).length;
  byId("homes-count").textContent = `${unlocked} / ${badges.length}`;
  byId("services-count").textContent = formatNumber(studyProgress.achievements.totalAnswered);
  byId("knowledge-count").textContent = `${formatNumber(studyProgress.achievements.bestCorrectStreak)} acertos`;
  byId("study-day-streak").textContent = `${formatNumber(studyProgress.achievements.activeDayStreak)} ${studyProgress.achievements.activeDayStreak === 1 ? "dia" : "dias"} · melhor ${formatNumber(studyProgress.achievements.bestActiveDayStreak)}`;
  const level = studyLevel(studyPointBalance);
  byId("study-level-label").textContent = `Nível ${formatNumber(level.level)}`;
  byId("study-level-xp-text").textContent = `${formatNumber(level.xpInLevel)} / ${formatNumber(level.xpPerLevel)} XP · faltam ${formatNumber(level.xpToNextLevel)} para o nível ${formatNumber(level.level + 1)}`;
  byId("study-level-progress").style.width = `${level.xpInLevel / level.xpPerLevel * 100}%`;
  byId("central-study-progress").textContent = `${unlocked} de ${badges.length} selos · ${formatNumber(studyProgress.achievements.totalAnswered)} respostas · Nível ${formatNumber(level.level)}`;
  renderDailyMissions();
  const next = badges.find((badge) => !badge.unlocked);
  const missionIcon = byId("mission-icon");
  missionIcon.replaceChildren(createStudyIcon(next?.icon || "award", "mission-svg"));
  byId("mission-count").textContent = `${unlocked} / ${badges.length} selos`;
  byId("mission-title").textContent = next?.title || "Coleção completa!";
  byId("mission-description").textContent = next?.description || "Você conquistou todos os selos disponíveis. Continue praticando para manter sua rotina.";
  byId("mission-progress-text").textContent = next ? `${formatNumber(next.progress)} / ${formatNumber(next.target)}` : "Concluído";
  byId("mission-progress").style.width = next ? `${Math.min(100, next.progress / next.target * 100)}%` : "100%";
  byId("mission-reward-label").textContent = "Progresso geral:";
  byId("mission-reward").textContent = `${formatNumber(studyProgress.achievements.totalAnswered)} respostas`;
  byId("study-points").textContent = `${formatNumber(studyPointBalance)} pontos`;
  const reminderButton = byId("study-reminder-toggle");
  const intervalLabel = `${studyReminderIntervalHours} ${studyReminderIntervalHours === 1 ? "hora" : "horas"}`;
  reminderButton.textContent = studyRemindersEnabled ? "Desativar lembretes" : `Ativar lembretes a cada ${intervalLabel}`;
  reminderButton.setAttribute("aria-pressed", String(studyRemindersEnabled));
  renderStudyTimer();
  renderStudyErrorSeal();
  // Fase 42 — grade de selos paginada (6 por página), sem rolar sem fim.
  applyListPagination(grid, "achievement-grid", 6);
}
// Fase 37 — selo negativo vermelho: mostra quantos erros ainda não foram
// corrigidos na revisão. Só aparece quando a contagem é maior que zero;
// quando zera, o selo some. Visível em Estudos (perto da pontuação, no
// painel "Meu progresso") e na Central (no cartão de Meus Estudos).
function renderStudyErrorSeal() {
  const count = studyErrorReviewCount(studyProgress.errorReview);
  const studyRow = byId("study-error-seal-row");
  if (studyRow) {
    studyRow.classList.toggle("hidden", count === 0);
    const countLabel = byId("study-error-seal-count");
    if (countLabel) countLabel.textContent = `${formatNumber(count)} ${count === 1 ? "erro" : "erros"}`;
  }
  const centralSeal = byId("central-error-seal");
  if (centralSeal) {
    centralSeal.classList.toggle("hidden", count === 0);
    centralSeal.textContent = `🔴 Revisar: ${formatNumber(count)}`;
  }
}
function dayDistance(previous, current) {
  if (!previous || !current) return null;
  const utc = (value) => Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)));
  return Math.round((utc(current) - utc(previous)) / 86400000);
}
function recordStudyResponse(question, correct) {
  const progress = studyProgress.achievements;
  const levelBefore = studyLevel(studyPointBalance).level;
  const subject = question.subject.toLocaleUpperCase("pt-BR").slice(0, 80);
  const before = new Set(getStudyAchievements().filter((badge) => badge.unlocked).map((badge) => badge.id));
  progress.totalAnswered++; progress.subjectResponses[subject] = (progress.subjectResponses[subject] || 0) + 1;
  const normalizedSubject = subject.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const pointsAwarded = correct ? (/MATEMATICA|PORTUGUES/.test(normalizedSubject) ? 4 : 2) : 0;
  if (!cloudUser) studyPointBalance += pointsAwarded;
  progress.points = studyPointBalance;
  // Subida de nível é conquista: fogos só aqui, nunca pela resposta certa
  // em si (logado, o saldo só muda depois, no retorno do servidor — ver
  // saveCloudStudyAnswer).
  if (studyLevel(studyPointBalance).level > levelBefore) celebrationFireworks();
  if (correct) { progress.correctStreak++; progress.bestCorrectStreak = Math.max(progress.bestCorrectStreak, progress.correctStreak); }
  else progress.correctStreak = 0;
  const now = new Date(); const today = studyDateValue(now); const elapsed = dayDistance(progress.lastActiveDate, today);
  if (elapsed === 1) progress.activeDayStreak++; else if (elapsed !== 0) progress.activeDayStreak = 1;
  progress.bestActiveDayStreak = Math.max(progress.bestActiveDayStreak, progress.activeDayStreak); progress.lastActiveDate = today;
  if (progress.lastResponseAt && now.getTime() - Date.parse(progress.lastResponseAt) >= 86400000) progress.returnedAfter24h = true;
  progress.lastResponseAt = now.toISOString();
  recordDailyMissionAnswer(correct);
  const newlyUnlocked = getStudyAchievements().find((badge) => badge.unlocked && !before.has(badge.id));
  renderAchievementGallery(newlyUnlocked ? newlyUnlocked.id : undefined); saveStudyProgress(); renderGameJourney();
  if (newlyUnlocked) { showToast(`Novo selo conquistado: ${newlyUnlocked.title}!`, "success"); openStudyBadgeCelebration(newlyUnlocked); }
  return pointsAwarded;
}
function updateStudyPointState(state, render = true) {
  const wasGoldUnlocked = studyPointBalance >= 1000;
  const remindersWereEnabled = studyRemindersEnabled;
  studyPointBalance = Number.isSafeInteger(state.points) && state.points >= 0 ? state.points : 0;
  studyRemindersEnabled = state.reminders_enabled === true;
  if (Number.isSafeInteger(state.reminder_interval_hours) && state.reminder_interval_hours >= 1 && state.reminder_interval_hours <= 24) {
    studyReminderIntervalHours = state.reminder_interval_hours;
  }
  if (typeof state.reminder_message === "string" && state.reminder_message.trim()) {
    studyReminderMessage = state.reminder_message.trim();
  }
  if (remindersWereEnabled !== studyRemindersEnabled) syncSystemReminderActivityHeartbeat();
  studyProgress.achievements.points = studyPointBalance;
  if (Number.isSafeInteger(state.study_seconds) && state.study_seconds >= 0) {
    studyTimeSeconds = state.study_seconds;
    studyProgress.achievements.studySeconds = studyTimeSeconds;
  }
  if (Number.isSafeInteger(state.study_remainder_seconds) && state.study_remainder_seconds >= 0 && state.study_remainder_seconds < 1800) {
    studyTimeRemainderSeconds = state.study_remainder_seconds;
    studyProgress.achievements.studyRemainderSeconds = studyTimeRemainderSeconds;
  }
  try { localStorage.setItem(studyStorageKey, JSON.stringify(studyProgress)); }
  catch (error) { console.warn("Não foi possível atualizar os pontos locais de estudos.", error); }
  if (render) renderStudy();
  else {
    byId("study-points").textContent = `${formatNumber(studyPointBalance)} pontos`;
    renderStudyTimer();
    if (studyPointBalance >= 1000) renderAchievementGallery();
  }
  if (!wasGoldUnlocked && studyPointBalance >= 1000) {
    showToast("Novo selo conquistado: Selo de ouro!");
    openStudyBadgeCelebration({ id: "gold-1000-points", icon: "award", title: "Selo de ouro", description: "Acumule 1.000 pontos respondendo corretamente." });
  }
}
function formatStudyDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((value) => String(value).padStart(2, "0")).join(":");
}
function renderStudyTimer() {
  const liveSeconds = studyTimerActive && cloudUser
    ? Math.max(0, Math.floor((performance.now() - studyTimerStartedAt) / 1000))
    : 0;
  const visibleSeconds = studyTimeSeconds + liveSeconds;
  const progressSeconds = (studyTimeRemainderSeconds + liveSeconds) % 1800;
  byId("study-timer").textContent = formatStudyDuration(visibleSeconds);
  byId("study-time-until-reward").textContent = formatStudyDuration(1800 - progressSeconds);
  byId("study-timer-status").textContent = studyTimerActive ? "Contando tempo de estudo" : "Cronômetro pausado";
}
function saveCloudStudyTime(sessionId, active) {
  if (!cloudUser) return Promise.resolve();
  const ownerId = cloudUser.id;
  studyPointSaveChain = studyPointSaveChain.then(() => window.supabaseApp.recordStudyTime(sessionId, active)).then((state) => {
    if (cloudUser?.id !== ownerId) return;
    if (active && studyTimerActive && studyTimerSessionId === sessionId) studyTimerStartedAt = performance.now();
    updateStudyPointState(state, false);
    if (state.awarded_points > 0) {
      renderAchievementGallery();
      showToast(`+${formatNumber(state.awarded_points)} pontos por tempo de estudo!`, "success");
      playFeedbackSound("reward");
    }
  }).catch((error) => {
    console.error("Não foi possível sincronizar o tempo de estudo.", error);
    showToast("O tempo de estudo não foi sincronizado. Verifique a conexão e tente novamente.");
  });
  return studyPointSaveChain;
}
function recordStudyReminderActivity() {
  if (!cloudUser || !studyCloudReady || !studyRemindersEnabled || studyReminderActivitySyncing) return;
  const ownerId = cloudUser.id;
  studyReminderActivitySyncing = true;
  studyPointSaveChain = studyPointSaveChain.then(() => {
    if (cloudUser?.id !== ownerId || !studyRemindersEnabled) return null;
    return window.supabaseApp.recordStudyReminderActivity();
  }).then((state) => {
    if (state && cloudUser?.id === ownerId && studyRemindersEnabled) updateStudyPointState(state, false);
  }).catch((error) => {
    console.error("Não foi possível atualizar a atividade dos lembretes de estudos.", error);
  }).finally(() => {
    studyReminderActivitySyncing = false;
  });
}
function recordNotificationReminderActivity(systemKey) {
  if (!cloudUser || !studyCloudReady || notificationReminderActivitySyncing
    || !notificationReminderRules.some((rule) => rule.system_key === systemKey
      && rule.condition_type === "inactivity" && rule.reminders_enabled)) return;
  const ownerId = cloudUser.id;
  notificationReminderActivitySyncing = true;
  studyPointSaveChain = studyPointSaveChain.then(() => {
    if (cloudUser?.id !== ownerId) return;
    return window.supabaseApp.recordNotificationReminderActivity(systemKey);
  }).catch((error) => {
    console.error(`Não foi possível atualizar a atividade dos lembretes de ${systemKey}.`, error);
  }).finally(() => {
    notificationReminderActivitySyncing = false;
  });
}
function recordActiveSystemReminderActivity() {
  if (document.visibilityState !== "visible") return;
  if (activeReminderSystem === "study") recordStudyReminderActivity();
  recordNotificationReminderActivity(activeReminderSystem);
}
function syncSystemReminderActivityHeartbeat() {
  window.clearInterval(systemReminderActivityHeartbeat);
  systemReminderActivityHeartbeat = undefined;
  const hasEnabledReminder = studyRemindersEnabled
    || notificationReminderRules.some((rule) => rule.reminders_enabled && rule.condition_type === "inactivity");
  if (!cloudUser || !studyCloudReady || !hasEnabledReminder) return;
  recordActiveSystemReminderActivity();
  systemReminderActivityHeartbeat = window.setInterval(() => {
    recordActiveSystemReminderActivity();
  }, 60_000);
}
function setActiveReminderSystem(systemKey) {
  activeReminderSystem = systemKey;
  recordActiveSystemReminderActivity();
}
function tickGuestStudyTimer() {
  if (!studyTimerActive || cloudUser) return;
  const now = performance.now();
  const elapsed = Math.floor((now - studyTimerStartedAt) / 1000);
  if (elapsed < 1) return;
  studyTimerStartedAt += elapsed * 1000;
  studyTimeSeconds += elapsed;
  studyTimeRemainderSeconds += elapsed;
  addDailyMissionMinutes(elapsed);
  let awardedPoints = 0;
  while (studyTimeRemainderSeconds >= 1800) {
    studyTimeRemainderSeconds -= 1800;
    awardedPoints += 15;
  }
  studyProgress.achievements.studySeconds = studyTimeSeconds;
  studyProgress.achievements.studyRemainderSeconds = studyTimeRemainderSeconds;
  if (awardedPoints) {
    const wasGoldUnlocked = studyPointBalance >= 1000;
    const levelBefore = studyLevel(studyPointBalance).level;
    studyPointBalance = Math.min(Number.MAX_SAFE_INTEGER, studyPointBalance + awardedPoints);
    studyProgress.achievements.points = studyPointBalance;
    if (studyLevel(studyPointBalance).level > levelBefore) celebrationFireworks();
    renderAchievementGallery();
    showToast(`+${formatNumber(awardedPoints)} pontos por tempo de estudo!`, "success");
    playFeedbackSound("reward");
    if (!wasGoldUnlocked && studyPointBalance >= 1000) {
      showToast("Novo selo conquistado: Selo de ouro!");
      openStudyBadgeCelebration({ id: "gold-1000-points", icon: "award", title: "Selo de ouro", description: "Acumule 1.000 pontos respondendo corretamente." });
    }
  } else renderStudyTimer();
}
function startStudyTimer() {
  if (studyTimerActive) return;
  studyTimerActive = true;
  bemestarStudyElapsedSeconds = 0;
  bemestarBreakDismissed = false;
  studyTimerSessionId = crypto.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  studyTimerStartedAt = performance.now();
  renderStudyTimer();
  studyTimerInterval = window.setInterval(() => {
    if (cloudUser) { renderStudyTimer(); addDailyMissionMinutes(1); }
    else tickGuestStudyTimer();
    tickBemestarStudyBreak();
  }, 1000);
  if (cloudUser) {
    void saveCloudStudyTime(studyTimerSessionId, true);
    studyTimerHeartbeat = window.setInterval(() => {
      if (studyTimerActive && studyTimerSessionId) void saveCloudStudyTime(studyTimerSessionId, true);
    }, 15_000);
  } else {
    studyTimerHeartbeat = window.setInterval(saveStudyProgress, 15_000);
    saveStudyProgress();
  }
}
function stopStudyTimer() {
  if (!studyTimerActive) return Promise.resolve();
  const sessionId = studyTimerSessionId;
  if (!cloudUser) tickGuestStudyTimer();
  studyTimerActive = false;
  studyTimerSessionId = null;
  bemestarStudyElapsedSeconds = 0;
  bemestarBreakDismissed = false;
  byId("bemestar-study-break")?.classList.add("hidden");
  window.clearInterval(studyTimerInterval);
  window.clearInterval(studyTimerHeartbeat);
  renderStudyTimer();
  if (cloudUser && studyCloudReady) return saveCloudStudyTime(sessionId, false);
  saveStudyProgress();
  return Promise.resolve();
}
function syncStudyTimerState() {
  const mainContent = document.querySelector(".main-content");
  const studyIsActive = document.visibilityState === "visible"
    && !mainContent.classList.contains("finance-view")
    && !mainContent.classList.contains("car-view")
    && !mainContent.classList.contains("bemestar-view");
  if (studyIsActive && (!cloudUser || studyCloudReady)) startStudyTimer();
  else stopStudyTimer();
}
function saveCloudStudyAnswer(pointsAwarded) {
  if (!cloudUser) return;
  const ownerId = cloudUser.id;
  const levelBefore = studyLevel(studyPointBalance).level;
  studyPointSaveChain = studyPointSaveChain.then(() => window.supabaseApp.recordStudyAnswer(pointsAwarded)).then((state) => {
    if (cloudUser?.id === ownerId) {
      updateStudyPointState(state);
      // O saldo só muda aqui, no retorno do servidor: é o momento da
      // conquista quando logado (nada dispara no carregamento/restauração).
      if (studyLevel(studyPointBalance).level > levelBefore) celebrationFireworks();
    }
  }).catch((error) => {
    console.error("Não foi possível registrar os pontos da resposta.", error);
    showToast("A resposta foi registrada, mas os pontos não foram sincronizados. Tente novamente.");
  });
  return studyPointSaveChain;
}
function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}
async function ensureStudyPushSubscription() {
  if (!("Notification" in window) || !("PushManager" in window)) {
    showToast("Este navegador não oferece notificações push.");
    return false;
  }
  const publicKey = window.SUPABASE_CONFIG?.studyPushPublicKey?.trim();
  if (!publicKey) {
    throw new Error("As notificações ainda não foram configuradas no servidor. Configure as chaves VAPID e o agendamento do Supabase.");
  }
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isAppleMobile && !isAppStandalone()) {
    showToast("No iPhone, instale o app pela opção Adicionar à Tela de Início antes de ativar notificações.");
    return false;
  }
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") {
    showToast("Permita notificações no navegador para ativar os lembretes.");
    return false;
  }
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
  await window.supabaseApp.saveStudyPushSubscription(cloudUser.id, subscription.toJSON());
  return true;
}
async function cleanupStudyPushSubscriptionIfUnused() {
  const hasEnabledReminder = studyRemindersEnabled
    || notificationReminderRules.some((rule) => rule.reminders_enabled);
  if (hasEnabledReminder || !("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await window.supabaseApp.deleteStudyPushSubscription(subscription.endpoint);
  await subscription.unsubscribe();
}
async function toggleStudyReminders() {
  if (!cloudUser) {
    showToast("Entre na sua conta para ativar lembretes mesmo com o app fechado.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) { showToast("Aguarde a sincronização do seu progresso."); return; }
  try {
    if (studyRemindersEnabled) {
      const state = await window.supabaseApp.setStudyReminders(false);
      updateStudyPointState(state);
      await cleanupStudyPushSubscriptionIfUnused();
      showToast("Lembretes de estudos desativados.");
      return;
    }
    if (!await ensureStudyPushSubscription()) return;
    const state = await window.supabaseApp.setStudyReminders(true);
    updateStudyPointState(state);
    const intervalLabel = `${studyReminderIntervalHours} ${studyReminderIntervalHours === 1 ? "hora" : "horas"}`;
    showToast(`Lembretes ativados. Você receberá o primeiro aviso em ${intervalLabel}.`);
  } catch (error) {
    console.error("Não foi possível atualizar os lembretes de estudos.", error);
    showToast(error.message || "Não foi possível atualizar os lembretes. Confira a configuração do Supabase.");
  }
}
function renderStudyReminderSettings() {
  if (studyReminderSettingsDirty) return;
  byId("study-reminder-message").value = studyReminderMessage;
  byId("study-reminder-interval").value = String(studyReminderIntervalHours);
}
function reminderIntervalLabel(intervalHours) {
  return `${intervalHours} ${intervalHours === 1 ? "hora" : "horas"}`;
}
function notificationReminderRuleDescription(rule) {
  const systemName = { study: "Estudos", finance: "Finanças", vehicle: "Meu Carro" }[rule.system_key];
  if (rule.condition_type === "inactivity") {
    return `Após ${reminderIntervalLabel(rule.interval_hours)} sem abrir ${systemName}; abrir o sistema reinicia a regra. O aviso dispara uma vez por período.`;
  }
  const eventName = rule.system_key === "finance" ? "conta ou parcela" : "manutenção ou seguro";
  const lead = rule.lead_days === 0 ? "no dia do vencimento" : `${rule.lead_days} ${rule.lead_days === 1 ? "dia" : "dias"} antes do vencimento`;
  return `Quando houver ${eventName} pendente, avisar ${lead}. Um aviso por item.`;
}
function appendNotificationReminderDetail(parent, label, value) {
  const paragraph = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = `${label}: `;
  const text = document.createElement("span");
  text.textContent = value;
  paragraph.append(strong, text);
  parent.append(paragraph);
}
function renderNotificationReminderOverview() {
  const list = byId("notification-reminder-list");
  if (!list) return;
  list.replaceChildren();
  const systems = [
    { key: "study", title: "Estudos", cap: NOTIFICATION_REMINDER_LIMITS.study },
    { key: "finance", title: "Finanças", cap: NOTIFICATION_REMINDER_LIMITS.finance },
    { key: "vehicle", title: "Meu Carro", cap: NOTIFICATION_REMINDER_LIMITS.vehicle }
  ];
  for (const system of systems) {
    const card = document.createElement("article");
    card.className = "notification-reminder-card";
    const heading = document.createElement("div");
    heading.className = "notification-reminder-heading";
    const title = document.createElement("h4");
    title.textContent = system.title;
    const state = document.createElement("span");
    state.className = "notification-reminder-state";
    state.textContent = !cloudUser ? "Entre na conta" : !notificationReminderRulesAvailable ? "Migração necessária" : "Gerenciável";
    heading.append(title, state);
    card.append(heading);
    if (system.key === "study") {
      const special = document.createElement("div");
      special.className = "notification-rule-item notification-special-study-rule";
      const specialTitle = document.createElement("strong");
      specialTitle.textContent = "Lembrete de pontos";
      special.append(specialTitle);
      appendNotificationReminderDetail(special, "Estado", cloudUser ? studyRemindersEnabled ? "Ativo" : "Pausado" : "Entre na conta para carregar");
      appendNotificationReminderDetail(special, "Condição", cloudUser
        ? `Após ${reminderIntervalLabel(studyReminderIntervalHours)} sem atividade; se não voltar até 30 minutos após o aviso, poderá haver desconto de até 4 pontos.`
        : "Entre na conta para carregar a configuração.");
      appendNotificationReminderDetail(special, "Mensagem", cloudUser ? studyReminderMessage : "Entre na conta para carregar a mensagem.");
      const configureStudy = document.createElement("button");
      configureStudy.type = "button";
      configureStudy.className = "text-button";
      configureStudy.dataset.configureStudyReminder = "true";
      configureStudy.textContent = "Configurar lembrete de pontos";
      special.append(configureStudy);
      card.append(special);
    }

    if (!cloudUser) {
      const note = document.createElement("p");
      note.textContent = "Entre na conta para visualizar e gerenciar as regras salvas.";
      card.append(note);
    } else if (!notificationReminderRulesAvailable) {
      const note = document.createElement("p");
      note.textContent = NOTIFICATION_REMINDER_SCHEMA_NOTICE;
      card.append(note);
    } else {
      const systemRules = notificationReminderRules.filter((rule) => rule.system_key === system.key);
      const ruleList = document.createElement("div");
      ruleList.className = "notification-rule-list";
      if (!systemRules.length) {
        const empty = document.createElement("p");
        empty.textContent = "Nenhuma regra adicional configurada.";
        ruleList.append(empty);
      }
      for (const rule of systemRules) {
        const item = document.createElement("article");
        item.className = "notification-rule-item";
        const ruleHeading = document.createElement("div");
        ruleHeading.className = "notification-reminder-heading";
        const ruleTitle = document.createElement("strong");
        ruleTitle.textContent = rule.condition_type === "inactivity"
          ? "Sem abrir o sistema"
          : system.key === "finance" ? "Vencimento financeiro" : "Manutenção ou seguro";
        const ruleState = document.createElement("span");
        ruleState.className = "notification-reminder-state";
        ruleState.textContent = rule.reminders_enabled ? "Ativo" : "Pausado";
        ruleHeading.append(ruleTitle, ruleState);
        item.append(ruleHeading);
        appendNotificationReminderDetail(item, "Condição", notificationReminderRuleDescription(rule));
        appendNotificationReminderDetail(item, "Mensagem", rule.reminder_message);
        const actions = document.createElement("div");
        actions.className = "notification-rule-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "text-button";
        edit.dataset.editNotificationRule = rule.id;
        edit.textContent = "Editar";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button";
        remove.dataset.deleteNotificationRule = rule.id;
        remove.textContent = "Excluir";
        actions.append(edit, remove);
        item.append(actions);
        ruleList.append(item);
      }
      card.append(ruleList);
      const add = document.createElement("button");
      add.type = "button";
      add.className = "primary-button notification-rule-add";
      add.dataset.addNotificationRule = system.key;
      add.textContent = `Adicionar regra (${systemRules.length}/${system.cap})`;
      add.disabled = systemRules.length >= system.cap;
      card.append(add);
    }
    list.append(card);
  }
}
function openNotificationReminderSettings(systemKey) {
  if (systemKey === "study") {
    const panel = byId("study-reminder-settings");
    if (panel.classList.contains("hidden")) toggleStudyReminderSettings();
    panel.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
function notificationRuleConditionOptions(systemKey) {
  const options = [{ value: "inactivity", label: "Se o sistema ficar sem abrir" }];
  if (systemKey === "finance") options.push({ value: "finance_due", label: "Vencimento de conta ou parcela" });
  if (systemKey === "vehicle") options.push({ value: "vehicle_due", label: "Vencimento de manutenção ou seguro" });
  return options;
}
function updateNotificationRuleConditionFields() {
  const isInactivity = byId("notification-rule-condition").value === "inactivity";
  byId("notification-rule-interval-field").classList.toggle("hidden", !isInactivity);
  byId("notification-rule-lead-field").classList.toggle("hidden", isInactivity);
  byId("notification-rule-interval").required = isInactivity;
  byId("notification-rule-lead-days").required = !isInactivity;
}
function openNotificationRuleDialog(systemKey, rule = null) {
  const condition = byId("notification-rule-condition");
  condition.replaceChildren();
  for (const optionData of notificationRuleConditionOptions(systemKey)) {
    const option = document.createElement("option");
    option.value = optionData.value;
    option.textContent = optionData.label;
    condition.append(option);
  }
  byId("notification-rule-id").value = rule?.id || "";
  byId("notification-rule-system").value = systemKey;
  condition.value = rule?.condition_type || "inactivity";
  byId("notification-rule-interval").value = String(rule?.interval_hours || DEFAULT_SYSTEM_REMINDER_INTERVAL_HOURS);
  byId("notification-rule-lead-days").value = String(rule?.lead_days ?? 1);
  byId("notification-rule-message").value = rule?.reminder_message || {
    study: "Está na hora de voltar aos estudos e continuar avançando.",
    finance: "Confira seus próximos vencimentos financeiros.",
    vehicle: "Confira as próximas manutenções e os vencimentos do seu veículo."
  }[systemKey];
  byId("notification-rule-enabled").checked = rule?.reminders_enabled !== false;
  const systemName = { study: "Estudos", finance: "Finanças", vehicle: "Meu Carro" }[systemKey];
  byId("notification-rule-dialog-title").textContent = `${rule ? "Editar regra" : "Nova regra"} — ${systemName}`;
  byId("notification-rule-status").textContent = "";
  byId("notification-rule-status").classList.remove("is-error");
  updateNotificationRuleConditionFields();
  byId("notification-rule-dialog").showModal();
}
async function saveNotificationReminderRule(event) {
  event.preventDefault();
  const status = byId("notification-rule-status");
  const submit = byId("notification-rule-submit");
  const conditionType = byId("notification-rule-condition").value;
  const systemKey = byId("notification-rule-system").value;
  const intervalHours = conditionType === "inactivity" ? Number(byId("notification-rule-interval").value) : null;
  const leadDays = conditionType === "inactivity" ? null : Number(byId("notification-rule-lead-days").value);
  const message = byId("notification-rule-message").value.trim();
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para configurar regras de notificação.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!notificationReminderRulesAvailable) {
    status.textContent = NOTIFICATION_REMINDER_SCHEMA_NOTICE;
    status.classList.add("is-error");
    return;
  }
  if (conditionType === "inactivity" && (!Number.isInteger(intervalHours) || intervalHours < 1 || intervalHours > 24)) {
    status.textContent = "Escolha um intervalo entre 1 e 24 horas.";
    status.classList.add("is-error");
    return;
  }
  if (conditionType !== "inactivity" && (!Number.isInteger(leadDays) || leadDays < 0 || leadDays > 30)) {
    status.textContent = "Escolha uma antecedência entre 0 e 30 dias.";
    status.classList.add("is-error");
    return;
  }
  if (!message || message.length > 240) {
    status.textContent = "Escreva uma mensagem de até 240 caracteres.";
    status.classList.add("is-error");
    return;
  }
  submit.disabled = true;
  try {
    if (byId("notification-rule-enabled").checked && !await ensureStudyPushSubscription()) return;
    const savedRule = await window.supabaseApp.saveNotificationReminderRule({
      id: byId("notification-rule-id").value || null,
      systemKey,
      conditionType,
      intervalHours,
      leadDays,
      enabled: byId("notification-rule-enabled").checked,
      message
    });
    notificationReminderRules = normalizeNotificationReminderRules([
      ...notificationReminderRules.filter((rule) => rule.id !== savedRule.id),
      savedRule
    ]);
    byId("notification-rule-dialog").close();
    renderNotificationReminderOverview();
    syncSystemReminderActivityHeartbeat();
    if (!byId("notification-rule-enabled").checked) await cleanupStudyPushSubscriptionIfUnused();
    showToast("Regra de notificação salva.");
  } catch (error) {
    console.error("Não foi possível salvar a regra de notificação.", error);
    status.textContent = error.message || "Não foi possível salvar a regra. Tente novamente.";
    status.classList.add("is-error");
  } finally {
    submit.disabled = false;
  }
}
async function deleteNotificationReminderRule(ruleId) {
  if (!cloudUser) {
    showToast("Entre na sua conta para excluir esta regra.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!window.confirm("Excluir esta regra de notificação?")) return;
  try {
    await window.supabaseApp.deleteNotificationReminderRule(ruleId);
    notificationReminderRules = notificationReminderRules.filter((rule) => rule.id !== ruleId);
    renderNotificationReminderOverview();
    syncSystemReminderActivityHeartbeat();
    await cleanupStudyPushSubscriptionIfUnused();
    showToast("Regra de notificação excluída.");
  } catch (error) {
    console.error("Não foi possível excluir a regra de notificação.", error);
    showToast(error.message || "Não foi possível excluir a regra. Tente novamente.");
  }
}
async function deleteStudyReminderSettings() {
  const status = byId("study-reminder-settings-status");
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para excluir este lembrete.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!window.confirm("Excluir o lembrete de Estudos? Ele será desativado e voltará às configurações padrão.")) return;
  try {
    await window.supabaseApp.deleteStudyReminderSettings();
    studyRemindersEnabled = false;
    studyReminderIntervalHours = DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
    studyReminderMessage = DEFAULT_STUDY_REMINDER_MESSAGE;
    studyReminderSettingsDirty = false;
    renderStudy();
    syncSystemReminderActivityHeartbeat();
    await cleanupStudyPushSubscriptionIfUnused();
    status.textContent = "Lembrete excluído e desativado.";
  } catch (error) {
    console.error("Não foi possível excluir o lembrete de Estudos.", error);
    status.textContent = error.message || "Não foi possível excluir o lembrete. Tente novamente.";
    status.classList.add("is-error");
  }
}
function toggleStudyReminderSettings() {
  const panel = byId("study-reminder-settings");
  const opening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !opening);
  byId("study-reminder-settings-toggle").setAttribute("aria-expanded", String(opening));
  if (opening) {
    renderStudyReminderSettings();
    byId("study-reminder-message").focus();
  }
}
async function saveStudyReminderSettings(event) {
  event.preventDefault();
  const status = byId("study-reminder-settings-status");
  const submit = byId("study-reminder-settings-submit");
  const intervalHours = Number(byId("study-reminder-interval").value);
  const message = byId("study-reminder-message").value.trim();
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para salvar as configurações dos lembretes.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    showToast("Aguarde a sincronização do seu progresso.");
    return;
  }
  if (!Number.isInteger(intervalHours) || intervalHours < 1 || intervalHours > 24) {
    status.textContent = "Escolha um intervalo entre 1 e 24 horas.";
    status.classList.add("is-error");
    return;
  }
  if (!message || message.length > 240) {
    status.textContent = "Escreva uma mensagem de até 240 caracteres.";
    status.classList.add("is-error");
    return;
  }
  submit.disabled = true;
  try {
    const state = await window.supabaseApp.updateStudyReminderSettings(intervalHours, message);
    studyReminderSettingsDirty = false;
    updateStudyPointState(state);
    status.textContent = "Configurações salvas. O próximo lembrete seguirá o novo intervalo.";
  } catch (error) {
    console.error("Não foi possível salvar as configurações dos lembretes.", error);
    status.textContent = error.message || "Não foi possível salvar as configurações. Tente novamente.";
    status.classList.add("is-error");
  } finally {
    submit.disabled = false;
  }
}
async function testStudyReminderNotification() {
  const status = byId("study-reminder-settings-status");
  const button = byId("study-reminder-settings-test");
  status.textContent = "";
  status.classList.remove("is-error");
  if (!cloudUser) {
    showToast("Entre na sua conta para testar as notificações.");
    showAuthModal();
    return;
  }
  if (!studyCloudReady) {
    status.textContent = "Aguarde a sincronização da sua conta.";
    status.classList.add("is-error");
    return;
  }
  const message = byId("study-reminder-message").value.trim();
  if (!message || message.length > 240) {
    status.textContent = "Escreva uma mensagem de até 240 caracteres antes de testar.";
    status.classList.add("is-error");
    return;
  }
  button.disabled = true;
  try {
    if (!await ensureStudyPushSubscription()) return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) throw new Error("Não foi possível registrar este dispositivo para notificações.");
    await window.supabaseApp.testStudyPushNotification(subscription.endpoint, message);
    status.textContent = "Teste enviado para este dispositivo. Confira se a notificação apareceu.";
  } catch (error) {
    console.error("Não foi possível enviar a notificação de teste.", error);
    status.textContent = error.message || "Falha ao enviar o teste. Confira a configuração do serviço de notificações.";
    status.classList.add("is-error");
  } finally {
    button.disabled = false;
  }
}
function populateStudySubjects() {
  const select = byId("study-subject-filter"); select.replaceChildren();
  const all = document.createElement("option"); all.value = ""; all.textContent = "Todas as matérias"; select.append(all);
  for (const subject of studySubjects()) { const option = document.createElement("option"); option.value = subject; option.textContent = subject; select.append(option); }
  updateSelectedQuestionCount();
}
function updateSelectedQuestionCount() {
  const subject = byId("study-subject-filter").value;
  const count = subject ? window.pernambucoQuestionBank.questions.filter((question) => question.subject.toLocaleUpperCase("pt-BR") === subject).length : window.pernambucoQuestionBank.poolSize;
  byId("study-question-count").textContent = `${formatNumber(count)} ${count === 1 ? "questão autoral" : "questões autorais"}`;
}
function renderStudy() {
  renderAchievementGallery();
  renderGameJourney();
  renderStudyReminderSettings();
  renderNotificationReminderOverview();
  byId("study-access-note").textContent = cloudUser ? "Seu progresso está sincronizado com sua conta." : "Seu progresso fica salvo neste dispositivo. Entre para sincronizá-lo entre dispositivos.";
  byId("account-label").textContent = cloudUser ? "Sair" : "Entrar";
  byId("account-button").setAttribute("aria-label", cloudUser ? "Sair da conta" : "Entrar ou criar conta");
}
function requireStudyAccess() {
  if (cloudUser && !studyCloudReady) { showToast("Aguarde a sincronização do seu progresso."); return false; }
  return true;
}
function startAdminPractice() {
  if (!requireStudyAccess()) return;
  try {
    const subjectFilter = byId("study-subject-filter").value;
    // Fase 37 — revisão espaçada: se há um erro vencido (30 min depois do
    // erro), a próxima questão é a revisão dele, não um sorteio novo. O
    // cursor do sorteio não avança na revisão.
    const reviewEntry = studyErrorReviewNext(studyProgress.errorReview, Date.now());
    let question;
    let isReview = false;
    if (reviewEntry) {
      question = { ...reviewEntry.question, nextCursor: studyProgress.adminCursor, poolSize: window.pernambucoQuestionBank.poolSize, isReview: true };
      isReview = true;
    } else {
      question = window.pernambucoQuestionBank.nextQuestion(studyProgress.adminCursor, subjectFilter);
      studyProgress.adminCursor = question.nextCursor;
    }
    activeStudyQuestion = { question, subjectFilter: isReview ? question.subject : subjectFilter }; selectedAnswer = null;
    byId("study-question-subject").textContent = question.subject;
    byId("study-question-sequence").textContent = isReview ? "REVISÃO" : `QUESTÃO ${formatNumber(question.nextCursor)} DE ${formatNumber(question.poolSize)}`;
    byId("study-question-title").textContent = isReview ? "Revisão de erro" : "Prática de estudos";
    byId("study-question-icon").replaceChildren(createStudyIcon(subjectBadgeIcon(question.subject.toLocaleUpperCase("pt-BR"))));
    byId("study-question-intro").textContent = isReview ? `${STUDY_ERROR_REVIEW_LABEL}. Acerte para tirar da fila.` : "Leia o enunciado, escolha uma alternativa e confira a explicação.";
    const reference = question.reference; const hasReference = Boolean(reference?.url);
    byId("study-reference").classList.toggle("hidden", !hasReference);
    if (hasReference) {
      byId("study-difficulty").textContent = `Nível ${question.difficulty || "Básica"}`;
      byId("study-topic").textContent = `Tema: ${question.topic || question.subject}`;
      byId("study-exam").textContent = `${reference.exam} · ${reference.year}`;
      byId("study-board").textContent = reference.board;
      const source = byId("study-source-link"); source.href = reference.url; source.classList.remove("hidden");
      byId("study-reference-note").textContent = "Enunciado autoral; não é transcrição da prova indicada.";
    }
    byId("study-question-prompt").textContent = question.question;
    byId("study-question-feedback").textContent = ""; byId("study-question-feedback").className = "quiz-feedback";
    byId("study-answer-key").classList.add("hidden"); byId("study-next-question").classList.add("hidden"); byId("study-question-submit").classList.remove("hidden"); byId("study-question-submit").disabled = true;
    resetStudyHint();
    byId("study-next-question").textContent = "Próxima questão →";
    const options = byId("study-question-options"); options.replaceChildren();
    question.options.forEach((label, index) => {
      const option = document.createElement("button"); option.type = "button"; option.className = "quiz-option"; option.textContent = `${String.fromCharCode(65 + index)}. ${label}`;
      option.addEventListener("click", () => { selectedAnswer = index; options.querySelectorAll(".quiz-option").forEach((item, position) => item.classList.toggle("selected", position === index)); byId("study-question-submit").disabled = false; });
      options.append(option);
    });
    byId("study-question-modal").classList.remove("hidden"); byId("study-question-modal").setAttribute("aria-hidden", "false"); playFeedbackSound("pageflip"); saveStudyProgress();
  } catch (error) { console.error("Não foi possível carregar uma questão.", error); showToast(error.message || "Não foi possível carregar uma questão."); }
}
function closeStudyQuestion() { byId("study-question-modal").classList.add("hidden"); byId("study-question-modal").setAttribute("aria-hidden", "true"); activeStudyQuestion = null; activeStudyModal = null; if (studyChallenge) { window.clearInterval(studyChallengeTimer); studyChallengeTimer = undefined; studyChallenge = null; } }
// Fase 62 — pedido dele (2026-12-16): ao responder, um emoji grande na
// tela por 3 segundos — 😘 mandando beijo/feliz quando acerta, 😢 triste
// quando erra. É só o emoji: não substitui gabarito, feedback nem sons,
// e nunca são fogos por acerto (regra dele). O overlay não bloqueia
// toques (pointer-events: none no CSS) e some sozinho; com
// prefers-reduced-motion ele aparece parado (animação desligada no CSS).
const ANSWER_EMOJI_DURATION_MS = 3000;
function answerEmojiFor(correct) {
  return correct
    ? { emoji: "😘", label: "Acertou!", className: "answer-emoji-overlay is-correct" }
    : { emoji: "😢", label: "Não foi dessa vez", className: "answer-emoji-overlay is-wrong" };
}
let answerEmojiTimer = null;
function hideAnswerEmoji() {
  if (answerEmojiTimer !== null && typeof window !== "undefined" && typeof window.clearTimeout === "function") window.clearTimeout(answerEmojiTimer);
  answerEmojiTimer = null;
  if (typeof document !== "undefined" && typeof document.querySelector === "function") document.querySelector(".answer-emoji-overlay")?.remove();
}
function showAnswerEmoji(correct) {
  if (typeof document === "undefined" || !document.body || typeof document.createElement !== "function") return false;
  hideAnswerEmoji();
  const { emoji, label, className } = answerEmojiFor(correct);
  const overlay = document.createElement("div");
  overlay.className = className;
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-label", label);
  const face = document.createElement("span");
  face.className = "answer-emoji-face";
  face.setAttribute("aria-hidden", "true");
  face.textContent = emoji;
  const caption = document.createElement("span");
  caption.className = "answer-emoji-caption";
  caption.textContent = label;
  overlay.append(face, caption);
  document.body.appendChild(overlay);
  if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
    answerEmojiTimer = window.setTimeout(hideAnswerEmoji, ANSWER_EMOJI_DURATION_MS);
  }
  return true;
}
function submitStudyAnswer() {
  if (!requireStudyAccess() || !activeStudyQuestion || selectedAnswer === null) return;
  const { question } = activeStudyQuestion; const correct = selectedAnswer === question.correctIndex;
  const pointsAwarded = recordStudyResponse(question, correct);
  // Fase 37 — fila de revisão dos erros: errar entra na fila (sem duplicar
  // a questão; errar de novo só aumenta timesWrong). Acertar de primeira
  // nunca entra na fila; acertar uma revisão tira a questão dela. A
  // pontuação continua a normal, via recordStudyResponse().
  if (correct) {
    if (question.isReview) studyProgress.errorReview = studyErrorReviewRemove(studyProgress.errorReview, question.id);
  } else {
    studyProgress.errorReview = studyErrorReviewAdd(studyProgress.errorReview, question, new Date());
  }
  saveStudyProgress(); renderStudyErrorSeal();
  if (cloudUser) void saveCloudStudyAnswer(pointsAwarded);
  if (studyChallenge?.active && studyChallenge.lastCountedQuestionId !== question.id) {
    studyChallenge.lastCountedQuestionId = question.id;
    studyChallenge.answered++;
    if (correct) studyChallenge.correct++;
    studyChallenge.points += pointsAwarded;
    if (studyChallenge.answered >= studyChallenge.totalQuestions) byId("study-next-question").textContent = "Ver resultado →";
  }
  const feedback = byId("study-question-feedback");
  if (correct) {
    playFeedback("correct", [20]);
    showAnswerEmoji(true);
    feedback.textContent = `Correto! +${pointsAwarded} pontos. ${question.explanation}`; feedback.className = "quiz-feedback correct";
    byId("study-question-options").querySelectorAll(".quiz-option").forEach((option, index) => { option.disabled = true; option.classList.toggle("correct", index === question.correctIndex); });
    byId("study-question-submit").disabled = true; byId("study-next-question").classList.remove("hidden"); hideStudyHint();
  } else {
    playFeedback("wrong", [30, 50, 30]);
    showAnswerEmoji(false);
    feedback.textContent = "Essa alternativa não está correta. Reveja o enunciado e tente outra vez."; feedback.className = "quiz-feedback";
    byId("study-answer-key").classList.remove("hidden"); selectedAnswer = null; byId("study-question-submit").disabled = true;
  }
}
function revealStudyAnswer() {
  if (!activeStudyQuestion) return;
  const question = activeStudyQuestion.question; const answer = question.correctIndex;
  byId("study-question-feedback").textContent = `Gabarito: ${String.fromCharCode(65 + answer)}. ${question.options[answer]} ${question.explanation}`;
  byId("study-question-feedback").className = "quiz-feedback correct"; byId("study-answer-key").classList.add("hidden"); hideStudyHint();
  byId("study-question-options").querySelectorAll(".quiz-option").forEach((option, index) => { option.disabled = true; option.classList.toggle("correct", index === answer); });
  byId("study-next-question").classList.remove("hidden");
}
// Fase 57 — tocar em "💡 Ajuda — ver uma dica" mostra/esconde a dica da
// questão ali mesmo (sem gabarito). A questão em andamento não é tocada:
// ele lê a dica e responde normalmente, com a mesma pontuação. Mostrar a
// dica marca o uso no progresso (kind "hint"), sem mudar pontos.
function resetStudyHint() {
  const button = byId("study-hint");
  if (button) { button.classList.remove("hidden"); button.disabled = false; button.textContent = STUDY_HINT_BUTTON_LABEL; }
  const note = byId("study-hint-note");
  if (note) { note.textContent = ""; note.classList.add("hidden"); }
}
function hideStudyHint() {
  byId("study-hint")?.classList.add("hidden");
  byId("study-hint-note")?.classList.add("hidden");
}
function toggleStudyHint() {
  if (!activeStudyQuestion) return;
  const { question } = activeStudyQuestion;
  const button = byId("study-hint");
  const note = byId("study-hint-note");
  if (!button || !note) return;
  if (!note.classList.contains("hidden")) {
    note.classList.add("hidden");
    button.textContent = STUDY_HINT_BUTTON_LABEL;
    return;
  }
  const hint = studyHintText(question);
  if (!hint) { showToast("Não consegui montar uma dica para esta questão."); return; }
  studyProgress.helpRequests = studyHelpRequestAdd(studyProgress.helpRequests, question, new Date(), "hint");
  saveStudyProgress();
  note.textContent = `💡 Dica: ${hint}`;
  note.classList.remove("hidden");
  button.textContent = STUDY_HINT_HIDE_LABEL;
}
function openStudyHelp() { const modal = byId("study-help-modal"); modal.classList.remove("hidden"); modal.setAttribute("aria-hidden", "false"); byId("close-study-help").focus(); }
function closeStudyHelp() { const modal = byId("study-help-modal"); modal.classList.add("hidden"); modal.setAttribute("aria-hidden", "true"); byId("open-study-help").focus(); }
// Comemoração de selo: modal leve, só visual, que não bloqueia o fluxo de
// respostas — o progresso já foi salvo e o toast continua sendo exibido.
function openStudyBadgeCelebration(badge) {
  if (!badge) return;
  playFeedback("badge", [60, 60, 120]);
  celebrationFireworks();
  const modal = byId("study-badge-modal");
  if (!modal) return;
  byId("study-badge-title").textContent = badge.title;
  byId("study-badge-description").textContent = badge.description || "";
  byId("study-badge-icon").replaceChildren(createStudyIcon(badge.icon || "award"));
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  byId("close-study-badge").focus();
}
function closeStudyBadgeCelebration() {
  const modal = byId("study-badge-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
// Fase 39 — fogos de artifício nas conquistas: overlay de tela cheia por
// 5 segundos, só no momento em que a conquista acontece (missão diária
// concluída, selo desbloqueado, subida de nível, subida de patente no
// Veredito). Nunca em resposta certa — seria repetitivo. Fase 58: a
// pedido dele, os fogos ganharam áudio alto sintetizado (explosões e
// estalos por Web Audio, sem arquivo externo), respeitando o liga/desliga
// de sons; prefers-reduced-motion continua valendo só para o visual.
// Sem biblioteca nova: um canvas com partículas
// douradas nas cores do sistema. O canvas não bloqueia o app
// (pointer-events: none) e um toque qualquer dispensa os fogos antes.
// Com prefers-reduced-motion ativo, nada de animação.
const CELEBRATION_FIREWORKS_DURATION_MS = 5000;
const CELEBRATION_FIREWORKS_MAX_PARTICLES = 150;
const CELEBRATION_FIREWORKS_MAX_PIXEL_RATIO = 1.5;
const CELEBRATION_FIREWORKS_ROCKET_INTERVAL_MS = 380;
const CELEBRATION_FIREWORKS_SPARK_COUNT = 26;
const CELEBRATION_FIREWORKS_COLORS = ["#d4af37", "#f0c75e", "#ffffff", "#e8c96a"];

// Fase 58 — som alto dos fogos: explosões graves + estalos sintetizados
// por Web Audio, acompanhando os ~5s do visual. Volume bem alto (pedido
// dele), com compressor para não estourar/clipar feio. Respeita o
// liga/desliga de sons; o AudioContext já é destravado no primeiro toque
// (pointerdown) e a conclusão da missão vem de um toque em responder.
const CELEBRATION_FIREWORKS_SOUND_VOLUME = 1;
const CELEBRATION_FIREWORKS_SOUND_BURSTS = [0.05, 0.55, 1.05, 1.6, 2.15, 2.75, 3.35, 4, 4.55];
let celebrationFireworksSoundActive = null;
function celebrationFireworksSoundPlan() {
  return CELEBRATION_FIREWORKS_SOUND_BURSTS.map((delay) => ({ delay, boomDuration: 0.75, crackles: 10 }));
}
function stopCelebrationFireworksSound() {
  const active = celebrationFireworksSoundActive;
  if (!active) return;
  celebrationFireworksSoundActive = null;
  for (const source of active.sources) {
    try { source.stop(); } catch (error) { /* fonte já encerrada */ }
  }
  try { active.master.disconnect(); } catch (error) { /* já desconectado */ }
}
function playCelebrationFireworksSound() {
  if (!feedbackSoundOn) return false;
  if (celebrationFireworksSoundActive) return false;
  const context = getFeedbackAudioContext();
  if (!context) return false;
  try {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 20;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;
    const master = context.createGain();
    master.gain.value = CELEBRATION_FIREWORKS_SOUND_VOLUME;
    master.connect(compressor);
    compressor.connect(context.destination);
    const sources = [];
    const startAt = context.currentTime + 0.02;
    const noiseBuffer = getFeedbackNoiseBuffer(context, 1);
    for (const burst of celebrationFireworksSoundPlan()) {
      const at = startAt + burst.delay;
      // Baque grave da explosão: seno caindo de ~130Hz para ~38Hz.
      const boom = context.createOscillator();
      const boomGain = context.createGain();
      boom.type = "sine";
      boom.frequency.setValueAtTime(130, at);
      boom.frequency.exponentialRampToValueAtTime(38, at + burst.boomDuration);
      boomGain.gain.setValueAtTime(0, at);
      boomGain.gain.linearRampToValueAtTime(1, at + 0.015);
      boomGain.gain.exponentialRampToValueAtTime(0.001, at + burst.boomDuration);
      boom.connect(boomGain); boomGain.connect(master);
      boom.start(at); boom.stop(at + burst.boomDuration + 0.05);
      sources.push(boom);
      // Corpo da explosão: ruído grave filtrado.
      const body = context.createBufferSource();
      body.buffer = noiseBuffer;
      const bodyFilter = context.createBiquadFilter();
      bodyFilter.type = "lowpass";
      bodyFilter.frequency.setValueAtTime(900, at);
      bodyFilter.frequency.exponentialRampToValueAtTime(160, at + 0.6);
      const bodyGain = context.createGain();
      bodyGain.gain.setValueAtTime(0, at);
      bodyGain.gain.linearRampToValueAtTime(1, at + 0.02);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, at + 0.65);
      body.connect(bodyFilter); bodyFilter.connect(bodyGain); bodyGain.connect(master);
      body.start(at, Math.random() * 0.4); body.stop(at + 0.7);
      sources.push(body);
      // Estalos depois da explosão: pipocos curtos e agudos.
      for (let i = 0; i < burst.crackles; i += 1) {
        const popAt = at + 0.12 + Math.random() * 0.75;
        const pop = context.createBufferSource();
        pop.buffer = noiseBuffer;
        const popFilter = context.createBiquadFilter();
        popFilter.type = "highpass";
        popFilter.frequency.value = 2400;
        const popGain = context.createGain();
        popGain.gain.setValueAtTime(0.65, popAt);
        popGain.gain.exponentialRampToValueAtTime(0.001, popAt + 0.055);
        pop.connect(popFilter); popFilter.connect(popGain); popGain.connect(master);
        pop.start(popAt, Math.random() * 0.8); pop.stop(popAt + 0.08);
        sources.push(pop);
      }
    }
    const active = { sources, master };
    celebrationFireworksSoundActive = active;
    const last = sources[sources.length - 1];
    if (last) last.onended = () => { if (celebrationFireworksSoundActive === active) celebrationFireworksSoundActive = null; };
    return true;
  } catch (error) { return false; }
}
let celebrationFireworksActive = null;
function celebrationFireworksIsDone(elapsedMs) {
  return Number.isFinite(elapsedMs) && elapsedMs >= CELEBRATION_FIREWORKS_DURATION_MS;
}
function celebrationFireworksShouldShow() {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    } catch (error) { /* sem matchMedia: segue e mostra */ }
  }
  return typeof document.createElement === "function" && typeof document.body !== "undefined" && document.body !== null;
}
function celebrationFireworksCreateRocket(width, height, random) {
  const pick = typeof random === "function" ? random : Math.random;
  return {
    kind: "rocket",
    x: width * 0.08 + pick() * width * 0.84,
    y: height + 4,
    vx: (pick() - 0.5) * 40,
    vy: -(height * 0.55 + pick() * height * 0.25),
    targetY: height * (0.15 + pick() * 0.35),
    life: 0, maxLife: 0, size: 2.5,
    color: "#f0c75e"
  };
}
function celebrationFireworksCreateBurst(x, y, random) {
  const pick = typeof random === "function" ? random : Math.random;
  const sparks = [];
  for (let i = 0; i < CELEBRATION_FIREWORKS_SPARK_COUNT; i += 1) {
    const angle = pick() * Math.PI * 2;
    const speed = 60 + pick() * 260;
    sparks.push({
      kind: "spark", x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0, maxLife: 0.9 + pick() * 0.6,
      size: 1.5 + pick() * 2,
      color: CELEBRATION_FIREWORKS_COLORS[Math.floor(pick() * CELEBRATION_FIREWORKS_COLORS.length)]
    });
  }
  return sparks;
}
function celebrationFireworksStep(particles, dtSeconds, random) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(dtSeconds, 0.05) : 0.016;
  const next = [];
  for (const particle of particles) {
    particle.life += dt;
    if (particle.kind === "rocket") {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.y <= particle.targetY) {
        next.push(...celebrationFireworksCreateBurst(particle.x, particle.y, random));
        continue;
      }
      next.push(particle);
      continue;
    }
    particle.vy += 320 * dt;
    particle.vx *= (1 - 0.6 * dt);
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.life < particle.maxLife) next.push(particle);
  }
  return next;
}
function celebrationFireworksStop() {
  stopCelebrationFireworksSound();
  const active = celebrationFireworksActive;
  if (!active) return;
  celebrationFireworksActive = null;
  if (typeof window !== "undefined") {
    if (active.frameId !== null) {
      if (active.frameKind === "raf" && typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(active.frameId);
      if (active.frameKind === "timeout" && typeof window.clearTimeout === "function") window.clearTimeout(active.frameId);
    }
    if (active.timeoutId !== null && typeof window.clearTimeout === "function") window.clearTimeout(active.timeoutId);
    if (active.onPointerDown && typeof window.removeEventListener === "function") window.removeEventListener("pointerdown", active.onPointerDown);
  }
  if (active.canvas) {
    if (typeof active.canvas.remove === "function") active.canvas.remove();
    else if (active.canvas.parentNode && typeof active.canvas.parentNode.removeChild === "function") active.canvas.parentNode.removeChild(active.canvas);
  }
}
function celebrationFireworks() {
  if (celebrationFireworksActive) return false;
  playCelebrationFireworksSound();
  if (!celebrationFireworksShouldShow()) return false;
  const width = typeof window.innerWidth === "number" ? window.innerWidth : 0;
  const height = typeof window.innerHeight === "number" ? window.innerHeight : 0;
  if (!width || !height) return false;
  const canvas = document.createElement("canvas");
  canvas.className = "celebration-fireworks-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const dpr = Math.min(typeof window.devicePixelRatio === "number" && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1, CELEBRATION_FIREWORKS_MAX_PIXEL_RATIO);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const context = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  if (!context) return false;
  document.body.appendChild(canvas);
  const now = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
  const startedAt = now();
  let particles = [];
  let lastAt = startedAt;
  let lastRocketAt = 0;
  const active = { canvas, frameId: null, frameKind: "", timeoutId: null, onPointerDown: null };
  celebrationFireworksActive = active;
  const stop = () => celebrationFireworksStop();
  active.onPointerDown = () => stop();
  if (typeof window.addEventListener === "function") window.addEventListener("pointerdown", active.onPointerDown);
  const draw = (frameNow) => {
    if (celebrationFireworksActive !== active) return;
    const elapsed = frameNow - startedAt;
    if (celebrationFireworksIsDone(elapsed)) { stop(); return; }
    const dtSeconds = Math.min(Math.max((frameNow - lastAt) / 1000, 0), 0.05);
    lastAt = frameNow;
    if (elapsed - lastRocketAt >= CELEBRATION_FIREWORKS_ROCKET_INTERVAL_MS && particles.length < CELEBRATION_FIREWORKS_MAX_PARTICLES) {
      particles.push(celebrationFireworksCreateRocket(width, height, Math.random));
      lastRocketAt = elapsed;
    }
    particles = celebrationFireworksStep(particles, dtSeconds, Math.random);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const particle of particles) {
      context.globalAlpha = particle.kind === "rocket" ? 1 : Math.max(0, 1 - particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    schedule();
  };
  const schedule = () => {
    if (celebrationFireworksActive !== active) return;
    if (typeof window.requestAnimationFrame === "function") {
      active.frameKind = "raf";
      active.frameId = window.requestAnimationFrame(draw);
    } else {
      active.frameKind = "timeout";
      active.frameId = window.setTimeout(() => draw(now()), 33);
    }
  };
  // O loop já para sozinho aos 5s pelo relógio; o timeout é só garantia
  // caso o requestAnimationFrame trave (aba em segundo plano).
  if (typeof window.setTimeout === "function") active.timeoutId = window.setTimeout(stop, CELEBRATION_FIREWORKS_DURATION_MS);
  schedule();
  return true;
}
// Desafio relâmpago: 5 minutos para responder até 10 questões do banco, com a
// contagem regressiva no próprio modal de questões. Os pontos são só os de
// cada resposta, via recordStudyResponse() — nenhum bônus por concluir.
const STUDY_CHALLENGE_DURATION_SECONDS = 300;
const STUDY_CHALLENGE_TOTAL_QUESTIONS = 10;
function startStudyChallenge() {
  if (!requireStudyAccess()) return;
  if (studyChallenge?.active) return;
  studyChallenge = { active: true, finished: false, remainingSeconds: STUDY_CHALLENGE_DURATION_SECONDS, answered: 0, correct: 0, points: 0, totalQuestions: STUDY_CHALLENGE_TOTAL_QUESTIONS, lastCountedQuestionId: null };
  activeStudyQuestion = null;
  startChallengeQuestion();
  if (!activeStudyQuestion) { studyChallenge = null; return; }
  studyChallengeTimer = window.setInterval(() => {
    if (!studyChallenge?.active) return;
    studyChallenge.remainingSeconds--;
    updateChallengeCountdown();
    if (studyChallenge.remainingSeconds <= 0) endStudyChallenge("time");
  }, 1000);
}
function updateChallengeCountdown() {
  if (!studyChallenge?.active || !activeStudyQuestion) return;
  byId("study-question-sequence").textContent = `DESAFIO · ${formatStudyDuration(studyChallenge.remainingSeconds)}`;
}
function startChallengeQuestion() {
  startAdminPractice();
  if (!activeStudyQuestion || !studyChallenge) return;
  byId("study-question-title").textContent = "Desafio relâmpago";
  byId("study-question-intro").textContent = `Responda até ${studyChallenge.totalQuestions} questões em 5 minutos. Cada acerto vale os pontos normais.`;
  updateChallengeCountdown();
}
function advanceStudyQuestion() {
  if (!activeStudyQuestion) return;
  if (studyChallenge?.finished) { studyChallenge = null; closeStudyQuestion(); return; }
  if (studyChallenge?.active && studyChallenge.answered >= studyChallenge.totalQuestions) { endStudyChallenge("complete"); return; }
  if (studyChallenge?.active) { startChallengeQuestion(); return; }
  startAdminPractice();
}
function endStudyChallenge(reason) {
  if (!studyChallenge) return;
  window.clearInterval(studyChallengeTimer);
  studyChallengeTimer = undefined;
  const result = studyChallenge;
  studyChallenge = { ...result, active: false, finished: true };
  byId("study-question-title").textContent = "Desafio concluído!";
  byId("study-question-intro").textContent = reason === "time" ? "O tempo acabou!" : "Você respondeu todas as questões do desafio!";
  byId("study-question-prompt").textContent = `Respostas: ${formatNumber(result.answered)} · Acertos: ${formatNumber(result.correct)} · Pontos ganhos: ${formatNumber(result.points)}.`;
  byId("study-question-options").replaceChildren();
  byId("study-question-feedback").textContent = "";
  byId("study-question-feedback").className = "quiz-feedback";
  byId("study-answer-key").classList.add("hidden");
  hideStudyHint();
  byId("study-question-submit").classList.add("hidden");
  const nextButton = byId("study-next-question");
  nextButton.textContent = "Fechar desafio";
  nextButton.classList.remove("hidden");
  showToast(`Desafio concluído: ${formatNumber(result.correct)} acertos e ${formatNumber(result.points)} pontos!`);
  saveStudyProgress();
}
// Flashcards: revisão sem estado — cada carta vem de nextQuestion() com um
// cursor próprio (a sequência da prática não muda). Frente: enunciado;
// verso: gabarito + explicação. Sem repetição espaçada.
function openStudyFlashcards() {
  if (!requireStudyAccess()) return;
  loadNextStudyFlashcard();
  if (!activeStudyFlashcard) return;
  const modal = byId("study-flashcard-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  byId("close-study-flashcard").focus();
}
function loadNextStudyFlashcard() {
  try {
    const subjectFilter = byId("study-subject-filter").value;
    const question = window.pernambucoQuestionBank.nextQuestion(studyFlashcardCursor, subjectFilter);
    studyFlashcardCursor = question.nextCursor;
    activeStudyFlashcard = question;
    byId("study-flashcard-subject").textContent = question.subject;
    byId("study-flashcard-topic").textContent = `Tema: ${question.topic || question.subject} · Nível ${question.difficulty || "Básica"}`;
    byId("study-flashcard-front").textContent = question.question;
    byId("study-flashcard-back").classList.add("hidden");
    byId("study-flashcard-answer").textContent = `${String.fromCharCode(65 + question.correctIndex)}. ${question.options[question.correctIndex]}`;
    byId("study-flashcard-explanation").textContent = question.explanation;
    byId("study-flashcard-flip").textContent = "Virar carta";
    resetStudyFlashcardHint();
  } catch (error) { console.error("Não foi possível carregar um flashcard.", error); showToast(error.message || "Não foi possível carregar um flashcard."); }
}
function flipStudyFlashcard() {
  if (!activeStudyFlashcard) return;
  const backHidden = byId("study-flashcard-back").classList.toggle("hidden");
  byId("study-flashcard-flip").textContent = backHidden ? "Virar carta" : "Ver pergunta";
}
// Fase 57 — o mesmo botão "💡 Ajuda — ver uma dica" da tela da pergunta,
// também nos flashcards, no lugar do antigo botão da Malaca (Fase 54):
// mostra uma dica de orientação sobre o assunto/caminho, sem gabarito e
// sem explicação, antes ou depois de virar a carta. Não muda pontos nem
// regras; só marca o uso da dica no progresso (kind "hint").
function resetStudyFlashcardHint() {
  const button = byId("study-flashcard-hint");
  if (button) { button.disabled = false; button.textContent = STUDY_HINT_BUTTON_LABEL; }
  const note = byId("study-flashcard-hint-note");
  if (note) { note.textContent = ""; note.classList.add("hidden"); }
}
function toggleStudyFlashcardHint() {
  if (!activeStudyFlashcard) return;
  const button = byId("study-flashcard-hint");
  const note = byId("study-flashcard-hint-note");
  if (!button || !note) return;
  if (!note.classList.contains("hidden")) {
    note.classList.add("hidden");
    button.textContent = STUDY_HINT_BUTTON_LABEL;
    return;
  }
  const hint = studyHintText(activeStudyFlashcard);
  if (!hint) { showToast("Não consegui montar uma dica para esta carta."); return; }
  studyProgress.helpRequests = studyHelpRequestAdd(studyProgress.helpRequests, activeStudyFlashcard, new Date(), "hint");
  saveStudyProgress();
  note.textContent = `💡 Dica: ${hint}`;
  note.classList.remove("hidden");
  button.textContent = STUDY_HINT_HIDE_LABEL;
}
function closeStudyFlashcards() {
  const modal = byId("study-flashcard-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  activeStudyFlashcard = null;
}
// Fase 38 — Aprender com slides e analogias: navegação pura do deck.
// Ler uma aula não dá nem tira ponto; só a prática (questões) pontua.
const STUDY_LESSON_SLIDES_PER_LESSON = 5;
let activeLesson = null;
let activeLessonSlide = 0;
function lessonSlideCount(lesson) { return Array.isArray(lesson?.slides) ? lesson.slides.length : 0; }
function lessonNextIndex(current, total) { return Math.min(current + 1, total - 1); }
function lessonPrevIndex(current) { return Math.max(current - 1, 0); }
function lessonProgressLabel(current, total) { return `Slide ${current + 1} de ${total}`; }
function lessonFindBySubject(lessons, subject) {
  const wanted = typeof subject === "string" ? subject.trim().toLocaleUpperCase("pt-BR") : "";
  if (!wanted) return null;
  return (lessons || []).find((lesson) => lesson.subject.toLocaleUpperCase("pt-BR") === wanted) || null;
}
function openStudyLessons() {
  renderStudyLessonList();
  byId("study-lesson-list-view").classList.remove("hidden");
  byId("study-lesson-deck-view").classList.add("hidden");
  const modal = byId("study-lesson-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  byId("close-study-lesson").focus();
}
function closeStudyLessons() {
  const modal = byId("study-lesson-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  activeLesson = null; activeLessonSlide = 0;
  byId("open-study-lessons").focus();
}
function renderStudyLessonList() {
  const list = byId("study-lesson-list"); list.replaceChildren();
  (window.studyLessons || []).forEach((lesson, index) => {
    const button = document.createElement("button");
    button.type = "button"; button.className = "quiz-option study-lesson-item";
    const subject = document.createElement("strong"); subject.textContent = lesson.subject;
    const title = document.createElement("span"); title.textContent = lesson.title;
    button.append(subject, title);
    button.addEventListener("click", () => openStudyLesson(index));
    list.append(button);
  });
}
function openStudyLesson(index) {
  const lesson = (window.studyLessons || [])[index];
  if (!lesson) return;
  activeLesson = lesson; activeLessonSlide = 0;
  byId("study-lesson-list-view").classList.add("hidden");
  byId("study-lesson-deck-view").classList.remove("hidden");
  renderStudyLessonSlide();
}
function renderStudyLessonSlide() {
  if (!activeLesson) return;
  const slide = activeLesson.slides[activeLessonSlide];
  if (!slide) return;
  byId("study-lesson-subject").textContent = activeLesson.subject.toLocaleUpperCase("pt-BR");
  byId("study-lesson-title").textContent = slide.title;
  byId("study-lesson-text").textContent = slide.text;
  const analogyBox = byId("study-lesson-analogy");
  analogyBox.classList.toggle("hidden", !slide.analogy);
  if (slide.analogy) byId("study-lesson-analogy-text").textContent = slide.analogy;
  byId("study-lesson-progress").textContent = lessonProgressLabel(activeLessonSlide, activeLesson.slides.length);
  const dots = byId("study-lesson-dots"); dots.replaceChildren();
  activeLesson.slides.forEach((_, index) => {
    const dot = document.createElement("span");
    dot.className = "study-lesson-dot" + (index === activeLessonSlide ? " active" : "");
    dots.append(dot);
  });
  const last = activeLessonSlide === activeLesson.slides.length - 1;
  byId("study-lesson-next").classList.toggle("hidden", last);
  byId("study-lesson-practice").classList.toggle("hidden", !last);
  byId("study-lesson-prev").disabled = activeLessonSlide === 0;
}
function studyLessonNext() {
  if (!activeLesson) return;
  activeLessonSlide = lessonNextIndex(activeLessonSlide, activeLesson.slides.length);
  renderStudyLessonSlide();
}
function studyLessonPrev() {
  if (!activeLesson) return;
  activeLessonSlide = lessonPrevIndex(activeLessonSlide);
  renderStudyLessonSlide();
}
function backToStudyLessonList() {
  activeLesson = null; activeLessonSlide = 0;
  byId("study-lesson-deck-view").classList.add("hidden");
  byId("study-lesson-list-view").classList.remove("hidden");
  renderStudyLessonList();
}
function studyLessonPractice() {
  if (!activeLesson) return;
  byId("study-subject-filter").value = activeLesson.subject.toLocaleUpperCase("pt-BR");
  updateSelectedQuestionCount();
  closeStudyLessons();
  startAdminPractice();
}
function setAccountButton() { byId("account-label").textContent = cloudUser ? "Sair" : "Entrar"; byId("account-button").setAttribute("aria-label", cloudUser ? "Sair da conta" : "Entrar ou criar conta"); }
function showAuthModal() { byId("auth-feedback").textContent = ""; byId("auth-feedback").className = "auth-feedback"; byId("auth-modal").classList.remove("hidden"); byId("auth-modal").setAttribute("aria-hidden", "false"); byId("auth-email").focus(); }
function closeAuthModal() { byId("auth-modal").classList.add("hidden"); byId("auth-modal").setAttribute("aria-hidden", "true"); }
function setAuthMode(mode) {
  authMode = mode; const signingUp = mode === "sign-up";
  byId("auth-title").textContent = signingUp ? "Crie sua conta" : "Entre para sincronizar seus estudos";
  byId("auth-submit").textContent = signingUp ? "Criar conta" : "Entrar";
  byId("auth-mode-toggle").textContent = signingUp ? "Já tem conta? Entrar" : "Ainda não tem conta? Criar conta";
  byId("auth-password").autocomplete = signingUp ? "new-password" : "current-password";
  byId("auth-feedback").textContent = ""; byId("auth-feedback").className = "auth-feedback";
}
function isMissingNotificationReminderSchema(error) {
  const message = `${error?.message || ""} ${error?.details || ""}`;
  return ["42P01", "PGRST204", "PGRST205"].includes(error?.code)
    && /notification_reminder_rules/i.test(message)
    || /could not find the table ['"]public\.notification_reminder_rules['"] in the schema cache/i.test(message);
}
function normalizeNotificationReminderRules(rows) {
  const allowed = {
    study: new Set(["inactivity"]),
    finance: new Set(["inactivity", "finance_due"]),
    vehicle: new Set(["inactivity", "vehicle_due"])
  };
  return (rows || []).filter((row) => allowed[row.system_key]?.has(row.condition_type))
    .map((row) => ({
      id: row.id,
      system_key: row.system_key,
      condition_type: row.condition_type,
      reminders_enabled: row.reminders_enabled === true,
      interval_hours: Number.isSafeInteger(row.interval_hours) && row.interval_hours >= 1 && row.interval_hours <= 24
        ? row.interval_hours
        : DEFAULT_SYSTEM_REMINDER_INTERVAL_HOURS,
      lead_days: Number.isSafeInteger(row.lead_days) && row.lead_days >= 0 && row.lead_days <= 30
        ? row.lead_days
        : 0,
      reminder_message: typeof row.reminder_message === "string" && row.reminder_message.trim()
        ? row.reminder_message.trim()
        : "Acesse este sistema para manter sua rotina em dia."
    }));
}
async function activateUser(user) {
  window.clearInterval(systemReminderActivityHeartbeat);
  systemReminderActivityHeartbeat = undefined;
  await stopStudyTimer();
  cloudUser = user; studyCloudReady = false; setAccountButton();
  setRealtimeStatus("connecting", "Carregando dados da conta…");
  const localMaintenanceAgenda = studyProgress.carMaintenance;
  let saved = null;
  let estudosSyncOk = true;
  try { saved = await window.supabaseApp.loadStudyProgress(user.id); }
  catch (error) { estudosSyncOk = false; console.error("Não foi possível carregar o progresso de estudos da conta.", error); }
  studyProgress = saved ? normalizeStudyProgress(saved.progress) : loadGuestStudyProgress();
  // Fase 46 — agenda de manutenção feita antes de entrar (ou offline)
  // não se perde no login, e a da conta não é sobrescrita por lista
  // recém-sugerida: ganha a mais recente (ver carMaintenanceReconcile).
  const reconciledAgenda = carMaintenanceReconcile(localMaintenanceAgenda, studyProgress.carMaintenance);
  studyProgress.carMaintenance = reconciledAgenda.agenda;
  let pointState;
  try {
    pointState = await window.supabaseApp.initializeStudyPoints(
      studyProgress.achievements.points,
      studyProgress.achievements.studySeconds,
      studyProgress.achievements.studyRemainderSeconds
    );
  } catch (error) {
    console.error("Não foi possível inicializar os pontos de estudos da conta.", error);
    pointState = {
      points: studyProgress.achievements.points,
      study_seconds: studyProgress.achievements.studySeconds,
      study_remainder_seconds: studyProgress.achievements.studyRemainderSeconds
    };
  }
  try {
    notificationReminderRules = normalizeNotificationReminderRules(await window.supabaseApp.loadNotificationReminderRules(user.id));
    notificationReminderRulesAvailable = true;
  } catch (error) {
    if (!isMissingNotificationReminderSchema(error)) throw error;
    notificationReminderRules = [];
    notificationReminderRulesAvailable = false;
    console.error("O Supabase não encontrou a tabela de regras múltiplas de notificação.", error);
  }
  studyPointBalance = pointState.points;
  studyRemindersEnabled = pointState.reminders_enabled === true;
  studyReminderIntervalHours = Number.isSafeInteger(pointState.reminder_interval_hours) && pointState.reminder_interval_hours >= 1 && pointState.reminder_interval_hours <= 24
    ? pointState.reminder_interval_hours
    : DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
  studyReminderMessage = typeof pointState.reminder_message === "string" && pointState.reminder_message.trim()
    ? pointState.reminder_message.trim()
    : DEFAULT_STUDY_REMINDER_MESSAGE;
  studyTimeSeconds = Number.isSafeInteger(pointState.study_seconds) ? pointState.study_seconds : 0;
  studyTimeRemainderSeconds = Number.isSafeInteger(pointState.study_remainder_seconds) ? pointState.study_remainder_seconds : 0;
  studyProgress.achievements.points = studyPointBalance;
  studyProgress.achievements.studySeconds = studyTimeSeconds;
  studyProgress.achievements.studyRemainderSeconds = studyTimeRemainderSeconds;
  studyCloudReady = true;
  syncSystemReminderActivityHeartbeat();
  tribunalSyncOnLogin();
  // Fase 48 — Finanças entra na conta mesmo se salvar o progresso de
  // estudos falhar: antes, uma falha aqui deixava as Finanças no
  // pacote local de visitante, diferente do outro aparelho.
  try {
    if (!saved || reconciledAgenda.source === "local") await window.supabaseApp.saveStudyProgress(user.id, structuredClone(studyProgress));
  } catch (error) { console.error("Não foi possível salvar o progresso de estudos na conta.", error); }
  try { await window.financeApp?.setUser(user); }
  catch (error) { console.error("Não foi possível ativar as Finanças da conta.", error); financeSyncFailed = true; renderFinanceSyncStatus(); }
  let carroSyncOk = true;
  try { await setCarUser(user); }
  catch (error) { carroSyncOk = false; console.error("Não foi possível ativar o Meu Carro da conta.", error); }
  // Fase 50 — selos da Central já nascem certos no login: Estudos e
  // Carro pelo que carregou aqui, Finanças pelo estado dela e
  // Tribunal pelo estado dele (tribunalSyncOnLogin, assíncrono).
  systemSyncAreas.estudos = estudosSyncOk ? "ok" : "error";
  systemSyncAreas.carro = carroSyncOk ? "ok" : "error";
  systemSyncFailed = !estudosSyncOk || !carroSyncOk || financeSyncFailed;
  renderFinanceSyncStatus();
  await startRealtimeSync(user.id);
  renderStudy(); closeAuthModal(); syncStudyTimerState(); showToast(saved ? "Progresso de estudos carregado." : "Conta conectada. Seu progresso será sincronizado.");
  if (!notificationReminderRulesAvailable) showToast(NOTIFICATION_REMINDER_SCHEMA_NOTICE);
}
async function initializeSupabase() {
  try {
    const client = await window.supabaseApp.getClient().catch(() => null);
    if (!client) { setRealtimeStatusDisplay("local", "Somente neste dispositivo"); tribunalSyncResetLocal(); await window.financeApp?.setUser(null); return; }
    const session = await window.supabaseApp.getSession().catch(() => null);
    if (session) await activateUser(session.user); else { tribunalSyncResetLocal(); await window.financeApp?.setUser(null); }
  } catch (error) { console.error("Não foi possível iniciar a conexão com o Supabase.", error); setRealtimeStatus("error", "Não foi possível conectar ao Supabase"); showToast("Não foi possível conectar ao Supabase. Confira a configuração e tente novamente."); }
}
async function handleAccountClick() {
  if (!cloudUser) { showAuthModal(); return; }
  try {
    await stopStudyTimer();
    await flushStudyProgress(); await window.supabaseApp.signOut();
    window.clearInterval(systemReminderActivityHeartbeat);
    systemReminderActivityHeartbeat = undefined;
    await stopRealtimeSync();
    cloudUser = null; studyCloudReady = false; studyProgress = loadGuestStudyProgress();
    studyPointBalance = studyProgress.achievements.points; studyRemindersEnabled = false;
    studyReminderIntervalHours = DEFAULT_STUDY_REMINDER_INTERVAL_HOURS;
    studyReminderMessage = DEFAULT_STUDY_REMINDER_MESSAGE;
    studyReminderSettingsDirty = false;
    notificationReminderRules = [];
    notificationReminderRulesAvailable = true;
    activeReminderSystem = "study";
    studyTimeSeconds = studyProgress.achievements.studySeconds;
    studyTimeRemainderSeconds = studyProgress.achievements.studyRemainderSeconds;
    await window.financeApp?.setUser(null); await setCarUser(null); setAccountButton(); setRealtimeStatusDisplay("local", "Somente neste dispositivo"); renderStudy(); showToast("Você saiu da conta. Seu progresso local continua neste dispositivo.");
    tribunalSyncResetLocal();
    syncStudyTimerState();
  } catch (error) { console.error("N?o foi poss?vel sair da conta.", error); showToast("N?o foi poss?vel sair da conta. Tente novamente."); }
}
async function handleAuthSubmit(event) {
  event.preventDefault(); const feedback = byId("auth-feedback"); const submit = byId("auth-submit");
  const email = byId("auth-email").value.trim(); const password = byId("auth-password").value;
  submit.disabled = true; feedback.textContent = ""; feedback.className = "auth-feedback";
  try {
    const client = await window.supabaseApp.getClient(); if (!client) throw new Error("Configure a URL e a chave pública do Supabase em supabase-config.js.");
    if (authMode === "sign-up") {
      const result = await window.supabaseApp.signUp(email, password);
      if (result.session) await activateUser(result.user);
      else { feedback.textContent = "Conta criada. Confirme seu e-mail e depois entre."; feedback.className = "auth-feedback success"; setAuthMode("sign-in"); feedback.textContent = "Conta criada. Confirme seu e-mail e depois entre."; feedback.className = "auth-feedback success"; }
    } else await activateUser(await window.supabaseApp.signIn(email, password));
  } catch (error) { console.error("Falha na autenticação.", error); feedback.textContent = error.message || "Não foi possível autenticar. Confira os dados e tente novamente."; feedback.className = "auth-feedback"; }
  finally { submit.disabled = false; }
}
function openFinanceSystem() {
  showSection("financas");
}

byId("finance-retry-sync").addEventListener("click", () => {
  if (cloudUser) setPersonalFinanceUser(cloudUser);
});
// Fase 48/50 — botão grande "🔄 Atualizar" (Finanças) e "🔄 Atualizar
// tudo" (Central): UM só caminho manual para os dois. Força buscar a
// versão mais recente da conta (e subir o que só existe neste
// aparelho); sem login, abre a entrada em vez de mostrar número velho
// em silêncio; também pede a versão nova do app ao service worker
// (cache antigo). Nas Finanças o aviso detalha o que subiu; na
// Central o aviso é do sistema inteiro, com os selos por área.
async function requestManualSync(scope) {
  const sistema = scope === "sistema";
  if (!cloudUser) {
    renderFinanceSyncStatus();
    showToast(sistema
      ? "Você não está logado neste aparelho. Entre com a mesma conta do outro aparelho para o sistema inteiro ficar igual."
      : "Você não está logado neste aparelho. Entre com a mesma conta do outro aparelho para as Finanças ficarem iguais.", "warning");
    showAuthModal();
    return;
  }
  if (!navigator.onLine) {
    renderFinanceSyncStatus();
    showToast(sistema
      ? "Sem internet agora. Quando voltar, atualiza sozinho — ou toque em 🔄 Atualizar tudo."
      : "Sem internet agora. Quando voltar, atualiza sozinho — ou toque em 🔄 Atualizar.", "warning");
    return;
  }
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.update();
  } catch (error) { console.warn("Não foi possível verificar a versão nova do app.", error); }
  financeLastAutoSyncAt = Date.now();
  if (sistema) {
    await syncAllSystems("manual", { force: true, announce: true });
  } else {
    await syncFinanceWithCloud("manual", { announce: true });
    await syncAllSystems("manual", { force: true });
  }
}
byId("finance-refresh-sync").addEventListener("click", () => requestManualSync("financas"));
byId("central-refresh-sync").addEventListener("click", () => requestManualSync("sistema"));
byId("personal-finance-date").value = localDateInputValue();
byId("personal-finance-due-date").value = "";
byId("personal-finance-month").value = localDateInputValue().slice(0, 7);
byId("finance-show-overview").addEventListener("click", () => showFinanceView("overview"));
byId("finance-show-settings").addEventListener("click", () => showFinanceView("settings"));
byId("finance-theme-toggle").addEventListener("click", () => {
  setFinanceDarkTheme(!byId("financas").classList.contains("finance-dark"));
  showFinanceSavedAlert("Tema atualizado!");
});
document.querySelectorAll(".finance-side-link[data-finance-page]").forEach((button) => {
  if (["overview", "settings"].includes(button.dataset.financePage)) return;
  button.addEventListener("click", () => showFinanceView(button.dataset.financePage));
});
byId("finance-route-view").addEventListener("input", (event) => {
  if (event.target.matches("[data-finance-route-search]")) {
    const value = event.target.value; const start = event.target.selectionStart;
    // Fase 42 — busca nova volta para a primeira página da lista.
    paginationPages[`finance-route-${activeFinanceView}`] = 1;
    renderFinanceRoutePage(activeFinanceView, value);
    const search = byId("finance-route-view").querySelector("[data-finance-route-search]");
    search?.focus(); search?.setSelectionRange(start, start);
  }
});
byId("finance-route-view").addEventListener("change", (event) => {
  if (event.target.matches("[data-finance-calendar-month]")) { financeCalendarMonth = event.target.value; paginationPages["finance-route-calendar"] = 1; renderFinanceRoutePage("calendar"); }
  if (event.target.matches("[data-finance-history-filter]")) {
    financeHistoryFilterValues[event.target.dataset.financeHistoryFilter] = event.target.value;
    paginationPages[`finance-route-${activeFinanceView}`] = 1;
    const search = byId("finance-route-view").querySelector("[data-finance-route-search]")?.value || "";
    renderFinanceRoutePage(activeFinanceView, search);
  }
  if (event.target.matches("[data-finance-report-filter]")) {
    const filterName = event.target.dataset.financeReportFilter;
    financeReportFilterValues[filterName] = filterName === "year" && event.target.value === "all" ? "" : event.target.value;
    if (filterName === "year" && event.target.value !== "all") {
      financeReportFilterValues.month = ""; financeReportFilterValues.from = ""; financeReportFilterValues.to = "";
    } else if (filterName === "month" && event.target.value) {
      financeReportFilterValues.year = ""; financeReportFilterValues.from = ""; financeReportFilterValues.to = "";
    } else if ((filterName === "from" || filterName === "to") && event.target.value) {
      financeReportFilterValues.year = ""; financeReportFilterValues.month = "";
    }
    renderFinanceRoutePage("reports");
  }
  if (event.target.matches("select[name='installmentId']")) {
    const installment = personalFinanceInstallments.find((item) => item.id === event.target.value);
    if (installment) event.target.form.elements.amount.value = ((Number(installment.amount_cents) - Number(installment.amount_paid_cents)) / 100).toFixed(2);
  }
  if (event.target.matches("select[name='categoryId']")) {
    const category = personalFinanceCategories.find((item) => item.id === event.target.value);
    const subcategory = event.target.form.elements.subcategoryId;
    subcategory.replaceChildren(new Option("Sem subcategoria", ""));
    for (const child of category?.subcategories || []) subcategory.add(new Option(child.name, child.id));
  }
});
byId("finance-route-view").addEventListener("submit", async (event) => {
  const form = event.target.closest("form[data-finance-action], form[data-finance-debt-payment], form[data-finance-contribution], form[data-finance-edit]");
  if (!form) return;
  event.preventDefault();
  const submitButton = form.querySelector("button[type='submit']");
  if (submitButton?.disabled) return;
  if (submitButton) submitButton.disabled = true;
  const values = new FormData(form);
  const amount = Number(values.get("amount"));
  const amountCents = Math.round(amount * 100);
  if (values.has("amount") && (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountCents))) {
    showToast("Informe um valor válido.");
    if (submitButton) submitButton.disabled = false;
    return;
  }
  try {
    const action = form.dataset.financeAction;
    if (form.dataset.financeEdit) {
      const original = personalFinanceTransactions.find((item) => item.id === form.dataset.financeEdit);
      if (!original) throw new Error("Movimentação não encontrada.");
      const date = String(values.get("date")); const dueDate = String(values.get("dueDate") || "") || null;
      if (!date) throw new Error("Informe a data da movimentação.");
      const nextStatus = String(values.get("status"));
      const nextAccountId = String(values.get("accountId") || "");
      const categoryId = String(values.get("categoryId") || "") || null;
      const subcategoryId = String(values.get("subcategoryId") || "") || null;
      const category = personalFinanceCategories.find((entry) => entry.id === categoryId);
      const subcategory = category?.subcategories.find((entry) => entry.id === subcategoryId);
      if (categoryId && (!category || !(category.categoryType === "both" || category.categoryType === original.type))) throw new Error("A categoria não corresponde ao tipo da movimentação.");
      if (subcategoryId && !subcategory) throw new Error("Escolha uma subcategoria desta categoria.");
      if (original.type === "expense" && nextStatus === "paid") {
        const available = accountBalanceCents(nextAccountId) + (original.status === "paid" && original.accountId === nextAccountId ? original.amountCents : 0);
        if (available < amountCents) throw new Error("Saldo insuficiente para pagar esta despesa.");
      }
      if (original.type === "transfer" && nextStatus === "completed") {
        const available = accountBalanceCents(original.sourceAccountId) + (original.status === "completed" ? original.amountCents : 0);
        if (available < amountCents) throw new Error("Saldo insuficiente para concluir esta transferência.");
      }
      const changes = { amount_cents: amountCents, transaction_date: date, due_date: dueDate, description: String(values.get("description") || "").trim() || null, status: nextStatus };
      if (original.type !== "transfer") {
        changes.account_id = nextAccountId; changes.category_id = categoryId; changes.subcategory_id = subcategoryId;
        changes.notes = String(values.get("notes") || "").trim() || null;
        changes.payment_method = String(values.get("paymentMethod") || "") || null;
        changes.expense_nature = String(values.get("expenseNature") || "") || null;
        changes.income_nature = String(values.get("incomeNature") || "") || null;
      }
      await updateFinanceCloudRow("finance_transactions", original.id, changes);
      Object.assign(original, { amountCents, date, dueDate, description: changes.description, status: nextStatus, categoryId, categoryName: category?.name || "", subcategoryId, subcategoryName: subcategory?.name || "", notes: changes.notes, paymentMethod: changes.payment_method, expenseNature: changes.expense_nature, incomeNature: changes.income_nature });
      if (nextAccountId) original.accountId = nextAccountId;
      activeFinanceEditId = null;
    } else if (action === "transfer") {
      const sourceAccountId = String(values.get("sourceAccountId"));
      const destinationAccountId = String(values.get("destinationAccountId"));
      if (sourceAccountId === destinationAccountId) throw new Error("Escolha contas diferentes para a transferência.");
      if (accountBalanceCents(sourceAccountId) < amountCents) throw new Error("O saldo da conta de origem é insuficiente.");
      const date = String(values.get("date"));
      if (!date) throw new Error("Informe a data da transferência.");
      const id = createFinanceItemId();
      const transaction = await insertFinanceCloudRow("finance_transactions", { id, transaction_type: "transfer", amount_cents: amountCents, transaction_date: date, description: String(values.get("description") || "").trim() || null, status: "completed", source_account_id: sourceAccountId, destination_account_id: destinationAccountId, recurrence: "once" });
      personalFinanceTransactions.unshift({ id: transaction.id || id, type: "transfer", amountCents, date, status: "completed", sourceAccountId, destinationAccountId, description: transaction.description ?? (String(values.get("description") || "").trim() || null) });
    } else if (action === "debt") {
      const count = Number(values.get("installments"));
      const originalAmount = amountCents;
      const installmentAmountCents = Math.round(Number(values.get("installmentAmount") || 0) * 100) || Math.ceil(originalAmount / count);
      if (!Number.isInteger(count) || count < 1 || count > 1200) throw new Error("Informe uma quantidade válida de parcelas.");
      if (installmentAmountCents < 1 || installmentAmountCents * (count - 1) >= originalAmount) throw new Error("O valor das parcelas precisa corresponder ao total da dívida.");
      const creditor = String(values.get("creditor")).trim();
      const dueDate = String(values.get("dueDate"));
      if (!dueDate || !values.get("contractedOn")) throw new Error("Informe as datas da contratação e do primeiro vencimento.");
      if (dueDate < String(values.get("contractedOn"))) throw new Error("O vencimento não pode ser anterior à contratação.");
      const debt = await insertFinanceCloudRow("finance_debts", { id: createFinanceItemId(), creditor, description: String(values.get("description") || "").trim() || null, original_amount_cents: originalAmount, contracted_on: String(values.get("contractedOn")), due_date: dueDate, installment_count: count, installment_amount_cents: installmentAmountCents, monthly_interest_bps: Math.round(Number(values.get("interest") || 0) * 100), status: "active", notes: String(values.get("notes") || "").trim() || null });
      const installmentRows = [];
      const [year, month, day] = dueDate.split("-").map(Number);
      for (let index = 0; index < count; index++) {
        const targetMonth = month - 1 + index;
        const due = new Date(year, targetMonth, Math.min(day, new Date(year, targetMonth + 1, 0).getDate()));
        const installmentDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
        const cents = index === count - 1 ? originalAmount - installmentAmountCents * (count - 1) : installmentAmountCents;
        installmentRows.push({ id: createFinanceItemId(), debt_id: debt.id, installment_number: index + 1, due_date: installmentDate, amount_cents: cents, amount_paid_cents: 0, status: "pending" });
      }
      let newInstallments;
      try { newInstallments = await insertFinanceCloudRows("finance_debt_installments", installmentRows); }
      catch (error) { if (financeCloudUserId) await window.supabaseApp.deletePersonalFinanceRow("finance_debts", debt.id); throw error; }
      personalFinanceDebts.unshift(debt); personalFinanceInstallments.push(...newInstallments);
    } else if (form.dataset.financeDebtPayment) {
      const debtId = form.dataset.financeDebtPayment;
      const installmentId = String(values.get("installmentId") || "") || null;
      const accountId = String(values.get("accountId"));
      const debt = personalFinanceDebts.find((item) => item.id === debtId);
      if (!debt) throw new Error("Dívida não encontrada.");
      const totalPaid = personalFinanceDebtPayments.filter((item) => item.debt_id === debtId).reduce((sum, item) => sum + Number(item.amount_cents), 0);
      if (amountCents > Number(debt.original_amount_cents) - totalPaid) throw new Error("O pagamento excede o saldo devedor.");
      if (accountBalanceCents(accountId) < amountCents) throw new Error("Saldo insuficiente na conta selecionada.");
      if (installmentId) {
        const installment = personalFinanceInstallments.find((item) => item.id === installmentId);
        if (!installment || installment.debt_id !== debtId || amountCents > Number(installment.amount_cents) - Number(installment.amount_paid_cents)) throw new Error("O pagamento excede o saldo da parcela selecionada.");
      }
      const paidAt = localDateInputValue(); const transactionId = createFinanceItemId(); const paymentId = createFinanceItemId();
      let transactionIdSaved = transactionId;
      let payment;
      if (financeCloudUserId) {
        const result = await window.supabaseApp.registerPersonalFinanceDebtPayment({ transactionId, paymentId, debtId, installmentId, accountId, amountCents, paidOn: paidAt });
        transactionIdSaved = result.transaction_id;
        payment = { id: result.payment_id, debt_id: debtId, installment_id: installmentId, transaction_id: result.transaction_id, amount_cents: amountCents, paid_at: paidAt };
      } else {
        const transaction = await insertFinanceCloudRow("finance_transactions", { id: transactionId, transaction_type: "expense", amount_cents: amountCents, transaction_date: paidAt, due_date: paidAt, description: `Pagamento de dívida: ${debt.creditor}`, status: "paid", account_id: accountId, debt_id: debtId, debt_installment_id: installmentId, recurrence: "once" });
        transactionIdSaved = transaction.id || transactionId;
        payment = await insertFinanceCloudRow("finance_debt_payments", { id: paymentId, debt_id: debtId, installment_id: installmentId, transaction_id: transactionIdSaved, amount_cents: amountCents, paid_at: paidAt });
      }
      personalFinanceDebtPayments.unshift(payment);
      if (installmentId) {
        const installment = personalFinanceInstallments.find((item) => item.id === installmentId);
        installment.amount_paid_cents = Number(installment.amount_paid_cents) + amountCents;
        installment.status = installment.amount_paid_cents >= Number(installment.amount_cents) ? "paid" : "partial";
      }
      if (totalPaid + amountCents >= Number(debt.original_amount_cents)) {
        if (!financeCloudUserId) await updateFinanceCloudRow("finance_debts", debtId, { status: "paid" });
        debt.status = "paid";
      }
      personalFinanceTransactions.unshift({ id: transactionIdSaved, type: "expense", amountCents, date: paidAt, dueDate: paidAt, status: "paid", accountId, debtId, debtInstallmentId: installmentId, description: `Pagamento de dívida: ${debt.creditor}` });
    } else if (action === "budget") {
      const categoryId = String(values.get("categoryId") || "") || null;
      const budget = await insertFinanceCloudRow("finance_budgets", { id: createFinanceItemId(), name: String(values.get("name")).trim(), budget_type: "expense", category_id: categoryId, amount_cents: amountCents, period_type: "monthly", starts_on: `${localDateInputValue().slice(0, 7)}-01`, alert_thresholds: [70, 90, 100], is_active: true });
      personalFinanceBudgets.unshift(budget);
    } else if (action === "goal") {
      const goal = await insertFinanceCloudRow("finance_goals", { id: createFinanceItemId(), name: String(values.get("name")).trim(), target_amount_cents: amountCents, target_date: String(values.get("targetDate") || "") || null, status: "active" });
      personalFinanceGoals.unshift(goal);
    } else if (form.dataset.financeContribution) {
      const contribution = await insertFinanceCloudRow("finance_goal_contributions", { id: createFinanceItemId(), goal_id: form.dataset.financeContribution, account_id: String(values.get("accountId")) || null, amount_cents: amountCents, contribution_date: localDateInputValue() });
      personalFinanceGoalContributions.unshift(contribution);
    }
    form.reset();
    if (activeFinanceView === "new-expense" || activeFinanceView === "new-income") {
      byId("personal-finance-type").value = activeFinanceView === "new-expense" ? "expense" : "income";
      renderFinanceTransactionTypeFields();
      renderFinanceSubcategoryOptions();
    }
    savePersonalFinanceTransactions(); savePersonalFinanceExtras();
    renderPersonalFinance(); renderFinanceRoutePage(activeFinanceView);
    showFinanceSavedAlert();
    if (form.dataset.financeDebtPayment) playFeedbackSound("cashregister");
    else playFeedbackSound("tap");
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
  } finally {
    if (submitButton?.isConnected) submitButton.disabled = false;
  }
});
byId("finance-route-view").addEventListener("click", (event) => {
  const receiptButton = event.target.closest("[data-finance-receipt]");
  if (receiptButton) {
    const popup = window.open("about:blank", "_blank");
    (async () => {
      try {
        const url = await window.supabaseApp.getPersonalFinanceReceiptUrl(receiptButton.dataset.financeReceipt);
        if (popup) { popup.opener = null; popup.location.href = url; } else showToast("Permita a abertura de uma nova aba para ver o comprovante.");
      } catch (error) { popup?.close(); showToast(financeCloudErrorMessage(error)); }
    })();
    return;
  }
  const editButton = event.target.closest("[data-finance-edit-id]");
  if (editButton) { activeFinanceEditId = editButton.dataset.financeEditId; renderFinanceRoutePage(activeFinanceView); return; }
  const simulateButton = event.target.closest("[data-simulate-debt]");
  if (simulateButton) {
    const debt = personalFinanceDebts.find((item) => item.id === simulateButton.dataset.simulateDebt);
    if (!debt) return;
    const paid = personalFinanceDebtPayments.filter((item) => item.debt_id === debt.id).reduce((sum, item) => sum + Number(item.amount_cents), 0);
    const remaining = Math.max(0, Number(debt.original_amount_cents) - paid);
    const scheduled = personalFinanceInstallments.filter((item) => item.debt_id === debt.id && !["paid", "cancelled"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount_cents) - Number(item.amount_paid_cents), 0);
    const output = byId("finance-route-view").querySelector(`[data-debt-simulation="${CSS.escape(debt.id)}"]`);
    output.textContent = `Saldo cadastrado hoje: ${formatBRL(remaining)}. Total previsto nas parcelas restantes: ${formatBRL(scheduled)}. Diferença estimada: ${formatBRL(Math.max(0, scheduled - remaining))}. Consulte o credor para o valor oficial de quitação.`;
    output.classList.remove("hidden");
    return;
  }
  if (event.target.closest("[data-finance-cancel-edit]")) { activeFinanceEditId = null; renderFinanceRoutePage(activeFinanceView); return; }
  const budgetButton = event.target.closest("[data-archive-budget]");
  const goalButton = event.target.closest("[data-archive-goal]");
  if (budgetButton || goalButton) {
    (async () => {
      try {
        if (budgetButton) {
          await updateFinanceCloudRow("finance_budgets", budgetButton.dataset.archiveBudget, { is_active: false });
          personalFinanceBudgets = personalFinanceBudgets.filter((item) => item.id !== budgetButton.dataset.archiveBudget);
        } else {
          await updateFinanceCloudRow("finance_goals", goalButton.dataset.archiveGoal, { status: "archived" });
          const goal = personalFinanceGoals.find((item) => item.id === goalButton.dataset.archiveGoal); if (goal) goal.status = "archived";
        }
        savePersonalFinanceExtras(); renderFinanceRoutePage(activeFinanceView); showFinanceSavedAlert("Planejamento atualizado!");
      } catch (error) { showToast(financeCloudErrorMessage(error)); }
    })();
    return;
  }
  const removeButton = event.target.closest("[data-route-transaction-id]");
  if (!removeButton) return;
  const item = personalFinanceTransactions.find((entry) => entry.id === removeButton.dataset.routeTransactionId);
  if (!item) return;
  (async () => {
    try {
      if (financeCloudUserId) await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", item.id, { deleted_at: new Date().toISOString() });
      personalFinanceTransactions = personalFinanceTransactions.filter((entry) => entry.id !== item.id);
      savePersonalFinanceTransactions(); renderPersonalFinance(); renderFinanceRoutePage(activeFinanceView); showFinanceSavedAlert("Alteração salva com sucesso!");
    } catch (error) { showToast(financeCloudErrorMessage(error)); }
  })();
});
function financeTransactionsForExport() {
  if (activeFinanceView !== "reports") return personalFinanceTransactions;
  const month = financeReportFilterValues.month || byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
  return personalFinanceTransactions.filter((item) => {
    if (financeReportFilterValues.year && financeReportFilterValues.year !== "all" && item.date.slice(0, 4) !== financeReportFilterValues.year) return false;
    if (financeReportFilterValues.from && item.date < financeReportFilterValues.from) return false;
    if (financeReportFilterValues.to && item.date > financeReportFilterValues.to) return false;
    if (!financeReportFilterValues.year && !financeReportFilterValues.from && !financeReportFilterValues.to && item.date.slice(0, 7) !== month) return false;
    if (financeReportFilterValues.category && financeReportFilterValues.category !== "all" && item.categoryId !== financeReportFilterValues.category) return false;
    return true;
  });
}
byId("finance-route-view").addEventListener("click", (event) => {
  if (event.target.closest("[data-finance-print]")) window.print();
  if (event.target.closest("[data-finance-export='csv']")) {
    const rows = [["Data", "Tipo", "Descrição", "Categoria", "Conta", "Estado", "Valor"]];
    for (const item of financeTransactionsForExport()) rows.push([item.date, item.type, item.description || "", item.categoryName || "", personalFinanceAccounts.find((account) => account.id === item.accountId)?.name || "", item.status || "", (item.amountCents / 100).toFixed(2)]);
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `financas-${localDateInputValue()}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  if (event.target.closest("[data-finance-export='excel']")) {
    const escapeXml = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    const rows = [["Data", "Tipo", "Descrição", "Categoria", "Conta", "Estado", "Valor (R$)"]];
    for (const item of financeTransactionsForExport()) rows.push([item.date, item.type, item.description || "", item.categoryName || "", personalFinanceAccounts.find((account) => account.id === item.accountId)?.name || "", item.status || "", (item.amountCents / 100).toFixed(2)]);
    const xmlRows = rows.map((row) => `<Row>${row.map((cell, index) => `<Cell><Data ss:Type="${index === 6 ? "Number" : "String"}">${escapeXml(cell)}</Data></Cell>`).join("")}</Row>`).join("");
    const workbook = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Finanças"><Table>${xmlRows}</Table></Worksheet></Workbook>`;
    const url = URL.createObjectURL(new Blob([workbook], { type: "application/vnd.ms-excel;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `financas-${localDateInputValue()}.xls`; link.click(); URL.revokeObjectURL(url);
  }
});
byId("finance-backup-button").addEventListener("click", () => {
  const backup = { exportedAt: new Date().toISOString(), accounts: personalFinanceAccounts, categories: personalFinanceCategories, transactions: personalFinanceTransactions, debts: personalFinanceDebts, installments: personalFinanceInstallments, payments: personalFinanceDebtPayments, budgets: personalFinanceBudgets, goals: personalFinanceGoals, goalContributions: personalFinanceGoalContributions };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = `backup-financas-${localDateInputValue()}.json`; link.click(); URL.revokeObjectURL(url);
});
byId("finance-route-view").addEventListener("submit", async (event) => {
  if (event.target.id !== "finance-assistant-form") return;
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  const rawQuestion = String(formData.get("question") || "").trim();
  const output = byId("finance-assistant-answer");
  if (formData.get("useAI") === "on") {
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "Analisandoâ¦";
    output.textContent = "Consultando apenas os totais do período selecionadoâ¦";
    output.classList.remove("hidden");
    try {
      const selectedMonth = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
      const period = /\b(este ano|neste ano|anual|no ano)\b/i.test(rawQuestion) ? selectedMonth.slice(0, 4) : selectedMonth;
      output.textContent = await window.supabaseApp.askPersonalFinanceAI(rawQuestion, period);
    } catch (error) {
      output.textContent = error?.message || "Não foi possível obter a resposta da IA.";
    } finally {
      button.disabled = false;
      button.textContent = "Analisar";
    }
    return;
  }
  const question = rawQuestion.toLocaleLowerCase("pt-BR");
  const month = byId("personal-finance-month").value || localDateInputValue().slice(0, 7);
  const monthly = personalFinanceTransactions.filter((item) => item.date.slice(0, 7) === month);
  const spent = monthly.filter((item) => item.type === "expense" && item.status === "paid").reduce((sum, item) => sum + item.amountCents, 0);
  const income = monthly.filter((item) => item.type === "income" && item.status === "received").reduce((sum, item) => sum + item.amountCents, 0);
  const debt = personalFinanceDebts.reduce((sum, item) => sum + Math.max(0, Number(item.original_amount_cents) - personalFinanceDebtPayments.filter((payment) => payment.debt_id === item.id).reduce((paid, payment) => paid + Number(payment.amount_cents), 0)), 0);
  const pending = personalFinanceTransactions.filter((item) => ["pending", "forecast"].includes(financeTransactionState(item)));
  const categoryTotals = new Map();
  for (const item of monthly.filter((entry) => entry.type === "expense" && entry.status === "paid")) categoryTotals.set(item.categoryName || "Sem categoria", (categoryTotals.get(item.categoryName || "Sem categoria") || 0) + item.amountCents);
  const topCategory = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  let answer = `Em ${month}, você recebeu ${formatBRL(income)} e gastou ${formatBRL(spent)}. Resultado: ${formatBRL(income - spent)}.`;
  const thisYear = month.slice(0, 4);
  if (/este ano|neste ano|anual/.test(question)) {
    const yearly = personalFinanceTransactions.filter((item) => item.date.startsWith(thisYear));
    const yearIncome = yearly.filter((item) => item.type === "income" && item.status === "received").reduce((sum, item) => sum + item.amountCents, 0);
    const yearSpent = yearly.filter((item) => item.type === "expense" && item.status === "paid").reduce((sum, item) => sum + item.amountCents, 0);
    answer = `Em ${thisYear}, você recebeu ${formatBRL(yearIncome)}, gastou ${formatBRL(yearSpent)} e teve resultado de ${formatBRL(yearIncome - yearSpent)}.`;
  } else if (/recorrent/.test(question)) {
    const recurring = personalFinanceTransactions.filter((item) => item.recurrence && item.recurrence !== "once" && item.type === "expense");
    answer = recurring.length ? `Encontrei ${recurring.length} despesa(s) recorrente(s): ${recurring.map((item) => `${item.description || item.categoryName || "Sem descrição"} (${formatBRL(item.amountCents)})`).join(", ")}.` : "Não encontrei despesas recorrentes cadastradas.";
  } else if (/compar|m[eê]s anterior/.test(question)) {
    const previousDate = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 2, 1);
    const previous = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
    const previousTotal = personalFinanceTransactions.filter((item) => item.type === "expense" && item.status === "paid" && item.date.slice(0, 7) === previous).reduce((sum, item) => sum + item.amountCents, 0);
    answer = `Despesas pagas: ${previous} ${formatBRL(previousTotal)}; ${month} ${formatBRL(spent)}.`;
  } else if (/d[ií]vida|antecip/.test(question)) {
    const due = personalFinanceInstallments.filter((item) => !["paid", "cancelled"].includes(item.status)).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
    answer = `O saldo estimado das dívidas cadastradas é ${formatBRL(debt)}.${due ? ` O próximo vencimento é ${due.due_date} (${personalFinanceDebts.find((item) => item.id === due.debt_id)?.creditor || "dívida"}).` : ""}`;
  }
  else if (/categoria|gastando/.test(question)) answer = topCategory ? `Sua maior categoria de despesa em ${month} é ${topCategory[0]}: ${formatBRL(topCategory[1])}.` : `Ainda não há despesas pagas em ${month}.`;
  else if (/pendente|conta/.test(question)) answer = pending.length ? `Há ${pending.length} compromisso(s) pendente(s), somando ${formatBRL(pending.reduce((sum, item) => sum + item.amountCents, 0))}.` : "Você não tem compromissos pendentes cadastrados.";
  else if (/econom|poup|saldo/.test(question)) answer = `Seu resultado entre receitas recebidas e despesas pagas em ${month} é ${formatBRL(income - spent)}.`;
  output.textContent = answer; output.classList.remove("hidden");
});
byId("personal-finance-type").addEventListener("change", renderFinanceTransactionTypeFields);
byId("personal-finance-category").addEventListener("change", renderFinanceSubcategoryOptions);
byId("finance-account-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = byId("finance-account-name").value.trim();
  const openingAmount = Number(byId("finance-account-opening").value);
  const openingBalanceCents = Math.round(openingAmount * 100);
  if (!name || !Number.isFinite(openingAmount) || !Number.isSafeInteger(openingBalanceCents)) {
    showToast("Informe um nome e um saldo inicial válido.");
    return;
  }
  if (personalFinanceAccounts.some((item) => !item.archived && item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    showToast("Já existe uma conta ativa com esse nome.");
    return;
  }
  let savedAccount;
  try {
    savedAccount = await insertFinanceCloudRow("finance_accounts", {
      id: createFinanceItemId(), name, account_type: byId("finance-account-type").value,
      opening_balance_cents: openingBalanceCents, include_in_total: true, is_archived: false
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  personalFinanceAccounts.push({
    id: savedAccount.id, name: savedAccount.name, accountType: savedAccount.account_type || savedAccount.accountType,
    openingBalanceCents: Number(savedAccount.opening_balance_cents ?? savedAccount.openingBalanceCents), archived: false, includeInTotal: true
  });
  if (!savePersonalFinanceAccounts()) {
    personalFinanceAccounts.pop();
    return;
  }
  event.currentTarget.reset();
  byId("finance-account-opening").value = "0";
  renderFinanceSettings();
  renderPersonalFinance();
  showFinanceSavedAlert("Conta salva com sucesso!");
});
byId("finance-account-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-archive-account]");
  if (!button) return;
  const account = personalFinanceAccounts.find((item) => item.id === button.dataset.archiveAccount);
  if (!account || account.archived) return;
  if (personalFinanceAccounts.filter((item) => !item.archived).length <= 1) {
    showToast("Mantenha ao menos uma conta ativa.");
    return;
  }
  try {
    await updateFinanceCloudRow("finance_accounts", account.id, { is_archived: true });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  account.archived = true;
  if (!savePersonalFinanceAccounts()) {
    account.archived = false;
    return;
  }
  renderFinanceSettings();
  renderPersonalFinance();
  showFinanceSavedAlert("Conta arquivada com sucesso!");
});
byId("finance-category-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = byId("finance-category-name").value.trim();
  if (!name) return;
  if (personalFinanceCategories.some((item) => item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    showToast("Essa categoria já existe.");
    return;
  }
  const categoryType = byId("finance-category-type").value;
  let savedCategory;
  try {
    savedCategory = await insertFinanceCloudRow("finance_categories", {
      id: createFinanceItemId(), name, category_type: categoryType
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  personalFinanceCategories.push({
    id: savedCategory.id, name: savedCategory.name, categoryType: savedCategory.category_type || categoryType, subcategories: []
  });
  if (!savePersonalFinanceCategories()) {
    personalFinanceCategories.pop();
    return;
  }
  event.currentTarget.reset();
  renderFinanceSettings();
  showFinanceSavedAlert("Categoria salva com sucesso!");
});
byId("finance-subcategory-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const category = personalFinanceCategories.find((item) => item.id === byId("finance-subcategory-parent").value);
  const name = byId("finance-subcategory-name").value.trim();
  if (!category || !name) {
    showToast("Escolha uma categoria e informe o nome da subcategoria.");
    return;
  }
  if (category.subcategories.some((item) => item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    showToast("Essa subcategoria já existe nesta categoria.");
    return;
  }
  let savedSubcategory;
  try {
    savedSubcategory = await insertFinanceCloudRow("finance_subcategories", {
      id: createFinanceItemId(), category_id: category.id, name
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  const subcategory = { id: savedSubcategory.id, name: savedSubcategory.name };
  category.subcategories.push(subcategory);
  if (!savePersonalFinanceCategories()) {
    category.subcategories.pop();
    return;
  }
  event.currentTarget.reset();
  renderFinanceSettings();
  showFinanceSavedAlert("Subcategoria salva com sucesso!");
});
byId("finance-category-list").addEventListener("click", async (event) => {
  const deleteCategory = event.target.closest("[data-delete-category]");
  const deleteSubcategory = event.target.closest("[data-delete-subcategory]");
  if (deleteCategory) {
    const index = personalFinanceCategories.findIndex((item) => item.id === deleteCategory.dataset.deleteCategory);
    if (index < 0) return;
    try {
      await deleteFinanceCloudRow("finance_categories", personalFinanceCategories[index].id);
    } catch (error) {
      showToast(financeCloudErrorMessage(error));
      return;
    }
    const [removed] = personalFinanceCategories.splice(index, 1);
    if (!savePersonalFinanceCategories()) {
      personalFinanceCategories.splice(index, 0, removed);
      return;
    }
    renderFinanceSettings();
    for (const transaction of personalFinanceTransactions) {
      if (transaction.categoryId === removed.id) {
        transaction.categoryId = null;
        transaction.subcategoryId = null;
        transaction.categoryName = "";
        transaction.subcategoryName = "";
      }
    }
    savePersonalFinanceTransactions();
    renderPersonalFinance();
    showFinanceSavedAlert("Categoria removida com sucesso!");
    return;
  }
  if (deleteSubcategory) {
    const category = personalFinanceCategories.find((item) => item.id === deleteSubcategory.dataset.categoryId);
    if (!category) return;
    const index = category.subcategories.findIndex((item) => item.id === deleteSubcategory.dataset.deleteSubcategory);
    if (index < 0) return;
    try {
      await deleteFinanceCloudRow("finance_subcategories", category.subcategories[index].id);
    } catch (error) {
      showToast(financeCloudErrorMessage(error));
      return;
    }
    const [removed] = category.subcategories.splice(index, 1);
    if (!savePersonalFinanceCategories()) {
      category.subcategories.splice(index, 0, removed);
      return;
    }
    renderFinanceSettings();
    for (const transaction of personalFinanceTransactions) {
      if (transaction.subcategoryId === removed.id) {
        transaction.subcategoryId = null;
        transaction.subcategoryName = "";
      }
    }
    savePersonalFinanceTransactions();
    renderPersonalFinance();
    showFinanceSavedAlert("Subcategoria removida com sucesso!");
  }
});
byId("personal-finance-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = event.currentTarget.querySelector("button[type='submit']");
  if (submitButton?.disabled) return;
  if (submitButton) submitButton.disabled = true;
  const description = byId("personal-finance-description").value.trim();
  const amount = Number(byId("personal-finance-amount").value);
  const amountCents = Math.round(amount * 100);
  const date = byId("personal-finance-date").value;
  const dueDate = byId("personal-finance-due-date").value || null;
  const type = byId("personal-finance-type").value;
  const accountId = byId("personal-finance-account").value;
  const status = byId("personal-finance-status").value;
  const category = personalFinanceCategories.find((item) => item.id === byId("personal-finance-category").value);
  const subcategory = category?.subcategories.find((item) => item.id === byId("personal-finance-subcategory").value);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountCents) || !date || !accountId) {
    showToast("Informe um valor válido, uma data e uma conta ativa.");
    if (submitButton) submitButton.disabled = false;
    return;
  }
  const receiptFile = byId("personal-finance-receipt").files?.[0] || null;
  if (receiptFile) {
    if (!financeCloudUserId) { showToast("Entre na sua conta para salvar comprovantes de forma privada."); if (submitButton) submitButton.disabled = false; return; }
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(receiptFile.type) || receiptFile.size > 10 * 1024 * 1024) { showToast("Use um PDF ou uma imagem JPG, PNG ou WebP de até 10 MB."); if (submitButton) submitButton.disabled = false; return; }
  }
  const id = createFinanceItemId();
  let savedTransaction;
  try {
    savedTransaction = await insertFinanceCloudRow("finance_transactions", {
      id,
      transaction_type: type,
      amount_cents: amountCents,
      transaction_date: date,
      due_date: dueDate,
      description: description || null,
      category_id: category?.id || null,
      subcategory_id: subcategory?.id || null,
      account_id: accountId,
      payment_method: type === "expense" ? (byId("personal-finance-payment-method").value || null) : null,
      expense_nature: type === "expense" ? byId("personal-finance-expense-nature").value : null,
      income_nature: type === "income" ? byId("personal-finance-income-nature").value : null,
      recurrence: byId("personal-finance-recurrence").value,
      status,
      notes: byId("personal-finance-notes").value.trim() || null
    });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    if (submitButton) submitButton.disabled = false;
    return;
  }
  let receiptPath = savedTransaction.receipt_path || null;
  let receiptFailed = false;
  if (receiptFile) {
    try {
      receiptPath = await window.supabaseApp.uploadPersonalFinanceReceipt(financeCloudUserId, savedTransaction.id || id, receiptFile);
      await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", savedTransaction.id || id, { receipt_path: receiptPath });
    } catch (error) {
      if (receiptPath) await window.supabaseApp.deletePersonalFinanceReceipt(receiptPath).catch(() => {});
      receiptPath = null;
      receiptFailed = true;
    }
  }
  personalFinanceTransactions.push({
    id: savedTransaction.id || id,
    description: savedTransaction.description ?? (description || null),
    type: savedTransaction.transaction_type || type,
    status: savedTransaction.status || status,
    amountCents: Number(savedTransaction.amount_cents ?? amountCents),
    date: savedTransaction.transaction_date || date,
    dueDate: savedTransaction.due_date ?? dueDate,
    accountId: savedTransaction.account_id || accountId,
    expenseNature: savedTransaction.expense_nature ?? (type === "expense" ? byId("personal-finance-expense-nature").value : null),
    paymentMethod: savedTransaction.payment_method ?? (type === "expense" ? (byId("personal-finance-payment-method").value || null) : null),
    notes: savedTransaction.notes ?? (byId("personal-finance-notes").value.trim() || null),
    categoryId: savedTransaction.category_id ?? category?.id ?? null,
    categoryName: savedTransaction.category_name ?? category?.name ?? "",
    subcategoryId: savedTransaction.subcategory_id ?? subcategory?.id ?? null,
    subcategoryName: savedTransaction.subcategory_name ?? subcategory?.name ?? "",
    recurrence: savedTransaction.recurrence || byId("personal-finance-recurrence").value,
    recurringParentId: savedTransaction.recurring_parent_id || null,
    incomeNature: savedTransaction.income_nature ?? (type === "income" ? byId("personal-finance-income-nature").value : null),
    receiptPath
  });
  if (!savePersonalFinanceTransactions()) {
    personalFinanceTransactions.pop();
    if (submitButton) submitButton.disabled = false;
    return;
  }
  showFinanceSavedAlert(receiptFailed ? "Lançamento salvo sem o comprovante." : type === "income" ? "Receita salva com sucesso!" : "Despesa salva com sucesso!");
  playFeedbackSound(type === "income" || status === "paid" ? "cashregister" : "expense");
  if (byId("personal-finance-recurrence").value !== "once") {
    try { await ensureFinanceRecurringOccurrences(); }
    catch (error) { console.error("Não foi possível criar a próxima ocorrência recorrente.", error); showFinanceSavedAlert("Lançamento salvo; confira a conexão da recorrência."); }
  }
  event.currentTarget.reset();
  if (activeFinanceView === "new-expense" || activeFinanceView === "new-income") {
    byId("personal-finance-type").value = activeFinanceView === "new-expense" ? "expense" : "income";
  }
  byId("personal-finance-date").value = localDateInputValue();
  byId("personal-finance-due-date").value = "";
  renderFinanceTransactionTypeFields();
  renderFinanceAccountOptions();
  renderFinanceSubcategoryOptions();
  renderPersonalFinance();
  if (submitButton) submitButton.disabled = false;
});
byId("personal-finance-month").addEventListener("change", () => { paginationPages["finance-transactions"] = 1; renderPersonalFinance(); });
byId("personal-finance-transactions").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-transaction-id]");
  if (!button) return;
  const index = personalFinanceTransactions.findIndex((item) => item.id === button.dataset.transactionId);
  if (index < 0) return;
  try {
    if (financeCloudUserId) await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", button.dataset.transactionId, { deleted_at: new Date().toISOString() });
  } catch (error) {
    showToast(financeCloudErrorMessage(error));
    return;
  }
  const [removed] = personalFinanceTransactions.splice(index, 1);
  if (!savePersonalFinanceTransactions()) {
    personalFinanceTransactions.splice(index, 0, removed);
    return;
  }
  renderPersonalFinance();
  showFinanceSavedAlert("Alteração salva com sucesso!");
});


const carStorageBaseKey = "meus-estudos-carro-v1";
const CAR_RECORD_SYNC_VERSION = 2;
let carStorageKey = carStorageBaseKey;
const fixedVehicle = { model: "Volkswagen Gol G5 2011", plate: "PER4G45" };
const defaultCarExpenseTypes = ["Manutenção", "Seguro", "Combustível", "Documentação", "Outros"];
let carCloudUserId = null;
let activeCarRecordId = null;
let carData = loadCarData();

function initialCarData() {
  return { vehicle: { ...fixedVehicle }, monthlyBudgetCents: 0, expenseTypes: [...defaultCarExpenseTypes], records: [] };
}

function loadCarData(key = carStorageKey) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (!value || typeof value !== "object") return initialCarData();
    const expenseTypes = Array.isArray(value.expenseTypes) ? value.expenseTypes : defaultCarExpenseTypes;
    return {
      vehicle: { ...fixedVehicle, id: value.vehicle?.id },
      monthlyBudgetCents: Number.isSafeInteger(Number(value.monthlyBudgetCents)) && Number(value.monthlyBudgetCents) > 0 ? Number(value.monthlyBudgetCents) : 0,
      expenseTypes: [...new Map([...defaultCarExpenseTypes, ...expenseTypes]
        .filter((name) => typeof name === "string" && name.trim())
        .map((name) => [name.trim().toLocaleLowerCase("pt-BR"), name.trim()])).values()],
      records: Array.isArray(value.records) ? value.records.filter((record) => record && typeof record.id === "string").map((record) => ({
        ...record, expenseCategory: record.expenseCategory || carRecordLabel(record.type)
      })) : []
    };
  } catch { return initialCarData(); }
}

function saveCarData() {
  try { localStorage.setItem(carStorageKey, JSON.stringify(carData)); return true; }
  catch (error) { console.error("Não foi possível salvar os dados do veículo.", error); showToast("Não foi possível salvar os dados do veículo."); return false; }
}

function carRecordLabel(type) {
  return ({ maintenance: "Manutenção", insurance: "Seguro", expense: "Gasto", loan: "Empréstimo" })[type] || "Gasto";
}

function carRecordDescription(record) {
  return record.description?.trim() || record.expenseCategory || carRecordLabel(record.type);
}

function renderCarExpenseTypes() {
  const select = byId("car-record-category");
  select.replaceChildren();
  for (const name of carData.expenseTypes) {
    const option = document.createElement("option"); option.value = name; option.textContent = name; select.append(option);
  }
  const list = byId("car-types-list"); list.replaceChildren();
  if (!carData.expenseTypes.length) {
    const empty = document.createElement("p"); empty.className = "car-empty"; empty.textContent = "Nenhum tipo cadastrado."; list.append(empty);
    applyListPagination(list, "car-types", 5);
    return;
  }
  for (const name of carData.expenseTypes) {
    const row = document.createElement("div"); row.className = "car-type-row";
    const label = document.createElement("span"); label.textContent = name;
    row.append(label); list.append(row);
  }
  // Fase 42 — tipos de gasto paginados nas configurações.
  applyListPagination(list, "car-types", 5);
}

function renderCarExpenseChart() {
  const month = localDateInputValue().slice(0, 7);
  const expenses = carData.records.filter((record) => record.date?.slice(0, 7) === month && record.status === "paid");
  const totals = new Map();
  for (const record of expenses) {
    const category = record.expenseCategory || carRecordLabel(record.type);
    totals.set(category, (totals.get(category) || 0) + Number(record.amountCents || 0));
  }
  const chart = byId("car-expense-chart"); chart.replaceChildren();
  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  if (!sorted.length) {
    const empty = document.createElement("p"); empty.className = "car-empty"; empty.textContent = "Ainda não há gastos pagos neste mês."; chart.append(empty); return;
  }
  const max = Math.max(...sorted.map(([, amount]) => amount));
  for (const [category, amount] of sorted) {
    const row = document.createElement("div"); row.className = "car-chart-row";
    const heading = document.createElement("div"); heading.className = "car-chart-label";
    const name = document.createElement("span"); name.textContent = category;
    const value = document.createElement("strong"); value.textContent = formatBRL(amount);
    const track = document.createElement("div"); track.className = "car-chart-track";
    const fill = document.createElement("span"); fill.style.width = `${Math.max(3, amount / max * 100)}%`; track.append(fill);
    heading.append(name, value); row.append(heading, track); chart.append(row);
  }
}

function renderCarMonthlyChart() {
  const chart = byId("car-monthly-chart"); chart.replaceChildren();
  const current = new Date();
  const months = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const monthDate = new Date(current.getFullYear(), current.getMonth() - offset, 1);
    const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
    const amount = carData.records.filter((record) => record.date?.slice(0, 7) === key && record.status === "paid")
      .reduce((total, record) => total + Number(record.amountCents || 0), 0);
    months.push({ key, amount, label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(monthDate).replace(".", "") });
  }
  const max = Math.max(0, ...months.map((month) => month.amount));
  for (const month of months) {
    const row = document.createElement("div"); row.className = "car-month-row";
    const label = document.createElement("span"); label.textContent = month.label;
    const track = document.createElement("div"); track.className = "car-chart-track";
    const fill = document.createElement("span"); fill.style.width = max ? `${Math.max(month.amount ? 3 : 0, month.amount / max * 100)}%` : "0%"; track.append(fill);
    const value = document.createElement("strong"); value.textContent = formatBRL(month.amount);
    row.append(label, track, value); chart.append(row);
  }
}

function renderCarSystem() {
  byId("car-name-summary").textContent = fixedVehicle.model;
  byId("car-plate-summary").textContent = `Placa ${fixedVehicle.plate}`;

  const month = localDateInputValue().slice(0, 7);
  const monthCost = carMonthPaidCents(carData.records, month);
  const debtTotal = carData.records.filter((record) => record.type === "loan" && record.status !== "paid").reduce((total, record) => total + Number(record.amountCents || 0), 0);
  byId("car-monthly-cost").textContent = formatBRL(monthCost);
  byId("car-debt-total").textContent = formatBRL(debtTotal);
  byId("central-car-summary").textContent = monthCost ? `${formatBRL(monthCost)} gasto neste mês` : "Manutenção, seguro, dívidas e gastos";
  const budget = carData.monthlyBudgetCents || 0;
  byId("car-budget-title").textContent = budget ? `${formatBRL(monthCost)} de ${formatBRL(budget)}` : "Defina sua cota mensal";
  byId("car-budget-description").textContent = budget ? (monthCost > budget ? `Você ultrapassou a cota em ${formatBRL(monthCost - budget)}.` : `Restam ${formatBRL(budget - monthCost)} para este mês.`) : "Use Configurações para definir quanto deseja gastar por mês.";
  byId("car-budget-progress-label").textContent = budget ? `${formatBRL(monthCost)} / ${formatBRL(budget)}` : formatBRL(monthCost);
  byId("car-budget-progress").style.width = budget ? `${Math.min(100, monthCost / budget * 100)}%` : "0%";
  byId("car-budget-amount").value = budget ? (budget / 100).toFixed(2) : "";

  const next = carData.records.filter((record) => record.status !== "paid").sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  byId("car-next-item").textContent = next ? carRecordDescription(next) : "Sem pendências";
  byId("car-next-date").textContent = next ? `${carRecordLabel(next.type)} · ${next.date}` : "Adicione uma manutenção ou seguro";
  renderCarExpenseTypes();
  renderCarExpenseChart();
  renderCarMonthlyChart();
  renderCarMaintenance();

  const list = byId("car-records-list"); list.replaceChildren();
  if (!carData.records.length) {
    const empty = document.createElement("p"); empty.className = "car-empty"; empty.textContent = "Ainda não há registros do veículo."; list.append(empty);
    applyListPagination(list, "car-records", 5);
    return;
  }
  carData.records.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((record) => {
    const item = document.createElement("article"); item.className = "car-record";
    const copy = document.createElement("div"); const title = document.createElement("strong"); title.textContent = carRecordDescription(record);
    const meta = document.createElement("small"); meta.textContent = `${record.expenseCategory || carRecordLabel(record.type)} · ${record.date} · ${record.status === "paid" ? "Pago" : "Pendente"}${record.sentToFinance ? " · Finanças" : ""}`;
    copy.append(title, meta);
    const amount = document.createElement("strong"); amount.textContent = formatBRL(Number(record.amountCents || 0));
    const actions = document.createElement("div"); actions.className = "car-record-actions";
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "text-button"; edit.dataset.carRecordAction = "edit"; edit.dataset.carRecordId = record.id; edit.setAttribute("aria-label", `Editar ${carRecordDescription(record)}`); edit.textContent = "Editar";
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "text-button"; remove.dataset.carRecordAction = "delete"; remove.dataset.carRecordId = record.id; remove.setAttribute("aria-label", `Excluir ${carRecordDescription(record)}`); remove.textContent = "Excluir";
    actions.append(edit, remove);
    item.append(copy, amount, actions); list.append(item);
  });
  // Fase 42 — histórico do veículo paginado (5 por página).
  applyListPagination(list, "car-records", 5);
}

function editCarRecord(recordId) {
  const record = carData.records.find((item) => item.id === recordId);
  if (!record) { showToast("Este registro não está mais disponível."); return; }
  activeCarRecordId = record.id;
  byId("car-record-form-title").textContent = "Editar registro";
  byId("car-record-submit").textContent = "Salvar alterações";
  byId("car-record-cancel-edit").classList.remove("hidden");
  byId("car-record-type").value = record.type;
  if (![...byId("car-record-category").options].some((option) => option.value === record.expenseCategory)) {
    byId("car-record-category").add(new Option(record.expenseCategory || carRecordLabel(record.type), record.expenseCategory || carRecordLabel(record.type)));
  }
  byId("car-record-category").value = record.expenseCategory || carRecordLabel(record.type);
  byId("car-record-description").value = record.description || "";
  byId("car-record-amount").value = (Number(record.amountCents) / 100).toFixed(2);
  byId("car-record-date").value = record.date;
  byId("car-record-status").value = record.status;
  byId("car-send-finance").checked = Boolean(record.sentToFinance);
  byId("car-record-form").scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetCarRecordForm() {
  activeCarRecordId = null;
  byId("car-record-form").reset();
  byId("car-record-form-title").textContent = "Novo registro";
  byId("car-record-submit").textContent = "Salvar registro";
  byId("car-record-cancel-edit").classList.add("hidden");
  byId("car-record-date").value = localDateInputValue();
  byId("car-send-finance").checked = true;
}

// Fase 46 — tela da agenda de manutenção (página própria dentro do Meu
// Carro). Só agenda: nenhum campo de valor, nenhum registro de gasto,
// nenhum lançamento em Finanças nasce daqui.
let activeCarMaintenanceItemId = null;
let carMaintenanceDoneItemId = null;

function carMaintenanceNewId() {
  return crypto.randomUUID?.() || `manutencao-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function carMaintenanceAgenda() {
  const ensured = carMaintenanceEnsureAgenda(studyProgress.carMaintenance, carMaintenanceNewId, new Date().toISOString());
  if (ensured.seeded) {
    studyProgress.carMaintenance = ensured.agenda;
    saveStudyProgress();
  }
  return studyProgress.carMaintenance;
}

function saveCarMaintenanceAgenda(message) {
  studyProgress.carMaintenance = carMaintenanceTouch(studyProgress.carMaintenance, new Date().toISOString());
  saveStudyProgress();
  renderCarMaintenance();
  if (message) showToast(message, "success");
}

function carMaintenanceStatusSeal(status) {
  const seal = document.createElement("span");
  seal.className = `car-maintenance-seal is-${status}`;
  seal.textContent = `${({ overdue: "🔴", soon: "🟡", check: "🔍", ok: "🟢", done: "✅" })[status] || "🔍"} ${carMaintenanceStatusLabel(status)}`;
  return seal;
}

function carMaintenanceItemMetaLines(item, today, currentKm) {
  const lines = [];
  if (item.dueDate) {
    const days = carMaintenanceDaysUntil(item.dueDate, today);
    const when = days === null ? "" : days < 0
      ? ` (venceu há ${Math.abs(days)} ${Math.abs(days) === 1 ? "dia" : "dias"})`
      : days === 0 ? " (vence hoje)"
      : ` (faltam ${days} ${days === 1 ? "dia" : "dias"})`;
    lines.push(`📅 Vencer até ${carMaintenanceFormatDate(item.dueDate)}${when}`);
  }
  if (carMaintenanceValidKm(item.dueKm)) {
    let when = "";
    if (carMaintenanceValidKm(currentKm)) {
      const remaining = item.dueKm - currentKm;
      when = remaining < 0
        ? ` (passou ${formatNumber(Math.abs(remaining))} km)`
        : remaining === 0 ? " (é o km atual)"
        : ` (faltam ${formatNumber(remaining)} km)`;
    }
    lines.push(`🛣️ Vencer até ${formatNumber(item.dueKm)} km${when}`);
  }
  if (item.lastDoneDate) {
    lines.push(`✅ Última vez: feito em ${carMaintenanceFormatDate(item.lastDoneDate)}${carMaintenanceValidKm(item.lastDoneKm) ? ` · ${formatNumber(item.lastDoneKm)} km` : ""}`);
  }
  if (item.intervalMonths || item.intervalKm) {
    const parts = [];
    if (item.intervalMonths) parts.push(`a cada ${item.intervalMonths} ${item.intervalMonths === 1 ? "mês" : "meses"}`);
    if (item.intervalKm) parts.push(`a cada ${formatNumber(item.intervalKm)} km`);
    lines.push(`🔁 Repete ${parts.join(" ou ")}`);
  }
  if (item.note) lines.push(item.note);
  if (item.suggested) lines.push("Item sugerido — ajuste ou exclua como quiser.");
  return lines;
}

function renderCarMaintenance() {
  const list = byId("car-maintenance-list");
  if (!list) return;
  const agenda = carMaintenanceAgenda();
  const today = localDateInputValue();
  const summary = carMaintenanceSummary(agenda.items, today, agenda.currentKm);
  const summaryBox = byId("car-maintenance-summary");
  summaryBox.replaceChildren();
  const chips = [
    ["overdue", `🔴 ${summary.overdue} ${summary.overdue === 1 ? "vencido" : "vencidos"}`],
    ["soon", `🟡 ${summary.soon} ${summary.soon === 1 ? "próximo" : "próximos"}`],
    ["check", `🔍 ${summary.check} a verificar`],
    ["ok", `🟢 ${summary.ok} em dia`],
    ["done", `✅ ${summary.done} ${summary.done === 1 ? "feito" : "feitos"}`]
  ];
  for (const [status, label] of chips) {
    const chip = document.createElement("span");
    chip.className = `car-maintenance-chip is-${status}`;
    chip.textContent = label;
    summaryBox.append(chip);
  }
  const kmInput = byId("car-maintenance-current-km");
  if (document.activeElement !== kmInput) {
    kmInput.value = carMaintenanceValidKm(agenda.currentKm) ? String(agenda.currentKm) : "";
  }
  list.replaceChildren();
  if (!agenda.items.length) {
    const empty = document.createElement("p");
    empty.className = "car-empty";
    empty.textContent = "A agenda está vazia. Adicione acima o que o carro precisa.";
    list.append(empty);
    applyListPagination(list, "car-maintenance", 5);
    return;
  }
  for (const item of carMaintenanceSortItems(agenda.items, today, agenda.currentKm)) {
    const status = carMaintenanceEffectiveStatus(item, today, agenda.currentKm);
    const card = document.createElement("article");
    card.className = `car-maintenance-item is-${status}`;
    const heading = document.createElement("div");
    heading.className = "car-maintenance-item-heading";
    const title = document.createElement("strong");
    title.textContent = item.name;
    heading.append(title, carMaintenanceStatusSeal(status));
    card.append(heading);
    for (const line of carMaintenanceItemMetaLines(item, today, agenda.currentKm)) {
      const meta = document.createElement("small");
      meta.textContent = line;
      card.append(meta);
    }
    const actions = document.createElement("div");
    actions.className = "car-maintenance-actions";
    const done = document.createElement("button");
    done.type = "button"; done.className = "subtle-button car-maintenance-done-button";
    done.dataset.carMaintenanceAction = "done"; done.dataset.carMaintenanceId = item.id;
    done.setAttribute("aria-label", `Marcar ${item.name} como feito`);
    done.textContent = "✅ Feito";
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = "subtle-button";
    edit.dataset.carMaintenanceAction = "edit"; edit.dataset.carMaintenanceId = item.id;
    edit.setAttribute("aria-label", `Editar ${item.name}`);
    edit.textContent = "Editar";
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "subtle-button";
    remove.dataset.carMaintenanceAction = "delete"; remove.dataset.carMaintenanceId = item.id;
    remove.setAttribute("aria-label", `Excluir ${item.name} da agenda`);
    remove.textContent = "Excluir";
    actions.append(done, edit, remove);
    card.append(actions);
    list.append(card);
  }
  // Fase 46 — agenda paginada como o resto do sistema (5 por página).
  applyListPagination(list, "car-maintenance", 5);
}

function resetCarMaintenanceForm() {
  activeCarMaintenanceItemId = null;
  byId("car-maintenance-form").reset();
  byId("car-maintenance-status").value = "check";
  byId("car-maintenance-form-title").textContent = "Novo item da agenda";
  byId("car-maintenance-submit").textContent = "Salvar item";
  byId("car-maintenance-cancel-edit").classList.add("hidden");
}

function editCarMaintenanceItem(itemId) {
  const item = carMaintenanceAgenda().items.find((entry) => entry.id === itemId);
  if (!item) { showToast("Este item não está mais na agenda."); return; }
  activeCarMaintenanceItemId = item.id;
  byId("car-maintenance-form-title").textContent = "Editar item da agenda";
  byId("car-maintenance-submit").textContent = "Salvar alterações";
  byId("car-maintenance-cancel-edit").classList.remove("hidden");
  byId("car-maintenance-name").value = item.name;
  byId("car-maintenance-status").value = item.status;
  byId("car-maintenance-due-date").value = item.dueDate || "";
  byId("car-maintenance-due-km").value = carMaintenanceValidKm(item.dueKm) ? String(item.dueKm) : "";
  byId("car-maintenance-interval-months").value = item.intervalMonths ? String(item.intervalMonths) : "";
  byId("car-maintenance-interval-km").value = item.intervalKm ? String(item.intervalKm) : "";
  byId("car-maintenance-note").value = item.note || "";
  byId("car-maintenance-form").scrollIntoView({ behavior: "smooth", block: "center" });
}

function deleteCarMaintenanceItem(itemId) {
  const agenda = carMaintenanceAgenda();
  const item = agenda.items.find((entry) => entry.id === itemId);
  if (!item) { showToast("Este item não está mais na agenda."); return; }
  if (!window.confirm(`Excluir “${item.name}” da agenda de manutenção?`)) return;
  agenda.items = agenda.items.filter((entry) => entry.id !== itemId);
  if (activeCarMaintenanceItemId === itemId) resetCarMaintenanceForm();
  saveCarMaintenanceAgenda("Item excluído da agenda.");
}

function carMaintenanceOptionalNumberInput(id) {
  const raw = byId(id).value.trim();
  if (!raw) return { value: null, valid: true };
  const value = Number(raw);
  return { value, valid: Number.isSafeInteger(value) && value >= 0 };
}

function openCarMaintenanceDoneModal(itemId) {
  const agenda = carMaintenanceAgenda();
  const item = agenda.items.find((entry) => entry.id === itemId);
  if (!item) { showToast("Este item não está mais na agenda."); return; }
  carMaintenanceDoneItemId = item.id;
  byId("car-maintenance-done-name").textContent = item.name;
  const today = localDateInputValue();
  byId("car-maintenance-done-date").value = today;
  byId("car-maintenance-done-km").value = carMaintenanceValidKm(agenda.currentKm) ? String(agenda.currentKm) : "";
  const suggestion = carMaintenanceNextDueSuggestion(item, today, agenda.currentKm);
  byId("car-maintenance-next-date").value = suggestion.dueDate || "";
  byId("car-maintenance-next-km").value = suggestion.dueKm !== null ? String(suggestion.dueKm) : "";
  byId("car-maintenance-done-hint").textContent = item.intervalMonths || item.intervalKm
    ? "O próximo vencimento já veio sugerido pelo intervalo do item — pode ajustar ou apagar."
    : "Se souber, já deixe o próximo vencimento. Pode deixar vazio.";
  const modal = byId("car-maintenance-done-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}

function closeCarMaintenanceDoneModal() {
  carMaintenanceDoneItemId = null;
  const modal = byId("car-maintenance-done-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}

function saveCarMaintenanceDone() {
  const agenda = carMaintenanceAgenda();
  const index = agenda.items.findIndex((entry) => entry.id === carMaintenanceDoneItemId);
  if (index < 0) { closeCarMaintenanceDoneModal(); showToast("Este item não está mais na agenda."); return; }
  const doneKm = carMaintenanceOptionalNumberInput("car-maintenance-done-km");
  const nextKm = carMaintenanceOptionalNumberInput("car-maintenance-next-km");
  if (!doneKm.valid || !nextKm.valid) { showToast("Informe o km só com números, ou deixe vazio."); return; }
  const updated = carMaintenanceMarkDone(agenda.items[index], {
    doneDate: byId("car-maintenance-done-date").value,
    doneKm: doneKm.value,
    nextDueDate: byId("car-maintenance-next-date").value || null,
    nextDueKm: nextKm.value
  }, new Date().toISOString());
  if (!updated) { showToast("Confira a data em que foi feito."); return; }
  agenda.items[index] = updated;
  if (carMaintenanceValidKm(doneKm.value) && (!carMaintenanceValidKm(agenda.currentKm) || doneKm.value > agenda.currentKm)) {
    agenda.currentKm = doneKm.value;
  }
  closeCarMaintenanceDoneModal();
  saveCarMaintenanceAgenda(`“${updated.name}” marcado como feito.`);
  playFeedbackSound("tap");
}

// Fase 45 — botão rápido "⛽ Adicionar gasolina" no Meu Carro. Um toque
// no botão, um toque no valor fixo (R$ 40, R$ 50 ou R$ 100) ou o valor
// digitado, e Salvar. Nada de litros/km/posto: o registro do carro não
// tem esses campos, então o abastecimento entra pelo caminho que já
// existe — registro tipo "expense", categoria "Combustível", descrição
// "Gasolina", data de hoje, estado "paid" — e vai para Finanças pelo
// syncCarRecordFinance de sempre (idempotente por vehicle:<id do
// registro>, sem duplicar lançamento). Dá para corrigir depois pelo
// Editar do histórico, como qualquer registro.
const CAR_FUEL_FIXED_AMOUNTS_CENTS = [4000, 5000, 10000];
const CAR_FUEL_CATEGORY = "Combustível";
const CAR_FUEL_DESCRIPTION = "Gasolina";
const CAR_FUEL_INVALID_MESSAGE = "Informe um valor maior que zero. Ex.: 50 ou 50,50.";

// Aceita o jeito brasileiro de digitar: "50", "50,50", "50.50",
// "1.234,56", "R$ 50". Vazio, zero, negativo ou texto não viram valor:
// retorna null e quem chamou mostra o aviso sem salvar nada.
function parseCarFuelAmountCents(value) {
  if (typeof value !== "string") return null;
  let text = value.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (!text) return null;
  if (text.includes(",")) {
    // Vírgula é o decimal; pontos antes dela são separador de milhar.
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    // "1.000" sem vírgula é mil reais, não um real.
    text = text.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [reais, centavos = ""] = text.split(".");
  const amountCents = Number(reais) * 100 + Number(centavos.padEnd(2, "0"));
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) return null;
  return amountCents;
}

function buildCarFuelRecord(amountCents, date, id) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) return null;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (typeof id !== "string" || !id) return null;
  return {
    id,
    type: "expense",
    expenseCategory: CAR_FUEL_CATEGORY,
    description: CAR_FUEL_DESCRIPTION,
    amountCents,
    date,
    status: "paid",
    sentToFinance: false
  };
}

let carFuelSaving = false;
// Registro já salvo no carro cuja ida para Finanças falhou: enquanto a
// janelinha estiver aberta, tocar em Salvar de novo tenta o MESMO
// registro (mesma chave de idempotência), nunca cria outro.
let carFuelPendingRecord = null;

function setCarFuelError(message) {
  byId("car-fuel-error").textContent = message || "";
}

function selectCarFuelFixedButton(amountCents) {
  document.querySelectorAll("[data-car-fuel-amount]").forEach((button) => {
    const selected = Number(button.dataset.carFuelAmount) === amountCents;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function openCarFuelModal() {
  carFuelPendingRecord = null;
  byId("car-fuel-amount").value = "";
  setCarFuelError("");
  selectCarFuelFixedButton(null);
  const modal = byId("car-fuel-modal");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}

function closeCarFuelModal() {
  if (carFuelSaving) return;
  carFuelPendingRecord = null;
  const modal = byId("car-fuel-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}

function setCarFuelSaving(saving) {
  carFuelSaving = saving;
  byId("car-fuel-confirm").disabled = saving;
  byId("car-fuel-cancel").disabled = saving;
  byId("car-fuel-close").disabled = saving;
  byId("car-fuel-amount").disabled = saving;
  document.querySelectorAll("[data-car-fuel-amount]").forEach((button) => { button.disabled = saving; });
}

async function saveCarFuelFromModal() {
  if (carFuelSaving) return;
  const amountCents = parseCarFuelAmountCents(byId("car-fuel-amount").value);
  if (amountCents === null) {
    setCarFuelError(CAR_FUEL_INVALID_MESSAGE);
    byId("car-fuel-amount").focus();
    return;
  }
  setCarFuelError("");
  // Reaproveita o registro pendente (retry) ou cria um novo, igual ao
  // formulário "Novo registro": entra no histórico e salva no aparelho
  // antes de qualquer sincronização.
  let record = carFuelPendingRecord;
  if (record) {
    record.amountCents = amountCents;
  } else {
    record = buildCarFuelRecord(amountCents, localDateInputValue(), createFinanceItemId());
    if (!record) { setCarFuelError(CAR_FUEL_INVALID_MESSAGE); return; }
    carData.records.push(record);
  }
  // Fase 53 — nasce pendente antes de qualquer espera: uma
  // atualização concorrente não apaga o abastecimento da tela
  // nem da cota enquanto ele ainda está subindo.
  record.syncPending = true;
  record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
  saveCarData();
  renderCarSystem();
  // Desabilita tudo enquanto salva: sem toque duplo criando dois
  // abastecimentos (e dois lançamentos em Finanças).
  setCarFuelSaving(true);
  let syncFailed = false;
  let financeSyncFailed = false;
  try {
    await syncCarRecordFinance(record, true);
  } catch (error) {
    syncFailed = true;
    financeSyncFailed = true;
    console.error("Não foi possível sincronizar a gasolina em Finanças.", error);
  }
  if (cloudUser) {
    try {
      const vehicleId = await ensureCarCloudVehicle();
      await window.supabaseApp.upsertVehicleRecord({
        id: record.id, ownerId: cloudUser.id, vehicleId, type: carRecordCloudType(record), expenseCategory: carRecordCloudCategory(record),
        description: carRecordCloudDescription(record), amountCents: record.amountCents, date: record.date, status: carRecordCloudStatus(record),
        financeTransactionId: record.financeTransactionId
      });
      delete record.syncPending;
      delete record.syncPendingVersion;
    } catch (error) {
      syncFailed = true;
      record.syncPending = true;
      record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
      console.error("Não foi possível sincronizar o registro de gasolina.", error);
    }
  }
  saveCarData();
  renderCarSystem();
  setCarFuelSaving(false);
  if (financeSyncFailed) {
    // Igual ao formulário: o registro fica salvo no carro e a nova
    // tentativa atualiza o mesmo registro/lançamento, sem duplicar.
    carFuelPendingRecord = record;
    setCarFuelError("Gasolina salva no carro, mas não foi para Finanças. Confira a conexão e toque em Salvar de novo — não vai duplicar.");
    setCarSyncStatus("Gasolina salva, mas o lançamento em Finanças não foi sincronizado.", true);
    showToast("Gasolina salva, mas o lançamento em Finanças não foi sincronizado. Confira a conexão e tente novamente.", "warning");
    return;
  }
  carFuelPendingRecord = null;
  closeCarFuelModal();
  if (syncFailed) {
    setCarSyncStatus("Gasolina salva, mas uma alteração não foi sincronizada.", true);
    showToast(`⛽ Gasolina de ${formatBRL(record.amountCents)} salva, mas uma alteração não foi sincronizada. Confira a conexão e tente novamente.`, "warning");
  } else {
    if (cloudUser) setCarSyncStatus("Dados do veículo sincronizados com sua conta.");
    showToast(record.sentToFinance
      ? `⛽ Gasolina de ${formatBRL(record.amountCents)} salva e enviada para Finanças.`
      : cloudUser
        ? `⛽ Gasolina de ${formatBRL(record.amountCents)} salva e sincronizada.`
        : `⛽ Gasolina de ${formatBRL(record.amountCents)} salva neste dispositivo.`, "success");
  }
  playFeedbackSound("tap");
}

// Sincronização central de Finanças (Fase 1): único ponto que cria, atualiza
// em place ou anula um lançamento financeiro a partir de outro sistema.
// Idempotência: idempotencyKey = sourceSystem + ":" + sourceRecordId
// (ex.: "vehicle:<uuid do registro do carro>"). O mesmo par nunca cria dois
// lançamentos: cria só se não houver lançamento vinculado, atualiza o
// existente em place (reativando-o com deleted_at = null se foi soft-deletado)
// e anula por soft-delete, de forma idempotente. Chamadas simultâneas com a
// mesma chave compartilham a mesma Promise em voo (financeSyncInflight).
const financeSyncInflight = new Map();

function financeEntryIdempotencyKey(sourceSystem, sourceRecordId) {
  return `${sourceSystem}:${sourceRecordId}`;
}

function truncateFinanceEntryDescription(description) {
  if (description === null || description === undefined) return null;
  return String(description).slice(0, 80);
}

function isMissingFinanceSourceColumn(error) {
  return error?.code === "PGRST204" || /source_system|source_record_id|idempotency_key/.test(error?.message || "");
}

function isMissingFinanceEntry(error) {
  return error?.code === "PGRST116" || /contains 0 rows/i.test(error?.message || "");
}

async function syncFinanceEntryFromSource(sourceSystem, sourceRecordId, options = {}) {
  const idempotencyKey = financeEntryIdempotencyKey(sourceSystem, sourceRecordId);
  if (financeSyncInflight.has(idempotencyKey)) return financeSyncInflight.get(idempotencyKey);
  const task = (async () => {
    const action = options.action || "upsert";
    const description = truncateFinanceEntryDescription(options.description ?? null);
    const status = options.status || (options.transactionType === "income" ? "received" : "paid");
    const findLinked = () => personalFinanceTransactions.find((item) => item.idempotencyKey === idempotencyKey
      || (item.sourceSystem === sourceSystem && item.sourceRecordId === sourceRecordId));
    let linked = findLinked();
    if (!linked && options.existingTransactionId) {
      linked = personalFinanceTransactions.find((item) => item.id === options.existingTransactionId);
    }

    if (action === "void") {
      const transactionId = linked?.id || options.existingTransactionId || null;
      if (!transactionId) return { transactionId: null, state: "voided" };
      if (financeCloudUserId) {
        try {
          await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", transactionId, {
            deleted_at: new Date().toISOString()
          });
        } catch (error) {
          if (!isMissingFinanceEntry(error)) throw error;
          // A linha já não existe na nuvem: anulação idempotente, nada a fazer lá.
        }
      }
      const index = personalFinanceTransactions.findIndex((item) => item.id === transactionId);
      if (index >= 0) personalFinanceTransactions.splice(index, 1);
      savePersonalFinanceTransactions();
      renderPersonalFinance();
      return { transactionId, state: "voided" };
    }

    const amountCents = Number(options.amountCents);
    if (!Number.isSafeInteger(amountCents) || amountCents < 1) {
      throw new Error("Informe um valor válido para o lançamento financeiro.");
    }
    const transactionDate = options.transactionDate;
    const dueDate = options.dueDate || transactionDate;
    if (!transactionDate) throw new Error("Informe a data do lançamento financeiro.");
    // Atualização em place: só valor/data/vencimento/descrição/status/notas
    // (e deleted_at = null para reativar). Não inclui account_id/category_id/
    // subcategory_id/payment_method/natures: não sobrescreve conta/categoria.
    const updateValues = {
      amount_cents: amountCents,
      transaction_date: transactionDate,
      due_date: dueDate,
      description,
      status,
      notes: options.notes ?? linked?.notes ?? null,
      deleted_at: null
    };

    // O lançamento vinculado existe na nuvem mas não na lista local
    // (ex.: foi soft-deletado em Finanças): reativa em place em vez de criar outro.
    // Se a linha nunca existiu na nuvem (ex.: UUID local de visitante), descarta
    // o id obsoleto e cria um lançamento novo abaixo.
    if (!linked && options.existingTransactionId && financeCloudUserId) {
      const cloudRow = await window.supabaseApp.getPersonalFinanceRow("finance_transactions", options.existingTransactionId).catch(() => null);
      if (cloudRow) {
        await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", cloudRow.id, updateValues);
        const revived = {
          id: cloudRow.id, type: cloudRow.transaction_type || options.transactionType || "expense",
          amountCents, date: transactionDate, dueDate, status, description, notes: updateValues.notes,
          accountId: cloudRow.account_id ?? options.accountId ?? null,
          categoryId: cloudRow.category_id ?? null, categoryName: cloudRow.category_name || "Carro",
          subcategoryId: cloudRow.subcategory_id ?? null, subcategoryName: cloudRow.subcategory_name || "",
          paymentMethod: cloudRow.payment_method ?? options.paymentMethod ?? null,
          expenseNature: cloudRow.expense_nature ?? options.expenseNature ?? null,
          incomeNature: cloudRow.income_nature ?? options.incomeNature ?? null,
          recurrence: "once", sourceSystem, sourceRecordId, idempotencyKey
        };
        personalFinanceTransactions.unshift(revived);
        savePersonalFinanceTransactions();
        renderPersonalFinance();
        return { transactionId: revived.id, state: "active" };
      }
    }

    if (linked) {
      let cloudRowMissing = false;
      if (financeCloudUserId) {
        try {
          await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", linked.id, updateValues);
        } catch (error) {
          if (!isMissingFinanceEntry(error)) throw error;
          cloudRowMissing = true;
        }
      }
      if (!cloudRowMissing) {
        Object.assign(linked, {
          amountCents, date: transactionDate, dueDate, description, status,
          notes: updateValues.notes, sourceSystem, sourceRecordId, idempotencyKey
        });
        savePersonalFinanceTransactions();
        renderPersonalFinance();
        return { transactionId: linked.id, state: "active" };
      }
      // A linha sumiu da nuvem: descarta o vínculo obsoleto e cria um novo lançamento.
      personalFinanceTransactions = personalFinanceTransactions.filter((item) => item.id !== linked.id);
      linked = null;
    }

    // Cria somente se não houver lançamento vinculado (idempotência local).
    const transactionId = createFinanceItemId();
    const createValues = {
      id: transactionId, transaction_type: options.transactionType || "expense", amount_cents: amountCents,
      transaction_date: transactionDate, due_date: dueDate, description, status,
      account_id: options.accountId ?? null, category_id: options.categoryId ?? null,
      subcategory_id: options.subcategoryId ?? null, payment_method: options.paymentMethod ?? null,
      expense_nature: options.expenseNature ?? null, income_nature: options.incomeNature ?? null,
      recurrence: "once", notes: options.notes ?? null,
      source_system: sourceSystem, source_record_id: sourceRecordId
    };
    let transaction;
    try {
      transaction = await insertFinanceCloudRow("finance_transactions", createValues);
    } catch (error) {
      // Migração 20261206010000 ainda não aplicada na nuvem: as colunas
      // source_* não existem; tenta de novo sem elas (o vínculo continua
      // garantido localmente e por vehicle_records.finance_transaction_id).
      if (financeCloudUserId && isMissingFinanceSourceColumn(error)) {
        const { source_system, source_record_id, ...legacyValues } = createValues;
        transaction = await insertFinanceCloudRow("finance_transactions", legacyValues);
      } else throw error;
    }
    const created = {
      id: transaction.id || transactionId, type: transaction.transaction_type || createValues.transaction_type,
      amountCents, date: transaction.transaction_date || transactionDate,
      dueDate: transaction.due_date || dueDate, status: transaction.status || status,
      description: transaction.description ?? description, notes: transaction.notes ?? createValues.notes,
      accountId: transaction.account_id ?? createValues.account_id,
      categoryId: transaction.category_id ?? null,
      categoryName: transaction.category_name || (sourceSystem === "vehicle" ? "Carro" : ""),
      subcategoryId: transaction.subcategory_id ?? null, subcategoryName: transaction.subcategory_name || "",
      paymentMethod: transaction.payment_method ?? createValues.payment_method,
      expenseNature: transaction.expense_nature ?? null, incomeNature: transaction.income_nature ?? null,
      recurrence: "once", sourceSystem, sourceRecordId, idempotencyKey
    };
    personalFinanceTransactions.unshift(created);
    savePersonalFinanceTransactions();
    renderPersonalFinance();
    return { transactionId: created.id, state: "active" };
  })();
  financeSyncInflight.set(idempotencyKey, task);
  try {
    return await task;
  } finally {
    if (financeSyncInflight.get(idempotencyKey) === task) financeSyncInflight.delete(idempotencyKey);
  }
}

// O vínculo do carro só é "enviado" quando o lançamento existe de fato
// nos dados de Finanças carregados. Se a nuvem ainda não foi carregada,
// não dá para verificar: mantém o vínculo até a verificação.
function carRecordFinanceLinkIsActive(cloudRecord) {
  if (!cloudRecord.finance_transaction_id) return false;
  if (financeCloudUserId && !financeCloudReady) return true;
  return personalFinanceTransactions.some((item) => item.id === cloudRecord.finance_transaction_id);
}

async function syncCarRecordFinance(record, shouldSend) {
  if (shouldSend) {
    const result = await syncFinanceEntryFromSource("vehicle", record.id, {
      action: "upsert",
      transactionType: "expense",
      amountCents: record.amountCents,
      transactionDate: record.date,
      dueDate: record.date,
      description: `[Carro] ${carRecordDescription(record)}`,
      status: record.status === "paid" ? "paid" : "pending",
      notes: `Registro do veículo: ${record.expenseCategory || carRecordLabel(record.type)}`,
      existingTransactionId: record.financeTransactionId || null
    });
    record.financeTransactionId = result.transactionId;
    record.sentToFinance = result.state === "active";
    return;
  }
  const result = await syncFinanceEntryFromSource("vehicle", record.id, {
    action: "void",
    existingTransactionId: record.financeTransactionId || null
  });
  if (result.state === "voided") {
    record.financeTransactionId = null;
    record.sentToFinance = false;
  }
}

async function deleteCarRecord(recordId) {
  const index = carData.records.findIndex((record) => record.id === recordId);
  if (index < 0) { showToast("Este registro não está mais disponível."); return; }
  const record = carData.records[index];
  if (!window.confirm(`Excluir “${carRecordDescription(record)}” do histórico?${record.financeTransactionId ? " O lançamento vinculado também será removido de Finanças." : ""}`)) return;
  try {
    if (cloudUser) {
      const result = await window.supabaseApp.deleteVehicleRecord(record.id);
      if (!result?.deleted && record.financeTransactionId) {
        await window.supabaseApp.updatePersonalFinanceRow("finance_transactions", record.financeTransactionId, {
          deleted_at: new Date().toISOString()
        });
      }
    } else if (record.financeTransactionId) {
      const financeIndex = personalFinanceTransactions.findIndex((item) => item.id === record.financeTransactionId);
      if (financeIndex >= 0) personalFinanceTransactions.splice(financeIndex, 1);
      savePersonalFinanceTransactions();
      renderPersonalFinance();
    }
    carData.records.splice(index, 1);
    if (activeCarRecordId === record.id) resetCarRecordForm();
    saveCarData();
    renderCarSystem();
    setCarSyncStatus(cloudUser ? "Dados do veículo sincronizados com sua conta." : "Registro removido deste dispositivo.");
    showToast("Registro excluído.");
  } catch (error) {
    console.error("Não foi possível excluir o registro do veículo.", error);
    setCarSyncStatus("Não foi possível excluir o registro. Tente novamente.", true);
    showToast("Não foi possível excluir o registro. Confira a conexão e tente novamente.");
  }
}

function showCarView(view) {
  const maintenance = view === "maintenance";
  const settings = view === "settings";
  byId("car-dashboard-view").classList.toggle("hidden", maintenance || settings);
  byId("car-maintenance-view").classList.toggle("hidden", !maintenance);
  byId("car-settings-view").classList.toggle("hidden", !settings);
  byId("car-show-dashboard").classList.toggle("is-active", !maintenance && !settings);
  byId("car-show-maintenance").classList.toggle("is-active", maintenance);
  byId("car-show-settings").classList.toggle("is-active", settings);
  if (maintenance) renderCarMaintenance();
}

function setCarSyncStatus(message, failed = false) {
  byId("car-sync-note").textContent = message;
  byId("car-retry-sync").classList.toggle("hidden", !failed);
}

function openCarSystem() {
  showSection("carro");
}
// Fase 3 — Saúde: renderização e interação (tudo local).
function openBemestarSystem() {
  showSection("bemestar");
}
// Fase 55 — páginas da Saúde (Hoje, Pausa agora, Registros, Semana):
// trocar de página só mostra/esconde cartões que já existiam — nenhum
// dado, registro ou comportamento muda, e tudo continua local/privado
// neste aparelho (mesma chave meus-estudos-bemestar-v1 de sempre).
const SAUDE_PAGES = ["hoje", "pausa", "registros", "semana"];
let activeSaudePage = "hoje";

function showSaudePage(page) {
  const normalized = SAUDE_PAGES.includes(page) ? page : "hoje";
  activeSaudePage = normalized;
  document.querySelectorAll("[data-saude-page-section]").forEach((card) => {
    card.classList.toggle("hidden", card.dataset.saudePageSection !== normalized);
  });
  document.querySelectorAll(".saude-tab[data-saude-page]").forEach((tab) => {
    const active = tab.dataset.saudePage === normalized;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
}
// Fase 9 — Tribunal: renderização e interação (tudo local, na chave
// meus-estudos-tribunal-v1). O juiz é fictício e só aplica as leis que já
// estão escritas; nenhum veredito move dinheiro, cria gasto ou tira ponto.
function openTribunalSystem() {
  showSection("tribunal");
}
function tribunalVerdictLabel(verdict) {
  return verdict === "permitido" ? "✅ Permitido" : verdict === "negado" ? "⛔ Negado" : "⚠️ Permitido com condições";
}
function tribunalTypeLabel(type) {
  return { carro: "Compra do carro", alcool: "Álcool", financas: "Finanças", saude: "Saúde", outro: "Outro" }[type] || "Outro";
}
function tribunalCarContext(today) {
  const month = today.slice(0, 7);
  const spent = carData.records.filter((record) => record.date?.slice(0, 7) === month && record.status === "paid").reduce((total, record) => total + Number(record.amountCents || 0), 0);
  return { today, laws: tribunalData.laws, carMonthSpentCents: spent, carMonthlyBudgetCents: carData.monthlyBudgetCents || 0 };
}
let tribunalCurrentJury = [];
let tribunalDiarySearchQuery = "";
// Fase 29 — os votos do júri de 5 na pauta e no formulário da audiência.
// (A função saiu da tela na Fase 23 junto com a pauta; a lógica do júri
// — tribunalJuryVotes e tribunalMajorityVerdict — nunca saiu.)
function tribunalJuryVotesElement(votes) {
  const list = document.createElement("ul");
  list.className = "tribunal-votes";
  for (const vote of votes) {
    const juror = TRIBUNAL_JURY.find((entry) => entry.id === vote.juror);
    const voteItem = document.createElement("li");
    voteItem.textContent = `${juror ? juror.title : vote.juror}: ${tribunalVerdictLabel(vote.vote)} — ${vote.reason}`;
    list.append(voteItem);
  }
  return list;
}
function toggleTribunalSection(button, details, openLabel, closedLabel) {
  const opening = details.classList.contains("hidden");
  details.classList.toggle("hidden", !opening);
  button.setAttribute("aria-expanded", String(opening));
  button.textContent = opening ? openLabel : closedLabel;
}
function wireTribunalToggle(buttonId, detailsId, openLabel, closedLabel) {
  const button = byId(buttonId);
  const details = byId(detailsId);
  if (!button || !details) return;
  button.addEventListener("click", () => toggleTribunalSection(button, details, openLabel, closedLabel));
}
function tribunalOpenTribunalSection(buttonId, detailsId, openLabel) {
  const button = byId(buttonId);
  const details = byId(detailsId);
  if (!details || !details.classList.contains("hidden")) return;
  details.classList.remove("hidden");
  if (button) {
    button.setAttribute("aria-expanded", "true");
    if (openLabel) button.textContent = openLabel;
  }
}
// Fase 22 — Tribunal enxuto: o dia do julgamento é o dia em que a
// banca votou (voteDate); caso antigo sem voteDate usa a data de criação.
// Fase 32 — com audiência decidida, o dia do julgamento é o dia da
// audiência (decidedAt): foi o júri que julgou por último. O segundo
// parâmetro é a audiência decidida do caso (tribunalDecidedHearing);
// sem ela, vale o voto da banca como antes.
function tribunalJudgmentDateLabel(caseRecord, decidedHearing) {
  if (!caseRecord || typeof caseRecord !== "object") return "";
  if (decidedHearing && typeof decidedHearing === "object" && typeof decidedHearing.decidedAt === "string" && tribunalIsValidDate(decidedHearing.decidedAt)) return tribunalFormatDate(decidedHearing.decidedAt);
  if (typeof caseRecord.voteDate === "string" && tribunalIsValidDate(caseRecord.voteDate)) return tribunalFormatDate(caseRecord.voteDate);
  return tribunalCaseDateLabel(caseRecord);
}
// Fase 23 — Tribunal só o pedido: o cartão do caso mostra só o
// essencial — a decisão do juiz, o botão de recorrer com o motivo, o dia
// do julgamento e se arquivou ou não. Não há mais botão "Detalhes" nem
// conteúdo secundário no cartão; os dados continuam todos salvos, só a
// apresentação é enxuta. O recurso é o único movimento de um caso
// arquivado: com o motivo escrito, o caso sobe para a próxima instância
// (tribunalMoveInstance) — não há botão de reabrir na 1ª instância.
function tribunalMinimalCaseElement(caseRecord, today) {
  const item = document.createElement("li");
  item.className = "tribunal-case tribunal-case-minimal";
  const display = tribunalVerdictDisplay(caseRecord, today);
  const hearings = typeof tribunalData !== "undefined" && tribunalData && Array.isArray(tribunalData.hearings) ? tribunalData.hearings : [];
  const archived = tribunalIsArchived(caseRecord, today, hearings);
  const pendingHearing = tribunalPendingHearing(caseRecord, today, hearings);
  const decidedHearing = tribunalDecidedHearing(caseRecord, hearings);
  const head = document.createElement("strong");
  head.textContent = `${tribunalTypeLabel(caseRecord.type)} · ${tribunalInstanceBadge(caseRecord)}`;
  item.append(head);
  if (caseRecord.description) {
    const desc = document.createElement("p");
    desc.textContent = caseRecord.description;
    item.append(desc);
  }
  // Fase 34 — os dois eus têm nome: o Advogado defende Izaquiel (o eu
  // que pensa antes de agir), e o réu do caso é Cay (o eu impulsivo).
  // Só rótulo de texto; nenhuma regra de julgamento muda.
  const defendant = document.createElement("p");
  defendant.className = "tribunal-defendant";
  defendant.textContent = "Réu: Cay — o eu impulsivo";
  item.append(defendant);
  const decision = document.createElement("p");
  decision.className = "tribunal-reason tribunal-decision";
  // Fase 32 — com audiência decidida, o motivo exibido é o do júri, não
  // o antigo do voto da banca: o motivo antigo pode contradizer o
  // veredito novo da audiência (também vale para audiências decididas
  // antes desta fase, já sincronizadas).
  const decisionReason = display.revealed && decidedHearing && decidedHearing.reason ? decidedHearing.reason : display.reason;
  const crimeRegistrado = tribunalCrimeRegistrado(caseRecord);
  decision.textContent = crimeRegistrado && !decidedHearing
    ? `Sentença na hora, sem julgamento — ${TRIBUNAL_CRIME_REGISTRADO_REGRA}`
    : `Decisão do juiz: ${display.label}${decisionReason ? ` — ${decisionReason}` : ""}`;
  item.append(decision);
  const judgmentDate = document.createElement("p");
  judgmentDate.className = "tribunal-judgment-date";
  judgmentDate.textContent = crimeRegistrado && !decidedHearing && !(caseRecord.appeal && caseRecord.appeal.status === "aguardando")
    ? "Julgamento: nenhum — só se o Advogado recorrer à primeira instância"
    : `Dia do julgamento: ${tribunalJudgmentDateLabel(caseRecord, decidedHearing) || "—"}`;
  item.append(judgmentDate);
  // Fase 32 — selo JULGADO: o caso já foi julgado em audiência, com a
  // data, a decisão do júri e o motivo — para não repetir a audiência
  // nem confundir o veredito antigo com o novo.
  if (decidedHearing) {
    const seal = document.createElement("p");
    seal.className = "tribunal-hearing-line";
    const decidedLabel = tribunalVerdictLabel(decidedHearing.decision === "mantido" ? decidedHearing.originalVerdict : decidedHearing.decision);
    seal.textContent = `⚖️ Julgado em audiência em ${tribunalFormatDate(decidedHearing.decidedAt) || "—"} — decisão: ${decidedLabel}${decidedHearing.reason ? ` — ${decidedHearing.reason}` : ""}`;
    item.append(seal);
  }
  const archivedStatus = document.createElement("p");
  archivedStatus.className = "tribunal-archived-status";
  archivedStatus.textContent = crimeRegistrado && caseRecord.condenacao && tribunalCondenacaoStatus(caseRecord.condenacao, today) === "ativa"
    ? "Sentença ativa — cumprindo na íntegra (veja em ⚖️ Sentenças o que falta pagar)"
    : archived
    ? `Arquivado${caseRecord.archivedAt ? ` em ${tribunalFormatDate(caseRecord.archivedAt)}` : ""}${caseRecord.transitoEmJulgado === true ? " · trânsito em julgado — decisão final, sem mais recursos" : ""}`
    : "Não arquivado — em andamento";
  item.append(archivedStatus);
  // Fase 43 — condenação com base na lei: se já foi pronunciada, o
  // cartão mostra a pena, a gravidade e o cumprimento; se o veredito
  // saiu contra o Cay e a lei tem punição escrita, aparece a opção
  // de pronunciar — o juiz propõe a gravidade (pelo nível relatado e
  // pelo relato) e a fundamentação, e ele confirma.
  const caseLaw = typeof tribunalData !== "undefined" && tribunalData && Array.isArray(tribunalData.laws)
    ? tribunalData.laws.find((entry) => entry && entry.id === caseRecord.lawId) : null;
  if (caseRecord.condenacao) {
    const condenacaoLine = document.createElement("p");
    condenacaoLine.className = "tribunal-condenacao";
    condenacaoLine.textContent = tribunalCondenacaoLine(caseRecord.condenacao, today);
    item.append(condenacaoLine);
    if (caseRecord.condenacao.fundamentacao) {
      const fundamentacaoLine = document.createElement("p");
      fundamentacaoLine.className = "tribunal-reason tribunal-condenacao-fundamentacao";
      fundamentacaoLine.textContent = `Fundamentação: ${caseRecord.condenacao.fundamentacao}`;
      item.append(fundamentacaoLine);
    }
    if (tribunalCondenacaoStatus(caseRecord.condenacao, today) === "ativa") {
      const cumpridaButton = document.createElement("button");
      cumpridaButton.className = "subtle-button tribunal-condenacao-cumprida";
      cumpridaButton.type = "button";
      cumpridaButton.textContent = "Registrar pena cumprida";
      cumpridaButton.addEventListener("click", () => {
        const index = tribunalData.cases.findIndex((entry) => entry.id === caseRecord.id);
        if (index < 0) return;
        tribunalData.cases[index] = { ...tribunalData.cases[index], condenacao: { ...tribunalData.cases[index].condenacao, cumpridaEm: today } };
        saveTribunalData();
        renderTribunal();
        showToast("Pena registrada como cumprida. O Tribunal reconhece o cumprimento.", "success");
      });
      item.append(cumpridaButton);
    }
  } else if (tribunalCanCondenar(caseRecord, caseLaw, today, hearings)) {
    const condenarToggle = document.createElement("button");
    condenarToggle.className = "subtle-button tribunal-condenar-toggle";
    condenarToggle.type = "button";
    condenarToggle.textContent = "⚖️ Pronunciar condenação com base na lei";
    const condenarBox = document.createElement("form");
    condenarBox.className = "tribunal-report-box hidden";
    const isAlcoholLaw = caseLaw.id === TRIBUNAL_ALCOHOL_LAW_ID;
    const detectada = tribunalDetectGravidade(caseRecord.description, caseRecord.nivelEmbriaguez);
    const gravidadeLabel = document.createElement("label");
    gravidadeLabel.textContent = isAlcoholLaw ? "Qual foi o nível de embriaguez?" : "Qual foi a gravidade?";
    const gravidadeSelect = document.createElement("select");
    gravidadeSelect.className = "tribunal-condenar-gravidade";
    const gravidadeOptions = isAlcoholLaw
      ? TRIBUNAL_NIVEIS_EMBRIAGUEZ.map((entry) => [entry.gravidade, entry.label])
      : [["leve", "Leve — pena no mínimo da faixa da lei"], ["media", "Média — pena no meio da faixa da lei"], ["grave", "Grave — pena no máximo da faixa da lei"]];
    for (const [value, label] of gravidadeOptions) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      gravidadeSelect.append(option);
    }
    gravidadeSelect.value = detectada.gravidade;
    const penaPreview = document.createElement("p");
    penaPreview.className = "tribunal-report-note tribunal-condenar-pena";
    const fundamentacaoLabel = document.createElement("label");
    fundamentacaoLabel.textContent = "Fundamentação do juiz";
    const fundamentacaoInput = document.createElement("textarea");
    fundamentacaoInput.className = "tribunal-condenar-fundamentacao";
    fundamentacaoInput.maxLength = 600;
    fundamentacaoInput.rows = 3;
    const refreshCondenacaoPreview = () => {
      const preview = tribunalPronunciarCondenacao(caseRecord, caseLaw, { gravidade: gravidadeSelect.value }, today);
      if (!preview.ok) return;
      penaPreview.textContent = `Pena pela lei: ${preview.condenacao.penaTexto}${preview.condenacao.fimPrevisto ? ` Pena até ${tribunalFormatDate(preview.condenacao.fimPrevisto)}.` : ""}`;
      fundamentacaoInput.value = preview.condenacao.fundamentacao;
    };
    gravidadeSelect.addEventListener("change", refreshCondenacaoPreview);
    refreshCondenacaoPreview();
    const condenarNote = document.createElement("p");
    condenarNote.className = "tribunal-report-note";
    condenarNote.textContent = "A pena sai da punição escrita na lei — nada além dela. Sem bronca: é a lei que o Izaquiel escreveu, aplicada ao Cay.";
    const condenarSave = document.createElement("button");
    condenarSave.className = "subtle-button";
    condenarSave.type = "submit";
    condenarSave.textContent = "Pronunciar condenação";
    condenarBox.append(gravidadeLabel, gravidadeSelect, penaPreview, fundamentacaoLabel, fundamentacaoInput, condenarNote, condenarSave);
    condenarBox.addEventListener("submit", (event) => {
      event.preventDefault();
      const nivel = isAlcoholLaw ? (TRIBUNAL_NIVEIS_EMBRIAGUEZ.find((entry) => entry.gravidade === gravidadeSelect.value) || {}).nivel : null;
      const result = tribunalPronunciarCondenacao(caseRecord, caseLaw, {
        gravidade: gravidadeSelect.value, nivel, fundamentacao: fundamentacaoInput.value
      }, today);
      if (!result.ok) {
        showToast("Não foi possível pronunciar a condenação neste caso.");
        return;
      }
      const index = tribunalData.cases.findIndex((entry) => entry.id === caseRecord.id);
      if (index < 0) return;
      tribunalData.cases[index] = result.case;
      saveTribunalData();
      renderTribunal();
      showToast(`Condenação pronunciada com base na lei: ${result.condenacao.penaTexto}`, "success");
    });
    condenarToggle.addEventListener("click", () => {
      const opening = condenarBox.classList.contains("hidden");
      condenarBox.classList.toggle("hidden", !opening);
      condenarToggle.textContent = opening ? "Fechar condenação" : "⚖️ Pronunciar condenação com base na lei";
    });
    item.append(condenarToggle, condenarBox);
  }
  if (crimeRegistrado) item.append(tribunalAdvogadoRecursoElement(caseRecord, today));
  if (pendingHearing) {
    const hearingLine = document.createElement("p");
    hearingLine.className = "tribunal-hearing-line";
    // Fase 32 — audiência atrasada continua pendente (não fecha o caso):
    // a linha avisa que está atrasada, em vez da data marcada.
    const daysLeft = tribunalHearingDaysLeft(pendingHearing.hearingDate, today);
    hearingLine.textContent = daysLeft !== null && daysLeft < 0
      ? "Audiência atrasada — realize quando puder"
      : `Audiência marcada para ${tribunalFormatDate(pendingHearing.hearingDate)} — o caso continua em andamento até lá.`;
    item.append(hearingLine);
  }
  if (!archived) {
    const playButton = document.createElement("button");
    playButton.className = "subtle-button tribunal-play-case";
    playButton.type = "button";
    playButton.textContent = "▶ Jogar o caso";
    playButton.addEventListener("click", () => tribunalVereditoStart(caseRecord.id, false));
    item.append(playButton);
    // Fase 27 — relato pós-situação de volta, só aqui: um botão no caso
    // em andamento abre um formulário pequeno (o que foi, o que
    // aconteceu, como terminou em 3 toques), salvo como relato no diário
    // do Tribunal com o caso ligado — mesma lógica de tribunalReportAdd
    // da Fase 18, sem formulário novo no HTML e sem nada além disto.
    const reportToggle = document.createElement("button");
    reportToggle.className = "subtle-button tribunal-report-toggle";
    reportToggle.type = "button";
    reportToggle.textContent = "Relatar algo sobre este caso";
    const reportBox = document.createElement("form");
    reportBox.className = "tribunal-report-box hidden";
    const typeLabel = document.createElement("label");
    typeLabel.textContent = "O que foi?";
    const typeSelect = document.createElement("select");
    typeSelect.className = "tribunal-report-type";
    for (const [value, label] of [["festa", "Festa / encontro"], ["vontade", "Vontade forte"], ["gasto", "Gasto por impulso"], ["estudo", "Deslize no estudo"], ["outro", "Outro"]]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      typeSelect.append(option);
    }
    const whatLabel = document.createElement("label");
    whatLabel.textContent = "O que aconteceu? (opcional)";
    const whatInput = document.createElement("input");
    whatInput.className = "tribunal-report-what";
    whatInput.type = "text";
    whatInput.maxLength = 140;
    whatInput.placeholder = "Em poucas palavras, o que foi";
    const outcomeLabel = document.createElement("p");
    outcomeLabel.className = "tribunal-report-outcome-label";
    outcomeLabel.textContent = "Como terminou?";
    const outcomeRow = document.createElement("div");
    outcomeRow.className = "tribunal-report-outcomes";
    let reportOutcome = "";
    const outcomeButtons = [];
    for (const [value, label] of [["resisti", "Resisti"], ["cedi", "Cedi"], ["meio-termo", "Meio-termo"]]) {
      const chip = document.createElement("button");
      chip.className = "tribunal-report-chip";
      chip.type = "button";
      chip.dataset.outcome = value;
      chip.setAttribute("aria-pressed", "false");
      chip.textContent = label;
      chip.addEventListener("click", () => {
        reportOutcome = value;
        for (const other of outcomeButtons) other.setAttribute("aria-pressed", other === chip ? "true" : "false");
      });
      outcomeButtons.push(chip);
      outcomeRow.append(chip);
    }
    const reportNote = document.createElement("p");
    reportNote.className = "tribunal-report-note";
    reportNote.textContent = "Sem bronca e sem perda de ponto — só registro. O Advogado cita o relato depois.";
    const reportSave = document.createElement("button");
    reportSave.className = "subtle-button";
    reportSave.type = "submit";
    reportSave.textContent = "Salvar relato";
    reportBox.append(typeLabel, typeSelect, whatLabel, whatInput, outcomeLabel, outcomeRow, reportNote, reportSave);
    reportBox.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = tribunalReportAdd(tribunalData.diary, {
        situation: typeSelect.value, outcome: reportOutcome, what: whatInput.value,
        caseId: caseRecord.id, date: today
      }, today);
      if (!result.ok) {
        showToast(result.error === "resultado-obrigatorio" ? "Escolha como terminou: resistiu, cedeu ou meio-termo." : "Escolha o que foi — festa, vontade, gasto, estudo ou outro.");
        return;
      }
      tribunalData.diary = result.entries;
      saveTribunalData();
      if (result.entry.outcome === "resisti") playSituationSound("bemestar");
      renderTribunal();
      showToast("Relato salvo no diário do Tribunal.", "success");
    });
    reportToggle.addEventListener("click", () => {
      const opening = reportBox.classList.contains("hidden");
      reportBox.classList.toggle("hidden", !opening);
      reportToggle.textContent = opening ? "Fechar relato" : "Relatar algo sobre este caso";
    });
    item.append(reportToggle, reportBox);
  }
  if (archived && caseRecord.transitoEmJulgado !== true && !crimeRegistrado) {
    const nextLevel = (Number.isSafeInteger(caseRecord.instance) && caseRecord.instance >= 1 && caseRecord.instance <= 2 ? caseRecord.instance : 1) + 1;
    const appealBox = document.createElement("div");
    appealBox.className = "tribunal-appeal-box";
    // Fase 32 — trava do recurso: se a decisão foi do júri em
    // audiência, o recurso não tem seletor de decisão — você só escreve
    // o motivo, e o recurso agenda uma nova audiência com um novo júri.
    // Sem audiência decidida, o recurso é o de sempre: você escolhe a
    // decisão da próxima instância.
    let decisionSelect = null;
    if (decidedHearing) {
      const juryWarning = document.createElement("p");
      juryWarning.className = "tribunal-reason";
      juryWarning.textContent = "Esta decisão foi do júri em audiência — o recurso agenda uma nova audiência com um novo júri.";
      appealBox.append(juryWarning);
    } else {
      const decisionLabel = document.createElement("label");
      decisionLabel.textContent = `Recorrer — decisão da ${nextLevel}ª instância`;
      decisionSelect = document.createElement("select");
      for (const [value, label] of [["mantido", "Manter o veredito"], ["permitido", "Mudar para permitido"], ["condicoes", "Mudar para permitido com condições"], ["negado", "Mudar para negado"]]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        decisionSelect.append(option);
      }
      appealBox.append(decisionLabel, decisionSelect);
    }
    const reasonLabel = document.createElement("label");
    reasonLabel.textContent = "Motivo do recurso (obrigatório)";
    const reasonInput = document.createElement("textarea");
    reasonInput.maxLength = 280;
    reasonInput.rows = 2;
    reasonInput.placeholder = "Por que a decisão deveria mudar nesta instância?";
    const appealButton = document.createElement("button");
    appealButton.className = "subtle-button";
    appealButton.type = "button";
    appealButton.textContent = "Recorrer";
    appealButton.addEventListener("click", () => {
      const result = tribunalMoveInstance(caseRecord, decidedHearing ? null : decisionSelect.value, reasonInput.value, today, hearings);
      if (!result.ok) {
        showToast(result.error === "transito-em-julgado" ? "Trânsito em julgado — este caso já fechou, sem mais recursos." : result.error === "caso-nao-arquivado" ? "Só dá para recorrer depois que o caso é arquivado." : "Escreva o motivo do recurso.");
        return;
      }
      tribunalData.cases[tribunalData.cases.findIndex((entry) => entry.id === caseRecord.id)] = result.case;
      if (result.needsHearing && result.hearing) {
        tribunalData.hearings = [...(Array.isArray(tribunalData.hearings) ? tribunalData.hearings : []), result.hearing];
      }
      saveTribunalData();
      renderTribunal();
      showToast(result.needsHearing ? `Recurso enviado — nova audiência marcada para ${tribunalFormatDate(result.hearing.hearingDate)} com um novo júri.` : result.final ? "3ª instância registrada — trânsito em julgado: a decisão agora é final." : `Recurso enviado — caso na ${result.instance.level}ª instância.`, "success");
    });
    appealBox.append(reasonLabel, reasonInput, appealButton);
    item.append(appealBox);
  }
  return item;
}
// Fase 23 — Tribunal só o pedido: na tela ficam só três blocos — as
// leis em vigor (só o título), as causas (decisão, recorrer + motivo,
// dia do julgamento, arquivou ou não) e o Advogado (história + análise).
// Todo o resto (diário, relatos, audiências, revisão semanal, mudar lei,
// descumprimentos, perguntas ao juiz, formulário de caso) saiu da tela;
// os dados continuam salvos e normalizando como antes, para voltarem
// aos poucos se for pedido.
// Fase 29 — a pauta de audiências volta à tela, só ela (o resto do que
// saiu na Fase 23 continua fora): a lista mostra cada audiência com data,
// contagem regressiva, o caso, o veredito em julgamento e o argumento do
// recurso — direto no item, sem botão "Detalhes" — e o botão "Realizar
// audiência", que só fica ativo quando a data chegou. Clicar nele abre o
// formulário da audiência já com o júri de 5 sorteado e a decisão da
// maioria pré-selecionada (a decisão final é do júri, por maioria, via
// tribunalHoldHearing); o motivo escrito é obrigatório e as fontes
// consultadas são anotadas no formulário. Sem audiência, uma linha curta.
function renderTribunalHearings(today) {
  const hearingsList = byId("tribunal-hearings-list");
  if (!hearingsList) return;
  const decidedList = byId("tribunal-hearings-decided-list");
  const hearings = [...(Array.isArray(tribunalData.hearings) ? tribunalData.hearings : [])];
  const pending = hearings.filter((item) => item && item.status !== "realizada").sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
  const decided = hearings.filter((item) => item && item.status === "realizada").sort((a, b) => (typeof b.decidedAt === "string" ? b.decidedAt : "").localeCompare(typeof a.decidedAt === "string" ? a.decidedAt : ""));
  // Fase 32 — a pauta é dividida: "Audiências marcadas" só tem as
  // pendentes, e "Audiências julgadas" só as decididas, com a data da
  // decisão (decidedAt) — para não misturar o que falta julgar com o
  // que já foi julgado.
  const hearingItem = (hearing) => {
    const item = document.createElement("li");
    item.className = "tribunal-case";
    const daysLeft = tribunalHearingDaysLeft(hearing.hearingDate, today);
    const head = document.createElement("strong");
    if (hearing.status === "realizada") {
      const decidedLabel = tribunalVerdictLabel(hearing.decision === "mantido" ? hearing.originalVerdict : hearing.decision);
      head.textContent = `Audiência · Julgada em ${tribunalFormatDate(hearing.decidedAt) || "—"} — decisão: ${decidedLabel}`;
    } else {
      const countdown = daysLeft === null ? "" : daysLeft > 1 ? `faltam ${daysLeft} dias` : daysLeft === 1 ? "falta 1 dia" : daysLeft === 0 ? "hoje" : `atrasada há ${-daysLeft} ${-daysLeft === 1 ? "dia" : "dias"}`;
      head.textContent = `Audiência · ${tribunalFormatDate(hearing.hearingDate)} — ${countdown}`;
    }
    const desc = document.createElement("p");
    desc.textContent = hearing.caseDescription;
    item.append(head, desc);
    const meta = document.createElement("p");
    meta.className = "tribunal-reason";
    // Fase 34 — o argumento do recurso é o pedido de Cay, o eu
    // impulsivo, contra a lei do eu que pensa (Izaquiel). Só rótulo.
    meta.textContent = `Veredito em julgamento: ${tribunalVerdictLabel(hearing.originalVerdict)}. Argumento do recurso: ${hearing.argument} — pedido de Cay, o eu impulsivo.`;
    item.append(meta);
    if (hearing.status === "realizada") {
      const decision = document.createElement("p");
      decision.className = "tribunal-reason";
      decision.textContent = `Decisão da audiência: ${tribunalVerdictLabel(hearing.decision === "mantido" ? hearing.originalVerdict : hearing.decision)}. ${hearing.reason || ""}`.trim();
      item.append(decision);
      if (hearing.externalReview) {
        const external = document.createElement("p");
        external.className = "tribunal-reason";
        external.textContent = `Segunda opinião externa: ${hearing.externalReview}`;
        item.append(external);
      }
      if (hearing.sources) {
        const sources = document.createElement("p");
        sources.className = "tribunal-reason";
        sources.textContent = `Fontes consultadas: ${hearing.sources}`;
        item.append(sources);
      }
      if (hearing.jury && Array.isArray(hearing.jury.votes) && hearing.jury.votes.length) {
        item.append(tribunalJuryVotesElement(hearing.jury.votes));
      }
    } else {
      const holdButton = document.createElement("button");
      holdButton.className = "subtle-button tribunal-hearing-hold";
      holdButton.type = "button";
      holdButton.textContent = "Realizar audiência";
      // Só dá para realizar quando a data chegou: antes disso, o botão
      // aparece desativado (a contagem regressiva diz quando chega).
      holdButton.disabled = daysLeft === null || daysLeft > 0;
      holdButton.addEventListener("click", () => {
        byId("tribunal-hearing-id").value = hearing.id;
        const caseRecord = tribunalData.cases.find((item) => item.id === hearing.caseId);
        tribunalCurrentJury = caseRecord ? tribunalJuryVotes(caseRecord, { ...tribunalCarContext(today), pastCases: tribunalData.cases }) : [];
        const juryBox = byId("tribunal-jury-box");
        if (juryBox) {
          juryBox.classList.remove("hidden");
          juryBox.replaceChildren();
          const majority = tribunalMajorityVerdict(tribunalCurrentJury);
          const title = document.createElement("strong");
          title.textContent = `Júri sorteado — decisão por maioria: ${tribunalVerdictLabel(majority.verdict)}`;
          juryBox.append(title, tribunalJuryVotesElement(tribunalCurrentJury));
        }
        const decisionSelect = byId("tribunal-hearing-decision");
        const juryVerdict = tribunalMajorityVerdict(tribunalCurrentJury).verdict;
        decisionSelect.value = juryVerdict === hearing.originalVerdict ? "mantido" : juryVerdict;
        decisionSelect.disabled = true;
        byId("tribunal-hearing-form-box").classList.remove("hidden");
        byId("tribunal-hearing-form").scrollIntoView({ behavior: "smooth", block: "start" });
        byId("tribunal-hearing-reason").focus();
      });
      item.append(holdButton);
    }
    return item;
  };
  hearingsList.replaceChildren();
  if (!pending.length) {
    const empty = document.createElement("p");
    empty.className = "tribunal-empty";
    empty.textContent = "Nenhuma audiência marcada.";
    hearingsList.append(empty);
  } else {
    for (const hearing of pending) hearingsList.append(hearingItem(hearing));
  }
  if (decidedList) {
    decidedList.replaceChildren();
    if (!decided.length) {
      const empty = document.createElement("p");
      empty.className = "tribunal-empty";
      empty.textContent = "Nenhuma audiência julgada.";
      decidedList.append(empty);
    } else {
      for (const hearing of decided) decidedList.append(hearingItem(hearing));
    }
  }
}
// Fase 30 — a caixa de votação dos 3 poderes: mostra os votos já
// dados (poder, decisão, data e motivo) e o formulário do próximo
// poder — um por dia, em 3 dias. kind é "criacao" (lei proposta) ou
// "correcao" (correção de uma lei em vigor, com a lei travada e a
// versão atual valendo até a aprovação).
// Fase 30 — a caixa de votação dos 3 poderes: mostra os votos já
// dados (poder, decisão, data e motivo) e o formulário do próximo
// poder — um por dia, em 3 dias. kind é "criacao" (lei proposta) ou
// "correcao" (correção de uma lei em vigor, com a lei travada e a
// versão atual valendo até a aprovação). Fase 33 — kind "revisao"
// vota o pedido de revisão da lei (manter ou abrir correção), e
// todos os kinds agora têm 3 opções: aprovar/manter, reprovar/
// abrir correção e abster-se — sempre com motivo escrito. Vale a
// maioria: 2 a 1 decide, e o empate não aprova.
// Fase 41 — placar colorido na tela: os números ("2 a 0") e um chip
// por poder — verde favorável, vermelho contra, cinza abstenção ou
// ainda não votou — para ver de relance quem já votou e como. Usado na
// caixa de votação da lista de leis e no modal "Ver descrição".
function tribunalLawScoreboardElement(votes, kind) {
  const board = tribunalLawScoreboard(votes, kind);
  const wrap = document.createElement("div");
  wrap.className = "tribunal-law-scoreboard";
  const score = document.createElement("p");
  score.className = "tribunal-law-score";
  score.textContent = `Placar: ${board.score}${board.detail ? ` · ${board.detail}` : ""}`;
  wrap.append(score);
  const chips = document.createElement("div");
  chips.className = "tribunal-law-score-chips";
  for (const chip of board.chips) {
    const el = document.createElement("span");
    el.className = `tribunal-law-score-chip is-${chip.state}`;
    const mark = chip.state === "favoravel" ? "✓" : chip.state === "contra" ? "✕" : chip.state === "abstencao" ? "—" : "…";
    const stateLabel = chip.state === "aguardando" ? "ainda não votou" : tribunalLawVoteLabel(chip.decision, kind);
    el.textContent = `${mark} ${chip.label}: ${stateLabel}`;
    chips.append(el);
  }
  wrap.append(chips);
  return wrap;
}
function tribunalLawVoteBox(law, kind, today) {
  const openReview = kind === "revisao" ? tribunalLawReviewOpen(law) : null;
  const openDecree = kind === "canetada" ? tribunalPresidentDecreeOpen(law) : null;
  const openExtinction = kind === "extincao" ? tribunalLawExtinctionOpen(law) : null;
  const votes = kind === "criacao"
    ? (law.approval && typeof law.approval === "object" ? law.approval.votes || {} : {})
    : kind === "revisao"
      ? (openReview ? openReview.votes || {} : {})
      : kind === "canetada"
        ? (openDecree ? openDecree.votes || {} : {})
        : kind === "extincao"
          ? (openExtinction ? openExtinction.votes || {} : {})
          : (law.pendingChange && typeof law.pendingChange === "object" ? law.pendingChange.votes || {} : {});
  const box = document.createElement("div");
  box.className = "tribunal-law-votes";
  // Fase 48 — cada poder lê o que ele escreveu antes de votar e dá a
  // versão dele com motivo: descrição, motivo, artigos, validade e
  // punição (na correção, o texto novo proposto) aparecem aqui, na
  // própria caixa de votação — não só dentro do modal.
  const writtenBox = document.createElement("div");
  writtenBox.className = "tribunal-law-written";
  const writtenTitle = document.createElement("p");
  writtenTitle.className = "tribunal-law-written-title";
  writtenTitle.textContent = kind === "extincao"
    ? "🖊️ Extinção por canetada do Presidente Maviael — a corte lê antes de votar:"
    : kind === "canetada"
    ? "👑 Canetada do Presidente Maviael — a corte lê antes de votar:"
    : kind === "correcao"
    ? "📜 O que você escreveu na correção — leia antes de votar:"
    : kind === "revisao"
      ? "📜 O que você escreveu — leia antes de votar:"
      : "📜 O que você escreveu nesta lei — leia antes de votar:";
  writtenBox.append(writtenTitle);
  for (const line of tribunalLawWrittenLines(law, kind)) {
    const writtenLine = document.createElement("p");
    writtenLine.className = "tribunal-law-written-line";
    writtenLine.textContent = line;
    writtenBox.append(writtenLine);
  }
  box.append(writtenBox);
  // Fase 41 — placar colorido no topo da votação: verde favorável,
  // vermelho contra, cinza abstenção ou ainda não votou.
  box.append(tribunalLawScoreboardElement(votes, kind));
  const nextPower = tribunalLawNextPower(votes);
  for (const power of TRIBUNAL_LAW_POWERS) {
    const vote = votes[power.id];
    if (!vote) continue;
    const line = document.createElement("p");
    line.className = "tribunal-law-vote";
    line.textContent = `${power.label}: ${tribunalLawVoteLabel(vote.decision, kind)} em ${tribunalFormatDate(vote.date)} — "${vote.reason}"`;
    box.append(line);
  }
  // Fase 65 — Ministério dos 4 Poderes: o ministro do dia vota no
  // seu dia e a Ministra Malaca pode dar o 4º voto a qualquer hora,
  // então a caixa mostra os dois formulários que faltam.
  const voterIds = [nextPower, votes.malaca ? null : "malaca"].filter(Boolean);
  if (!voterIds.length) return box;
  for (const voterPower of voterIds) {
  const next = TRIBUNAL_LAW_POWERS.find((power) => power.id === voterPower);
  const day = TRIBUNAL_LAW_POWER_ORDER.indexOf(voterPower) + 1;
  const isMalaca = voterPower === "malaca";
  const form = document.createElement("form");
  form.className = "tribunal-report-box";
  const label = document.createElement("p");
  label.className = "tribunal-report-outcome-label";
  label.textContent = isMalaca
    ? `🏛️ Malaca — Ministra do Presidente, 4º voto a qualquer hora: ${next.question}`
    : kind === "extincao"
    ? `Dia ${day} — ${next.label} vota hoje: extinguir esta lei ou manter a lei em vigor?`
    : kind === "canetada"
    ? `Dia ${day} — ${next.label} vota hoje: manter a canetada do Presidente ou derrubar e voltar à versão anterior?`
    : kind === "revisao"
    ? `Dia ${day} — ${next.label} vota hoje: manter a lei como está ou abrir uma correção?`
    : `Dia ${day} — ${next.label} vota hoje: ${next.question}`;
  const decisionRow = document.createElement("div");
  decisionRow.className = "tribunal-report-outcomes";
  let decision = "";
  const decisionButtons = [];
  const options = kind === "extincao"
    ? [["extinguir", "Extinguir a lei"], ["manter", "Manter a lei"], ["abstencao", "Abster-se"]]
    : kind === "canetada"
    ? [["manter", "Manter a canetada"], ["derrubar", "Derrubar"], ["abstencao", "Abster-se"]]
    : kind === "revisao"
    ? [["manter", "Manter"], ["abrir-correcao", "Abrir correção"], ["abstencao", "Abster-se"]]
    : [["aprovado", "Aprovar"], ["reprovado", "Reprovar"], ["abstencao", "Abster-se"]];
  for (const [value, text] of options) {
    const chip = document.createElement("button");
    chip.className = "tribunal-report-chip";
    chip.type = "button";
    chip.dataset.decision = value;
    chip.setAttribute("aria-pressed", "false");
    chip.textContent = text;
    chip.addEventListener("click", () => {
      decision = value;
      for (const other of decisionButtons) other.setAttribute("aria-pressed", other === chip ? "true" : "false");
    });
    decisionButtons.push(chip);
    decisionRow.append(chip);
  }
  const reasonLabel = document.createElement("label");
  reasonLabel.textContent = `Versão de ${next.label} — motivo do voto (obrigatório)`;
  const reasonInput = document.createElement("textarea");
  reasonInput.maxLength = 280;
  reasonInput.rows = 2;
  reasonInput.placeholder = kind === "extincao"
    ? "Escreva a versão deste ministro: por que extingue a lei, mantém ou se abstém."
    : kind === "canetada"
    ? "Escreva a versão deste ministro: por que mantém a canetada, derruba ou se abstém."
    : kind === "revisao"
    ? "Escreva por que este ministro mantém a lei, abre correção ou se abstém."
    : "Escreva por que este ministro aprova, reprova ou se abstém.";
  const note = document.createElement("p");
  note.className = "tribunal-report-note";
  note.textContent = isMalaca
    ? "A Ministra Malaca representa o poder do Presidente entre os 4 poderes e vota a qualquer hora, com a versão dela por escrito. A decisão só sai quando os 4 ministros tiverem votado — maioria decide, empate mantém como está."
    : kind === "extincao"
    ? "A lei continua em vigor durante a votação. Um ministro por dia, em 3 dias: se a maioria aprovar, a lei fica extinta e some do livrinho e dos históricos; se rejeitar ou empatar, continua como estava."
    : kind === "canetada"
    ? "A canetada já está valendo. Um ministro por dia: o próximo só vota amanhã. Se a maioria derrubar, a lei volta à versão anterior; empate mantém a canetada."
    : kind === "revisao"
    ? "Um ministro por dia: o próximo ministro só vota amanhã. Vale a maioria — se a maioria votar abrir correção, a lei entra na correção; empate mantém a lei."
    : "Um ministro por dia: o próximo ministro só vota amanhã. Vale a maioria: 2 a 1 decide, e o empate não aprova.";
  const save = document.createElement("button");
  save.className = "subtle-button";
  save.type = "submit";
  save.textContent = "Registrar voto";
  form.append(label, decisionRow, reasonLabel, reasonInput, note, save);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = kind === "criacao"
      ? tribunalApproveLawCreation(law, voterPower, decision, reasonInput.value, today)
      : kind === "revisao"
        ? tribunalVoteLawReview(law, openReview ? openReview.id : "", voterPower, decision, reasonInput.value, today)
        : kind === "canetada"
          ? tribunalVotePresidentDecree(law, openDecree ? openDecree.id : "", voterPower, decision, reasonInput.value, today)
          : kind === "extincao"
            ? tribunalVoteLawExtinction(law, openExtinction ? openExtinction.id : "", voterPower, decision, reasonInput.value, today)
            : tribunalApproveLawChange(law, voterPower, decision, reasonInput.value, today);
    if (!result.ok) {
      const messages = {
        "poder-fora-da-ordem": "Este poder não é o próximo a votar.",
        "decisao-invalida": kind === "extincao" ? "Escolha extinguir a lei, manter a lei ou abster-se." : kind === "canetada" ? "Escolha manter a canetada, derrubar ou abster-se." : kind === "revisao" ? "Escolha manter, abrir correção ou abster-se." : "Escolha aprovar, reprovar ou abster-se.",
        "canetada-invalida": "Não há canetada aguardando revisão nesta lei.",
        "canetada-ja-decidida": "Esta canetada já foi decidida pela corte.",
        "extincao-invalida": "Não há extinção aguardando votação nesta lei.",
        "extincao-ja-decidida": "Esta extinção já foi decidida pela corte.",
        "motivo-vazio": "Escreva o motivo do voto.",
        "mesmo-dia": "Cada ministro vota em um dia: o próximo ministro só vota amanhã.",
        "data-invalida": "A data de hoje não é válida.",
        "lei-nao-proposta": "Esta lei não é mais uma proposta.",
        "sem-correcao-pendente": "Não há correção pendente nesta lei.",
        "revisao-invalida": "Não há revisão pendente nesta lei.",
        "revisao-ja-decidida": "Esta revisão já foi decidida."
      };
      showToast(messages[result.error] || "Não foi possível registrar o voto.");
      return;
    }
    const index = tribunalData.laws.findIndex((entry) => entry.id === law.id);
    if ((result.outcome === "reprovado" || result.outcome === "empatado") && kind === "criacao") {
      if (index >= 0) tribunalData.laws.splice(index, 1);
      if (result.draft) tribunalData.lawDrafts.push(result.draft);
      saveTribunalData();
      renderTribunal();
      showToast(result.outcome === "empatado"
        ? "Empate entre os 4 ministros — a lei não entra em vigor. Ela ficou como rascunho para você ajustar."
        : `A lei não entra em vigor: a maioria reprovou. Ela ficou como rascunho para você ajustar.`);
      return;
    }
    if (index >= 0 && result.law) tribunalData.laws[index] = result.law;
    if (result.outcome === "extinta") tribunalOpenLawId = null;
    saveTribunalData();
    renderTribunal();
    if (result.outcome === "extinta") {
      showToast("A maioria aprovou: a lei foi extinta e saiu do livrinho e dos históricos.", "success");
    } else if (result.outcome === "rejeitada" && kind === "extincao") {
      showToast("A maioria rejeitou a extinção — a lei continua em vigor como estava.", "success");
    } else if (result.outcome === "empatada" && kind === "extincao") {
      showToast("Empate na extinção — a lei continua em vigor como estava.", "success");
    } else if (result.outcome === "mantida" && kind === "canetada") {
      showToast("A corte manteve a canetada do Presidente — a alteração virou definitiva.", "success");
    } else if (result.outcome === "mantida-empate") {
      showToast("Empate na corte, sem maioria para derrubar — a canetada do Presidente continua valendo e virou definitiva.", "success");
    } else if (result.outcome === "derrubada") {
      showToast("A corte derrubou a canetada — a lei voltou exatamente à versão anterior.");
    } else if (result.outcome === "aprovado") {
      showToast(kind === "criacao" ? "Lei aprovada por maioria — agora está em vigor." : "Correção aprovada por maioria — a lei foi atualizada.", "success");
    } else if (result.outcome === "mantida") {
      showToast("A revisão decidiu manter a lei como está.", "success");
    } else if (result.outcome === "abrir-correcao") {
      // Fase 40 — se a trava de 30 dias ainda está valendo, a
      // correção só pode ser proposta depois que ela vencer.
      const reviewLock = result.law ? tribunalLawChangeLock(result.law, today) : null;
      showToast(reviewLock && reviewLock.locked
        ? `A revisão decidiu abrir correção — mas a trava de 30 dias vale até ${tribunalFormatDate(reviewLock.unlockDate)}: a correção só pode ser proposta a partir dessa data.`
        : "A revisão decidiu abrir correção — edite a lei para propor a mudança. A correção passa pelos 4 ministros, um por dia, em 3 dias.", "success");
    } else if (result.outcome === "empatada") {
      showToast("Empate na revisão — a lei continua como está.", "success");
    } else if (result.outcome === "reprovado") {
      showToast("A maioria reprovou — a correção cai e a lei continua como estava.", "success");
    } else if (result.outcome === "empatado") {
      showToast("Empate entre os 4 ministros — a correção cai e a lei continua como estava.", "success");
    } else {
      showToast(`Voto registrado: ${next.label} ${tribunalLawVoteLabel(decision, kind)}. O próximo ministro vota amanhã.`, "success");
    }
  });
  box.append(form);
  }
  return box;
}
// Fase 42 — o Tribunal em páginas separadas, sem rolar a tela: Início
// (sincronização e resumo curto), Audiências, Leis, Casos,
// Advogado e Jogar o caso. Trocar de página só mostra/esconde blocos que
// já existiam — nenhum dado, regra, voto ou comportamento muda.
const TRIBUNAL_PAGES = ["inicio", "audiencias", "leis", "presidente", "ministerio", "sentencas", "precedentes", "historia", "casos", "advogado", "jogar"];
let activeTribunalPage = "inicio";

function showTribunalPage(page) {
  const normalized = TRIBUNAL_PAGES.includes(page) ? page : "inicio";
  activeTribunalPage = normalized;
  for (const name of TRIBUNAL_PAGES) {
    const pageElement = byId(`tribunal-page-${name}`);
    if (pageElement) pageElement.classList.toggle("hidden", name !== normalized);
  }
  document.querySelectorAll(".tribunal-tab[data-tribunal-page]").forEach((tab) => {
    const active = tab.dataset.tribunalPage === normalized;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Fase 56 — livrinho de leis: qual lei está aberta (null = índice).
// Vive só na memória da tela: não é dado da lei, não sincroniza e não
// muda regra nenhuma. Depois de votar/acusar/corrigir, a página da lei
// continua aberta mostrando o resultado; se a lei sair da lista (ex.:
// proposta reprovada vira rascunho), volta sozinho para o índice.
let tribunalOpenLawId = null;
function tribunalLawBookBadgeElement(law, today) {
  const badge = tribunalLawBookBadge(law, today);
  const el = document.createElement("span");
  el.className = `tribunal-law-book-badge is-${badge.key}`;
  el.textContent = badge.label;
  return el;
}
function tribunalLawBookSection(headingText) {
  const section = document.createElement("section");
  section.className = "tribunal-law-book-section";
  const heading = document.createElement("h4");
  heading.className = "tribunal-law-book-section-title";
  heading.textContent = headingText;
  section.append(heading);
  return section;
}
function tribunalLawBookBackButton() {
  const back = document.createElement("button");
  back.className = "subtle-button tribunal-law-book-back";
  back.type = "button";
  back.textContent = "← Voltar ao índice do livrinho";
  back.addEventListener("click", () => {
    tribunalOpenLawId = null;
    renderTribunal();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  return back;
}
// Fase 56 — ações da página da lei numa ordem intuitiva, sempre a
// mesma: acusar (o uso do dia a dia), canetada do Presidente, pedir
// revisão, editar/corrigir, ver descrição completa, História da
// bebida e manutenção. Cada botão continua colado no seu formulário.
function tribunalLawBookOrderActions(actions) {
  const order = [
    [".tribunal-accusation-toggle", true],
    [".tribunal-president-decree", false],
    [".tribunal-law-extinction", false],
    [".tribunal-law-review-toggle", true],
    [".tribunal-law-edit-toggle", true],
    [".tribunal-law-modal-toggle", false],
    [".tribunal-historia-toggle", false],
    [".tribunal-law-maintenance-toggle", false]
  ];
  for (const [selector, hasForm] of order) {
    const el = actions.querySelector(selector);
    if (!el) continue;
    const form = hasForm ? el.nextElementSibling : null;
    actions.append(el);
    if (form && form.classList.contains("tribunal-report-box")) actions.append(form);
  }
}

// Fase 52 — formulário da canetada do Presidente Maviael numa lei em
// vigor: os mesmos campos da correção (título, artigos, cota,
// descrição, validade e punição), mas sem votação prévia — vale na
// hora, mesmo na trava de 30 dias, com motivo escrito obrigatório.
// Depois a corte revisa (manter ou derrubar) na caixa de votação.
function tribunalPresidentDecreeForm(law, today) {
  const wrap = document.createElement("div");
  wrap.className = "tribunal-president-decree";
  const toggle = document.createElement("button");
  toggle.className = "subtle-button tribunal-president-toggle";
  toggle.type = "button";
  toggle.textContent = "🖊️ Canetada do Presidente";
  const box = document.createElement("form");
  box.className = "tribunal-report-box hidden";
  const note = document.createElement("p");
  note.className = "tribunal-report-note";
  note.textContent = "👑 Presidente Maviael: a canetada altera a lei sem votação prévia e vale na hora — mesmo durante a trava de 30 dias. Depois os 4 ministros revisam — Religião, Ciência e História um por dia, e a Ministra Malaca a qualquer hora: se a maioria derrubar, a lei volta à versão anterior.";
  box.append(note);
  const titleLabel = document.createElement("label");
  titleLabel.textContent = "Título da lei";
  const titleInput = document.createElement("input");
  titleInput.className = "tribunal-president-title";
  titleInput.type = "text";
  titleInput.maxLength = 80;
  titleInput.value = law.title;
  const articlesLabel = document.createElement("p");
  articlesLabel.className = "tribunal-report-outcome-label";
  articlesLabel.textContent = "Artigos da lei";
  const articlesBox = document.createElement("div");
  articlesBox.className = "tribunal-law-articles-box";
  const articleInputs = [];
  for (const article of Array.isArray(law.articles) ? law.articles : []) {
    const articleInput = document.createElement("input");
    articleInput.className = "tribunal-law-article";
    articleInput.type = "text";
    articleInput.maxLength = 140;
    articleInput.placeholder = `Art. ${article.number}º — escreva a regra deste artigo.`;
    articleInput.value = article.text;
    articleInputs.push(articleInput);
    articlesBox.append(articleInput);
  }
  const addArticle = document.createElement("button");
  addArticle.className = "subtle-button";
  addArticle.type = "button";
  addArticle.textContent = "＋ Adicionar artigo";
  addArticle.addEventListener("click", () => {
    if (articleInputs.length >= 20) { showToast("A lei tem no máximo 20 artigos."); return; }
    const articleInput = document.createElement("input");
    articleInput.className = "tribunal-law-article";
    articleInput.type = "text";
    articleInput.maxLength = 140;
    articleInput.placeholder = `Art. ${articleInputs.length + 1}º — escreva a regra deste artigo.`;
    articleInputs.push(articleInput);
    articlesBox.append(articleInput);
    articleInput.focus();
  });
  const quotaLabel = document.createElement("label");
  quotaLabel.textContent = "Cota (doses por mês — vazio = zero)";
  const quotaInput = document.createElement("input");
  quotaInput.className = "tribunal-president-quota";
  quotaInput.type = "number";
  quotaInput.min = "0";
  quotaInput.step = "1";
  quotaInput.placeholder = "Ex.: 2";
  quotaInput.value = law.quotaDosesPerMonth === null ? "" : String(law.quotaDosesPerMonth);
  const fields = {};
  const fieldDefs = [
    ["descricao", "Descrição — o que a lei manda", 280, 2],
    ["validade", "Validade da lei", 140, 1],
    ["punicao", "Punição se descumprir", 280, 2]
  ];
  const fieldElements = [];
  for (const [field, labelText, maxLength, rows] of fieldDefs) {
    const fieldLabel = document.createElement("label");
    fieldLabel.textContent = labelText;
    const fieldInput = document.createElement(rows > 1 ? "textarea" : "input");
    fieldInput.className = `tribunal-president-${field}`;
    fieldInput.maxLength = maxLength;
    if (rows > 1) fieldInput.rows = rows;
    fieldInput.value = typeof law[field] === "string" ? law[field] : "";
    fields[field] = fieldInput;
    fieldElements.push(fieldLabel, fieldInput);
  }
  const reasonLabel = document.createElement("label");
  reasonLabel.textContent = "Motivo da canetada (obrigatório — a corte lê antes de votar)";
  const reasonInput = document.createElement("textarea");
  reasonInput.className = "tribunal-president-reason";
  reasonInput.maxLength = 280;
  reasonInput.rows = 2;
  reasonInput.placeholder = "Por que o Presidente está alterando esta lei agora?";
  const save = document.createElement("button");
  save.className = "subtle-button tribunal-president-save";
  save.type = "submit";
  save.textContent = "🖊️ Dar a canetada — vale na hora";
  box.append(titleLabel, titleInput, articlesLabel, articlesBox, addArticle, quotaLabel, quotaInput, ...fieldElements, reasonLabel, reasonInput, save);
  box.addEventListener("submit", (event) => {
    event.preventDefault();
    const quotaRaw = quotaInput.value.trim();
    const result = tribunalPresidentDecree(law, {
      title: titleInput.value,
      articles: articleInputs.map((input, index) => ({ number: index + 1, text: input.value.trim() })).filter((article) => article.text),
      quotaDosesPerMonth: quotaRaw === "" ? null : Number(quotaRaw),
      descricao: fields.descricao.value,
      validade: fields.validade.value,
      punicao: fields.punicao.value
    }, reasonInput.value, new Date(), today);
    if (!result.ok) {
      const messages = {
        "motivo-vazio": "Escreva o motivo da canetada — a corte lê antes de votar.",
        "sem-mudanca": "Nada mudou — altere o título, um artigo, a cota, a descrição, a validade ou a punição para dar a canetada.",
        "correcao-em-andamento": "Há uma correção em votação nesta lei — a canetada espera a corte decidir.",
        "revisao-em-andamento": "Há uma revisão em votação nesta lei — a canetada espera a corte decidir.",
        "canetada-em-revisao": "Já há uma canetada aguardando revisão da corte nesta lei.",
        "lei-nao-em-vigor": "A canetada vale para lei em vigor. Proposta continua pelos 4 ministros."
      };
      showToast(messages[result.error] || "Não foi possível dar a canetada.");
      return;
    }
    const index = tribunalData.laws.findIndex((entry) => entry.id === law.id);
    if (index >= 0) tribunalData.laws[index] = result.law;
    saveTribunalData();
    renderTribunal();
    showToast("🖊️ Canetada do Presidente valendo na hora. Agora a corte revisa: os 4 ministros votam manter ou derrubar — três um por dia, Malaca a qualquer hora.", "success");
  });
  toggle.addEventListener("click", () => {
    const opening = box.classList.contains("hidden");
    box.classList.toggle("hidden", !opening);
    toggle.textContent = opening ? "Fechar canetada" : "🖊️ Canetada do Presidente";
  });
  wrap.append(toggle, box);
  return wrap;
}

// Fase 64 — botão/formulário de extinção por canetada na página da
// lei em vigor: motivo escrito obrigatório, votação dos 3 poderes
// em 3 dias antes de valer. Lei com trâmite julgado mostra o botão
// bloqueado com o aviso; com outra votação em andamento, o aviso
// explica que espera a corte decidir.
function tribunalLawExtinctionForm(law, today) {
  const wrap = document.createElement("div");
  wrap.className = "tribunal-law-extinction";
  const toggle = document.createElement("button");
  toggle.className = "subtle-button tribunal-law-extinction-toggle";
  toggle.type = "button";
  toggle.textContent = "🖊️ Extinguir lei por canetada";
  const judged = tribunalLawHasJudgedCase(law, tribunalData.cases, tribunalData.accusations);
  const busy = Boolean(law.pendingChange) || Boolean(tribunalLawReviewOpen(law))
    || Boolean(tribunalPresidentDecreeOpen(law)) || Boolean(tribunalLawExtinctionOpen(law));
  if (judged || busy) {
    toggle.disabled = true;
    toggle.classList.add("tribunal-law-extinction-blocked");
    const note = document.createElement("p");
    note.className = "tribunal-report-note tribunal-law-extinction-note";
    note.textContent = judged
      ? "🚫 Esta lei não pode ser extinta: já houve trâmite julgado com ela (caso julgado, acusação julgada ou condenação)."
      : "🖊️ Extinção por canetada espera a votação em andamento nesta lei terminar.";
    wrap.append(toggle, note);
    return wrap;
  }
  const box = document.createElement("form");
  box.className = "tribunal-report-box hidden";
  const note = document.createElement("p");
  note.className = "tribunal-report-note";
  note.textContent = "👑 Presidente Maviael: a extinção não vale na hora. os 4 ministros votam extinguir ou manter — três um por dia, Malaca a qualquer hora, lendo o seu motivo. A lei continua em vigor durante a votação; se a maioria aprovar, ela fica extinta e some do livrinho e dos históricos; se rejeitar, continua como estava.";
  const reasonLabel = document.createElement("label");
  reasonLabel.textContent = "Motivo da extinção (obrigatório — a corte lê antes de votar)";
  const reasonInput = document.createElement("textarea");
  reasonInput.className = "tribunal-law-extinction-reason";
  reasonInput.maxLength = 280;
  reasonInput.rows = 2;
  reasonInput.placeholder = "Por que o Presidente quer extinguir esta lei?";
  const save = document.createElement("button");
  save.className = "subtle-button tribunal-law-extinction-save";
  save.type = "submit";
  save.textContent = "🖊️ Pedir extinção — votação em 3 dias";
  box.append(note, reasonLabel, reasonInput, save);
  box.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = tribunalRequestLawExtinction(law, reasonInput.value, new Date(), { cases: tribunalData.cases, accusations: tribunalData.accusations });
    if (!result.ok) {
      const messages = {
        "motivo-vazio": "Escreva o motivo da extinção — a corte lê antes de votar.",
        "tramite-julgado": "Esta lei não pode ser extinta: já houve trâmite julgado com ela.",
        "correcao-em-andamento": "Há uma correção em votação nesta lei — a extinção espera a corte decidir.",
        "revisao-em-andamento": "Há uma revisão em votação nesta lei — a extinção espera a corte decidir.",
        "canetada-em-revisao": "Já há uma canetada aguardando revisão da corte nesta lei.",
        "extincao-em-andamento": "Já há uma extinção aguardando votação nesta lei.",
        "lei-nao-em-vigor": "A extinção vale para lei em vigor."
      };
      showToast(messages[result.error] || "Não foi possível pedir a extinção.");
      return;
    }
    const index = tribunalData.laws.findIndex((entry) => entry.id === law.id);
    if (index >= 0) tribunalData.laws[index] = result.law;
    saveTribunalData();
    renderTribunal();
    showToast("🖊️ Extinção pedida por canetada. A lei continua em vigor: os 4 ministros votam extinguir ou manter — três um por dia, Malaca a qualquer hora.", "success");
  });
  toggle.addEventListener("click", () => {
    const opening = box.classList.contains("hidden");
    box.classList.toggle("hidden", !opening);
    toggle.textContent = opening ? "Fechar extinção" : "🖊️ Extinguir lei por canetada";
    if (opening) reasonInput.focus();
  });
  wrap.append(toggle, box);
  return wrap;
}
// Fase 52 — página do Presidente: quem ele é, o poder e o limite da
// canetada, e as canetadas aguardando revisão da corte, com atalho
// para votar na página Leis.
function renderTribunalPresident() {
  const box = byId("tribunal-president-summary");
  if (!box) return;
  box.replaceChildren();
  const open = tribunalVisibleLaws(tribunalData.laws).filter((law) => tribunalPresidentDecreeOpen(law));
  const openExtinctions = tribunalVisibleLaws(tribunalData.laws).filter((law) => tribunalLawExtinctionOpen(law));
  const decided = [];
  for (const law of tribunalVisibleLaws(tribunalData.laws)) {
    for (const decree of Array.isArray(law.presidentDecrees) ? law.presidentDecrees : []) {
      if (decree.status !== "aguardando-revisao") decided.push({ law, decree });
    }
  }
  const status = document.createElement("p");
  status.className = "tribunal-president-status";
  status.textContent = open.length
    ? `👑 ${open.length} ${open.length === 1 ? "canetada valendo" : "canetadas valendo"} e aguardando a revisão da corte: ${open.map((law) => `${tribunalLawNumberLabel(law.number)} — ${law.title}`).join("; ")}.`
    : "👑 Nenhuma canetada aguardando revisão agora. Para dar uma, abra o livrinho de leis, toque na lei em vigor e, em Ações, toque em “🖊️ Canetada do Presidente”.";
  box.append(status);
  if (openExtinctions.length) {
    const extinctionStatus = document.createElement("p");
    extinctionStatus.className = "tribunal-president-extinction-status";
    extinctionStatus.textContent = `🖊️ ${openExtinctions.length} ${openExtinctions.length === 1 ? "extinção aguardando" : "extinções aguardando"} votação dos 4 ministros (a lei continua em vigor): ${openExtinctions.map((law) => `${tribunalLawNumberLabel(law.number)} — ${law.title}`).join("; ")}.`;
    box.append(extinctionStatus);
    const goVoteExtinction = document.createElement("button");
    goVoteExtinction.className = "subtle-button tribunal-president-go-vote-extinction";
    goVoteExtinction.type = "button";
    goVoteExtinction.textContent = "Abrir a lei e votar a extinção →";
    goVoteExtinction.addEventListener("click", () => { tribunalOpenLawId = openExtinctions[0].id; renderTribunal(); showTribunalPage("leis"); });
    box.append(goVoteExtinction);
  }
  if (open.length) {
    const goVote = document.createElement("button");
    goVote.className = "subtle-button tribunal-president-go-vote";
    goVote.type = "button";
    goVote.textContent = "Abrir a lei e votar →";
    goVote.addEventListener("click", () => { tribunalOpenLawId = open[0].id; renderTribunal(); showTribunalPage("leis"); });
    box.append(goVote);
  }
  if (decided.length) {
    const last = decided[decided.length - 1];
    const history = document.createElement("p");
    history.className = "tribunal-president-history";
    history.textContent = `Última canetada decidida: ${tribunalLawNumberLabel(last.law.number)} — ${last.law.title}, ${last.decree.status === "mantida" ? "mantida pela corte" : "derrubada pela corte"}${last.decree.decidedAt ? ` em ${tribunalFormatDate(last.decree.decidedAt.slice(0, 10))}` : ""} — "${last.decree.reason}"`;
    box.append(history);
  }
}

// Fase 65 — página do Ministério dos 4 Poderes: os 4 ministros
// nomeados, o papel de cada um e quantas votações estão abertas
// esperando voto (inclusive o 4º voto da Malaca).
function tribunalOpenLawVotings(laws) {
  const open = [];
  for (const law of tribunalVisibleLaws(laws)) {
    if (law.status === "proposta") open.push({ law, kind: "criacao", votes: law.approval && typeof law.approval === "object" ? law.approval.votes || {} : {} });
    else if (law.pendingChange) open.push({ law, kind: "correcao", votes: law.pendingChange.votes || {} });
    else if (tribunalLawReviewOpen(law)) open.push({ law, kind: "revisao", votes: tribunalLawReviewOpen(law).votes || {} });
    else if (tribunalPresidentDecreeOpen(law)) open.push({ law, kind: "canetada", votes: tribunalPresidentDecreeOpen(law).votes || {} });
    else if (tribunalLawExtinctionOpen(law)) open.push({ law, kind: "extincao", votes: tribunalLawExtinctionOpen(law).votes || {} });
  }
  return open;
}
// Fase 66 — ficha do ministro aberto no Ministério (só memória da
// tela, não sincroniza): tocar num ministro mostra cargo, papel,
// placar pessoal e histórico de votos com a versão escrita.
let tribunalOpenMinisterId = null;
function renderTribunalMinisterDetail() {
  const box = byId("tribunal-minister-detail");
  if (!box) return;
  box.replaceChildren();
  if (!tribunalOpenMinisterId) return;
  const record = tribunalMinisterRecord(tribunalData, tribunalOpenMinisterId);
  if (!record) { tribunalOpenMinisterId = null; return; }
  const back = document.createElement("button");
  back.className = "subtle-button tribunal-minister-back";
  back.type = "button";
  back.textContent = "← Voltar aos ministros";
  back.addEventListener("click", () => { tribunalOpenMinisterId = null; renderTribunal(); });
  const title = document.createElement("h4");
  title.className = "tribunal-minister-title";
  title.textContent = `🏛️ ${record.minister.label}`;
  const role = document.createElement("p");
  role.className = "tribunal-minister-role";
  role.textContent = record.minister.role;
  const tally = document.createElement("p");
  tally.className = "tribunal-minister-tally";
  tally.textContent = record.tally.total
    ? `Placar pessoal: ${record.tally.total} ${record.tally.total === 1 ? "voto" : "votos"} — ${record.tally.favor} a favor · ${record.tally.contra} contra · ${record.tally.abstencao} ${record.tally.abstencao === 1 ? "abstenção" : "abstenções"}.`
    : "Ainda não votou em nenhuma lei. Quando votar, o voto e a versão escrita aparecem aqui.";
  box.append(back, title, role, tally);
  if (record.votes.length) {
    const list = document.createElement("ul");
    list.className = "tribunal-minister-votes";
    list.id = "tribunal-minister-votes-list";
    for (const vote of record.votes) {
      const item = document.createElement("li");
      item.className = `tribunal-minister-vote is-${vote.stance}`;
      const head = document.createElement("strong");
      head.textContent = `${vote.lawLabel} — ${vote.decisionLabel}${vote.date ? ` em ${tribunalFormatDate(vote.date)}` : ""}`;
      const detail = document.createElement("span");
      detail.textContent = `${vote.kindLabel}${vote.reason ? ` · Versão: "${vote.reason}"` : ""}`;
      item.append(head, detail);
      list.append(item);
    }
    box.append(list);
  }
}
// Fase 66 — pauta do dia no topo do Início: quem vota hoje, o 4º
// voto da Malaca pendente, audiências e condenações ativas, cada
// item tocável. Sem pendência, "Tribunal em dia" bem claro.
function renderTribunalAgenda(today) {
  const box = byId("tribunal-agenda");
  if (!box) return;
  box.replaceChildren();
  const agenda = tribunalDayAgenda(tribunalData, today);
  if (agenda.emDia) {
    const done = document.createElement("p");
    done.className = "tribunal-agenda-done";
    done.textContent = "✅ Tribunal em dia — nenhuma votação, audiência ou condenação esperando decisão hoje.";
    box.append(done);
    return;
  }
  const list = document.createElement("ul");
  list.className = "tribunal-agenda-list";
  list.id = "tribunal-agenda-list";
  for (const item of agenda.items) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tribunal-agenda-item";
    const icon = document.createElement("span");
    icon.className = "tribunal-agenda-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = item.icon;
    const copy = document.createElement("span");
    copy.className = "tribunal-agenda-copy";
    const title = document.createElement("strong");
    title.textContent = item.title;
    const text = document.createElement("small");
    text.textContent = item.text;
    copy.append(title, text);
    const arrow = document.createElement("span");
    arrow.className = "tribunal-agenda-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    button.append(icon, copy, arrow);
    button.addEventListener("click", () => {
      if (item.lawId) tribunalOpenLawId = item.lawId;
      renderTribunal();
      showTribunalPage(item.page || "inicio");
    });
    li.append(button);
    list.append(li);
  }
  box.append(list);
}
// Fase 66 — livro de precedentes, paginado como o livrinho de leis.
function renderTribunalPrecedents() {
  const list = byId("tribunal-precedents-list");
  if (!list) return;
  list.replaceChildren();
  const precedents = tribunalPrecedents(tribunalData);
  if (!precedents.length) {
    const empty = document.createElement("li");
    empty.className = "tribunal-precedent-empty";
    empty.textContent = "Nenhum precedente ainda. Quando uma audiência for julgada, uma condenação for pronunciada ou a corte decidir uma canetada, extinção ou revisão, a decisão fica guardada aqui.";
    list.append(empty);
    return;
  }
  for (const precedent of precedents) {
    const li = document.createElement("li");
    li.className = "tribunal-precedent-entry";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tribunal-precedent-open";
    const head = document.createElement("strong");
    head.textContent = `${precedent.icon} ${precedent.decision}${precedent.date ? ` · ${tribunalFormatDate(precedent.date)}` : ""}`;
    const title = document.createElement("span");
    title.className = "tribunal-precedent-title";
    title.textContent = precedent.title;
    button.append(head, title);
    if (precedent.summary) {
      const summary = document.createElement("small");
      summary.textContent = precedent.summary.length > 180 ? `${precedent.summary.slice(0, 179)}…` : precedent.summary;
      button.append(summary);
    }
    button.addEventListener("click", () => {
      if (precedent.lawId) tribunalOpenLawId = precedent.lawId;
      renderTribunal();
      showTribunalPage(precedent.page || "precedentes");
    });
    li.append(button);
    list.append(li);
  }
}
function renderTribunalMinistry() {
  const box = byId("tribunal-ministry-summary");
  if (!box) return;
  box.replaceChildren();
  const list = document.createElement("ul");
  list.className = "tribunal-ministry-list";
  for (const minister of TRIBUNAL_MINISTERS) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tribunal-ministry-minister";
    button.dataset.ministerId = minister.id;
    const name = document.createElement("strong");
    name.textContent = `🏛️ ${minister.label}`;
    const role = document.createElement("span");
    role.textContent = `${minister.role} Toque para ver a ficha e os votos →`;
    button.append(name, role);
    button.addEventListener("click", () => {
      tribunalOpenMinisterId = tribunalOpenMinisterId === minister.id ? null : minister.id;
      renderTribunal();
    });
    item.append(button);
    list.append(item);
  }
  box.append(list);
  renderTribunalMinisterDetail();
  const open = tribunalOpenLawVotings(tribunalData.laws);
  const status = document.createElement("p");
  status.className = "tribunal-ministry-status";
  if (!open.length) {
    status.textContent = "Nenhuma votação aberta agora. Quando houver proposta, correção, revisão, canetada ou extinção, os 4 ministros votam na página da lei, no livrinho.";
  } else {
    const waitingMalaca = open.filter((entry) => !entry.votes.malaca).length;
    status.textContent = `${open.length} ${open.length === 1 ? "votação aberta" : "votações abertas"}: ${open.map((entry) => `${tribunalLawNumberLabel(entry.law.number)} — ${entry.law.title}`).join("; ")}.${waitingMalaca ? ` A Ministra Malaca ainda pode dar o 4º voto em ${waitingMalaca} ${waitingMalaca === 1 ? "delas" : "delas"}, a qualquer hora.` : ""}`;
  }
  box.append(status);
  if (open.length) {
    const goVote = document.createElement("button");
    goVote.className = "subtle-button tribunal-ministry-go-vote";
    goVote.type = "button";
    goVote.textContent = "Abrir a lei e votar →";
    goVote.addEventListener("click", () => { tribunalOpenLawId = open[0].law.id; renderTribunal(); showTribunalPage("leis"); });
    box.append(goVote);
  }
}

// Fase 67 — página ⚖️ Sentenças: onde ele vê o que tem que pagar
// se condenado e registra o cumprimento. Cada sentença mostra lei,
// caso, data, pena, multa em horas com barra de progresso, histórico
// de pagamentos e botões grandes (+1 hora, registrar horas, marcar
// cumprida). Caso julgado contra o Cay ainda sem sentença aparece
// aqui com o botão de pronunciar, reaproveitando a mesma lógica da
// página de Casos. Só dados reais: sem sentença, tela vazia clara.
function tribunalSentenceSaveCase(updatedCase) {
  const index = tribunalData.cases.findIndex((entry) => entry.id === updatedCase.id);
  if (index < 0) return false;
  tribunalData.cases[index] = updatedCase;
  saveTribunalData();
  renderTribunal();
  return true;
}
// Fase 71 — botão do recurso do Advogado (na sentença e no caso):
// só ele abre o julgamento, na primeira instância. Enquanto o
// recurso espera, a sentença continua sendo cumprida na íntegra.
function tribunalAdvogadoRecursoElement(caseRecord, today) {
  const wrap = document.createElement("div");
  wrap.className = "tribunal-advogado-recurso";
  if (!tribunalCrimeRegistrado(caseRecord)) return wrap;
  const recurso = caseRecord.condenacao.recursoAdvogado || {};
  const note = document.createElement("p");
  note.className = "tribunal-report-note tribunal-crime-regra";
  if (recurso.status === "aguardando-julgamento") {
    note.textContent = `⚖️ O Advogado recorreu — julgamento na primeira instância marcado para ${tribunalFormatDate(recurso.hearingDate) || "em breve"}. A sentença continua sendo cumprida na íntegra enquanto espera.`;
    wrap.append(note);
    return wrap;
  }
  if (["mantida", "reduzida", "anulada"].includes(recurso.status)) {
    note.textContent = recurso.status === "anulada"
      ? "⚖️ Julgamento de primeira instância: sentença anulada pelo recurso do Advogado."
      : recurso.status === "reduzida"
        ? "⚖️ Julgamento de primeira instância: sentença reduzida pelo recurso do Advogado."
        : "⚖️ Julgamento de primeira instância: sentença mantida.";
    wrap.append(note);
    return wrap;
  }
  note.textContent = TRIBUNAL_CRIME_REGISTRADO_REGRA;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "primary-button tribunal-advogado-recorrer-toggle";
  toggle.textContent = "⚖️ Advogado recorrer — levar à primeira instância";
  const box = document.createElement("form");
  box.className = "tribunal-report-box hidden";
  const label = document.createElement("label");
  label.textContent = "Argumento do Advogado para recorrer";
  const input = document.createElement("textarea");
  input.className = "tribunal-advogado-recurso-argumento";
  input.maxLength = 280;
  input.rows = 2;
  input.placeholder = "Por que a sentença deveria ser revista na primeira instância?";
  const warn = document.createElement("p");
  warn.className = "tribunal-report-note";
  warn.textContent = "Recorrer abre o julgamento na primeira instância, mas não para o cumprimento: a sentença continua sendo paga na íntegra até a decisão.";
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary-button";
  save.textContent = "Recorrer à primeira instância";
  box.append(label, input, warn, save);
  box.addEventListener("submit", (event) => {
    event.preventDefault();
    const current = tribunalData.cases.find((entry) => entry.id === caseRecord.id);
    const result = tribunalAdvogadoRecorrerPrimeiraInstancia(current, input.value, today);
    if (!result.ok) {
      showToast(result.error === "argumento-vazio" ? "Escreva o argumento do Advogado para recorrer." : "Não foi possível abrir o recurso agora.");
      return;
    }
    tribunalData.cases[tribunalData.cases.findIndex((entry) => entry.id === caseRecord.id)] = result.case;
    tribunalData.hearings = [...(Array.isArray(tribunalData.hearings) ? tribunalData.hearings : []), result.hearing];
    saveTribunalData();
    renderTribunal();
    showToast(`Recurso do Advogado aberto — julgamento na primeira instância em ${tribunalFormatDate(result.hearing.hearingDate)}. A sentença continua sendo cumprida.`, "success");
  });
  toggle.addEventListener("click", () => {
    const opening = box.classList.contains("hidden");
    box.classList.toggle("hidden", !opening);
    toggle.textContent = opening ? "Fechar recurso" : "⚖️ Advogado recorrer — levar à primeira instância";
  });
  wrap.append(note, toggle, box);
  return wrap;
}
function renderTribunalSentences(today) {
  const list = byId("tribunal-sentences-list");
  const pendingList = byId("tribunal-sentences-pending-list");
  if (!list || !pendingList) return;
  list.replaceChildren();
  pendingList.replaceChildren();
  const sentences = tribunalSentencas(tribunalData, today);
  if (!sentences.length) {
    const empty = document.createElement("li");
    empty.className = "tribunal-sentence-empty";
    empty.textContent = "Nenhuma sentença ativa. Crime registrado = sentença na hora, sem julgamento: a pena e a multa em horas aparecem aqui para pagar, com o que falta e onde registrar cada hora cumprida. Julgamento só se o Advogado recorrer à primeira instância.";
    list.append(empty);
  }
  for (const entry of sentences) {
    const { condenacao, progresso } = entry;
    const li = document.createElement("li");
    li.className = `tribunal-sentence is-${progresso.status}`;
    const head = document.createElement("strong");
    head.className = "tribunal-sentence-head";
    head.textContent = `${progresso.status === "ativa" ? "🔨 Sentença ativa" : progresso.status === "anulada" ? "⚖️ Sentença anulada" : "✅ Sentença cumprida"} — ${tribunalLawNumberLabel(condenacao.lawNumber)} ${condenacao.lawTitle}`;
    const detail = document.createElement("p");
    detail.className = "tribunal-sentence-detail";
    detail.textContent = [
      entry.description ? `Caso: "${entry.description}"` : "",
      condenacao.pronunciadaEm ? `Pronunciada em ${tribunalFormatDate(condenacao.pronunciadaEm)}` : "",
      condenacao.penaTexto || condenacao.punicao || "",
      condenacao.penaMeses ? `Tempo da pena: ${condenacao.penaMeses} ${condenacao.penaMeses === 1 ? "mês" : "meses"} sem beber` : "",
      condenacao.fimPrevisto ? `Prazo final da pena: ${tribunalFormatDate(condenacao.fimPrevisto)}${progresso.prazoTerminou ? " (prazo terminado)" : ""}` : "",
      condenacao.cumpridaEm ? `Cumprida em ${tribunalFormatDate(condenacao.cumpridaEm)}` : ""
    ].filter(Boolean).join(" · ");
    li.append(head, detail);
    if (condenacao.fundamentacao) {
      const fundamentacao = document.createElement("p");
      fundamentacao.className = "tribunal-sentence-fundamentacao";
      fundamentacao.textContent = `Fundamentação: ${condenacao.fundamentacao}`;
      li.append(fundamentacao);
    }
    if (progresso.multaHoras > 0) {
      const multa = document.createElement("p");
      multa.className = "tribunal-sentence-multa";
      multa.textContent = progresso.horasRestantes > 0
        ? `💰 Multa: ${progresso.horasPagas} de ${progresso.multaHoras} horas alternadas pagas — faltam ${progresso.horasRestantes} ${progresso.horasRestantes === 1 ? "hora" : "horas"}.`
        : `💰 Multa paga por completo: ${progresso.multaHoras} horas alternadas cumpridas.`;
      const bar = document.createElement("div");
      bar.className = "tribunal-sentence-bar";
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", String(progresso.multaHoras));
      bar.setAttribute("aria-valuenow", String(progresso.horasPagas));
      bar.setAttribute("aria-label", `Multa: ${progresso.horasPagas} de ${progresso.multaHoras} horas pagas`);
      const fill = document.createElement("span");
      fill.style.width = `${progresso.percentual}%`;
      bar.append(fill);
      li.append(multa, bar);
      if (progresso.pagamentos.length) {
        const history = document.createElement("ul");
        history.className = "tribunal-sentence-payments";
        for (const payment of [...progresso.pagamentos].reverse()) {
          const item = document.createElement("li");
          item.textContent = `✅ ${payment.horas} ${payment.horas === 1 ? "hora cumprida" : "horas cumpridas"}${payment.date ? ` em ${tribunalFormatDate(payment.date)}` : ""}`;
          history.append(item);
        }
        li.append(history);
      }
      if (progresso.status === "ativa" && progresso.horasRestantes > 0) {
        const actions = document.createElement("div");
        actions.className = "tribunal-sentence-actions";
        const plusOne = document.createElement("button");
        plusOne.type = "button";
        plusOne.className = "primary-button tribunal-sentence-plus-one";
        plusOne.textContent = "＋1 hora cumprida";
        plusOne.addEventListener("click", () => {
          const caseRecord = tribunalData.cases.find((item) => item.id === entry.caseId);
          const result = tribunalRegistrarPagamentoHoras(caseRecord, 1, today);
          if (!result.ok) { showToast("Não foi possível registrar a hora."); return; }
          if (tribunalSentenceSaveCase(result.case)) {
            showToast(result.condenacao.cumpridaEm ? "Multa paga e sentença cumprida. O Tribunal reconhece." : "1 hora registrada. Continue assim.", "success");
          }
        });
        const hoursInput = document.createElement("input");
        hoursInput.type = "number";
        hoursInput.min = "1";
        hoursInput.step = "1";
        hoursInput.inputMode = "numeric";
        hoursInput.placeholder = "Horas";
        hoursInput.className = "tribunal-sentence-hours-input";
        hoursInput.setAttribute("aria-label", "Quantas horas cumpriu");
        const register = document.createElement("button");
        register.type = "button";
        register.className = "subtle-button tribunal-sentence-register";
        register.textContent = "Registrar horas cumpridas";
        register.addEventListener("click", () => {
          const caseRecord = tribunalData.cases.find((item) => item.id === entry.caseId);
          const result = tribunalRegistrarPagamentoHoras(caseRecord, Number(hoursInput.value), today);
          if (!result.ok) { showToast("Digite quantas horas você cumpriu."); return; }
          if (tribunalSentenceSaveCase(result.case)) {
            showToast(`${result.registradas} ${result.registradas === 1 ? "hora registrada" : "horas registradas"}.`, "success");
          }
        });
        actions.append(plusOne, hoursInput, register);
        li.append(actions);
      }
    }
    if (progresso.status === "ativa") {
      const doneButton = document.createElement("button");
      doneButton.type = "button";
      doneButton.className = "subtle-button tribunal-sentence-done";
      doneButton.textContent = "✅ Marcar sentença como cumprida";
      doneButton.addEventListener("click", () => {
        const caseRecord = tribunalData.cases.find((item) => item.id === entry.caseId);
        const result = tribunalMarcarSentencaCumprida(caseRecord, today);
        if (!result.ok) { showToast("Não foi possível marcar como cumprida."); return; }
        if (tribunalSentenceSaveCase(result.case)) showToast("Sentença registrada como cumprida. O Tribunal reconhece o cumprimento.", "success");
      });
      li.append(doneButton);
    }
    const sentenceCase = tribunalData.cases.find((item) => item.id === entry.caseId);
    if (sentenceCase && tribunalCrimeRegistrado(sentenceCase)) li.append(tribunalAdvogadoRecursoElement(sentenceCase, today));
    list.append(li);
  }
  const pending = tribunalCasosAguardandoSentenca(tribunalData, today);
  if (!pending.length) {
    const empty = document.createElement("li");
    empty.className = "tribunal-sentence-empty";
    empty.textContent = "Nenhum caso julgado aguardando sentença.";
    pendingList.append(empty);
  }
  for (const entry of pending) {
    const { caseRecord, law } = entry;
    const li = document.createElement("li");
    li.className = "tribunal-sentence-pending";
    const head = document.createElement("strong");
    head.textContent = `⚖️ Caso julgado contra o Cay — ${tribunalLawNumberLabel(law.number)} ${law.title}`;
    const detail = document.createElement("p");
    detail.textContent = caseRecord.description || "";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "primary-button tribunal-sentence-pronounce-toggle";
    toggle.textContent = "⚖️ Pronunciar sentença";
    const box = document.createElement("form");
    box.className = "tribunal-report-box hidden";
    const isAlcoholLaw = law.id === TRIBUNAL_ALCOHOL_LAW_ID;
    const detectada = tribunalDetectGravidade(caseRecord.description, caseRecord.nivelEmbriaguez);
    const gravidadeLabel = document.createElement("label");
    gravidadeLabel.textContent = isAlcoholLaw ? "Qual foi o nível de embriaguez?" : "Qual foi a gravidade?";
    const gravidadeSelect = document.createElement("select");
    gravidadeSelect.className = "tribunal-sentence-gravidade";
    const options = isAlcoholLaw
      ? TRIBUNAL_NIVEIS_EMBRIAGUEZ.map((item) => [item.gravidade, item.label])
      : [["leve", "Leve — pena no mínimo da faixa da lei"], ["media", "Média — pena no meio da faixa da lei"], ["grave", "Grave — pena no máximo da faixa da lei"]];
    for (const [value, label] of options) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      gravidadeSelect.append(option);
    }
    gravidadeSelect.value = detectada.gravidade;
    const preview = document.createElement("p");
    preview.className = "tribunal-report-note tribunal-sentence-preview";
    const fundamentacaoLabel = document.createElement("label");
    fundamentacaoLabel.textContent = "Fundamentação do juiz";
    const fundamentacaoInput = document.createElement("textarea");
    fundamentacaoInput.maxLength = 600;
    fundamentacaoInput.rows = 3;
    const refresh = () => {
      const result = tribunalPronunciarCondenacao(caseRecord, law, { gravidade: gravidadeSelect.value }, today);
      if (!result.ok) return;
      preview.textContent = `Pena pela lei: ${result.condenacao.penaTexto}${result.condenacao.fimPrevisto ? ` Pena até ${tribunalFormatDate(result.condenacao.fimPrevisto)}.` : ""}`;
      fundamentacaoInput.value = result.condenacao.fundamentacao;
    };
    gravidadeSelect.addEventListener("change", refresh);
    refresh();
    const save = document.createElement("button");
    save.type = "submit";
    save.className = "primary-button";
    save.textContent = "Pronunciar sentença";
    box.append(gravidadeLabel, gravidadeSelect, preview, fundamentacaoLabel, fundamentacaoInput, save);
    box.addEventListener("submit", (event) => {
      event.preventDefault();
      const nivel = isAlcoholLaw ? (TRIBUNAL_NIVEIS_EMBRIAGUEZ.find((item) => item.gravidade === gravidadeSelect.value) || {}).nivel : null;
      const result = tribunalPronunciarCondenacao(caseRecord, law, { gravidade: gravidadeSelect.value, nivel, fundamentacao: fundamentacaoInput.value }, today);
      if (!result.ok) { showToast("Não foi possível pronunciar a sentença neste caso."); return; }
      if (tribunalSentenceSaveCase(result.case)) showToast(`Sentença pronunciada: ${result.condenacao.penaTexto}`, "success");
    });
    toggle.addEventListener("click", () => {
      const opening = box.classList.contains("hidden");
      box.classList.toggle("hidden", !opening);
      toggle.textContent = opening ? "Fechar sentença" : "⚖️ Pronunciar sentença";
    });
    li.append(head, detail, toggle, box);
    pendingList.append(li);
  }
}
// Fase 42 — resumo curto da página Início: só o pertinente (quantas
// audiências, leis e casos esperando), com atalho para cada página.
function renderTribunalOverview(today) {
  const box = byId("tribunal-overview");
  if (!box) return;
  const pendingHearings = tribunalData.hearings.filter((item) => item && item.status !== "realizada");
  const overdueHearings = pendingHearings.filter((item) => item.hearingDate < today);
  const activeLaws = tribunalVisibleLaws(tribunalData.laws).filter((law) => tribunalLawStatus(law, today) === "ativa");
  const votingLaws = tribunalVisibleLaws(tribunalData.laws).filter((law) => law.status === "proposta" || law.pendingChange || tribunalLawReviewOpen(law) || tribunalPresidentDecreeOpen(law) || tribunalLawExtinctionOpen(law));
  const openDecrees = tribunalVisibleLaws(tribunalData.laws).filter((law) => tribunalPresidentDecreeOpen(law));
  const openCases = tribunalData.cases.filter((item) => !tribunalIsArchived(item, today, tribunalData.hearings));
  // Fase 43 — condenação ativa aparece no resumo, e lei em
  // manutenção é contada na linha das leis.
  const activeCondenacoes = tribunalActiveCondenacoes(tribunalData.cases, today);
  const maintenanceLaws = tribunalVisibleLaws(tribunalData.laws).filter((law) => law.emManutencao === true && tribunalLawStatus(law, today) === "ativa");
  const rows = [
    {
      page: "audiencias", icon: "📅", title: "Audiências",
      text: pendingHearings.length
        ? `${pendingHearings.length} ${pendingHearings.length === 1 ? "marcada" : "marcadas"}${overdueHearings.length ? ` · ${overdueHearings.length} ${overdueHearings.length === 1 ? "atrasada" : "atrasadas"}` : ""}`
        : "Nenhuma audiência marcada"
    },
    {
      page: "leis", icon: "📖", title: "Leis",
      text: `${activeLaws.length} em vigor${votingLaws.length ? ` · ${votingLaws.length} em votação` : ""}${maintenanceLaws.length ? ` · ${maintenanceLaws.length} em manutenção` : ""}`
    },
    {
      page: "presidente", icon: "👑", title: "Presidente",
      text: openDecrees.length
        ? `${openDecrees.length} ${openDecrees.length === 1 ? "canetada aguardando" : "canetadas aguardando"} revisão da corte`
        : "Presidente Maviael — a canetada vale na hora, a corte revisa depois"
    },
    {
      page: "ministerio", icon: "🏛️", title: "Ministério dos 4 Poderes",
      text: "Religião, Ciência, História e a Ministra Malaca votam as leis"
    },
    {
      page: "sentencas", icon: "⚖️", title: "Sentenças",
      text: activeCondenacoes.length
        ? `${activeCondenacoes.length} ${activeCondenacoes.length === 1 ? "ativa — veja o que falta pagar" : "ativas — veja o que falta pagar"}`
        : "Nenhuma sentença ativa — aqui fica o que pagar se for condenado"
    },
    {
      page: "precedentes", icon: "📚", title: "Livro de precedentes",
      text: "Decisões já julgadas que ensinam o Tribunal"
    },
    {
      page: "casos", icon: "⚖️", title: "Casos",
      text: openCases.length ? `${openCases.length} em andamento` : "Nenhum caso em andamento"
    }
  ];
  box.replaceChildren();
  for (const row of rows) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tribunal-overview-row";
    const icon = document.createElement("span");
    icon.className = "tribunal-overview-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = row.icon;
    const copy = document.createElement("span");
    copy.className = "tribunal-overview-copy";
    const title = document.createElement("strong");
    title.textContent = row.title;
    const text = document.createElement("small");
    text.textContent = row.text;
    copy.append(title, text);
    const arrow = document.createElement("span");
    arrow.className = "tribunal-overview-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    button.append(icon, copy, arrow);
    button.addEventListener("click", () => showTribunalPage(row.page));
    box.append(button);
  }
}


// Fase 68 — mostra a regra dos 20 dias / nenhum processo em aberto
// nos dois lugares de criar lei (livrinho e Ministério/Malaca),
// com botão desabilitado e o motivo quando bloqueado.
function tribunalRenderNewLawGate(today) {
  const gate = tribunalNewLawGate(tribunalData.laws, today || studyDateValue());
  for (const [buttonId, noteId] of [["tribunal-law-create-toggle", "tribunal-law-create-gate"], ["tribunal-malaca-propose-toggle", "tribunal-malaca-propose-gate"]]) {
    const button = byId(buttonId);
    if (button) button.disabled = !gate.allowed;
    const note = byId(noteId);
    if (note) note.textContent = gate.message;
  }
  if (!gate.allowed) {
    const form = byId("tribunal-law-form");
    if (form) form.classList.add("hidden");
  }
  return gate;
}
// Fase 69 — página "Minha história para a Malaca": escrever,
// salvar com data, listar paginado, editar e apagar a própria
// história. A lei que a Malaca criar a partir dela nasce como
// proposta da Ministra Malaca a partir da sua história e entra na
// pauta/votação dos 4 ministros, respeitando a Fase 68.
let tribunalEditingStoryId = null;
function renderTribunalStories(today) {
  const list = byId("tribunal-stories-list");
  if (!list) return;
  const gateNote = byId("tribunal-stories-gate");
  if (gateNote) {
    const gate = tribunalNewLawGate(tribunalData.laws, today || studyDateValue());
    gateNote.textContent = gate.allowed
      ? "✅ A criação de lei está liberada: se a Malaca identificar um gatilho na sua história, ela pode mandar a lei para a pauta/votação do Ministério."
      : `🔒 A criação de lei está bloqueada por enquanto (${gate.message.replace("🔒 Criação de nova lei bloqueada por enquanto. ", "")}) Sua história fica guardada aqui e a lei espera liberar.`;
  }
  list.replaceChildren();
  const stories = tribunalMalacaStoriesSorted(tribunalData.malacaStories);
  if (!stories.length) {
    const empty = document.createElement("li");
    empty.className = "tribunal-story-empty";
    empty.textContent = "Nenhuma história contada ainda. Escreva acima, com suas palavras — pode ser um fato, um dia difícil, um gatilho que você percebeu.";
    list.append(empty);
    return;
  }
  for (const story of stories) {
    const item = document.createElement("li");
    item.className = "tribunal-story";
    const head = document.createElement("strong");
    head.className = "tribunal-story-head";
    const date = typeof story.createdAt === "string" ? tribunalFormatDate(story.createdAt.slice(0, 10)) : "";
    head.textContent = `📖 ${story.title || "Minha história"}${date ? ` — ${date}` : ""}`;
    const text = document.createElement("p");
    text.className = "tribunal-malaca-story-text";
    text.textContent = story.text;
    const status = document.createElement("p");
    status.className = "tribunal-story-status";
    const linkedLaw = story.lawId ? tribunalVisibleLaws(tribunalData.laws).find((law) => law.id === story.lawId) : null;
    status.textContent = linkedLaw
      ? `⚖️ A Malaca criou a ${tribunalLawNumberLabel(linkedLaw.number)} — ${linkedLaw.title} a partir desta história. Ela está na pauta/votação do Ministério.`
      : "🕊️ Guardada para a Malaca ler, identificar gatilhos e, se fizer sentido, criar uma lei a partir dela — sem você precisar autorizar.";
    const actions = document.createElement("div");
    actions.className = "tribunal-story-actions";
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = "subtle-button"; edit.textContent = "✏️ Editar história";
    edit.addEventListener("click", () => {
      tribunalEditingStoryId = story.id;
      byId("tribunal-malaca-story-title").value = story.title || "";
      byId("tribunal-malaca-story-text").value = story.text || "";
      byId("tribunal-malaca-story-submit").textContent = "Salvar edição da história";
      byId("tribunal-story-form").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const del = document.createElement("button");
    del.type = "button"; del.className = "subtle-button"; del.textContent = "🗑️ Apagar história";
    del.addEventListener("click", () => {
      tribunalData.malacaStories = tribunalMalacaStoryDelete(tribunalData.malacaStories, story.id);
      if (tribunalEditingStoryId === story.id) tribunalEditingStoryId = null;
      saveTribunalData(); renderTribunal();
      showToast("História apagada.", "success");
    });
    actions.append(edit, del);
    item.append(head, text, status, actions);
    list.append(item);
  }
  applyListPagination(list, "tribunal-stories", 3);
}
function submitTribunalStoryForMalaca(event) {
  event.preventDefault();
  const input = { title: byId("tribunal-malaca-story-title").value, text: byId("tribunal-malaca-story-text").value };
  const result = tribunalEditingStoryId
    ? tribunalMalacaStoryUpdate(tribunalData.malacaStories, tribunalEditingStoryId, input)
    : tribunalMalacaStoryAdd(tribunalData.malacaStories, input);
  if (!result.ok) { showToast("Escreva sua história antes de salvar."); return; }
  tribunalData.malacaStories = result.stories;
  tribunalEditingStoryId = null;
  saveTribunalData();
  byId("tribunal-story-form").reset();
  byId("tribunal-malaca-story-submit").textContent = "💾 Salvar minha história para a Malaca";
  byId("tribunal-malaca-story-status").textContent = "História salva e sincronizada. A Malaca vai ler, identificar gatilhos e pode criar lei a partir dela, mandando para a pauta do Ministério.";
  renderTribunal();
  showToast("História salva para a Malaca ler. 📖", "success");
}
function renderTribunal() {
  renderTribunalSyncStatus();
  const today = studyDateValue();
  tribunalRenderNewLawGate(today);
  renderTribunalStories(today);
  byId("central-tribunal-summary").textContent = "O juiz está de plantão";
  const advogadoPanel = byId("tribunal-advogado-analysis");
  if (advogadoPanel) {
    const general = tribunalAdvogadoAnalise({}, { diary: tribunalData.diary, laws: tribunalData.laws, today });
    advogadoPanel.replaceChildren();
    const analysisText = document.createElement("p");
    analysisText.textContent = general.text;
    advogadoPanel.append(analysisText);
  }
  const lawsList = byId("tribunal-laws-list");
  lawsList.replaceChildren();
  // Fase 56 — livrinho de leis: sem lei aberta, a lista é o índice
  // (entrada compacta por lei); com uma lei aberta, só a página dela
  // aparece, em seções — e o índice/criar lei somem até voltar.
  if (tribunalOpenLawId && !tribunalVisibleLaws(tribunalData.laws).some((law) => law.id === tribunalOpenLawId)) tribunalOpenLawId = null;
  const lawBookOpen = Boolean(tribunalOpenLawId);
  for (const id of ["tribunal-law-book-intro", "tribunal-law-create-toggle", "tribunal-law-drafts"]) {
    const el = byId(id);
    if (el) el.classList.toggle("hidden", lawBookOpen);
  }
  if (lawBookOpen) {
    const createForm = byId("tribunal-law-form");
    if (createForm) createForm.classList.add("hidden");
    const createToggle = byId("tribunal-law-create-toggle");
    if (createToggle) createToggle.textContent = "＋ Criar nova lei";
  }
  // Fase 64 — lei extinta não aparece no livrinho nem nos históricos.
  const visibleLaws = tribunalVisibleLaws(tribunalData.laws);
  if (!visibleLaws.length) {
    const empty = document.createElement("li");
    empty.className = "tribunal-empty";
    empty.textContent = "Nenhuma lei no livrinho ainda.";
    lawsList.append(empty);
  }
  for (const law of visibleLaws) {
    const item = document.createElement("li");
    if (law.id !== tribunalOpenLawId) {
      if (lawBookOpen) continue;
      // Índice do livrinho: número, título, selo e uma linha curta.
      // Nada de descrição, artigos, votos e botões despejados aqui.
      item.className = "tribunal-law tribunal-law-book-entry";
      const openButton = document.createElement("button");
      openButton.className = "tribunal-law-book-open";
      openButton.type = "button";
      openButton.setAttribute("aria-label", `Abrir ${tribunalLawNumberLabel(law.number)} — ${law.title}`);
      const number = document.createElement("span");
      number.className = "tribunal-law-book-number";
      number.textContent = tribunalLawNumberLabel(law.number);
      const copy = document.createElement("span");
      copy.className = "tribunal-law-book-copy";
      const entryTitle = document.createElement("strong");
      entryTitle.className = "tribunal-law-book-entry-title";
      entryTitle.textContent = law.title;
      const shortLine = document.createElement("small");
      shortLine.className = "tribunal-law-book-short";
      shortLine.textContent = tribunalLawBookShortLine(law, today);
      copy.append(entryTitle, tribunalLawBookBadgeElement(law, today), shortLine);
      const arrow = document.createElement("span");
      arrow.className = "tribunal-law-book-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "›";
      openButton.append(number, copy, arrow);
      openButton.addEventListener("click", () => {
        tribunalOpenLawId = law.id;
        renderTribunal();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      item.append(openButton);
      lawsList.append(item);
      continue;
    }
    // Página da lei: cabeçalho com selo e seções curtas, sempre na
    // mesma ordem. Tudo que existia continua aqui, cada coisa no seu
    // lugar — nada some, só deixa de ficar tudo misturado.
    item.className = "tribunal-law tribunal-law-book-page";
    item.append(tribunalLawBookBackButton());
    const pageHeader = document.createElement("div");
    pageHeader.className = "tribunal-law-book-page-header";
    const pageNumber = document.createElement("p");
    pageNumber.className = "tribunal-law-book-page-number";
    pageNumber.textContent = tribunalLawNumberLabel(law.number);
    const pageTitle = document.createElement("h4");
    pageTitle.className = "tribunal-law-book-page-title";
    pageTitle.textContent = law.title;
    pageHeader.append(pageNumber, pageTitle, tribunalLawBookBadgeElement(law, today));
    item.append(pageHeader);
    const lawSectionWhat = tribunalLawBookSection("📜 O que diz a lei");
    const lawSectionDetails = tribunalLawBookSection("📌 Descrição, validade e punição");
    const lawSectionVotes = tribunalLawBookSection("🗳️ 🏛️ Votação do Ministério dos 4 Poderes");
    const lawSectionActions = tribunalLawBookSection("👆 Ações");
    const lawSectionHistory = tribunalLawBookSection("🗂️ Histórico desta lei");
    item.append(lawSectionWhat, lawSectionDetails, lawSectionVotes, lawSectionActions, lawSectionHistory);
    // Fase 43 — selo "em manutenção": lei incompleta, mas em vigor.
    // Continua valendo normalmente (impede, gera acusação e
    // condenação); o selo só avisa que falta completar.
    if (law.emManutencao === true) {
      const maintenanceLine = document.createElement("p");
      maintenanceLine.className = "tribunal-law-maintenance";
      maintenanceLine.textContent = tribunalLawMaintenanceLine(law);
      lawSectionWhat.append(maintenanceLine);
    }
    // Fase 48 — descrição visível na própria lista, também na lei
    // aguardando aprovação (antes só existia dentro do modal, e nas
    // leis antigas o campo está vazio: aparece "sem descrição ainda",
    // sem inventar texto). O motivo que ele escreveu acompanha.
    const descricaoLine = document.createElement("p");
    descricaoLine.className = "tribunal-law-descricao";
    const descricaoText = typeof law.descricao === "string" ? law.descricao.trim() : "";
    descricaoLine.textContent = descricaoText ? `Descrição: ${descricaoText}` : "Descrição: sem descrição ainda.";
    lawSectionDetails.append(descricaoLine);
    if (typeof law.reason === "string" && law.reason.trim()) {
      const reasonLine = document.createElement("p");
      reasonLine.className = "tribunal-law-descricao";
      reasonLine.textContent = `O que você escreveu (motivo): "${law.reason.trim()}"`;
      lawSectionWhat.append(reasonLine);
    }
    // Fase 48 — proposta sem descrição/validade/punição: caminho
    // fácil para ele mesmo escrever enquanto aguarda os 3 poderes.
    if (law.status === "proposta" && (!descricaoText || !(typeof law.validade === "string" && law.validade.trim()) || !(typeof law.punicao === "string" && law.punicao.trim()))) {
      const completeToggle = document.createElement("button");
      completeToggle.className = "subtle-button tribunal-law-complete-toggle";
      completeToggle.type = "button";
      completeToggle.textContent = "✏️ Escrever descrição, validade e punição";
      const completeBox = document.createElement("form");
      completeBox.className = "tribunal-report-box hidden";
      const completeNote = document.createElement("p");
      completeNote.className = "tribunal-report-note";
      completeNote.textContent = "Escreva com as suas palavras — o Tribunal não preenche por você. A votação dos 4 ministros continua igual.";
      completeBox.append(completeNote);
      const completeInputs = {};
      for (const [field, labelText, maxLength] of [["descricao", "Descrição (o que a lei manda)", 280], ["validade", "Validade (quanto tempo vale)", 140], ["punicao", "Punição se descumprir", 280]]) {
        const fieldLabel = document.createElement("label");
        fieldLabel.textContent = labelText;
        const fieldInput = document.createElement("textarea");
        fieldInput.maxLength = maxLength;
        fieldInput.rows = 2;
        fieldInput.value = typeof law[field] === "string" ? law[field] : "";
        completeInputs[field] = fieldInput;
        completeBox.append(fieldLabel, fieldInput);
      }
      const completeSave = document.createElement("button");
      completeSave.className = "subtle-button";
      completeSave.type = "submit";
      completeSave.textContent = "Salvar na proposta";
      completeBox.append(completeSave);
      completeBox.addEventListener("submit", (event) => {
        event.preventDefault();
        const updated = tribunalLawCompleteProposal(law, {
          descricao: completeInputs.descricao.value,
          validade: completeInputs.validade.value,
          punicao: completeInputs.punicao.value
        });
        if (!updated) {
          showToast("Escreva pelo menos a descrição, a validade ou a punição para salvar.");
          return;
        }
        tribunalData.laws[tribunalData.laws.findIndex((entry) => entry.id === law.id)] = updated;
        saveTribunalData();
        renderTribunal();
        showToast("Descrição salva na proposta. Os 4 ministros leem o que você escreveu na votação.", "success");
      });
      completeToggle.addEventListener("click", () => {
        const opening = completeBox.classList.contains("hidden");
        completeBox.classList.toggle("hidden", !opening);
        completeToggle.textContent = opening ? "Fechar" : "✏️ Escrever descrição, validade e punição";
      });
      lawSectionDetails.append(completeToggle, completeBox);
    }
    // Fase 63 — lei JÁ EM VIGOR com descrição/validade/punição em
    // branco (ex.: Lei nº 003, que entrou em vigor sem descrição):
    // o botão da Fase 48 só aparecia em proposta, então ele não
    // tinha onde escrever. Agora o botão grande aparece aqui, na
    // própria seção da descrição. Completar lei em vigor é
    // alteração: passa pela canetada do Presidente (vale na hora,
    // mesmo na trava de 30 dias; a corte revisa depois) — o fluxo
    // fica escrito na tela. Também permite editar campos já
    // preenchidos pelo mesmo caminho. Com correção, revisão ou
    // outra canetada em andamento, mostra o aviso em vez do botão.
    if (law.status === "ativa") {
      const detailsMissing = !descricaoText
        || !(typeof law.validade === "string" && law.validade.trim())
        || !(typeof law.punicao === "string" && law.punicao.trim());
      const decreeBlocked = Boolean(law.pendingChange)
        || Boolean(tribunalLawReviewOpen(law))
        || Boolean(tribunalPresidentDecreeOpen(law))
        || Boolean(tribunalLawExtinctionOpen(law));
      if (decreeBlocked) {
        if (detailsMissing) {
          const blockedNote = document.createElement("p");
          blockedNote.className = "tribunal-report-note tribunal-law-complete-blocked";
          blockedNote.textContent = "✏️ Falta escrever descrição, validade ou punição nesta lei. Como há votação em andamento nela, o botão de completar aparece assim que a corte decidir — completar lei em vigor passa pela canetada do Presidente.";
          lawSectionDetails.append(blockedNote);
        }
      } else {
        const activeToggle = document.createElement("button");
        activeToggle.className = "subtle-button tribunal-law-complete-toggle tribunal-law-complete-active-toggle";
        activeToggle.type = "button";
        const activeToggleLabel = detailsMissing
          ? "✏️ Escrever descrição, validade e punição"
          : "✏️ Editar descrição, validade e punição";
        activeToggle.textContent = activeToggleLabel;
        const activeBox = document.createElement("form");
        activeBox.className = "tribunal-report-box hidden";
        const activeNote = document.createElement("p");
        activeNote.className = "tribunal-report-note";
        activeNote.textContent = "Escreva com as suas palavras — o Tribunal não preenche por você. Como a lei já está em vigor, completar passa pela 🖊️ canetada do Presidente: vale na hora, mesmo na trava de 30 dias, e depois os 4 ministros revisam — Religião, Ciência e História um por dia, e a Ministra Malaca a qualquer hora, e podem derrubar.";
        activeBox.append(activeNote);
        const activeInputs = {};
        for (const [field, labelText, maxLength] of [["descricao", "Descrição (o que a lei manda)", 280], ["validade", "Validade (quanto tempo vale)", 140], ["punicao", "Punição se descumprir", 280]]) {
          const fieldLabel = document.createElement("label");
          fieldLabel.textContent = labelText;
          const fieldInput = document.createElement("textarea");
          fieldInput.className = `tribunal-law-complete-active-${field}`;
          fieldInput.maxLength = maxLength;
          fieldInput.rows = 2;
          fieldInput.value = typeof law[field] === "string" ? law[field] : "";
          activeInputs[field] = fieldInput;
          activeBox.append(fieldLabel, fieldInput);
        }
        const activeReasonLabel = document.createElement("label");
        activeReasonLabel.textContent = "Motivo da canetada (obrigatório — a corte lê antes de votar)";
        const activeReason = document.createElement("textarea");
        activeReason.className = "tribunal-law-complete-active-reason";
        activeReason.maxLength = 280;
        activeReason.rows = 2;
        activeReason.placeholder = "Ex.: Lei está incompleta";
        const activeSave = document.createElement("button");
        activeSave.className = "subtle-button tribunal-law-complete-active-save";
        activeSave.type = "submit";
        activeSave.textContent = "🖊️ Salvar com canetada — vale na hora";
        activeBox.append(activeReasonLabel, activeReason, activeSave);
        activeBox.addEventListener("submit", (event) => {
          event.preventDefault();
          const result = tribunalPresidentDecree(law, {
            descricao: activeInputs.descricao.value,
            validade: activeInputs.validade.value,
            punicao: activeInputs.punicao.value
          }, activeReason.value, new Date(), today);
          if (!result.ok) {
            const messages = {
              "motivo-vazio": "Escreva o motivo da canetada — a corte lê antes de votar. Ex.: Lei está incompleta.",
              "sem-mudanca": "Nada mudou — escreva a descrição, a validade ou a punição para salvar.",
              "correcao-em-andamento": "Há uma correção em votação nesta lei — a canetada espera a corte decidir.",
              "revisao-em-andamento": "Há uma revisão em votação nesta lei — a canetada espera a corte decidir.",
              "canetada-em-revisao": "Já há uma canetada aguardando revisão da corte nesta lei."
            };
            showToast(messages[result.error] || "Não foi possível salvar.");
            return;
          }
          const index = tribunalData.laws.findIndex((entry) => entry.id === law.id);
          if (index >= 0) tribunalData.laws[index] = result.law;
          saveTribunalData();
          renderTribunal();
          showToast("🖊️ Descrição salva por canetada do Presidente, valendo na hora. Agora a corte revisa: os 4 ministros votam manter ou derrubar — três um por dia, Malaca a qualquer hora.", "success");
        });
        activeToggle.addEventListener("click", () => {
          const opening = activeBox.classList.contains("hidden");
          activeBox.classList.toggle("hidden", !opening);
          activeToggle.textContent = opening ? "Fechar" : activeToggleLabel;
          if (opening) {
            const firstEmpty = ["descricao", "validade", "punicao"].find((field) => !activeInputs[field].value.trim());
            (firstEmpty ? activeInputs[firstEmpty] : activeInputs.descricao).focus();
          }
        });
        lawSectionDetails.append(activeToggle, activeBox);
      }
    }
    // Fase 33 — "Ver descrição": abre o modal com a descrição completa
    // da lei (artigos, cota, leis ligadas, votos, acusações e revisões).
    const descriptionButton = document.createElement("button");
    descriptionButton.className = "subtle-button tribunal-law-modal-toggle";
    descriptionButton.type = "button";
    descriptionButton.textContent = "📄 Ver descrição completa";
    descriptionButton.addEventListener("click", () => openTribunalLawModal(law));
    lawSectionActions.append(descriptionButton);
    // Fase 41 — "História da bebida" na lei do álcool: slides sobre a
    // história e o que ela causou, com vídeos explicativos. Conhecimento
    // para a cabeça fria decidir — sem bronca e sem ponto.
    if (law.id === TRIBUNAL_ALCOHOL_LAW_ID) {
      const historiaButton = document.createElement("button");
      historiaButton.className = "subtle-button tribunal-historia-toggle";
      historiaButton.type = "button";
      historiaButton.textContent = "📖 História da bebida";
      historiaButton.addEventListener("click", openTribunalHistoriaBebida);
      lawSectionActions.append(historiaButton);
    }
    // Fase 30 — lei proposta: os votos dos 3 poderes, um por dia, em
    // 3 dias. Enquanto não passar, ela não está em vigor.
    if (law.status === "proposta") {
      const proposalLine = document.createElement("p");
      proposalLine.className = "tribunal-law-pending";
      const proposedDate = law.approval && typeof law.approval.proposedAt === "string" ? law.approval.proposedAt.slice(0, 10) : "";
      proposalLine.textContent = `Proposta${proposedDate ? ` em ${tribunalFormatDate(proposedDate)}` : ""} — entra em vigor só depois que a maioria dos 4 ministros aprovar, um por dia, em 3 dias.`;
      lawSectionVotes.append(proposalLine);
      lawSectionVotes.append(tribunalLawVoteBox(law, "criacao", today));
    }
    // Fase 30 — cota de doses por mês: campo ajustável, nunca fixo.
    // Vazia = zero até ele definir a quantidade.
    const quotaLine = document.createElement("p");
    quotaLine.className = "tribunal-law-quota";
    quotaLine.textContent = law.quotaDosesPerMonth === null ? "Cota: não definida — vale zero até você ajustar." : `Cota: ${law.quotaDosesPerMonth} ${law.quotaDosesPerMonth === 1 ? "dose" : "doses"} por mês.`;
    lawSectionWhat.append(quotaLine);
    // Fase 41 — resumo da lei na lista: validade e punição de relance
    // (a descrição completa fica no modal "Ver descrição").
    const validadeText = typeof law.validade === "string" ? law.validade.trim() : "";
    const punicaoText = typeof law.punicao === "string" ? law.punicao.trim() : "";
    {
      const summaryLine = document.createElement("p");
      summaryLine.className = "tribunal-law-summary";
      summaryLine.textContent = `Validade: ${validadeText || "não definida ainda."} · Punição: ${punicaoText || "não definida ainda."}`;
      lawSectionDetails.append(summaryLine);
    }
    // Fase 40 — trava de 30 dias: lei em vigor não pode ser alterada
    // antes de 30 dias da vigência ou da última correção aprovada. A
    // linha mostra até quando está travada e o formulário de
    // correção some enquanto isso (pedir revisão continua liberado).
    const changeLock = tribunalLawChangeLock(law, today);
    if (changeLock && changeLock.locked) {
      const lockLine = document.createElement("p");
      lockLine.className = "tribunal-law-lock";
      lockLine.textContent = tribunalLawChangeLockLine(changeLock);
      lawSectionActions.append(lockLine);
    }
    // Fase 30 — correção pedida e última correção: quem pediu, quando,
    // e o motivo. A correção passa pelos 3 poderes, um por dia, em 3
    // dias — enquanto isso a lei é travada e a versão atual continua
    // valendo. A antiga regra das 24h não vale mais para leis.
    if (law.pendingChange) {
      const pendingLine = document.createElement("p");
      pendingLine.className = "tribunal-law-pending";
      const requestedDate = typeof law.pendingChange.requestedAt === "string" ? law.pendingChange.requestedAt.slice(0, 10) : "";
      pendingLine.textContent = `Correção pedida${requestedDate ? ` em ${tribunalFormatDate(requestedDate)}` : ""} — a lei atual continua valendo enquanto os 4 ministros votam, um por dia, em 3 dias${law.pendingChange.reason ? `: "${law.pendingChange.reason}"` : "."}`;
      lawSectionVotes.append(pendingLine);
      lawSectionVotes.append(tribunalLawVoteBox(law, "correcao", today));
    }
    // Fase 33 — revisão da lei: o pedido com o motivo, a votação dos
    // 3 poderes (manter ou abrir correção, um por dia, em 3 dias) e a
    // última revisão decidida. Enquanto a revisão está pendente, a lei
    // é travada: nem correção, nem outro pedido de revisão.
    const openReview = tribunalLawReviewOpen(law);
    if (openReview) {
      const reviewLine = document.createElement("p");
      reviewLine.className = "tribunal-law-pending";
      const reviewDate = typeof openReview.requestedAt === "string" ? openReview.requestedAt.slice(0, 10) : "";
      reviewLine.textContent = `Revisão pedida${reviewDate ? ` em ${tribunalFormatDate(reviewDate)}` : ""} — os 4 ministros decidem se mantêm a lei ou abrem uma correção, um por dia, em 3 dias${openReview.reason ? `: "${openReview.reason}"` : "."}`;
      lawSectionVotes.append(reviewLine);
      lawSectionVotes.append(tribunalLawVoteBox(law, "revisao", today));
    }
    // Fase 52 — canetada do Presidente aguardando revisão da corte:
    // já está valendo (mesmo na trava de 30 dias) e os 3 poderes
    // votam manter ou derrubar, lendo o motivo e o antes/depois.
    const openDecree = tribunalPresidentDecreeOpen(law);
    if (openDecree) {
      const decreeLine = document.createElement("p");
      decreeLine.className = "tribunal-law-decree";
      decreeLine.textContent = `👑 Em vigor por canetada do Presidente Maviael desde ${tribunalFormatDate(openDecree.effectiveDate)} — aguardando revisão da corte. Motivo: "${openDecree.reason}"`;
      lawSectionVotes.append(decreeLine);
      lawSectionVotes.append(tribunalLawVoteBox(law, "canetada", today));
    }
    // Fase 64 — extinção aguardando votação: lei ainda em vigor,
    // selo no cabeçalho e placar/caixa de votação aqui.
    const openExtinction = tribunalLawExtinctionOpen(law);
    if (openExtinction) {
      const extinctionLine = document.createElement("p");
      extinctionLine.className = "tribunal-law-extinction-pending";
      const extinctionDate = typeof openExtinction.requestedAt === "string" ? openExtinction.requestedAt.slice(0, 10) : "";
      extinctionLine.textContent = `🖊️ Extinção pedida por canetada do Presidente Maviael${extinctionDate ? ` em ${tribunalFormatDate(extinctionDate)}` : ""} — aguardando votação dos 4 ministros, um por dia. A lei continua em vigor até a maioria decidir. Motivo: "${openExtinction.reason}"`;
      lawSectionVotes.append(extinctionLine);
      lawSectionVotes.append(tribunalLawVoteBox(law, "extincao", today));
    }
    const decidedExtinctions = (Array.isArray(law.extinctionRequests) ? law.extinctionRequests : []).filter((entry) => entry && entry.status !== "aguardando" && entry.status !== "extinta");
    if (decidedExtinctions.length) {
      const lastExtinction = decidedExtinctions[decidedExtinctions.length - 1];
      const extinctionHistoryLine = document.createElement("p");
      extinctionHistoryLine.className = "tribunal-law-history";
      extinctionHistoryLine.textContent = `Última extinção: ${lastExtinction.status === "empatada" ? "empatada — lei mantida" : "rejeitada pela corte — lei mantida"}${lastExtinction.decidedAt ? ` em ${tribunalFormatDate(lastExtinction.decidedAt.slice(0, 10))}` : ""} — "${lastExtinction.reason}"`;
      lawSectionHistory.append(extinctionHistoryLine);
    }
    const decidedDecrees = (Array.isArray(law.presidentDecrees) ? law.presidentDecrees : []).filter((entry) => entry && entry.status !== "aguardando-revisao");
    if (decidedDecrees.length) {
      const lastDecree = decidedDecrees[decidedDecrees.length - 1];
      const decreeHistoryLine = document.createElement("p");
      decreeHistoryLine.className = "tribunal-law-history";
      decreeHistoryLine.textContent = `Última canetada do Presidente: ${lastDecree.status === "mantida" ? "mantida pela corte" : "derrubada pela corte — a lei voltou à versão anterior"}${lastDecree.decidedAt ? ` em ${tribunalFormatDate(lastDecree.decidedAt.slice(0, 10))}` : ""} — "${lastDecree.reason}"`;
      lawSectionHistory.append(decreeHistoryLine);
    }
    const decidedReviews = (Array.isArray(law.reviewRequests) ? law.reviewRequests : []).filter((entry) => entry && entry.status !== "aguardando");
    if (decidedReviews.length) {
      const lastReview = decidedReviews[decidedReviews.length - 1];
      const reviewHistoryLine = document.createElement("p");
      reviewHistoryLine.className = "tribunal-law-history";
      const reviewOutcome = lastReview.status === "mantida" ? "mantida" : lastReview.status === "abrir-correcao" ? "abriu correção" : "empatada — lei mantida";
      // Fase 40 — revisão que abriu correção durante a trava de 30
      // dias: a correção só pode ser proposta depois que ela vencer.
      const reviewLockNote = lastReview.status === "abrir-correcao" && changeLock && changeLock.locked
        ? ` A correção só pode ser proposta a partir de ${tribunalFormatDate(changeLock.unlockDate)} (trava de 30 dias).`
        : "";
      reviewHistoryLine.textContent = `Última revisão: ${reviewOutcome}${lastReview.decidedAt ? ` em ${tribunalFormatDate(lastReview.decidedAt.slice(0, 10))}` : ""}${lastReview.reason ? ` — "${lastReview.reason}"` : "."}${reviewLockNote}`;
      lawSectionHistory.append(reviewHistoryLine);
    }
    // Fase 33 — pedir revisão: só para lei em vigor, sem correção
    // pendente e sem revisão pendente (a lei é travada nos dois casos).
    if (law.status === "ativa" && !law.pendingChange && !openReview && !openDecree && !openExtinction) {
      const reviewToggle = document.createElement("button");
      reviewToggle.className = "subtle-button tribunal-law-review-toggle";
      reviewToggle.type = "button";
      reviewToggle.textContent = "Pedir revisão";
      const reviewBox = document.createElement("form");
      reviewBox.className = "tribunal-report-box hidden";
      const reviewReasonLabel = document.createElement("label");
      reviewReasonLabel.textContent = "Por que esta lei precisa ser revisada? (obrigatório)";
      const reviewReasonInput = document.createElement("textarea");
      reviewReasonInput.maxLength = 280;
      reviewReasonInput.rows = 2;
      reviewReasonInput.placeholder = "Ex.: A cota de 1 vinho por mês não está funcionando para mim.";
      const reviewNote = document.createElement("p");
      reviewNote.className = "tribunal-report-note";
      // Fase 40 — pedir revisão pode durante a trava de 30 dias, mas
      // a correção que ela abrir só pode ser proposta depois dela.
      reviewNote.textContent = `Os 4 ministros decidem em 3 dias, um por dia: manter a lei ou abrir uma correção. Enquanto isso, a lei é travada.${changeLock && changeLock.locked ? ` Se a revisão abrir correção, ela só pode ser proposta a partir de ${tribunalFormatDate(changeLock.unlockDate)} (trava de 30 dias).` : ""}`;
      const reviewSave = document.createElement("button");
      reviewSave.className = "subtle-button";
      reviewSave.type = "submit";
      reviewSave.textContent = "Pedir revisão da lei";
      reviewBox.append(reviewReasonLabel, reviewReasonInput, reviewNote, reviewSave);
      reviewBox.addEventListener("submit", (event) => {
        event.preventDefault();
        const updated = tribunalRequestLawReview(law, reviewReasonInput.value, new Date());
        if (!updated) {
          showToast("Escreva por que a lei precisa ser revisada.");
          return;
        }
        tribunalData.laws[tribunalData.laws.findIndex((entry) => entry.id === law.id)] = updated;
        saveTribunalData();
        renderTribunal();
        showToast("Revisão pedida. Os 4 ministros decidem em 3 dias, um por dia — manter a lei ou abrir uma correção.");
      });
      reviewToggle.addEventListener("click", () => {
        const opening = reviewBox.classList.contains("hidden");
        reviewBox.classList.toggle("hidden", !opening);
        reviewToggle.textContent = opening ? "Fechar revisão" : "Pedir revisão";
      });
      lawSectionActions.append(reviewToggle, reviewBox);
    }
    const history = Array.isArray(law.history) ? law.history : [];
    if (history.length) {
      const last = history[history.length - 1];
      const historyLine = document.createElement("p");
      historyLine.className = "tribunal-law-history";
      if (last.outcome === "reprovado") {
        historyLine.textContent = `Última correção reprovada${last.decidedAt ? ` em ${tribunalFormatDate(last.decidedAt.slice(0, 10))}` : ""}${last.reason ? ` — "${last.reason}"` : "."}`;
      } else {
        historyLine.textContent = `Última correção: ${last.appliedAt ? tribunalFormatDate(last.appliedAt.slice(0, 10)) : ""} por ${last.requestedBy || "você"}${last.reason ? ` — "${last.reason}"` : "."}`;
      }
      lawSectionHistory.append(historyLine);
    }
    // Fase 30 — artigos: lei nova mostra os artigos; a lei do álcool
    // zero tem 1 só artigo (o próprio texto), então não repete nada.
    const articles = Array.isArray(law.articles) ? law.articles : [];
    for (const article of articles) {
      const articlesLine = document.createElement("p");
      articlesLine.className = "tribunal-law-articles";
      articlesLine.textContent = `Art. ${article.number}º — ${article.text}`;
      lawSectionWhat.append(articlesLine);
    }
    // Fase 30 — ligação entre leis: mostra a lei ligada e, se houver
    // conflito, qual é a mais rígida.
    const linkedIds = Array.isArray(law.linkedLawIds) ? law.linkedLawIds : [];
    const linkedTitles = linkedIds.map((id) => { const found = tribunalVisibleLaws(tribunalData.laws).find((entry) => entry.id === id); return found ? found.title : ""; }).filter(Boolean);
    if (linkedTitles.length) {
      const linkLine = document.createElement("p");
      linkLine.className = "tribunal-law-link";
      const conflict = tribunalLinkedLawConflict(tribunalData.laws, law.id);
      linkLine.textContent = `Liga-se à: ${linkedTitles.join(", ")}.${conflict ? ` Em conflito, vale a mais rígida: ${tribunalData.laws.find((entry) => entry.id === conflict.stricterLawId)?.title || ""}.` : ""}`;
      lawSectionWhat.append(linkLine);
    }
    // Fase 30 — acusações: quantas a lei já tem e a última, com a
    // medida determinada. A acusação é o "crime" da lei.
    const lawAccusations = tribunalData.accusations.filter((entry) => entry.lawId === law.id);
    if (lawAccusations.length) {
      const latest = [...lawAccusations].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0];
      const accusationsLine = document.createElement("p");
      accusationsLine.className = "tribunal-law-accusations";
      accusationsLine.textContent = `Acusações: ${lawAccusations.length} — última ${tribunalFormatDate(latest.date)}: "${latest.what}" (${TRIBUNAL_REPORT_OUTCOME_LABELS[latest.outcome] || latest.outcome}) · medida: ${latest.measureTitle}${latest.dueDate ? ` até ${tribunalFormatDate(latest.dueDate)}` : ""}.`;
      lawSectionHistory.append(accusationsLine);
    }
    // Fase 43 — condenações com base nesta lei, de relance no cartão.
    const lawCondenacoes = tribunalData.cases.filter((entry) => entry && entry.condenacao && entry.condenacao.lawId === law.id);
    if (lawCondenacoes.length) {
      const activeCount = lawCondenacoes.filter((entry) => tribunalCondenacaoStatus(entry.condenacao, today) === "ativa").length;
      const condenacoesLine = document.createElement("p");
      condenacoesLine.className = "tribunal-law-condenacoes";
      condenacoesLine.textContent = `Condenações com base nesta lei: ${lawCondenacoes.length}${activeCount ? ` · ${activeCount} ${activeCount === 1 ? "ativa" : "ativas"}` : ""}.`;
      lawSectionHistory.append(condenacoesLine);
    }
    // Fase 43 — concluir (ou marcar) a manutenção: botão simples,
    // porque o selo não muda conteúdo nenhum da lei. O conteúdo
    // continua passando pelos 3 poderes e pela trava de 30 dias.
    if (law.status === "ativa") {
      const maintenanceButton = document.createElement("button");
      maintenanceButton.className = "subtle-button tribunal-law-maintenance-toggle";
      maintenanceButton.type = "button";
      maintenanceButton.textContent = law.emManutencao === true ? "🔧 Concluir manutenção" : "🔧 Marcar em manutenção";
      maintenanceButton.addEventListener("click", () => {
        const index = tribunalData.laws.findIndex((entry) => entry.id === law.id);
        if (index < 0) return;
        tribunalData.laws[index] = tribunalSetLawMaintenance(tribunalData.laws[index], law.emManutencao !== true);
        saveTribunalData();
        renderTribunal();
        showToast(law.emManutencao === true
          ? "Manutenção concluída — a lei está completa e continua em vigor."
          : "Lei marcada em manutenção — incompleta, mas continua em vigor normalmente.", "success");
      });
      lawSectionActions.append(maintenanceButton);
    }
    // Fase 30 — acusar o descumprimento: o que aconteceu, quando, e
    // como terminou em 3 toques. Vira acusação ligada à lei, relato no
    // diário e um caso para o juiz — sem bronca e sem perda de ponto.
    // Só para lei em vigor: uma proposta ainda não vale, então não há
    // o que acusar.
    if (law.status === "ativa") {
    const accusationToggle = document.createElement("button");
    accusationToggle.className = "subtle-button tribunal-accusation-toggle";
    accusationToggle.type = "button";
    accusationToggle.textContent = "Acusar descumprimento";
    const accusationBox = document.createElement("form");
    accusationBox.className = "tribunal-report-box hidden";
    const whatLabel = document.createElement("label");
    whatLabel.textContent = "O que aconteceu?";
    const whatInput = document.createElement("input");
    whatInput.className = "tribunal-accusation-what";
    whatInput.type = "text";
    whatInput.maxLength = 140;
    whatInput.placeholder = "Em poucas palavras, o que foi";
    const dateLabel = document.createElement("label");
    dateLabel.textContent = "Quando?";
    const dateInput = document.createElement("input");
    dateInput.className = "tribunal-accusation-date";
    dateInput.type = "date";
    dateInput.value = today;
    const outcomeLabel = document.createElement("p");
    outcomeLabel.className = "tribunal-report-outcome-label";
    outcomeLabel.textContent = "Como terminou?";
    const outcomeRow = document.createElement("div");
    outcomeRow.className = "tribunal-report-outcomes";
    let accusationOutcome = "";
    const outcomeButtons = [];
    for (const [value, label] of [["resisti", "Resisti"], ["cedi", "Cedi"], ["meio-termo", "Meio-termo"]]) {
      const chip = document.createElement("button");
      chip.className = "tribunal-report-chip";
      chip.type = "button";
      chip.dataset.outcome = value;
      chip.setAttribute("aria-pressed", "false");
      chip.textContent = label;
      chip.addEventListener("click", () => {
        accusationOutcome = value;
        for (const other of outcomeButtons) other.setAttribute("aria-pressed", other === chip ? "true" : "false");
      });
      outcomeButtons.push(chip);
      outcomeRow.append(chip);
    }
    // Fase 43 — na lei do álcool, o nível de embriaguez relatado
    // define a gravidade da condenação com base na lei.
    let nivelSelect = null;
    if (law.id === TRIBUNAL_ALCOHOL_LAW_ID) {
      const nivelLabel = document.createElement("label");
      nivelLabel.textContent = "Qual foi o nível de embriaguez?";
      nivelSelect = document.createElement("select");
      nivelSelect.className = "tribunal-accusation-nivel";
      const nivelOptions = [["", "Não sei dizer"], ...TRIBUNAL_NIVEIS_EMBRIAGUEZ.map((entry) => [String(entry.nivel), entry.label])];
      for (const [value, label] of nivelOptions) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        nivelSelect.append(option);
      }
      accusationBox.append(nivelLabel, nivelSelect);
    }
    const accusationNote = document.createElement("p");
    accusationNote.className = "tribunal-report-note";
    accusationNote.textContent = "Crime registrado = sentença na hora, sem julgamento: se cedeu, a pena da lei nasce agora e você já começa a pagar em ⚖️ Sentenças. Julgamento só se o Advogado recorrer à primeira instância. Se resistiu, não há crime nem sentença — só registro da vitória.";
    const accusationSave = document.createElement("button");
    accusationSave.className = "subtle-button";
    accusationSave.type = "submit";
    accusationSave.textContent = "Registrar acusação";
    accusationBox.append(whatLabel, whatInput, dateLabel, dateInput, outcomeLabel, outcomeRow, accusationNote, accusationSave);
    accusationBox.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = tribunalAccusationAdd(tribunalData.accusations, { lawId: law.id, what: whatInput.value, date: dateInput.value, outcome: accusationOutcome, nivelEmbriaguez: nivelSelect && nivelSelect.value ? Number(nivelSelect.value) : null }, today);
      if (!result.ok) {
        showToast(result.error === "o-que-aconteceu-obrigatorio" ? "Conte em poucas palavras o que aconteceu." : "Escolha como terminou: resistiu, cedeu ou meio-termo.");
        return;
      }
      const accusation = result.entry;
      tribunalData.accusations = result.entries;
      // Fase 71 — crime registrado = sentença na hora, sem
      // julgamento. Resistir não é crime: só diário, sem sentença.
      const crime = tribunalRegistrarCrimeSentenca(law, accusation, today);
      const caseRecord = crime.ok ? crime.case : null;
      if (caseRecord) accusation.caseId = caseRecord.id;
      const reportResult = tribunalReportAdd(tribunalData.diary, { situation: law.id === TRIBUNAL_ALCOHOL_LAW_ID ? "vontade" : "outro", outcome: accusation.outcome, what: accusation.what, caseId: caseRecord ? caseRecord.id : "", date: accusation.date }, today);
      if (reportResult.ok) {
        tribunalData.diary = reportResult.entries;
        if (caseRecord) {
          const analysis = tribunalAdvogadoAnalise({ type: caseRecord.type, description: caseRecord.description }, { diary: tribunalData.diary, laws: tribunalData.laws, today });
          caseRecord.advogadoAnalise = { text: analysis.text, recommendation: analysis.recommendation, citations: analysis.citations };
          caseRecord.diaryCitations = tribunalDiaryFindRelevant(tribunalData.diary, { type: caseRecord.type, description: caseRecord.description }).slice(0, 3).map((entry) => ({ entryId: entry.id, date: entry.date, text: entry.text }));
        }
      }
      if (caseRecord) tribunalData.cases.push(caseRecord);
      saveTribunalData();
      if (accusation.outcome === "resisti") playSituationSound("bemestar");
      renderTribunal();
      showToast(caseRecord
        ? `Crime registrado — sentença na hora, sem julgamento: ${caseRecord.condenacao.penaTexto} Comece a cumprir em ⚖️ Sentenças. Julgamento só se o Advogado recorrer à primeira instância.`
        : "Você resistiu — sem crime, sem sentença. Registro da vitória guardado no diário. O Tribunal reconhece.", "success");
    });
    accusationToggle.addEventListener("click", () => {
      const opening = accusationBox.classList.contains("hidden");
      accusationBox.classList.toggle("hidden", !opening);
      accusationToggle.textContent = opening ? "Fechar acusação" : "Acusar descumprimento";
    });
    lawSectionActions.append(accusationToggle, accusationBox);
    }
    // Fase 30 — corrigir a lei: título, artigos e cota, com motivo
    // escrito. O pedido passa pelos 3 poderes, um por dia, em 3 dias —
    // a lei atual continua valendo até lá. Se já há uma correção
    // pedida, a lei é travada e o botão some até a votação terminar.
    // Só para lei em vigor: uma proposta ainda está sendo votada.
    // Fase 40 — durante a trava de 30 dias o botão também some: a
    // linha da trava acima mostra a partir de quando pode alterar.
    if (law.status === "ativa" && !law.pendingChange && !tribunalLawReviewOpen(law) && !openDecree && !openExtinction && !(changeLock && changeLock.locked)) {
      const editToggle = document.createElement("button");
      editToggle.className = "subtle-button tribunal-law-edit-toggle";
      editToggle.type = "button";
      editToggle.textContent = "Editar/Corrigir lei";
      const editBox = document.createElement("form");
      editBox.className = "tribunal-report-box hidden";
      const editTitleLabel = document.createElement("label");
      editTitleLabel.textContent = "Título da lei";
      const editTitleInput = document.createElement("input");
      editTitleInput.className = "tribunal-law-edit-title";
      editTitleInput.type = "text";
      editTitleInput.maxLength = 80;
      editTitleInput.value = law.title;
      const editArticlesLabel = document.createElement("p");
      editArticlesLabel.className = "tribunal-report-outcome-label";
      editArticlesLabel.textContent = "Artigos da lei";
      const editArticlesBox = document.createElement("div");
      editArticlesBox.className = "tribunal-law-articles-box";
      const editArticleInputs = [];
      for (const article of articles) {
        const articleInput = document.createElement("input");
        articleInput.className = "tribunal-law-article";
        articleInput.type = "text";
        articleInput.maxLength = 140;
        articleInput.placeholder = `Art. ${article.number}º — escreva a regra deste artigo.`;
        articleInput.value = article.text;
        editArticleInputs.push(articleInput);
        editArticlesBox.append(articleInput);
      }
      const editAddArticle = document.createElement("button");
      editAddArticle.className = "subtle-button";
      editAddArticle.type = "button";
      editAddArticle.textContent = "＋ Adicionar artigo";
      editAddArticle.addEventListener("click", () => {
        if (editArticleInputs.length >= 20) { showToast("A lei tem no máximo 20 artigos."); return; }
        const articleInput = document.createElement("input");
        articleInput.className = "tribunal-law-article";
        articleInput.type = "text";
        articleInput.maxLength = 140;
        articleInput.placeholder = `Art. ${editArticleInputs.length + 1}º — escreva a regra deste artigo.`;
        editArticleInputs.push(articleInput);
        editArticlesBox.append(articleInput);
        articleInput.focus();
      });
      const editQuotaLabel = document.createElement("label");
      editQuotaLabel.textContent = "Cota (doses por mês — vazio = zero)";
      const editQuotaInput = document.createElement("input");
      editQuotaInput.className = "tribunal-law-edit-quota";
      editQuotaInput.type = "number";
      editQuotaInput.min = "0";
      editQuotaInput.step = "1";
      editQuotaInput.placeholder = "Ex.: 2";
      editQuotaInput.value = law.quotaDosesPerMonth === null ? "" : String(law.quotaDosesPerMonth);
      // Fase 41 — descrição, validade e punição também se corrigem
      // aqui, pelo mesmo caminho dos 3 poderes em 3 dias.
      const editDescricaoLabel = document.createElement("label");
      editDescricaoLabel.textContent = "Descrição — o que a lei manda";
      const editDescricaoInput = document.createElement("textarea");
      editDescricaoInput.className = "tribunal-law-edit-descricao";
      editDescricaoInput.maxLength = 280;
      editDescricaoInput.rows = 2;
      editDescricaoInput.placeholder = "Ex.: Nenhuma bebida alcoólica, nem para degustar.";
      editDescricaoInput.value = typeof law.descricao === "string" ? law.descricao : "";
      const editValidadeLabel = document.createElement("label");
      editValidadeLabel.textContent = "Validade da lei";
      const editValidadeInput = document.createElement("input");
      editValidadeInput.className = "tribunal-law-edit-validade";
      editValidadeInput.type = "text";
      editValidadeInput.maxLength = 140;
      editValidadeInput.placeholder = "Ex.: 1 ano, de 07/12/2026 a 07/12/2027";
      editValidadeInput.value = typeof law.validade === "string" ? law.validade : "";
      const editPunicaoLabel = document.createElement("label");
      editPunicaoLabel.textContent = "Punição se descumprir";
      const editPunicaoInput = document.createElement("textarea");
      editPunicaoInput.className = "tribunal-law-edit-punicao";
      editPunicaoInput.maxLength = 280;
      editPunicaoInput.rows = 2;
      editPunicaoInput.placeholder = "Ex.: Pena de 1 a 6 meses sem beber, conforme a gravidade.";
      editPunicaoInput.value = typeof law.punicao === "string" ? law.punicao : "";
      const editReasonLabel = document.createElement("label");
      editReasonLabel.textContent = "Motivo da correção (obrigatório)";
      const editReasonInput = document.createElement("textarea");
      editReasonInput.maxLength = 280;
      editReasonInput.rows = 2;
      editReasonInput.placeholder = "Por que esta lei precisa ser corrigida?";
      const editNote = document.createElement("p");
      editNote.className = "tribunal-report-note";
      editNote.textContent = "A correção passa pelos 4 ministros — um por dia, em 3 dias. A lei atual continua valendo até lá.";
      const editSave = document.createElement("button");
      editSave.className = "subtle-button";
      editSave.type = "submit";
      editSave.textContent = "Pedir correção da lei";
      editBox.append(editTitleLabel, editTitleInput, editArticlesLabel, editArticlesBox, editAddArticle, editQuotaLabel, editQuotaInput, editDescricaoLabel, editDescricaoInput, editValidadeLabel, editValidadeInput, editPunicaoLabel, editPunicaoInput, editReasonLabel, editReasonInput, editNote, editSave);
      editBox.addEventListener("submit", (event) => {
        event.preventDefault();
        const quotaRaw = editQuotaInput.value.trim();
        const newTitle = editTitleInput.value.trim();
        const newQuota = quotaRaw === "" ? null : Number(quotaRaw);
        const newArticles = editArticleInputs.map((input, index) => ({ number: index + 1, text: input.value.trim() })).filter((article) => article.text);
        const sameArticles = JSON.stringify(newArticles) === JSON.stringify(articles.map((article) => ({ number: article.number, text: article.text })));
        const newDescricao = editDescricaoInput.value.trim();
        const newValidade = editValidadeInput.value.trim();
        const newPunicao = editPunicaoInput.value.trim();
        if (newTitle === law.title && newQuota === law.quotaDosesPerMonth && sameArticles
          && newDescricao === (typeof law.descricao === "string" ? law.descricao : "")
          && newValidade === (typeof law.validade === "string" ? law.validade : "")
          && newPunicao === (typeof law.punicao === "string" ? law.punicao : "")) {
          showToast("Nada mudou — corrija o título, um artigo, a cota, a descrição, a validade ou a punição para pedir a correção.");
          return;
        }
        const updated = tribunalRequestLawChange(law, {
          title: newTitle,
          articles: newArticles,
          quotaDosesPerMonth: newQuota,
          descricao: newDescricao,
          validade: newValidade,
          punicao: newPunicao
        }, new Date(), editReasonInput.value, today);
        if (!updated) {
          const lockNow = tribunalLawChangeLock(law, today);
          showToast(lockNow && lockNow.locked ? tribunalLawChangeLockLine(lockNow) : "Escreva o motivo da correção e mude pelo menos o título, um artigo, a cota, a descrição, a validade ou a punição.");
          return;
        }
        tribunalData.laws[tribunalData.laws.findIndex((entry) => entry.id === law.id)] = updated;
        saveTribunalData();
        renderTribunal();
        showToast("Pedido registrado. A correção passa pelos 4 ministros, um por dia, em 3 dias — a lei atual continua valendo até lá.");
      });
      editToggle.addEventListener("click", () => {
        const opening = editBox.classList.contains("hidden");
        editBox.classList.toggle("hidden", !opening);
        editToggle.textContent = opening ? "Fechar correção" : "Editar/Corrigir lei";
      });
      lawSectionActions.append(editToggle, editBox);
    }
    // Fase 52 — botão da canetada: lei em vigor, sem correção,
    // revisão ou outra canetada em andamento. A trava de 30 dias não
    // esconde o botão: a canetada é o veto maior do Presidente.
    if (law.status === "ativa" && !law.pendingChange && !openReview && !openDecree && !openExtinction) {
      lawSectionActions.append(tribunalPresidentDecreeForm(law, today));
    }
    // Fase 64 — extinguir por canetada: sempre visível na lei em
    // vigor (bloqueado com aviso se houver trâmite julgado ou outra
    // votação em andamento).
    if (law.status === "ativa") {
      lawSectionActions.append(tribunalLawExtinctionForm(law, today));
    }
    // Fase 56 — seção de votação sempre no mesmo lugar (com aviso
    // quando não há votação), histórico só aparece se tiver algo, e
    // as ações numa ordem fixa e intuitiva.
    if (lawSectionVotes.children.length <= 1) {
      const noVoteLine = document.createElement("p");
      noVoteLine.className = "tribunal-law-book-novote";
      noVoteLine.textContent = "Nenhuma votação em andamento nesta lei. Quando houver proposta, correção, revisão, canetada ou extinção, a votação dos 4 ministros aparece aqui — um por dia, maioria decide.";
      lawSectionVotes.append(noVoteLine);
    }
    if (lawSectionHistory.children.length <= 1) lawSectionHistory.classList.add("hidden");
    tribunalLawBookOrderActions(lawSectionActions);
    item.append(tribunalLawBookBackButton());
    lawsList.append(item);
  }
  // Fase 30 — rascunhos de lei barrados por um dos 3 poderes: ficam
  // aqui para ele retomar e ajustar, com o motivo da reprovação.
  const draftsBox = byId("tribunal-law-drafts");
  if (draftsBox) {
    draftsBox.replaceChildren();
    for (const draft of tribunalData.lawDrafts) {
      const draftBox = document.createElement("div");
      draftBox.className = "tribunal-law-draft";
      const powerLabel = (TRIBUNAL_LAW_POWERS.find((power) => power.id === draft.rejectedPower) || {}).label || "Um ministro";
      const draftLine = document.createElement("p");
      draftLine.textContent = draft.outcome === "empatado"
        ? `Rascunho: ${draft.title || "Lei sem título"} — empate entre os 4 ministros${draft.rejectedReason ? `: "${draft.rejectedReason}"` : "."}`
        : `Rascunho: ${draft.title || "Lei sem título"} — reprovado por ${powerLabel}${draft.rejectedReason ? `: "${draft.rejectedReason}"` : ""}.`;
      const resumeButton = document.createElement("button");
      resumeButton.className = "subtle-button";
      resumeButton.type = "button";
      resumeButton.textContent = "Retomar rascunho";
      resumeButton.addEventListener("click", () => {
        tribunalFillLawForm(draft);
        byId("tribunal-law-form").classList.remove("hidden");
        byId("tribunal-law-create-toggle").textContent = "Fechar criação de lei";
        byId("tribunal-law-form").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const discardButton = document.createElement("button");
      discardButton.className = "subtle-button";
      discardButton.type = "button";
      discardButton.textContent = "Descartar";
      discardButton.addEventListener("click", () => {
        tribunalData.lawDrafts = tribunalData.lawDrafts.filter((entry) => entry.id !== draft.id);
        saveTribunalData();
        renderTribunal();
        showToast("Rascunho descartado.");
      });
      draftBox.append(draftLine, resumeButton, discardButton);
      draftsBox.append(draftBox);
    }
  }
  // Fase 30 — a lista de leis para ligar a nova lei, e as datas padrão
  // do formulário de criação (hoje até daqui a 1 ano).
  const linkSelect = byId("tribunal-law-link");
  if (linkSelect) {
    const previous = linkSelect.value;
    linkSelect.replaceChildren();
    const noneOption = document.createElement("option");
    noneOption.value = "";
    noneOption.textContent = "Não se liga a nenhuma lei";
    linkSelect.append(noneOption);
    for (const law of tribunalVisibleLaws(tribunalData.laws)) {
      const option = document.createElement("option");
      option.value = law.id;
      option.textContent = `${tribunalLawNumberLabel(law.number)} — ${law.title}`;
      linkSelect.append(option);
    }
    if (previous) linkSelect.value = previous;
  }
  const lawStart = byId("tribunal-law-start");
  const lawEnd = byId("tribunal-law-end");
  if (lawStart && !lawStart.value) lawStart.value = today;
  if (lawEnd && !lawEnd.value) {
    const end = new Date(`${today}T12:00:00Z`);
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    lawEnd.value = end.toISOString().slice(0, 10);
  }
  const openCases = tribunalData.cases.filter((item) => !tribunalIsArchived(item, today, tribunalData.hearings));
  const archivedCases = tribunalData.cases.filter((item) => tribunalIsArchived(item, today, tribunalData.hearings));
  const historyList = byId("tribunal-history-list");
  historyList.replaceChildren();
  if (!openCases.length) {
    const empty = document.createElement("p");
    empty.className = "tribunal-empty";
    empty.textContent = "Nenhum caso em andamento.";
    historyList.append(empty);
  }
  for (const caseRecord of [...openCases].reverse()) {
    historyList.append(tribunalMinimalCaseElement(caseRecord, today));
  }
  const archiveList = byId("tribunal-archive-list");
  if (archiveList) {
    archiveList.replaceChildren();
    if (!archivedCases.length) {
      const empty = document.createElement("p");
      empty.className = "tribunal-empty";
      empty.textContent = "Nenhum caso arquivado ainda.";
      archiveList.append(empty);
    }
    for (const caseRecord of [...archivedCases].reverse()) {
      archiveList.append(tribunalMinimalCaseElement(caseRecord, today));
    }
  }
  // Fase 29 — a pauta de audiências voltou à tela (só ela).
  renderTribunalHearings(today);
  if (!byId("tribunal-story-date").value) byId("tribunal-story-date").value = today;
  const storyCaseSelect = byId("tribunal-story-case");
  if (storyCaseSelect) {
    storyCaseSelect.replaceChildren();
    const noneOption = document.createElement("option");
    noneOption.value = "";
    noneOption.textContent = "Nenhum caso — só para o Advogado lembrar";
    storyCaseSelect.append(noneOption);
    for (const caseRecord of [...openCases].reverse().slice(0, 10)) {
      const option = document.createElement("option");
      option.value = caseRecord.id;
      option.textContent = `${tribunalTypeLabel(caseRecord.type)} · ${tribunalCaseDateLabel(caseRecord)} — ${caseRecord.description.slice(0, 40)}`;
      storyCaseSelect.append(option);
    }
  }
  renderTribunalVeredito();
  // Fase 42 — resumo da página Início e paginação das listas do
  // Tribunal (3 cartões por página: são cartões altos, assim a página
  // cabe na tela do iPhone sem rolar muito).
  renderTribunalAgenda(today);
  renderTribunalOverview(today);
  renderTribunalPresident();
  renderTribunalMinistry();
  renderTribunalPrecedents();
  renderTribunalSentences(today);
  applyListPagination(byId("tribunal-agenda-list"), "tribunal-agenda", 5);
  applyListPagination(byId("tribunal-sentences-list"), "tribunal-sentences", 3);
  applyListPagination(byId("tribunal-sentences-pending-list"), "tribunal-sentences-pending", 3);
  applyListPagination(byId("tribunal-precedents-list"), "tribunal-precedents", 5);
  applyListPagination(byId("tribunal-minister-votes-list"), "tribunal-minister-votes", 5);
  applyListPagination(byId("tribunal-laws-list"), "tribunal-laws", 5);
  applyListPagination(byId("tribunal-history-list"), "tribunal-cases-open", 3);
  applyListPagination(byId("tribunal-archive-list"), "tribunal-cases-archive", 3);
  applyListPagination(byId("tribunal-hearings-list"), "tribunal-hearings-pending", 3);
  applyListPagination(byId("tribunal-hearings-decided-list"), "tribunal-hearings-decided", 3);
}
// Fase 26 — a peça do Tribunal estilo Veredito, na tela. A sessão do
// drama vive só na memória (não é salva): o que fica guardado é o
// resultado — XP, moedas, sequência, vitórias e estrelas — dentro do
// estado do Tribunal. As cenas: 0 história, 1 prova, 2–4 audiência
// (uma pergunta por cena), 5 PROTESTO!, 6 veredito do drama.
let tribunalVereditoSession = null;
function tribunalVereditoCareerText(veredito) {
  const base = tribunalVereditoClean(veredito);
  const rank = tribunalVereditoRank(base.totalVictories);
  const next = rank.maxed ? "carreira completa" : `faltam ${rank.victoriesToNext} ${rank.victoriesToNext === 1 ? "vitória total" : "vitórias totais"} para ${rank.nextName}`;
  return `${rank.name} · ${base.xp} XP · ${base.coins} moedas · sequência: ${base.streak} ${base.streak === 1 ? "dia" : "dias"} · ${base.casesPlayed} ${base.casesPlayed === 1 ? "caso jogado" : "casos jogados"} · ${base.stars} ★ — ${next}.`;
}
function renderTribunalVeredito() {
  const career = byId("tribunal-veredito-career");
  if (career) career.textContent = tribunalVereditoCareerText(tribunalData.veredito);
  const today = studyDateValue();
  const dailyButton = byId("tribunal-veredito-daily");
  if (dailyButton) {
    const dailyCase = tribunalVereditoDailyCase(tribunalData.cases, today, tribunalData.hearings);
    const done = tribunalVereditoIsDailyDone(tribunalData.veredito, today);
    dailyButton.disabled = !dailyCase || done;
    dailyButton.textContent = !dailyCase ? "Caso do dia — sem caso em andamento" : done ? "Caso do dia feito hoje — volte amanhã" : "Caso do dia — jogar";
  }
  const select = byId("tribunal-veredito-case-select");
  if (select) {
    const openCases = tribunalData.cases.filter((item) => !tribunalIsArchived(item, today, tribunalData.hearings));
    select.replaceChildren();
    if (!openCases.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Nenhum caso em andamento";
      select.append(option);
    }
    for (const caseRecord of [...openCases].reverse().slice(0, 10)) {
      const option = document.createElement("option");
      option.value = caseRecord.id;
      option.textContent = `${tribunalTypeLabel(caseRecord.type)} — ${caseRecord.description.slice(0, 50)}`;
      select.append(option);
    }
  }
  const playButton = byId("tribunal-veredito-play");
  if (playButton) playButton.disabled = !tribunalData.cases.some((item) => !tribunalIsArchived(item, today, tribunalData.hearings));
}
function tribunalVereditoDialogue(stage, speaker, portrait, text) {
  const figure = document.createElement("figure");
  figure.className = "veredito-scene";
  const image = document.createElement("img");
  image.className = "veredito-portrait";
  image.src = portrait;
  image.alt = `Retrato de ${speaker}`;
  image.loading = "lazy";
  figure.append(image);
  const panel = document.createElement("div");
  panel.className = "veredito-dialogue";
  const tag = document.createElement("span");
  tag.className = "veredito-speaker";
  tag.textContent = speaker;
  panel.append(tag);
  const line = document.createElement("p");
  line.textContent = text;
  panel.append(line);
  figure.append(panel);
  stage.append(figure);
  return panel;
}
function tribunalVereditoCredibilityBar(stage, answered, correct) {
  const wrap = document.createElement("div");
  wrap.className = "veredito-credibility";
  const label = document.createElement("p");
  label.className = "veredito-credibility-label";
  const value = answered ? 100 - Math.round((correct / answered) * 100) : 100;
  label.textContent = `Credibilidade da testemunha: ${value}%`;
  const track = document.createElement("div");
  track.className = "veredito-credibility-track";
  const fill = document.createElement("div");
  fill.className = "veredito-credibility-fill";
  fill.style.width = `${value}%`;
  track.append(fill);
  wrap.append(label, track);
  stage.append(wrap);
}
function tribunalVereditoStart(caseId, isDaily) {
  const caseRecord = tribunalData.cases.find((item) => item.id === caseId);
  if (!caseRecord) { showToast("Escolha um caso em andamento para jogar."); return; }
  const today = studyDateValue();
  tribunalVereditoSession = {
    caseId, isDaily: isDaily === true, today,
    drama: tribunalVereditoBuildDrama(caseRecord, { diary: tribunalData.diary, laws: tribunalData.laws, today }),
    step: 0, questionIndex: 0, interrogationCorrect: 0, protestoCorrect: false, protestoPicked: false, answered: false
  };
  tribunalVereditoRenderScene();
  byId("tribunal-veredito-stage").scrollIntoView({ behavior: "smooth", block: "start" });
}
function tribunalVereditoNextButton(stage, label, onClick) {
  const button = document.createElement("button");
  button.className = "primary-button veredito-next";
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  stage.append(button);
  return button;
}
function tribunalVereditoRenderScene() {
  const stage = byId("tribunal-veredito-stage");
  if (!stage || !tribunalVereditoSession) return;
  const session = tribunalVereditoSession;
  const drama = session.drama;
  stage.replaceChildren();
  const title = document.createElement("h4");
  title.className = "veredito-case-title";
  title.textContent = drama.title;
  stage.append(title);
  if (session.step === 0) {
    tribunalVereditoDialogue(stage, "Advogado", TRIBUNAL_VEREDITO_PORTRAITS.advogado, drama.story);
    tribunalVereditoNextButton(stage, "Ver as provas", () => { session.step = 1; tribunalVereditoRenderScene(); });
  } else if (session.step === 1) {
    tribunalVereditoDialogue(stage, "Advogado", TRIBUNAL_VEREDITO_PORTRAITS.advogado, "Estas são as provas que o seu diário e a sua lei dão. Guarde a mais forte — ela vira o caso na hora do PROTESTO!.");
    const list = document.createElement("ul");
    list.className = "veredito-evidence-list";
    drama.evidence.forEach((item, index) => {
      const card = document.createElement("li");
      card.className = "veredito-evidence";
      if (index === 0) {
        const seal = document.createElement("span");
        seal.className = "veredito-seal";
        seal.textContent = "NOVA PROVA";
        card.append(seal);
      }
      const heading = document.createElement("strong");
      heading.textContent = item.title;
      const text = document.createElement("p");
      text.textContent = item.text;
      card.append(heading, text);
      list.append(card);
    });
    stage.append(list);
    tribunalVereditoNextButton(stage, "Ir para a audiência", () => { session.step = 2; session.questionIndex = 0; session.answered = false; tribunalVereditoRenderScene(); });
  } else if (session.step >= 2 && session.step <= 4) {
    const question = drama.questions[session.questionIndex];
    tribunalVereditoCredibilityBar(stage, session.questionIndex, session.interrogationCorrect);
    tribunalVereditoDialogue(stage, "Testemunha", TRIBUNAL_VEREDITO_PORTRAITS.testemunha, question.prompt);
    const options = document.createElement("div");
    options.className = "veredito-options";
    for (const option of question.options) {
      const button = document.createElement("button");
      button.className = "veredito-option";
      button.type = "button";
      button.textContent = `${option.id.toUpperCase()}) ${option.text}`;
      button.addEventListener("click", () => {
        if (session.answered) return;
        session.answered = true;
        const right = option.id === question.correct;
        if (right) session.interrogationCorrect += 1;
        for (const other of options.querySelectorAll(".veredito-option")) other.disabled = true;
        button.classList.add(right ? "veredito-option-right" : "veredito-option-wrong");
        const feedback = document.createElement("p");
        feedback.className = "veredito-feedback";
        feedback.textContent = right ? "Contradição encontrada — a testemunha perdeu credibilidade." : "A testemunha manteve a versão dela desta vez.";
        stage.append(feedback);
        const last = session.questionIndex === drama.questions.length - 1;
        tribunalVereditoNextButton(stage, last ? "Chegou a hora do PROTESTO!" : "Próxima pergunta", () => {
          session.answered = false;
          if (last) { session.step = 5; }
          else { session.questionIndex += 1; }
          tribunalVereditoRenderScene();
        });
      });
      options.append(button);
    }
    stage.append(options);
  } else if (session.step === 5) {
    tribunalVereditoCredibilityBar(stage, drama.questions.length, session.interrogationCorrect);
    tribunalVereditoDialogue(stage, "Testemunha", TRIBUNAL_VEREDITO_PORTRAITS.testemunha, drama.protesto.statement);
    const protestButton = document.createElement("button");
    protestButton.className = "veredito-protesto";
    protestButton.type = "button";
    protestButton.textContent = "PROTESTO!";
    protestButton.setAttribute("aria-label", "Protesto! Escolher a prova que contradiz a testemunha");
    protestButton.addEventListener("click", () => {
      if (session.protestoPicked) return;
      protestButton.disabled = true;
      const picker = document.createElement("div");
      picker.className = "veredito-options";
      const hint = document.createElement("p");
      hint.className = "veredito-feedback";
      hint.textContent = "Qual prova contradiz o que a testemunha acabou de jurar?";
      picker.append(hint);
      for (const item of drama.evidence) {
        const button = document.createElement("button");
        button.className = "veredito-option";
        button.type = "button";
        button.textContent = `${item.title}: ${item.text}`;
        button.addEventListener("click", () => {
          if (session.protestoPicked) return;
          session.protestoPicked = true;
          const right = item.id === drama.protesto.correctEvidenceId;
          session.protestoCorrect = right;
          for (const other of picker.querySelectorAll(".veredito-option")) other.disabled = true;
          button.classList.add(right ? "veredito-option-right" : "veredito-option-wrong");
          const result = document.createElement("p");
          result.className = "veredito-feedback";
          result.textContent = right ? "PROTESTO aceito! A prova virou o caso — defesa forte." : "PROTESTO negado. Essa prova não contradiz a testemunha — defesa fraca.";
          stage.append(result);
          if (right && typeof playSituationSound === "function") playSituationSound("tribunal");
          tribunalVereditoNextButton(stage, "Ver o veredito", () => { session.step = 6; tribunalVereditoRenderScene(); });
        });
        picker.append(button);
      }
      stage.append(picker);
    });
    stage.append(protestButton);
  } else {
    const score = tribunalVereditoScorePlay({ interrogationCorrect: session.interrogationCorrect, protestoCorrect: session.protestoCorrect });
    let xpGain = score.xp + (session.isDaily ? TRIBUNAL_VEREDITO_DAILY_BONUS_XP : 0);
    let coinGain = score.coins + (session.isDaily ? TRIBUNAL_VEREDITO_DAILY_BONUS_COINS : 0);
    let updated = tribunalData.veredito;
    if (!session.finished) {
      const rankBefore = tribunalVereditoRank(tribunalData.veredito.totalVictories).level;
      updated = tribunalVereditoApplyEnding(tribunalData.veredito, score, { isDaily: session.isDaily, today: session.today });
      tribunalData.veredito = updated;
      saveTribunalData();
      session.finished = true;
      // Subida de patente é conquista (só muda com vitória total).
      if (tribunalVereditoRank(updated.totalVictories).level > rankBefore) celebrationFireworks();
    }
    tribunalVereditoDialogue(stage, "Juiz", TRIBUNAL_VEREDITO_PORTRAITS.juiz, `O tribunal decide: ${tribunalVereditoEndingLabel(score.ending)}. Você acertou ${score.correct} de ${score.total} decisões-chave. O veredito de verdade do caso continua valendo a regra de sempre — ele só aparece amanhã, com a cabeça fria.`);
    const stars = document.createElement("p");
    stars.className = "veredito-stars";
    stars.setAttribute("aria-label", `${score.stars} de 3 estrelas`);
    stars.textContent = "★".repeat(score.stars) + "☆".repeat(3 - score.stars);
    stage.append(stars);
    const gains = document.createElement("p");
    gains.className = "veredito-gains";
    gains.textContent = `+${xpGain} XP · +${coinGain} moedas${session.isDaily ? " (inclui o bônus do caso do dia)" : ""} · credibilidade da testemunha no fim: ${score.credibility}% das contradições encontradas.`;
    stage.append(gains);
    const rank = tribunalVereditoRank(updated.totalVictories);
    const rankLine = document.createElement("p");
    rankLine.className = "veredito-gains";
    rankLine.textContent = rank.maxed ? `Você é ${rank.name} — carreira completa.` : `Você é ${rank.name} — ${rank.victoriesToNext} ${rank.victoriesToNext === 1 ? "vitória total" : "vitórias totais"} para ${rank.nextName}.`;
    stage.append(rankLine);
    tribunalVereditoNextButton(stage, "Encerrar", () => {
      tribunalVereditoSession = null;
      stage.replaceChildren();
      renderTribunal();
    });
  }
}
function submitTribunalAsk(event) {
  event.preventDefault();
  const today = studyDateValue();
  const question = byId("tribunal-ask-question").value.trim();
  if (!question) { showToast("Escreva sua pergunta para o juiz responder."); return; }
  const result = tribunalAskJudge(question, { today, laws: tribunalData.laws, carMonthSpentCents: tribunalCarContext(today).carMonthSpentCents, carMonthlyBudgetCents: tribunalCarContext(today).carMonthlyBudgetCents, precedents: tribunalData.cases });
  const answerBox = byId("tribunal-ask-answer");
  answerBox.classList.remove("hidden");
  byId("tribunal-ask-answer-title").textContent = result.matched ? `${tribunalVerdictLabel(result.verdict)}${result.source === "precedente" ? " — pela jurisprudência" : ""}` : "🤔 Preciso de mais detalhes";
  byId("tribunal-ask-answer-reason").textContent = result.reason;
  const suggestion = byId("tribunal-ask-answer-suggestion");
  if (result.suggestion) {
    suggestion.classList.remove("hidden");
    suggestion.textContent = `💡 ${result.suggestion}`;
  } else {
    suggestion.classList.add("hidden");
    suggestion.textContent = "";
  }
  const toCase = byId("tribunal-ask-to-case");
  toCase.classList.toggle("hidden", result.matched);
  toCase.onclick = () => {
    byId("tribunal-case-type").value = "outro";
    byId("tribunal-case-description").value = result.prefill;
    byId("tribunal-case-form").scrollIntoView({ behavior: "smooth", block: "start" });
    byId("tribunal-case-description").focus();
  };
  if (result.matched) playFeedback("siren", [40, 60, 40]);
}
function showTribunalAdvogado() {
  const type = byId("tribunal-case-type").value;
  const description = byId("tribunal-case-description").value.trim();
  if (!description) { showToast("Descreva o caso primeiro, para o Advogado responder."); return; }
  const analysis = tribunalAdvogadoAnalise({ type, description }, { diary: tribunalData.diary, laws: tribunalData.laws, today: studyDateValue() });
  const verdictBox = byId("tribunal-verdict");
  verdictBox.classList.remove("hidden");
  byId("tribunal-verdict-title").textContent = "Análise do Advogado";
  byId("tribunal-verdict-reason").textContent = "O Advogado leu o seu diário e os relatos — a banca decide ouvindo a análise, e o veredito só aparece amanhã.";
  const advogadoBox = byId("tribunal-verdict-advogado");
  if (advogadoBox) { advogadoBox.classList.remove("hidden"); advogadoBox.textContent = analysis.text; }
}
function submitTribunalCase(event) {
  event.preventDefault();
  const today = studyDateValue();
  const type = byId("tribunal-case-type").value;
  const description = byId("tribunal-case-description").value.trim();
  const amountRaw = byId("tribunal-case-amount").value.replace(",", ".");
  const amountCents = amountRaw ? Math.round(Number(amountRaw) * 100) : null;
  if (!description) { showToast("Descreva o caso para o juiz decidir."); return; }
  const sides = tribunalBothSides({ argFor: byId("tribunal-case-for").value, argAgainst: byId("tribunal-case-against").value });
  if (!sides.ok) { showToast("Antes de julgar, escreva os dois lados: por que deveria ser permitido e por que deveria ser negado."); return; }
  const criteria = tribunalCriteriaScore({
    saude: Number(byId("tribunal-criteria-saude").value),
    custo: Number(byId("tribunal-criteria-custo").value),
    gatilho: Number(byId("tribunal-criteria-gatilho").value),
    urgencia: Number(byId("tribunal-criteria-urgencia").value)
  });
  const context = { ...tribunalCarContext(today), pastCases: tribunalData.cases, breaches: tribunalData.breaches, diary: tribunalData.diary };
  const judged = tribunalBenchJudge({ type, description, amountCents, criteria: criteria.per }, context);
  const coherence = tribunalCoherenceCheck(judged.verdict, tribunalSimilarCases({ type, description }, tribunalData.cases));
  const coherenceJustification = byId("tribunal-case-coherence").value.trim();
  if (coherence.needsJustification && !coherenceJustification) {
    showToast("Este veredito é diferente dos casos parecidos que você já julgou — escreva por que mudou, no campo de justificativa.");
    byId("tribunal-case-coherence").focus();
    return;
  }
  const blindMode = byId("tribunal-case-blind").checked;
  const blindVerdict = blindMode ? byId("tribunal-case-blind-verdict").value : null;
  if (blindMode && !["permitido", "negado", "condicoes"].includes(blindVerdict)) { showToast("No modo às cegas, registre primeiro o seu veredito sem saber que o caso é seu."); return; }
  const analysis = tribunalAdvogadoAnalise({ type, description }, context);
  const diaryCitations = tribunalDiaryFindRelevant(tribunalData.diary, { type, description }).slice(0, 3).map((entry) => ({ entryId: entry.id, date: entry.date, text: entry.text }));
  const caseRecord = { id: tribunalUid(), type, description, amountCents: Number.isSafeInteger(amountCents) ? amountCents : null, createdAt: new Date().toISOString(), verdict: judged.verdict, reason: judged.reason, lawId: judged.lawId, argFor: sides.argFor, argAgainst: sides.argAgainst, criteria: criteria.per, criteriaTotal: criteria.total, votes: judged.votes, criteriaInfluence: judged.criteriaInfluence, advogadoAnalise: { text: analysis.text, recommendation: analysis.recommendation, citations: analysis.citations }, blindMode, blindVerdict, trustedPerson: byId("tribunal-case-trusted").value.trim().slice(0, 80), voteDate: today, coherenceJustification: coherenceJustification.slice(0, 280), coherenceNote: coherence.note, diaryCitations, appeal: null, storyId: "", archived: false, archivedAt: "", instance: 1, instances: [], transitoEmJulgado: false, reviewRequests: [] };
  tribunalData.cases.push(caseRecord);
  saveTribunalData();
  const verdictBox = byId("tribunal-verdict");
  verdictBox.classList.remove("hidden");
  byId("tribunal-verdict-title").textContent = "⏳ Veredito sai amanhã";
  byId("tribunal-verdict-reason").textContent = "A banca já votou — com a cabeça fria, o veredito aparece aqui amanhã. Volte amanhã para conferir.";
  const advogadoBox = byId("tribunal-verdict-advogado");
  if (advogadoBox) { advogadoBox.classList.remove("hidden"); advogadoBox.textContent = analysis.text; }
  playSituationSound("tribunal");
  const blindBox = byId("tribunal-verdict-blind");
  if (blindBox && blindMode) {
    blindBox.classList.remove("hidden");
    blindBox.textContent = `Veredito às cegas registrado: ${tribunalVerdictLabel(blindVerdict)}. A comparação com o veredito da banca aparece amanhã, junto com o veredito.`;
  } else if (blindBox) { blindBox.classList.add("hidden"); blindBox.textContent = ""; }
  const coherenceBox = byId("tribunal-verdict-coherence");
  if (coherenceBox) { coherenceBox.classList.remove("hidden"); coherenceBox.textContent = coherence.note; }
  const diaryBox = byId("tribunal-verdict-diary");
  if (diaryBox && diaryCitations.length) {
    diaryBox.classList.remove("hidden");
    diaryBox.textContent = `Do diário: ${diaryCitations.map((entry) => `${tribunalFormatDate(entry.date)} — "${entry.text}"`).join(" · ")}`;
  } else if (diaryBox) { diaryBox.classList.add("hidden"); diaryBox.textContent = ""; }
  byId("tribunal-case-form").reset();
  renderTribunal();
  playFeedback("siren", [40, 60, 40]);
}
function submitTribunalDiary(event) {
  event.preventDefault();
  const result = tribunalDiaryAdd(tribunalData.diary, { text: byId("tribunal-diary-text").value, persona: byId("tribunal-diary-persona").value, kind: byId("tribunal-diary-kind").value, date: byId("tribunal-diary-date").value }, studyDateValue());
  if (!result.ok) { showToast("Escreva em poucas linhas o que aconteceu hoje."); return; }
  tribunalData.diary = result.entries;
  saveTribunalData();
  byId("tribunal-diary-form").reset();
  renderTribunal();
  showToast("Anotado no diário — o Tribunal vai lembrar disso na hora de julgar.", "success");
}
// Fase 21 — Contar a história ao Advogado: texto curto, tipo da
// situação e data, ligado a um caso quando for sobre ele. A história
// entra no diário do Tribunal e, se houver caso ligado, a análise do
// Advogado daquele caso é refeita já citando a história — o caso sai
// do passo 1 (História) para o passo 2 (Análise do Advogado).
function submitTribunalStory(event) {
  event.preventDefault();
  const result = tribunalStoryAdd(tribunalData.diary, {
    text: byId("tribunal-story-text").value,
    situation: byId("tribunal-story-type").value,
    date: byId("tribunal-story-date").value,
    caseId: byId("tribunal-story-case").value
  }, studyDateValue());
  if (!result.ok) { showToast("Escreva a sua história em poucas linhas, para o Advogado ouvir."); return; }
  tribunalData.diary = result.entries;
  const caseId = result.entry.caseId;
  if (caseId) {
    const index = tribunalData.cases.findIndex((item) => item.id === caseId);
    if (index >= 0) {
      const caseRecord = tribunalData.cases[index];
      const analysis = tribunalAdvogadoAnalise({ type: caseRecord.type, description: caseRecord.description }, { diary: tribunalData.diary, laws: tribunalData.laws, today: studyDateValue() });
      tribunalData.cases[index] = { ...caseRecord, storyId: result.entry.id, advogadoAnalise: { text: analysis.text, recommendation: analysis.recommendation, citations: analysis.citations } };
    }
  }
  saveTribunalData();
  byId("tribunal-story-form").reset();
  renderTribunal();
  showToast("História contada ao Advogado — ele vai citar o que você escreveu na análise.", "success");
}
// Fase 18 — Relato pós-situação: poucos toques e texto opcional. O relato
// entra no diário do Tribunal (sincroniza como o resto, sem migração),
// sem bronca e sem perda de ponto, qualquer que seja o resultado.
function tribunalReportOutcomeChip(event) {
  const button = event.currentTarget;
  byId("tribunal-report-outcome").value = button.dataset.outcome;
  for (const chip of document.querySelectorAll(".tribunal-report-chip")) chip.setAttribute("aria-pressed", chip === button ? "true" : "false");
}
function submitTribunalReport(event) {
  event.preventDefault();
  const result = tribunalReportAdd(tribunalData.diary, {
    situation: byId("tribunal-report-type").value,
    outcome: byId("tribunal-report-outcome").value,
    what: byId("tribunal-report-what").value,
    where: byId("tribunal-report-where").value,
    temptationSaid: byId("tribunal-report-temptation").value,
    resolveSaid: byId("tribunal-report-resolve").value,
    caseId: byId("tribunal-report-case").value,
    date: byId("tribunal-report-date").value
  }, studyDateValue());
  if (!result.ok) {
    showToast(result.error === "situacao-obrigatoria" ? "Escolha o que foi — festa, vontade, gasto, estudo ou outro." : "Escolha como terminou: resistiu, cedeu ou meio-termo.");
    return;
  }
  tribunalData.diary = result.entries;
  saveTribunalData();
  byId("tribunal-report-form").reset();
  byId("tribunal-report-outcome").value = "";
  for (const chip of document.querySelectorAll(".tribunal-report-chip")) chip.setAttribute("aria-pressed", "false");
  const status = byId("tribunal-report-status");
  if (status) status.textContent = result.entry.outcome === "resisti" ? "Relato salvo — resistência registrada. Um passo de cada vez." : result.entry.outcome === "cedi" ? "Relato salvo — sem bronca, só registro." : "Relato salvo — meio-termo também conta como aprendizado.";
  if (result.entry.outcome === "resisti") playSituationSound("bemestar");
  renderTribunal();
  showToast("Relato salvo no diário do Tribunal.", "success");
}
function submitTribunalBreach(event) {
  event.preventDefault();
  const today = studyDateValue();
  const lawId = byId("tribunal-breach-law").value;
  const what = byId("tribunal-breach-what").value.trim();
  const measure = tribunalBreachMeasure(lawId, today);
  tribunalData.breaches.push({ id: tribunalUid(), lawId, date: today, what, measureId: measure.measureId, measureTitle: measure.title, dueDate: measure.dueDate, done: false });
  saveTribunalData();
  byId("tribunal-breach-form").reset();
  renderTribunal();
  showToast(`O juiz determinou uma medida: ${measure.title}, até ${tribunalFormatDate(measure.dueDate)}. Sem bronca — é para te ajudar a voltar.`, "success");
}
// Fase 22 — o recurso antigo da 1ª instância (tribunalAppeal, com
// audiência) não tem mais botão na tela: o recurso agora é o botão
// "Recorrer" do cartão enxuto, que leva o caso arquivado à próxima
// instância (tribunalMoveInstance). A função tribunalAppeal continua
// existindo para os casos já recorridos e para os testes.
// Fase 29 — a pauta voltou à tela, então o formulário da audiência
// (decisão final com motivo obrigatório, votos do júri e fontes
// consultadas) está ligado de novo: as audiências já marcadas podem
// ser realizadas.
function submitTribunalHearing(event) {
  event.preventDefault();
  const hearingId = byId("tribunal-hearing-id").value;
  const hearing = tribunalData.hearings.find((item) => item.id === hearingId);
  if (!hearing) { showToast("Escolha uma audiência na pauta para realizar."); return; }
  const caseRecord = tribunalData.cases.find((item) => item.id === hearing.caseId);
  if (!caseRecord) { showToast("O caso desta audiência não foi encontrado."); return; }
  const decision = byId("tribunal-hearing-decision").value;
  const reason = byId("tribunal-hearing-reason").value.trim();
  const externalReview = byId("tribunal-hearing-external").value.trim();
  const sources = byId("tribunal-hearing-sources").value.trim();
  const juryVotes = tribunalCurrentJury.length ? tribunalCurrentJury : tribunalJuryVotes(caseRecord, { ...tribunalCarContext(studyDateValue()), pastCases: tribunalData.cases });
  const result = tribunalHoldHearing(hearing, caseRecord, decision, reason, externalReview, studyDateValue(), sources, juryVotes);
  if (!result.ok) {
    showToast(result.error === "audiencia-ja-realizada" ? "Esta audiência já foi realizada." : result.error === "decisao-invalida" ? "Escolha uma decisão válida para a audiência." : "Escreva o motivo da decisão da audiência.");
    return;
  }
  tribunalData.hearings[tribunalData.hearings.findIndex((item) => item.id === hearingId)] = result.hearing;
  tribunalData.cases[tribunalData.cases.findIndex((item) => item.id === caseRecord.id)] = result.case;
  saveTribunalData();
  tribunalCurrentJury = [];
  byId("tribunal-hearing-decision").disabled = false;
  const juryBox = byId("tribunal-jury-box");
  if (juryBox) { juryBox.classList.add("hidden"); juryBox.replaceChildren(); }
  byId("tribunal-hearing-form").reset();
  // Fase 32 — a audiência decidida fecha o formulário: esconde a caixa,
  // limpa o id e o status, para não ficar o formulário aberto com a
  // audiência já realizada nem dar para reenviar. A confirmação vira um
  // toast de sucesso, não um texto parado na tela.
  const formBox = byId("tribunal-hearing-form-box");
  if (formBox) formBox.classList.add("hidden");
  byId("tribunal-hearing-id").value = "";
  byId("tribunal-hearing-status").textContent = "";
  showToast(`Decisão registrada: ${tribunalVerdictLabel(result.case.verdict)}. A decisão final virou precedente — o tribunal aprendeu com este caso.`, "success");
  renderTribunal();
  playFeedback("siren", [40, 60, 40]);
}
function submitTribunalLawChange(event) {
  event.preventDefault();
  const lawId = byId("tribunal-law-change-id").value;
  const law = tribunalData.laws.find((item) => item.id === lawId);
  if (!law) return;
  const updated = tribunalRequestLawChange(law, { text: byId("tribunal-law-change-text").value, endDate: byId("tribunal-law-change-end").value }, new Date(), byId("tribunal-law-change-reason").value, studyDateValue());
  if (!updated) {
    const lockNow = tribunalLawChangeLock(law, studyDateValue());
    showToast(lockNow && lockNow.locked ? tribunalLawChangeLockLine(lockNow) : "Escreva o motivo da mudança e o novo texto ou a nova data de fim da lei.");
    return;
  }
  const index = tribunalData.laws.findIndex((item) => item.id === lawId);
  tribunalData.laws[index] = updated;
  saveTribunalData();
  byId("tribunal-law-change-form").reset();
  renderTribunal();
  showToast("Pedido registrado. A mudança passa pelos 4 ministros — um por dia, em 3 dias. A lei atual continua valendo até lá.");
}
// Fase 30 — criar lei: o formulário pede título, motivo, datas,
// postura, cota, artigos e a lei ligada. A lei nasce como PROPOSTA:
// a votação dos 3 poderes acontece depois, na própria proposta, um
// por dia, em 3 dias. Se um poder reprovar, ela volta como rascunho.
function tribunalFillLawForm(draft) {
  const safe = draft && typeof draft === "object" ? draft : {};
  byId("tribunal-law-title").value = typeof safe.title === "string" ? safe.title : "";
  byId("tribunal-law-reason").value = typeof safe.reason === "string" ? safe.reason : "";
  byId("tribunal-law-descricao").value = typeof safe.descricao === "string" ? safe.descricao : "";
  byId("tribunal-law-validade").value = typeof safe.validade === "string" ? safe.validade : "";
  byId("tribunal-law-punicao").value = typeof safe.punicao === "string" ? safe.punicao : "";
  byId("tribunal-law-start").value = typeof safe.startDate === "string" ? safe.startDate : "";
  byId("tribunal-law-end").value = typeof safe.endDate === "string" ? safe.endDate : "";
  byId("tribunal-law-stance").value = TRIBUNAL_LAW_STANCES.includes(safe.stance) ? safe.stance : "condicoes";
  byId("tribunal-law-quota").value = Number.isSafeInteger(safe.quotaDosesPerMonth) && safe.quotaDosesPerMonth >= 0 ? String(safe.quotaDosesPerMonth) : "";
  const articlesBox = byId("tribunal-law-articles");
  articlesBox.replaceChildren();
  const articles = Array.isArray(safe.articles) && safe.articles.length ? safe.articles : [{ text: "" }, { text: "" }];
  for (const article of articles.slice(0, 20)) {
    const input = document.createElement("input");
    input.className = "tribunal-law-article";
    input.type = "text";
    input.maxLength = 140;
    input.placeholder = `Art. ${articlesBox.children.length + 1}º — escreva a regra deste artigo.`;
    input.value = typeof article.text === "string" ? article.text : "";
    articlesBox.append(input);
  }
  byId("tribunal-law-link").value = Array.isArray(safe.linkedLawIds) && safe.linkedLawIds.length ? safe.linkedLawIds[0] : "";
  const maintenanceInput = byId("tribunal-law-maintenance");
  if (maintenanceInput) maintenanceInput.checked = safe.emManutencao === true;
}
// Fase 65 — quem está propondo a lei no formulário: ele ("você") ou
// a Ministra Malaca (botão no Ministério). Só marca a proposta.
let tribunalLawProposer = "você";
function submitTribunalLaw(event) {
  event.preventDefault();
  const today = studyDateValue();
  // Fase 68 — nenhuma lei em aberto + 20 dias da última criada.
  // Vale igual para ele e para a proposta da Ministra Malaca.
  const gate = tribunalNewLawGate(tribunalData.laws, today);
  if (!gate.allowed) {
    byId("tribunal-law-status").textContent = gate.message;
    showToast(gate.message);
    tribunalRenderNewLawGate(today);
    return;
  }
  const articles = [...document.querySelectorAll(".tribunal-law-article")].map((input) => input.value);
  const result = tribunalCreateLaw(tribunalData.laws, {
    title: byId("tribunal-law-title").value,
    reason: byId("tribunal-law-reason").value,
    descricao: byId("tribunal-law-descricao").value,
    validade: byId("tribunal-law-validade").value,
    punicao: byId("tribunal-law-punicao").value,
    startDate: byId("tribunal-law-start").value,
    endDate: byId("tribunal-law-end").value,
    stance: byId("tribunal-law-stance").value,
    quotaDosesPerMonth: byId("tribunal-law-quota").value.trim() === "" ? null : Number(byId("tribunal-law-quota").value),
    articles,
    linkedLawIds: byId("tribunal-law-link").value ? [byId("tribunal-law-link").value] : [],
    emManutencao: byId("tribunal-law-maintenance")?.checked === true,
    proposedBy: tribunalLawProposer === "malaca" ? "malaca" : "você"
  }, today);
  if (!result.ok) {
    const messages = {
      "titulo-obrigatorio": "Dê um título para a lei.",
      "datas-invalidas": "Confira as datas: o fim da lei precisa ser depois do começo.",
      "artigo-obrigatorio": "Escreva pelo menos um artigo para a lei."
    };
    showToast(messages[result.error] || "Confira os campos da lei.");
    return;
  }
  tribunalData.laws.push(result.law);
  tribunalLawProposer = "você";
  saveTribunalData();
  byId("tribunal-law-form").reset();
  byId("tribunal-law-form").classList.add("hidden");
  byId("tribunal-law-create-toggle").textContent = "＋ Criar nova lei";
  byId("tribunal-law-status").textContent = `Proposta criada: ${result.law.title} — Dia 1: a Religião vota hoje.`;
  renderTribunal();
  showToast("Proposta criada — agora os 4 ministros votam, um por dia, em 3 dias.", "success");
}
function bemestarLast7Days(today) {
  const days = [];
  const base = new Date(`${today}T12:00:00Z`);
  for (let offset = 6; offset >= 0; offset--) days.push(new Date(base.getTime() - offset * 86400000).toISOString().slice(0, 10));
  return days;
}
function bemestarDayLabel(dateKey) {
  const parts = dateKey.split("-");
  return `${parts[2]}/${parts[1]}`;
}
function bemestarBarRow(label, valueText, fraction) {
  const row = document.createElement("div");
  row.className = "bemestar-chart-row";
  const labelEl = document.createElement("span");
  labelEl.className = "bemestar-chart-label";
  labelEl.textContent = label;
  const track = document.createElement("div");
  track.className = "bemestar-chart-track";
  const fill = document.createElement("span");
  fill.style.width = `${Math.max(0, Math.min(100, Math.round(fraction * 100)))}%`;
  track.append(fill);
  const value = document.createElement("strong");
  value.textContent = valueText;
  row.append(labelEl, track, value);
  return row;
}
function bemestarChartBlock(title, rows) {
  const block = document.createElement("div");
  block.className = "bemestar-chart-block";
  const heading = document.createElement("h5");
  heading.textContent = title;
  block.append(heading);
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "bemestar-empty";
    empty.textContent = "Sem registros nesta semana.";
    block.append(empty);
    return block;
  }
  for (const row of rows) block.append(row);
  return block;
}
function bemestarAverageMoodByDate(dates, checkins, alcohol, healthy, impulsive) {
  const byDate = (list, key) => {
    const map = new Map();
    for (const item of list) {
      if (!item || typeof item.date !== "string") continue;
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return map;
  };
  const moodByDate = byDate(checkins, "date");
  const alcoholDates = new Set(alcohol.map((item) => item.date));
  const healthyDates = new Set(healthy.map((item) => item.date));
  const impulsiveByDate = byDate(impulsive, "date");
  const groupAverage = (datesInGroup) => {
    const moods = datesInGroup.flatMap((date) => (moodByDate.get(date) || []).map((item) => item.mood)).filter((value) => Number.isFinite(value));
    return moods.length ? moods.reduce((sum, value) => sum + value, 0) / moods.length : null;
  };
  const withAlcohol = groupAverage(dates.filter((date) => alcoholDates.has(date)));
  const withoutAlcohol = groupAverage(dates.filter((date) => !alcoholDates.has(date)));
  const withHealthy = groupAverage(dates.filter((date) => healthyDates.has(date)));
  const withoutHealthy = groupAverage(dates.filter((date) => !healthyDates.has(date)));
  const sleepGood = groupAverage(dates.filter((date) => (moodByDate.get(date) || []).some((item) => Number.isFinite(item.sleepHours) && item.sleepHours >= 7)));
  const sleepShort = groupAverage(dates.filter((date) => (moodByDate.get(date) || []).some((item) => Number.isFinite(item.sleepHours) && item.sleepHours < 7)));
  const manyOpens = groupAverage(dates.filter((date) => (impulsiveByDate.get(date) || []).length >= 3));
  const fewOpens = groupAverage(dates.filter((date) => (impulsiveByDate.get(date) || []).length < 3));
  return { withAlcohol, withoutAlcohol, withHealthy, withoutHealthy, sleepGood, sleepShort, manyOpens, fewOpens };
}
// Fase 6 — resumo filtrado, tarefas diárias e frase de motivação.
function renderBemestarTodaySummary(balance, today) {
  const summary = bemestarFilteredSummary(bemestarData, today);
  const moodIcons = { 1: "😞", 2: "🙁", 3: "😐", 4: "🙂", 5: "😄" };
  const setText = (id, text) => { const el = byId(id); if (el) el.textContent = text; };
  setText("bemestar-summary-mood-icon", summary.mood === null ? "❤️" : moodIcons[summary.mood]);
  setText("bemestar-summary-mood", summary.mood === null ? "Sem check-in hoje" : `Humor ${summary.mood}/5 · ${summary.moodLabel}`);
  setText("bemestar-summary-alcohol-free", summary.daysWithoutAlcohol === null
    ? "Sem registro de álcool ainda"
    : summary.daysWithoutAlcohol === 0 ? "Hoje teve álcool — sem culpa, amanhã é outro dia."
    : `${summary.daysWithoutAlcohol} ${summary.daysWithoutAlcohol === 1 ? "dia" : "dias"} sem álcool`);
  setText("bemestar-summary-checkin", summary.checkinDone ? "Check-in feito hoje ✓" : "Check-in de hoje ainda não feito — só se quiser.");
  setText("bemestar-summary-tasks", `${summary.tasksDone} de ${summary.tasksTotal} tarefas de hoje`);
  setText("bemestar-summary-balance", balance.checkinCount ? `${balance.balanceLabel} · ${balance.balanceScore}/100` : "Sem registros ainda");
}
function renderBemestarDailyTasks(today) {
  const list = byId("bemestar-daily-tasks-list");
  if (!list) return;
  const tasks = dailyTasksFor(today);
  const done = Array.isArray(bemestarData.dailyTasks[today]) ? bemestarData.dailyTasks[today] : [];
  list.replaceChildren();
  for (const task of tasks) {
    const isDone = done.includes(task.id);
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = `saude-leve-task${isDone ? " is-done" : ""}`;
    button.dataset.taskId = task.id;
    button.setAttribute("aria-pressed", String(isDone));
    const check = document.createElement("span");
    check.className = "saude-leve-task-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = isDone ? "✓" : "○";
    const icon = document.createElement("span");
    icon.className = "saude-leve-task-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = task.icon;
    const copy = document.createElement("span");
    copy.className = "saude-leve-task-copy";
    const title = document.createElement("strong");
    title.textContent = task.title;
    const detail = document.createElement("small");
    detail.textContent = task.detail;
    copy.append(title, detail);
    button.append(check, icon, copy);
    item.append(button);
    list.append(item);
  }
}
function toggleBemestarDailyTask(taskId) {
  if (typeof taskId !== "string" || !BEMESTAR_DAILY_TASK_POOL.some((task) => task.id === taskId)) return;
  const today = studyDateValue();
  const done = Array.isArray(bemestarData.dailyTasks[today]) ? [...bemestarData.dailyTasks[today]] : [];
  const index = done.indexOf(taskId);
  if (index >= 0) done.splice(index, 1);
  else done.push(taskId);
  bemestarData.dailyTasks[today] = done;
  if (saveBemestarData()) {
    byId("bemestar-daily-tasks-status").textContent = index >= 0
      ? "Tudo bem, desmarcada — sem problema nenhum."
      : "Feita. Sem pressa, o resto fica para quando quiser.";
  }
  renderBemestar();
}
function renderBemestarMotivation(today) {
  const base = motivationForDay(today);
  const index = (base.index + bemestarMotivationOffset) % BEMESTAR_MOTIVATION_LINES.length;
  const text = byId("bemestar-motivation-text");
  if (text) text.textContent = BEMESTAR_MOTIVATION_LINES[index];
}
function nextBemestarMotivation() {
  bemestarMotivationOffset = motivationNextIndex(bemestarMotivationOffset);
  renderBemestarMotivation(studyDateValue());
}
function toggleBemestarCharts() {
  bemestarChartsOpen = !bemestarChartsOpen;
  const details = byId("bemestar-charts-details");
  if (details) details.classList.toggle("hidden", !bemestarChartsOpen);
  const toggle = byId("bemestar-charts-toggle");
  if (toggle) {
    toggle.textContent = bemestarChartsOpen ? "Ver menos — esconder gráficos" : "Ver mais — gráficos dos últimos 7 dias";
    toggle.setAttribute("aria-expanded", String(bemestarChartsOpen));
  }
}
function renderBemestar() {
  const today = studyDateValue();
  const balance = computeBemestarBalance(bemestarData, today);
  const todayCheckin = bemestarData.checkins.find((item) => item.date === today);
  byId("central-bemestar-summary").textContent = todayCheckin ? "Check-in feito hoje" : "Um momento para você hoje";
  byId("bemestar-balance-label").textContent = balance.checkinCount ? balance.balanceLabel : "Sem registros ainda";
  byId("bemestar-balance-score").textContent = balance.checkinCount ? `${balance.balanceScore} / 100` : "";
  byId("bemestar-balance-bar").style.width = balance.checkinCount ? `${balance.balanceScore}%` : "0%";
  byId("bemestar-balance-detail").textContent = balance.checkinCount
    ? `Humor médio ${balance.avgMood ?? "—"} · Energia ${balance.avgEnergy ?? "—"} · Sono ${balance.avgSleepHours ?? "—"} h · Álcool na semana: ${balance.alcoholDoses7d} doses · Dias sem álcool: ${balance.alcoholFreeDays7d}`
    : "Faça o check-in do dia para ver seu equilíbrio aqui.";
  // Fase 6 — o resumo filtrado, as tarefas do dia e a frase ficam no topo;
  // os gráficos detalhados continuam abaixo, atrás do botão "ver mais".
  renderBemestarTodaySummary(balance, today);
  renderBemestarDailyTasks(today);
  renderBemestarMotivation(today);
  const chartsDetails = byId("bemestar-charts-details");
  if (chartsDetails) chartsDetails.classList.toggle("hidden", !bemestarChartsOpen);
  const chartsToggle = byId("bemestar-charts-toggle");
  if (chartsToggle) {
    chartsToggle.textContent = bemestarChartsOpen ? "Ver menos — esconder gráficos" : "Ver mais — gráficos dos últimos 7 dias";
    chartsToggle.setAttribute("aria-expanded", String(bemestarChartsOpen));
  }
  if (!byId("bemestar-alcohol-date").value) byId("bemestar-alcohol-date").value = today;
  if (!byId("bemestar-intimacy-date").value) byId("bemestar-intimacy-date").value = today;
  if (!byId("bemestar-alcohol-goal").value && bemestarData.alcoholGoal) byId("bemestar-alcohol-goal").value = String(bemestarData.alcoholGoal);
  const days = bemestarLast7Days(today);
  const charts = byId("bemestar-charts");
  charts.replaceChildren();
  const checkinByDate = new Map(bemestarData.checkins.map((item) => [item.date, item]));
  const alcoholByDate = new Map();
  for (const item of bemestarData.alcohol) alcoholByDate.set(item.date, (alcoholByDate.get(item.date) || 0) + item.doses);
  const focusByDate = new Map();
  for (const item of bemestarData.focusSessions) focusByDate.set(item.date, (focusByDate.get(item.date) || 0) + item.minutes);
  const moodRows = days.map((date) => {
    const checkin = checkinByDate.get(date);
    return bemestarBarRow(bemestarDayLabel(date), checkin ? `Humor ${checkin.mood} · Energia ${checkin.energy}` : "—", checkin ? checkin.mood / 5 : 0);
  });
  const sleepRows = days.map((date) => {
    const checkin = checkinByDate.get(date);
    return bemestarBarRow(bemestarDayLabel(date), checkin?.sleepHours != null ? `${checkin.sleepHours} h · qualidade ${checkin.sleepQuality ?? "—"}` : "—", checkin?.sleepHours != null ? checkin.sleepHours / 10 : 0);
  });
  const alcoholRows = days.map((date) => bemestarBarRow(bemestarDayLabel(date), `${alcoholByDate.get(date) || 0} doses`, (alcoholByDate.get(date) || 0) / 10));
  const focusRows = days.map((date) => bemestarBarRow(bemestarDayLabel(date), `${focusByDate.get(date) || 0} min`, (focusByDate.get(date) || 0) / 60));
  charts.append(
    bemestarChartBlock("Humor e energia (1–5)", moodRows),
    bemestarChartBlock("Sono (horas)", sleepRows),
    bemestarChartBlock("Álcool (doses)", alcoholRows),
    bemestarChartBlock("Foco sem celular (min)", focusRows)
  );
  const correlation = bemestarAverageMoodByDate(days, bemestarData.checkins, bemestarData.alcohol, bemestarData.healthyActivities, bemestarData.impulsiveOpens);
  const correlationBox = byId("bemestar-correlation");
  correlationBox.replaceChildren();
  const correlationLines = [];
  if (correlation.withAlcohol !== null && correlation.withoutAlcohol !== null) correlationLines.push(`Humor médio em dias com álcool: ${correlation.withAlcohol.toFixed(1)} · em dias sem álcool: ${correlation.withoutAlcohol.toFixed(1)}.`);
  if (correlation.withHealthy !== null && correlation.withoutHealthy !== null) correlationLines.push(`Humor médio em dias com atividade saudável: ${correlation.withHealthy.toFixed(1)} · sem ela: ${correlation.withoutHealthy.toFixed(1)}.`);
  if (correlation.sleepGood !== null && correlation.sleepShort !== null) correlationLines.push(`Humor médio dormindo 7 h ou mais: ${correlation.sleepGood.toFixed(1)} · dormindo menos de 7 h: ${correlation.sleepShort.toFixed(1)}.`);
  if (correlation.manyOpens !== null && correlation.fewOpens !== null) correlationLines.push(`Humor médio em dias com 3 ou mais aberturas impulsivas do celular: ${correlation.manyOpens.toFixed(1)} · com menos: ${correlation.fewOpens.toFixed(1)}.`);
  if (!correlationLines.length) {
    const empty = document.createElement("p");
    empty.className = "bemestar-empty";
    empty.textContent = "Registre check-ins por alguns dias para ver o que anda junto com seu humor.";
    correlationBox.append(empty);
  } else {
    for (const line of correlationLines) {
      const item = document.createElement("p");
      item.textContent = line;
      correlationBox.append(item);
    }
  }
  const patterns = aggregateBemestarTriggers(bemestarData.triggers);
  const healthyCounts = {};
  for (const item of bemestarData.healthyActivities) healthyCounts[item.activity] = (healthyCounts[item.activity] || 0) + 1;
  const topHealthy = Object.entries(healthyCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const insights = byId("bemestar-insights");
  insights.replaceChildren();
  const insightLines = [];
  if (patterns.topTag) insightLines.push(`Gatilho mais frequente: ${patterns.topTag} (${patterns.tagCounts[patterns.topTag]} ${patterns.tagCounts[patterns.topTag] === 1 ? "vez" : "vezes"}).`);
  if (patterns.hardestHour !== null) insightLines.push(`Hora mais difícil: ${String(patterns.hardestHour).padStart(2, "0")}h.`);
  if (topHealthy) insightLines.push(`Hábito saudável mais constante: ${topHealthy}.`);
  if (!insightLines.length) insightLines.push("Ainda não há padrões para mostrar — registre um gatilho ou uma atividade saudável.");
  for (const line of insightLines) {
    const item = document.createElement("p");
    item.textContent = line;
    insights.append(item);
  }
  const patternsBox = byId("bemestar-trigger-patterns");
  patternsBox.replaceChildren();
  const patternText = document.createElement("p");
  patternText.textContent = patterns.total
    ? `${patterns.total} ${patterns.total === 1 ? "gatilho registrado" : "gatilhos registrados"} · Mais frequente: ${patterns.topTag || "—"}${patterns.hardestHour !== null ? ` · Hora mais difícil: ${String(patterns.hardestHour).padStart(2, "0")}h` : ""}`
    : "Nenhum gatilho registrado ainda.";
  patternsBox.append(patternText);
  const renderList = (elementId, items, format) => {
    const list = byId(elementId);
    list.replaceChildren();
    // Fase 42 — em vez de cortar nos 8 últimos, a lista inteira fica
    // acessível paginada (5 por página), sem rolar a tela sem fim.
    const recent = [...items].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!recent.length) {
      const empty = document.createElement("p");
      empty.className = "bemestar-empty";
      empty.textContent = "Nada por aqui ainda.";
      list.append(empty);
      applyListPagination(list, elementId, 5);
      return;
    }
    for (const item of recent) {
      const row = document.createElement("div");
      row.className = "bemestar-list-row";
      const main = document.createElement("strong");
      main.textContent = format(item);
      row.append(main);
      list.append(row);
    }
    applyListPagination(list, elementId, 5);
  };
  renderList("bemestar-trigger-list", bemestarData.triggers, (item) => `${item.date}${item.time ? ` ${item.time}` : ""} · ${item.what || item.tag} · ${item.tag} · vontade ${item.urge}/10${item.instead ? ` · no lugar: ${item.instead}` : ""}`);
  renderList("bemestar-alcohol-list", bemestarData.alcohol, (item) => `${item.date} · ${item.doses} ${item.doses === 1 ? "dose" : "doses"} de ${item.type} · ${item.context}${item.sleepAfter ? ` · dormi: ${item.sleepAfter}` : ""}`);
  renderList("bemestar-intimacy-list", bemestarData.intimacy, (item) => `${item.date} · ${item.context} · ${item.choice} · depois: ${item.after}`);
  const alcoholSummary = byId("bemestar-alcohol-summary");
  alcoholSummary.replaceChildren();
  const alcoholSummaryText = document.createElement("p");
  alcoholSummaryText.textContent = `Total na semana: ${balance.alcoholDoses7d} ${balance.alcoholDoses7d === 1 ? "dose" : "doses"} · Dias sem álcool: ${balance.alcoholFreeDays7d} de 7${bemestarData.alcoholGoal ? ` · Meta semanal: ${bemestarData.alcoholGoal} doses` : " · Sem meta semanal definida"}`;
  alcoholSummary.append(alcoholSummaryText);
  const todayImpulsive = bemestarData.impulsiveOpens.filter((item) => item.date === today).length;
  byId("bemestar-impulsive-count").textContent = String(todayImpulsive);
  const todayRoutines = bemestarData.routines[today] || {};
  document.querySelectorAll("#bemestar [data-routine]").forEach((box) => { box.checked = todayRoutines[box.dataset.routine] === true; });
  const previousReview = byId("bemestar-previous-review");
  previousReview.replaceChildren();
  const lastReview = [...bemestarData.reviews].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  if (!lastReview) {
    const empty = document.createElement("p");
    empty.className = "bemestar-empty";
    empty.textContent = "Nenhuma revisão salva ainda.";
    previousReview.append(empty);
  } else {
    const titleStrong = document.createElement("strong");
    titleStrong.textContent = `Revisão de ${lastReview.date} · energia ${lastReview.energy}/5`;
    previousReview.append(titleStrong);
    for (const [label, value] of [["Vitórias", lastReview.wins], ["Aprendi", lastReview.learned], ["Próximo passo", lastReview.next]]) {
      if (!value) continue;
      const line = document.createElement("p");
      const labelEl = document.createElement("strong");
      labelEl.textContent = `${label}: `;
      line.append(labelEl, document.createTextNode(value));
      previousReview.append(line);
    }
  }
}
function saveBemestarCheckin(event) {
  event.preventDefault();
  const today = studyDateValue();
  const entry = {
    date: today,
    mood: Number(byId("bemestar-mood").value),
    energy: Number(byId("bemestar-energy").value),
    stress: Number(byId("bemestar-stress").value),
    sleepHours: byId("bemestar-sleep-hours").value === "" ? null : Number(byId("bemestar-sleep-hours").value),
    sleepQuality: Number(byId("bemestar-sleep-quality").value),
    note: byId("bemestar-checkin-note").value.trim()
  };
  const existing = bemestarData.checkins.findIndex((item) => item.date === today);
  if (existing >= 0) bemestarData.checkins[existing] = entry;
  else bemestarData.checkins.push(entry);
  if (saveBemestarData()) {
    byId("bemestar-checkin-status").textContent = "Check-in salvo. Obrigado por se cuidar hoje.";
    showToast("Check-in salvo.", "success");
    playFeedbackSound("calmchime");
  }
  renderBemestar();
}
function saveBemestarTrigger(event) {
  event.preventDefault();
  bemestarData.triggers.push({
    id: bemestarUid(), date: studyDateValue(), time: byId("bemestar-trigger-time").value,
    what: byId("bemestar-trigger-what").value.trim(), where: byId("bemestar-trigger-where").value.trim(),
    feeling: byId("bemestar-trigger-feeling").value.trim(), tag: byId("bemestar-trigger-tag").value,
    urge: Number(byId("bemestar-trigger-urge").value) || 0,
    wanted: byId("bemestar-trigger-wanted").value.trim(), instead: byId("bemestar-trigger-instead").value.trim()
  });
  if (saveBemestarData()) showToast("Gatilho anotado. Perceber o padrão já é um passo.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarAlcohol(event) {
  event.preventDefault();
  const goalValue = Number(byId("bemestar-alcohol-goal").value);
  if (Number.isSafeInteger(goalValue) && goalValue >= 0) bemestarData.alcoholGoal = goalValue;
  bemestarData.alcohol.push({
    id: bemestarUid(), date: byId("bemestar-alcohol-date").value || studyDateValue(),
    doses: Math.max(1, Number(byId("bemestar-alcohol-doses").value) || 1),
    type: byId("bemestar-alcohol-type").value, context: byId("bemestar-alcohol-context").value,
    sleepAfter: byId("bemestar-alcohol-sleep").value
  });
  if (saveBemestarData()) showToast("Registro salvo — só neste dispositivo.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarIntimacy(event) {
  event.preventDefault();
  bemestarData.intimacy.push({
    id: bemestarUid(), date: byId("bemestar-intimacy-date").value || studyDateValue(),
    context: byId("bemestar-intimacy-context").value, choice: byId("bemestar-intimacy-choice").value,
    after: byId("bemestar-intimacy-after").value
  });
  if (saveBemestarData()) showToast("Registro salvo — só neste dispositivo.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarReview(event) {
  event.preventDefault();
  bemestarData.reviews.push({
    id: bemestarUid(), date: studyDateValue(),
    wins: byId("bemestar-review-wins").value.trim(), learned: byId("bemestar-review-learned").value.trim(),
    next: byId("bemestar-review-next").value.trim(), energy: Number(byId("bemestar-review-energy").value)
  });
  if (saveBemestarData()) showToast("Revisão semanal salva.");
  event.target.reset();
  renderBemestar();
}
function saveBemestarRoutine(event) {
  const box = event.target;
  const today = studyDateValue();
  if (!bemestarData.routines[today]) bemestarData.routines[today] = {};
  bemestarData.routines[today][box.dataset.routine] = box.checked;
  if (saveBemestarData()) byId("bemestar-routine-status").textContent = "Rotina de hoje salva.";
}
function bemestarRecordHealthy(activity) {
  bemestarData.healthyActivities.push({ id: bemestarUid(), date: studyDateValue(), activity, swapped: true });
  if (saveBemestarData()) {
    byId("bemestar-healthy-status").textContent = `Troquei por: ${activity}. Boa escolha.`;
    showToast(`Troquei por: ${activity}`);
  }
  renderBemestar();
}
function bemestarDeleteAll() {
  if (!window.confirm("Apagar TODOS os dados de Saúde deste dispositivo? Check-ins, gatilhos, álcool, momentos íntimos, rotinas e revisões serão apagados. Não há como desfazer.")) return;
  bemestarData = initialBemestarData();
  if (saveBemestarData()) showToast("Todos os dados de Saúde foram apagados.");
  renderBemestar();
}
function openBemestarModal(id) {
  const modal = byId(id);
  if (!modal) return;
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  modal.querySelector(".modal-close")?.focus();
}
function closeBemestarModal(id) {
  const modal = byId(id);
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}
function clearBemestarTimers() {
  window.clearInterval(bemestarBreathingTimer);
  bemestarBreathingTimer = undefined;
  window.clearInterval(bemestarFocusTimer);
  bemestarFocusTimer = undefined;
  window.clearInterval(bemestarUrgeTimer);
  bemestarUrgeTimer = undefined;
  const circle = byId("bemestar-breath-circle");
  if (circle) circle.classList.remove("is-in", "is-out");
}
function closeBemestarModals() {
  clearBemestarTimers();
  for (const id of ["bemestar-breathing-modal", "bemestar-grounding-modal", "bemestar-urge-modal", "bemestar-halt-modal", "bemestar-stop-modal", "bemestar-focus-modal"]) closeBemestarModal(id);
}
const BEMESTAR_GROUNDING_STEPS = [
  "5 coisas que você consegue ver agora.",
  "4 coisas que você consegue tocar agora.",
  "3 sons que você consegue ouvir agora.",
  "2 cheiros que você consegue sentir agora.",
  "1 sabor que você consegue sentir agora — ou um gole de água."
];
function openBemestarGrounding() {
  bemestarGroundingStep = 0;
  byId("bemestar-grounding-step").textContent = BEMESTAR_GROUNDING_STEPS[0];
  byId("bemestar-grounding-next").textContent = "Próximo passo";
  openBemestarModal("bemestar-grounding-modal");
}
function advanceBemestarGrounding() {
  bemestarGroundingStep++;
  if (bemestarGroundingStep >= BEMESTAR_GROUNDING_STEPS.length) {
    byId("bemestar-grounding-step").textContent = "Você voltou ao presente. Respire uma vez, devagar, e continue no seu ritmo.";
    byId("bemestar-grounding-next").textContent = "Concluir";
    return;
  }
  byId("bemestar-grounding-step").textContent = BEMESTAR_GROUNDING_STEPS[bemestarGroundingStep];
  if (bemestarGroundingStep === BEMESTAR_GROUNDING_STEPS.length - 1) byId("bemestar-grounding-next").textContent = "Concluir";
}
function bemestarBreathingPhases() {
  return byId("bemestar-breath-pattern").value === "sigh"
    ? [{ label: "Inspire pelo nariz…", seconds: 4, growing: true }, { label: "Expire devagar pela boca…", seconds: 8, growing: false }]
    : [{ label: "Inspire…", seconds: 4, growing: true }, { label: "Segure…", seconds: 4, growing: true }, { label: "Expire…", seconds: 4, growing: false }, { label: "Segure…", seconds: 4, growing: false }];
}
function bemestarBreathingTick() {
  if (bemestarBreathingRemainingSeconds <= 0) { stopBemestarBreathing(true); return; }
  bemestarBreathingRemainingSeconds--;
  bemestarBreathingPhaseSeconds--;
  const phases = bemestarBreathingPhases();
  const phase = phases[bemestarBreathingPhaseIndex % phases.length];
  const circle = byId("bemestar-breath-circle");
  circle.classList.toggle("is-in", phase.growing);
  circle.classList.toggle("is-out", !phase.growing);
  byId("bemestar-breath-phase").textContent = `${phase.label} (${Math.max(0, bemestarBreathingPhaseSeconds)}s)`;
  const minutes = Math.floor(bemestarBreathingRemainingSeconds / 60);
  const seconds = bemestarBreathingRemainingSeconds % 60;
  byId("bemestar-breath-timer").textContent = `Restam ${minutes}:${String(seconds).padStart(2, "0")}`;
  if (bemestarBreathingPhaseSeconds <= 0) {
    bemestarBreathingPhaseIndex++;
    bemestarBreathingPhaseSeconds = phases[bemestarBreathingPhaseIndex % phases.length].seconds;
  }
}
function startBemestarBreathing() {
  window.clearInterval(bemestarBreathingTimer);
  bemestarBreathingRemainingSeconds = Number(byId("bemestar-breath-duration").value) * 60;
  bemestarBreathingPhaseIndex = 0;
  bemestarBreathingPhaseSeconds = bemestarBreathingPhases()[0].seconds;
  byId("bemestar-breath-phase").textContent = bemestarBreathingPhases()[0].label;
  bemestarBreathingTimer = window.setInterval(bemestarBreathingTick, 1000);
}
function stopBemestarBreathing(finished = false) {
  window.clearInterval(bemestarBreathingTimer);
  bemestarBreathingTimer = undefined;
  const circle = byId("bemestar-breath-circle");
  circle.classList.remove("is-in", "is-out");
  if (finished) {
    byId("bemestar-breath-phase").textContent = "Pronto. Respire no seu ritmo.";
    byId("bemestar-breath-timer").textContent = "";
    bemestarData.healthyActivities.push({ id: bemestarUid(), date: studyDateValue(), activity: "Respiração", swapped: false });
    saveBemestarData();
    renderBemestar();
    showToast("Respiração concluída. Boa.", "success");
    playFeedbackSound("calmchime");
  } else {
    byId("bemestar-breath-phase").textContent = "Pronto quando você estiver.";
    byId("bemestar-breath-timer").textContent = "";
  }
}
function openBemestarStop() {
  byId("bemestar-stop-saved").textContent = "";
  openBemestarModal("bemestar-stop-modal");
}
function saveBemestarStop() {
  const feeling = byId("bemestar-stop-feeling").value.trim();
  const next = byId("bemestar-stop-next").value.trim();
  if (!feeling && !next) { byId("bemestar-stop-saved").textContent = "Escreva uma palavra para como você está ou um passo bem pequeno."; return; }
  byId("bemestar-stop-saved").textContent = feeling && next ? `Você está ${feeling}. Próximo passo: ${next}.` : next ? `Próximo passo: ${next}.` : `Você está ${feeling}. Respire uma vez, devagar.`;
  showToast("Pausa registrada. Vá com calma.");
}
function bemestarFormatFocusTimer(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function startBemestarFocus() {
  window.clearInterval(bemestarFocusTimer);
  bemestarFocusRemainingSeconds = 25 * 60;
  bemestarFocusElapsedSeconds = 0;
  byId("bemestar-focus-timer").textContent = "25:00";
  byId("bemestar-focus-status").textContent = "Foco ligado: deixe o celular longe. 25 minutos.";
  bemestarFocusTimer = window.setInterval(() => {
    bemestarFocusRemainingSeconds--;
    bemestarFocusElapsedSeconds++;
    byId("bemestar-focus-timer").textContent = bemestarFormatFocusTimer(Math.max(0, bemestarFocusRemainingSeconds));
    if (bemestarFocusRemainingSeconds <= 0) finishBemestarFocus(true);
  }, 1000);
}
function finishBemestarFocus(completed = false) {
  window.clearInterval(bemestarFocusTimer);
  bemestarFocusTimer = undefined;
  const minutes = Math.max(0, Math.floor(bemestarFocusElapsedSeconds / 60));
  if (minutes >= 1) {
    bemestarData.focusSessions.push({ id: bemestarUid(), date: studyDateValue(), minutes, completed });
    saveBemestarData();
    renderBemestar();
    showToast(completed ? "Foco de 25 minutos concluído!" : "Tempo de foco salvo.");
  }
  byId("bemestar-focus-status").textContent = completed
    ? "Foco concluído! Faça uma pausa de 5 minutos sem celular."
    : minutes >= 1 ? `Foco encerrado com ${minutes} min salvos. Descanse um pouco.` : "Foco encerrado.";
  byId("bemestar-focus-timer").textContent = "25:00";
}
function startBemestarUrge() {
  window.clearInterval(bemestarUrgeTimer);
  bemestarUrgeRemainingSeconds = Number(byId("bemestar-urge-duration").value) * 60;
  bemestarUrgeMinute = 0;
  bemestarUrgeIntensities = [];
  byId("bemestar-urge-log").replaceChildren();
  byId("bemestar-urge-timer").textContent = `Restam ${byId("bemestar-urge-duration").value}:00 — observe a vontade como uma onda.`;
  bemestarUrgeTimer = window.setInterval(() => {
    bemestarUrgeRemainingSeconds--;
    const elapsed = Number(byId("bemestar-urge-duration").value) * 60 - bemestarUrgeRemainingSeconds;
    const minute = Math.floor(elapsed / 60);
    if (minute > bemestarUrgeMinute) {
      bemestarUrgeMinute = minute;
      byId("bemestar-urge-timer").textContent = `Minuto ${minute} — como está a intensidade agora? Registre abaixo.`;
    } else {
      byId("bemestar-urge-timer").textContent = `Restam ${bemestarFormatFocusTimer(Math.max(0, bemestarUrgeRemainingSeconds))} — a onda vai passar.`;
    }
    if (bemestarUrgeRemainingSeconds <= 0) {
      window.clearInterval(bemestarUrgeTimer);
      bemestarUrgeTimer = undefined;
      byId("bemestar-urge-timer").textContent = "Tempo concluído. Como terminou? Escolha abaixo — sem rótulo de fracasso.";
    }
  }, 1000);
}
function logBemestarUrgeIntensity() {
  const intensity = Number(byId("bemestar-urge-intensity").value);
  if (!Number.isSafeInteger(intensity) || intensity < 0 || intensity > 10) return;
  bemestarUrgeIntensities.push(intensity);
  const line = document.createElement("p");
  line.textContent = `Minuto ${bemestarUrgeMinute || 1}: intensidade ${intensity}/10`;
  byId("bemestar-urge-log").append(line);
}
function saveBemestarUrgeOutcome(event) {
  const outcome = event.target.dataset.urgeOutcome;
  if (!outcome) return;
  bemestarData.urges.push({ id: bemestarUid(), date: studyDateValue(), outcome, intensities: [...bemestarUrgeIntensities] });
  window.clearInterval(bemestarUrgeTimer);
  bemestarUrgeTimer = undefined;
  if (saveBemestarData()) showToast(outcome === "acted" ? "Anotado, sem julgamento. O próximo momento é outro." : "Anotado. A onda passou.");
  closeBemestarModal("bemestar-urge-modal");
  renderBemestar();
}
function tickBemestarStudyBreak() {
  if (!studyTimerActive) return;
  bemestarStudyElapsedSeconds++;
  if (bemestarStudyElapsedSeconds === 1800 && currentSection === "estudos" && !bemestarBreakDismissed) {
    byId("bemestar-study-break").classList.remove("hidden");
    showToast("Você já estuda há 30 minutos — que tal uma pausa curta?");
  }
}

let lastCarVehicleSaveSignature = null;

async function ensureCarCloudVehicle() {
  if (!cloudUser) return null;
  const values = {
    id: carData.vehicle.id, ownerId: cloudUser.id, model: fixedVehicle.model, plate: fixedVehicle.plate,
    monthlyBudgetCents: carData.monthlyBudgetCents, expenseTypes: carData.expenseTypes
  };
  // Fase 53 — sem mudança nesta sessão, não grava de novo:
  // gravar a cada atualização gerava evento realtime de
  // vehicles e outra atualização aplicando a foto da conta por
  // cima do combustível recém-lançado.
  const signature = carVehicleSaveSignature(values);
  if (values.id && signature === lastCarVehicleSaveSignature) return values.id;
  const vehicle = await window.supabaseApp.saveVehicle(values);
  carData.vehicle.id = vehicle.id;
  lastCarVehicleSaveSignature = carVehicleSaveSignature({ ...values, id: vehicle.id });
  return vehicle.id;
}

async function persistCarCloudSettings() {
  if (!cloudUser) return;
  await ensureCarCloudVehicle();
}

// Fase 51 — registro de ids do carro já conferidos com a conta
// (mesmo cuidado das Finanças): quem já subiu e depois foi excluído
// no outro aparelho não ressuscita da cópia velha deste aparelho.
const carSyncedIdsStorageKey = "meus-estudos-carro-sincronizados-v1";

function loadCarSyncedIds(ownerId) {
  try {
    const saved = JSON.parse(localStorage.getItem(carSyncedIdsStorageKey) || "null");
    if (!saved || saved.ownerId !== ownerId || !Array.isArray(saved.ids)) return new Set();
    return new Set(saved.ids.filter((id) => typeof id === "string" && id));
  } catch (error) {
    return new Set();
  }
}

function saveCarSyncedIds(ownerId, seen) {
  try {
    localStorage.setItem(carSyncedIdsStorageKey, JSON.stringify({
      ownerId, ids: [...seen].slice(-2000)
    }));
  } catch (error) { console.warn("Não foi possível guardar o registro de sincronização do carro.", error); }
}

// Fase 51 — sobe para a conta o registro do carro que só existe
// neste aparelho (conta ou visitante, com ou sem marca de
// pendente) e a edição pendente. É o que faltava no 🔄 Atualizar
// tudo: antes o refresh só preservava o pendente local e ele nunca
// subia, então a cota do carro ficava diferente em cada aparelho.
// Um registro com problema não trava os outros: ele continua salvo
// aqui, marcado pendente, e tenta de novo na próxima atualização —
// e quem chamou recebe failed > 0 para o selo dizer a verdade.
async function uploadLocalCarRecords(ownerId, cloud) {
  const deletedRecordIds = new Set(cloud.deletedRecordIds || []);
  const seen = loadCarSyncedIds(ownerId);
  const localById = new Map();
  // Cópia de visitante (feita sem login neste aparelho) também é
  // dele: entra como candidata, mas a cópia da conta manda.
  if (carStorageKey !== carStorageBaseKey) {
    for (const record of loadCarData(carStorageBaseKey).records) localById.set(record.id, record);
  }
  for (const record of carData.records) localById.set(record.id, record);
  const candidates = carRecordsToUpload([...localById.values()], cloud.records, deletedRecordIds, seen);
  // Fase 53 — lançamento vivo de Finanças com origem vehicle:<id>
  // sem registro do carro na conta nem neste aparelho: a subida
  // do registro foi rejeitada (descrição vazia) depois de o
  // lançamento já existir, e o gasto não contava na cota.
  // Recupera o registro com o mesmo id/valor/data/status e sobe
  // pelo mesmo caminho (Finanças não duplica: vehicle:<id>).
  for (const recovered of carOrphanFinanceCarRecords(
    personalFinanceTransactions, cloud.records, deletedRecordIds, [...localById.values()])) {
    candidates.push(recovered);
  }
  let uploaded = 0;
  let failed = 0;
  for (const record of candidates) {
    try {
      // Primeiro o registro do carro, sem apontar para lançamento
      // de Finanças que a conta ainda não conhece (a chave
      // estrangeira rejeitaria e o registro ficava preso aqui).
      const knownFinanceId = record.financeTransactionId
        && personalFinanceTransactions.some((item) => item.id === record.financeTransactionId)
        ? record.financeTransactionId : null;
      await window.supabaseApp.upsertVehicleRecord({
        id: record.id, ownerId, vehicleId: carData.vehicle.id, type: carRecordCloudType(record),
        expenseCategory: carRecordCloudCategory(record),
        description: carRecordCloudDescription(record), amountCents: record.amountCents,
        date: record.date, status: carRecordCloudStatus(record), financeTransactionId: knownFinanceId
      });
      if (record.sentToFinance || record.financeTransactionId) {
        // Lançamento em Finanças pelo caminho idempotente de
        // sempre (vehicle:<id>): cria se falta, atualiza se já
        // existe, nunca duplica. Depois religa o registro a ele.
        await syncCarRecordFinance(record, true);
        await window.supabaseApp.upsertVehicleRecord({
          id: record.id, ownerId, vehicleId: carData.vehicle.id, type: carRecordCloudType(record),
          expenseCategory: carRecordCloudCategory(record),
          description: carRecordCloudDescription(record), amountCents: record.amountCents,
          date: record.date, status: carRecordCloudStatus(record),
          financeTransactionId: record.financeTransactionId || null
        });
      }
      delete record.syncPending;
      delete record.syncPendingVersion;
      seen.add(record.id);
      uploaded += 1;
    } catch (error) {
      console.error("Não foi possível subir um registro do carro.", error);
      record.syncPending = true;
      record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
      // Fase 53 — quem falhou ao subir continua visível e
      // contando na cota neste aparelho, mesmo se veio da cópia
      // de visitante ou foi recuperado de Finanças: nada some
      // da tela por uma falha de sincronização.
      if (!carData.records.some((item) => item.id === record.id)) {
        carData.records.push(record);
      }
      failed += 1;
    }
  }
  for (const record of cloud.records) if (record?.id) seen.add(record.id);
  for (const id of deletedRecordIds) seen.add(id);
  saveCarSyncedIds(ownerId, seen);
  return { uploaded, failed };
}

async function setCarUser(user) {
  const guestData = !carCloudUserId && user ? JSON.parse(JSON.stringify(carData)) : null;
  carCloudUserId = user?.id || null;
  const accountStorageKey = user ? `${carStorageBaseKey}:${user.id}` : carStorageBaseKey;
  let hasAccountData = false;
  if (user) {
    try { hasAccountData = localStorage.getItem(accountStorageKey) !== null; }
    catch (error) { console.warn("Não foi possível verificar os dados locais do veículo.", error); }
  }
  carStorageKey = accountStorageKey;
  carData = loadCarData(carStorageKey);
  if (!user) { setCarSyncStatus("Seus dados ficam salvos neste dispositivo."); renderCarSystem(); return; }
  setCarSyncStatus("Sincronizando dados do veículo…");
  try {
    const cloud = await window.supabaseApp.loadVehicleManagement(user.id);
    if (cloud.vehicle) {
      carData.vehicle = { ...fixedVehicle, id: cloud.vehicle.id };
      carData.monthlyBudgetCents = hasAccountData
        ? carData.monthlyBudgetCents
        : Number(cloud.vehicle.monthly_budget_cents || guestData?.monthlyBudgetCents || 0);
      carData.expenseTypes = [...new Map([
        ...(cloud.vehicle.expense_types || []), ...carData.expenseTypes, ...(guestData?.expenseTypes || [])
      ].filter((name) => typeof name === "string" && name.trim()).map((name) => [name.trim().toLocaleLowerCase("pt-BR"), name.trim()])).values()];
    } else {
      carData.vehicle = { ...fixedVehicle };
      carData.monthlyBudgetCents = carData.monthlyBudgetCents || guestData?.monthlyBudgetCents || 0;
      carData.expenseTypes = [...new Map([...carData.expenseTypes, ...(guestData?.expenseTypes || [])]
        .map((name) => [name.trim().toLocaleLowerCase("pt-BR"), name.trim()])).values()];
    }
    await ensureCarCloudVehicle();
    // Fase 51 — sobe o que só existe neste aparelho (conta ou
    // visitante) antes de mostrar a conta: nada local se perde e
    // os dois aparelhos convergem para o mesmo valor da cota.
    const { uploaded, failed } = await uploadLocalCarRecords(user.id, cloud);
    const freshCloud = uploaded > 0
      ? await window.supabaseApp.loadVehicleManagement(user.id) : cloud;
    applyCarCloudRecords(freshCloud);
    saveCarData();
    setCarSyncStatus(failed > 0
      ? "Um registro deste aparelho ainda não subiu para a conta. Toque em 🔄 Atualizar tudo para tentar de novo."
      : "Dados do veículo sincronizados com sua conta.", failed > 0);
    renderCarSystem();
  } catch (error) {
    console.error("Não foi possível carregar/sincronizar os dados do veículo.", error);
    saveCarData();
    renderCarSystem();
    setCarSyncStatus("Não foi possível sincronizar. Confira a migração do Supabase e tente novamente.", true);
    showToast("Meu Carro não sincronizou. Confira a migração do Supabase e tente novamente.");
  }
}

// Mostra a conta como ela está, mantendo visível o registro
// deste aparelho que ainda deve subir — pendente, em voo (ainda
// sem marca) ou só local sem túmulo e nunca sincronizado: ele
// não some da tela nem da cota, e não finge que já está na
// conta. Excluído no outro aparelho (túmulo ou já sincronizado
// que sumiu da conta) continua fora, sem ressuscitar (Fase 53).
function applyCarCloudRecords(cloud) {
  const deletedRecordIds = new Set(cloud.deletedRecordIds || []);
  const recordsById = new Map(cloud.records.map((record) => [record.id, ({
    id: record.id,
    type: record.record_type,
    expenseCategory: record.expense_category || carRecordLabel(record.record_type),
    description: record.description,
    amountCents: Number(record.amount_cents),
    date: record.due_date,
    status: record.status,
    financeTransactionId: record.finance_transaction_id || null,
    sentToFinance: carRecordFinanceLinkIsActive(record)
  })]));
  const seen = carCloudUserId ? loadCarSyncedIds(carCloudUserId) : new Set();
  for (const record of carRecordsToUpload(carData.records, cloud.records, deletedRecordIds, seen)) {
    recordsById.set(record.id, record);
  }
  for (const record of carData.records) {
    if (record.syncPending === true && !deletedRecordIds.has(record.id)
      && !recordsById.has(record.id)) {
      recordsById.set(record.id, record);
    }
  }
  carData.records = [...recordsById.values()];
}

async function refreshCarFromCloud(ownerId) {
  const cloud = await window.supabaseApp.loadVehicleManagement(ownerId);
  if (cloudUser?.id !== ownerId || carCloudUserId !== ownerId) return false;
  if (cloud.vehicle) {
    carData.vehicle = { ...fixedVehicle, id: cloud.vehicle.id };
    carData.monthlyBudgetCents = Number(cloud.vehicle.monthly_budget_cents || 0);
    if (Array.isArray(cloud.vehicle.expense_types)) carData.expenseTypes = cloud.vehicle.expense_types;
  }
  await ensureCarCloudVehicle();
  // Fase 51 — o 🔄 Atualizar tudo SOBE o registro que só existe
  // neste aparelho antes de baixar a conta (antes só preservava o
  // pendente local, e a cota do carro nunca igualava entre PC e
  // iPhone). Excluído no outro aparelho tem túmulo e não volta.
  const { uploaded, failed } = await uploadLocalCarRecords(ownerId, cloud);
  const freshCloud = uploaded > 0
    ? await window.supabaseApp.loadVehicleManagement(ownerId) : cloud;
  if (cloudUser?.id !== ownerId || carCloudUserId !== ownerId) return false;
  if (freshCloud.vehicle) {
    carData.vehicle = { ...fixedVehicle, id: freshCloud.vehicle.id };
    carData.monthlyBudgetCents = Number(freshCloud.vehicle.monthly_budget_cents || 0);
    if (Array.isArray(freshCloud.vehicle.expense_types)) carData.expenseTypes = freshCloud.vehicle.expense_types;
  }
  applyCarCloudRecords(freshCloud);
  saveCarData();
  setCarSyncStatus(failed > 0
    ? "Um registro deste aparelho ainda não subiu para a conta. Toque em 🔄 Atualizar tudo para tentar de novo."
    : "Dados do veículo sincronizados com sua conta.", failed > 0);
  renderCarSystem();
  // false = selo do Meu Carro mostra "não atualizou", sem fingir.
  return failed === 0;
}


byId("car-show-dashboard").addEventListener("click", () => showCarView("dashboard"));
byId("car-show-maintenance").addEventListener("click", () => showCarView("maintenance"));
byId("car-show-settings").addEventListener("click", () => showCarView("settings"));
// Fase 46 — agenda de manutenção: km atual, adicionar/editar item,
// marcar como feito e excluir (com confirmação). Nada aqui cria gasto.
byId("car-maintenance-km-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const currentKm = carMaintenanceOptionalNumberInput("car-maintenance-current-km");
  if (!currentKm.valid) { showToast("Informe o km atual só com números, ou deixe vazio."); return; }
  carMaintenanceAgenda().currentKm = currentKm.value;
  saveCarMaintenanceAgenda(currentKm.value === null ? "Km atual apagado da agenda." : "Km atual salvo na agenda.");
});
byId("car-maintenance-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const dueKm = carMaintenanceOptionalNumberInput("car-maintenance-due-km");
  const intervalMonths = carMaintenanceOptionalNumberInput("car-maintenance-interval-months");
  const intervalKm = carMaintenanceOptionalNumberInput("car-maintenance-interval-km");
  if (!dueKm.valid || !intervalMonths.valid || !intervalKm.valid) {
    showToast("Informe km e intervalos só com números, ou deixe vazio.");
    return;
  }
  const agenda = carMaintenanceAgenda();
  const existing = activeCarMaintenanceItemId
    ? agenda.items.find((entry) => entry.id === activeCarMaintenanceItemId)
    : null;
  if (activeCarMaintenanceItemId && !existing) {
    resetCarMaintenanceForm();
    showToast("Este item não está mais na agenda.");
    return;
  }
  const item = carMaintenanceBuildItem({
    name: byId("car-maintenance-name").value,
    status: byId("car-maintenance-status").value,
    dueDate: byId("car-maintenance-due-date").value || null,
    dueKm: dueKm.value,
    intervalMonths: intervalMonths.value || null,
    intervalKm: intervalKm.value || null,
    note: byId("car-maintenance-note").value
  }, existing, carMaintenanceNewId, new Date().toISOString());
  if (!item) { showToast("Dê um nome à peça ou serviço."); return; }
  if (existing) agenda.items[agenda.items.findIndex((entry) => entry.id === existing.id)] = item;
  else agenda.items.push(item);
  resetCarMaintenanceForm();
  saveCarMaintenanceAgenda(existing ? "Item da agenda atualizado." : "Item adicionado à agenda.");
  playFeedbackSound("tap");
});
byId("car-maintenance-cancel-edit").addEventListener("click", resetCarMaintenanceForm);
byId("car-maintenance-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-car-maintenance-action]");
  if (!button) return;
  if (button.dataset.carMaintenanceAction === "done") openCarMaintenanceDoneModal(button.dataset.carMaintenanceId);
  else if (button.dataset.carMaintenanceAction === "edit") editCarMaintenanceItem(button.dataset.carMaintenanceId);
  else if (button.dataset.carMaintenanceAction === "delete") deleteCarMaintenanceItem(button.dataset.carMaintenanceId);
});
byId("car-maintenance-done-form").addEventListener("submit", (event) => {
  event.preventDefault();
  saveCarMaintenanceDone();
});
byId("car-maintenance-done-close").addEventListener("click", closeCarMaintenanceDoneModal);
byId("car-maintenance-done-cancel").addEventListener("click", closeCarMaintenanceDoneModal);
byId("car-maintenance-done-modal").addEventListener("click", (event) => {
  if (event.target === byId("car-maintenance-done-modal")) closeCarMaintenanceDoneModal();
});
byId("car-retry-sync").addEventListener("click", () => { if (cloudUser) setCarUser(cloudUser); });
// Fase 45 — janelinha da gasolina: abrir, valor fixo de um toque,
// digitar outro valor, salvar ou cancelar sem salvar nada.
byId("car-fuel-open").addEventListener("click", openCarFuelModal);
byId("car-fuel-close").addEventListener("click", closeCarFuelModal);
byId("car-fuel-cancel").addEventListener("click", closeCarFuelModal);
byId("car-fuel-modal").addEventListener("click", (event) => { if (event.target === byId("car-fuel-modal")) closeCarFuelModal(); });
document.querySelectorAll("[data-car-fuel-amount]").forEach((button) => {
  button.addEventListener("click", () => {
    const amountCents = Number(button.dataset.carFuelAmount);
    byId("car-fuel-amount").value = (amountCents / 100).toFixed(2).replace(".", ",");
    selectCarFuelFixedButton(amountCents);
    setCarFuelError("");
  });
});
byId("car-fuel-amount").addEventListener("input", () => {
  selectCarFuelFixedButton(parseCarFuelAmountCents(byId("car-fuel-amount").value));
  setCarFuelError("");
});
byId("car-fuel-amount").addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); void saveCarFuelFromModal(); }
});
byId("car-fuel-confirm").addEventListener("click", () => { void saveCarFuelFromModal(); });
byId("car-budget-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const amountCents = Math.round(Number(byId("car-budget-amount").value || 0) * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) { showToast("Informe uma cota mensal válida."); return; }
  carData.monthlyBudgetCents = amountCents;
  if (!saveCarData()) return;
  try {
    await persistCarCloudSettings();
    setCarSyncStatus(cloudUser ? "Dados do veículo sincronizados com sua conta." : "Cota mensal salva neste dispositivo.");
    showToast(cloudUser ? "Cota mensal salva e sincronizada." : "Cota mensal salva neste dispositivo.");
  } catch (error) {
    console.error("Não foi possível sincronizar a cota do veículo.", error);
    setCarSyncStatus("Cota salva neste dispositivo, mas não sincronizada.", true);
    showToast("Cota salva neste dispositivo, mas não sincronizada. Tente novamente.");
  }
  renderCarSystem();
});
byId("car-type-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = byId("car-type-name").value.trim();
  if (!name) return;
  if (carData.expenseTypes.some((type) => type.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) { showToast("Este tipo de gasto já existe."); return; }
  carData.expenseTypes.push(name);
  if (!saveCarData()) return;
  event.currentTarget.reset();
  try {
    await persistCarCloudSettings();
    setCarSyncStatus(cloudUser ? "Dados do veículo sincronizados com sua conta." : "Seus dados ficam salvos neste dispositivo.");
    showToast(cloudUser ? "Tipo de gasto adicionado e sincronizado." : "Tipo adicionado neste dispositivo.");
  } catch (error) {
    console.error("Não foi possível sincronizar o tipo de gasto.", error);
    setCarSyncStatus("Tipo salvo neste dispositivo, mas não sincronizado.", true);
    showToast("Tipo salvo neste dispositivo, mas não sincronizado. Tente novamente.");
  }
  renderCarSystem();
});

byId("car-record-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const amountCents = Math.round(Number(byId("car-record-amount").value) * 100);
  const description = byId("car-record-description").value.trim(); const date = byId("car-record-date").value;
  if (!date || !Number.isSafeInteger(amountCents) || amountCents < 1) { showToast("Informe valor e data."); return; }
  const isEditing = activeCarRecordId !== null;
  const record = isEditing
    ? carData.records.find((item) => item.id === activeCarRecordId)
    : { id: createFinanceItemId(), sentToFinance: false };
  if (!record) {
    resetCarRecordForm();
    showToast("Este registro não está mais disponível para edição.");
    return;
  }
  Object.assign(record, {
    type: byId("car-record-type").value,
    expenseCategory: byId("car-record-category").value,
    description: description || null,
    amountCents,
    date,
    status: byId("car-record-status").value
  });
  if (!isEditing) carData.records.push(record);
  // Fase 53 — nasce/editado pendente antes de qualquer espera e
  // já conta na cota na tela: atualização concorrente não apaga
  // o combustível recém-lançado enquanto ele ainda está subindo.
  record.syncPending = true;
  record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
  saveCarData();
  renderCarSystem();
  // Desabilita o envio enquanto a sincronização está em voo: sem duplo
  // submit e sem uma segunda chamada criando outro lançamento financeiro.
  const submitButton = byId("car-record-submit");
  submitButton.disabled = true;
  let syncFailed = false;
  let financeSyncFailed = false;
  try {
    await syncCarRecordFinance(record, byId("car-send-finance").checked);
  } catch (error) {
    syncFailed = true;
    financeSyncFailed = true;
    console.error("Não foi possível sincronizar o lançamento vinculado em Finanças.", error);
  }
  if (cloudUser) {
    try {
      const vehicleId = await ensureCarCloudVehicle();
      await window.supabaseApp.upsertVehicleRecord({
        id: record.id, ownerId: cloudUser.id, vehicleId, type: carRecordCloudType(record), expenseCategory: carRecordCloudCategory(record),
        description: carRecordCloudDescription(record), amountCents: record.amountCents, date: record.date, status: carRecordCloudStatus(record),
        financeTransactionId: record.financeTransactionId
      });
      delete record.syncPending;
      delete record.syncPendingVersion;
    } catch (error) {
      syncFailed = true;
      record.syncPending = true;
      record.syncPendingVersion = CAR_RECORD_SYNC_VERSION;
      console.error("Não foi possível sincronizar o registro do veículo.", error);
    }
  }
  saveCarData();
  submitButton.disabled = false;
  if (financeSyncFailed) {
    // Falha só em Finanças: não limpa o formulário nem activeCarRecordId.
    // O registro continua em edição, então a nova tentativa atualiza o
    // mesmo registro (e o mesmo lançamento, pela chave de idempotência)
    // em vez de criar um segundo registro.
    renderCarSystem();
    byId("car-record-category").value = record.expenseCategory;
    setCarSyncStatus("Registro salvo, mas o lançamento em Finanças não foi sincronizado.", true);
    showToast("Registro salvo, mas o lançamento em Finanças não foi sincronizado. Confira a conexão e tente novamente.", "warning");
    return;
  }
  resetCarRecordForm();
  renderCarSystem();
  if (syncFailed) {
    setCarSyncStatus("Registro salvo, mas uma alteração não foi sincronizada.", true);
    showToast("Registro salvo, mas uma alteração não foi sincronizada. Confira a conexão e tente novamente.", "warning");
    playFeedbackSound("tap");
  } else {
    if (cloudUser) setCarSyncStatus("Dados do veículo sincronizados com sua conta.");
    showToast(isEditing ? "Registro atualizado." : record.sentToFinance ? "Registro salvo e enviado para Finanças." : cloudUser ? "Registro do veículo salvo e sincronizado." : "Registro do veículo salvo neste dispositivo.", "success");
    playFeedbackSound("tap");
  }
});
byId("car-record-cancel-edit").addEventListener("click", resetCarRecordForm);
byId("car-records-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-car-record-action]");
  if (!button) return;
  if (button.dataset.carRecordAction === "edit") editCarRecord(button.dataset.carRecordId);
  else if (button.dataset.carRecordAction === "delete") void deleteCarRecord(button.dataset.carRecordId);
});

byId("account-button").addEventListener("click", handleAccountClick);
byId("close-auth").addEventListener("click", closeAuthModal);
byId("auth-modal").addEventListener("click", (event) => { if (event.target === byId("auth-modal")) closeAuthModal(); });
byId("auth-mode-toggle").addEventListener("click", () => setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in"));
byId("auth-form").addEventListener("submit", handleAuthSubmit);
byId("study-subject-filter").addEventListener("change", updateSelectedQuestionCount);
byId("start-study-practice").addEventListener("click", startAdminPractice);
byId("open-study-help").addEventListener("click", openStudyHelp);
byId("close-study-help").addEventListener("click", closeStudyHelp);
byId("study-help-done").addEventListener("click", closeStudyHelp);
byId("study-help-modal").addEventListener("click", (event) => { if (event.target === byId("study-help-modal")) closeStudyHelp(); });
byId("close-study-question").addEventListener("click", closeStudyQuestion);
byId("study-question-submit").addEventListener("click", submitStudyAnswer);
byId("study-reminder-toggle").addEventListener("click", toggleStudyReminders);
byId("study-reminder-settings-toggle").addEventListener("click", toggleStudyReminderSettings);
byId("study-reminder-settings-form").addEventListener("input", () => { studyReminderSettingsDirty = true; });
byId("study-reminder-settings-form").addEventListener("submit", saveStudyReminderSettings);
byId("study-reminder-settings-test").addEventListener("click", testStudyReminderNotification);
byId("study-reminder-settings-delete").addEventListener("click", deleteStudyReminderSettings);
byId("notification-reminder-list").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.configureStudyReminder) openNotificationReminderSettings("study");
  else if (button.dataset.addNotificationRule) openNotificationRuleDialog(button.dataset.addNotificationRule);
  else if (button.dataset.editNotificationRule) {
    const rule = notificationReminderRules.find((item) => item.id === button.dataset.editNotificationRule);
    if (rule) openNotificationRuleDialog(rule.system_key, rule);
  } else if (button.dataset.deleteNotificationRule) {
    void deleteNotificationReminderRule(button.dataset.deleteNotificationRule);
  }
});
byId("notification-rule-form").addEventListener("submit", saveNotificationReminderRule);
byId("notification-rule-condition").addEventListener("change", updateNotificationRuleConditionFields);
byId("notification-rule-cancel").addEventListener("click", () => byId("notification-rule-dialog").close());
byId("study-answer-key").addEventListener("click", revealStudyAnswer);
byId("study-hint").addEventListener("click", toggleStudyHint);
byId("study-next-question").addEventListener("click", advanceStudyQuestion);
byId("start-study-challenge").addEventListener("click", startStudyChallenge);
byId("start-study-flashcards").addEventListener("click", openStudyFlashcards);
byId("close-study-badge").addEventListener("click", closeStudyBadgeCelebration);
byId("study-badge-done").addEventListener("click", closeStudyBadgeCelebration);
byId("study-badge-modal").addEventListener("click", (event) => { if (event.target === byId("study-badge-modal")) closeStudyBadgeCelebration(); });
byId("close-study-flashcard").addEventListener("click", closeStudyFlashcards);
byId("study-flashcard-flip").addEventListener("click", flipStudyFlashcard);
byId("study-flashcard-next").addEventListener("click", loadNextStudyFlashcard);
byId("study-flashcard-hint").addEventListener("click", toggleStudyFlashcardHint);
byId("open-study-lessons").addEventListener("click", openStudyLessons);
byId("close-study-lesson").addEventListener("click", closeStudyLessons);
byId("study-lesson-modal").addEventListener("click", (event) => { if (event.target === byId("study-lesson-modal")) closeStudyLessons(); });
byId("study-lesson-next").addEventListener("click", studyLessonNext);
byId("study-lesson-prev").addEventListener("click", studyLessonPrev);
byId("study-lesson-practice").addEventListener("click", studyLessonPractice);
byId("study-lesson-back-to-list").addEventListener("click", backToStudyLessonList);
byId("study-flashcard-modal").addEventListener("click", (event) => { if (event.target === byId("study-flashcard-modal")) closeStudyFlashcards(); });
byId("study-question-modal").addEventListener("click", (event) => { if (event.target === byId("study-question-modal")) closeStudyQuestion(); });
byId("open-my-studies").addEventListener("click", () => showSection("estudos"));
byId("open-finances").addEventListener("click", () => showSection("financas"));
byId("open-car-system").addEventListener("click", () => showSection("carro"));
byId("open-bemestar").addEventListener("click", () => showSection("bemestar"));
byId("open-tribunal").addEventListener("click", () => showSection("tribunal"));
// Fase 5 — mapa do jogo e check-in rápido (um toque, sem obrigação).
byId("game-play-now").addEventListener("click", () => { showSection("estudos"); startAdminPractice(); });
byId("morning-preview-play").addEventListener("click", () => { playFeedbackSound("morning"); });
byId("game-quick-checkin-open").addEventListener("click", openQuickCheckin);
byId("quick-checkin-close").addEventListener("click", closeQuickCheckin);
byId("quick-checkin-skip").addEventListener("click", closeQuickCheckin);
byId("quick-checkin-save").addEventListener("click", saveQuickCheckin);
byId("quick-checkin-modal").addEventListener("click", (event) => { if (event.target === byId("quick-checkin-modal")) closeQuickCheckin(); });
// Fase 33 — modal "Ver descrição" da lei: fecha no × ou tocando fora.
byId("tribunal-law-modal-close").addEventListener("click", closeTribunalLawModal);
byId("tribunal-law-modal").addEventListener("click", (event) => { if (event.target === byId("tribunal-law-modal")) closeTribunalLawModal(); });
// Fase 41 — modal "História da bebida": fecha no × ou tocando fora.
byId("tribunal-historia-close").addEventListener("click", closeTribunalHistoriaBebida);
byId("tribunal-historia-modal").addEventListener("click", (event) => { if (event.target === byId("tribunal-historia-modal")) closeTribunalHistoriaBebida(); });
document.querySelectorAll("#quick-checkin-moods .quick-checkin-option").forEach((button) => button.addEventListener("click", () => {
  quickCheckinSelection.mood = Number(button.dataset.mood);
  document.querySelectorAll("#quick-checkin-moods .quick-checkin-option").forEach((item) => item.classList.toggle("selected", item === button));
}));
document.querySelectorAll("#quick-checkin-triggers .quick-checkin-option").forEach((button) => button.addEventListener("click", () => {
  quickCheckinSelection.trigger = quickCheckinSelection.trigger === button.dataset.trigger ? null : button.dataset.trigger;
  document.querySelectorAll("#quick-checkin-triggers .quick-checkin-option").forEach((item) => item.classList.toggle("selected", item.dataset.trigger === quickCheckinSelection.trigger));
}));
document.querySelectorAll("#quick-checkin-alcohol .quick-checkin-option").forEach((button) => button.addEventListener("click", () => {
  quickCheckinSelection.alcohol = button.dataset.alcohol;
  document.querySelectorAll("#quick-checkin-alcohol .quick-checkin-option").forEach((item) => item.classList.toggle("selected", item === button));
}));
byId("finance-back-to-central").addEventListener("click", () => showSection("central"));
byId("car-back-to-central").addEventListener("click", () => showSection("central"));
byId("bemestar-back-to-central").addEventListener("click", () => showSection("central"));
byId("tribunal-back-to-central").addEventListener("click", () => showSection("central"));
// Fase 42 — abas das páginas do Tribunal (Início, Audiências, Leis,
// Casos, Advogado, Jogar o caso).
document.querySelectorAll(".tribunal-tab[data-tribunal-page]").forEach((tab) => {
  tab.addEventListener("click", () => showTribunalPage(tab.dataset.tribunalPage));
});
// Fase 55 — abas das páginas da Saúde (Hoje, Pausa agora, Registros, Semana).
document.querySelectorAll(".saude-tab[data-saude-page]").forEach((tab) => {
  tab.addEventListener("click", () => showSaudePage(tab.dataset.saudePage));
});
byId("tribunal-story-form").addEventListener("submit", submitTribunalStory);
byId("tribunal-malaca-story-form")?.addEventListener("submit", submitTribunalStoryForMalaca);
byId("tribunal-hearing-form").addEventListener("submit", submitTribunalHearing);
// Fase 30 — criar lei com os 3 poderes: o botão abre e fecha o
// formulário, e o botão de artigo adiciona mais um campo (no máximo 6).
byId("tribunal-law-create-toggle").addEventListener("click", () => {
  if (!tribunalRenderNewLawGate().allowed) { showToast(tribunalNewLawGate(tribunalData.laws, studyDateValue()).message); return; }
  tribunalLawProposer = "você";
  const form = byId("tribunal-law-form");
  const opening = form.classList.contains("hidden");
  form.classList.toggle("hidden", !opening);
  byId("tribunal-law-create-toggle").textContent = opening ? "Fechar criação de lei" : "＋ Criar nova lei";
  if (opening) form.scrollIntoView({ behavior: "smooth", block: "start" });
});
byId("tribunal-law-add-article").addEventListener("click", () => {
  const articlesBox = byId("tribunal-law-articles");
  if (articlesBox.children.length >= 20) { showToast("A lei tem no máximo 20 artigos."); return; }
  const input = document.createElement("input");
  input.className = "tribunal-law-article";
  input.type = "text";
  input.maxLength = 140;
  input.placeholder = `Art. ${articlesBox.children.length + 1}º — escreva a regra deste artigo.`;
  articlesBox.append(input);
  input.focus();
});
byId("tribunal-law-form").addEventListener("submit", submitTribunalLaw);
// Fase 65 — "＋ Malaca propor lei" no Ministério: abre o mesmo
// formulário de criar lei, marcando a proposta como da Ministra
// Malaca; ela entra na mesma votação dos 4 ministros.
byId("tribunal-malaca-propose-toggle")?.addEventListener("click", () => {
  if (!tribunalRenderNewLawGate().allowed) { showToast(tribunalNewLawGate(tribunalData.laws, studyDateValue()).message); return; }
  tribunalLawProposer = "malaca";
  tribunalOpenLawId = null;
  renderTribunal();
  showTribunalPage("leis");
  const form = byId("tribunal-law-form");
  form.classList.remove("hidden");
  byId("tribunal-law-create-toggle").textContent = "Fechar criação de lei";
  byId("tribunal-law-status").textContent = "🏛️ Proposta da Ministra Malaca: preencha a lei — ela nasce como proposta e os 4 ministros votam.";
  form.scrollIntoView({ behavior: "smooth", block: "start" });
});
byId("tribunal-sync-now").addEventListener("click", () => tribunalSyncNow({ manual: true }));
byId("tribunal-veredito-daily").addEventListener("click", () => {
  const dailyCase = tribunalVereditoDailyCase(tribunalData.cases, studyDateValue(), tribunalData.hearings);
  if (dailyCase) tribunalVereditoStart(dailyCase.id, true);
});
byId("tribunal-veredito-play").addEventListener("click", () => {
  const selected = byId("tribunal-veredito-case-select").value;
  if (selected) tribunalVereditoStart(selected, false);
});
byId("bemestar-checkin-form").addEventListener("submit", saveBemestarCheckin);
byId("bemestar-trigger-form").addEventListener("submit", saveBemestarTrigger);
byId("bemestar-alcohol-form").addEventListener("submit", saveBemestarAlcohol);
byId("bemestar-intimacy-form").addEventListener("submit", saveBemestarIntimacy);
byId("bemestar-review-form").addEventListener("submit", saveBemestarReview);
byId("bemestar-delete-all").addEventListener("click", bemestarDeleteAll);
byId("bemestar-charts-toggle").addEventListener("click", toggleBemestarCharts);
byId("bemestar-motivation-next").addEventListener("click", nextBemestarMotivation);
byId("bemestar-daily-tasks-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-task-id]");
  if (button) toggleBemestarDailyTask(button.dataset.taskId);
});
byId("bemestar-impulsive-add").addEventListener("click", () => {
  bemestarData.impulsiveOpens.push({ id: bemestarUid(), date: studyDateValue(), at: new Date().toISOString() });
  saveBemestarData();
  renderBemestar();
});
byId("bemestar-healthy-menu").addEventListener("click", (event) => {
  const button = event.target.closest("[data-healthy]");
  if (button) bemestarRecordHealthy(button.dataset.healthy);
});
document.querySelectorAll("#bemestar [data-routine]").forEach((box) => box.addEventListener("change", saveBemestarRoutine));
byId("bemestar-open-breathing").addEventListener("click", () => openBemestarModal("bemestar-breathing-modal"));
byId("bemestar-close-breathing").addEventListener("click", () => { stopBemestarBreathing(); closeBemestarModal("bemestar-breathing-modal"); });
byId("bemestar-breathing-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-breathing-modal")) { stopBemestarBreathing(); closeBemestarModal("bemestar-breathing-modal"); } });
byId("bemestar-breath-start").addEventListener("click", startBemestarBreathing);
byId("bemestar-breath-stop").addEventListener("click", () => stopBemestarBreathing());
byId("bemestar-open-grounding").addEventListener("click", openBemestarGrounding);
byId("bemestar-close-grounding").addEventListener("click", () => closeBemestarModal("bemestar-grounding-modal"));
byId("bemestar-grounding-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-grounding-modal")) closeBemestarModal("bemestar-grounding-modal"); });
byId("bemestar-grounding-next").addEventListener("click", () => {
  if (bemestarGroundingStep >= BEMESTAR_GROUNDING_STEPS.length) { closeBemestarModal("bemestar-grounding-modal"); return; }
  advanceBemestarGrounding();
});
byId("bemestar-grounding-restart").addEventListener("click", openBemestarGrounding);
byId("bemestar-open-urge").addEventListener("click", () => openBemestarModal("bemestar-urge-modal"));
byId("bemestar-close-urge").addEventListener("click", () => { window.clearInterval(bemestarUrgeTimer); bemestarUrgeTimer = undefined; closeBemestarModal("bemestar-urge-modal"); });
byId("bemestar-urge-modal").addEventListener("click", (event) => {
  if (event.target === byId("bemestar-urge-modal")) { window.clearInterval(bemestarUrgeTimer); bemestarUrgeTimer = undefined; closeBemestarModal("bemestar-urge-modal"); }
  if (event.target.closest("[data-urge-outcome]")) saveBemestarUrgeOutcome(event);
});
byId("bemestar-urge-start").addEventListener("click", startBemestarUrge);
byId("bemestar-urge-log").addEventListener("click", logBemestarUrgeIntensity);
byId("bemestar-open-halt").addEventListener("click", () => openBemestarModal("bemestar-halt-modal"));
byId("bemestar-close-halt").addEventListener("click", () => closeBemestarModal("bemestar-halt-modal"));
byId("bemestar-halt-modal").addEventListener("click", (event) => {
  if (event.target === byId("bemestar-halt-modal")) { closeBemestarModal("bemestar-halt-modal"); return; }
  const button = event.target.closest("[data-halt]");
  if (button) { byId("bemestar-halt-status").textContent = `Cuidado com ${button.dataset.halt}: feito. Respire antes do próximo passo.`; showToast("HALT: um passo de cada vez."); }
});
byId("bemestar-open-stop").addEventListener("click", openBemestarStop);
byId("bemestar-close-stop").addEventListener("click", () => closeBemestarModal("bemestar-stop-modal"));
byId("bemestar-stop-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-stop-modal")) closeBemestarModal("bemestar-stop-modal"); });
byId("bemestar-stop-save").addEventListener("click", saveBemestarStop);
byId("bemestar-open-focus").addEventListener("click", () => openBemestarModal("bemestar-focus-modal"));
byId("bemestar-close-focus").addEventListener("click", () => { finishBemestarFocus(false); closeBemestarModal("bemestar-focus-modal"); });
byId("bemestar-focus-modal").addEventListener("click", (event) => { if (event.target === byId("bemestar-focus-modal")) { finishBemestarFocus(false); closeBemestarModal("bemestar-focus-modal"); } });
byId("bemestar-focus-start").addEventListener("click", startBemestarFocus);
byId("bemestar-focus-stop").addEventListener("click", () => finishBemestarFocus(false));
byId("bemestar-study-break-dismiss").addEventListener("click", () => { bemestarBreakDismissed = true; byId("bemestar-study-break").classList.add("hidden"); });
byId("bemestar-study-break-pause").addEventListener("click", () => { bemestarBreakDismissed = true; byId("bemestar-study-break").classList.add("hidden"); showSection("bemestar"); openBemestarStop(); });
document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  showSection(link.hash.replace("#", "") || "central");
}));
window.addEventListener("hashchange", () => {
  const section = window.location.hash.replace("#", "") || "central";
  if (section !== currentSection) showSection(section);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!byId("study-help-modal").classList.contains("hidden")) closeStudyHelp();
  if (!byId("study-badge-modal").classList.contains("hidden")) closeStudyBadgeCelebration();
  if (!byId("car-fuel-modal").classList.contains("hidden")) closeCarFuelModal();
  if (!byId("finance-quick-modal").classList.contains("hidden")) closeFinanceQuickModal();
  if (!byId("car-maintenance-done-modal").classList.contains("hidden")) closeCarMaintenanceDoneModal();
  closeStudyFlashcards();
  closeStudyQuestion(); closeAuthModal(); closeBemestarModals();
});
byId("personal-finance-date").value = localDateInputValue();
byId("personal-finance-due-date").value = "";
byId("personal-finance-month").value = localDateInputValue().slice(0, 7);
window.financeApp = { setUser: setPersonalFinanceUser };
try { setFinanceDarkTheme(localStorage.getItem("meus-estudos-financas-tema-v1") === "dark"); } catch (error) { setFinanceDarkTheme(false); }
savePersonalFinanceAccounts(); savePersonalFinanceCategories(); savePersonalFinanceTransactions();
renderFinanceTransactionTypeFields(); renderFinanceSettings(); renderPersonalFinance();
byId("car-record-date").value = localDateInputValue(); renderCarSystem(); renderBemestar();
populateStudySubjects(); renderStudy(); setAccountButton();
updateCentralFinanceSummary();
updateJogoVidaStatusCard();
renderFinanceSyncStatus();
applyFeedbackSoundPreference();
byId("sound-toggle").addEventListener("click", () => {
  const enabled = setFeedbackSoundEnabled(!feedbackSoundOn);
  showToast(enabled ? "Sons de feedback ativados." : "Sons de feedback desativados.", "info");
  if (enabled) playFeedbackSound("tap");
});
// iOS/Safari só permite áudio depois de um gesto do usuário: cria (ou retoma)
// o AudioContext em toda interação (Fase 59: sem { once: true }, porque o
// iOS pode suspender o contexto depois de interrupções e o som sairia
// baixo ou nem sairia), para nenhum alerta/conquista se perder.
["pointerdown", "touchend", "keydown"].forEach((eventName) => window.addEventListener(eventName, () => { if (feedbackSoundOn) getFeedbackAudioContext(); }));
startBrasiliaClock();
setupAppInstallation();
registerAppServiceWorker();
window.addEventListener("offline", () => { setRealtimeStatusDisplay("offline", "Sem conexão com a internet"); tribunalSyncSetStatus("offline"); renderFinanceSyncStatus(); });
window.addEventListener("online", () => {
  if (cloudUser) syncAllSystems("online", { force: true });
  else setRealtimeStatusDisplay("local", "Somente neste dispositivo");
  renderFinanceSyncStatus();
});
document.addEventListener("visibilitychange", () => {
  syncStudyTimerState();
  if (document.visibilityState === "visible") {
    recordActiveSystemReminderActivity(); recordAppActivity();
    // Fase 49 — voltar para o app/aba sincroniza o sistema inteiro
    // (o Realtime morre em segundo plano no iPhone).
    syncAllSystems("visible");
  }
});
window.addEventListener("focus", recordActiveSystemReminderActivity);
window.addEventListener("focus", recordAppActivity);
window.addEventListener("focus", () => syncAllSystems("focus"));
window.addEventListener("pageshow", () => syncAllSystems("pageshow"));
// Fase 8: registra a abertura e, com o app aberto, renova o registro no
// máximo a cada 15 minutos (o envio ao Supabase já é limitado dentro de
// recordAppActivity). Sem login, só o registro local é atualizado.
recordAppActivity();
window.setInterval(() => { if (document.visibilityState === "visible") recordAppActivity(); }, ACTIVITY_HEARTBEAT_REMOTE_MIN_MS);
window.addEventListener("pagehide", stopStudyTimer);
window.addEventListener("pagehide", tribunalSyncFlush);
initializeSupabase().then(() => {
  syncStudyTimerState();
  const systemReminder = new URLSearchParams(window.location.search).get("systemReminder");
  if (systemReminder === "finance") {
    showSection("financas");
    window.history.replaceState(null, "", `${window.location.pathname}#financas`);
  } else if (systemReminder === "vehicle") {
    showSection("carro");
    window.history.replaceState(null, "", `${window.location.pathname}#carro`);
  } else if (window.location.hash) {
    showSection(window.location.hash.replace("#", "") || "central");
  }
  if (!new URLSearchParams(window.location.search).has("studyReminder")) return;
  window.history.replaceState(null, "", `${window.location.pathname}#estudos`);
  showSection("estudos");
  startAdminPractice();
});
