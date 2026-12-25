import { test, expect } from "@playwright/test";

test("shows error message when password is less than 8 characters", async ({ page }) => {
    await page.goto('/');
    await page.fill('#email', 'alice@example.com');
    await page.fill('#password', 'short');
    await page.click('#submit-btn');

    const resultMessage = page.locator('#result');
    await expect(resultMessage).toHaveText('Password must be at least 8 characters long');
})

test('shows success message when registration succeeds', async ({ page }) => {
  await page.goto('/');
  await page.fill('#email', 'bob@example.com');
  await page.fill('#password', 'Password123'); // valid password!
  await page.click('#submit-btn');
  const resultMessage = page.locator('#result');
  await expect(resultMessage).toHaveText('Registration Successful!');
});