# ADRs: registros de decisão de arquitetura

Um ADR (_Architecture Decision Record_) é uma página curta que responde: **"por que fizemos assim?"**.
Cada um tem contexto, opções consideradas, decisão e consequências. ADRs não são apagados:
quando uma decisão muda, cria-se um novo ADR que **substitui** o anterior.

| #                                                                        | Decisão                                                               | Status                                   |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------- |
| [0001](0001-vite-typescript-pwa.md)                                      | Reconstruir o app com Vite + TypeScript, como PWA                     | Aceito                                   |
| [0002](0002-local-first-indexeddb.md)                                    | Dados no aparelho com IndexedDB (`idb`) atrás de um repositório       | Aceito                                   |
| [0003](0003-camadas-nucleo-funcional.md)                                 | Camadas com núcleo funcional (domínio puro)                           | Aceito                                   |
| [0004](0004-pacote-html-impressao.md)                                    | Pacote de sessão como HTML + impressão do navegador                   | Aceito                                   |
| [0005](0005-conteudo-json-versionado.md)                                 | Conteúdo curado em JSON versionado e validado por testes              | Aceito                                   |
| [0006](0006-piramide-de-testes-e-ci.md)                                  | Pirâmide de testes e CI obrigatória                                   | Aceito                                   |
| [0007](0007-revisao-por-agentes.md)                                      | Revisão por dois agentes + aprovação humana; PR único da v1           | Aceito                                   |
| [0008](0008-roteamento-por-hash.md)                                      | Roteamento por hash (`#/`)                                            | Aceito                                   |
| [0009](0009-publicacao-github-pages.md)                                  | Publicação do app no GitHub Pages via GitHub Actions                  | Aceito                                   |
| [0010](0010-modelo-de-negocio-livre-familia.md)                          | Modelo de negócio: plano Livre + assinatura por família               | Aceito                                   |
| [0011](0011-colecao-editorial-tesouro-marina.md)                         | Coleção editorial impressa em `tesouro-marina/`, fora do app          | Aceito                                   |
| [0012](0012-versao-visivel-e-atualizacao-com-aviso.md)                   | Versão visível no app e atualização com aviso                         | Aceito                                   |
| [0013](0013-familia-de-exemplo-com-marcador-por-registro.md)             | Família de exemplo com marcador por registro                          | Aceito, em parte substituído pelo 0040 |
| [0014](0014-direcao-visual-caderno-de-botanica.md)                       | Direção visual "Caderno de botânica" e tokens compartilhados          | Aceito                                   |
| [0015](0015-tesouro-na-biblioteca-do-app-e-atividades-complementares.md) | Tesouro na biblioteca do app e atividades complementares              | Aceito                                   |
| [0016](0016-acervo-gratuito-catalogo-offline.md)                         | Acervo gratuito como catálogo curado offline                          | Aceito                                   |
| [0017](0017-orientacao-para-os-pais-obrigatoria-em-todo-marco.md)        | Orientação para os pais é obrigatória em todo marco                   | Aceito                                   |
| [0018](0018-reproducoes-de-obras-de-arte-no-volume-5.md)                 | Reproduções de obras de arte no Volume 5 (Commons e acervos abertos)  | Aceito                                   |
| [0019](0019-pranchas-de-naturalistas-no-volume-6.md)                     | Pranchas de naturalistas e motivos novos no Volume 6                  | Aceito                                   |
| [0020](0020-fontes-e-ilustracao-do-volume-7.md)                          | Fontes de letra, melodia e ilustração do Volume 7 (Primeiras línguas) | Aceito                                   |
| [0021](0021-caderno-de-atividades-para-2-anos.md)                        | Caderno de atividades para crianças de 2 anos                         | Aceito (conferência manual antes da venda) |
| [0022](0022-csp-no-app-e-previa-em-pagina-propria.md)                    | CSP no app e prévia do pacote em página própria                       | Aceito                                   |
| [0023](0023-faixa-etaria-de-2-a-8-anos.md) | Faixa etária de 2 a 8 anos | Aceito (conteúdo pendente) |
| [0024](0024-dominio-formacao-e-regulacao-emocional.md) | Domínio de formação e regulação emocional | Aceito (revisão pendente) |
| [0025](0025-plano-semanal.md) | Plano semanal guardado no aparelho | Aceito |
| [0026](0026-caderno-de-ingles-para-2-anos.md) | Caderno de inglês para crianças de 2 anos | Aceito (conferência manual antes da venda) |
| [0027](0027-modelo-de-assinatura-revisado.md) | Modelo de assinatura revisado: preço por faixa e plano Livre reduzido | Aceito (aprovação pendente) |
| [0028](0028-aplicativo-nativo-e-lembretes-locais.md) | Aplicativo nativo e lembretes agendados no aparelho | Aceito |

| [0029](0029-processo-ai-sdlc.md) | Processo AI-SDLC com 8 agentes e dois portões humanos | Aceito |
| [0030](0030-registro-de-sessao-sem-mudar-estado.md) | Registro de sessão grava observação e nunca muda o estado do marco | Aceito |
| [0031](0031-integridade-dos-pdfs-do-tesouro-no-deploy.md) | Integridade (sha256) dos PDFs do Tesouro no deploy | Proposto |
| [0032](0032-volume-8-primeira-versao-menor.md) | Volume 8 em primeira versão menor, em dois PRs | Aceito |
| [0033](0033-modo-escuro-automatico.md) | Modo escuro automático em arquivo de tokens separado | Aceito |
| [0034](0034-icones-de-linha-fina-phosphor.md) | Ícones de linha fina: Phosphor (MIT), SVG copiados sem dependência | Aceito |
| [0035](0035-gravuras-botanicas-de-dominio-publico-nas-telas.md) | Gravuras botânicas de domínio público nas telas | Aceito |
| [0036](0036-gerador-de-sessao-v2.md) | Gerador de sessão v2 (etapa 1): duração por atividade e mistura de áreas | Aceito |
| [0037](0037-conferencia-profissional-como-dado.md) | Conferência profissional como dado, com selo único na tela | Aceito |
| [0038](0038-quadro-de-verificacoes-humanas.md) | Quadro de verificações humanas e retro semanal | Proposto |
| [0039](0039-e2e-instavel-visivel.md) | Teste e2e instável fica visível no resumo do CI | Proposto |
| [0040](0040-remover-familia-de-exemplo.md) | Remover a família de exemplo do app (dados fictícios só em teste) | Aceito |
| [0041](0041-estoria-so-de-codigo-sem-aprovacao.md) | Estória só de código não passa pelos portões da dona | Aceito |
| [0042](0042-previa-por-pr-no-cloudflare-pages.md) | Prévia por PR no Cloudflare Pages | Aceito |
| [0043](0043-processo-to-be-da-retro-194.md) | Processo proposto pela retro #194: mock antes do código, perguntas com prazo e mescla com portão duro | Aceito |
| [0044](0044-delegacao-de-mescla-conteudo-e-visual.md) | Delegação de mescla: conteúdo em rascunho e PR visual | Aceito |
| [0045](0045-v1-fica-em-priwol-github-io-semear.md) | A v1 fica em priwol.github.io/Semear/, sem landing em domínio próprio | Proposto |
| [0046](0046-nunca-bloquear-no-humano.md) | Nunca bloquear no humano: levar ao portão, seguir em frente e decisão provisória reversível | Aceito |

Modelo para um novo ADR: copie `0000-modelo.md`.
