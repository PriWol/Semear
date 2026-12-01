// Tipos do domínio do Semear. O glossário (docs/GUIA_APRENDIZADO.md, §6) explica cada termo.

export const VERTENTES = [
  'Montessori',
  'Waldorf',
  'Clássico',
  'Religioso',
  'Charlotte Mason',
] as const;
export type Vertente = (typeof VERTENTES)[number];

export const IDIOMAS = { en: 'Inglês', fr: 'Francês', la: 'Latim' } as const;
export type Idioma = keyof typeof IDIOMAS;
/**
 * Línguas que as telas oferecem (D17): o Latim fica de fora até haver conteúdo. `IDIOMAS` e `Idioma` seguem
 * com `la` para que backup antigo e trilhas já guardadas continuem válidos, sem migração.
 */
export const IDIOMAS_OFERECIDOS: readonly Idioma[] = ['en', 'fr'];

export const ESTADOS = ['nao-observado', 'em-desenvolvimento', 'consolidado'] as const;
export type EstadoMarco = (typeof ESTADOS)[number];

/**
 * Engajamento da criança na sessão (#11), como o educador percebeu. Guardamos o texto, não o emoji:
 * os ícones de traço e os rótulos (Pouco, Normal, Animado, Empolgado) são só da tela.
 */
export const ENGAJAMENTOS = ['baixo', 'ok', 'bom', 'alto'] as const;
export type Engajamento = (typeof ENGAJAMENTOS)[number];

/** Limites dos detalhes do registro de uma sessão (#11). */
export const DURACAO_REAL_MAX = 240;
export const ANOTACOES_MAX = 500;

export const LETRAS = ['bastao', 'script', 'cursiva'] as const;
export type Letra = (typeof LETRAS)[number];

// ---------- Conteúdo (curado pela equipe, em app/content) ----------

export interface Linha {
  id: string; // ex.: "LG.FON"
  nome: string;
  /** null = comum a todas as vertentes; lista = linha extra só dessas vertentes */
  vertentes: Vertente[] | null;
  /** só no domínio de Línguas */
  idiomas?: Idioma[];
  idadeInicio?: number;
}

export interface Trilha {
  id: Idioma;
  nome: string;
  idadeInicio: number;
  preRequisitos?: string[];
}

export interface Dominio {
  id: string; // ex.: "LG"
  nome: string;
  /** nome do ícone de linha fina (domain/icones.ts), não um emoji (ADR 0034) */
  icone: string;
  /** false = só atividades, sem posicionamento (decisão 20) */
  comJornada: boolean;
  linhas?: Linha[];
  trilhas?: Trilha[];
  maxTrilhasAtivas?: number;
  categorias?: string[];
}

/** Obra do catálogo de referências bibliográficas (content/referencias.json). Formato ABNT. */
export interface Referencia {
  id: string; // ex.: "montessori-mente-absorvente"
  /** já no formato ABNT: "MONTESSORI, Maria" ou "WISE, Jessie; BAUER, Susan Wise" */
  autores: string;
  titulo: string;
  ano: number;
  /** local e editora (ex.: "São Paulo: Kirion") ou o meio, quando não é livro */
  veiculo: string;
  /** só para fontes de acesso livre e oficiais; livros não levam link */
  link?: string;
}

/**
 * Citação de uma obra do catálogo: só o id, ou o id com as páginas consultadas. A página é da citação, não
 * da obra, e aparece só na referência (", p. 83."), nunca no corpo do texto (#147).
 */
export type CitacaoReferencia = string | { id: string; paginas: string };

/** O que a vertente da família acrescenta à orientação geral de um marco. */
export interface OrientacaoVertente {
  comoParticipar: string;
  /** ids do catálogo de referências, com páginas opcionais */
  referencias: CitacaoReferencia[];
}

/** Texto pedagógico de um marco para os pais (§ orientação para os pais). */
export interface OrientacaoPais {
  porQueImporta: string;
  comoParticipar: string;
  sinaisDeAtencao: string;
  /** ids do catálogo de referências, com páginas opcionais */
  referencias: CitacaoReferencia[];
  /** só as vertentes que têm algo a acrescentar; as demais veem apenas o texto geral */
  porVertente?: Partial<Record<Vertente, OrientacaoVertente>>;
}

/** Etapas da revisão do conteúdo (#77): rascunho (IA) → revisado → aprovado (publicável). */
export const ESTADOS_REVISAO = ['rascunho', 'revisado', 'aprovado'] as const;
export type EstadoRevisao = (typeof ESTADOS_REVISAO)[number];

export interface Revisao {
  estado: EstadoRevisao;
  /** quem revisou; obrigatório a partir de "revisado" */
  por?: string;
  /** quando (AAAA-MM-DD); obrigatório a partir de "revisado" */
  em?: string;
  /**
   * Conferência por profissional de saúde das orientações do item (ADR 0037). Ausente = sem aviso de
   * conferência na tela. É um dado, não uma frase dentro do texto: a tela mostra um selo único.
   */
  conferenciaProfissional?: ConferenciaProfissional;
}

/** Conferência profissional: pendente (a tela avisa) ou conferida (o aviso some). */
export const ESTADOS_CONFERENCIA = ['pendente', 'conferida'] as const;
export type EstadoConferencia = (typeof ESTADOS_CONFERENCIA)[number];

export interface ConferenciaProfissional {
  estado: EstadoConferencia;
  /** quem conferiu; obrigatório quando "conferida" */
  por?: string;
  /** quando (AAAA-MM-DD); obrigatório quando "conferida" */
  em?: string;
}

export interface Marco {
  id: string; // ex.: "LG.FON.04"
  linha: string;
  ordem: number;
  titulo: string;
  descricaoPais: string;
  /** texto de apoio para os pais, lido sob demanda na jornada; obrigatório em todo marco */
  orientacaoPais: OrientacaoPais;
  evidencias: string[];
  idadeTipica: number;
  idadeIntroducao: Partial<Record<Vertente, number>>;
  preRequisitos: string[];
  vertentes?: Vertente[] | null;
  idiomas?: Idioma[] | null;
  bncc: string[];
  /** ausente = conteúdo anterior à #77, tratado como publicado */
  revisao?: Revisao;
}

export interface ItemFigura {
  emoji: string;
  texto: string;
}

export type Folha =
  | { tipo: 'ligar'; titulo: string; esquerda: ItemFigura[]; direita: ItemFigura[] }
  | {
      tipo: 'marcar';
      titulo: string;
      grupos: { modelo: ItemFigura; itens: ItemFigura[] }[];
    }
  | {
      tipo: 'cartas';
      titulo: string;
      cartas: ({ emoji: string; texto: string } | { numero: number } | { quadroDez: number })[];
    }
  | { tipo: 'desenho'; titulo: string; legenda?: string }
  | {
      tipo: 'contar';
      titulo: string;
      itens: { emoji: string; quantidade: number; opcoes: number[] }[];
    }
  | { tipo: 'quadro-dez'; titulo: string; dica?: string; numeros: number[] }
  | {
      tipo: 'comparar';
      titulo: string;
      dica?: string;
      pares: {
        a: { emoji: string; quantidade: number };
        b: { emoji: string; quantidade: number };
      }[];
    };

export type TipoFolha = Folha['tipo'];

export interface Passo {
  titulo: string;
  minutos: number;
  texto: string;
  fala?: string;
}

/** Posição do trecho dentro do PDF: unidade e páginas (primeira e última). */
interface TrechoImpresso {
  unidade: number;
  paginas: [number, number];
}

/**
 * Trecho d'O Grande Tesouro de Marina (ADR 0015) que acompanha a atividade: de um volume da coleção
 * ou de um caderno (id do catálogo `tesouro.json`; adendo do ADR 0015, #118). Um ou outro, nunca os dois.
 */
export type MaterialImpresso =
  | (TrechoImpresso & { volume: number; caderno?: never })
  | (TrechoImpresso & { caderno: string; volume?: never });

export interface Atividade {
  id: string;
  titulo: string;
  /**
   * Marcos que a atividade trabalha (os "principais"). Vazio = atividade complementar (§3.0):
   * precisa de `dominio` e `categoria`, e não entra no posicionamento da criança.
   */
  marcos: string[];
  /** só nas complementares: domínio sem jornada (ex.: "AR") e categoria dele (ex.: "Escuta musical") */
  dominio?: string;
  categoria?: string;
  materialImpresso?: MaterialImpresso;
  /** marcos revisados (aparecem na ficha como "revisão") */
  revisa?: string[];
  vertentes: Vertente[];
  idade: [number, number];
  duracaoMin: number;
  /** tempo de preparo do adulto, à parte da duração (#71); sem o campo, o pacote mostra 5 min */
  preparoMin?: number;
  /**
   * Cuidados de segurança que o pacote imprime junto dos materiais. Obrigatório quando a atividade
   * começa antes dos 3 anos (peças pequenas, engasgo, água).
   */
  cuidados?: string;
  /** palavras que ajudam a achar a atividade na busca (#13), além do título e do objetivo */
  palavrasChave?: string[];
  objetivo: string;
  passos: Passo[];
  observar: { consolidado: string[]; emDesenvolvimento: string[] };
  ajustes?: { dificil?: string; facil?: string };
  materiais: { item: string; deCasa: boolean }[];
  toqueVertente?: Partial<Record<Vertente, string>>;
  evidencias: { texto: string; resposta: string }[];
  perguntaFicha?: string;
  /** só no domínio de Línguas: idioma da atividade */
  idioma?: Idioma;
  folhas: Folha[];
  autoria: {
    origem: 'ia' | 'humano';
    status: 'rascunho' | 'revisado' | 'publicado';
    revisadoEm?: string;
  };
  /** revisão por etapas (#77); `autoria.status` segue valendo até a regra ser confirmada */
  revisao?: Revisao;
}

/** Tipos de indicação da curadoria (#73): livro (o padrão), obra de arte ou música. */
export const TIPOS_INDICACAO = ['livro', 'obra', 'musica'] as const;
export type TipoIndicacao = (typeof TIPOS_INDICACAO)[number];

export interface Livro {
  id: string;
  titulo: string;
  autor: string;
  vertentes: Vertente[];
  marcos: string[];
  idade: [number, number];
  /** ausente = livro */
  tipo?: TipoIndicacao;
  uso:
    | 'leitura-em-voz-alta'
    | 'leitura-pela-crianca'
    | 'apoio-ao-educador'
    | 'observar-e-conversar'
    | 'ouvir-e-cantar';
  /** linhas da jornada às quais a indicação serve, além dos marcos (ex.: "LG.NAR") */
  linhas?: string[];
  /** de onde vem a obra ou a música (domínio público, acervo); obrigatória para obra e música */
  fonte?: string;
  /** versão gratuita ou de domínio público (só https); aparece só como texto no pacote impresso */
  linkGratuito?: string;
  porQue: string;
  editora?: string;
  /** página onde comprar (só https); abre em outra aba, o app não faz chamada nenhuma */
  linkCompra?: string;
  revisao?: Revisao;
}

export type IdiomaAcervo = 'pt' | Idioma;

/** Obra de acesso gratuito (domínio público ou licença aberta) que o app só aponta; nada é baixado. */
export interface ItemAcervo {
  id: string;
  titulo: string;
  autor: string;
  idioma: IdiomaAcervo;
  idade: [number, number];
  fonte: string;
  licenca: string;
  url: string;
  /** "obra" abre o livro; "busca" abre a busca da fonte por este título */
  tipoLink: 'obra' | 'busca';
  sobre: string;
}

export interface Conteudo {
  dominios: Dominio[];
  marcos: Marco[];
  atividades: Atividade[];
  livros: Livro[];
  acervo: ItemAcervo[];
  referencias: Referencia[];
}

// ---------- Dados da família (ficam no aparelho) ----------

export interface Familia {
  educador: string;
  vertentePrincipal: Vertente;
  inspiracoes: Vertente[];
  idiomasEducador: Idioma[];
  criadaEm: string;
  /** lembrete diário das atividades de hoje (#95); ausente = desligado */
  lembrete?: { ativo: boolean; hora: string; incluirNome: boolean };
}

export interface Crianca {
  id: string;
  nome: string;
  /** AAAA-MM-DD */
  nascimento: string;
  /** null = automático (por idade e vertente) */
  letra: Letra | null;
  trilhas: Idioma[];
  /** dias e duração do plano semanal, guardados para não escolher toda semana (#8) */
  rotina?: { dias: ('seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom')[]; duracaoMin: number };
}

export interface RegistroMarco {
  estado: EstadoMarco;
  atualizadoEm: string;
  origem: 'manual' | 'posicionamento' | 'sessao' | 'sondagem';
}

/** Linha do histórico de marcos: nada é apagado (especificação §4.2). */
export interface EventoMarco {
  criancaId: string;
  chave: string;
  registro: RegistroMarco;
  /** só nos eventos de origem "sessao": a sessão cuja ficha gerou a observação (#11) */
  sessaoId?: string;
}

/** Estados dos marcos de uma criança. Chave = id do marco, ou "id@idioma" no domínio de Línguas. */
export type EstadosCrianca = Record<string, RegistroMarco>;

export interface Sessao {
  id: string;
  codigo: string;
  criancaId: string;
  criadaEm: string;
  duracaoMin: number;
  foco: string[] | 'equilibrado';
  atividadeIds: string[];
  livroId: string | null;
  /** "avulsa": uma atividade escolhida na busca (#13), fora do plano da sessão */
  tipo?: 'avulsa';
  /** ISO de quando a ficha foi lançada no app (#11); ausente = sessão ainda não registrada */
  registradaEm?: string;
  /** minutos reais, inteiro de 1 a 240 */
  duracaoReal?: number;
  engajamento?: Engajamento;
  /** texto livre, no máximo 500 caracteres; sempre exibido como texto, nunca como HTML */
  anotacoes?: string;
}
