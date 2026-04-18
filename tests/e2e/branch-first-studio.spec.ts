import { expect, test } from '@playwright/test';

test('workspace desktop keeps derived branch tuning isolated', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto('/workspace');

  await expect(page.getByLabel('当前分支')).toHaveText('Search Experiment');

  await page.getByRole('button', { name: '打开提示调优' }).click();
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeVisible();

  await page.getByLabel('系统提示词').fill('为搜索实验分支保持检索优先。');
  await page.getByLabel('温度').fill('1.1');

  await page.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }).click();

  await expect(page.getByLabel('当前分支')).toHaveText('Search Experiment · Claude Sonnet');
  await expect(
    page.getByRole('button', { name: '查看分支 Search Experiment · Claude Sonnet' })
  ).toBeVisible();
  await expect(page.getByLabel('系统提示词')).toHaveValue('为搜索实验分支保持检索优先。');

  await page.getByRole('button', { name: '查看分支 Tone Pass' }).click();
  await expect(page.getByLabel('当前分支')).toHaveText('Tone Pass');
  await expect(page.getByLabel('系统提示词')).toHaveValue(
    'You are a helpful assistant that thinks in branches.'
  );

  await page.getByRole('button', { name: /^查看分支 Search Experiment$/ }).click();
  await expect(page.getByLabel('系统提示词')).toHaveValue('为搜索实验分支保持检索优先。');
});

test('workspace mobile opens and closes the tuning sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/workspace');

  await page.getByRole('button', { name: '打开提示调优' }).click();
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeVisible();
  await expect(page.getByRole('button', { name: '关闭提示调优遮罩' })).toBeVisible();

  await page.getByRole('button', { name: /^关闭提示调优$/ }).click();
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeHidden();

  await page.getByRole('button', { name: '打开提示调优' }).click();
  await page
    .getByRole('button', { name: '关闭提示调优遮罩' })
    .click({ position: { x: 8, y: 8 } });
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeHidden();
});
