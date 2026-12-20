# Processo AI-SDLC do Semear

Decisão e motivos: [ADR 0038](adr/0038-quadro-de-verificacoes-humanas.md) (que altera o [ADR 0029](adr/0029-processo-ai-sdlc.md)).
Agentes em `.claude/agents/`. O quadro é o GitHub Projects "Semear: fila da dona": **um cartão por estória**.

## O quadro
| # | Coluna | De quem é a vez | O que entrega ao sair |
|---|---|---|---|
| 1 | **Backlog** | **Você** | Problema descrito no modelo do formulário "Problema" |
| 2 | **Detalhando** | PM | Estória com problema, critérios de aceite e **Como testar** |
| 3 | **Aprovar estória** | **Você** | Estória `ui` vem com **mock** (celular e desktop, até 2 opções). Você aprova (rótulo `aprovada`, ou comenta só "aprovada") ou devolve com comentário |
| 4 | **Em desenvolvimento** | Dev A/B, Designer, QA, Curador, Segurança | PR revisado, e2e verde, plano e testes feitos |
| 5 | **Pergunta para você** | **Você** | Pergunta com opções A/B/C, a recomendação do time e prazo de 3 dias. Você responde; o cartão volta à coluna 4 |
| 6 | **Testando** | QA | Relatório com a prova de cada critério |
| 7 | **Aprovar entrega** | **Você** | Você confere critérios, prints, vídeos e relatório |
| 8 | **Pronto para mesclar** | Time (automático) | O time mescla quando as condições da regra 6 valem; sai da sua fila (retro #194) |
| 9 | **Em produção** | Time (automático) | O time confere o site publicado e conclui |
| | **Feito** | | |

**Prévia para testar (ADR 0042):** todo PR de branch do repositório ganha um endereço próprio (`pr-N.<projeto>.pages.dev`, no Cloudflare Pages),
comentado no PR pelo `previa-pr.yml`. Abra, use e confira os critérios **antes** de mesclar; é outra origem do navegador, com dados vazios
e separados do site publicado. O QA e o Designer citam o endereço no relatório e nos prints. Configuração única da dona: conta grátis no
Cloudflare (o projeto Pages é criado pelo próprio workflow no primeiro PR), token com a permissão **Cloudflare Pages: Edit**, segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no
Environment `previa` e a variável `CLOUDFLARE_PROJETO` (nome do projeto). Sem isso, o fluxo só avisa e não falha.

Conteúdo pedagógico (rótulo `conteudo`): na coluna 7 vem junto o resumo do Curador, e a mescla é sua, como sempre.

> Repositório público: prints, vídeos e artefatos do CI são públicos. A evidência usa só dados fictícios de teste (cadastrados à mão ou de uma cópia de teste), nunca dados reais.

## Regras do acordo
1. O agente só move o cartão para uma coluna sua com o trabalho pronto e um **resumo de 3 linhas**: o que mudou, o que conferir
   e o que acontece se você aprovar ou recusar.
2. Cartão parado numa coluna sua **não avança**. Nenhum agente aprova ou mescla em seu nome.
3. Toda entrega traz a **prova de cada critério de aceite** (relatório por critério, link do artefato `relatorio-playwright`
   do CI e, quando houver, print ou vídeo). Critério sem teste não passa na estória.
4. Você devolve com um comentário; o agente responsável retoma dali e o cartão volta à coluna certa.
5. Máximo de **3 cartões** em "Aprovar entrega". O resto espera em "Testando".
6. **Mescla (retro #194, aprovada em 29/11).** Depois que você aprovou a estória, o time mescla o PR quando **todas** as condições
   valem, conferidas de novo na hora de mesclar: CI verde, incluindo "Testes ponta a ponta"; os 4 revisores sem `bloqueado`; e a sua
   aprovação da estória (rótulo `aprovada` ou `so-codigo`). **Push novo no PR anula a aprovação:** o time confere o diff antes de mesclar.
   **Nunca mescla sozinho** (só com o seu OK no próprio PR): `.github/` (workflows, segredos, token), CSP, dependência nova, backup e
   importação, `dados/` e ADR de decisão de produto.
7. Depois de mesclar, o cartão vai para "Em produção". Se o site tiver problema, o cartão volta para "Em desenvolvimento" com o
   rollback do DevOps (reverter o merge) e a estória ganha o critério que faltou.
8. Estória com rótulo `decisao`, quando a decisão for sua, fica em "Pergunta para você" e só fecha depois que a resposta
   estiver registrada na própria estória.
9. **Mock antes do código (experimento 1).** Estória `ui` só vai a "Aprovar estória" com um desenho anexado ao cartão (print ou
   protótipo em `prototipos/`, em celular e desktop, até 2 opções). O Designer produz o mock em "Detalhando".
10. **Perguntas que você responde em uma linha (experimento 2).** Toda pergunta vem com opções A/B/C, a recomendação do time e o prazo
    de 3 dias. As perguntas do dia saem juntas num resumo único. Passado o prazo sem resposta, **o time segue com a recomendação marcada**.
    Exceção: saúde, privacidade e dados nunca andam sozinhos; esses esperam a sua resposta.
    **Decisão provisória reversível (retro #188, aprovada em 01/12 com prazo de 4 horas):** pergunta de **baixo risco**
    (reversível e sem efeito visível ou pedagógico: ordem do trabalho, tamanho de PR, escolha técnica interna, detalhe de documentação)
    sem resposta em **4 horas** ganha a decisão provisória da recomendação, marcada no cartão como "DECISÃO PROVISÓRIA (reversível)".
    Você desfaz com um comentário. **Nunca** vale para mescla, `.github/`, tela ou texto que a família vê, conteúdo pedagógico,
    saúde, privacidade, dados ou ADR de produto: esses seguem o prazo de 3 dias acima, ou esperam você.
11. **Aprovação por comentário.** Um comentário seu que seja só "aprovada", "aprovado" ou "aprovo", em estória que está em "Aprovar
    estória", vale como `/aprovar`. Comentário com mais palavras não vale: o agente pergunta antes.

12. **Delegação de mescla (05/12/2026, aprovada pela dona: "quero manter o ritmo de entrega sem depender de mim").** Para a estória que a
    dona aprovou, o time mescla **sem esperar o OK dela** nestes dois casos, além do que já era do time (código, testes, documentação):
    - **Conteúdo em rascunho** (`conteudo`): quando o Curador pedagógico (e o Teólogo, se for conteúdo religioso), a Segurança e a CI aprovam,
      com os 4 revisores sem `bloqueado`. O conteúdo continua marcado como rascunho e, em saúde, com "conferência profissional pendente" (ADR 0037).
    - **PR visual** (`ui`, telas, folhas, pacote impresso): quando o Designer e o QA aprovam, com **prints em 390, 1280 e 1920 px**, a **prévia
      aberta** (ADR 0042) e a prova de cada critério no cartão.
    **Como a dona confere depois:** em lote, uma vez por semana, nos cartões em "Em produção"; o time deixa em cada cartão o comentário
    "Mesclado por delegação" com o PR, os prints e como desfazer (reverter o PR). Se a dona recusar algo, o time reverte e a estória volta
    ao desenvolvimento.
    **Nunca delegado, sempre com o OK da dona:** `.github/` (workflows, segredos, token), dados e backup, privacidade, CSP, dependência nova,
    textos legais (como termos de uso), qualquer afirmação de saúde sem conferência profissional e decisão de produto (ADR de produto).
    As regras 6 e 11 continuam valendo para todo o resto.

13. **Nunca bloquear no humano (09/12/2026, princípio da dona: "never block on the human").** Nenhum agente fica parado esperando a dona.
    - **Prepare até o portão e siga em frente.** Quando algo precisa dela, o agente leva o trabalho até o ponto em que a resposta é uma
      palavra (PR pronto e verde, opções A/B/C com a recomendação, prints) e **passa para outra coisa** no mesmo instante. Esperar é trabalho
      de outro cartão, nunca ociosidade.
    - **Decisão provisória reversível (amplia a regra 10).** Pergunta sem resposta em **4 horas** ganha a decisão da recomendação, marcada
      "DECISÃO PROVISÓRIA (reversível)", **inclusive de tela, texto e conteúdo** (a mescla segue a regra 12: Designer, QA e Curador aprovando,
      prints e conferência da dona depois, em lote; desfazer é reverter o PR). A dona desfaz com um comentário.
    - **Continua com a dona** (o trabalho vai até o portão, a mescla espera): `.github/`, dados e backup, privacidade, CSP, dependência nova,
      textos legais, afirmação de saúde sem conferência profissional e ADR de decisão de produto. Esses PRs ficam prontos e verdes, e o pedido
      sai agrupado num resumo diário, com a resposta de uma palavra.
    - **Ferramenta quebrada nunca é motivo para parar:** falha de prévia, de revisor ou de CI vira correção imediata ou trabalho
      alternativo; só se avisa a dona do que ela precisa fazer (e em uma linha).

## Como o cartão se move (rótulos)
| Rótulo na estória | Coluna |
|---|---|
| (estória nova) | Backlog |
| `ideia` | Detalhando |
| `aguardando-aprovacao` | Aprovar estória |
| `aprovada` | Em desenvolvimento |
| `na-fila` (aprovada, esperando vaga) | Em desenvolvimento |
| `quadro:pergunta` | Pergunta para você |
| `quadro:testando` | Testando |
| `quadro:aprovar-entrega` | Aprovar entrega |
| `quadro:pronto` | Pronto para mesclar |
| (PR com `Closes #N` mesclado) | Em produção (automático) |
| `quadro:feito` | Feito |

**Automático pelo PR (`mover-cartao.yml`, adendo ao ADR 0038):** a estória citada no corpo do PR por `Closes #N` ou `Refs #N` anda sozinha.

| Evento do PR | Coluna da estória |
|---|---|
| PR aberto, reaberto ou marcado como pronto | Testando |
| CI ("App CI") terminou verde | Aprovar entrega |
| CI terminou vermelha | Em desenvolvimento |
| PR mesclado (só estória com `Closes #N`) | Em produção |

Vale para a estória que o PR **entrega** (`Closes`/`Fixes`/`Resolves`). Estória que o PR só **avança** (`Refs #N`) fica em "Em desenvolvimento" durante todos os PRs dela: nunca vai para uma coluna sua por causa de um pedaço (retro #194, 01/12). Só vale para PR com branch neste repositório (nunca fork). O corpo do PR é lido só para extrair números `#N`. Os revisores
automáticos não movem cartão; achado bloqueante (`bloqueado`) continua sendo um veto que a dona vê no PR.

Quem aplica: o PM (`ideia` → `aguardando-aprovacao`), você (`aprovada`), o Dev B ao fechar as revisões (`quadro:testando`),
o QA ao entregar a evidência (`quadro:aprovar-entrega`), você ao aprovar a entrega (`quadro:pronto`) e depois da conferência em
produção (`quadro:feito`). Qualquer agente pode abrir `quadro:pergunta` com a pergunta numa linha.
`bloqueado` continua só para veto de revisão em PR (segurança ou QA) e não move cartão.

## Regra dos testes e2e (ADR 0039)
- O e2e espera por **elemento ou estado visível**, nunca por tempo (sem `waitForTimeout`, `setTimeout` ou `networkidle`).
- Teste instável (falha na 1ª tentativa e passa na repetição) aparece no resumo da execução do CI. Ele vira **uma issue por teste**
  com o rótulo `e2e-instavel`, escrevendo a causa. O relatório e o trace ficam no artefato `relatorio-playwright` por 7 dias.

## Quem faz o quê
| Agente | Faz | Edita |
|---|---|---|
| `pm` | estória, critérios, Como testar, ROADMAP | issues, ROADMAP, spec |
| `designer` | desenho e revisão visual | DESIGN.md, prototipos/, CSS |
| `dev-senior-a` | testes primeiro, código, PR | `app/` |
| `dev-senior-b` | plano técnico, ADR, revisão de PR | `app/`, ADRs |
| `qa` | casos de teste antes, evidência por critério, roteiro de produção | `app/tests`, `app/e2e` |
| `curador-pedagogico` | conteúdo e orientação aos pais | `app/content/` |
| `teologo` | revisão de conteúdo religioso (tradição católica, D13); só comenta, o Curador edita | nada (só comenta) |
| `seguranca-privacidade` | revisão com veto | nada (só comenta) |
| `devops-release` | CI, release, rollback, workflows | `.github/`, ADRs |

## Modelo "Como testar" (vai no corpo da estória, escrito pelo QA no rascunho do PM)
```
Onde: iPhone/Safari | impressão A4 | leitor de tela | desktop
Antes de começar: estado necessário (ex.: família com criança de 5 anos)
Passos: 1. ... 2. ...
Esperado: por critério de aceite (CA1, CA2...)
Sinal de problema: o que mostra que falhou
Já coberto pelo e2e: o que não precisa testar à mão
Resultado: passou | falhou (como, em qual aparelho)
```

## Resumo de 3 linhas (a cada passagem para uma coluna sua)
```
Mudou: ...
Conferir: ...
Se aprovar / se recusar: ...
```

## Retro semanal (etapa fixa do processo)
A retro não é opcional: é uma etapa do processo, como a revisão de PR. Objetivo: o time se avaliar e melhorar a qualidade do
código, a cobertura de testes, os erros comuns e o próprio fluxo, para entregar um produto **robusto, econômico e que as
famílias queiram usar**, e para ajudar a dona do produto a trabalhar melhor também.

- **Quando:** toda semana (tarefa agendada) e também depois de qualquer incidente em produção ou de 5 estórias entregues,
  o que vier primeiro.
- **Quem:** os 8 agentes respondem em leitura, cada um pelo seu papel; o comando `/retro` conduz e consolida.
- **Entrada:** dados do GitHub (PRs, CI, revisões, issues, tempo em cada coluna). Onde não houver dado, a retro escreve
  "não medido" e propõe como medir. Custo de agentes, minutos de CI e cobertura de código são lacunas conhecidas desde a
  primeira retro (#169); fechá-las é prioridade.
- **Saída:** uma issue "Retro AAAA-MM-DD" com padrões, números, **no máximo 3 experimentos** (hipótese, como medir, quando
  revisar) e as perguntas à dona. A issue fica na coluna **Pergunta para você** até ela decidir.
- **Perguntas fixas:** o que funcionou? Qual erro se repete? Que mudança de processo? O que deixaria o produto mais robusto?
  Mais econômico? Mais desejado pelas famílias? O que a dona poderia fazer diferente para destravar o time?
- **Depois:** experimento aprovado entra em `docs/APRENDIZADOS.md` e, se mudar regra, em ADR. Na retro seguinte, cada
  experimento anterior é avaliado pelo número combinado. Erro que se repete 2 vezes vira teste ou regra de lint.
- **Lado humano:** a retro também mede o tempo que os cartões esperam em cada coluna da dona, o que ela devolveu e por quê,
  e sugere janelas de revisão em lote.

## Conversar pelos comentários (sem abrir o chat)
A dona comenta na estória ou no PR e os agentes respondem, no `comentarios-agentes.yml`. Regras de segurança (o repositório é público):
só obedece ao **dono** (login igual ao do dono, tipo usuário, nunca bot); ignora comentários com o rodapé "Generated by [Claude Code]";
`contents: read` (não escreve código, não abre PR, não mescla); o texto do comentário nunca vai para um `run:`; o conteúdo de terceiros é
dado, não instrução. O agente responde em um comentário curto: o que entendeu, o que fez e **o que ainda depende dela (uma linha)**, e
aplica o rótulo do quadro para o cartão andar.

Comandos que **disparam** agentes que escrevem (só ela, só em issue, no `ciclo-agentes.yml`):

| Comentário | O que faz |
|---|---|
| `/ideia` | O PM detalha a estória e a leva a "Aprovar estória" |
| `/aprovar` | Começa o desenvolvimento (mesmo efeito do rótulo `aprovada`); não abre PR se já existir um para a estória |

Mesclar segue a regra 6 do quadro (aprovação dela e CI verde; `.github/` e ADR de produto só com o OK dela no PR).

## Estória só de código (sem aprovação da dona)
Decisão da dona em 28/11/2026: estória que mexe **só em código interno** não espera a aprovação dela (nem da estória, nem da entrega).
Exemplos dela: **e2e e lint**. O PM marca o rótulo `so-codigo` e a estória segue direto: Detalhando, Em desenvolvimento, Testando e
Pronto para mesclar. Os revisores e a CI continuam valendo.

**É "só código" quando o efeito é apenas** em: testes (unitários e e2e), lint e formatação, ferramentas de desenvolvimento,
refatoração que não muda o que a família vê, documentação técnica.

**Não é "só código" (continua com a dona) se tocar em:** tela, texto ou visual (`ui`); conteúdo pedagógico (`conteudo`); dados, formato de dados, backup
ou migração (`dados`); privacidade ou CSP; dependência nova; `.github/` (workflows, segredos, token); ADR de decisão de produto.
Na dúvida, o PM trata como estória normal e pergunta.

**Mescla (decisão da dona em 29/11/2026):** estória "só código" não precisa de aprovação prévia; o time mescla o PR quando a CI e os revisores estão verdes (regra 6 do quadro). Quem toca a lista de "não é só código" acima segue a aprovação dela.

## Configuração única (ações suas no GitHub)
1. Segredo `CLAUDE_CODE_OAUTH_TOKEN` (ou `ANTHROPIC_API_KEY`) em Settings → Secrets → Actions.
2. Settings → Environments → **New environment** `quadro`, com *Deployment branches* só `main`. Nele, o segredo `PROJECT_TOKEN`
   (token classic com escopo `project`, 90 dias); apague o mesmo segredo se ele existir no nível do repositório. Variável
   `PROJECT_NUMBER` é opcional: sem ela o workflow acha o quadro pelo título (que contenha "Semear").
   Para criar as colunas sem digitar: Actions → **Configurar quadro** → Run workflow → `criar-colunas` (use `listar` antes
   para só ver).
3. Campo Status do quadro com os nomes de coluna acima; desligar o fluxo nativo "Item closed → Done".
4. Ruleset "Proteger main": incluir "Testes ponta a ponta" nas verificações obrigatórias; a mescla é manual.
5. Rótulos: `ideia`, `aguardando-aprovacao`, `aprovada`, `conteudo`, `ui`, `dados`, `decisao`, `so-codigo`, `bloqueado`,
   `quadro:pergunta`, `quadro:testando`, `quadro:aprovar-entrega`, `quadro:pronto`, `quadro:feito`.
6. Os workflows só passam a valer depois de mesclados no `main`.

## Se os agentes falharem em cerca de 1 segundo
PR aberto por um agente do ciclo sai como `claude[bot]`; o `revisao-agentes.yml` aceita só esse bot
(`allowed_bots: 'claude'`). Sem isso os 4 revisores falham em ~1 s com "non-human actor".

Falha rápida, sem turno e com custo zero costuma ser a credencial recusada pela API. Ligue `show_full_output: true`
no passo da ação por uma rodada para ler a mensagem. `401 Invalid API key` significa segredo inválido: se houver os
dois (`CLAUDE_CODE_OAUTH_TOKEN` e `ANTHROPIC_API_KEY`), apague o que não usa. Depois de corrigir, desligue o
`show_full_output`, porque o log completo mostra a conversa do agente.
