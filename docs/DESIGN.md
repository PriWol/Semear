# DESIGN: identidade visual do Semear

Referência **obrigatória** para telas do app e folhas impressas. Direção escolhida pela dona do produto:
**A · Caderno de botânica** (estória #14; decisão no [ADR 0014](adr/0014-direcao-visual-caderno-de-botanica.md)).
Protótipo de referência: `prototipos/design/direcoes-visuais.html`. Aplicação nas telas: #41. Nas folhas: #42.
Ilustrações: #24.

## Princípios

1. **Moderno e clássico:** papel marfim, serifa de livro nos títulos, gravura botânica como ornamento.
2. **Calmo:** pouca cor, muito respiro, nenhum elemento que dispute a atenção com a atividade.
3. **Imprimível:** o que vai para a folha da criança é preto e branco e gasta pouca tinta (§5.8).
4. **Acessível:** todo texto passa no contraste AA (≥ 4,5:1), conferido por `app/tests/tokens.test.ts`.

## Tokens

Fonte única: [`app/src/tokens.css`](../app/src/tokens.css), carregada pelo app e embutida no pacote impresso,
com os mesmos nomes. Nunca escreva cor, fonte ou medida solta no CSS: use `var(--s-…)`. Para mudar um valor,
mude o token e o teste de contraste.

| Token                           | Valor                        | Uso                                                           |
| ------------------------------- | ---------------------------- | ------------------------------------------------------------- |
| `--s-fundo`                     | `#f8f5ee`                    | fundo da página (marfim)                                      |
| `--s-papel`                     | `#fffdf8`                    | cartões e folhas                                              |
| `--s-tinta`                     | `#1e2b23`                    | texto principal                                               |
| `--s-suave`                     | `#5d6a61`                    | texto secundário                                              |
| `--s-linha`                     | `#e4ddcd`                    | filetes e bordas (decorativo, não carrega informação sozinho) |
| `--s-principal` / `-claro`      | `#355e45` / `#e3ece3`        | verde-musgo: botões, links, títulos                           |
| `--s-destaque`                  | `#b8862f`                    | ocre, **só decorativo** (contraste 3,2:1 sobre papel)         |
| `--s-destaque-texto` / `-claro` | `#7a5a1e` / `#f6ecd8`        | ocre escuro para **texto** e selos                            |
| `--s-alerta` / `-claro`         | `#9c4a33` / `#f7e4dc`        | terracota: avisos e erros                                     |
| `--s-fonte-titulo`              | Fraunces, Georgia, serif     | títulos (h1 a h3)                                             |
| `--s-fonte-texto`               | Inter, system-ui, sans-serif | texto corrido e interface                                     |
| `--s-raio` / `--s-raio-p`       | 14 px / 10 px                | cartões / botões e campos                                     |
| `--s-espaco-1` a `-6`           | 0,25 a 2 rem                 | espaçamento (escala de 4 pt)                                  |
| `--s-sombra`                    | sombra suave                 | só em cartões elevados                                        |

Na folha da criança a letra **não** muda: Andika (bastão e script) e Playwrite BR (cursiva), §5.8.

## Contraste conferido (WCAG 2.1 AA)

| Texto                  | Fundo                   | Razão       |
| ---------------------- | ----------------------- | ----------- |
| tinta                  | fundo / papel           | 13,5 / 14,5 |
| suave                  | fundo / papel           | 5,2 / 5,6   |
| principal              | fundo / principal-claro | 6,8 / 6,1   |
| papel (botão primário) | principal               | 7,3         |
| destaque-texto         | destaque-claro / papel  | 5,4 / 6,2   |
| alerta                 | alerta-claro / papel    | 5,0 / 6,0   |

O ocre `--s-destaque` e a linha `--s-linha` **nunca** são cor de texto.

## Tipografia

- Títulos em Fraunces (peso 400 a 600); texto em Inter 400, 500 e 600. Corpo mínimo de 16 px no app.
- Entrelinha de 1,5 no texto corrido; 1,25 nos títulos.
- Texto em português com no máximo ~65 caracteres por linha.

## Largura e medida de leitura (#176)

- **Conteúdo:** ocupa a largura da janela até o teto `--s-largura-app` (100rem, 1600 px); acima disso fica centralizado.
  A margem lateral é `--s-margem-pagina` (16 px no celular, até 32 px em janela larga) e vale também para o topo, para o menu
  e o conteúdo começarem na mesma linha. Em telas de até 400 px a margem continua a do celular (12 px no conteúdo, 8 px no topo).
- **Medida de leitura:** texto corrido, descrições e campos de formulário não passam de `--s-medida-leitura` (65ch), por mais larga
  que seja a janela. É a largura do bloco de texto que se limita, não a do cartão.
- **Largura limitada exige decidir o que ocupa o espaço restante:** painel de apoio, cartões lado a lado ou campos em colunas;
  nunca deixar a metade do cartão vazia. Em janela larga (a partir de 64rem):
  - **Painel de apoio** (`.com-apoio`): formulário à esquerda e um `<aside>` com `aria-label` à direita, depois dele no DOM. Em
    Nova sessão o painel é a sugestão de sessão (`#area-proposta`, vazio não ocupa espaço; no celular ela segue abaixo do
    formulário). Em Família é o Guia das vertentes (`.apoio-solto`, que some abaixo de 64rem porque só complementa).
  - **Cartões lado a lado:** Ajustes tem a coluna principal (Família, Aviso diário, Cópia, Cuidado) e uma lateral com Material de
    apoio e Sobre o Semear. No DOM o Cuidado continua por último.
  - **Campos em colunas** (`.formulario-colunas`, mínimo `--s-largura-campo-min`): Cadastro da criança e Semana sem plano; botão,
    ações e alertas ocupam a linha cheia.
  - No celular tudo vira uma coluna, sem rolagem lateral.
- **Listas longas** (Atividades, Acervo, sessões, dias da semana) viram grade: colunas de no mínimo `--s-largura-cartao-min`
  que se repartem sozinhas conforme a janela (1 coluna no celular).
- **Filtros** de Atividades: campos em linha, de no mínimo `--s-largura-filtro-min`; a busca ocupa a linha toda.
- **Botão principal** do cartão "hoje" e **tabela** de conteúdo têm limite de largura (`--s-medida-leitura` e `--s-largura-tabela`),
  para não virarem faixas de 1.500 px.
- O pacote de sessão e a impressão têm largura própria (A4) e não seguem estas regras.

## Ilustrações

- **Clássicas:** gravuras botânicas e naturalistas de **domínio público**, com fonte, licença e SHA-256
  registrados (mesmo cuidado do ADR 0011). Nada de ilustração gerada que imite artista vivo.
- **No app:** versão em cor suave sobre `--s-papel`, como ornamento (cabeçalhos, estados vazios, cartões).
  Nunca no lugar de um texto necessário.
- **Nas folhas:** só traço em preto e branco, sem preenchimento chapado, e fora da área de escrita da criança.
- **Em uso (ADR 0035):** girassol (boas-vindas), gladíolo (início sem criança) e tulipas (Biblioteca), em `app/public/gravuras/`, com
  variante de tinta clara para o tema escuro. Registro, SHA-256 e crédito em `app/src/gravuras.ts`; `alt=""` (ornamento).
- Substituem os emojis da interface. Exceção: emoji que a atividade usa como **conteúdo** (contar, circular).

## Folhas impressas (#42)

O pacote (roteiro, folhas da criança e ficha) usa os mesmos tokens do app: `gerar.ts` embute `tokens.css` e
`pacote.css` só usa `var(--s-*)` (teste `tests/estilos-pacote.test.ts`). Medidas do papel ficam em `mm` e `pt`;
na tela o corpo é `--s-texto-p` (16 px).

- **Fontes:** títulos do educador em Fraunces 600, texto em Inter, com Georgia e system-ui como alternativas (offline o
  pacote continua legível). Uma só `<link>` do Google Fonts, nos mesmos hosts que a CSP já permite. **Não embutimos
  fonte em base64**: exigiria `font-src data:` (afrouxar a CSP) e incharia cada pacote. Fonte local fica como melhoria futura.
  A letra da criança segue Andika ou Playwrite BR (§5.8), sem mudança.
- **Paleta das folhas:** rodízio de tons dos tokens (`--s-principal-claro`, `--s-destaque-claro`, `--s-alerta-claro`,
  `--s-papel`). Na tela o tom preenche o item; **no papel o fundo some** e a moldura em `--s-tinta` com
  `--s-borda-marcada` separa os itens (carta, conta, minicesto, ligar). Filetes e separadores em `--s-suave` com `--s-borda`.
  `--s-linha` e `--s-destaque` são só decoração: não carregam informação na impressão.
- **P&B e tinta:** sem `print-color-adjust`; pontos de ligar e bolinhas do quadro de dez viram texto (●), que sai mesmo
  sem "imprimir fundos". O tom nunca é a única pista: número, rótulo e posição dizem o mesmo.
- **Texto no papel:** só `--s-tinta` ou `--s-suave`; título do educador em tinta com filete inferior (o verde-musgo é só da tela).
- **Ornamento botânico:** só SVG inline de gravura em traço, **apenas na ficha e no roteiro**, nunca na folha da criança,
  um por documento, altura máxima `--s-gravura-p` e a ficha continua em 1 página. Hoje as gravuras de `app/public/gravuras/`
  existem só em WebP colorido (ADR 0035), então **a #42 fecha sem ornamento**; falta estória "gravura em traço (SVG) para impressão".

## Ícones e tom de voz

- Ícones de linha fina **Phosphor, peso regular** (1,5 px a 24 px), copiados como SVG (ADR 0034): use `icone('nome')` de `app/src/ui/icones.ts`, nunca um emoji.
- Cor herdada do texto (`currentColor`), em geral `--s-principal` ou `--s-suave`. Tamanho só pelos tokens `--s-icone` (1,25 rem, junto ao texto) e `--s-icone-g` (2 rem, destaque).
- Ícone ao lado de texto é decorativo (`aria-hidden`); ícone **sozinho** leva `aria-label` (`icone('x', { rotulo })`). O alvo de toque é do botão (ao menos `--s-alvo-toque`), não do desenho. Nunca só o ícone como pista. Todo `select` e `input` tem a altura do token, inclusive fora de `.formulario` (ficha "Para quem imprimir", plano "O que imprimir"); `e2e/alvos-toque.spec.ts` vigia 44 px em 320, 390 e 1280 px (#243).
- Na folha impressa: só preto, sem preenchimento chapado, fora da área de escrita. Emoji que é conteúdo (rostinhos do "circule", atividades) fica.
- Voz acolhedora e direta, sem infantilizar o educador nem exigir termos técnicos. A criança nunca usa o app.

## Faça e não faça

| Faça                                                                                                                                                                                                                            | Não faça                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `color: var(--s-tinta)`                                                                                                                                                                                                         | `color: #222`                                           |
| Ocre escuro (`--s-destaque-texto`) em selos de texto                                                                                                                                                                            | Texto em `--s-destaque`                                 |
| Folha da criança em preto e branco                                                                                                                                                                                              | Fundo colorido ou sombra na folha                       |
| Uma ilustração por tela, como respiro                                                                                                                                                                                           | Ilustração atrás de texto                               |
| Margem de impressão ≥ 8 mm                                                                                                                                                                                                      | Conteúdo encostado na borda                             |
| Opção selecionável (checkbox, rádio) com a linha toda tocável: fundo `--s-papel`, borda `--s-borda-campo` em `--s-borda-controle`; marcada, fundo `--s-principal-claro` e borda `--s-borda-marcada` em `--s-principal` (TEL-13) | Só a caixinha como alvo de toque, ou marcar só pela cor |
| Filtros recolhidos num botão "Filtros (N)" (sempre fechado ao abrir), com a busca à vista (TEL-4)                                                                                                                               | Filtros abrindo sozinhos e empurrando a lista           |

## Modo escuro

Automático, segue o aparelho (`prefers-color-scheme: dark`), sem botão (ADR 0033). Segundo conjunto dos mesmos tokens em `app/src/tokens-escuro.css`:
fundo grafite-esverdeado `#1b201c`, papel `#242a25`, tinta marfim `#ebe6d9`, verde-musgo clareado `#8fbf9f`, ocre `#d4a547`, terracota `#eb9a82`; sem preto nem branco puros.
Contraste AA conferido em `tests/tokens.test.ts` para os dois temas. A **folha** (prévia do pacote, impressão e arquivo baixado) é sempre clara: papel não escurece.
