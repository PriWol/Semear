// Pendências fixas do cadastro (D12): coisas que o app pede até serem resolvidas, sem sumir como um balão.
import type { Familia } from './tipos';

/**
 * Família sem nome do educador: acontece quando o cadastro chega sem o nome (ex.: uma cópia antiga importada,
 * ADR 0040). O app nunca inventa um nome no lugar.
 */
export function familiaSemNome(familia: Pick<Familia, 'educador'>): boolean {
  return familia.educador.trim() === '';
}
