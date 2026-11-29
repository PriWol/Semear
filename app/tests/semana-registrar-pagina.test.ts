import { beforeEach, describe, expect, it } from 'vitest';
import { abrirRepositorio, type Repositorio } from '../src/dados/repositorio';
import type { Contexto } from '../src/ui/app';
import { paginaSessaoRegistrar } from '../src/pages/sessao-registrar';
import { paginaSemana } from '../src/pages/semana';
import { ROTAS } from '../src/rotas';
import { criarRotas } from '../src/ui/app';
import type { PlanoSemana } from '../src/domain/semana';
import { AGORA, crianca, familia, indiceBase } from './fabricas';

// "Registrar como foi" no plano da semana (#142, PRE-5): o dia vira rascunho em memória e só o Salvar grava.
const idx = indiceBase();
let repo: Repositorio;
let n = 0;

const plano = (): PlanoSemana => ({
  id: 'p1',
  criancaId: 'c1',
  inicio: '2026-10-12', // AGORA é quarta 14/10/2026, semana de 12/10
  criadoEm: AGORA,
  rotina: { dias: ['qua', 'sex'], duracaoMin: 40 },
  dias: [
    {
      dia: 'qua',
      data: '2026-10-14',
      duracaoMin: 40,
      atividadeIds: ['atv-fon-1'],
      livroId: null,
      feito: false,
    },
    {
      dia: 'sex',
      data: '2026-10-16',
      duracaoMin: 40,
      atividadeIds: [],
      livroId: null,
      feito: false,
    },
  ],
});

const ctx = (): Contexto => ({
  repo,
  idx,
  agora: () => AGORA,
  ir: () => undefined,
  atualizar: async () => undefined,
  avisar: () => undefined,
});

beforeEach(async () => {
  repo = await abrirRepositorio(`semana-registrar-${++n}`);
  await repo.salvarFamilia(familia());
  await repo.salvarCrianca(crianca({ id: 'c1', nome: 'Ana' }));
  await repo.salvarPlano(plano());
});

const abrir = (extra: Record<string, string> = {}) =>
  paginaSessaoRegistrar(ctx(), { id: 'c1', dia: 'qua', semana: 'esta', ...extra });

describe('rota /semana/:id/dia/:dia/registrar', () => {
  it('existe e vem antes de /semana/:id', () => {
    const quem = (c: string) => criarRotas(ROTAS).find((r) => r.padrao.test(c))?.fabrica;
    expect(quem('/semana/c1/dia/qua/registrar')).toBe(paginaSessaoRegistrar);
    expect(quem('/semana/c1')).toBe(paginaSemana);
  });
});

describe('ficha do dia sem sessão ligada', () => {
  it('abre a ficha sem gravar nenhuma sessão e Cancelar volta ao plano', async () => {
    const h = (await abrir()).conteudo.valor;
    expect(h).toContain('Como foi a sessão?');
    expect(h).toContain('href="#/semana/c1?semana=esta"');
    expect(h).toContain('Salvar registro');
    expect(await repo.sessoes()).toEqual([]);
  });

  it('dia inválido, fora do plano ou sem atividade: não encontrado', async () => {
    await expect(abrir({ dia: 'xxx' })).rejects.toThrow();
    await expect(abrir({ dia: 'sex' })).rejects.toThrow();
    await expect(abrir({ dia: 'seg' })).rejects.toThrow();
    await expect(abrir({ id: 'nada' })).rejects.toThrow();
  });

  it('dia ligado a uma sessão excluída (4c): continua feito e a ficha abre pelo rascunho', async () => {
    await repo.salvarPlano({
      ...plano(),
      dias: plano().dias.map((d) =>
        d.dia === 'qua' ? { ...d, feito: true, sessaoId: 'sumiu' } : d,
      ),
    });
    const semana = (await paginaSemana(ctx(), { id: 'c1', semana: 'esta' })).conteudo.valor;
    expect(semana).toContain('Registrada ✓'); // feito à mão segue valendo
    expect(semana).not.toContain('Corrigir registro'); // sem sessão fantasma
    expect(semana).toContain('href="#/semana/c1/dia/qua/registrar?semana=esta"');
    expect((await abrir()).conteudo.valor).toContain('Como foi a sessão?');
  });
});

describe('plano da semana: lembrete e botões', () => {
  it('dia com atividade mostra Registrar como foi (primário) e o lembrete antes de marcar', async () => {
    const h = (await paginaSemana(ctx(), { id: 'c1', semana: 'esta' })).conteudo.valor;
    expect(h).toMatch(
      /class="botao primario" href="#\/semana\/c1\/dia\/qua\/registrar\?semana=esta"/,
    );
    expect(h).toContain('Marcar como feito é só um lembrete: não grava o que Ana fez.');
    // dia sem atividade: sem Registrar como foi
    expect(h.match(/Registrar como foi<\/a>/g)).toHaveLength(1);
  });
});
