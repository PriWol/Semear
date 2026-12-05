# 0044. Delegação de mescla: conteúdo em rascunho e PR visual

- **Status:** Aceito (altera as regras 6 e 11 do quadro, ADRs 0038 e 0043)
- **Data:** 2026-12-05

## Contexto
Desde a retro de 29/11 o time mescla PR de código, testes e documentação depois que a dona aprova a estória. PR de conteúdo e PR que muda
tela continuavam esperando o OK dela em cada um. Com várias estórias em paralelo (sem limite de colunas, 01/12), isso virou o gargalo: PRs de
conteúdo e de tela esperavam a dona enquanto o resto andava. Ela pediu, em 05/12: "quero manter o ritmo de entrega sem depender de mim".

## Opções consideradas
1. Manter o OK da dona em todo PR de conteúdo e de tela: máximo de controle, gargalo permanente.
2. **Delegar com conferência depois, em lote, e limites rígidos**: escolhida.
3. Delegar tudo, inclusive `.github/`, dados e privacidade: risco inaceitável num repositório público com dados de crianças.

## Decisão
- **Conteúdo em rascunho:** o time mescla quando Curador (e Teólogo, se religioso), Segurança e CI aprovam. Segue marcado como rascunho e, em saúde,
  "conferência profissional pendente" (ADR 0037).
- **PR visual:** o time mescla quando Designer e QA aprovam, com prints em 390, 1280 e 1920 px, a prévia aberta (ADR 0042) e a prova por critério no cartão.
- **Conferência depois:** a dona revisa em lote, uma vez por semana, em "Em produção"; cada cartão traz "Mesclado por delegação", o PR, os prints e o
  jeito de desfazer. Recusa vira reversão do PR.
- **Nunca delegado:** `.github/`, dados e backup, privacidade, CSP, dependência nova, textos legais, afirmação de saúde sem conferência profissional
  e ADR de decisão de produto.

## Consequências
- A dona deixa de ser o gargalo do conteúdo e das telas; ela vê tudo, mas depois e em lote.
- Risco: uma tela ou um texto ruim entrar antes dela ver. Mitigação: prints, prévia, vereditos dos agentes, reversão de um PR e a lista fechada do que nunca é delegado.
- Medir na retro: PRs revertidos por recusa da dona (meta zero), tempo entre "aprovada" e mescla (meta menos de 1 dia).
