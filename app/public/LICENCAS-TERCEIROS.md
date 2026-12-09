# Licenças de terceiros

O Semear inclui, copiados para o código (`app/src/ui/icones.ts`), desenhos de ícones de terceiros.
Este arquivo é publicado junto com o app (`LICENCAS-TERCEIROS.md`, na raiz do site) e guarda o aviso
de copyright e a licença exigidos. Registro da decisão: `docs/adr/0034-icones-de-linha-fina-phosphor.md`.

## Phosphor Icons (peso "regular")

- Origem: https://github.com/phosphor-icons/core (pacote `@phosphor-icons/core`, versão 2.1.1, commit 2b75f3ad)
- Uso: 26 SVGs de `assets/regular/`, sem alteração nos desenhos
- Licença: MIT

```
MIT License

Copyright (c) 2023 Phosphor Icons

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Imagem de compartilhamento do link (`compartilhar.png`)

Imagem 1200x630 usada só em `<meta property="og:image">` (cartão do link no WhatsApp e em outros apps; a
página não a carrega). Gerada por `app/scripts/og_imagem.py`, fora do build. Registro: `app/src/gravuras.ts`
(`IMAGEM_COMPARTILHAR`) e `tests/compartilhar.test.ts`.

- Gravura: Basilius Besler, _Flos Solis prolifer_ (girassol), _Hortus Eystettensis_, 1640. Domínio público
  (autor falecido em 1629). Digitalização: Missouri Botanical Garden (Biodiversity Heritage Library), no
  Internet Archive: https://archive.org/details/mobot31753003651095/page/n222
  SHA-256 do original: `f02a39e3267a85dd057e53e8168064ba4700ad5bfc90c7f0abf6e4f27f726952`. Tratamento próprio
  (a mesma gravura do girassol da tela inicial, ADR 0035).
- Texto da imagem: fonte Fraunces, Copyright 2018 The Fraunces Project Authors
  (https://github.com/undercasetype/Fraunces), licença SIL Open Font License 1.1
  (https://openfontlicense.org). A OFL permite usar a fonte, inclusive em imagens, sem pagar; o nome
  reservado não é usado como nome de produto.
- SHA-256 do PNG gerado: `3023b487a11a915701e529244c3bdb71c70f6e54d1eecdd141c46596fb55edf6`.
