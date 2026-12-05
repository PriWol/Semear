import { describe, expect, it } from 'vitest';
import { AVISO_NOVA_VERSAO } from '../src/ui/rotulos';

// TEL-12 (#143): o aviso explica quando atualizar e promete só o que é verdade (dados no IndexedDB).
describe('texto do aviso de nova versão', () => {
  it('diz o que houve, quando atualizar e que o salvo fica guardado', () => {
    expect(AVISO_NOVA_VERSAO.destaque).toBe('Há uma versão nova do Semear.');
    expect(AVISO_NOVA_VERSAO.detalhe).toContain('Atualize quando terminar o que está fazendo');
    expect(AVISO_NOVA_VERSAO.detalhe).toContain('o que você já salvou fica guardado');
  });
  it('o botão diz a ação, sem gênero nem jargão', () => {
    expect(AVISO_NOVA_VERSAO.botao).toBe('Atualizar agora');
  });
});
