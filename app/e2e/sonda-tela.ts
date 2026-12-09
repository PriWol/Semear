import { expect, type Locator, type Page } from '@playwright/test';

// Sondas fixas de tela (retro #187 e #188), reutilizáveis por qualquer PR de tela.

/** Nenhuma rolagem lateral: 1 px a mais já falha. */
export async function semRolagemLateral(page: Page): Promise<void> {
  const [rolagem, largura] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(rolagem).toBeLessThanOrEqual(largura!);
}

/** Nenhum texto cortado: elemento com overflow oculto e conteúdo maior que a caixa, ou reticências. */
export async function semTextoCortado(escopo: Locator): Promise<void> {
  const cortados = await escopo.evaluate((raiz) =>
    [raiz, ...raiz.querySelectorAll('*')]
      .filter((el) => {
        const e = el as HTMLElement;
        const css = getComputedStyle(e);
        const oculta = css.overflowX === 'hidden' || css.textOverflow === 'ellipsis';
        return oculta && e.scrollWidth > e.clientWidth;
      })
      .map((el) => el.tagName + '.' + (el as HTMLElement).className),
  );
  expect(cortados).toEqual([]);
}

/**
 * Área ocupada x vazia (devolução da #177 por metade vazia): a razão entre a área coberta pelos filhos
 * visíveis do elemento e a área da própria caixa não pode ficar abaixo do limite.
 */
export async function razaoOcupada(caixa: Locator): Promise<number> {
  return caixa.evaluate((raiz) => {
    const r = raiz.getBoundingClientRect();
    const filhos = [...raiz.children]
      .map((f) => f.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0);
    if (filhos.length === 0) return 0;
    const x0 = Math.min(...filhos.map((b) => b.left));
    const x1 = Math.max(...filhos.map((b) => b.right));
    const y0 = Math.min(...filhos.map((b) => b.top));
    const y1 = Math.max(...filhos.map((b) => b.bottom));
    return ((x1 - x0) * (y1 - y0)) / (r.width * r.height);
  });
}

/** Alvo de toque mínimo (--s-alvo-toque = 3rem = 48 px com a fonte padrão). */
export async function alturaMinima(alvo: Locator, minimo = 48): Promise<void> {
  const caixa = await alvo.boundingBox();
  expect(caixa).not.toBeNull();
  expect(caixa!.height).toBeGreaterThanOrEqual(minimo - 0.5);
}

/** Razão de contraste (WCAG) entre a cor do texto e o fundo efetivo, calculada nas cores renderizadas. */
export async function contrasteDoTexto(alvo: Locator): Promise<number> {
  return alvo.evaluate((el) => {
    const analisar = (c: string): [number, number, number, number] => {
      const m = c.match(/[\d.]+/g)!.map(Number);
      return [m[0]!, m[1]!, m[2]!, m[3] ?? 1];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    let fundo: number[] = [255, 255, 255];
    const pilha: Element[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) pilha.unshift(e);
    for (const e of pilha) {
      const [r, g, b, a] = analisar(getComputedStyle(e).backgroundColor);
      if (a > 0)
        fundo = [
          r * a + fundo[0]! * (1 - a),
          g * a + fundo[1]! * (1 - a),
          b * a + fundo[2]! * (1 - a),
        ];
    }
    const t = analisar(getComputedStyle(el).color);
    const l1 = lum(t);
    const l2 = lum(fundo);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  });
}
