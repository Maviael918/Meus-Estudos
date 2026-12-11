(function () {
  const references = {
    pombal: {
      board: "CPCON/UEPB",
      city: "Pombal/PB",
      year: "2025",
      exam: "Prefeitura Municipal de Pombal — Agente Administrativo",
      url: "https://cpcon.uepb.edu.br/download/3-agente-administrativo/?wpdmdl=7635"
    },
    camocim: {
      board: "IAUPE-Concursos",
      city: "Camocim de São Félix/PE",
      year: "2024",
      exam: "Caderno 01 — Agente Administrativo (edital 2023)",
      url: "https://www.upenet.com.br/concursos/23_Camocim/DIVULGACAO/PROVAS/MANH%C3%83/CADERNO%2001%20AGENTE%20ADMINISTRATIVO%20.pdf"
    },
    // Fase 36: as questões geradas (sourceKey "practice") agora têm
    // referência válida. Antes, references["practice"] não existia e a
    // referência vinha indefinida; o bloco de referência do app só
    // aparece quando há url, então ele passa a ser exibido também nas
    // questões geradas, identificando o banco de prática do sistema.
    practice: {
      board: "Meus Estudos",
      city: "Pernambuco",
      year: "2026",
      exam: "Banco de questões de prática — Agente Administrativo",
      url: "https://maviael918.github.io/Meus-Estudos/"
    }
  };

  const questions = [
    {
      subject: "PORTUGUÊS",
      difficulty: "Intermediária",
      topic: "Interpretação de texto: inferência",
      question: "Leia: “A secretaria prorrogou o prazo para entrega dos documentos. Ainda assim, muitos requerimentos permaneceram incompletos, pois os interessados não consultaram a lista de exigências.” Qual conclusão é autorizada pelo texto?",
      options: [
        "A prorrogação eliminou a necessidade de apresentar todos os documentos.",
        "O prazo maior, por si só, não resolveu as pendências causadas pela falta de consulta às exigências.",
        "A secretaria recusou todos os requerimentos entregues no prazo original.",
        "A lista de exigências foi publicada depois do encerramento do prazo prorrogado."
      ],
      answer: 1,
      explanation: "O trecho atribui a permanência das pendências à falta de consulta à lista. Não afirma que a prorrogação eliminou documentos ou que houve recusa geral.",
      sourceKey: "pombal"
    },
    {
      subject: "PORTUGUÊS",
      difficulty: "Intermediária",
      topic: "Gêneros textuais e finalidade",
      question: "Um aviso da prefeitura informa o horário de atendimento, os documentos necessários e o canal para tirar dúvidas. Considerando sua finalidade predominante, esse texto é principalmente:",
      options: [
        "Um relato narrativo, porque apresenta acontecimentos em sequência.",
        "Uma peça publicitária, porque busca persuadir o cidadão a contratar um serviço.",
        "Um comunicado informativo, porque orienta o público sobre um serviço.",
        "Um texto científico, porque apresenta resultados de pesquisa."
      ],
      answer: 2,
      explanation: "A finalidade descrita é informar e orientar os usuários sobre o serviço, característica de um comunicado informativo.",
      sourceKey: "pombal"
    },
    {
      subject: "PORTUGUÊS",
      difficulty: "Avançada",
      topic: "Formação de palavras",
      question: "Na palavra “reaproveitamento”, a presença de “re-” e “-mento” indica, no processo de formação da palavra, ocorrência de:",
      options: [
        "Composição por justaposição.",
        "Derivação prefixal e sufixal.",
        "Derivação parassintética, pois a retirada de qualquer afixo impede a existência da base.",
        "Derivação regressiva."
      ],
      answer: 1,
      explanation: "A palavra apresenta o prefixo re- e o sufixo -mento; formas como “aproveitamento” e “reaproveitar” existem, então não é parassíntese.",
      sourceKey: "pombal"
    },
    {
      subject: "PORTUGUÊS",
      difficulty: "Intermediária",
      topic: "Conectivos e relações de sentido",
      question: "Em “Embora o sistema tenha sido atualizado, a equipe manteve a conferência manual dos registros”, o conectivo “embora” introduz uma ideia de:",
      options: [
        "Concessão: apresenta um fato que não impede o que é afirmado depois.",
        "Causa: explica por que o sistema foi atualizado.",
        "Conclusão: resume os resultados da atualização.",
        "Condição: estabelece um requisito para a conferência."
      ],
      answer: 0,
      explanation: "“Embora” é concessivo: a atualização poderia sugerir que a conferência seria dispensada, mas ela foi mantida.",
      sourceKey: "pombal"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Intermediária",
      topic: "Atualizações e segurança",
      question: "Uma estação de trabalho está com atualizações de segurança pendentes. Qual conduta é tecnicamente mais adequada?",
      options: [
        "Adiar todas as atualizações indefinidamente para evitar alterações no sistema.",
        "Instalar atualizações obtidas de qualquer site que ofereça uma versão mais recente.",
        "Aplicar as atualizações por um canal confiável, observando as orientações e a janela de manutenção do órgão.",
        "Desativar o serviço de atualização depois de instalar apenas as atualizações opcionais."
      ],
      answer: 2,
      explanation: "Atualizações corrigem vulnerabilidades e devem vir de fontes confiáveis; em ambiente institucional, também se observam procedimentos de implantação e continuidade.",
      sourceKey: "pombal"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Intermediária",
      topic: "Firewall e segurança de redes",
      question: "Um órgão precisa controlar conexões de rede permitidas conforme regras de segurança. Qual solução desempenha principalmente essa função?",
      options: [
        "Um firewall, que filtra o tráfego de rede de acordo com regras definidas.",
        "Um navegador, que organiza o acesso a páginas web.",
        "Uma ferramenta de backup, que recupera arquivos excluídos.",
        "Uma planilha eletrônica, que registra os endereços acessados."
      ],
      answer: 0,
      explanation: "Um firewall monitora e controla o tráfego de entrada e saída conforme regras de segurança; não substitui backup, navegador ou planilha.",
      sourceKey: "camocim"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Avançada",
      topic: "Excel: busca vertical com correspondência exata",
      question: "Uma tabela de servidores tem matrículas na primeira coluna e nomes na segunda, mas as linhas não estão ordenadas. Para retornar o nome associado a uma matrícula exata usando PROCV, qual configuração é adequada?",
      options: [
        "Usar a segunda coluna como coluna de retorno e FALSO (ou 0) para exigir correspondência exata.",
        "Usar a primeira coluna como coluna de retorno e VERDADEIRO para ignorar a ordem.",
        "Usar SOMA na coluna de matrículas e FALSO como intervalo.",
        "Ordenar a coluna de nomes e usar CONT.VALORES como busca."
      ],
      answer: 0,
      explanation: "PROCV procura o valor na primeira coluna do intervalo. O índice 2 retorna o nome e FALSO/0 solicita correspondência exata, sem depender de ordenação aproximada.",
      sourceKey: "camocim"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Intermediária",
      topic: "Internet e intranet",
      question: "Um sistema de consulta foi disponibilizado somente na rede interna do órgão para uso dos servidores, sem acesso público pela internet. Essa rede privada é uma:",
      options: [
        "Intranet.",
        "Rede mundial pública.",
        "Extranet aberta a qualquer usuário.",
        "Página web pública."
      ],
      answer: 0,
      explanation: "Intranet é uma rede privada de uma organização. A internet é uma rede pública global; a disponibilidade de um serviço interno não o torna público.",
      sourceKey: "camocim"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Intermediária",
      topic: "Protocolos de correio eletrônico",
      question: "Uma servidora precisa enviar uma mensagem e manter a caixa de entrada sincronizada entre o computador e o celular. Qual combinação descreve corretamente os protocolos envolvidos?",
      options: [
        "SMTP para envio e IMAP para sincronizar mensagens recebidas.",
        "IMAP para envio e SMTP para sincronizar mensagens recebidas.",
        "FTP para envio e POP3 para sincronizar pastas remotas.",
        "HTTP para envio e DNS para armazenar as mensagens."
      ],
      answer: 0,
      explanation: "SMTP é usado para envio de e-mail. IMAP mantém as mensagens e pastas sincronizadas com o servidor entre dispositivos.",
      sourceKey: "pombal"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Avançada",
      topic: "Navegadores e privacidade",
      question: "Um navegador mantém um cookie de sessão para que o usuário continue autenticado enquanto navega no sistema. Qual afirmação é correta?",
      options: [
        "O cookie é necessariamente um programa executável instalado no computador.",
        "Cookies podem armazenar identificadores e preferências; seu uso deve ser avaliado conforme finalidade e privacidade.",
        "Apagar cookies remove automaticamente todos os arquivos pessoais do dispositivo.",
        "Cookies substituem a necessidade de autenticação no servidor."
      ],
      answer: 1,
      explanation: "Cookies são pequenos dados associados ao navegador e podem apoiar sessões e preferências. Eles não são, por definição, programas executáveis nem substituem a validação do servidor.",
      sourceKey: "camocim"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Intermediária",
      topic: "Armazenamento em nuvem e compartilhamento",
      question: "Para que uma colega revise um documento na nuvem sem torná-lo público, a configuração mais apropriada é:",
      options: [
        "Publicar o documento na web e enviar o endereço a qualquer pessoa.",
        "Enviar a senha pessoal da conta junto com o arquivo.",
        "Compartilhar com a conta específica da colega e conceder apenas a permissão necessária.",
        "Desativar o controle de acesso para permitir a edição simultânea."
      ],
      answer: 2,
      explanation: "O compartilhamento direcionado com privilégio mínimo permite colaboração sem exposição pública ou compartilhamento de credenciais.",
      sourceKey: "pombal"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Intermediária",
      topic: "Hardware: dispositivos de entrada",
      question: "Em um posto de protocolo, qual dispositivo é classificado como de entrada por permitir a captura de dados para o computador?",
      options: [
        "Impressora a laser.",
        "Leitor de código de barras.",
        "Projetor multimídia.",
        "Caixa de som."
      ],
      answer: 1,
      explanation: "O leitor captura o código e envia os dados ao computador. Os demais itens listados são dispositivos de saída.",
      sourceKey: "pombal"
    },
    {
      subject: "INFORMÁTICA",
      difficulty: "Avançada",
      topic: "Compartilhamento de arquivos e controle de acesso",
      question: "Um usuário precisa compartilhar uma pasta em uma rede local do Windows. Qual caminho corresponde às propriedades de compartilhamento da pasta, sem confundir compartilhamento com permissões locais de segurança?",
      options: [
        "Propriedades da pasta → Compartilhamento.",
        "Gerenciador de Tarefas → Inicializar.",
        "Configurações de tela → Projetar.",
        "Lixeira → Restaurar configurações."
      ],
      answer: 0,
      explanation: "As opções de compartilhamento de rede ficam nas propriedades da pasta, na guia Compartilhamento. Permissões da guia Segurança são relacionadas ao controle de acesso local/NTFS.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Avançada",
      topic: "Eficiência, eficácia e efetividade",
      question: "Um setor cumpriu a meta de analisar 500 processos no mês, mas empregou o dobro das horas previstas e não reduziu o tempo de espera dos cidadãos. Qual avaliação é mais precisa?",
      options: [
        "A meta foi eficazmente cumprida; houve baixa eficiência no uso de recursos, e o impacto pretendido não foi demonstrado.",
        "Houve eficiência elevada porque a meta numérica foi cumprida.",
        "A efetividade está comprovada, ainda que o serviço não tenha melhorado para os cidadãos.",
        "Não houve eficácia, pois o setor utilizou mais horas do que o previsto."
      ],
      answer: 0,
      explanation: "A eficácia se refere ao alcance da meta; eficiência considera a relação entre recursos e resultados; efetividade observa os efeitos concretos para a sociedade.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Avançada",
      topic: "Princípios da Administração Pública",
      question: "Um gestor determina que pedidos de pessoas conhecidas sejam analisados antes dos demais, sem critério público ou justificativa legal. Qual princípio é diretamente afrontado?",
      options: [
        "Impessoalidade, pois a atuação não deve privilegiar pessoas por relações pessoais.",
        "Publicidade, porque todo atendimento deve ocorrer em sessão pública.",
        "Eficiência, pois a ordem de análise não pode ser alterada em nenhuma circunstância.",
        "Continuidade, pois o serviço público não pode estabelecer prioridades."
      ],
      answer: 0,
      explanation: "Favorecer conhecidos por motivo pessoal viola a impessoalidade. Prioridades podem existir quando previstas em lei e aplicadas por critérios objetivos.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Intermediária",
      topic: "Planejamento: políticas e diretrizes",
      question: "A direção de um órgão define orientações gerais para que diferentes setores decidam como priorizar solicitações, respeitando a legislação e os objetivos institucionais. Essas orientações gerais são mais bem caracterizadas como:",
      options: [
        "Políticas, que funcionam como guias para decisões e ações.",
        "Metas, que expressam exclusivamente resultados numéricos e prazos.",
        "Procedimentos, que descrevem cada passo operacional de uma tarefa.",
        "Organogramas, que representam a estrutura hierárquica."
      ],
      answer: 0,
      explanation: "Políticas orientam decisões em determinada área. Metas são resultados pretendidos; procedimentos detalham etapas; organogramas mostram relações estruturais.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Intermediária",
      topic: "Função de controle",
      question: "O relatório mensal mostra que o tempo médio de resposta superou o limite estabelecido. Qual providência corresponde à função administrativa de controle?",
      options: [
        "Redefinir a missão do órgão sem analisar os dados.",
        "Comparar o resultado com o padrão, investigar causas e adotar correção acompanhável.",
        "Distribuir as tarefas entre os setores sem registrar responsabilidades.",
        "Aguardar o próximo exercício para verificar se o desvio desaparece."
      ],
      answer: 1,
      explanation: "Controle envolve medir e comparar o desempenho com padrões, identificar desvios e implementar ações corretivas para apoiar os objetivos.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Intermediária",
      topic: "Organização: descrição de cargo",
      question: "Ao documentar as principais tarefas, responsabilidades e relações de um posto de trabalho, a unidade está elaborando:",
      options: [
        "A descrição do cargo.",
        "A avaliação de desempenho individual.",
        "O organograma institucional.",
        "O plano de capacitação anual."
      ],
      answer: 0,
      explanation: "A descrição de cargo registra tarefas e responsabilidades. Requisitos de formação e competências costumam integrar a especificação do cargo.",
      sourceKey: "pombal"
    },
    {
      subject: "GESTÃO DE PESSOAS",
      difficulty: "Avançada",
      topic: "Comportamento organizacional: lócus de controle",
      question: "Após um resultado desfavorável, uma servidora avalia quais decisões e ações sob seu controle contribuíram para o resultado e planeja ajustes, sem negar fatores externos. Essa análise se relaciona mais diretamente a:",
      options: [
        "Lócus de controle, isto é, como a pessoa percebe as causas e o controle dos acontecimentos.",
        "Estereótipo, isto é, a generalização de características atribuídas a um grupo.",
        "Comunicação institucional, isto é, a divulgação externa da missão do órgão.",
        "Descrição de cargo, isto é, o registro das tarefas de uma função."
      ],
      answer: 0,
      explanation: "Lócus de controle se refere às percepções sobre as causas dos acontecimentos e sobre a influência das próprias ações.",
      sourceKey: "pombal"
    },
    {
      subject: "GESTÃO DE PESSOAS",
      difficulty: "Intermediária",
      topic: "Diversidade: estereótipos",
      question: "Um processo seletivo é orientado pela crença generalizada de que pessoas de determinado grupo não dominam ferramentas digitais, sem avaliação individual. Essa crença é um exemplo de:",
      options: [
        "Estereótipo, uma generalização sobre características atribuídas a um grupo.",
        "Feedback, uma informação específica sobre desempenho observado.",
        "Socialização, a conversão de conhecimento individual em coletivo.",
        "Impessoalidade, a aplicação de critérios objetivos."
      ],
      answer: 0,
      explanation: "Atribuir uma característica geral a todas as pessoas de um grupo é estereotipar; usar essa crença na seleção também pode produzir discriminação.",
      sourceKey: "pombal"
    },
    {
      subject: "GESTÃO DE PESSOAS",
      difficulty: "Intermediária",
      topic: "Comunicação organizacional",
      question: "Uma campanha externa apresenta a missão, os valores e os serviços de um órgão para fortalecer a compreensão pública sobre sua atuação. Trata-se principalmente de comunicação:",
      options: [
        "Institucional.",
        "Informal.",
        "Ascendente.",
        "Operacional restrita à equipe."
      ],
      answer: 0,
      explanation: "A comunicação institucional apresenta identidade, missão, valores e atuação da organização perante seus públicos.",
      sourceKey: "pombal"
    },
    {
      subject: "ARQUIVOLOGIA",
      difficulty: "Avançada",
      topic: "Princípios arquivísticos: proveniência",
      question: "Ao reorganizar o arquivo, uma equipe identifica documentos produzidos por duas secretarias diferentes e decide reuni-los em uma única série apenas porque tratam do mesmo assunto. Qual princípio arquivístico recomenda preservar a separação por produtor?",
      options: [
        "Princípio da proveniência.",
        "Princípio da publicidade.",
        "Princípio da territorialidade aplicada aos municípios.",
        "Princípio da ordem cronológica universal."
      ],
      answer: 0,
      explanation: "O princípio da proveniência determina que documentos de produtores distintos não sejam misturados, preservando sua relação com a origem.",
      sourceKey: "pombal"
    },
    {
      subject: "GESTÃO DE MATERIAIS",
      difficulty: "Intermediária",
      topic: "Recursos materiais e patrimoniais",
      question: "Na classificação dos recursos organizacionais, mesas, computadores e veículos de uso duradouro do órgão são considerados:",
      options: [
        "Recursos patrimoniais.",
        "Materiais de consumo, por serem usados durante o expediente.",
        "Recursos financeiros, por terem valor de aquisição.",
        "Capital intelectual, por apoiarem as atividades dos servidores."
      ],
      answer: 0,
      explanation: "Bens tangíveis de caráter permanente, como móveis e veículos, integram os recursos patrimoniais; materiais de consumo são utilizados ou se desgastam no uso.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Avançada",
      topic: "Gestão pública empreendedora",
      question: "Qual conjunto de práticas se aproxima de uma gestão pública empreendedora e orientada a resultados?",
      options: [
        "Planejar preventivamente, acompanhar indicadores e ampliar a participação e o controle social.",
        "Concentrar decisões, evitar a divulgação de resultados e afastar os usuários do acompanhamento.",
        "Substituir metas por ações improvisadas e avaliar apenas o volume de recursos gastos.",
        "Priorizar a estrutura interna e dispensar a avaliação da qualidade dos serviços."
      ],
      answer: 0,
      explanation: "Gestão orientada a resultados combina planejamento, avaliação por indicadores, qualidade do serviço e participação cidadã.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Avançada",
      topic: "Gestão da qualidade",
      question: "Um programa de qualidade em um órgão público pretende reduzir retrabalho e melhorar o atendimento. Qual premissa deve orientar sua implantação?",
      options: [
        "A liderança deve se comprometer, os usuários devem ser considerados e os processos precisam ser avaliados para reduzir desperdícios.",
        "A qualidade depende apenas de uma inspeção final, sem participação das equipes.",
        "A satisfação do usuário é incompatível com o uso eficiente dos recursos.",
        "O programa deve aceitar erros recorrentes como parte inevitável do processo."
      ],
      answer: 0,
      explanation: "Programas de qualidade exigem apoio da liderança, foco nos usuários, análise dos processos e busca de eficiência e melhoria contínua.",
      sourceKey: "pombal"
    },
    {
      subject: "ADMINISTRAÇÃO PÚBLICA",
      difficulty: "Avançada",
      topic: "Gestão do conhecimento: externalização",
      question: "Uma servidora experiente transforma procedimentos que executava de forma intuitiva em um manual com exemplos e critérios, permitindo que a equipe consulte e reaplique esse conhecimento. Na conversão do conhecimento, essa passagem é denominada:",
      options: [
        "Externalização: de conhecimento tácito para explícito.",
        "Socialização: de conhecimento explícito para tácito.",
        "Combinação: de conhecimento tácito para tácito.",
        "Internalização: de conhecimento explícito para explícito."
      ],
      answer: 0,
      explanation: "Externalização converte conhecimento tácito em explícito, por exemplo, ao registrar experiência e procedimentos em documentos.",
      sourceKey: "pombal"
    }
  ];

  const generatedCount = 3000;
  const shuffleOptions = (answer, seed) => {
    const offsets = [0, -2, 2, 5];
    const shift = seed % offsets.length;
    const options = offsets.map((_, index) => String(answer + offsets[(index + shift) % offsets.length]));
    return { options, answer: (offsets.length - shift) % offsets.length };
  };
  for (let i = 0; i < generatedCount; i++) {
    const variant = Math.floor(i / 10) + 1;
    const kind = i % 10;
    const a = 35 + (variant * 17) % 465;
    const b = 12 + (variant * 13) % 88;
    let subject, question, explanation, correct;
    if (kind === 0) {
      subject = "Raciocínio Lógico"; correct = Math.round(a * b / 100);
      question = `Um setor concluiu ${b}% de ${a} solicitações. Quantas foram concluídas?`;
      explanation = `${b}% de ${a} = ${correct}.`;
    } else if (kind === 1) {
      subject = "Gestão de Materiais"; const daily = 3 + variant % 18; const days = 2 + variant % 25; correct = daily * days;
      question = `O almoxarifado consome ${daily} unidades por dia. Qual quantidade atende ${days} dias, sem considerar estoque de segurança?`;
      explanation = `${daily} × ${days} = ${correct} unidades.`;
    } else if (kind === 2) {
      subject = "Matemática"; const people = 2 + variant % 15; const files = 20 + (variant * 7) % 180; const groups = 2 + variant % 6; correct = Math.round(files * groups / people);
      question = `${people} servidores organizam ${files} processos em certo período. Mantido o ritmo, quantos processos ${groups} servidores organizariam?`;
      explanation = `Regra de três direta: ${files} × ${groups} ÷ ${people} = ${correct}.`;
    } else if (kind === 3) {
      subject = "Raciocínio Lógico"; const initial = 100 + (variant * 19) % 900; const reduction = 5 + variant % 45; correct = initial - Math.round(initial * reduction / 100);
      question = `A fila de atendimento tinha ${initial} solicitações e diminuiu ${reduction}%. Quantas restaram?`;
      explanation = `${reduction}% de ${initial} são ${Math.round(initial * reduction / 100)}; restam ${correct}.`;
    } else if (kind === 4) {
      subject = "Gestão de Materiais"; const pack = 5 + variant % 20; const boxes = 3 + variant % 30; correct = pack * boxes;
      question = `${boxes} caixas de material contêm ${pack} unidades cada. Qual é o total recebido?`;
      explanation = `${boxes} × ${pack} = ${correct} unidades.`;
    } else if (kind === 5) {
      subject = "Administração Geral"; const completed = 10 + (variant * 11) % 190; const total = completed + 10 + (variant * 3) % 100; correct = Math.round(completed / total * 100);
      question = `De ${total} tarefas planejadas, ${completed} foram concluídas. Aproximadamente qual percentual foi realizado?`;
      explanation = `${completed} ÷ ${total} × 100 ≈ ${correct}%.`;
    } else if (kind === 6) {
      subject = "Raciocínio Lógico"; const start = 2 + variant % 12; const step = 2 + variant % 9; correct = start + step * 4;
      question = `Identifique o próximo termo: ${start}, ${start + step}, ${start + 2 * step}, ${start + 3 * step}, ...`;
      explanation = `A sequência soma ${step} a cada termo; o próximo é ${correct}.`;
    } else if (kind === 7) {
      subject = "Matemática"; const price = 80 + (variant * 23) % 920; const discount = 5 + variant % 35; correct = Math.round(price * (100 - discount) / 100);
      question = `Um lote de materiais custa R$ ${price},00 e recebe desconto de ${discount}%. Qual o preço final aproximado em reais?`;
      explanation = `R$ ${price} × ${100 - discount}% = aproximadamente R$ ${correct},00.`;
    } else if (kind === 8) {
      subject = "Arquivologia"; const folders = 2 + variant % 12; const docs = 8 + (variant * 5) % 50; correct = folders * docs;
      question = `${folders} caixas de arquivo têm ${docs} pastas cada. Quantas pastas devem constar no inventário?`;
      explanation = `${folders} × ${docs} = ${correct} pastas.`;
    } else {
      subject = "Gestão de Pessoas"; const staff = 4 + variant % 16; const hours = 2 + variant % 7; const workload = staff * hours; correct = workload;
      question = `${staff} servidores dedicam ${hours} horas a uma força-tarefa. Quantas horas-servidor foram empregadas?`;
      explanation = `${staff} × ${hours} = ${workload} horas-servidor.`;
    }
    const choices = shuffleOptions(correct, variant + kind);
    const contexts = ["no protocolo", "no almoxarifado", "na unidade de atendimento", "na equipe administrativa", "no arquivo setorial", "na rotina do órgão"];
    const context = contexts[Math.floor(i / 10) % contexts.length];
    questions.push({
      subject,
      question: `${question} (situação ${variant}, ${context})`,
      options: choices.options,
      answer: choices.answer,
      explanation,
      difficulty: "Básica",
      topic: subject,
      sourceKey: "practice"
    });
  }

  // Fase 36 — 300 questões novas por matéria (Português, Informática e
  // Administração Pública), geradas a partir de bancos de itens reais.
  // Cada matéria tem 6 bancos de 25 itens; dois tipos de questão
  // compartilham um banco (pergunta direta e reversa/correção), 12 tipos
  // × 25 = 300 por matéria. A resposta certa é sempre derivada dos dados
  // do banco; as erradas são valores plausíveis do mesmo banco. Nenhuma
  // das 3.026 questões anteriores foi alterada.
  const placeOptions = (correct, wrongs, seed) => {
    const options = [...wrongs];
    const at = ((seed % 4) + 4) % 4;
    options.splice(at, 0, correct);
    return { options, answer: at };
  };
  // Outros valores do mesmo banco, por deslocamento fixo (7, 13, 19):
  // com 25 itens, os três deslocamentos caem em itens diferentes do
  // alvo e diferentes entre si.
  const pickByOffset = (values, index, count) => {
    const picked = [];
    const offsets = [7, 13, 19];
    for (let k = 0; picked.length < count; k += 1) {
      const candidate = values[(index + offsets[k % offsets.length]) % values.length];
      if (candidate !== values[index] && !picked.includes(candidate)) picked.push(candidate);
    }
    return picked;
  };
  const lowerFirst = (text) => text.charAt(0).toLocaleLowerCase("pt-BR") + text.slice(1);

  // ---- Português (Fase 36): 6 bancos de 25 itens ----
  // Crase: [frase com ___, forma correta, forma errada clássica, justificativa]
  const portuguesCrase = [
    ["O servidor entregou o documento ___ chefe do setor.", "à", "a", "A crase é obrigatória: a preposição 'a' se funde com o artigo 'a' antes de 'chefe', palavra feminina determinada."],
    ["A reunião começa ___ 8 horas.", "às", "as", "Antes de horas determinadas, usa-se a crase: 'às 8 horas'."],
    ["O cidadão foi ___ Brasília resolver o assunto.", "a", "à", "Não há crase antes de nome de cidade sem artigo definido: 'a Brasília'."],
    ["Ele chegou ___ casa antes do almoço.", "a", "à", "Não há crase antes de 'casa' sem determinante: 'a casa'."],
    ["A servidora referiu-se ___ norma publicada ontem.", "à", "a", "O verbo 'referir-se' pede a preposição 'a', que se funde com o artigo 'a' de 'norma'."],
    ["Vamos ___ reunião marcada para hoje.", "à", "a", "Crase antes de palavra feminina determinada: 'à reunião'."],
    ["O prazo refere-se ___ entrega dos formulários.", "à", "a", "'Referir-se a' + artigo 'a' de 'entrega': crase obrigatória."],
    ["___ medida que os processos avançam, o setor se organiza.", "À", "A", "A expressão 'à medida que' leva crase."],
    ["O cidadão dirigiu-se ___ recepção do órgão.", "à", "a", "'Dirigir-se a' + artigo 'a' de 'recepção': crase obrigatória."],
    ["A resposta foi enviada ___ servidora responsável.", "à", "a", "Crase antes de palavra feminina determinada: 'à servidora'."],
    ["Voltaremos ___ sala de atendimento após o almoço.", "à", "a", "Crase antes de 'sala', palavra feminina determinada pelo artigo."],
    ["A equipe assistiu ___ apresentação do novo sistema.", "à", "a", "O verbo 'assistir' (presenciar) pede 'a', que se funde com o artigo de 'apresentação'."],
    ["O edital refere-se ___ vaga de Agente Administrativo.", "à", "a", "'Referir-se a' + artigo 'a' de 'vaga': crase obrigatória."],
    ["___ vezes, o sistema fica indisponível à noite.", "Às", "As", "A expressão 'às vezes' leva crase."],
    ["A servidora chegou ___ conclusão após analisar os dados.", "à", "a", "Crase antes de 'conclusão', palavra feminina determinada."],
    ["O protocolo foi encaminhado ___ diretoria.", "à", "a", "Crase antes de 'diretoria', palavra feminina determinada pelo artigo."],
    ["___ primeira vista, o requerimento parecia completo.", "À", "A", "A expressão 'à primeira vista' leva crase."],
    ["A reunião será realizada ___ 14 horas.", "às", "as", "Antes de horas determinadas, usa-se a crase: 'às 14 horas'."],
    ["O servidor dedicou-se ___ conferência dos processos.", "à", "a", "'Dedicar-se a' + artigo 'a' de 'conferência': crase obrigatória."],
    ["___ segundas-feiras, o atendimento começa mais cedo.", "Às", "As", "Antes de dia da semana determinado, usa-se a crase: 'às segundas-feiras'."],
    ["A norma aplica-se ___ contratação de novos servidores.", "à", "a", "Crase antes de 'contratação', palavra feminina determinada."],
    ["O cidadão foi ___ unidade de atendimento mais próxima.", "à", "a", "Crase antes de 'unidade', palavra feminina determinada pelo artigo."],
    ["___ noite, o sistema passa por manutenção.", "À", "A", "A expressão 'à noite' leva crase."],
    ["A chefe respondeu ___ solicitação por escrito.", "à", "a", "Crase antes de 'solicitação', palavra feminina determinada."],
    ["O setor aderiu ___ nova rotina de trabalho.", "à", "a", "O verbo 'aderir' pede 'a', que se funde com o artigo 'a' de 'rotina'."]
  ];
  // Concordância verbal: [frase com ___, forma correta, 3 formas erradas, justificativa]
  const portuguesConcordanciaVerbal = [
    ["___ dois anos que o servidor trabalha no setor.", "Faz", "Fazem", "Fizeram", "Fazendo", "O verbo 'fazer', indicando tempo decorrido, é impessoal e fica na 3ª pessoa do singular: 'faz dois anos'."],
    ["___ muitos processos na fila.", "Havia", "Haviam", "Hão", "Havemos", "O verbo 'haver' com sentido de 'existir' é impessoal: fica no singular, 'havia muitos processos'."],
    ["Os servidores ___ cedo.", "chegaram", "chegou", "cheguei", "chegamos", "O verbo concorda com o sujeito no plural: 'os servidores chegaram'."],
    ["Mais de um servidor ___ à reunião.", "compareceu", "compareceram", "compareço", "comparecemos", "Com 'mais de um', o verbo fica no singular: 'mais de um servidor compareceu'."],
    ["Os documentos ___ arquivados.", "foram", "foi", "fui", "fomos", "O verbo concorda com o sujeito no plural: 'os documentos foram arquivados'."],
    ["___ ao servidor conferir os dados.", "Cabe", "Cabem", "Cabemos", "Cabo", "Com sujeito oracional ('conferir os dados'), o verbo fica no singular: 'cabe ao servidor conferir'."],
    ["___ os relatórios ontem.", "Chegaram", "Chegou", "Cheguei", "Chegamos", "O verbo concorda com o sujeito no plural: 'os relatórios chegaram'."],
    ["Os prazos ___ na sexta-feira.", "venceram", "venceu", "venci", "vencemos", "O verbo concorda com o sujeito no plural: 'os prazos venceram'."],
    ["A equipe e o chefe ___ da reunião.", "participaram", "participou", "participei", "participamos", "Sujeito composto por dois núcleos pede verbo no plural: 'a equipe e o chefe participaram'."],
    ["Nem o servidor nem a chefe ___ presentes.", "estavam", "estava", "estou", "estamos", "Com 'nem... nem', o verbo vai para o plural: 'nem o servidor nem a chefe estavam presentes'."],
    ["Os cidadãos ___ o atendimento.", "procuraram", "procurou", "procurei", "procuramos", "O verbo concorda com o sujeito no plural: 'os cidadãos procuraram'."],
    ["___ três documentos no processo.", "Faltam", "Falta", "Faltei", "Faltamos", "O verbo 'faltar' concorda com 'três documentos': 'faltam três documentos'."],
    ["Os sistemas ___ atualizados.", "foram", "foi", "fui", "fomos", "O verbo concorda com o sujeito no plural: 'os sistemas foram atualizados'."],
    ["A lista de exigências ___ publicada.", "foi", "foram", "fui", "fomos", "O verbo concorda com o núcleo do sujeito ('lista', singular): 'a lista foi publicada'."],
    ["Um dos servidores ___ elogiado.", "foi", "foram", "fui", "fomos", "Com 'um dos', o verbo concorda com 'um' (singular): 'um dos servidores foi elogiado'."],
    ["Os requerimentos ___ incompletos.", "chegaram", "chegou", "cheguei", "chegamos", "O verbo concorda com o sujeito no plural: 'os requerimentos chegaram'."],
    ["___ vagas para Agente Administrativo.", "Há", "Hão", "Havemos", "Houvemos", "O verbo 'haver' com sentido de 'existir' é impessoal: 'há vagas'."],
    ["Os horários ___ alterados.", "foram", "foi", "fui", "fomos", "O verbo concorda com o sujeito no plural: 'os horários foram alterados'."],
    ["A secretária e o diretor ___ o documento.", "assinaram", "assinou", "assinei", "assinamos", "Sujeito composto pede verbo no plural: 'a secretária e o diretor assinaram'."],
    ["Os dados ___ conferidos pela equipe.", "foram", "foi", "fui", "fomos", "O verbo concorda com o sujeito no plural: 'os dados foram conferidos'."],
    ["Mais de dez processos ___ análise.", "aguardam", "aguarda", "aguardo", "aguardamos", "O verbo concorda com o sujeito no plural: 'mais de dez processos aguardam'."],
    ["O servidor e a servidora ___ juntos.", "chegaram", "chegou", "cheguei", "chegamos", "Sujeito composto pede verbo no plural: 'o servidor e a servidora chegaram'."],
    ["Os formulários ___ ser preenchidos.", "devem", "deve", "devo", "devemos", "O verbo concorda com o sujeito no plural: 'os formulários devem ser preenchidos'."],
    ["A comissão ___ os recursos.", "analisou", "analisaram", "analisei", "analisamos", "O verbo concorda com o núcleo do sujeito ('comissão', singular): 'a comissão analisou'."],
    ["Os relatórios ___ ontem à tarde.", "chegaram", "chegou", "cheguei", "chegamos", "O verbo concorda com o sujeito no plural: 'os relatórios chegaram'."]
  ];
  // Concordância nominal: [frase com ___, forma correta, 3 formas erradas, justificativa]
  const portuguesConcordanciaNominal = [
    ["Os documentos e os formulários ___ foram conferidos.", "anexos", "anexo", "anexa", "anexas", "O adjetivo 'anexo' concorda com o substantivo a que se refere, no plural: 'documentos e formulários anexos'."],
    ["É ___ a entrada de animais.", "proibida", "proibido", "proibidas", "proibidos", "Com substantivo determinado, 'proibido' concorda com ele: 'é proibida a entrada'."],
    ["As informações estão ___ claras.", "bastante", "bastantes", "bastantas", "bastantos", "'Bastante' como advérbio (muito) é invariável: 'estão bastante claras'."],
    ["Os servidores ficaram ___ durante o plantão.", "alertas", "alerta", "alertos", "alérta", "O adjetivo 'alerta' concorda com o substantivo no plural: 'ficaram alertas'."],
    ["É ___ a apresentação dos documentos.", "necessária", "necessário", "necessárias", "necessários", "Com substantivo determinado, o adjetivo concorda com ele: 'é necessária a apresentação'."],
    ["As portas ficaram ___ o dia todo.", "abertas", "aberto", "aberta", "abertos", "O particípio concorda com o sujeito: 'as portas ficaram abertas'."],
    ["Os processos ___ ao ofício foram enviados.", "anexos", "anexo", "anexa", "anexas", "O adjetivo 'anexo' concorda com 'processos': 'processos anexos'."],
    ["A servidora estava ___ preocupada.", "meio", "meia", "meias", "meios", "'Meio' como advérbio (um pouco) é invariável: 'estava meio preocupada'."],
    ["Os dados são os ___ de ontem.", "mesmos", "mesmo", "mesma", "mesmas", "O adjetivo concorda com o substantivo no plural: 'os dados são os mesmos'."],
    ["A sala estava ___ de processos.", "cheia", "cheio", "cheias", "cheios", "O adjetivo concorda com o sujeito: 'a sala estava cheia'."],
    ["É ___ a divulgação dos dados pessoais.", "vedada", "vedado", "vedadas", "vedados", "Com substantivo determinado, o adjetivo concorda com ele: 'é vedada a divulgação'."],
    ["Os candidatos ___ foram convocados.", "aptos", "apto", "apta", "aptas", "O adjetivo concorda com o substantivo no plural: 'os candidatos aptos'."],
    ["As senhas são pessoais e ___.", "intransferíveis", "intransferível", "intransferiveis", "intrasferíveis", "O adjetivo concorda com 'senhas': 'são intransferíveis'."],
    ["Os relatórios e as planilhas ___ foram enviados.", "atualizados", "atualizado", "atualizada", "atualizadas", "Com substantivos de gêneros diferentes, o adjetivo vai para o masculino plural: 'relatórios e planilhas atualizados'."],
    ["A reunião foi adiada por motivo ___ à equipe.", "alheio", "alheia", "alheios", "alheias", "O adjetivo concorda com 'motivo': 'motivo alheio'."],
    ["Os servidores estavam ___ das mudanças.", "cientes", "ciente", "cientis", "ciêntes", "O adjetivo concorda com o substantivo no plural: 'estavam cientes'."],
    ["É ___ fumar neste local.", "proibido", "proibida", "proibidas", "proibidos", "Com sujeito oracional (verbo no infinitivo), o adjetivo fica no masculino singular: 'é proibido fumar'."],
    ["As janelas permaneceram ___.", "fechadas", "fechado", "fechada", "fechados", "O particípio concorda com o sujeito: 'as janelas permaneceram fechadas'."],
    ["Os prazos são ___.", "improrrogáveis", "improrrogável", "improrrogaveis", "inprorrogáveis", "O adjetivo concorda com o substantivo no plural: 'os prazos são improrrogáveis'."],
    ["A equipe estava ___ para o atendimento.", "pronta", "pronto", "prontas", "prontos", "O adjetivo concorda com o sujeito: 'a equipe estava pronta'."],
    ["Os documentos ___ foram reunidos.", "necessários", "necessário", "necessária", "necessárias", "O adjetivo concorda com o substantivo no plural: 'os documentos necessários'."],
    ["A servidora e o servidor chegaram ___.", "atrasados", "atrasado", "atrasada", "atrasadas", "Com sujeitos de gêneros diferentes, o adjetivo vai para o masculino plural: 'chegaram atrasados'."],
    ["As cópias ___ devem ser entregues.", "autenticadas", "autenticado", "autenticada", "autenticados", "O adjetivo concorda com o substantivo no plural: 'as cópias autenticadas'."],
    ["Os avisos ___ no mural são claros.", "afixados", "afixado", "afixada", "afixadas", "O adjetivo concorda com o substantivo no plural: 'os avisos afixados'."],
    ["É ___ muita atenção na conferência.", "necessária", "necessário", "necessárias", "necessários", "Com substantivo determinado, o adjetivo concorda com ele: 'é necessária muita atenção'."]
  ];
  // Regência verbal: [frase com ___, preposição correta, 3 preposições erradas, justificativa]
  const portuguesRegencia = [
    ["O servidor assistiu ___ reunião.", "à", "de", "em", "com", "O verbo 'assistir' (presenciar) pede 'a', que se funde com o artigo: 'assistiu à reunião'."],
    ["A equipe chegou ___ prefeitura às 8h.", "à", "de", "em", "com", "O verbo 'chegar' pede a preposição 'a': 'chegou à prefeitura'."],
    ["O cidadão precisa ___ atendimento prioritário.", "de", "a", "em", "para", "O verbo 'precisar' pede a preposição 'de': 'precisa de atendimento'."],
    ["A servidora obedeceu ___ normas do órgão.", "às", "de", "em", "com", "O verbo 'obedecer' pede 'a': 'obedeceu às normas'."],
    ["O setor carece ___ mais servidores.", "de", "a", "em", "com", "O verbo 'carecer' pede a preposição 'de': 'carece de mais servidores'."],
    ["O requerente recorreu ___ decisão.", "da", "a", "em", "para", "O verbo 'recorrer' pede a preposição 'de': 'recorreu da decisão'."],
    ["A equipe visa ___ melhoria do atendimento.", "à", "de", "em", "com", "O verbo 'visar' (objetivar) pede 'a': 'visa à melhoria'."],
    ["O servidor esqueceu-se ___ senha.", "da", "a", "em", "com", "O verbo 'esquecer-se' pede a preposição 'de': 'esqueceu-se da senha'."],
    ["A servidora lembrou-se ___ prazo.", "do", "a", "em", "com", "O verbo 'lembrar-se' pede a preposição 'de': 'lembrou-se do prazo'."],
    ["O servidor prefere o turno da manhã ___ turno da noite.", "ao", "de", "em", "com", "O verbo 'preferir' pede 'a': 'prefere o turno da manhã ao turno da noite'."],
    ["A equipe aspira ___ cargo de chefia.", "ao", "de", "em", "com", "O verbo 'aspirar' (almejar) pede 'a': 'aspira ao cargo'."],
    ["O gestor respondeu ___ ofício.", "ao", "de", "em", "com", "O verbo 'responder' pede a preposição 'a': 'respondeu ao ofício'."],
    ["A servidora procedeu ___ análise dos processos.", "à", "de", "em", "com", "O verbo 'proceder' pede a preposição 'a': 'procedeu à análise'."],
    ["O servidor dispõe ___ ferramentas necessárias.", "de", "a", "em", "com", "O verbo 'dispor' pede a preposição 'de': 'dispõe de ferramentas'."],
    ["A equipe chegou ___ conclusão após a análise.", "à", "de", "em", "com", "O verbo 'chegar' pede a preposição 'a': 'chegou à conclusão'."],
    ["O requerente desistiu ___ recurso.", "do", "a", "em", "para", "O verbo 'desistir' pede a preposição 'de': 'desistiu do recurso'."],
    ["A servidora concorda ___ proposta apresentada.", "com", "de", "em", "a", "O verbo 'concordar' pede a preposição 'com': 'concorda com a proposta'."],
    ["O servidor depende ___ sistema para trabalhar.", "do", "a", "em", "com", "O verbo 'depender' pede a preposição 'de': 'depende do sistema'."],
    ["A equipe participou ___ reunião.", "da", "a", "em", "com", "O verbo 'participar' pede a preposição 'de': 'participou da reunião'."],
    ["O cidadão solicitou ___ segunda via do documento.", "a", "de", "em", "para", "O verbo 'solicitar' pede a preposição 'a': 'solicitou a segunda via'."],
    ["O gestor optou ___ novo modelo de atendimento.", "pelo", "de", "em", "a", "O verbo 'optar' pede a preposição 'por': 'optou pelo novo modelo'."],
    ["A servidora assistiu ___ palestra sobre ética.", "à", "de", "em", "com", "O verbo 'assistir' (presenciar) pede 'a': 'assistiu à palestra'."],
    ["A equipe necessita ___ mais tempo.", "de", "a", "em", "com", "O verbo 'necessitar' pede a preposição 'de': 'necessita de mais tempo'."],
    ["O servidor mora ___ cidade vizinha.", "em", "de", "a", "com", "O verbo 'morar' pede a preposição 'em': 'mora em cidade vizinha'."],
    ["A servidora viajou ___ a capital para o treinamento.", "para", "a", "em", "de", "O verbo 'viajar' pede a preposição 'para' indicando destino: 'viajou para a capital'."]
  ];
  // Ortografia e acentuação: [grafia correta, 3 grafias erradas, definição, justificativa]
  const portuguesOrtografia = [
    ["exceção", "excessão", "ecessão", "excesão", "o que foge à regra geral", "O substantivo escreve-se com 'ç' depois de 'x': exceção."],
    ["análise", "analise", "análize", "análisi", "o exame detalhado de algo", "O substantivo 'análise' é paroxítona com ditongo aberto e leva acento."],
    ["próximo", "proximo", "prócimo", "proxímo", "o que está perto no espaço ou no tempo", "A palavra 'próximo' é proparoxítona e todas as proparoxítonas são acentuadas."],
    ["órgão", "orgão", "órgao", "orgam", "a repartição pública", "O substantivo 'órgão' leva acento no 'o' e til no 'a': órgão."],
    ["fácil", "facil", "fácel", "fásil", "o que não dá trabalho", "A palavra 'fácil' é paroxítona terminada em 'l' e leva acento."],
    ["também", "tambem", "tambén", "tanbém", "a palavra que soma uma ideia a outra (além disso)", "'Também' é oxítona terminada em 'm' e leva acento."],
    ["você", "voce", "vocêe", "vôce", "a forma de tratamento dirigida a alguém", "O pronome 'você' é oxítona terminada em 'e' e leva acento."],
    ["médico", "medico", "médíco", "mèdico", "o profissional de medicina", "A palavra 'médico' é proparoxítona e todas as proparoxítonas são acentuadas."],
    ["público", "publico", "públíco", "púbico", "o que é de todos, do povo", "O adjetivo 'público' é proparoxítono e leva acento."],
    ["herói", "heroi", "heróí", "heroí", "a pessoa admirada por feitos notáveis", "A palavra 'herói' é oxítona terminada em ditongo aberto e leva acento."],
    ["ideia", "idéia", "ideía", "idéa", "o pensamento ou plano na mente", "Pelo novo acordo ortográfico, 'ideia' não leva acento."],
    ["voo", "vôo", "vóo", "voô", "o deslocamento da aeronave no ar", "Pelo novo acordo ortográfico, 'voo' não leva acento."],
    ["assembleia", "assembléia", "assembleía", "asembleia", "a reunião de um grupo para deliberar", "Pelo novo acordo ortográfico, 'assembleia' não leva acento."],
    ["líder", "lider", "líderr", "lídér", "a pessoa que chefia um grupo", "A palavra 'líder' é paroxítona terminada em 'r' e leva acento."],
    ["tênis", "tenis", "ténis", "têniz", "o calçado esportivo", "A palavra 'tênis' é paroxítona terminada em 's' e leva acento."],
    ["ônibus", "onibus", "ónibus", "onibos", "o veículo de transporte coletivo", "A palavra 'ônibus' é proparoxítona e todas as proparoxítonas são acentuadas."],
    ["câmera", "camera", "caméra", "camara", "o aparelho que registra imagens", "O substantivo 'câmera' leva acento circunflexo no 'a'."],
    ["último", "ultimo", "últímo", "ultímo", "o que vem depois de todos os outros", "A palavra 'último' é proparoxítona e todas as proparoxítonas são acentuadas."],
    ["saûde", "saude", "saúde", "sauude", "o estado de bem-estar físico e mental", "O substantivo 'saûde' leva acento circunflexo no 'u'."],
    ["cidadão", "cidadao", "cidedão", "cidadãoo", "a pessoa que pertence a uma cidade ou país", "O substantivo 'cidadão' leva til no 'a': cidadão."],
    ["exercício", "exercicio", "exércicio", "exercissio", "a prática ou tarefa para treinar", "A palavra 'exercício' é paroxítona com ditongo aberto e leva acento."],
    ["símbolo", "simbolo", "símbolu", "símbulo", "o sinal que representa uma ideia", "A palavra 'símbolo' é proparoxítona e todas as proparoxítonas são acentuadas."],
    ["prática", "pratica", "prátíca", "prátca", "o exercício habitual de uma atividade", "A palavra 'prática' é paroxítona com ditongo aberto e leva acento."],
    ["município", "municipio", "munícipio", "municípíu", "a divisão administrativa governada por uma prefeitura", "A palavra 'município' leva acento no 'i' e til no 'i' final: município."],
    ["trânsito", "transito", "trâncito", "tranzito", "o movimento de veículos nas vias", "O substantivo 'trânsito' leva acento circunflexo no 'a'."]
  ];
  // Sinônimos e antônimos: [palavra, sinônimo, antônimo]
  const portuguesSinonimos = [
    ["rápido", "veloz", "lento"],
    ["feliz", "alegre", "triste"],
    ["importante", "relevante", "insignificante"],
    ["difícil", "árduo", "fácil"],
    ["claro", "evidente", "obscuro"],
    ["forte", "robusto", "fraco"],
    ["rico", "abastado", "pobre"],
    ["antigo", "velho", "novo"],
    ["correto", "certo", "errado"],
    ["tranquilo", "calmo", "agitado"],
    ["eficiente", "eficaz", "ineficiente"],
    ["amplo", "vasto", "restrito"],
    ["breve", "curto", "longo"],
    ["seguro", "confiável", "arriscado"],
    ["útil", "proveitoso", "inútil"],
    ["gentil", "amável", "grosseiro"],
    ["honesto", "íntegro", "desonesto"],
    ["preciso", "exato", "impreciso"],
    ["constante", "contínuo", "intermitente"],
    ["prudente", "cauteloso", "imprudente"],
    ["sincero", "franco", "falso"],
    ["ágil", "ligeiro", "moroso"],
    ["obrigatório", "compulsório", "facultativo"],
    ["transparente", "límpido", "opaco"],
    ["diligente", "zeloso", "negligente"]
  ];
  const portuguesTypes = [
    {
      topic: "Crase", difficulty: "Intermediária",
      build(variant) {
        const [template, correct] = portuguesCrase[variant];
        const capitalized = template.startsWith("___");
        const forms = capitalized ? ["À", "A", "Às", "As"] : ["à", "a", "às", "as"];
        const placed = placeOptions(correct, forms.filter((form) => form !== correct), variant);
        return {
          question: `${template} Qual forma completa corretamente a frase?`,
          options: placed.options, answer: placed.answer,
          explanation: portuguesCrase[variant][3]
        };
      }
    },
    {
      topic: "Crase", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong, note] = portuguesCrase[variant];
        const incorrect = template.replace("___", wrong);
        const correctSentence = template.replace("___", correct);
        const others = pickByOffset(portuguesCrase.map((item) => item[0].replace("___", item[1])), variant, 3);
        const placed = placeOptions(correctSentence, others, variant);
        return {
          question: `A frase "${incorrect}" está incorreta. Qual alternativa apresenta a correção dela?`,
          options: placed.options, answer: placed.answer,
          explanation: `${note} A forma correta é: ${correctSentence}`
        };
      }
    },
    {
      topic: "Concordância verbal", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong1, wrong2, wrong3, note] = portuguesConcordanciaVerbal[variant];
        const placed = placeOptions(correct, [wrong1, wrong2, wrong3], variant);
        return {
          question: `${template} Qual forma completa corretamente a frase?`,
          options: placed.options, answer: placed.answer,
          explanation: note
        };
      }
    },
    {
      topic: "Concordância verbal", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong1, , , note] = portuguesConcordanciaVerbal[variant];
        const incorrect = template.replace("___", wrong1);
        const correctSentence = template.replace("___", correct);
        const others = pickByOffset(portuguesConcordanciaVerbal.map((item) => item[0].replace("___", item[1])), variant, 3);
        const placed = placeOptions(correctSentence, others, variant);
        return {
          question: `A frase "${incorrect}" está incorreta. Qual alternativa apresenta a correção dela?`,
          options: placed.options, answer: placed.answer,
          explanation: `${note} A forma correta é: ${correctSentence}`
        };
      }
    },
    {
      topic: "Concordância nominal", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong1, wrong2, wrong3, note] = portuguesConcordanciaNominal[variant];
        const placed = placeOptions(correct, [wrong1, wrong2, wrong3], variant);
        return {
          question: `${template} Qual forma completa corretamente a frase?`,
          options: placed.options, answer: placed.answer,
          explanation: note
        };
      }
    },
    {
      topic: "Concordância nominal", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong1, , , note] = portuguesConcordanciaNominal[variant];
        const incorrect = template.replace("___", wrong1);
        const correctSentence = template.replace("___", correct);
        const others = pickByOffset(portuguesConcordanciaNominal.map((item) => item[0].replace("___", item[1])), variant, 3);
        const placed = placeOptions(correctSentence, others, variant);
        return {
          question: `A frase "${incorrect}" está incorreta. Qual alternativa apresenta a correção dela?`,
          options: placed.options, answer: placed.answer,
          explanation: `${note} A forma correta é: ${correctSentence}`
        };
      }
    },
    {
      topic: "Regência verbal", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong1, wrong2, wrong3, note] = portuguesRegencia[variant];
        const placed = placeOptions(correct, [wrong1, wrong2, wrong3], variant);
        return {
          question: `${template} Qual forma completa corretamente a frase?`,
          options: placed.options, answer: placed.answer,
          explanation: note
        };
      }
    },
    {
      topic: "Regência verbal", difficulty: "Intermediária",
      build(variant) {
        const [template, correct, wrong1, , , note] = portuguesRegencia[variant];
        const incorrect = template.replace("___", wrong1);
        const correctSentence = template.replace("___", correct);
        const others = pickByOffset(portuguesRegencia.map((item) => item[0].replace("___", item[1])), variant, 3);
        const placed = placeOptions(correctSentence, others, variant);
        return {
          question: `A frase "${incorrect}" está incorreta. Qual alternativa apresenta a correção dela?`,
          options: placed.options, answer: placed.answer,
          explanation: `${note} A forma correta é: ${correctSentence}`
        };
      }
    },
    {
      topic: "Ortografia e acentuação", difficulty: "Básica",
      build(variant) {
        const [correct, wrong1, wrong2, wrong3, definition, note] = portuguesOrtografia[variant];
        const placed = placeOptions(correct, [wrong1, wrong2, wrong3], variant);
        return {
          question: `Qual é a grafia correta da palavra que significa "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: note
        };
      }
    },
    {
      topic: "Ortografia e acentuação", difficulty: "Básica",
      build(variant) {
        const [correct, wrong1, , , definition, note] = portuguesOrtografia[variant];
        const others = pickByOffset(portuguesOrtografia.map((item) => item[0]), variant, 3);
        const placed = placeOptions(wrong1, others, variant);
        return {
          question: `Qual das palavras abaixo deveria significar "${definition}" mas está escrita incorretamente?`,
          options: placed.options, answer: placed.answer,
          explanation: `${note} A forma correta é "${correct}".`
        };
      }
    },
    {
      topic: "Sinônimos e antônimos", difficulty: "Básica",
      build(variant) {
        const [word, synonym] = portuguesSinonimos[variant];
        const others = pickByOffset(portuguesSinonimos.map((item) => item[1]), variant, 3);
        const placed = placeOptions(synonym, others, variant);
        return {
          question: `Qual é um sinônimo de "${word}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${synonym}" tem sentido próximo de "${word}".`
        };
      }
    },
    {
      topic: "Sinônimos e antônimos", difficulty: "Básica",
      build(variant) {
        const [word, , antonym] = portuguesSinonimos[variant];
        const others = pickByOffset(portuguesSinonimos.map((item) => item[2]), variant, 3);
        const placed = placeOptions(antonym, others, variant);
        return {
          question: `Qual é um antônimo de "${word}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${antonym}" tem sentido oposto a "${word}".`
        };
      }
    }
  ];
  // ---- fim: Português (Fase 36) ----

  // ---- Informática (Fase 36): 6 bancos de 25 itens ----
  // Atalhos de teclado: [atalho, função]
  const informaticaAtalhos = [
    ["Ctrl + C", "Copiar o item selecionado"],
    ["Ctrl + V", "Colar o item copiado"],
    ["Ctrl + X", "Recortar o item selecionado"],
    ["Ctrl + Z", "Desfazer a última ação"],
    ["Ctrl + Y", "Refazer a última ação desfeita"],
    ["Ctrl + S", "Salvar o documento"],
    ["Ctrl + P", "Imprimir o documento"],
    ["Ctrl + A", "Selecionar tudo"],
    ["Ctrl + F", "Localizar um texto"],
    ["Ctrl + N", "Abrir uma nova janela ou documento"],
    ["Ctrl + O", "Abrir um arquivo"],
    ["Ctrl + T", "Abrir uma nova guia no navegador"],
    ["Ctrl + W", "Fechar a guia atual"],
    ["Ctrl + Shift + T", "Reabrir a última guia fechada"],
    ["Ctrl + Shift + N", "Abrir uma janela anônima no navegador"],
    ["Alt + Tab", "Alternar entre as janelas abertas"],
    ["F5", "Atualizar a página ou o conteúdo"],
    ["Windows + D", "Mostrar a área de trabalho"],
    ["Windows + L", "Bloquear o computador"],
    ["Esc", "Cancelar a operação atual"],
    ["Delete", "Excluir o item selecionado"],
    ["Ctrl + Home", "Ir para o início do documento"],
    ["Ctrl + End", "Ir para o fim do documento"],
    ["Shift + Delete", "Excluir definitivamente, sem enviar para a Lixeira"],
    ["Print Screen", "Capturar a imagem da tela"]
  ];
  // Segurança da informação: [situação, conduta correta, justificativa]
  const informaticaSeguranca = [
    ["Um e-mail afirma que sua conta será bloqueada e pede que você clique em um link para confirmar a senha.", "Não clicar no link; acessar o serviço pelo endereço oficial e verificar a situação da conta.", "O link pode levar a uma página falsa (phishing) criada para roubar a senha."],
    ["Você precisa criar uma senha para o sistema do órgão.", "Criar uma senha longa, com letras, números e símbolos, diferente das senhas pessoais.", "Senhas longas e exclusivas são mais difíceis de adivinhar ou de vazar em outros serviços."],
    ["Um colega pede sua senha para resolver um problema no seu computador.", "Não compartilhar a senha; acionar o suporte técnico pelo canal oficial.", "A senha é pessoal e intransferível; o suporte resolve sem precisar dela."],
    ["O computador exibe um aviso de que há atualizações de segurança pendentes.", "Aplicar as atualizações por canal confiável, na janela de manutenção.", "Atualizações corrigem vulnerabilidades; adiá-las deixa o computador exposto."],
    ["Você recebeu um arquivo anexo de um remetente desconhecido.", "Não abrir o anexo; verificar o remetente e, se necessário, confirmar com o suporte.", "Anexos de origem desconhecida podem conter vírus."],
    ["Um site pede para instalar um programa para 'acelerar' o computador.", "Não instalar programas de origem desconhecida; usar apenas softwares autorizados.", "Programas de origem duvidosa podem instalar vírus ou roubar dados."],
    ["Você vai se afastar do computador no atendimento ao público.", "Bloquear a tela (Windows + L) antes de se afastar.", "A tela desbloqueada permite que qualquer pessoa acesse o sistema com sua conta."],
    ["O órgão pede uma cópia de segurança dos arquivos do setor.", "Fazer backup regular em local seguro, conforme a política do órgão.", "O backup permite recuperar os arquivos em caso de falha, roubo ou vírus."],
    ["Você encontrou um pen drive na rua e quer ver o que tem nele.", "Não conectar o dispositivo; entregá-lo ao setor responsável.", "Dispositivos desconhecidos podem conter vírus que infectam o computador ao serem conectados."],
    ["Uma mensagem promete um prêmio e pede dados pessoais para o resgate.", "Ignorar a mensagem; prêmios não são resgatados com dados pessoais.", "Mensagens de prêmio que pedem dados são golpe para roubar informações."],
    ["O navegador avisa que o certificado do site é inválido.", "Não prosseguir no site; verificar o endereço e avisar o suporte.", "O certificado inválido indica que o site pode ser falso ou inseguro."],
    ["Você precisa enviar um documento com dados pessoais por e-mail.", "Enviar apenas ao destinatário certo e, se houver orientação, com proteção adequada.", "Dados pessoais enviados ao destinatário errado podem vazar e causar prejuízo."],
    ["Um colega deixou o computador desbloqueado e você precisa usá-lo.", "Pedir que o colega desbloqueie com a própria conta ou acionar o suporte.", "Usar a conta de outra pessoa mistura responsabilidades e pode expor dados."],
    ["O antivírus detectou um arquivo suspeito.", "Seguir a orientação do antivírus (quarentena ou remoção) e avisar o suporte.", "O antivírus isola a ameaça; ignorar o alerta deixa o computador exposto."],
    ["Você usa a mesma senha do e-mail pessoal no sistema do órgão.", "Trocar a senha do sistema por uma exclusiva e diferente da pessoal.", "Se uma senha vaza em um serviço, todas as contas que usam a mesma senha ficam expostas."],
    ["Uma ligação pede seus dados para 'confirmar um cadastro'.", "Não informar dados por telefone; confirmar a solicitação pelo canal oficial.", "Golpistas usam ligações para obter dados; a confirmação deve ser feita pelo canal oficial."],
    ["Você precisa descartar um computador antigo do setor.", "Seguir o procedimento do órgão para o descarte, garantindo a remoção dos dados.", "Descartar sem apagar os dados pode expor informações do órgão."],
    ["Um pop-up diz que o computador está infectado e oferece uma 'limpeza' paga.", "Não clicar nem pagar; fechar o aviso e avisar o suporte técnico.", "O aviso falso tenta assustar o usuário para vender um programa inútil ou malicioso."],
    ["Você vai acessar o sistema de outro computador.", "Usar apenas equipamentos confiáveis e sair da conta ao terminar.", "Computadores de terceiros podem guardar a senha ou ter programas espiões."],
    ["O sistema pede para trocar a senha periodicamente.", "Trocar a senha no prazo e não reutilizar senhas antigas.", "A troca periódica reduz o tempo em que uma senha vazada pode ser usada."],
    ["Você recebeu um boleto por e-mail com valor diferente do esperado.", "Conferir o boleto pelos canais oficiais antes de qualquer pagamento.", "Boletos falsos mudam o valor e o destinatário; a conferência evita o pagamento errado."],
    ["Um aplicativo pede acesso a contatos e arquivos sem relação com sua função.", "Negar permissões desnecessárias e avaliar a necessidade do aplicativo.", "Permissões excessivas expõem dados que o aplicativo não precisa para funcionar."],
    ["Você anotou a senha em um papel para não esquecer.", "Memorizar a senha ou usar um gerenciador autorizado; destruir o papel.", "A senha anotada pode ser vista por qualquer pessoa que passe pelo local."],
    ["O Wi-Fi público do local pede login com a senha do e-mail corporativo.", "Não informar credenciais corporativas em redes públicas não confiáveis.", "Redes públicas podem ser monitoradas; credenciais corporativas não devem circular nelas."],
    ["Você clicou sem querer em um link suspeito.", "Fechar a página, não informar dados e avisar o suporte técnico.", "Fechar rápido e avisar o suporte reduz o risco de a página instalar algo ou roubar dados."]
  ];
  // Condutas erradas genéricas de segurança, usadas como distratoras
  // nas questões de cenário (são erradas em qualquer cenário do banco).
  const informaticaSegurancaErradas = [
    "Compartilhar a senha com colegas de confiança.",
    "Clicar no link sem verificar o remetente.",
    "Ignorar as atualizações de segurança do sistema.",
    "Usar a mesma senha em todos os sistemas.",
    "Anotar a senha em um papel colado no monitor.",
    "Baixar o anexo sem verificar a origem.",
    "Desativar o antivírus para o computador ficar mais rápido.",
    "Responder ao e-mail informando os dados solicitados."
  ];
  // Planilhas e editores de texto: [termo, definição]
  const informaticaPlanilhas = [
    ["SOMA", "Função que soma os valores de um intervalo de células."],
    ["MÉDIA", "Função que calcula a média aritmética dos valores de um intervalo."],
    ["MÁXIMO", "Função que retorna o maior valor de um intervalo de células."],
    ["MÍNIMO", "Função que retorna o menor valor de um intervalo de células."],
    ["PROCV", "Função que procura um valor na primeira coluna de uma tabela e retorna um valor da mesma linha."],
    ["PROCH", "Função que procura um valor na primeira linha de uma tabela e retorna um valor da mesma coluna."],
    ["SE", "Função que retorna um valor se uma condição for verdadeira e outro valor se for falsa."],
    ["CONT.SE", "Função que conta quantas células de um intervalo atendem a um critério."],
    ["CONT.VALORES", "Função que conta quantas células de um intervalo não estão vazias."],
    ["SOMASE", "Função que soma os valores de um intervalo que atendem a um critério."],
    ["CONCATENAR", "Função que une dois ou mais textos em uma única célula."],
    ["HOJE", "Função que retorna a data atual do sistema."],
    ["ARRED", "Função que arredonda um número para uma quantidade especificada de casas decimais."],
    ["ÍNDICE", "Função que retorna o valor de uma célula em uma posição especificada de uma tabela."],
    ["CORRESP", "Função que retorna a posição de um valor procurado dentro de um intervalo."],
    ["Quebra de página", "Recurso que força o início de uma nova página no documento."],
    ["Sumário", "Lista automática dos títulos do documento com suas páginas."],
    ["Cabeçalho", "Área no topo de cada página, repetida em todo o documento."],
    ["Nota de rodapé", "Comentário numerado exibido na parte inferior da página."],
    ["Mala direta", "Recurso que gera documentos personalizados a partir de uma lista de destinatários."],
    ["Estilos", "Conjuntos de formatação pré-definidos aplicados a títulos e textos."],
    ["Tabela", "Estrutura de linhas e colunas para organizar informações no documento."],
    ["Margens", "Espaços em branco ao redor do texto em cada página."],
    ["Orientação da página", "Configuração que define se a página fica em retrato ou paisagem."],
    ["Revisão de texto", "Conjunto de ferramentas para corrigir ortografia e gramática no documento."]
  ];
  // Internet e e-mail: [termo, definição]
  const informaticaInternet = [
    ["SMTP", "Protocolo usado para o envio de e-mails."],
    ["IMAP", "Protocolo que mantém as mensagens sincronizadas com o servidor entre dispositivos."],
    ["POP3", "Protocolo que baixa as mensagens do servidor para o dispositivo."],
    ["HTTP", "Protocolo usado para a transferência de páginas na web."],
    ["HTTPS", "Versão segura do HTTP, com criptografia dos dados transmitidos."],
    ["DNS", "Sistema que traduz nomes de domínio em endereços IP."],
    ["URL", "Endereço completo de um recurso na internet."],
    ["Domínio", "Nome que identifica um site na internet, como exemplo.com.br."],
    ["Navegador", "Programa usado para acessar páginas na internet."],
    ["Provedor", "Empresa que fornece acesso à internet."],
    ["Intranet", "Rede privada de uma organização, acessível apenas aos seus membros."],
    ["Extranet", "Rede que permite acesso controlado de parceiros externos à rede da organização."],
    ["Download", "Transferência de um arquivo da internet para o dispositivo."],
    ["Upload", "Envio de um arquivo do dispositivo para a internet."],
    ["Anexo", "Arquivo enviado junto com uma mensagem de e-mail."],
    ["Spam", "Mensagens não solicitadas enviadas em massa, geralmente propaganda."],
    ["Phishing", "Tentativa de enganar o usuário para obter senhas e dados pessoais."],
    ["Link", "Texto ou imagem clicável que leva a outra página ou recurso."],
    ["Hospedagem", "Serviço que armazena os arquivos de um site em um servidor."],
    ["Nuvem", "Armazenamento e serviços acessados pela internet, sem depender do dispositivo local."],
    ["Firewall", "Sistema que filtra o tráfego de rede conforme regras de segurança."],
    ["Antivírus", "Programa que detecta e remove softwares maliciosos."],
    ["Backup", "Cópia de segurança de arquivos para recuperação em caso de perda."],
    ["Cookie", "Pequeno dado armazenado pelo navegador para identificar sessões e preferências."],
    ["Senha forte", "Senha longa, com letras, números e símbolos, difícil de ser adivinhada."]
  ];
  // Hardware: [dispositivo, categoria, função]
  const informaticaHardware = [
    ["Teclado", "Entrada", "Digitar textos e comandos no computador."],
    ["Mouse", "Entrada", "Apontar e clicar em elementos na tela."],
    ["Monitor", "Saída", "Exibir imagens, textos e vídeos."],
    ["Impressora", "Saída", "Imprimir documentos em papel."],
    ["Scanner", "Entrada", "Digitalizar documentos e imagens para o computador."],
    ["Webcam", "Entrada", "Capturar vídeo para chamadas e gravações."],
    ["Microfone", "Entrada", "Capturar áudio para chamadas e gravações."],
    ["Caixa de som", "Saída", "Reproduzir sons e áudios."],
    ["HD (disco rígido)", "Armazenamento", "Guardar arquivos e programas de forma permanente."],
    ["SSD", "Armazenamento", "Guardar arquivos e programas com acesso rápido."],
    ["Memória RAM", "Memória", "Guardar temporariamente os dados em uso pelos programas."],
    ["Processador (CPU)", "Processamento", "Executar as instruções dos programas."],
    ["Placa-mãe", "Interligação", "Interligar todos os componentes do computador."],
    ["Placa de vídeo", "Processamento", "Processar imagens e vídeos para exibição."],
    ["Fonte de alimentação", "Energia", "Fornecer energia elétrica aos componentes."],
    ["Gabinete", "Estrutura", "Acomodar e proteger os componentes internos."],
    ["Pen drive", "Armazenamento", "Transportar arquivos entre computadores."],
    ["Roteador", "Rede", "Distribuir a conexão de internet entre dispositivos."],
    ["Modem", "Rede", "Conectar a rede local à internet."],
    ["Projetor", "Saída", "Exibir imagens em uma tela maior."],
    ["Nobreak", "Energia", "Manter o computador ligado durante quedas de energia."],
    ["Leitor de código de barras", "Entrada", "Ler códigos de produtos para registro rápido."],
    ["Joystick", "Entrada", "Controlar jogos e simuladores."],
    ["Fone de ouvido", "Saída", "Ouvir áudios de forma individual."],
    ["Touchpad", "Entrada", "Mover o cursor e clicar sem mouse externo."]
  ];
  const informaticaHardwareCategorias = ["Entrada", "Saída", "Armazenamento", "Memória", "Processamento", "Interligação", "Energia", "Estrutura", "Rede"];
  // Sistemas operacionais e nuvem: [termo, definição]
  const informaticaSistemas = [
    ["Sistema operacional", "Software que gerencia o hardware e os programas do computador."],
    ["Windows", "Sistema operacional desenvolvido pela Microsoft."],
    ["Linux", "Sistema operacional de código aberto, usado em servidores e computadores."],
    ["Kernel", "Núcleo do sistema operacional, que controla o hardware."],
    ["Driver", "Programa que permite ao sistema operacional se comunicar com um dispositivo."],
    ["Área de trabalho", "Tela inicial do sistema, onde ficam ícones e atalhos."],
    ["Pasta", "Local usado para organizar arquivos no computador."],
    ["Arquivo", "Conjunto de dados com nome e extensão, guardado em uma unidade de armazenamento."],
    ["Extensão", "Parte final do nome do arquivo que indica seu formato, como .docx ou .pdf."],
    ["Atalho", "Ícone que abre rapidamente um programa ou arquivo."],
    ["Lixeira", "Local onde ficam os arquivos excluídos antes da remoção definitiva."],
    ["Painel de Controle", "Área do Windows para ajustar configurações do sistema."],
    ["Usuário", "Conta que identifica quem está usando o computador."],
    ["Senha", "Código secreto usado para confirmar a identidade do usuário."],
    ["Permissão", "Autorização que define o que um usuário pode acessar ou alterar."],
    ["Computação em nuvem", "Serviços de armazenamento e processamento acessados pela internet."],
    ["Sincronização", "Atualização automática de arquivos entre o dispositivo e a nuvem."],
    ["Compartilhamento", "Disponibilização de um arquivo ou pasta para outros usuários."],
    ["Backup em nuvem", "Cópia de segurança de arquivos guardada em servidores na internet."],
    ["Armazenamento local", "Guarda de arquivos no próprio dispositivo, como no HD ou SSD."],
    ["Atualização", "Nova versão de um programa ou sistema, com correções e melhorias."],
    ["Licença", "Autorização de uso de um software, conforme seus termos."],
    ["Software livre", "Programa cujo código pode ser usado, estudado e modificado livremente."],
    ["Software proprietário", "Programa de uso restrito, com código fechado e licença paga."],
    ["Sistema de arquivos", "Estrutura que organiza como os arquivos são guardados e acessados."]
  ];
  const informaticaTypes = [
    {
      topic: "Atalhos de teclado", difficulty: "Básica",
      build(variant) {
        const [shortcut, func] = informaticaAtalhos[variant];
        const others = pickByOffset(informaticaAtalhos.map((item) => item[1]), variant, 3);
        const placed = placeOptions(func, others, variant);
        return {
          question: `Qual é a função do atalho "${shortcut}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `O atalho ${shortcut} serve para ${lowerFirst(func)}`
        };
      }
    },
    {
      topic: "Atalhos de teclado", difficulty: "Básica",
      build(variant) {
        const [shortcut, func] = informaticaAtalhos[variant];
        const others = pickByOffset(informaticaAtalhos.map((item) => item[0]), variant, 3);
        const placed = placeOptions(shortcut, others, variant);
        return {
          question: `Qual atalho executa a ação: "${func}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `O atalho ${shortcut} serve para ${lowerFirst(func)}`
        };
      }
    },
    {
      topic: "Segurança da informação", difficulty: "Intermediária",
      build(variant) {
        const [scenario, correct, note] = informaticaSeguranca[variant];
        const wrongs = [
          informaticaSegurancaErradas[variant % informaticaSegurancaErradas.length],
          informaticaSegurancaErradas[(variant + 3) % informaticaSegurancaErradas.length],
          informaticaSegurancaErradas[(variant + 5) % informaticaSegurancaErradas.length]
        ];
        const placed = placeOptions(correct, wrongs, variant);
        return {
          question: `${scenario} Qual é a conduta mais adequada?`,
          options: placed.options, answer: placed.answer,
          explanation: note
        };
      }
    },
    {
      topic: "Segurança da informação", difficulty: "Intermediária",
      build(variant) {
        const [scenario, correct, note] = informaticaSeguranca[variant];
        const wrong = informaticaSegurancaErradas[variant % informaticaSegurancaErradas.length];
        const others = pickByOffset(informaticaSeguranca.map((item) => item[1]), variant, 3);
        const placed = placeOptions(correct, others, variant);
        return {
          question: `Na situação: "${scenario}" — um colega orientou: "${wrong}" Essa orientação está errada. Qual é a conduta correta?`,
          options: placed.options, answer: placed.answer,
          explanation: note
        };
      }
    },
    {
      topic: "Planilhas e editores de texto", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = informaticaPlanilhas[variant];
        const others = pickByOffset(informaticaPlanilhas.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que faz "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Planilhas e editores de texto", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = informaticaPlanilhas[variant];
        const others = pickByOffset(informaticaPlanilhas.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Internet e e-mail", difficulty: "Básica",
      build(variant) {
        const [term, definition] = informaticaInternet[variant];
        const others = pickByOffset(informaticaInternet.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Internet e e-mail", difficulty: "Básica",
      build(variant) {
        const [term, definition] = informaticaInternet[variant];
        const others = pickByOffset(informaticaInternet.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Hardware", difficulty: "Básica",
      build(variant) {
        const [device, category, func] = informaticaHardware[variant];
        const base = informaticaHardwareCategorias.indexOf(category);
        const others = [1, 2, 3].map((step) => informaticaHardwareCategorias[(base + step * 2) % informaticaHardwareCategorias.length]);
        const placed = placeOptions(category, others, variant);
        return {
          question: `O dispositivo "${device}" é classificado como dispositivo de:`,
          options: placed.options, answer: placed.answer,
          explanation: `"${device}" é um dispositivo de ${category.toLocaleLowerCase("pt-BR")}: ${lowerFirst(func)}`
        };
      }
    },
    {
      topic: "Hardware", difficulty: "Básica",
      build(variant) {
        const [device, category, func] = informaticaHardware[variant];
        const others = pickByOffset(informaticaHardware.map((item) => item[2]), variant, 3);
        const placed = placeOptions(func, others, variant);
        return {
          question: `Qual é a função do dispositivo "${device}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${device}" é um dispositivo de ${category.toLocaleLowerCase("pt-BR")}: ${lowerFirst(func)}`
        };
      }
    },
    {
      topic: "Sistemas operacionais e nuvem", difficulty: "Básica",
      build(variant) {
        const [term, definition] = informaticaSistemas[variant];
        const others = pickByOffset(informaticaSistemas.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Sistemas operacionais e nuvem", difficulty: "Básica",
      build(variant) {
        const [term, definition] = informaticaSistemas[variant];
        const others = pickByOffset(informaticaSistemas.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    }
  ];
  // ---- fim: Informática (Fase 36) ----

  // ---- Administração Pública (Fase 36): 6 bancos de 25 itens ----
  // Princípios (LIMPE): [situação, princípio afrontado]
  const admPrincipios = [
    ["Um gestor cria uma taxa sem que nenhuma lei preveja essa cobrança.", "Legalidade"],
    ["Um servidor exige um documento que não está previsto em nenhuma norma.", "Legalidade"],
    ["O órgão concede um benefício sem base legal para isso.", "Legalidade"],
    ["O prefeito edita um decreto que contraria o que diz a lei.", "Legalidade"],
    ["Um setor cobra um valor dos cidadãos sem previsão legal.", "Legalidade"],
    ["Um gestor determina que os pedidos de pessoas conhecidas sejam analisados antes dos demais.", "Impessoalidade"],
    ["Um edital traz uma exigência feita sob medida para favorecer um candidato específico.", "Impessoalidade"],
    ["Um servidor atende melhor os cidadãos que são seus amigos.", "Impessoalidade"],
    ["A publicidade oficial destaca o nome do gestor em vez do órgão.", "Impessoalidade"],
    ["Uma contratação é feita sem concurso para favorecer um parente.", "Impessoalidade"],
    ["Um servidor usa o veículo oficial para resolver assuntos particulares.", "Moralidade"],
    ["Um gestor desvia verba pública para uma obra em sua propriedade.", "Moralidade"],
    ["Um servidor recebe um presente de um fornecedor para agilizar um processo.", "Moralidade"],
    ["Um servidor usa uma informação privilegiada para obter vantagem pessoal.", "Moralidade"],
    ["Um servidor omite um erro para proteger um colega.", "Moralidade"],
    ["Um edital é afixado apenas no mural interno, sem divulgação oficial.", "Publicidade"],
    ["Atos administrativos são mantidos em sigilo sem motivo legal.", "Publicidade"],
    ["O resultado de um concurso não é divulgado publicamente.", "Publicidade"],
    ["Um contrato é assinado sem a publicação exigida.", "Publicidade"],
    ["Uma decisão que afeta os cidadãos não é comunicada a ninguém.", "Publicidade"],
    ["Um setor gasta o dobro do tempo necessário para o mesmo serviço.", "Eficiência"],
    ["Um processo fica parado por falta de organização do setor.", "Eficiência"],
    ["O órgão compra material mais caro sem nenhuma justificativa.", "Eficiência"],
    ["O trabalho precisa ser refeito por falta de conferência.", "Eficiência"],
    ["A fila de atendimento não tem triagem e a espera é excessiva.", "Eficiência"]
  ];
  const admPrincipiosDefinicoes = {
    "Legalidade": "a Administração só pode fazer o que a lei permite",
    "Impessoalidade": "a atuação não deve favorecer nem prejudicar pessoas",
    "Moralidade": "a atuação deve seguir a ética e a honestidade",
    "Publicidade": "os atos devem ser divulgados, com transparência",
    "Eficiência": "os recursos devem ser usados com o melhor resultado possível"
  };
  const admPrincipiosLista = ["Legalidade", "Impessoalidade", "Moralidade", "Publicidade", "Eficiência"];
  // Licitações e contratos: [termo, definição]
  const admLicitacoes = [
    ["Licitação", "Procedimento para a Administração escolher a proposta mais vantajosa para contratar."],
    ["Pregão", "Modalidade de licitação usada para bens e serviços comuns, com lances."],
    ["Concorrência", "Modalidade de licitação para contratações de maior valor e complexidade."],
    ["Concurso", "Modalidade de licitação para escolher trabalho técnico, científico ou artístico."],
    ["Leilão", "Modalidade de licitação para vender bens da Administração."],
    ["Diálogo competitivo", "Modalidade em que a Administração dialoga com licitantes para desenvolver a melhor solução."],
    ["Dispensa de licitação", "Situação em que a lei permite contratar sem licitação, embora ela fosse possível."],
    ["Inexigibilidade", "Situação em que a licitação é inviável, como na contratação de profissional de notória especialização."],
    ["Edital", "Documento que publica as regras de uma licitação."],
    ["Contrato administrativo", "Acordo entre a Administração e um particular, com cláusulas de interesse público."],
    ["Termo de referência", "Documento que descreve o objeto a ser contratado e suas condições."],
    ["Habilitação", "Etapa que verifica se o licitante cumpre os requisitos para contratar."],
    ["Julgamento", "Etapa em que as propostas são avaliadas conforme o critério do edital."],
    ["Homologação", "Ato que confirma o resultado da licitação."],
    ["Adjudicação", "Ato que atribui o objeto da licitação ao vencedor."],
    ["Menor preço", "Critério de julgamento que escolhe a proposta de menor valor."],
    ["Maior desconto", "Critério de julgamento que escolhe a proposta com o maior desconto oferecido."],
    ["Técnica e preço", "Critério de julgamento que combina qualidade técnica e valor da proposta."],
    ["Ata de registro de preços", "Documento que registra preços de fornecedores para futuras contratações."],
    ["Aditivo contratual", "Alteração formal de um contrato em vigor, dentro dos limites legais."],
    ["Fiscalização do contrato", "Acompanhamento da execução do contrato por um servidor designado."],
    ["Sanção administrativa", "Penalidade aplicada ao contratado que descumpre o contrato."],
    ["Garantia contratual", "Valor ou seguro exigido para assegurar o cumprimento do contrato."],
    ["Rescisão", "Encerramento antecipado de um contrato, por motivo legal ou descumprimento."],
    ["Prorrogação", "Extensão do prazo de um contrato, quando a lei permite."]
  ];
  // Atos administrativos: [termo, definição]
  const admAtos = [
    ["Ato administrativo", "Manifestação da Administração que produz efeitos jurídicos."],
    ["Competência", "Elemento do ato: quem pode praticá-lo, conforme a lei."],
    ["Finalidade", "Elemento do ato: o objetivo de interesse público a ser alcançado."],
    ["Forma", "Elemento do ato: o modo como ele deve ser praticado, em regra por escrito."],
    ["Motivo", "Elemento do ato: os fatos e fundamentos que justificam sua prática."],
    ["Objeto", "Elemento do ato: o conteúdo, o efeito que ele produz."],
    ["Presunção de legitimidade", "Atributo do ato: presume-se que ele está conforme a lei até prova em contrário."],
    ["Imperatividade", "Atributo do ato: impõe obrigações aos administrados, mesmo sem sua concordância."],
    ["Autoexecutoriedade", "Atributo do ato: a Administração pode executá-lo sem recorrer ao Judiciário."],
    ["Tipicidade", "Atributo do ato: cada ato deve corresponder a uma figura prevista em lei."],
    ["Anulação", "Desfazimento de um ato ilegal, com efeitos retroativos."],
    ["Revogação", "Desfazimento de um ato legal por conveniência e oportunidade, sem retroagir."],
    ["Convalidação", "Correção de um ato com vício sanável, mantendo seus efeitos."],
    ["Discricionariedade", "Margem de escolha da Administração dentro dos limites da lei."],
    ["Vinculação", "Situação em que a lei não deixa margem de escolha ao administrador."],
    ["Poder de polícia", "Poder de limitar direitos individuais em favor do interesse coletivo."],
    ["Poder hierárquico", "Poder de ordenar, fiscalizar e rever atos de subordinados."],
    ["Poder disciplinar", "Poder de apurar e punir faltas de servidores."],
    ["Poder regulamentar", "Poder de editar normas para executar a lei."],
    ["Abuso de poder", "Uso do poder além dos limites legais."],
    ["Desvio de finalidade", "Uso do poder para fim diferente do previsto em lei."],
    ["Excesso de poder", "Atuação além da competência do agente."],
    ["Mérito administrativo", "Aspecto do ato sujeito à conveniência e oportunidade da Administração."],
    ["Motivação", "Exposição dos motivos que fundamentam o ato administrativo."],
    ["Eficácia", "Capacidade do ato de produzir seus efeitos jurídicos."]
  ];
  // Controle e ética: [termo, definição]
  const admControle = [
    ["Controle interno", "Fiscalização exercida pela própria Administração sobre seus atos."],
    ["Controle externo", "Fiscalização exercida pelo Poder Legislativo, com auxílio dos Tribunais de Contas."],
    ["Tribunal de Contas", "Órgão que auxilia o Legislativo no controle das contas públicas."],
    ["Ministério Público", "Instituição que defende a ordem jurídica e os interesses sociais."],
    ["Ouvidoria", "Canal que recebe manifestações, reclamações e sugestões dos cidadãos."],
    ["Corregedoria", "Unidade que apura infrações e promove a correição de servidores."],
    ["Transparência", "Divulgação clara e acessível das informações e atos da Administração."],
    ["Improbidade administrativa", "Conduta de agente público que viola os deveres de honestidade e legalidade."],
    ["Enriquecimento ilícito", "Aumento de patrimônio incompatível com a renda, por ato ímprobo."],
    ["Dano ao erário", "Prejuízo causado ao patrimônio público."],
    ["Conflito de interesses", "Situação em que o interesse pessoal pode influenciar a decisão do agente."],
    ["Nepotismo", "Favorecimento de parentes em nomeações para cargos públicos."],
    ["Código de ética", "Conjunto de normas de conduta para os servidores de um órgão."],
    ["Comissão de ética", "Grupo que orienta e apura condutas éticas dos servidores."],
    ["Probidade", "Honestidade e retidão exigidas na conduta do agente público."],
    ["Assédio moral", "Conduta repetida que humilha ou constrange o servidor no trabalho."],
    ["Denúncia", "Comunicação formal de uma irregularidade às autoridades."],
    ["Auditoria", "Exame sistemático de contas, processos e controles de um órgão."],
    ["Prestação de contas", "Demonstração de como os recursos públicos foram utilizados."],
    ["Lei de Acesso à Informação", "Lei que garante a qualquer pessoa o acesso a informações públicas."],
    ["Controle social", "Participação dos cidadãos na fiscalização da Administração."],
    ["Accountability", "Dever de prestar contas e responder pelos atos praticados."],
    ["Dados abertos", "Informações públicas disponibilizadas em formato reutilizável."],
    ["Participação social", "Envolvimento dos cidadãos nas decisões e na gestão pública."],
    ["Proteção ao denunciante", "Garantia de que quem denuncia irregularidades não sofrerá retaliação."]
  ];
  // Organização administrativa: [termo, definição]
  const admOrganizacao = [
    ["Administração direta", "Conjunto de órgãos dos Poderes, sem personalidade jurídica própria."],
    ["Administração indireta", "Conjunto de entidades com personalidade jurídica própria, criadas por lei."],
    ["Autarquia", "Entidade da administração indireta que executa serviço público típico."],
    ["Fundação pública", "Entidade criada por lei para fins de interesse público, sem fins lucrativos."],
    ["Empresa pública", "Entidade com capital totalmente público, criada por lei."],
    ["Sociedade de economia mista", "Entidade com capital público e privado, criada por lei."],
    ["Órgão", "Unidade da Administração sem personalidade jurídica, como uma secretaria."],
    ["Entidade", "Pessoa jurídica da administração indireta, como uma autarquia."],
    ["Desconcentração", "Distribuição de competências dentro da mesma pessoa jurídica."],
    ["Descentralização", "Transferência de competências para outra pessoa jurídica."],
    ["Centralização", "Concentração de competências em um único órgão ou ente."],
    ["Hierarquia", "Relação de subordinação entre órgãos e autoridades."],
    ["Competência administrativa", "Atribuição legal de um órgão ou agente para praticar atos."],
    ["Delegação", "Transferência temporária de uma atribuição a outro agente."],
    ["Avocação", "Chamamento de uma atribuição pelo superior hierárquico."],
    ["Ministério", "Órgão da administração direta federal chefiado por um ministro."],
    ["Secretaria", "Órgão da administração direta estadual ou municipal."],
    ["Agência reguladora", "Autarquia que regula e fiscaliza um setor, como energia e telecomunicações."],
    ["Consórcio público", "Associação entre entes federativos para gerir serviços em conjunto."],
    ["Organização social", "Entidade privada sem fins lucrativos que executa serviços públicos por contrato."],
    ["Ente federativo", "Cada unidade da federação: União, estados, Distrito Federal e municípios."],
    ["Município", "Ente federativo local, governado por prefeito e câmara de vereadores."],
    ["Estado", "Ente federativo regional, governado por governador e assembleia legislativa."],
    ["União", "Ente federativo nacional, que reúne os demais entes."],
    ["Distrito Federal", "Ente federativo com competências de estado e de município."]
  ];
  // Servidores públicos: [termo, definição]
  const admServidores = [
    ["Cargo público", "Conjunto de atribuições e responsabilidades previsto em lei."],
    ["Emprego público", "Vínculo de trabalho regido pela CLT na Administração."],
    ["Função pública", "Atribuição exercida temporariamente, sem cargo efetivo."],
    ["Concurso público", "Seleção por provas para ingresso em cargo ou emprego público."],
    ["Estabilidade", "Garantia do servidor efetivo após três anos de efetivo exercício e aprovação no estágio probatório."],
    ["Estágio probatório", "Período de avaliação do servidor recém-nomeado."],
    ["Vitaliciedade", "Garantia de permanência no cargo, prevista para algumas carreiras."],
    ["Remuneração", "Valor total pago ao servidor, incluindo vencimento e vantagens."],
    ["Vencimento", "Retribuição básica do cargo, sem vantagens."],
    ["Subsídio", "Pagamento em parcela única, sem adicionais, para certas carreiras."],
    ["Gratificação", "Vantagem paga por condições especiais de trabalho."],
    ["Licença", "Afastamento temporário autorizado, como a licença para tratamento de saúde."],
    ["Férias", "Descanso anual remunerado do servidor."],
    ["Aposentadoria", "Passagem do servidor para a inatividade, com proventos."],
    ["Exoneração", "Dispensa do servidor a pedido ou de ofício, sem caráter punitivo."],
    ["Demissão", "Desligamento do servidor como penalidade."],
    ["Disponibilidade", "Situação do servidor estável cujo cargo foi extinto, aguardando aproveitamento."],
    ["Readaptação", "Ajuste das atribuições do servidor por limitação de saúde."],
    ["Reversão", "Retorno do servidor aposentado à atividade."],
    ["Reintegração", "Retorno do servidor demitido ilegalmente ao cargo."],
    ["Acumulação de cargos", "Exercício de mais de um cargo público, permitido apenas nos casos da Constituição."],
    ["Teto constitucional", "Limite máximo da remuneração no serviço público."],
    ["Regime jurídico único", "Conjunto de normas que rege os servidores de cada ente federativo."],
    ["Aproveitamento", "Retorno do servidor em disponibilidade a um cargo equivalente."],
    ["Recondução", "Retorno do servidor estável ao cargo anterior, após reprovação no estágio de outro cargo."]
  ];
  const admTypes = [
    {
      topic: "Princípios da Administração Pública", difficulty: "Intermediária",
      build(variant) {
        const [situation, principle] = admPrincipios[variant];
        const others = admPrincipiosLista.filter((item) => item !== principle);
        const start = variant % others.length;
        const rotated = [...others.slice(start), ...others.slice(0, start)].slice(0, 3);
        const placed = placeOptions(principle, rotated, variant);
        return {
          question: `A situação abaixo afronta principalmente qual princípio da Administração Pública? "${situation}"`,
          options: placed.options, answer: placed.answer,
          explanation: `"${principle}": ${admPrincipiosDefinicoes[principle]}.`
        };
      }
    },
    {
      topic: "Princípios da Administração Pública", difficulty: "Intermediária",
      build(variant) {
        const [situation, principle] = admPrincipios[variant];
        // As distratoras são os outros princípios (um de cada), não
        // situações: pegar itens do banco repetiria o mesmo princípio
        // três vezes, porque as situações de um princípio são vizinhas.
        const otherPrinciples = admPrincipiosLista.filter((item) => item !== principle);
        const start = variant % otherPrinciples.length;
        const rotated = [...otherPrinciples.slice(start), ...otherPrinciples.slice(0, start)].slice(0, 3);
        const others = rotated.map((item) => `${item}: ${admPrincipiosDefinicoes[item]}`);
        const placed = placeOptions(`${principle}: ${admPrincipiosDefinicoes[principle]}`, others, variant);
        return {
          question: `Na situação "${situation}", qual princípio foi afrontado e por quê?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${principle}": ${admPrincipiosDefinicoes[principle]}.`
        };
      }
    },
    {
      topic: "Licitações e contratos", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admLicitacoes[variant];
        const others = pickByOffset(admLicitacoes.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Licitações e contratos", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admLicitacoes[variant];
        const others = pickByOffset(admLicitacoes.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Atos administrativos", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admAtos[variant];
        const others = pickByOffset(admAtos.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Atos administrativos", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admAtos[variant];
        const others = pickByOffset(admAtos.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Controle e ética", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admControle[variant];
        const others = pickByOffset(admControle.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Controle e ética", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admControle[variant];
        const others = pickByOffset(admControle.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Organização administrativa", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admOrganizacao[variant];
        const others = pickByOffset(admOrganizacao.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Organização administrativa", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admOrganizacao[variant];
        const others = pickByOffset(admOrganizacao.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Servidores públicos", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admServidores[variant];
        const others = pickByOffset(admServidores.map((item) => item[1]), variant, 3);
        const placed = placeOptions(definition, others, variant);
        return {
          question: `O que é "${term}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    },
    {
      topic: "Servidores públicos", difficulty: "Intermediária",
      build(variant) {
        const [term, definition] = admServidores[variant];
        const others = pickByOffset(admServidores.map((item) => item[0]), variant, 3);
        const placed = placeOptions(term, others, variant);
        return {
          question: `Qual termo corresponde à descrição: "${definition}"?`,
          options: placed.options, answer: placed.answer,
          explanation: `"${term}": ${lowerFirst(definition)}`
        };
      }
    }
  ];
  // ---- fim: Administração Pública (Fase 36) ----

  // Motor da Fase 36: 12 tipos × 25 variantes por matéria = 300 questões
  // novas por matéria (900 no total). O `variant` é o índice do item no
  // banco (0 a 24); cada tipo usa o mesmo `variant` para o item direto e
  // para o reverso, então cada questão é única e a resposta certa é
  // sempre derivada dos dados do banco.
  const newSubjectTypes = {
    "Português": portuguesTypes,
    "Informática": informaticaTypes,
    "Administração Pública": admTypes
  };
  for (const [subject, types] of Object.entries(newSubjectTypes)) {
    for (let typeIndex = 0; typeIndex < types.length; typeIndex += 1) {
      const type = types[typeIndex];
      for (let variant = 0; variant < 25; variant += 1) {
        const built = type.build(variant);
        questions.push({
          subject,
          question: built.question,
          options: built.options,
          answer: built.answer,
          explanation: built.explanation,
          difficulty: type.difficulty,
          topic: type.topic,
          sourceKey: "practice"
        });
      }
    }
  }

  // Matérias distintas do banco, sem diferenciar maiúsculas/minúsculas,
  // em ordem alfabética (a mesma ordem de studySubjects() em app.js).
  // Fase 35: o sorteio sem filtro usa esta lista para dar a mesma chance
  // a cada matéria, em vez de sortear no banco inteiro (onde Raciocínio
  // Lógico e Matemática somavam 50% dos sorteios).
  const allSubjects = [...new Set(questions.map((item) => item.subject.toLocaleUpperCase("pt-BR")))]
    .sort((first, second) => first.localeCompare(second, "pt-BR"));

  function nextQuestion(cursor, subjectFilter = "") {
    const normalizedSubject = typeof subjectFilter === "string"
      ? subjectFilter.trim().toLocaleUpperCase("pt-BR")
      : "";
    const safeCursor = Number.isSafeInteger(cursor) && cursor >= 0 ? cursor : 0;
    let pool;
    let poolCursor = safeCursor;
    if (normalizedSubject) {
      // Com filtro, nada muda: o pool é só aquela matéria (100%).
      pool = questions.filter((item) => item.subject.toLocaleUpperCase("pt-BR") === normalizedSubject);
    } else {
      // Sem filtro, primeiro escolhe a matéria com chance igual (rodízio
      // pelo cursor: 9 cursores seguidos cobrem as 9 matérias), depois
      // sorteia a questão dentro daquela matéria.
      const subject = allSubjects[safeCursor % allSubjects.length];
      pool = questions.filter((item) => item.subject.toLocaleUpperCase("pt-BR") === subject);
      // O hash dentro da matéria usa a visita nº N a ela (a cada 9
      // cursores ela volta), não o cursor global: com o cursor global,
      // Informática (9 questões) cairia sempre na mesma questão, porque
      // 9 × 7919 é múltiplo de 9. Com a visita, o passo 7919 é coprimo
      // com o tamanho de todos os pools, então cada matéria percorre
      // todas as suas questões sem repetir antes de fechar o ciclo.
      poolCursor = Math.floor(safeCursor / allSubjects.length);
    }
    if (pool.length === 0) throw new Error("Não há questões disponíveis para essa matéria.");

    const index = (poolCursor * 7919 + 104729) % pool.length;
    const item = pool[index];
    return {
      ...item,
      id: `admin:${questions.indexOf(item)}`,
      correctIndex: item.answer,
      reference: references[item.sourceKey],
      nextCursor: safeCursor + 1,
      // poolSize é o tamanho do pool de onde a questão saiu: com filtro,
      // o da matéria filtrada; sem filtro, o da matéria sorteada.
      poolSize: pool.length
    };
  }

  window.pernambucoQuestionBank = { questions, nextQuestion, poolSize: questions.length };
})();
