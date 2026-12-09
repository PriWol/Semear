import { beforeEach, describe, expect, it } from 'vitest';
import {
  VERSAO_BACKUP,
  abrirRepositorio,
  validarBackup,
  type Repositorio,
} from '../src/dados/repositorio';
import { resumoDeFeitas } from '../src/domain/atividades-feitas';
import { dataLocalISO } from '../src/domain/datas';
import { montarSessaoFeita } from '../src/domain/sessao';
import { AGORA, atividade, crianca, familia } from './fabricas';

// #240: "marcar como feita" reaproveita a sessão avulsa; nada muda no esquema nem no backup.
let repo: Repositorio;
let n = 0;
beforeEach(async () => {
  repo = await abrirRepositorio(`feitas-${++n}`);
  await repo.salvarFamilia(familia());
  await repo.salvarCrianca(crianca());
});

const marcada = (id: string, data = '2026-11-12') =>
  montarSessaoFeita({
    id,
    crianca: { id: 'c1', nome: 'Ana' },
    atividade: atividade('x', []),
    data,
    agora: AGORA,
    codigosExistentes: [],
  });

describe('sessão marcada como feita', () => {
  it('registrarSessaoNova com [] eventos persiste e rejeita id repetido', async () => {
    await repo.registrarSessaoNova(marcada('s1'), []);
    expect((await repo.sessoes('c1')).map((s) => s.id)).toEqual(['s1']);
    await expect(repo.registrarSessaoNova(marcada('s1'), [])).rejects.toThrow(/já existe/);
    expect(await repo.sessoes('c1')).toHaveLength(1);
  });

  it('removerSessao apaga a sessão e seus eventos', async () => {
    await repo.registrarSessaoNova(marcada('s1'), [
      {
        criancaId: 'c1',
        chave: 'LG.FON.01',
        sessaoId: 's1',
        registro: { estado: 'consolidado', atualizadoEm: AGORA, origem: 'sessao' },
      },
    ]);
    await repo.removerSessao('s1');
    expect(await repo.sessoes('c1')).toEqual([]);
    expect(await repo.historico('c1')).toEqual([]);
    expect(resumoDeFeitas(await repo.sessoes('c1'), 'c1').size).toBe(0);
  });

  it('o dia marcado é o mesmo depois de gravar e reler (12:00 local, sem virar o dia)', async () => {
    await repo.registrarSessaoNova(marcada('s1', '2026-01-01'), []);
    const [lida] = await repo.sessoes('c1');
    expect(dataLocalISO(new Date(lida!.criadaEm))).toBe('2026-01-01');
  });

  it('o backup exportado com a sessão marcada reimporta e o resumo é o mesmo', async () => {
    await repo.registrarSessaoNova(marcada('s1'), []);
    const copia = await repo.exportar(AGORA);
    expect(() => validarBackup(JSON.parse(JSON.stringify(copia)))).not.toThrow();
    const outro = await abrirRepositorio(`feitas-copia-${n}`);
    await outro.importar(JSON.parse(JSON.stringify(copia)));
    const antes = resumoDeFeitas(await repo.sessoes('c1'), 'c1').get('x');
    const depois = resumoDeFeitas(await outro.sessoes('c1'), 'c1').get('x');
    expect(depois).toEqual(antes);
  });

  it('backup antigo, sem sessão marcada, ainda importa', async () => {
    const copia = await repo.exportar(AGORA);
    await expect(repo.importar(copia)).resolves.toBeUndefined();
  });

  it('sem migração: VERSAO_BACKUP e a versão do IndexedDB seguem as mesmas', async () => {
    expect(VERSAO_BACKUP).toBe(1);
    const versao = await new Promise<number>((resolve, reject) => {
      const req = indexedDB.open(`feitas-${n}`);
      req.onsuccess = () => {
        const v = req.result.version;
        req.result.close();
        resolve(v);
      };
      req.onerror = () => reject(req.error);
    });
    expect(versao).toBe(2);
  });
});
