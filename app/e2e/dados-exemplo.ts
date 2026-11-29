import { expect, type Page } from '@playwright/test';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSAO_BACKUP, type Backup } from '../src/dados/repositorio';
import { criarIndice, type IndiceConteudo } from '../src/domain/conteudo';
import { criarFamiliaDeTeste } from '../tests/suporte/familia-teste';
import { estaPublicavel } from '../src/domain/revisao';
import type {
  Atividade,
  Conteudo,
  Dominio,
  ItemAcervo,
  Livro,
  Marco,
  Referencia,
} from '../src/domain/tipos';
import { abrirAjustes, confirmarTrazerCopia } from './ajustes-ajuda';

// #181: os e2e preparam os dados RESTAURANDO UMA CÓPIA DE TESTE pelo caminho normal de Ajustes ("Trazer uma
// cópia guardada"), não pelo botão "Explorar com uma família de exemplo". Assim a mesma preparação continua
// valendo depois que o exemplo sair do app, e a validação de importação do app roda de verdade.

const PASTA_CONTEUDO = resolve(dirname(fileURLToPath(import.meta.url)), '../content');

async function lerJson<T>(...partes: string[]): Promise<T> {
  return JSON.parse(await readFile(join(PASTA_CONTEUDO, ...partes), 'utf-8')) as T;
}

async function lerPasta<T>(pasta: string): Promise<T[]> {
  const nomes = (await readdir(join(PASTA_CONTEUDO, pasta))).filter((n) => n.endsWith('.json'));
  return Promise.all(nomes.sort().map((n) => lerJson<T>(pasta, n)));
}

/** Mesmo conteúdo que o app publica (`carregarConteudo`), lido do disco: `import.meta.glob` só existe no Vite. */
async function indiceDoConteudo(): Promise<IndiceConteudo> {
  const bruto: Conteudo = {
    dominios: (await lerJson<{ dominios: Dominio[] }>('dominios.json')).dominios,
    marcos: (await lerPasta<{ marcos: Marco[] }>('marcos')).flatMap((a) => a.marcos),
    atividades: await lerPasta<Atividade>('atividades'),
    livros: (await lerJson<{ livros: Livro[] }>('livros.json')).livros,
    acervo: (await lerJson<{ itens: ItemAcervo[] }>('acervo.json')).itens,
    referencias: (await lerJson<{ referencias: Referencia[] }>('referencias.json')).referencias,
  };
  return criarIndice({
    ...bruto,
    marcos: bruto.marcos.filter(estaPublicavel),
    atividades: bruto.atividades.filter(estaPublicavel),
    livros: bruto.livros.filter(estaPublicavel),
  });
}

/** Cópia de segurança (formato do app) com a família Marina: Ana de 5 anos, Theo de 7, 3 sessões (1 por registrar). */
export async function copiaDeExemplo(quando: Date): Promise<Backup> {
  const dados = criarFamiliaDeTeste(await indiceDoConteudo(), quando);
  return {
    app: 'semear',
    versao: VERSAO_BACKUP,
    exportadoEm: quando.toISOString(),
    familia: dados.familia,
    criancas: dados.criancas,
    estados: dados.estados,
    // Primeiro o posicionamento de cada marco, depois as observações das sessões registradas: a ordem do
    // histórico é o que o selo "parece pronto" lê (mesma ordem de `semearFamiliaDeTeste`).
    historico: [
      ...dados.estados.flatMap((e) =>
        Object.entries(e.estados).map(([chave, registro]) => ({
          criancaId: e.criancaId,
          chave,
          registro,
        })),
      ),
      ...dados.historico,
    ],
    sessoes: dados.sessoes,
  };
}

/**
 * Deixa o aparelho do teste com a família de exemplo (Marina, Ana e Theo) e termina na tela de Início.
 * Chame DEPOIS de `page.clock.install()`/`setFixedTime` e passe a mesma data em `quando`: as idades e os
 * dias das sessões saem do relógio do teste. Sem `quando`, usa o relógio atual.
 */
export async function semearComExemplo(
  page: Page,
  quando: Date = new Date(),
  /** muda a cópia antes de importar (ex.: acrescentar sessões); passa pela mesma validação do app */
  ajustar: (copia: Backup) => Backup = (copia) => copia,
): Promise<void> {
  await semearComCopia(page, ajustar(await copiaDeExemplo(quando)));
}

/** Cópia só com as crianças e sessões dadas (sem estados nem histórico), para montar casos de borda do Início. */
export async function copiaComCriancas(
  quando: Date,
  criancas: Backup['criancas'],
  sessoes: Backup['sessoes'],
): Promise<Backup> {
  return {
    ...(await copiaDeExemplo(quando)),
    criancas,
    estados: [],
    historico: [],
    sessoes,
  };
}

/** Restaura uma cópia qualquer pelo caminho normal de Ajustes e termina no Início. */
export async function semearComCopia(page: Page, copia: Backup): Promise<void> {
  // Pasta temporária com nome ASCII: o título do teste (com acento) no caminho do arquivo quebrava o seletor.
  const pasta = await mkdtemp(join(tmpdir(), 'semear-copia-'));
  try {
    const arquivo = join(pasta, 'copia-exemplo.json');
    await writeFile(arquivo, JSON.stringify(copia), 'utf-8');

    // Abre o app pelo início e vai a Ajustes pelo menu, como uma pessoa faria.
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Bem-vindo ao Semear' })).toBeVisible();
    await abrirAjustes(page);
    // O arquivo passa por `validarBackup` no app, como o de qualquer pessoa.
    await page.locator('#importar').setInputFiles(arquivo);
    await confirmarTrazerCopia(page);
    await expect(page.getByRole('heading', { name: 'Olá, Marina!' })).toBeVisible();
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}
