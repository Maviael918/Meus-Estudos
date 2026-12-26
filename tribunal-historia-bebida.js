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

/* Experimento de leitura: proposta estática, sem tocar no modelo/sincronização.
 * Este script já está incluído em index.html e no app shell do service worker. */
(() => {
  "use strict";
  if (typeof document === "undefined") return;

  const PROPOSAL = "Malaca, queria propor uma revisão das regras que estão em teste por um prazo definido — por exemplo, 14 dias — com metas pequenas, um registro simples dos obstáculos e uma revisão ao fim do período, sem punição automática por não cumprir. A ideia é reduzir a sobrecarga e ajustar as regras ao cotidiano, sem presumir que isso tenha efeito clínico. Como podemos fechar brechas sem deixar o sistema rígido demais?";

  /* Réplica registrada a pedido do Presidente (25/12/2026): debate sempre
   * registrado no sistema. Somente leitura, sem tocar leis/votos/sync. */
  const MALACA_REPLY = "Leon, a ideia dos 14 dias é boa como experimento de leitura, mas aqui as regras não são teste solto: são leis votadas pelos 4 Poderes, com trava de 20 dias pra lei nova e 30 dias pra alterar lei em vigor. Revisar tudo em 14 dias furaria a trava que o próprio Presidente criou pra não bagunçar a mente. Onde concordo: metas pequenas e registro de obstáculos já existem em parte — a Lei nº 004 é pausa e aprendizado, sem punição pesada. Onde discordo: sem punição automática não pode virar brecha. Na Lei Seca, descumprimento registrado gera sentença justamente pra fechar a brecha do depois eu vejo. Contraproposta: em vez de revisar as leis, revisar em 14 dias só o registro — o que travou, onde a vontade apertou — e levar pra pauta. Lei só muda pelo caminho da lei: canetada ou voto. Assim fecha brecha sem rigidez nova, e sem quebrar a trava. — Malaca, Ministra do Presidente e Presidente da Corte Maior, 25/12/2026";

  function installReadOnlyDebateCard() {
    // Fail closed: DOM-only UI. Deliberadamente não lê ou altera tribunalData,
    // normalizeTribunalData, localStorage, persist/save, nem funções de sync.
    // Fase 111: este script carrega antes do app.js; se rodar antes de
    // TRIBUNAL_PAGES existir (const ainda não inicializada, o typeof
    // lança erro), não quebra a tela: espera o DOMContentLoaded/load
    // e tenta de novo, já com o app.js carregado.
    let pages = null;
    try {
      pages = window.TRIBUNAL_PAGES || (typeof TRIBUNAL_PAGES !== "undefined" ? TRIBUNAL_PAGES : null);
    } catch (error) {
      pages = null;
    }
    if (!Array.isArray(pages)) {
      document.addEventListener("DOMContentLoaded", installReadOnlyDebateCard, { once: true });
      window.addEventListener("load", installReadOnlyDebateCard, { once: true });
      return;
    }
    const tribunal = document.getElementById("tribunal");
    const nav = tribunal?.querySelector(".tribunal-tabs");
    const home = document.getElementById("tribunal-page-inicio");
    if (!Array.isArray(pages) || !nav || !home || document.getElementById("tribunal-page-debate")) return;

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "tribunal-tab";
    tab.dataset.tribunalPage = "debate";
    tab.setAttribute("aria-pressed", "false");
    tab.textContent = "💬 Debate";

    const page = document.createElement("div");
    page.id = "tribunal-page-debate";
    page.className = "tribunal-page hidden";
    const fullCard = document.createElement("section");
    fullCard.className = "panel bemestar-card bemestar-wide-card tribunal-debate-readonly";
    const heading = document.createElement("h3");
    heading.textContent = "💬 Proposta de Leon para conversar";
    const text = document.createElement("p");
    text.className = "tribunal-debate-proposal";
    text.textContent = PROPOSAL;
    const replyHeading = document.createElement("h3");
    replyHeading.textContent = "💬 Réplica de Malaca";
    const reply = document.createElement("p");
    reply.className = "tribunal-debate-proposal tribunal-debate-reply";
    reply.textContent = MALACA_REPLY;
    const safety = document.createElement("p");
    safety.className = "tribunal-debate-readonly-note";
    safety.textContent = "Proposta e réplica registradas para conversa. Não altera leis, votos ou decisões.";
    fullCard.append(heading, text, replyHeading, reply, safety);
    page.append(fullCard);

    // Fase 111: no Início do Tribunal vai só o resumo curto — proposta
    // e réplica inteiras ficam na página 💬 Debate. Rolagem longa no
    // Início bagunça a tela (regra dele: páginas, não rolagem).
    const preview = document.createElement("section");
    preview.className = "panel bemestar-card bemestar-wide-card tribunal-debate-preview";
    const previewHeading = document.createElement("h3");
    previewHeading.textContent = "💬 Leon propôs, Malaca respondeu";
    const previewText = document.createElement("p");
    previewText.textContent = "Leon propôs revisar as regras em 14 dias, sem punição automática. Malaca respondeu defendendo as travas de 20/30 dias: revisar o registro, não as leis.";
    const previewSafety = document.createElement("p");
    previewSafety.className = "tribunal-debate-readonly-note";
    previewSafety.textContent = "Debate registrado para conversar, sem mudar leis ou votos.";
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "tribunal-lawyer-big-button";
    openButton.textContent = "💬 Abrir debate";
    preview.append(previewHeading, previewText, previewSafety, openButton);

    if (!pages.includes("debate")) pages.push("debate");
    nav.append(tab);
    home.insertBefore(preview, home.firstChild);
    home.parentElement?.insertBefore(page, home.nextSibling);

    const openDebate = () => {
      if (typeof showTribunalPage === "function") showTribunalPage("debate");
    };
    tab.addEventListener("click", openDebate);
    openButton.addEventListener("click", openDebate);

    const style = document.createElement("style");
    style.textContent = ".tribunal-debate-readonly,.tribunal-debate-preview{display:grid;gap:12px}.tribunal-debate-proposal,.tribunal-debate-preview>p{font-size:16px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.tribunal-debate-readonly-note{font-size:14px;line-height:1.5;font-weight:650}";
    document.head.append(style);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installReadOnlyDebateCard, { once: true });
  } else {
    installReadOnlyDebateCard();
  }
})();
