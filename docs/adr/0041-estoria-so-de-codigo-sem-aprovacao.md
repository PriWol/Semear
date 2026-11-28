# 0041. Estória só de código não passa pelos portões da dona

- **Status:** Aceito (altera o fluxo do ADR 0038)
- **Data:** 2026-11-28

## Contexto
O quadro (ADR 0038) põe a dona em cada verificação: aprovar estória, aprovar entrega, mesclar. Em poucos dias a fila dela
cresceu com estórias que não mudam nada que a família veja (e2e, lint, resumo de testes instáveis). Ela disse, em 28/11:
"quando for um issue relacionado a código somente, não precisa da minha aprovação, e2e e lint por exemplo".

## Opções consideradas
1. Manter todos os portões para tudo: máximo controle, mas a fila dela vira gargalo e ela revisa o que não consegue julgar.
2. Dispensar a aprovação (estória e entrega) das estórias **só de código** e manter a mescla dela: escolhida.
3. Dispensar também a mescla: mais fluido, mas desfaz a regra de "só a dona mescla", que ela mesma adotou depois de um merge
   automático com e2e vermelho (#160 e #168). Fica como pergunta aberta, não como decisão.

## Decisão
- Rótulo `so-codigo`, aplicado pelo PM. Vale quando o efeito é **só** em testes, lint, formatação, ferramentas de desenvolvimento,
  refatoração sem mudança visível ou documentação técnica.
- Essas estórias pulam "Aprovar estória" e "Aprovar entrega"; os revisores, a CI e o e2e verde continuam obrigatórios.
- **Nunca é "só código"** quem tocar em tela, texto, visual, conteúdo pedagógico, dados, backup, migração, privacidade, CSP,
  dependência nova, `.github/` ou ADR de decisão de produto. Na dúvida, estória normal.
- A mescla continua da dona (ADR 0038), até ela decidir o contrário.

## Consequências
- A fila da dona fica só com o que ela consegue julgar (produto, visual, conteúdo, privacidade).
- Risco: uma estória mal classificada fura um portão. Mitigação: a lista de exclusões acima, o PM diz o porquê em uma linha, e a
  retro revisa as classificações.
- Os workflows (`ciclo-agentes.yml`) ainda esperam o rótulo `aprovada` aplicado por um humano para começar o desenvolvimento; para
  `so-codigo` isso é feito pelo time local ou pelo comando `/aprovar`. Automatizar isso é trabalho futuro.
