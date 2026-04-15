import { expect, test } from '@playwright/test';

test('workspace smoke', async ({ page }) => {
  await page.goto('/workspace');

  await expect(page.getByRole('button', { name: 'Prompt Tuning' })).toBeVisible();
  await expect(page.getByText('切换模型=新分支')).toBeVisible();
});
