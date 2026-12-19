import { readFileSync, statSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// #4: o link da v1 compartilhado no WhatsApp mostra título, descrição e imagem. Os rastreadores não
// resolvem endereço relativo, então og:image é absoluto; a imagem só é referenciada em <meta> (a CSP não muda).
const BASE = 'https://priwol.github.io/Semear/';
const lerTexto = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
const indice = lerTexto('../index.html');

function meta(atributo: 'property' | 'name', nome: string): string | undefined {
  const re = new RegExp(`<meta\\s+${atributo}="${nome}"\\s+content="([^"]*)"`, 's');
  return re.exec(indice.replace(/\s+/g, ' '))?.[1];
}

const imagemRelativa = () => (meta('property', 'og:image') ?? '').replace(BASE, '');

describe('marcas de compartilhamento do index.html', () => {
  it('og:image é absoluto, em priwol.github.io/Semear/', () => {
    expect(meta('property', 'og:image')?.startsWith(BASE)).toBe(true);
  });

  it('traz largura, altura, texto alternativo, url, nome do site, título e descrição', () => {
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:height')).toBe('630');
    expect(meta('property', 'og:image:alt')?.length).toBeGreaterThan(10);
    expect(meta('property', 'og:url')).toBe(BASE);
    expect(meta('property', 'og:site_name')).toBe('Semear');
    expect(meta('property', 'og:title')?.length).toBeGreaterThan(5);
    expect(meta('property', 'og:description')?.length).toBeGreaterThan(20);
  });

  it('twitter:card é summary_large_image e repete título, descrição e imagem', () => {
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('name', 'twitter:title')).toBe(meta('property', 'og:title'));
    expect(meta('name', 'twitter:description')).toBe(meta('property', 'og:description'));
    expect(meta('name', 'twitter:image')).toBe(meta('property', 'og:image'));
  });

  it('a descrição usa a frase da dona, sem cobrança, preço ou teste grátis', () => {
    const d = meta('property', 'og:description') ?? '';
    expect(d).toContain(
      'prepara educadores para estarem presentes e ativos no desenvolvimento de seus filhos, por meio de atividades pensadas por curadores e pedagogos especializados.',
    );
    for (const proibido of [/R\$/, /teste gr[aá]tis/i, /dias gr[aá]tis/i, /não usa tela/i]) {
      expect(d).not.toMatch(proibido);
    }
    expect(meta('name', 'description')).toBe(d);
  });
});

describe('arquivo da imagem de compartilhamento', () => {
  const caminho = () => new URL(`../public/${imagemRelativa()}`, import.meta.url);

  it('existe em public/ (fora de public/gravuras/) e pesa até 300 KB', () => {
    expect(imagemRelativa()).not.toBe('');
    expect(imagemRelativa()).not.toContain('gravuras/');
    expect(existsSync(caminho())).toBe(true);
    expect(statSync(caminho()).size).toBeLessThanOrEqual(300 * 1024);
  });

  it('é um PNG de 1200x630', () => {
    const b = readFileSync(caminho());
    expect(b.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(b.readUInt32BE(16)).toBe(1200);
    expect(b.readUInt32BE(20)).toBe(630);
  });

  it('está registrada em LICENCAS-TERCEIROS.md (Besler, 1640, domínio público, OFL da Fraunces)', () => {
    const l = lerTexto('../public/LICENCAS-TERCEIROS.md');
    expect(l).toContain('compartilhar.png');
    expect(l).toMatch(/Besler/);
    expect(l).toMatch(/1640/);
    expect(l).toMatch(/domínio público/i);
    expect(l).toMatch(/f02a39e3267a85dd057e53e8168064ba4700ad5bfc90c7f0abf6e4f27f726952/);
    expect(l).toMatch(/Fraunces/);
    expect(l).toMatch(/OFL|Open Font License/);
  });
});

describe('CSP e imagem só em <meta>', () => {
  it('a CSP não ganhou origem externa além das fontes do Google', () => {
    const csp = /Content-Security-Policy"\s+content="([^"]*)"/.exec(indice)?.[1] ?? '';
    const origens = csp.match(/https?:\/\/[^\s;]+/g) ?? [];
    expect([...new Set(origens)].sort()).toEqual([
      'https://fonts.googleapis.com',
      'https://fonts.gstatic.com',
    ]);
  });

  it('a imagem não é carregada por <img> nem <link>', () => {
    expect(indice).not.toMatch(/<(img|link)[^>]*compartilhar\.png/);
  });
});
