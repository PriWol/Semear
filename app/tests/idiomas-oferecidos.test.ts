import { describe, expect, it } from 'vitest';
import { IDIOMAS, IDIOMAS_OFERECIDOS } from '../src/domain/tipos';
import { trilhasParaSalvar } from '../src/domain/criancas';
import { pistasDaCrianca } from '../src/domain/jornada';
import { crianca, familia, indiceBase } from './fabricas';

// TEL-10 / D17: Latim some das telas até haver conteúdo, mas continua válido nos dados (backup antigo).
describe('idiomas oferecidos', () => {
  it('oferece só Inglês e Francês, e o tipo continua conhecendo o Latim', () => {
    expect([...IDIOMAS_OFERECIDOS]).toEqual(['en', 'fr']);
    expect(Object.keys(IDIOMAS)).toContain('la');
  });
});

describe('pistasDaCrianca com Latim guardado', () => {
  const idx = indiceBase();
  const idiomasDas = (trilhas: ('en' | 'fr' | 'la')[]) =>
    pistasDaCrianca(idx, familia(), crianca({ trilhas }))
      .map((p) => p.idioma)
      .filter(Boolean);

  it('ignora o Latim e mantém os demais', () => {
    expect(idiomasDas(['en', 'la'])).not.toContain('la');
    expect(idiomasDas(['en', 'la'])).toContain('en');
  });

  it('criança só com Latim não gera pista de língua e não quebra', () => {
    expect(idiomasDas(['la'])).toEqual([]);
  });
});

describe('trilhasParaSalvar', () => {
  it('preserva o Latim que a tela não mostra', () => {
    expect(trilhasParaSalvar(['en', 'la'], ['fr'])).toEqual(['fr', 'la']);
  });
  it('sem nada marcado, só sobra o Latim guardado', () => {
    expect(trilhasParaSalvar(['en', 'la'], [])).toEqual(['la']);
  });
  it('sem Latim anterior, devolve só o marcado', () => {
    expect(trilhasParaSalvar(['en'], ['fr', 'en'])).toEqual(['fr', 'en']);
  });
  it('não duplica o Latim', () => {
    expect(trilhasParaSalvar(['la'], ['la', 'en'])).toEqual(['en', 'la']);
  });
});
