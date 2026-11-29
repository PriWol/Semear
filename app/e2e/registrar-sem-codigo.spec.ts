import { expect, test } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';

// TEL-8: a ficha de Registrar mostra o título do marco; o código (LG.FON.05) e "(revisão)" ficam no title.

test('Registrar não mostra código nem "(revisão)" como texto, só o título', async ({ page }) => {
  await semearComExemplo(page);
  await page.goto('./#/sessao/exemplo-sessao-1/registrar');
  const marcos = page.locator('fieldset.reg-marco');
  await expect(marcos.first()).toBeVisible();
  await expect(page.getByText(/\b[A-Z]{2}\.[A-Z]{3}\.\d{2}\b/)).toHaveCount(0);
  await expect(page.getByText('(revisão)')).toHaveCount(0);
  await expect(marcos.first().locator('.reg-titulo')).not.toBeEmpty();
  await expect(marcos.first().locator('legend')).toHaveAttribute(
    'title',
    /[A-Z]{2}\.[A-Z]{3}\.\d{2}/,
  );
});
