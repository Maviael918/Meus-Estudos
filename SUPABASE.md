# Supabase

O sistema de Estudos salva o progresso em `public.study_progress`. O módulo separado de Finanças pessoais usa suas próprias tabelas. Ambos usam Supabase Auth e políticas RLS por usuário.

## Configurar Estudos

1. Crie um projeto no Supabase e configure a autenticação por e-mail e senha.
2. No SQL Editor, execute [`supabase/migrations/20261130200000_create_study_progress.sql`](./supabase/migrations/20261130200000_create_study_progress.sql).
3. Depois, execute [`supabase/migrations/20261130210000_remove_city_game.sql`](./supabase/migrations/20261130210000_remove_city_game.sql). Ela remove as tabelas e funções do antigo jogo e sua economia depois de copiar os selos de estudo disponíveis.
4. Execute [`supabase/migrations/20261201220000_add_study_points_and_reminders.sql`](./supabase/migrations/20261201220000_add_study_points_and_reminders.sql) para habilitar o saldo de pontos e os lembretes.
5. Execute [`supabase/migrations/20261201230000_add_study_time_rewards.sql`](./supabase/migrations/20261201230000_add_study_time_rewards.sql) para registrar o tempo ativo e conceder pontos a cada 30 minutos.
6. Execute [`supabase/migrations/20261202230000_configure_study_reminders.sql`](./supabase/migrations/20261202230000_configure_study_reminders.sql) para permitir personalizar a mensagem e o intervalo dos lembretes.
7. Execute [`supabase/migrations/20261203090000_reset_study_reminders_on_activity.sql`](./supabase/migrations/20261203090000_reset_study_reminders_on_activity.sql) para reiniciar o prazo quando Estudos for aberto.
8. Execute [`supabase/migrations/20261203092000_manage_system_reminders.sql`](./supabase/migrations/20261203092000_manage_system_reminders.sql) para habilitar lembretes independentes em Finanças e Meu Carro e a opção de excluir os lembretes de cada sistema.
9. Em **Project Settings → API**, copie a Project URL e a chave pública **Publishable key** (ou a chave legada `anon`).
10. Preencha `url` e `anonKey` em [`supabase-config.js`](./supabase-config.js). Nunca use uma chave `service_role` no navegador.
11. Sirva os arquivos por HTTP ou HTTPS. Para testar localmente, use `python -m http.server 8000` e abra `http://localhost:8000`.

O progresso de visitantes fica no navegador. Ao entrar, ele é sincronizado com a conta se ainda não houver progresso remoto. Execute primeiro a migração de `study_progress`: ela copia os selos existentes do antigo estado do jogo antes que a migração seguinte apague os dados da cidade e da economia fictícia.

## Gamificação (Fase 2) — sem migração

Níveis, sequência de dias, missões diárias, desafio relâmpago, flashcards e comemoração de selos não precisam de migração: níveis derivam do saldo de pontos (`studyLevel`, 100 XP por nível), a sequência usa os campos existentes de `study_progress.progress.achievements`, e as missões vivem em duas chaves novas dentro desse mesmo JSONB (`missionDay` e `missionsToday`), normalizadas por `normalizeStudyProgress()` sem zerar dados antigos. Os pontos continuam vindo só das respostas (0/2/4 via `record_study_answer`) e do tempo (+15 a cada 30 min); nenhuma função nova de pontos foi criada.

## Saúde (Fase 3; chamava-se Bem-estar até a Fase 55) — somente local, sem migração

O módulo de Saúde (check-in, gatilhos, álcool, momentos íntimos, equilíbrio cortisol/dopamina, gráficos, exercícios, rotinas e revisão semanal) é **somente local e privado**: todos os registros ficam em uma única chave do navegador, `meus-estudos-bemestar-v1`, e nunca são enviados ao Supabase. Não há tabela nova, não há migração para aplicar, nada é somado a `study_progress.achievements` e nada entra na exportação de Finanças. Abrir a Saúde também não conta como atividade de estudo: o cronômetro de estudo pausa (como em Finanças e Meu Carro) e os lembretes de estudo não são reiniciados. O equilíbrio cortisol/dopamina é só um guia de acompanhamento calculado a partir dos registros — não é exame, valor de laboratório ou diagnóstico.

## Manter Finanças pessoais

Para habilitar também o módulo independente de Finanças pessoais, execute estas migrações na ordem indicada:

1. [`20261128190000_create_personal_finance.sql`](./supabase/migrations/20261128190000_create_personal_finance.sql)
2. [`20261128203000_expand_personal_finance.sql`](./supabase/migrations/20261128203000_expand_personal_finance.sql)
3. [`20261128220000_finance_recurring_idempotency.sql`](./supabase/migrations/20261128220000_finance_recurring_idempotency.sql)
4. [`20261128223000_finance_private_receipts.sql`](./supabase/migrations/20261128223000_finance_private_receipts.sql)
5. [`20261128230000_finance_income_nature.sql`](./supabase/migrations/20261128230000_finance_income_nature.sql)
6. [`20261128233000_finance_atomic_debt_payments.sql`](./supabase/migrations/20261128233000_finance_atomic_debt_payments.sql)
7. [`20261128240000_finance_ai_usage.sql`](./supabase/migrations/20261128240000_finance_ai_usage.sql)
8. [`20261130220000_create_vehicle_management.sql`](./supabase/migrations/20261130220000_create_vehicle_management.sql) para o sistema Meu Carro.
9. [`20261130230000_add_vehicle_budgets_and_categories.sql`](./supabase/migrations/20261130230000_add_vehicle_budgets_and_categories.sql) para cotas mensais e categorias personalizadas de gastos do veículo.
10. [`20261130240000_enable_realtime_sync.sql`](./supabase/migrations/20261130240000_enable_realtime_sync.sql) para ativar sincronização em tempo real. Execute somente depois das migrações de Estudos, Finanças e Meu Carro.
11. [`20261203100000_delete_vehicle_records.sql`](./supabase/migrations/20261203100000_delete_vehicle_records.sql) para permitir excluir registros do veículo e remover com segurança o lançamento financeiro vinculado.
12. [`20261203102000_optional_vehicle_record_description.sql`](./supabase/migrations/20261203102000_optional_vehicle_record_description.sql) para permitir salvar registros do veículo sem descrição.
13. [`20261203103000_vehicle_record_soft_delete.sql`](./supabase/migrations/20261203103000_vehicle_record_soft_delete.sql) para propagar exclusões do histórico pelo Realtime e impedir que dispositivos offline restaurem registros excluídos.
14. [`20261203120000_multiple_notification_reminder_rules.sql`](./supabase/migrations/20261203120000_multiple_notification_reminder_rules.sql) para criar regras múltiplas de notificação, importar as configurações antigas de Finanças/Meu Carro e habilitar condições por vencimento.
15. [`20261206010000_finance_entry_source_idempotency.sql`](./supabase/migrations/20261206010000_finance_entry_source_idempotency.sql) para dar origem idempotente aos lançamentos de Finanças (`source_system`, `source_record_id`, `idempotency_key` gerada como `sistema:id-do-registro`, índice único parcial por usuário e RPC `sync_finance_entry_from_source`). **Ainda NÃO aplicada na nuvem (Fase 1):** o app funciona sem ela — `syncFinanceEntryFromSource` em `app.js` garante a idempotência localmente e por `vehicle_records.finance_transaction_id`, e o insert tenta de novo sem as colunas `source_*` quando elas ainda não existem. Depois de aplicar a migração, inclua `source_system`, `source_record_id` e `idempotency_key` no `select` de `finance_transactions` em [`supabase-client.js`](./supabase-client.js) para que as linhas carregadas da nuvem já tragam o vínculo de origem.
16. [`20261207080000_create_app_activity_heartbeat.sql`](./supabase/migrations/20261207080000_create_app_activity_heartbeat.sql) para o toque no Telegram depois de mais de 2h sem abrir o sistema (Fase 8): cria a tabela `app_activity_heartbeats` (só `owner_id` e `last_opened_at`, nenhum dado de estudo, finanças ou Saúde) e a RPC `record_app_activity()`, que o app chama ao abrir e no máximo a cada 15 minutos com o app aberto. **Ainda NÃO aplicada na nuvem (Fase 8):** sem ela o app funciona normalmente — o registro fica só no navegador — mas o verificador do toque (`telegram-nudge.py`) informa que não há dados e não envia nada.

Se o app ainda informar que a tabela de regras não foi encontrada após executar a migração 14, confirme que o SQL Editor está conectado ao mesmo projeto configurado em `supabase-config.js`. Verifique a tabela e atualize o cache da API no SQL Editor:

```sql
select to_regclass('public.notification_reminder_rules');
notify pgrst, 'reload schema';
```

O primeiro comando deve retornar `notification_reminder_rules`. Depois, recarregue o app e entre novamente na conta.

A análise financeira com IA é opcional. Para habilitá-la, implante a Edge Function `finance-assistant` e configure `OPENAI_API_KEY` como segredo no Supabase. Nunca inclua essa chave no frontend.

## Sincronização, instalação e notificações

Com o usuário conectado e as tabelas publicadas pelo Realtime, alterações de estudos, finanças e veículo são atualizadas nos outros dispositivos conectados. O app precisa estar servido por HTTPS (ou por `localhost` durante o desenvolvimento).

No PC, use **Instalar app** no cabeçalho ou o menu de instalação do Chrome/Edge. No iPhone, abra o endereço no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

### Ativar lembretes de estudo mesmo com o app fechado

Os acertos valem 2 pontos em Informática e nas demais matérias, e 4 pontos em Matemática e Português. O cronômetro conta enquanto a área de Estudos está aberta e visível; ao ocultar ou fechar a tela, ele pausa. Cada 30 minutos ativos concedem 15 pontos. O Selo de ouro é liberado com 1.000 pontos. O lembrete especial de Estudos continua configurável em **Estudos → Configurar notificações** e pode descontar até 4 pontos se não houver retorno durante os 30 minutos após o aviso. Além dele, a Central permite até quatro regras adicionais em Estudos e até cinco em Finanças e Meu Carro. Cada regra pode avisar uma vez após 1 a 24 horas sem abrir o sistema; abrir o sistema reinicia o prazo. Em Finanças, também é possível configurar aviso para vencimentos de contas ou parcelas; em Meu Carro, para manutenção ou seguro pendentes. Regras por vencimento permitem escolher de 0 a 30 dias de antecedência e avisam uma vez por item. As configurações ficam na conta e sincronizam entre dispositivos.

O Web Push exige uma chave VAPID, uma tarefa agendada no Supabase e permissão do navegador:

1. Confira que `studyPushPublicKey` em [`supabase-config.js`](./supabase-config.js) corresponde à chave VAPID pública configurada no Supabase. Se precisar gerar outro par, use `npx web-push generate-vapid-keys`; mantenha a chave privada somente nos segredos do Supabase.
2. Implante a função e configure as chaves no projeto:

   ```powershell
   supabase secrets set STUDY_VAPID_PUBLIC_KEY=<chave-publica> STUDY_VAPID_PRIVATE_KEY=<chave-privada> STUDY_VAPID_SUBJECT=mailto:seu-email@exemplo.com --project-ref <project-ref>
   supabase functions deploy study-notifications --project-ref <project-ref> --no-verify-jwt
   ```

3. No painel do Supabase, habilite as extensões `pg_cron`, `pg_net` e `vault`. No SQL Editor, guarde a URL da função e a chave **Secret API key** (`sb_secret_...`) no Vault, nunca no frontend. A função trata a autenticação e autorização dentro do código; por isso, mantenha **Verify JWT with legacy secret** desativado. O parâmetro `--no-verify-jwt` também é necessário na implantação pela CLI para permitir o preflight CORS do botão de teste.

   ```sql
   select vault.create_secret(
     'https://<project-ref>.supabase.co/functions/v1/study-notifications',
     'study_notifications_url'
   );
   select vault.create_secret('<sb_secret-key>', 'study_notifications_sb_secret');
   ```

4. Agende a verificação de prazos a cada minuto:

   ```sql
   select cron.schedule(
     'study-push-every-minute',
     '* * * * *',
     $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'study_notifications_url'),
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'study_notifications_sb_secret')
       ),
       body := '{}'::jsonb
     );
     $$
   );
   ```

Depois disso, entre na conta pelo app e ative os lembretes desejados na **Central de Sistemas**. Configure a mensagem e a condição de cada regra; o prazo de inatividade começa quando a regra é salva ou quando o sistema é aberto. Em **Estudos**, use o botão **Testar notificação** (visível ao lado das opções de lembrete) para validar a permissão, a inscrição do dispositivo e o envio push sem aguardar o intervalo. Reimplante `study-notifications` após atualizar o código do projeto. Se já existir uma tarefa com o mesmo nome no projeto, remova-a com `select cron.unschedule('study-push-every-minute');` antes de criá-la novamente. No iPhone, é necessário adicionar o app à Tela de Início pelo Safari para permitir notificações push.

As regras de vencimento e de inatividade usam o agendamento push descrito acima e podem disparar mesmo com o app fechado.

## Migrações antigas

As migrações antigas permanecem no repositório para preservar o histórico de bancos já configurados. Em bancos existentes, aplique as migrações de Estudos na ordem acima: a primeira preserva os selos de estudo; a seguinte remove nomes, saldo, banco e demais dados do jogo da cidade. O módulo independente de Finanças pessoais não é afetado.
