import type { Page } from '@playwright/test';

/** Piso de toque (px). O token `--s-alvo-toque` vale 48 px; o piso de 44 px (WCAG/Apple) é o que a sonda cobra. */
export const PISO = 44;
/** Tolerância de subpixel: 43,6 px arredonda para 44 e passa; 43,4 px reprova. */
const TOLERANCIA = 0.5;

export interface AlvoPequeno {
  rotulo: string;
  altura: number;
  seletor: string;
}

/**
 * Mede a altura de toque de tudo que é clicável na página e devolve só quem fica abaixo do piso (#243).
 * Exceções, cada uma com o porquê:
 * 1. `<a>` inline dentro de texto corrido (`p`, `li`, `dd`): WCAG 2.5.8 aceita link em frase, e inchar a linha estragaria a leitura.
 * 2. Itens dentro de `.rotulo-estado`: mesma exceção de `layout-estreito.spec.ts` (selo informativo, não controle).
 * 3. radio/checkbox dentro de `label.opcao`: mede-se o rótulo inteiro (TEL-13), que é o que o polegar acerta.
 * 4. `<a>` com `::after` absoluto (cartão tocável, TEL-4): mede-se o cartão pai, que é a área clicável de fato.
 */
export async function medirAlvos(page: Page): Promise<AlvoPequeno[]> {
  return page.evaluate(
    ({ piso, tolerancia }) => {
      const candidatos = document.querySelectorAll(
        'a[href], button, select, summary, input:not([type=hidden]), [role=button], label.opcao',
      );
      const descreve = (e: Element) =>
        `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${
          typeof e.className === 'string' && e.className.trim()
            ? `.${e.className.trim().split(/\s+/).join('.')}`
            : ''
        }`;
      const saida: { rotulo: string; altura: number; seletor: string }[] = [];
      for (const e of candidatos) {
        const r = e.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || e.getClientRects().length === 0) continue;
        if (e.closest('.rotulo-estado')) continue;
        if (
          e instanceof HTMLInputElement &&
          (e.type === 'radio' || e.type === 'checkbox') &&
          e.closest('label.opcao')
        )
          continue;
        const estilo = getComputedStyle(e);
        if (e instanceof HTMLAnchorElement) {
          const emTexto =
            e.closest('p, li, dd') && estilo.display === 'inline' && !e.closest('nav, .acoes');
          const depois = getComputedStyle(e, '::after');
          if (depois.position === 'absolute' && depois.content !== 'none') {
            const cartao = e.closest('li, article, .cartao');
            if (cartao && cartao.getBoundingClientRect().height >= piso - tolerancia) continue;
          } else if (
            emTexto &&
            !(e.parentElement?.children.length === 1 && !e.previousSibling && !e.nextSibling)
          ) {
            continue;
          }
        }
        if (r.height < piso - tolerancia) {
          saida.push({
            rotulo: (e.getAttribute('aria-label') ?? e.textContent ?? '')
              .trim()
              .replace(/\s+/g, ' ')
              .slice(0, 40),
            altura: Math.round(r.height * 10) / 10,
            seletor: descreve(e),
          });
        }
      }
      return saida;
    },
    { piso: PISO, tolerancia: TOLERANCIA },
  );
}
