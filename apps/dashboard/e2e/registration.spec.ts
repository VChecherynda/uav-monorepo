import { expect, test } from '@playwright/test';
import { buildAuthenticatedApi } from './api';

test.use({ storageState: { cookies: [], origins: [] } });

test('invitee registers and sees the fleet', async ({ page }) => {
  const api = await buildAuthenticatedApi('e2e/.auth/commander.json');

  const response = await api.post('/unit/invitations', {
    data: { unitRole: 'OPERATOR' },
  });
  await expect(response).toBeOK();
  const { code } = await response.json();

  await api.dispose();

  await page.goto('/register');
  await page.getByLabel('Invitation code').fill(code);
  await page.getByLabel('Email').fill(`${Date.now()}@uav.test.com`);
  await page.getByLabel('Password').fill('12345678');
  await page.getByRole('button', { name: 'REGISTER' }).click();

  await expect(page.getByText('Falcon-1', { exact: true })).toBeVisible();
  await expect(page).toHaveURL('/');
});
