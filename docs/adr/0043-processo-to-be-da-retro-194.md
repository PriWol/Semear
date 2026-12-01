# 0043. Processo proposto pela retro #194: mock antes do código, perguntas com prazo e mescla com portão duro

- **Status:** Aceito (altera o fluxo dos ADRs 0038 e 0041)
- **Data:** 2026-11-29

## Contexto
A retro de 22 a 29/11 (#194) mostrou: estórias de interface refeitas depois de prontas (#176 com 17 comentários, #181 com
22 specs e 2 PRs), PRs esperando 2 a 3 dias pela mescla, perguntas paradas até 7 dias e nenhuma medida de qualidade dos
revisores. Os 8 agentes apontaram o mesmo conjunto de causas. A dona aprovou as propostas em 29/11.

## Decisão
1. **Mock antes do código** nas estórias `ui`: entram em "Aprovar estória" com desenho de celular e desktop (até 2 opções).
2. **Perguntas** com opções A/B/C, recomendação e prazo de 3 dias; resumo diário único; depois do prazo, o time segue a
   recomendação, exceto em saúde, privacidade e dados.
3. **Mescla pelo time** com portão duro: CI verde (e2e incluído), 4 revisores sem `bloqueado`, estória aprovada pela dona,
   tudo conferido de novo na hora; push novo anula a aprovação. Nunca sozinho: `.github/`, CSP, dependência nova, backup, `dados/`
   e ADR de produto, que seguem com o OK da dona no PR.
4. **A fila da dona** passa a ter três verificações: aprovar estória, responder pergunta e aprovar entrega. "Pronto para mesclar"
   e "Em produção" viram colunas do time.
5. **"aprovada", "aprovado" ou "aprovo"** como comentário inteiro da dona valem como `/aprovar` (workflow em PR à parte, com o
   OK dela por tocar `.github/`).
6. **Medir:** categoria dos achados dos revisores, cobertura de testes e tempo de cada job da CI (estórias só de código).

7. **Decisão provisória reversível (retro #188, 01/12):** pergunta de baixo risco sem resposta em 4 horas segue com a recomendação,
   marcada como provisória; a dona desfaz com um comentário. Nunca vale para mescla, `.github/`, tela, conteúdo pedagógico, saúde,
   privacidade, dados ou ADR de produto.

## Consequências
- Menos espera humana e menos retrabalho de interface; o custo é um desenho a mais antes do código.
- Risco: mesclar código mudado depois da aprovação. Mitigação: push novo anula a aprovação e a conferência é refeita na mescla.
- A rotina diária só mexe em rótulos de fila e só aplica `aprovada` quando a dona escreveu a aprovação; nunca aplica nem remove `bloqueado`.
- Revisão em 06/12: PRs `ui` refeitos (meta 0), idade da pergunta mais velha (meta menos de 3 dias), tempo entre "aprovada" e
  mescla (meta menos de 1 dia) e reversões (meta 0).
