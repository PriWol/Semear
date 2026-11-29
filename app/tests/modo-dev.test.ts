import { describe, expect, it } from 'vitest';
import { modoDev } from '../src/ui/dev';

// TEL-9 / D22: `?dev` mostra as telas de curadoria; persiste só na aba (sessionStorage), sem dado da família.
function memoria(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

describe('modoDev', () => {
  it('vale com ?dev na query do endereço', () => {
    expect(modoDev({ search: '?dev', hash: '#/config' }, memoria())).toBe(true);
  });
  it('vale com ?dev na query do hash', () => {
    expect(modoDev({ search: '', hash: '#/config?dev' }, memoria())).toBe(true);
  });
  it('sem nada, é falso', () => {
    expect(modoDev({ search: '', hash: '#/config' }, memoria())).toBe(false);
  });
  it('casa o parâmetro exato', () => {
    expect(modoDev({ search: '?devx', hash: '' }, memoria())).toBe(false);
    expect(modoDev({ search: '?developer=1', hash: '' }, memoria())).toBe(false);
    expect(modoDev({ search: '?a=1&dev', hash: '' }, memoria())).toBe(true);
  });
  it('persiste na aba depois de visto uma vez', () => {
    const m = memoria();
    modoDev({ search: '?dev', hash: '' }, m);
    expect(modoDev({ search: '', hash: '#/jornada/x' }, m)).toBe(true);
  });
  it('sessão limpa não tem o modo', () => {
    expect(modoDev({ search: '', hash: '' }, memoria())).toBe(false);
  });
  it('sessionStorage indisponível não quebra', () => {
    const quebrada = {
      getItem: () => {
        throw new Error('negado');
      },
      setItem: () => {
        throw new Error('negado');
      },
    };
    expect(modoDev({ search: '?dev', hash: '' }, quebrada)).toBe(true);
    expect(modoDev({ search: '', hash: '' }, quebrada)).toBe(false);
  });
});
