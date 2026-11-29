// Modo de curadoria (D22): `?dev` no endereço mostra "Detalhes técnicos" e "Cobertura do conteúdo" nos Ajustes.
// É só uma chave de interface; guarda no sessionStorage (a aba, sem dado da família) para valer ao navegar.
const CHAVE = 'semear:dev';

interface Endereco {
  search: string;
  hash: string;
}
interface Memoria {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
}

/** O endereço é `/Semear/?dev#/config` ou `#/config?dev`: aceita o parâmetro `dev` exato nos dois lugares. */
function temDev(texto: string): boolean {
  const query = texto.includes('?') ? texto.slice(texto.indexOf('?') + 1) : '';
  return query
    .replace(/^\?/, '')
    .split(/[&#]/)
    .some((p) => p === 'dev' || p.startsWith('dev='));
}

export function modoDev(endereco: Endereco = location, memoriaDada?: Memoria): boolean {
  try {
    // Lido aqui dentro: em alguns navegadores só tocar em `sessionStorage` já lança.
    const memoria = memoriaDada ?? sessionStorage;
    if (temDev(endereco.search) || temDev(endereco.hash)) {
      memoria.setItem(CHAVE, '1');
      return true;
    }
    return memoria.getItem(CHAVE) === '1';
  } catch {
    // Armazenamento negado: vale só pelo endereço.
    return temDev(endereco.search) || temDev(endereco.hash);
  }
}
