# Finanças pessoais

O módulo de Finanças pessoais é independente do sistema de Estudos. Ele ajuda a registrar contas, receitas, despesas, transferências, dívidas, parcelas, orçamentos e metas. Os valores pertencem aos registros pessoais do usuário e não afetam as conquistas de estudo.

Sem login, os dados ficam no armazenamento local do navegador. Com uma conta Supabase e as migrações de Finanças publicadas, os registros são sincronizados por usuário, protegidos por Row Level Security.

As migrações e a configuração opcional da análise por IA estão descritas em [SUPABASE.md](./SUPABASE.md).

## Banco central MVLsystem (Fase 47)

As Finanças são o banco central do sistema: o gasto do carro/gasolina e dos
outros módulos cai aqui pelo caminho idempotente de sempre e é calculado aqui,
sem duplicar lançamento. No Dashboard há o cartão com a logomarca MVLsystem
(`mvlsystem-logo.svg`, criada nesta fase em azul-marinho/dourado), o resumo de
gastos pagos por origem e três botões grandes:

- **Gasto rápido**: valores fixos de R$ 20, R$ 50 e R$ 100 ou valor digitado
  (aceita vírgula), escolhendo cota ou categoria e a conta; lança despesa paga
  de hoje, sem duplicar em toque duplo ou nova tentativa.
- **Gerar PDF**: relatório do mês selecionado gerado no navegador (sem
  biblioteca nem CDN), com a marca MVLsystem no cabeçalho, resumo
  (entradas/saídas/saldo), gastos por categoria e por origem, cotas e
  lançamentos do período. No iPhone abre o compartilhar (salvar em Arquivos,
  enviar) quando disponível; senão baixa o arquivo.
- **Cotas**: limite mensal por tipo de gasto (ex.: Lazer, Gasolina, Mercado),
  com gastou/falta/barra de progresso e aviso a partir de 80% e ao estourar,
  sem bloquear lançamento. As cotas são os orçamentos mensais que já existiam
  (`finance_budgets` sincronizado; visitante guarda localmente) — nenhuma
  migração nova, orçamento antigo vira cota, excluir a cota não apaga
  lançamento. O vínculo é a categoria do lançamento; a cota Gasolina/Carro
  também conta o abastecimento que vem do Meu Carro. Bem-estar (local/privado)
  não entra nas Finanças nem no PDF.
