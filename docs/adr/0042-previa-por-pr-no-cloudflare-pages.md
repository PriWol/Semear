# 0042. Prévia por PR no Cloudflare Pages

- **Status:** Aceito (complementa o ADR 0038 e o ADR 0009)
- **Data:** 2026-11-29

## Contexto
O quadro (ADR 0038) tem a coluna "Testando", mas só havia o site publicado para a dona abrir, e só depois da mescla. Ela pediu
um ambiente para testar **antes** de mesclar. No GitHub Pages isso não é seguro: todos os sites de `priwol.github.io` dividem a
mesma origem do navegador, e os dados das famílias (IndexedDB) ficam guardados por origem. Uma prévia ali leria e poderia
estragar os dados reais.

## Opções consideradas
1. Prévia no GitHub Pages, em subcaminho: mesma origem, enxerga os dados reais. Descartada.
2. Domínio próprio com subdomínio de teste (#34): limpo, mas depende de compra e decisão que ainda não aconteceram.
3. **Cloudflare Pages com um endereço por PR** (`pr-N.<projeto>.pages.dev`): cada endereço é uma origem própria, com banco
   vazio, grátis, e sem tocar no site publicado. Escolhida pela dona em 29/11.

## Decisão
- Workflow `previa-pr.yml`: para todo PR de branch deste repositório, compila o app e o publica no Cloudflare Pages; o PR recebe um
  comentário com o endereço.
- Segurança (repositório público): `pull_request_target` (roda o arquivo do `main`); o job que executa o código do PR não tem
  segredo; o job que tem o token só envia arquivos estáticos já compilados; fork nunca recebe prévia; o token fica no Environment
  `previa` e é restrito a **editar Cloudflare Pages** (nada além).
- Privacidade: o app é estático e continua sem enviar dado de família a lugar nenhum; a prévia começa sem dados e não
  se conecta ao site publicado. O Cloudflare só hospeda os arquivos do app (HTML, JS, CSS), sem dados de famílias. As prévias levam
  cabeçalho `noindex`. Os PDFs do Tesouro não vão na prévia.
- Quando o PR é mesclado ou fechado a prévia pode ser apagada à mão no painel; o plano grátis cobre o volume atual.

## Consequências
- A dona abre e usa a mudança antes de mesclar; "Testando" passa a significar "tem endereço para testar".
- Passa a existir uma dependência externa de hospedagem (só de teste). O site publicado continua no GitHub Pages (ADR 0009).
- Se o token vazar, quem o tiver pode publicar páginas na conta Cloudflare dela, mas não lê dados de famílias (não há dados lá).
  Mitigação: token com escopo mínimo, validade curta e rotação a cada 90 dias, junto com o `PROJECT_TOKEN`.
