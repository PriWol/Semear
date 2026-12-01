import { expect, test } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';

// TEL-13 (#143): a linha inteira de checkbox/radio é alvo de toque, com fundo e borda que mudam ao marcar.
for (const largura of [320, 390]) {
  test(`Semana: opções tocáveis, com marca além da cor, sem rolagem lateral em ${largura}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await semearComExemplo(page);
    await page.goto('./#/semana/exemplo-ana');
    const opcao = page.locator('label.opcao').first();
    await expect(opcao).toBeVisible();
    const campo = opcao.locator('input');
    await expect(campo).toHaveAttribute('type', /^(checkbox|radio)$/);

    const antes = (await opcao.boundingBox())!;
    expect(antes.height).toBeGreaterThanOrEqual(44);
    const estavaMarcado = await campo.isChecked();
    const larguraBordaAntes = await opcao.evaluate((e) => getComputedStyle(e).borderTopWidth);

    // toque na área vazia da linha (à direita do texto), não na caixa
    await page.mouse.click(antes.x + antes.width - 6, antes.y + antes.height / 2);
    await expect(campo).toBeChecked({ checked: !estavaMarcado });
    const depois = (await opcao.boundingBox())!;
    expect(depois.height).toBeCloseTo(antes.height, 0); // não "pula" ao marcar
    const larguraBordaDepois = await opcao.evaluate((e) => getComputedStyle(e).borderTopWidth);
    expect(larguraBordaDepois).not.toBe(larguraBordaAntes); // não é só cor

    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(0);
  });
}

test('Cadastro da família: opções de rádio tocáveis pela linha inteira', async ({ page }) => {
  await semearComExemplo(page);
  await page.goto('./#/familia');
  const opcao = page.locator('label.opcao:has(input[type="radio"])').nth(1);
  await expect(opcao).toBeVisible();
  expect((await opcao.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const caixa = (await opcao.boundingBox())!;
  await page.mouse.click(caixa.x + caixa.width - 6, caixa.y + caixa.height / 2);
  await expect(opcao.locator('input')).toBeChecked();
});

test('o foco por teclado na opção desenha o anel na linha', async ({ page }) => {
  await semearComExemplo(page);
  await page.goto('./#/semana/exemplo-ana');
  const opcao = page.locator('label.opcao').first();
  await opcao.locator('input').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  expect(await opcao.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
});
