# 0040. Remover a família de exemplo do app

- **Status:** Aceito (substitui em parte o ADR 0013)
- **Data:** 2026-11-29

## Contexto
O ADR 0013 criou a **família de exemplo** (#39): um botão nas boas-vindas carregava Ana e Theo, fictícios, para
explorar o app sem cadastrar nada, e um marcador `exemplo: true` em cada registro permitia apagar só o exemplo. O
custo cresceu: faixa em todas as telas, avisos nos cadastros, bloco "Apagar o exemplo" nos Ajustes, regras de
"família mantida", nome fictício zerado (D12), regras de backup e do lembrete. Em 29/11/2026 a dona do produto
decidiu (estória #181): **"Não quero que haja opção de exemplo."** Ainda não há famílias reais usando o app.

## Opções consideradas
1. **Manter o exemplo como está:** contraria a decisão da dona e mantém a complexidade.
2. **Esconder o botão e manter o resto:** deixa código morto e o marcador no banco.
3. **Remover do app e manter a família fictícia só como dado de teste, fora do código publicado.**

## Decisão
Opção 3.
- O app não oferece exemplo em lugar nenhum: sem botão nas boas-vindas (só "Começar"), sem faixa, sem avisos nos
  cadastros, sem "Apagar o exemplo" nos Ajustes (fica só "Apagar todos os dados"). Somem `carregarExemplo`,
  `apagarExemplo`, `EDUCADOR_EXEMPLO` e o campo `exemplo?: true` de `Familia`, `Crianca` e `Sessao`.
- A família fictícia vive só nos testes: `app/tests/suporte/familia-teste.ts` (`criarFamiliaDeTeste` e
  `semearFamiliaDeTeste`, que grava pelos métodos públicos do repositório). Fora de `src/`, não entra no build. Os
  e2e a restauram por uma cópia de teste pelo caminho normal de Ajustes (`e2e/dados-exemplo.ts`, #181 PR 1). Os ids
  (`exemplo-ana`…) e as datas continuam os mesmos, para os testes não mudarem de comportamento.
- **Backup (dado de fora):** o `validarBackup` **recusa** a cópia em que qualquer registro (família, criança ou
  sessão) traga o campo `exemplo`, com a mensagem "Esta cópia vem da antiga família de exemplo e não pode ser
  importada." Não aceitamos nem tiramos o campo em silêncio: a pessoa fica sabendo por que a cópia não entrou.
- **Quem já tem o exemplo carregado no aparelho** (só a dona e os testes; não há famílias reais): o caminho é
  **Ajustes, "Apagar todos os dados deste aparelho"**. Não há migração: os registros antigos continuam no banco com
  o campo `exemplo`, que o app ignora, até serem apagados.
- O lembrete de backup (`precisaLembreteBackup`) passa a olhar só se há criança cadastrada. A pendência "família sem
  nome" continua valendo (ex.: cópia com o nome vazio), só deixa de ter o "Apagar exemplo" como origem.

## Consequências
- Mais fácil: menos telas, menos regras de borda e nenhum dado fictício que possa se misturar ao de uma família real.
- Mais difícil: não há demonstração de um toque. O roteiro de teste manual do site publicado passa a pedir
  cadastro (ou uma cópia de teste restaurada em Ajustes). Mostrar o app a alguém exige cadastrar uma família.
- Cópias exportadas durante a vida do exemplo não entram mais; quem precisar delas apaga o marcador à mão, ou
  recomeça com "Apagar todos os dados".
