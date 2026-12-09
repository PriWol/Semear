# 0046. Nunca bloquear no humano

- **Status:** Aceito (amplia as regras 10 e 12 do quadro, ADRs 0043 e 0044)
- **Data:** 2026-12-09

## Contexto
Em 01 a 08/12 o time ficou dias parado em três situações: (1) esperando a dona aprovar PRs que ela só ia ver depois; (2) com as rodadas
automáticas falhando sem ninguém perceber (sessão sem acesso ao GitHub); (3) com a prévia por PR quebrada, que travava os PRs visuais.
Em 05/12 a dona pediu ritmo "sem depender de mim" e, em 09/12, deixou o princípio: **"never block on the human"**. Na retro #188 o time já
tinha considerado a ideia e a limitou a perguntas de baixo risco.

## Opções consideradas
1. Manter portões humanos em tudo: seguro, mas o time para quando a dona está fora.
2. **Levar sempre ao portão, seguir em frente e decidir provisoriamente, com lista fechada do que não passa do portão**: escolhida.
3. Remover todos os portões: inaceitável (dados de crianças, repositório público, textos legais e de saúde).

## Decisão
- Nenhum agente fica ocioso esperando a dona: prepara o trabalho até o portão (PR pronto e verde, opções A/B/C com recomendação, prints) e **passa a
  outro cartão**.
- Pergunta sem resposta em **4 horas** ganha a decisão da recomendação, como **decisão provisória reversível**, agora **incluindo tela, texto e conteúdo**.
  A mescla segue o ADR 0044 (Designer, QA e Curador aprovando, prints, conferência da dona depois, em lote; desfazer é reverter o PR).
- **Param no portão** (o trabalho vai até lá, a mescla espera o OK dela, agrupado num resumo diário com resposta de uma palavra): `.github/`, dados e backup,
  privacidade, CSP, dependência nova, textos legais, afirmação de saúde sem conferência profissional e ADR de decisão de produto.
- Ferramenta quebrada (prévia, revisor, CI, rotina) nunca é motivo de parar: vira correção ou trabalho alternativo.

## Consequências
- A dona deixa de ser gargalo; o custo é uma decisão provisória que ela pode ter de desfazer. Mitigação: reversível por revert, registrada no cartão, conferida em lote.
- Medir na retro: decisões provisórias desfeitas pela dona (meta baixa e sem reincidência), tempo ocioso de agentes (meta zero), tempo entre "aprovada" e mescla.
