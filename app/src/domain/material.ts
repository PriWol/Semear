// Texto curto do material impresso (O Grande Tesouro de Marina) para a ficha e o roteiro.
import type { MaterialImpresso } from './tipos';

/** O que o rótulo precisa saber de um caderno; o catálogo chega por parâmetro (domain/ é puro). */
export interface IdentidadeCaderno {
  id: string;
  titulo: string;
  subtitulo: string;
}

/** Página única não repete o número ("p. 19", não "p. 19–19"); trecho vira "p. 42–47". */
export function rotuloDePaginas(p: readonly [number, number]): string {
  return p[0] === p[1] ? `p. ${p[0]}` : `p. ${p[0]}–${p[1]}`;
}

/**
 * Ex.: "Tesouro de Marina · Vol. 4, Unidade 5 (p. 42–47)" ou, para caderno,
 * "Caderno de atividades · 2 anos, Unidade 8 (p. 30–35)" (título e subtítulo vêm do catálogo).
 */
export function rotuloDoMaterial(
  m: MaterialImpresso,
  cadernos: readonly IdentidadeCaderno[] = [],
): string {
  const trecho = `Unidade ${m.unidade} (${rotuloDePaginas(m.paginas)})`;
  if (m.caderno === undefined) return `Tesouro de Marina · Vol. ${m.volume}, ${trecho}`;
  const c = cadernos.find((x) => x.id === m.caderno);
  return c ? `${c.titulo} · ${c.subtitulo}, ${trecho}` : `Caderno do Tesouro · ${trecho}`;
}
