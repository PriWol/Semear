# 0045. A v1 fica em priwol.github.io/Semear/, sem landing em domínio próprio

- **Status:** Proposto (decisão de produto: só a dona mescla, ADR 0044)
- **Data:** 2026-12-08

## Contexto
A estória #4 renova a tela inicial (`#/`) como a "landing" da v1 e acrescenta as marcas de compartilhamento
(`og:image`, `og:url`, `twitter:card`) para o link aparecer bem no WhatsApp. Essas marcas exigem endereço
**absoluto**, porque os aplicativos que leem o link não resolvem endereço relativo (o `base` do Vite é `./`).
Logo, é preciso fixar qual é o endereço da v1. O app é publicado no GitHub Pages (ADR 0009).

## Opções consideradas
1. **Ficar em `priwol.github.io/Semear/` na v1.** Sem custo, sem DNS, sem site separado; o endereço é longo.
2. **Domínio próprio já na v1 (e landing separada).** Endereço curto e de marca, mas custa registro, DNS,
   um segundo site para manter, e exige tratar a migração de dados: o IndexedDB é guardado por origem, então
   trocar de endereço deixa os dados da família no endereço antigo (estória #34).
3. **Rota `/app/` com landing na raiz.** Dois lugares para manter e mais superfície de teste, sem ganho para a v1.

## Decisão
A v1 fica em `https://priwol.github.io/Semear/`. A tela inicial do próprio app é a landing; não há site separado
nem rota `/app/`. As URLs absolutas de `og:image` e `og:url` em `app/index.html` usam esse endereço.
**Domínio próprio é decisão futura**, a ser tomada numa estória própria (#34), não nesta.

## Consequências
- Fácil: nenhum custo ou infraestrutura nova; a mesma publicação do ADR 0009 serve a landing.
- Custo de uma troca futura: atualizar as URLs de `og:*` e `twitter:*` em `app/index.html` e o `base` quando
  necessário; e, antes de mudar de origem, **avisar a família para guardar uma cópia** (backup), pois o
  IndexedDB não acompanha a mudança de endereço.
- O WhatsApp guarda o cartão do link por endereço: ao trocar a imagem, mude o endereço dela (`?v=2`).
