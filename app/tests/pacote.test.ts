import { describe, expect, it } from 'vitest';
import { gerarPacote, nomeArquivoPacote, type EntradaPacote } from '../src/pacote/gerar';
import { carregarConteudo } from '../src/conteudo';
import { criarIndice } from '../src/domain/conteudo';
import { observacoesDaSessao } from '../src/domain/registro';
import type { Sessao } from '../src/domain/tipos';
import { AGORA, crianca, familia } from './fabricas';

const idx = criarIndice(carregarConteudo());
const sessao: Sessao = {
  id: 's1',
  codigo: 'S-1014-A1',
  criancaId: 'c1',
  criadaEm: AGORA,
  duracaoMin: 40,
  foco: 'equilibrado',
  atividadeIds: ['atv-caca-silabas', 'atv-feira-numeros'],
  livroId: 'livro-ou-isto-ou-aquilo',
};

function entrada(extra: Partial<EntradaPacote> = {}): EntradaPacote {
  return {
    sessao,
    familia: familia({ inspiracoes: ['Waldorf'] }),
    crianca: crianca(),
    idade: 5.5,
    letra: 'script',
    atividades: sessao.atividadeIds.map((id) => idx.atividade(id)!),
    livro: idx.livro('livro-ou-isto-ou-aquilo') ?? null,
    marco: (id) => idx.marco(id),
    ...extra,
  };
}

const contar = (doc: string, trecho: string) => doc.split(trecho).length - 1;

describe('gerarPacote (§5.7)', () => {
  const doc = gerarPacote(entrada());

  it('é um documento HTML completo com CSS e script embutidos (funciona offline)', () => {
    expect(doc.startsWith('<!doctype html>')).toBe(true);
    expect(doc).toMatch(/<style>[^<]*\.pagina \{/); // o CSS do pacote está embutido de verdade
    expect(doc).toContain('@page');
    expect(doc).toContain('function alternarTablet');
  });

  it('tem roteiro, materiais, uma página por folha e a ficha', () => {
    const folhas = entrada().atividades.reduce((t, a) => t + a.folhas.length, 0);
    expect(contar(doc, 'class="pagina crianca"')).toBe(folhas);
    expect(contar(doc, 'class="pagina educador"')).toBe(3);
    expect(doc).toContain('Roteiro do educador');
    expect(doc).toContain('Ficha de registro rápido');
  });

  it('a ficha não parte uma linha de tabela entre duas páginas (#33)', () => {
    expect(doc).toMatch(/\.registro tr \{[^}]*break-inside: avoid/);
  });

  it('aplica a letra da criança e marca a opção no seletor', () => {
    expect(doc).toContain('<body class="letra-script">');
    expect(doc).toContain('<option value="script" selected>');
  });

  it('lista na ficha os marcos principais e os de revisão', () => {
    expect(doc).toContain('LG.FON.04');
    expect(doc).toContain('LG.FON.03</small> (revisão)');
    expect(doc).toContain('MA.SEN.05</small> (revisão)');
  });

  it('a ficha imprime a lista de observacoesDaSessao, na mesma ordem (#11)', () => {
    const obs = observacoesDaSessao(sessao, idx);
    const ficha = gerarPacote(entrada({ observacoes: obs }));
    const aposFicha = ficha.slice(ficha.indexOf('Ficha de registro rápido'));
    const ids = [
      ...aposFicha.matchAll(/<small class="cod[^"]*">([A-Z]{2}\.[A-Z]{3}\.\d{2})<\/small>/g),
    ].map((m) => m[1]);
    expect(ids).toEqual(obs.map((o) => o.marcoId));
    // O que a tela de registro mostra é o que a ficha imprime: se a lista mudar, a ficha acompanha.
    const so = gerarPacote(entrada({ observacoes: obs.slice(0, 1) }));
    expect(so.slice(so.indexOf('Ficha de registro rápido'))).not.toContain(
      `>${obs[1]!.marcoId}</small>`,
    );
  });

  it('em Línguas, a ficha diz o idioma de cada linha', () => {
    const d = gerarPacote(
      entrada({
        observacoes: [
          { chave: 'LI.VOC.01@en', marcoId: 'LI.VOC.01', idioma: 'en', revisao: false },
        ],
      }),
    );
    expect(d).toContain('LI.VOC.01</small> · Inglês');
  });

  it('mostra só os toques das vertentes que a família usa', () => {
    expect(doc).toContain('Waldorf (inspiração):');
    expect(doc).not.toContain('<b>Clássico');
  });

  it('escapa o nome da criança', () => {
    const malicioso = gerarPacote(entrada({ crianca: crianca({ nome: '<script>x</script>' }) }));
    expect(malicioso).not.toContain('<script>x</script>');
    expect(malicioso).toContain('&lt;script&gt;x&lt;/script&gt;');
  });

  it('sem livro, mostra um aviso no lugar', () => {
    expect(gerarPacote(entrada({ livro: null }))).toContain('Ainda não há indicação da curadoria');
  });
});

describe('nome do arquivo', () => {
  it('é seguro para qualquer sistema de arquivos', () => {
    expect(nomeArquivoPacote(sessao, crianca({ nome: 'João Pedro / 2' }))).toBe(
      'semear-s-1014-a1-joao-pedro-2.html',
    );
  });
});

describe('segurança do pacote (revisão de segurança, achados 1 e 3)', () => {
  it('uma letra adulterada (ex.: vinda de backup) não injeta HTML e cai no padrão', () => {
    const doc = gerarPacote(entrada({ letra: 'x"><img src=x onerror=alert(1)>' as never }));
    expect(doc).not.toContain('onerror=alert(1)>');
    expect(doc).toContain('<body class="letra-bastao">');
  });

  it('tem política de segurança (CSP) que corta conexões e imagens externas', () => {
    const doc = gerarPacote(entrada());
    expect(doc).toMatch(
      /<meta http-equiv="Content-Security-Policy" content="[^"]*default-src 'none'/,
    );
    expect(doc).toContain("connect-src 'none'");
  });

  it('imprime quando o app pede por mensagem (prévia isolada em sandbox)', () => {
    expect(gerarPacote(entrada())).toContain("e.data==='semear:imprimir'");
  });
});

describe('gerarPacote com marco em rascunho (atividade aprovada que o cita)', () => {
  const base = idx.atividade('atv-caca-silabas')!;
  const escondida = {
    ...base,
    id: 'atv-escondida',
    marcos: [...base.marcos, 'ZZ.ESC.04'],
    revisa: ['ZZ.ESC.05'],
  };
  const doc = gerarPacote(entrada({ atividades: [escondida] }));

  it('não imprime o id cru nem "·" com título vazio', () => {
    expect(doc).not.toContain('ZZ.ESC');
    expect(doc).not.toMatch(/·\s*(<|\n|$)/);
    expect(doc).not.toContain('Revisão:');
  });

  it('mantém os marcos publicados e continua escapando títulos', () => {
    expect(doc).toContain(base.marcos[0]!);
    const maldoso = gerarPacote(
      entrada({
        atividades: [escondida],
        marco: (id) =>
          idx.marco(id) ? { ...idx.marco(id)!, titulo: '<img src=x onerror=alert(1)>' } : undefined,
      }),
    );
    expect(maldoso).not.toContain('<img src=x');
    expect(maldoso).toContain('&lt;img src=x');
  });

  it('atividade só com marcos escondidos não vira "complementar"', () => {
    const so = { ...escondida, marcos: ['ZZ.ESC.04'], revisa: undefined, categoria: 'Xis' };
    const d = gerarPacote(entrada({ atividades: [so] }));
    expect(d).not.toContain('<b>Atividade complementar:</b>');
    expect(d).not.toContain('ZZ.ESC');
  });
});

// #42: o pacote impresso no "Caderno de botânica" sem afrouxar a CSP (ADR 0004, ADR 0014).
describe('gerarPacote: fontes, paleta e CSP (#42)', () => {
  const CSP_ESPERADA =
    "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; form-action 'none'; base-uri 'none'";
  const docs: Record<string, string> = {
    '5 anos': gerarPacote(entrada()),
    '2 anos': gerarPacote(entrada({ idade: 2 })),
    '8 anos': gerarPacote(entrada({ idade: 8 })),
    cursiva: gerarPacote(entrada({ letra: 'cursiva' })),
  };

  it.each(Object.entries(docs))(
    'sem Nunito, com Fraunces e Inter em uma só <link> (%s)',
    (_n, doc) => {
      expect(doc).not.toMatch(/nunito/i);
      expect(contar(doc, 'family=Fraunces')).toBe(1);
      expect(contar(doc, 'family=Inter')).toBe(1);
      expect(doc).toContain('family=Fraunces:wght@400;600&family=Inter:wght@400;500;600');
    },
  );

  it('a CSP é a mesma de antes e as únicas origens externas são as das fontes', () => {
    const doc = docs['5 anos']!;
    expect(doc).toContain(`content="${CSP_ESPERADA}"`);
    expect(doc).not.toMatch(/font-src[^;"]*data:/);
    expect(doc).not.toContain('<img');
    const hosts = new Set([...doc.matchAll(/https?:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]));
    expect([...hosts].sort()).toEqual(['fonts.googleapis.com', 'fonts.gstatic.com']);
  });

  it('nenhuma folha usa a paleta antiga (azul, pêssego, amarelo, lilás)', () => {
    for (const doc of Object.values(docs)) {
      expect(doc).not.toMatch(/var\(--(azul|pessego|amarelo|lilas|verde|verde-claro|tinta)\)/);
    }
  });

  it('o tom de --cor nunca é a cor do próprio papel (o item sumiria)', () => {
    for (const doc of Object.values(docs)) {
      expect(doc).not.toMatch(/--cor:\s*var\(--s-papel\)/);
    }
  });

  it('o tom de --cor nunca é a única pista: o item tem texto ou o quadro de dez', () => {
    const doc = docs['5 anos']!;
    const itens = [...doc.matchAll(/style="--cor:[^"]*">([\s\S]{0,400})/g)];
    expect(itens.length).toBeGreaterThan(0);
    for (const m of itens) {
      const trecho = m[1]!;
      const texto = trecho.replace(/<[^>]+>/g, '').trim();
      expect(texto.length > 0 || trecho.includes('class="dez"'), m[0]).toBe(true);
    }
  });

  it('sem ornamento nesta entrega: só há gravuras em WebP colorido, não em traço (DESIGN, Folhas impressas)', () => {
    const doc = docs['5 anos']!;
    expect(doc).not.toContain('<svg');
  });
});
