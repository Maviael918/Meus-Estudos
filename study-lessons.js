// Aulas prontas de "Aprender" — Fase 38. Conteúdo escrito à mão, uma aula
// por matéria, 5 slides cada: conceito, analogia, exemplo resolvido, erro
// mais comum e resumo com convite para praticar. Linguagem simples, texto
// curto (no máximo 280 caracteres por slide). Ler não dá nem tira ponto.
(function () {
  const lessons = [
    {
      subject: "Administração Geral",
      title: "Planejamento",
      slides: [
        { title: "O que é planejamento?", text: "É decidir antes o que fazer, em que ordem e com o quê. Sem plano, o trabalho vira apagar incêndio o dia todo.", analogy: "" },
        { title: "Pense assim", text: "É como planejar uma viagem: você escolhe o destino, o caminho e o que levar antes de sair. Quem sai sem rumo anda muito e chega atrasado.", analogy: "Planejar é montar o roteiro da viagem antes de sair de casa: destino, caminho e bagagem." },
        { title: "Exemplo passo a passo", text: "Para organizar um mutirão de atendimento: 1) Defina o objetivo (quantas pessoas atender). 2) Liste as tarefas. 3) Dê prazo e responsável para cada uma. 4) Acompanhe.", analogy: "" },
        { title: "O erro mais comum", text: "Confundir planejar com sonhar. Um plano sem prazo e sem responsável é só uma ideia. Meta boa tem número, data e dono.", analogy: "" },
        { title: "Resumo", text: "Planejar = objetivo + tarefas + prazo + responsável. Sem isso, é só ideia. Agora pratique as questões de Administração Geral!", analogy: "" }
      ]
    },
    {
      subject: "Administração Pública",
      title: "Princípios LIMPE",
      slides: [
        { title: "O que são os princípios LIMPE?", text: "A administração pública segue 5 princípios: Legalidade, Impessoalidade, Moralidade, Publicidade e Eficiência. A sigla é LIMPE — cai em quase toda prova.", analogy: "" },
        { title: "Pense assim", text: "São como as 5 regras de um jogo de tabuleiro: todo mundo joga com as mesmas regras, ninguém muda no meio, e quem trapaceia perde. A lei é o tabuleiro.", analogy: "LIMPE é o tabuleiro do jogo: as mesmas 5 regras para todos, sem mudar no meio da partida." },
        { title: "Exemplo passo a passo", text: "Um prefeito quer contratar o sobrinho sem concurso. Isso fere a impessoalidade (tratar todos igual) e a legalidade (a lei exige concurso). O correto é abrir concurso público.", analogy: "" },
        { title: "O erro mais comum", text: "Confundir moralidade com opinião pessoal. Moralidade aqui é agir com honestidade e ética no cargo — não é o que cada um acha certo ou errado.", analogy: "" },
        { title: "Resumo", text: "LIMPE: Legalidade, Impessoalidade, Moralidade, Publicidade, Eficiência. É a base de quase toda questão de Administração Pública. Agora pratique!", analogy: "" }
      ]
    },
    {
      subject: "Arquivologia",
      title: "Organização de arquivos",
      slides: [
        { title: "O que é organização de arquivos?", text: "É guardar cada documento num lugar certo, por assunto, data ou tipo — para achar qualquer um rápido, mesmo sem ser você quem guardou.", analogy: "" },
        { title: "Pense assim", text: "É como um guarda-roupa organizado: camisetas numa gaveta, calças noutra. Se tudo estiver numa pilha só, você nunca acha nada — no arquivo é igual.", analogy: "Arquivo organizado é guarda-roupa com gaveta para cada coisa: cada documento tem seu lugar." },
        { title: "Exemplo passo a passo", text: "Para guardar um ofício de 2026 sobre férias: 1) Separe por assunto (pessoal). 2) Depois por ano (2026). 3) Depois por tipo (ofício). Assim qualquer pessoa acha em segundos.", analogy: "" },
        { title: "O erro mais comum", text: "Guardar por ordem de chegada. Parece rápido, mas para achar depois vira bagunça. Organize pelo assunto, não pela data em que o papel chegou.", analogy: "" },
        { title: "Resumo", text: "Arquivo bom = cada documento no seu lugar, por assunto. Organizar é para achar depois, não só para guardar. Agora pratique as questões de Arquivologia!", analogy: "" }
      ]
    },
    {
      subject: "Gestão de Materiais",
      title: "Estoque mínimo",
      slides: [
        { title: "O que é estoque mínimo?", text: "É a quantidade mais baixa que o almoxarifado pode ter sem parar o trabalho. Abaixo disso, é hora de comprar mais — antes de acabar.", analogy: "" },
        { title: "Pense assim", text: "É como o tanque do carro: você não espera esvaziar para abastecer. O estoque mínimo é a marca da 'reserva' — chegou nela, é hora de repor.", analogy: "Estoque mínimo é a reserva do tanque: chegou na marca, abasteça antes de parar." },
        { title: "Exemplo passo a passo", text: "O setor usa 10 canetas por dia e o fornecedor demora 5 dias para entregar. Estoque mínimo = 10 × 5 = 50 canetas. Com menos de 50, peça mais.", analogy: "" },
        { title: "O erro mais comum", text: "Comprar só quando acaba. Aí o trabalho para esperando a entrega chegar. Compre quando bater no mínimo, não quando zerar.", analogy: "" },
        { title: "Resumo", text: "Estoque mínimo = consumo por dia × dias de entrega. Bateu no mínimo, reponha. Agora pratique as questões de Gestão de Materiais!", analogy: "" }
      ]
    },
    {
      subject: "Gestão de Pessoas",
      title: "Motivação",
      slides: [
        { title: "O que é motivação?", text: "É o que faz uma pessoa querer fazer bem o trabalho. Não é só salário: reconhecimento, clareza e respeito pesam muito.", analogy: "" },
        { title: "Pense assim", text: "É como regar uma planta: o salário é a água, mas sem luz (reconhecimento) e sem espaço para crescer (aprendizado), ela não floresce.", analogy: "Motivação é como cuidar de uma planta: água é o salário, luz é o reconhecimento, espaço é o crescimento." },
        { title: "Exemplo passo a passo", text: "Uma servidora faz bem o trabalho e ninguém nota. 1) Reconheça em público o que ela fez de bom. 2) Dê uma tarefa nova que ela queira. 3) Ouça o que ela precisa. O ânimo volta.", analogy: "" },
        { title: "O erro mais comum", text: "Achar que motivação é só dinheiro. Dinheiro evita insatisfação, mas o que motiva de verdade é sentir que o trabalho importa.", analogy: "" },
        { title: "Resumo", text: "Motivar = reconhecer, dar sentido e ouvir. Salário é a base, não o motor. Agora pratique as questões de Gestão de Pessoas!", analogy: "" }
      ]
    },
    {
      subject: "Informática",
      title: "Segurança na internet",
      slides: [
        { title: "O que é segurança na internet?", text: "É proteger seus dados e suas contas de golpes. A regra principal: desconfie de tudo que pede a sua senha ou que cria pressa.", analogy: "" },
        { title: "Pense assim", text: "Sua senha é a chave da sua casa. Você não entrega a chave para um estranho na rua — nem para um e-mail que diz ser o banco pedindo para 'confirmar' a senha.", analogy: "Senha é chave de casa: não se entrega a estranho, nem por e-mail nem por telefone." },
        { title: "Exemplo passo a passo", text: "Chegou um e-mail: 'seu prêmio expirou, clique aqui'. 1) O banco nunca pede senha por e-mail. 2) Não clique no link. 3) Apague e, se tiver dúvida, ligue para o número oficial.", analogy: "" },
        { title: "O erro mais comum", text: "Usar a mesma senha em tudo. Se ela vazar em um lugar, abre todas as suas contas. Use senhas diferentes e ative a verificação em duas etapas.", analogy: "" },
        { title: "Resumo", text: "Desconfie de pressa e de pedido de senha. Senhas diferentes e verificação em duas etapas. Agora pratique as questões de Informática!", analogy: "" }
      ]
    },
    {
      subject: "Matemática",
      title: "Porcentagem",
      slides: [
        { title: "O que é porcentagem?", text: "Porcentagem é uma parte de cada 100. 25% de alguma coisa é o mesmo que 25 de cada 100 partes dela — ou seja, um quarto do total.", analogy: "" },
        { title: "Pense assim", text: "Porcentagem é como um bolo dividido em 100 fatias iguais. 25% é pegar 25 fatias. 50% é metade do bolo. 10% são 10 fatias.", analogy: "Um bolo em 100 fatias: a porcentagem é quantas fatias você pega." },
        { title: "Exemplo passo a passo", text: "Quanto é 20% de 250? 1) Ache 10%: 10% de 250 é 25. 2) 20% é o dobro de 10%: 25 × 2 = 50. Resposta: 50.", analogy: "" },
        { title: "O erro mais comum", text: "Confundir 20% com o número 20. Porcentagem sempre depende do total: 20% de 250 é 50, mas 20% de 1.000 é 200. O total manda.", analogy: "" },
        { title: "Resumo", text: "Porcentagem = parte de 100. Ache 10% primeiro e multiplique. O valor muda conforme o total. Agora pratique as questões de Matemática!", analogy: "" }
      ]
    },
    {
      subject: "Matemática",
      title: "Regra de 3",
      slides: [
        { title: "O que é regra de 3?", text: "É descobrir um valor que falta usando outros três que você já sabe. Serve quando duas grandezas andam juntas: quantidade e preço, pessoas e tempo, % e valor.", analogy: "" },
        { title: "Pense assim", text: "É como receita de bolo: se 2 xícaras de farinha fazem 1 bolo, 6 xícaras fazem 3 bolos. A proporção se mantém — a regra de 3 só organiza essa conta.", analogy: "Receita de bolo: dobrou a farinha, dobrou o bolo. A proporção é a mesma." },
        { title: "Exemplo passo a passo", text: "4 pacotes custam R$ 20. Quanto custam 7? Tabelinha: 4 → 20; 7 → x. Multiplique cruzado: 4 × x = 7 × 20. Isole: x = 140 ÷ 4 = 35. Custam R$ 35.", analogy: "" },
        { title: "O erro mais comum", text: "Esquecer de inverter na regra inversa: mais pedreiros, menos dias de obra. Se uma grandeza sobe e a outra desce, inverta uma coluna antes de multiplicar.", analogy: "" },
        { title: "Resumo", text: "Monte a tabelinha, decida direta ou inversa, multiplique cruzado e isole o x. Nas questões, o botão Ajuda monta com você. Agora pratique!", analogy: "" }
      ]
    },
    {
      subject: "Português",
      title: "Crase",
      slides: [
        { title: "O que é crase?", text: "A crase é a fusão de dois 'a': a preposição 'a' com o artigo 'a'. Ela aparece escrita como 'à' e mostra que o verbo pede 'a' e a palavra seguinte aceita o artigo.", analogy: "" },
        { title: "Pense assim", text: "A crase é como um atalho: dois caminhos com o mesmo nome se juntam num só. Um 'a' vem do verbo, o outro vem da palavra — juntos viram 'à'.", analogy: "Dois 'a' que se encontram viram um só 'à', como duas pistas que se fundem numa estrada só." },
        { title: "Exemplo passo a passo", text: "'Vou à praia.' 1) O verbo 'ir' pede 'a' (ir a algum lugar). 2) 'Praia' aceita o artigo 'a'. 3) a + a = à. Por isso há crase aqui.", analogy: "" },
        { title: "O erro mais comum", text: "Colocar crase antes de verbo: 'vou à estudar' está errado. Verbo não aceita artigo, então não há fusão. O certo é 'vou estudar', sem crase.", analogy: "" },
        { title: "Resumo", text: "Crase = a + a virando à. Só existe quando o verbo pede 'a' e a palavra aceita o artigo. Antes de verbo, nunca há crase. Agora pratique as questões de Português!", analogy: "" }
      ]
    },
    {
      subject: "Raciocínio Lógico",
      title: "Sequência lógica",
      slides: [
        { title: "O que é sequência lógica?", text: "É uma lista de números que segue uma regra. Descobrir a regra é descobrir qual número vem depois — é o que a questão sempre pede.", analogy: "" },
        { title: "Pense assim", text: "É como subir uma escada: cada degrau sobe a mesma altura. Se os degraus são 2, 4, 6, 8, o próximo é 10 — a regra é somar 2.", analogy: "Uma escada com degraus iguais: a altura de cada degrau é a regra da sequência." },
        { title: "Exemplo passo a passo", text: "2, 5, 8, 11, ... 1) 5 − 2 = 3. 2) 8 − 5 = 3. 3) A regra é somar 3. 4) O próximo é 11 + 3 = 14.", analogy: "" },
        { title: "O erro mais comum", text: "Olhar só para o primeiro número e chutar. Compare sempre dois números vizinhos: a diferença entre eles revela a regra.", analogy: "" },
        { title: "Resumo", text: "Sequência = regra que se repete. Ache a diferença entre vizinhos e aplique. Agora pratique as questões de Raciocínio Lógico!", analogy: "" }
      ]
    }
  ];

  window.studyLessons = lessons;
})();
