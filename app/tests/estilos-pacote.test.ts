import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Folhas impressas no "Caderno de botânica" (#42, ADR 0014): pacote.css só usa tokens --s-*,
// sem Nunito, sem valor solto e sem depender de fundo colorido no papel (§5.8).
const lerArquivo = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
const tokens = lerArquivo('../src/tokens.css');
const bruto = lerArquivo('../src/pacote/pacote.css');
const css = bruto.replace(/\/\*[\s\S]*?\*\//g, '');

/** Corpo de cada bloco `@media print { ... }` (chaves balanceadas). */
function blocosDeImpressao(texto: string): string {
  let saida = '';
  let i = texto.indexOf('@media print');
  while (i !== -1) {
    const ini = texto.indexOf('{', i);
    let nivel = 0;
    let fim = ini;
    for (; fim < texto.length; fim++) {
      if (texto[fim] === '{') nivel++;
      if (texto[fim] === '}' && --nivel === 0) break;
    }
    saida += texto.slice(ini + 1, fim);
    i = texto.indexOf('@media print', fim);
  }
  return saida;
}
const impressao = blocosDeImpressao(css);
const regras = (texto: string) => [...texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)];

describe('pacote.css (direção A)', () => {
  it('não cita Nunito (a fonte antiga) em lugar nenhum do código', () => {
    expect(css).not.toMatch(/nunito/i);
  });

  it('não tem cor solta (#hex, rgb, hsl)', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|rgba|hsl|hsla)\(/);
  });

  it('só usa --s-* de tokens.css e as variáveis próprias da folha', () => {
    const proprias = ['--fonte-crianca', '--caixa-crianca', '--cor', '--zoom-tablet'];
    const usadas = [...css.matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map((m) => m[1]!);
    expect(usadas.length).toBeGreaterThan(40);
    for (const v of new Set(usadas)) {
      if (proprias.includes(v)) continue;
      expect(v.startsWith('--s-'), v).toBe(true);
      expect(tokens, v).toContain(`${v}:`);
    }
    // a paleta legada (--azul, --verde...) não pode voltar a ser declarada
    const declaradas = [...css.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((m) => m[1]);
    expect(declaradas.sort()).toEqual([
      '--caixa-crianca',
      '--caixa-crianca',
      '--caixa-crianca',
      '--fonte-crianca',
      '--fonte-crianca',
    ]);
  });

  it('não tem medida solta em px ou rem (papel é mm/pt; só o ponto de quebra usa px)', () => {
    expect(css.replace(/@media[^{]*/g, '')).not.toMatch(/\d(px|rem)\b/);
  });

  it('títulos do educador em Fraunces e texto em Inter, via tokens', () => {
    expect(css).toMatch(/\.educador h1,[^{]*\{[^}]*font-family:\s*var\(--s-fonte-titulo\)/);
    expect(css).toMatch(/\nbody \{[^}]*font-family:\s*var\(--s-fonte-texto\)/);
    expect(tokens).toMatch(/--s-fonte-titulo:[^;]*Georgia/);
    expect(tokens).toMatch(/--s-fonte-texto:[^;]*system-ui/);
  });

  it('mantém a letra da criança (§5.8): Andika em bastão/script, Playwrite BR em cursiva', () => {
    expect(css).toMatch(/--fonte-crianca:\s*'Andika'/);
    expect(css).toMatch(/body\.letra-cursiva \{[^}]*'Playwrite BR'/);
    expect(css).toMatch(/\.crianca \{[^}]*font-family:\s*var\(--fonte-crianca\)/);
  });

  it('no corpo do documento na tela o texto tem no mínimo 16 px (--s-texto-p)', () => {
    expect(css).toMatch(/\nbody \{[^}]*font-size:\s*var\(--s-texto-p\)/);
  });
});

describe('pacote.css em impressão (P&B, economia de tinta)', () => {
  it('nenhum fundo no papel além de none, transparent ou --s-papel', () => {
    for (const m of impressao.matchAll(/background(?:-color)?:\s*([^;}]+)/g)) {
      expect(m[1]!.trim(), m[0]).toMatch(/^(none|transparent|var\(--s-papel\))$/);
    }
  });

  it('não depende de print-color-adjust: exact (nem no body nem em lugar nenhum)', () => {
    expect(css).not.toMatch(/print-color-adjust/);
  });

  it('molduras da criança (carta, conta, minicesto) têm borda marcada em tinta, nunca --s-linha ou --s-destaque', () => {
    for (const seletor of ['.carta', '.conta', '.minicesto']) {
      const doBloco = regras(impressao).filter((r) =>
        r[1]!.split(',').some((s) => s.trim() === seletor),
      );
      const bordas = doBloco.map((r) => r[2]!).join('\n');
      expect(bordas, seletor).toMatch(/border:\s*var\(--s-borda-marcada\) solid var\(--s-tinta\)/);
      expect(bordas, seletor).not.toMatch(/--s-linha|--s-destaque/);
    }
  });

  it('separadores usam filete --s-borda em --s-suave', () => {
    expect(impressao).toMatch(/\.rodape,[^{]*\{[^}]*border-color:\s*var\(--s-suave\)/);
  });

  it('o texto no papel é --s-tinta ou --s-suave (ocre e linha são só decoração)', () => {
    for (const m of impressao.matchAll(/[^-]color:\s*([^;}]+)/g)) {
      expect(m[1]!.trim(), m[0]).toMatch(/^var\(--s-(tinta|suave)\)$/);
    }
  });
});
