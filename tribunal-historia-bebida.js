// Fase 41 — "História da bebida": conteúdo educativo acessível a partir
// da lei do álcool no Tribunal. Slides simples, linguagem fácil e
// analogias, no estilo das aulas da Fase 38 (texto curto, até 280
// caracteres por slide). Fatos gerais, tom sério e respeitoso, sem
// moralismo pesado, sem diagnóstico e sem nenhum dado de saúde dele —
// o Bem-estar continua local e privado. Os vídeos foram verificados um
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
