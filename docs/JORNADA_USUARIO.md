# Jornada do educador (v1): roteiro de teste ponta a ponta

Este documento descreve o caminho de quem usa o Semear: o **educador** (pai, mãe ou responsável). A criança nunca usa o app (`docs/JORNADA_SPEC.md` descreve a jornada **da criança**; aqui é a **do educador**). Serve de guia para o QA: cada etapa diz o que a pessoa quer, onde está no app, o que dá para verificar e qual teste e2e em `app/e2e` a cobre.

Estória: #15. Decisão de escopo: `docs/ESTRATEGIA_ENTREGA.md`, seção 10.

> **Fora da v1:** conta, cobrança e o que depende delas; ver `docs/ESTRATEGIA_ENTREGA.md`.

## Diagrama

```mermaid
flowchart LR
  A[Boas-vindas<br/>#/] --> B[Família<br/>#/familia]
  B --> C[Criança<br/>#/crianca/nova]
  C --> D[Posicionar<br/>#/sondagem ou #/jornada]
  D --> E[Preparar sessão<br/>#/sessao/nova]
  E --> F[Imprimir ou baixar<br/>#/sessao/:id]
  F --> G[Registrar a sessão<br/>#/sessao/:id/registrar]
  G --> H[Semana e backup<br/>#/semana, #/config]
  G -. próxima sessão .-> E
```

## Etapas

Os specs ficam em `app/e2e/`. "Lacuna" aponta a estória que cobre o que falta.

| # | Etapa | Objetivo do educador | Tela / rota | Resultado verificável | Spec e2e | Estória |
|---|---|---|---|---|---|---|
| 1 | Boas-vindas | Entender o que o app faz e começar sem conta | Início sem família, `#/` | Título "Bem-vindo ao Semear", aviso de que os dados ficam no aparelho e um único botão "Cadastrar a família" | `exemplo.spec.ts` | #15 (este documento) |
| 2 | Família | Cadastrar a família | `#/familia` | A família aparece salva e continua lá depois de recarregar a página | `fluxo-principal.spec.ts` | #15 (este documento) |
| 3 | Criança | Cadastrar a criança (nome e nascimento) | `#/crianca/nova`, depois `#/crianca/:id/pronta` | Nome vazio ou data vazia mostram erro junto ao campo; ao salvar aparece "Pronto, [nome] está cadastrada" com três caminhos | `cadastro-erros.spec.ts`, `hoje-registro.spec.ts` (bloco "Cadastro: próximo passo"), `seguranca-dados.spec.ts` | #15 (este documento) |
| 4 | Posicionar / sondagem | Dizer onde a criança está em cada linha | `#/sondagem/:id` (guiada) e `#/jornada/:id` (botão "Está aqui") | A posição fica gravada, o marco fica "trabalhando agora" e os anteriores como consolidados; depois de 8 semanas o início sugere ressondar | `sondagem.spec.ts`, `fluxo-principal.spec.ts`, `foco-jornada.spec.ts` | #15 (este documento) |
| 5 | Preparar sessão | Escolher linhas, atividades e livro para a próxima sessão | `#/sessao/nova` (ou atalho "Hoje com [nome]" em `#/`) | A lista de linhas só aparece em "Escolher linhas", a proposta traz atividades e "Livro:", e "Gerar pacote" abre a sessão | `sessao-nova.spec.ts`, `fluxo-principal.spec.ts`, `hoje-registro.spec.ts` (bloco "Hoje com X"), `primeira-sessao.spec.ts` | #15 (este documento) |
| 6 | Imprimir / baixar | Ter a folha em mãos, impressa ou no tablet | `#/sessao/:id` (prévia em iframe isolado) | Prévia visível antes de imprimir; "Baixar arquivo" entrega `semear-s-AAAA-...html` com a atividade e a ficha de registro; "Imprimir / salvar PDF" está à vista | `fluxo-principal.spec.ts` (baixar), `primeira-sessao.spec.ts` (botão à vista, até 7 toques) | Lacuna: o toque em "Imprimir / salvar PDF" não é acionado em nenhum teste, #225 |
| 7 | Registrar a sessão | Anotar o que a criança fez, rápido | `#/sessao/registrar`, `#/sessao/:id/registrar`, `#/sessao/:id/registrada` | "Tudo foi bem" só sugere e não salva sozinho; o resumo mostra "observados" (nunca "avançou") e o Desfazer vale por 10 s; o título não mostra código | `hoje-registro.spec.ts` (blocos "Registro rápido" e "Resumo depois de registrar e Desfazer"), `registrar-sem-codigo.spec.ts`, `registro-estreito.spec.ts` | #15 (este documento) |
| 8 | Semana e backup | Planejar a semana e guardar uma cópia dos dados | `#/semana/:id`, `#/config` (Ajustes) | Dia marcado e semana baixada; cópia baixada, tudo apagado e trazido de volta; cópia inválida recusada sem apagar nada; alerta quando a última cópia é antiga | `semana.spec.ts`, `semana-registrar.spec.ts`, `ajustes.spec.ts`, `fluxo-principal.spec.ts`, `seguranca-dados.spec.ts` | #15 (este documento) |

## Lacunas

Etapas que ainda não têm e2e completo. Os testes **não** são escritos nesta estória; cada lacuna virou uma estória pequena.

- **Imprimir (etapa 6):** nenhum teste aciona o botão "Imprimir / salvar PDF"; só se confere que ele está à vista. Estória: #225.
- **Jornada encadeada (todas):** cada trecho tem spec próprio, mas nenhum percorre, numa só execução, da boas-vindas ao registro da sessão. Estória: #226.

## Momentos da verdade e pontos de abandono

Em linguagem simples, os momentos em que a pessoa decide se o Semear vale o tempo dela.

- **Primeira impressão (etapa 1):** se a tela inicial não deixar claro, em poucos segundos, o que o app faz e que os dados ficam no aparelho, a pessoa fecha. Ponto de abandono: ter de criar conta ou ler muito antes de começar (por isso há um só botão).
- **Cadastro da criança (etapa 3):** pedir pouco (nome e nascimento). Ponto de abandono: mensagem de erro confusa ou formulário que parece pedir mais do que precisa.
- **"Onde ela está hoje" (etapa 4):** a pessoa precisa sentir que acertou a posição sem saber os termos técnicos. Ponto de abandono: a jornada inteira exibida de uma vez, longa demais.
- **Primeira sessão impressa (etapas 5 e 6):** o grande momento. Da primeira tela até a folha na mão, o caminho tem de ser curto (meta atual: até 7 toques). Ponto de abandono: a folha sair feia, ilegível ou com algo que a criança não consegue fazer.
- **Primeiro registro (etapa 7):** se registrar der trabalho, a pessoa para de registrar e o app perde a memória do que a criança já fez. Ponto de abandono: formulário longo depois de uma sessão cansativa.
- **Voltar na semana seguinte (etapa 8):** o app só ajuda se a pessoa voltar. Ponto de abandono: não saber qual é a próxima sessão ou perder os dados por falta de cópia.

## Métricas de sucesso (hipóteses locais)

São **hipóteses** para conversar com as famílias do piloto e para a pessoa observar no próprio aparelho. **Nenhum dado é enviado a lugar nenhum e não há analytics** (privacidade, `CLAUDE.md`).

- Hipótese 1: uma família nova chega à primeira folha em poucos minutos. Como saber: perguntar na conversa; no teste e2e, conferir o orçamento de toques.
- Hipótese 2: a família registra a maior parte das sessões que imprime. Como saber: perguntar; no aparelho, a lista de sessões mostra as "por registrar".
- Hipótese 3: a família volta na semana seguinte. Como saber: perguntar na conversa com o piloto (#28).
- Hipótese 4: a família guarda uma cópia dos dados. Como saber: o próprio app mostra a data da última cópia e avisa quando passa de muitos dias.

## Como manter este documento

Ao criar, renomear ou apagar um spec em `app/e2e`, atualize a tabela. O QA confere os nomes contra a pasta a cada PR que mexer nela.
