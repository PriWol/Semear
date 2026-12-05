# Como contribuir com o Semear

Obrigado pelo interesse! O Semear é um app para famílias que educam em casa (crianças de 2 a 8 anos).
**A criança nunca usa o app.** Antes de mexer, leia o `CLAUDE.md` (regras do projeto) e `docs/JORNADA_SPEC.md`.

## Antes de abrir um PR
1. **Toda mudança parte de uma estória aprovada** (uma issue com o rótulo `aprovada`). Sem estória aprovada, o PR
   externo não será mesclado. Tem uma ideia? Abra uma issue descrevendo o problema; a dona do produto decide.
2. Combine na própria estória que você vai trabalhar nela, para ninguém duplicar esforço.

## Como abrir
```bash
git clone https://github.com/PriWol/Semear.git && cd Semear/app
npm ci
npm run dev
```
1. Crie uma branch a partir do `main` (se não for do time, faça um fork).
2. Escreva primeiro os testes que descrevem o comportamento, depois o código.
3. Antes de commitar, rode dentro de `app/`: `npm run check` (tipos, lint, formatação e testes) e
   `npm run test:e2e` se mudou um fluxo de tela.
4. Abra o PR e ponha no corpo `Closes #N` (ou `Refs #N` se só avança a estória).

## O que a CI exige
Dois checks precisam ficar verdes: **Tipos, lint, testes e build** e **Testes ponta a ponta**.
PRs de branch do repositório também recebem uma prévia e a revisão dos agentes (Dev B, QA, Designer e
Segurança/Privacidade). PRs vindos de fork **não** ganham prévia nem revisão automática; um mantenedor revisa à mão.

## Privacidade (inegociável)
- Dados da criança (nome, nascimento, marcos, sessões) **ficam no aparelho**. Nada de envio para servidor,
  analytics ou serviço externo.
- Todo dado vindo de fora (backup importado, conteúdo) é validado antes de usar.
- Nada de dependência nova sem justificar no PR.

## Estilo
Nomes do domínio em português (`marco`, `linha`, `pacote`), TypeScript estrito, sem `any`. Telas seguem
`docs/DESIGN.md` e os tokens `--s-*`. Comentários explicam o porquê.

## Quem mescla
Só a dona do produto mescla. Conteúdo pedagógico, telas, `.github/`, dependências, backup/importação e dados
precisam do OK dela.
