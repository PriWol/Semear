import { describe, expect, it } from 'vitest';
import { textoProgresso, textoResumoLinha } from '../src/ui/rotulos';

describe('textoResumoLinha: "Nome: X de Y" da linha recolhida (#143)', () => {
  it('junta o nome da linha e o progresso por extenso', () => {
    expect(textoResumoLinha('Linguagem', 3, 8)).toBe('Linguagem: 3 de 8 marcos consolidados');
  });
  it('linha de idioma, nenhum consolidado', () => {
    expect(textoResumoLinha('Vocabulário · Inglês', 0, 5)).toBe(
      'Vocabulário · Inglês: 0 de 5 marcos consolidados',
    );
  });
  it('um único marco usa o singular', () => {
    expect(textoResumoLinha('Fonológica', 0, 1)).toBe('Fonológica: 0 de 1 marco consolidado');
  });
  it('tudo consolidado', () => {
    expect(textoResumoLinha('Fonológica', 4, 4)).toBe('Fonológica: 4 de 4 marcos consolidados');
  });
  it('não escapa nada aqui: o escape é do html``', () => {
    expect(textoResumoLinha('<b>x</b>', 1, 2)).toBe(`<b>x</b>: ${textoProgresso(1, 2)}`);
  });
});
