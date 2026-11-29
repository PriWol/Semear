import { beforeEach, describe, expect, it } from 'vitest';
import { carregarConteudo } from '../src/conteudo';
import { criarIndice } from '../src/domain/conteudo';
import { idadeInteira } from '../src/domain/datas';
import {
  abrirRepositorio,
  validarBackup,
  type Backup,
  type Repositorio,
} from '../src/dados/repositorio';
import { criarFamiliaDeTeste, EDUCADOR_TESTE, semearFamiliaDeTeste } from './suporte/familia-teste';
import { AGORA, crianca, familia, indiceBase } from './fabricas';

// Usa o conteúdo REAL: se um marco da família de teste sumir de app/content, este teste avisa.
const idx = criarIndice(carregarConteudo());
const HOJE = new Date(2026, 9, 14, 12); // 14/10/2026, horário local

describe('família de teste (ADR 0040)', () => {
  it('cria Ana com 5 anos e Theo com 7, a partir da data de hoje', () => {
    const { criancas } = criarFamiliaDeTeste(idx, HOJE);
    expect(criancas.map((c) => [c.nome, idadeInteira(c.nascimento, HOJE)])).toEqual([
      ['Ana', 5],
      ['Theo', 7],
    ]);
    // Um ano depois, as idades acompanham: o exemplo não "envelhece".
    const daquiUmAno = criarFamiliaDeTeste(idx, new Date(2027, 9, 14, 12));
    expect(
      daquiUmAno.criancas.map((c) => idadeInteira(c.nascimento, new Date(2027, 9, 14))),
    ).toEqual([5, 7]);
  });

  it('não cai num dia inexistente quando hoje é dia 31', () => {
    // 31/05/2026: Theo (7 anos e 3 meses) nasceria em "31/02/2019", que não existe.
    const { criancas } = criarFamiliaDeTeste(idx, new Date(2026, 4, 31, 12));
    expect(criancas.map((c) => c.nascimento)).toEqual(['2021-01-31', '2019-02-28']);
  });

  it('posiciona a Ana em LG.FON.04 e MA.SEN.06, com os anteriores consolidados', () => {
    const { estados } = criarFamiliaDeTeste(idx, HOJE);
    const ana = estados.find((e) => e.criancaId === 'exemplo-ana')?.estados ?? {};
    expect(ana['LG.FON.04']?.estado).toBe('em-desenvolvimento');
    expect(ana['LG.FON.03']?.estado).toBe('consolidado');
    expect(ana['MA.SEN.06']?.estado).toBe('em-desenvolvimento');
    expect(ana['MA.SEN.05']?.estado).toBe('consolidado');
    // Todos os marcos citados existem no conteúdo.
    for (const e of estados) {
      for (const chave of Object.keys(e.estados)) expect(idx.marco(chave)).toBeDefined();
    }
  });

  it('toda sessão usa uma atividade da trilha da própria criança', () => {
    const { sessoes } = criarFamiliaDeTeste(idx, HOJE);
    const linhasDe = { 'exemplo-ana': ['LG.FON', 'MA.SEN'], 'exemplo-theo': ['LG.FON', 'MA.SEN'] };
    for (const s of sessoes) {
      for (const id of s.atividadeIds) {
        const linhas = (idx.atividade(id)?.marcos ?? []).map((m) =>
          m.split('.').slice(0, 2).join('.'),
        );
        expect(linhas.some((l) => linhasDe[s.criancaId as keyof typeof linhasDe].includes(l))).toBe(
          true,
        );
      }
    }
  });

  it('cria 3 sessões no passado, com atividades publicadas e códigos únicos', () => {
    const { sessoes } = criarFamiliaDeTeste(idx, HOJE);
    expect(sessoes).toHaveLength(3);
    expect(new Set(sessoes.map((s) => s.codigo)).size).toBe(3);
    for (const s of sessoes) {
      expect(s.criadaEm < HOJE.toISOString()).toBe(true);
      for (const id of s.atividadeIds) expect(idx.atividade(id)?.autoria.status).toBe('publicado');
    }
  });

  it('não traz marcador de exemplo em nenhum registro', () => {
    const d = criarFamiliaDeTeste(idx, HOJE);
    expect(JSON.stringify(d)).not.toContain('"exemplo"');
  });

  it('não quebra se o conteúdo não tiver os marcos nem atividades do exemplo', () => {
    const d = criarFamiliaDeTeste(indiceBase({ atividades: [] }), HOJE);
    expect(d.criancas).toHaveLength(2);
    expect(d.sessoes).toEqual([]);
    expect(d.estados.find((e) => e.criancaId === 'exemplo-ana')?.estados['LG.FON.04']?.estado).toBe(
      'em-desenvolvimento',
    );
    expect(
      d.estados.find((e) => e.criancaId === 'exemplo-ana')?.estados['MA.SEN.06'],
    ).toBeUndefined();
  });
});

describe('semearFamiliaDeTeste: grava pelo repositório com os métodos públicos', () => {
  let repo: Repositorio;
  let n = 0;
  beforeEach(async () => {
    repo = await abrirRepositorio(`familia-teste-${++n}`);
  });

  it('grava família, crianças, jornada (com histórico) e sessões', async () => {
    await semearFamiliaDeTeste(repo, criarFamiliaDeTeste(idx, HOJE));
    expect((await repo.familia())?.educador).toBe(EDUCADOR_TESTE);
    expect((await repo.criancas()).map((c) => c.nome)).toEqual(['Theo', 'Ana']);
    expect((await repo.estados('exemplo-ana'))['LG.FON.04']?.estado).toBe('em-desenvolvimento');
    expect((await repo.historico('exemplo-ana')).length).toBeGreaterThan(0);
    expect(await repo.sessoes()).toHaveLength(3);
    expect(await repo.ultimoBackup()).toBeNull();
  });

  it('o backup da família de teste é válido e não leva marcador nenhum de exemplo', async () => {
    await semearFamiliaDeTeste(repo, criarFamiliaDeTeste(idx, HOJE));
    const texto = JSON.stringify(await repo.exportar(AGORA));
    expect(texto).not.toContain('"exemplo"');
    expect(() => validarBackup(JSON.parse(texto))).not.toThrow();
  });
});

// ADR 0040: cópias feitas quando o app ainda tinha a família de exemplo (marcador `exemplo`) são recusadas.
describe('importar cópia da antiga família de exemplo', () => {
  const MENSAGEM = 'Esta cópia vem da antiga família de exemplo e não pode ser importada.';
  let repo: Repositorio;
  let n = 0;
  beforeEach(async () => {
    repo = await abrirRepositorio(`copia-antiga-${++n}`);
  });

  it('recusa o marcador na família, na criança ou na sessão, com a mensagem clara', async () => {
    await semearFamiliaDeTeste(repo, criarFamiliaDeTeste(idx, HOJE));
    const base = JSON.parse(JSON.stringify(await repo.exportar(AGORA))) as Backup;
    const comMarcador = {
      familia: { ...base.familia, exemplo: true },
      criancas: base.criancas.map((c, i) => (i === 0 ? { ...c, exemplo: true } : c)),
      sessoes: base.sessoes.map((s, i) => (i === 0 ? { ...s, exemplo: true } : s)),
    };
    for (const campo of ['familia', 'criancas', 'sessoes'] as const) {
      const copia = { ...base, [campo]: comMarcador[campo] };
      expect(() => validarBackup(copia)).toThrow(MENSAGEM);
    }
  });

  it('recusa mesmo com o marcador adulterado (qualquer valor) e não apaga os dados atuais', async () => {
    await repo.salvarFamilia(familia());
    await repo.salvarCrianca(crianca({ id: 'real', nome: 'Lia' }));
    const base = await repo.exportar(AGORA);
    const adulterada = { ...base, criancas: [{ ...crianca(), exemplo: 'sim' }] };
    await expect(repo.importar(adulterada as unknown as Backup)).rejects.toThrow(MENSAGEM);
    expect((await repo.criancas()).map((c) => c.nome)).toEqual(['Lia']);
  });

  it('a mesma cópia sem o marcador entra normalmente', async () => {
    await semearFamiliaDeTeste(repo, criarFamiliaDeTeste(idx, HOJE));
    const copia = JSON.parse(JSON.stringify(await repo.exportar(AGORA))) as Backup;
    expect(() => validarBackup(copia)).not.toThrow();
  });
});
