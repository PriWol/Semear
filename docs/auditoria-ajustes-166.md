# Auditoria de `ajustes` por linha e idade (estória #166, parte B)

Medição feita sobre o conteúdo **visível ao app** (atividade `publicado` e sem `revisao` ou `aprovada`): 434 atividades,
agrupadas pela linha dos seus marcos (complementares pelo próprio grupo `complementar:<domínio>`). Uma atividade com marcos em
duas linhas conta nas duas, como no sugestor.

## Como a regra funciona (`src/domain/idade-sugestao.ts`)

- Dentro da faixa `idade [mín, máx]`: entra normalmente.
- **Criança menor** que a faixa (a atividade "começa acima"): até 1 ano fora só entra com `ajustes.dificil` (versão mais simples).
- **Criança maior** que a faixa (já passou do máximo): até 1 ano fora só entra com `ajustes.facil` (versão mais exigente).
- Mais de 1 ano fora: nunca entra havendo alternativa dentro da faixa. Nenhum `ajustes` resolve isso.

## Resultado por idade (soma de todas as linhas)

`dentro` = atividades na faixa. `1 ano fora, com ajuste` = liberadas pela regra. `1 ano fora, sem ajuste` = a lacuna que esta auditoria mede.

| Idade | Dentro | 1 ano fora, com ajuste | 1 ano fora, SEM ajuste (antes) | SEM ajuste (depois do lote 1) |
| ----- | ------ | ---------------------- | ------------------------------ | ----------------------------- |
| 2     | 240    | 91                     | 0                              | 0                             |
| 3     | 331    | 63                     | 0                              | 0                             |
| 4     | 237    | 53                     | 154                            | 121                           |
| 5     | 257    | 73                     | 0                              | 0                             |
| 6     | 241    | 95                     | 0                              | 0                             |
| 7     | 185    | 92                     | 0                              | 0                             |
| 8     | 128    | 57                     | 0                              | 0                             |

## Achados

1. **7 e 8 anos: não há lacuna de `ajustes`.** Nenhuma atividade visível com máximo 6 ou 7 anos está sem `ajustes.facil`
   (as únicas com máximo 6 sem `facil` são 3 atividades `atv-tesouro-v4-*` em rascunho, que o app não mostra).
   O que falta a 7 e 8 anos é **volume de atividades na faixa**, e isso só se resolve com atividade nova (estória #150).
2. **A lacuna real de `ajustes` está nos 4 anos:** 154 pares (linha, atividade) de 2 a 3 anos não têm `ajustes.facil`, então
   a criança de 4 anos não os recebe. São as 123 atividades de 2 a 3 anos (cadernos `atv-cad-*` e `atv-cing-*`, todas sem nenhum `ajustes`).
   Mais de 90 % da lista de atividades sem `ajustes` (126 de 442) é essa faixa.
3. Do lado `dificil` (menores) as únicas faltas são 3 atividades `atv-tesouro-v4-u1`, `-u3` e `-u8`, todas em rascunho (invisíveis ao app).

### Linhas mais magras (dentro + 1 ano com ajuste, no máximo 3 opções)

| Idade | Linhas (dentro / com ajuste)                                                                                                                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7     | AR.MOD (2/1); DI.MAM (2/1); DI.RIT (2/1); EM.CON (2/0); EM.NOM (1/1); EM.REG (1/1)                                                                                                                 |
| 8     | AR.CAN (2/1); AR.DES (3/0); AR.MOD (1/1); AR.RIT (2/1); DI.MAM (1/1); DI.MFI (2/1); DI.RIT (1/1); DI.SEN (1/1); EM.CON (1/1); EM.NOM (0/1); EM.REG (0/1); EM.VAL (2/0); LG.LIT (1/2); MA.SEN (1/2) |

Essas linhas ficam pobres a 7 e 8 anos porque os marcos delas são de 2 a 5 anos ou porque a atividade existente termina cedo.
Cabe à #150 decidir o que criar; a auditoria só aponta onde.

## Lote 1 de correção (28 atividades)

Acrescentado `ajustes.facil` em 28 atividades de 2 a 3 anos (`atv-cad-*`), reaproveitando **só** variações que o próprio texto já
traz em "Para variar" ou nos passos (ex.: "Troquem: a criança faz em você"). Prioridade: linhas com poucas atividades aos 4 anos
(EM.REG, AR.RIT, DI.CAD, NM.VIV, EM.CON). Nenhum passo, material ou atividade novo.

Efeito aos 4 anos: pares liberados passaram de 53 para 86 (sem ajuste: 154 para 121). Linhas que ficaram sem pendência aos 4 anos:
AR.DES, AR.PIN, DI.SEN, EM.CON, MA.MED, NM.TEM.

### Fica para os próximos lotes

- **Limite do teste do sugestor.** Eram 30 atividades; duas (`atv-cad-cinco-respiracoes` e `atv-cad-um-quadro-por-um-minuto`) foram retiradas porque,
  com elas, `tests/sugestor-conteudo.test.ts` passa de 3 % para 3,5 % de sugestões fora da faixa (e 6 % na sessão de uma linha só). Liberar mais
  `ajustes` aumenta essas sugestões por definição; o teto de 3 % e 6 % é decisão de produto e fica com a dona (pergunta no PR). O lote atual já está perto do teto.
- 95 atividades de 2 a 3 anos ainda sem `ajustes.facil`: 22 pares em EM.REG, 9 em AR.CAN (rimas), e as `atv-cing-*` (inglês: LI.ESC, LI.CAN, LI.VOC).
  Nas rimas e nas atividades de colo/ninar (ex.: `cad-balancar-cantar`, `cad-historia-de-ninar`) o texto **não traz** uma versão mais exigente;
  inventá-la seria conteúdo novo. Sugestão: deixar sem `facil` (a criança de 4 anos recebe outra atividade da linha) ou decidir caso a caso com a dona.
- Itens em rascunho (`atv-tesouro-v4-*`) ficam fora até serem aprovados.

## Observação sobre revisão

As 28 atividades já estão `aprovado`. Marcar `rascunho` as esconderia do app, então o estado foi mantido; o merge desta PR pela dona é a aprovação do lote
(fluxo do `app/content/README.md`). Conferência por profissional de saúde: nenhum texto novo trata de saúde além do que já estava aprovado.
