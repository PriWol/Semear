import { expect, test, type Page } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';
import { abrirTodasAsLinhas } from './jornada';

// Estória #142 (PRE-5): lembrete junto de "Marcar como feito" e "Registrar como foi" no plano da semana,
// mesmo antes de marcar e sem sessão ligada ao dia.
const HOSTS_PERMITIDOS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
// Segunda 16/11/2026, 9h: o primeiro dia do plano é hoje e ainda aceita registro (D11).
const SEGUNDA = new Date(2026, 10, 16, 9, 0);

async function planejar(page: Page) {
  await page.clock.setFixedTime(SEGUNDA);
  await semearComExemplo(page, SEGUNDA);
  await page.getByRole('link', { name: 'Planejar semana de Ana' }).click();
  await page.getByRole('button', { name: 'Planejar semana' }).click();
  await expect(page.locator('section.dia-plano')).toHaveCount(3);
}

// Conta numa aba à parte (mesmo aparelho): a navegação da aba em teste não muda.
const totalDeSessoes = async (page: Page) => {
  const outra = await page.context().newPage();
  await outra.goto('./#/sessoes');
  await expect(outra.getByRole('heading', { name: 'Todas as sessões', level: 1 })).toBeVisible();
  const n = await outra.locator('.sessoes-item').count();
  await outra.close();
  return n;
};

test('todo dia com atividade mostra o lembrete e "Registrar como foi" antes de marcar', async ({
  page,
}) => {
  await planejar(page);
  const dias = page.locator('section.dia-plano');
  for (let i = 0; i < 3; i++) {
    const dia = dias.nth(i);
    await expect(dia.getByRole('link', { name: 'Registrar como foi' })).toBeVisible();
    await expect(dia.getByRole('button', { name: 'Marcar como feito' })).toBeVisible();
    await expect(dia).toContainText('Marcar como feito é só um lembrete: não grava o que Ana fez.');
  }
  // O registro é o primário; "Marcar como feito" é o secundário.
  await expect(dias.first().getByRole('link', { name: 'Registrar como foi' })).toHaveClass(
    /primario/,
  );
  await expect(dias.first().getByRole('button', { name: 'Marcar como feito' })).not.toHaveClass(
    /primario/,
  );
});

test('sem sessão ligada: cancelar não cria nada; Tudo foi bem + Salvar cria 1 sessão e marca o dia', async ({
  page,
}) => {
  await planejar(page);
  const antes = await totalDeSessoes(page);
  const primeiro = page.locator('section.dia-plano').first();

  await primeiro.getByRole('link', { name: 'Registrar como foi' }).click();
  await expect(page).toHaveURL(/#\/semana\/[^/]+\/dia\/seg\/registrar/);
  await expect(page.getByRole('heading', { name: 'Como foi a sessão?' })).toBeVisible();
  expect(await totalDeSessoes(page)).toBe(antes); // abrir a ficha não grava nada

  await page.getByRole('link', { name: 'Cancelar' }).click();
  await expect(page.getByRole('heading', { name: /Semana de Ana/ })).toBeVisible();
  expect(await totalDeSessoes(page)).toBe(antes);
  await expect(page.locator('section.dia-plano').first()).not.toContainText('Registrada ✓');

  await page.goto('./#/jornada/exemplo-ana');
  await abrirTodasAsLinhas(page);
  const estadoAntes = await page.locator('li.marco').allInnerTexts();
  await page.goto('./#/semana/exemplo-ana');
  await page
    .locator('section.dia-plano')
    .first()
    .getByRole('link', { name: 'Registrar como foi' })
    .click();
  await page.getByRole('button', { name: 'Tudo foi bem' }).click();
  await page.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();

  expect(await totalDeSessoes(page)).toBe(antes + 1);
  await page.goto('./#/semana/exemplo-ana');
  const dia = page.locator('section.dia-plano').first();
  await expect(dia).toContainText('Registrada ✓');
  await expect(dia.getByRole('link', { name: 'Corrigir registro' })).toBeVisible();
  // ADR 0030: registrar não muda o estado do marco.
  await page.goto('./#/jornada/exemplo-ana');
  await abrirTodasAsLinhas(page);
  expect(await page.locator('li.marco').allInnerTexts()).toEqual(estadoAntes);
});

test('"Marcar como feito" e "Desmarcar" seguem como lembrete; depois dele, Registrar leva à sessão ligada', async ({
  page,
}) => {
  await planejar(page);
  const primeiro = () => page.locator('section.dia-plano').first();
  await primeiro().getByRole('button', { name: 'Marcar como feito' }).click();
  await expect(primeiro()).toContainText('Registrada ✓');
  await primeiro().getByRole('link', { name: 'Registrar como foi' }).click();
  await expect(page).toHaveURL(/#\/sessao\/[^/]+\/registrar/);
  await page.goBack();
  await primeiro().getByRole('button', { name: 'Desmarcar' }).click();
  await expect(primeiro().getByRole('button', { name: 'Marcar como feito' })).toBeVisible();
});

test('dia inválido na URL mostra "não encontrado" e nada sai do aparelho além das fontes', async ({
  page,
}) => {
  const externos: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
      externos.push(u.hostname);
    }
  });
  await planejar(page);
  await page.goto('./#/semana/exemplo-ana/dia/xxx/registrar');
  await expect(page.getByRole('heading', { name: 'Não encontramos essa sessão' })).toBeVisible();
  expect(externos.filter((h) => !HOSTS_PERMITIDOS.includes(h))).toEqual([]);
});
