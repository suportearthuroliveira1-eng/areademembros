# CONTEXTO · Área de Membros SDM

Documento vivo. Atualize sempre que uma decisão, estrutura ou pendência mudar.
Fonte do pedido: PDF "Área de Membros SDM · Design, Fluxos e Prompt" (seção 10, 5 fases).

## Estado atual

As 5 fases do prompt estão implementadas e testadas no navegador (360, 390 e 1280 px):

1. Base, banco, design system, login só com e-mail, PWA.
2. Área da aluna: Início, Aulas, Módulo, Aula (player), Tarefas, Perfil, Busca, Avisos, Mural, Instalar, onboarding.
3. Admin: Visão geral, Alunas, Ficha, Conteúdo, Tarefas (fila de revisão), Marcos, Avisos, Automações, Produtos e acessos, Equipe, Configurações.
4. Webhooks (Hubla, Lastlink, Hotmart), e-mails, automações, avisos agendados, cron diário.
5. Marcos, sequência semanal, certificado em PDF com página de validação, mural, card de story, relatórios da visão geral.

Critérios de aceite conferidos em 04/12/2026:

| Critério | Resultado |
| --- | --- |
| E-mail digitado → vídeo tocando em 1 tela e 1 toque | ok, cerca de 0,6 s no ambiente local |
| 360 px sem rolagem lateral | ok em todas as telas da aluna e do admin |
| Lighthouse mobile 90+ | entrar 100/100, início 100/96, aula 93/100, aulas 92/100, tarefas 100/96, perfil 100/100 (performance/acessibilidade) |
| Criar aluna no admin e ela entrar em menos de 1 min | ok |
| Criar módulo + aula + botão + tarefa sem código | ok |
| Webhook de teste de cada plataforma libera e pausa | ok com payloads montados à mão (ver Pendências) |

## Como rodar

```bash
cp .env.example .env.local   # preencha DATABASE_URL e SESSION_SECRET
npm install
npm run db:migrate           # aplica supabase/migrations
npm run db:seed              # conteúdo de exemplo (use -- --forcar pra zerar e recriar)
npm run dev
```

Contas do seed: `dono@sdm.test` (senha da equipe `sdm-admin-123`), `ana@sdm.test` (nova),
`bia@sdm.test` (no meio do módulo 2), `carla@sdm.test` (trilha Pago, parada há 16 dias, tarefa esperando revisão).

Outros comandos: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run db:generate` (gera migração depois de mexer em `src/db/schema.ts`).

Guia de estilo: `/styleguide`.

## Stack e decisões técnicas

- **Next.js 16 (App Router, Turbopack), TypeScript, Tailwind v4.** `cacheComponents` desligado: tudo é dinâmico por aluna, então o modelo clássico é mais simples. `src/proxy.ts` faz o papel do antigo middleware (cookie do aparelho e renovação da sessão).
- **Banco: Postgres (Supabase) via Drizzle + postgres.js**, só no servidor. RLS ligado nas 30 tabelas e nenhuma policy: o navegador nunca fala com o banco, e a chave anônima do Supabase não lê nada. Migrações em `supabase/migrations`.
- **Sessão própria** (não usa Supabase Auth): cookie httpOnly de 90 dias renovado a cada visita, no máximo 3 sessões por aluna (a quarta derruba a mais antiga), 10 tentativas por hora por aparelho.
- **Login só com e-mail**, sem senha e sem código, como pede o PDF. A equipe tem senha extra (scrypt). O e-mail de boas-vindas leva um link de uso único que vale 7 dias; a página do link só consome o token depois de carregar no navegador, pra leitor de e-mail não queimar o link.
- **Arquivos:** Supabase Storage com a service role. Sem as variáveis, cai em `.uploads/` local (só pra desenvolvimento).
- **E-mail:** Resend por `fetch`. Sem `RESEND_API_KEY` o e-mail fica só gravado em `email_log` com status "simulado" e aparece no admin.
- **Vídeo:** a aula aceita arquivo próprio (mp4), YouTube, Vimeo, Panda Video, VTurb ou outro link de player. Retomada, velocidade, conclusão aos 90% e "próxima aula em 5" foram testados com arquivo próprio. YouTube, Vimeo e Panda têm leitura de eventos no código, mas não foram testados com vídeo real. VTurb e outros links dependem do botão "Concluir".
- **Capas geradas por código** (número + cor da fase) quando o módulo não tem imagem.
- **Cuidado com Drizzle:** não passe `Date` cru dentro de `sql\`\``; use `data.toISOString()` com `::timestamptz`. Em `select` de uma tabela só, o Drizzle tira o prefixo da coluna dentro de `sql\`\``, então subconsulta correlacionada precisa do nome literal (`"users"."id"`).
- **Navegação pós-login:** `/continuar` é página (não route handler), porque redirect de server action pra route handler não acompanha a URL. `/sair` é route handler e por isso é sempre `<a>` comum.

## Decisões de produto tomadas sem perguntar

- O seed traz a estrutura real da jornada (20 módulos: 0 a 7, P1 a P5, O1 a O5, B1 e B2, 4 aulas cada) em vez de "2 módulos por fase", com um vídeo de teste de 40 s.
- Escolha de trilha: cartão "Pago ou Orgânico?" em Aulas e no Perfil. A outra trilha continua aberta como extra e não conta pro certificado.
- Certificado libera ao concluir o núcleo + a trilha escolhida. Código de validação público em `/validar/[codigo]`.
- Na aula, botões que o admin marca como "principal" aparecem em tom claro, pra tela continuar com um único botão verde.
- "Bem-vinda de volta" aparece com 14 dias sem estudar. Lembretes de 3, 7 e 14 dias usam a última visita e saem uma vez por parada.
- "Em risco" no admin: acesso ativo e 7 dias ou mais sem entrar.
- Sequência semanal: meta de 3 dias de estudo na semana (segunda a domingo, horário de São Paulo).
- Webhook com produto desconhecido fica com status "erro" e mensagem pedindo pra cadastrar o id e reprocessar. Idempotência por plataforma + transação + ação.
- Reembolso, chargeback e cancelamento pausam o acesso (não apagam nada). A aluna vê a tela de acesso pausado com o WhatsApp do suporte.
- Papéis: Dono, Admin, Editor (conteúdo), Suporte (alunas e revisão). O último dono não consegue se rebaixar nem ser removido.
- Moderação de comentários usa a permissão de "tarefas".
- Textos da interface em pt-BR, tom de conversa, sem travessão.

## Estrutura

```
src/app/(entrada)   entrar, link de entrada, criar senha, acesso pausado
src/app/(aluna)     início, aulas, módulo, aula, tarefas, perfil, busca, avisos, mural, instalar
src/app/boas-vindas onboarding em 3 passos
src/app/admin       todas as áreas do admin
src/app/api         progresso, webhooks/[plataforma], arquivos, certificado, story, cron/diario
src/app/validar     validação pública do certificado
src/app/styleguide  vitrine do design system
src/components/ui   botão, campo, card, chip, progresso, folha, toast, abas
src/components/aluna | admin
src/db              schema.ts (Drizzle) e conexão
src/lib             sessao, jornada, progresso, marcos, sequencia, acessos, webhooks, email, avisos, lembretes, certificado, config, permissoes
scripts             migrate.ts, seed.ts, gerar-icones.cjs
supabase/migrations SQL gerado pelo drizzle-kit
```

Regra central: `src/lib/jornada.ts` monta a jornada da aluna (travas, progresso, próxima aula). Toda tela lê dali.

## Variáveis de ambiente

Veja `.env.example`. Obrigatórias em produção: `DATABASE_URL` (pooler de transação do Supabase), `APP_URL`, `SESSION_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`, `OWNER_EMAIL`, `OWNER_PASSWORD` (só pro primeiro seed).

## Webhooks

- Endereços: `POST /api/webhooks/hubla`, `/lastlink`, `/hotmart`.
- A chave de cada plataforma fica em Admin > Produtos e acessos. Ela é aceita nos cabeçalhos `x-hubla-token`, `x-hotmart-hottok`, `x-lastlink-token`, `x-webhook-token`, `Authorization: Bearer` ou em `?token=`.
- Cada produto do admin guarda a plataforma e o id externo. Todo recebimento fica em `webhook_logs` com botão Reprocessar.

## Cron

`vercel.json` chama `/api/cron/diario` todo dia às 12:00 UTC (9h de Brasília) com `Authorization: Bearer $CRON_SECRET`. Ele manda os lembretes de parada e os e-mails de avisos agendados.

## Pendências antes de colocar no ar

1. **Validar os webhooks com payload real.** Os leitores de Hubla, Lastlink e Hotmart foram escritos pelo formato documentado e testados com payloads montados à mão. Faça uma compra de teste em cada plataforma, veja o registro em Produtos e acessos e ajuste `src/lib/webhooks.ts` se algum campo vier em outro lugar.
2. **Criar o projeto no Supabase**, rodar `npm run db:migrate`, criar o bucket e preencher as variáveis na Vercel.
3. **Resend:** verificar o domínio de envio e definir `EMAIL_FROM`.
4. **Conteúdo real:** trocar módulos, aulas, vídeos e textos do seed pelo conteúdo do SDM (tudo pelo admin). Trocar o WhatsApp do suporte em Configurações (hoje é um número de exemplo).
5. **Hospedagem dos vídeos:** decidir o provedor e testar uma aula real nele (retomada e conclusão automática só foram testadas com arquivo próprio).
6. **Logo e ícones definitivos** (hoje são gerados por `scripts/gerar-icones.cjs`).
7. **Mensagens por WhatsApp** (lembretes e boas-vindas) não foram implementadas: só e-mail e avisos dentro da área. Depende de escolher um provedor.
8. **Perguntas em aberto do PDF (seção 11):** nome e domínio finais, textos legais (termos e privacidade), regras finais de desbloqueio de cada módulo e prazo de acesso de cada produto. Tudo isso é configurável no admin, mas os valores atuais são de exemplo.
9. Não exercitado pelo navegador: importar CSV de alunas, arrastar e soltar na árvore de conteúdo (as setas funcionam), legenda `.vtt` enviada pelo admin, upload de logo. O código existe, falta o teste manual.
10. Sem testes automatizados no repositório. Os roteiros de Playwright usados na validação foram descartáveis.
