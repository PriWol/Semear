# Aprendizados do time

Todos os agentes leem este arquivo ao começar. Entram aqui só regras que a dona do produto aprovou na retro (`/retro`)
ou que já provaram valor. Erro que se repete 2 vezes vira teste ou regra de lint, e a linha aqui aponta para ele.

## Testes
- Antes do e2e, encerre qualquer `vite preview` ainda rodando (`pkill -f "vite preview"`): com a porta 4173 ocupada o
  teste roda contra a build errada. Use `--workers=3`.
- Teste e2e que preenche o cadastro precisa esperar o título "Adicionar criança". Depois de salvar uma criança nova, a tela
  é o próximo passo (`e2e/cadastro.ts`, `irParaJornadaDepoisDeCadastrar`).
- Nunca pular, desligar ou apagar teste para ficar verde.
- e2e prepara dados pelo helper de backup de teste (`semearComExemplo`, `e2e/dados-exemplo.ts`), não pelo botão de exemplo (que saiu do app, ADR 0040; a família fictícia mora em `tests/suporte/familia-teste.ts`, fora do build). O arquivo vai para uma pasta temporária de nome ASCII: caminho com acento (título do teste) fez o `setInputFiles` não disparar a importação.
- Espera fixa no e2e (`waitForTimeout`, `setTimeout`, `networkidle`) é barrada pelo lint (`app/eslint.config.js`, bloco
  `e2e/**`): espere por elemento ou estado visível.

## Git e PR
- Squash-merge: não reutilize uma branch cujos commits já foram mesclados; abra outra a partir do `origin/main`.
- `Closes #N` só quando o PR entrega a estória; `Refs #N` quando só avança. "Fecha" ou "Entrega" não fecham no GitHub.
- PR que toca conteúdo, dados, CSP, workflows ou ADRs: só a dona mescla.

## Texto e conteúdo
- Texto neutro de gênero ("com sono?", "O cadastro de X está pronto"); guia em `docs/` e decisão D8 da #138.
- Conteúdo de saúde ou desenvolvimento: sinalizar "conferência profissional pendente" (ADR 0037).

## Processo (retro #194, aprovada em 29/11)
- Estória `ui` só chega a "Aprovar estória" com mock em celular e desktop, até 2 opções (aprendizado das #176 e #181, que foram refeitas).
- Pergunta à dona: opções A/B/C, recomendação do time, prazo de 3 dias; depois disso o time segue o padrão, menos em saúde, privacidade e dados.
- Mescla: CI verde, 4 revisores sem `bloqueado`, estória aprovada; push novo anula a aprovação. Nunca sozinho: `.github/`, CSP, dependência nova, backup, `dados/`, ADR de produto.
- Duas estórias que mexem nos mesmos arquivos não andam em paralelo: o plano técnico diz "toca em X" e o PM serializa; PR empilhado (base em outra branch) vira PR novo sobre o `main` depois da mescla do primeiro.
- Texto que um teste novo procura (ex.: "Feita ✓") pode mudar em outro PR em andamento: conferir o `main` antes de mesclar.
- Prévia por PR (ADR 0042): todo PR de branch deste repositório ganha um endereço de teste, comentado no próprio PR. Abra e use antes de mesclar; os dados são vazios e separados do site publicado.
- Pergunta de baixo risco (reversível, sem efeito visível ou pedagógico) sem resposta em 4 horas ganha a decisão provisória da recomendação, marcada "DECISÃO PROVISÓRIA (reversível)"; nunca para mescla, `.github/`, tela, conteúdo, saúde, privacidade, dados ou ADR de produto.
- Delegação de mescla (05/12): conteúdo em rascunho (Curador, Teólogo se religioso, Segurança e CI) e PR visual (Designer e QA, prints em 390/1280/1920 px e prévia) o time mescla sem esperar a dona; ela confere em lote semanal e o time reverte se ela recusar. Nunca delegado: `.github/`, dados, privacidade, CSP, dependência, textos legais, saúde sem conferência e ADR de produto.
- Nunca bloquear no humano (ADR 0046): leve ao portão e siga em frente; sem resposta em 4 horas a recomendação vale como decisão provisória reversível (inclusive tela, texto e conteúdo); só `.github/`, dados, privacidade, CSP, dependência, textos legais, saúde sem conferência e ADR de produto param no portão. Ferramenta quebrada vira correção ou trabalho alternativo, nunca espera.
