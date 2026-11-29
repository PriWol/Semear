import { describe, expect, it } from 'vitest';
import { precisaLembreteBackup } from '../src/domain/backup';

const AGORA = '2026-10-14T12:00:00.000Z';
const crianca = { id: 'c1' };

describe('lembrete de backup', () => {
  it('sem crianças, não lembra', () => {
    expect(precisaLembreteBackup([], null, AGORA)).toBe(false);
  });

  it('criança cadastrada e nenhum backup: lembra', () => {
    expect(precisaLembreteBackup([crianca], null, AGORA)).toBe(true);
  });

  it('mais de 30 dias desde o último backup: lembra; até 30, não', () => {
    expect(precisaLembreteBackup([crianca], '2026-09-10T12:00:00.000Z', AGORA)).toBe(true); // 34 dias
    expect(precisaLembreteBackup([crianca], '2026-09-20T12:00:00.000Z', AGORA)).toBe(false); // 24 dias
  });
});
