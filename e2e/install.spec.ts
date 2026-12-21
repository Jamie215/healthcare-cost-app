import { expect, test } from '@playwright/test';

/*
 * "Add to Home Screen": the web app manifest is linked, its icons load, and Chromium (the
 * engine behind Chrome on Android) reads the manifest without errors.
 * Safari on iPhone can't be tested here; check it on a phone.
 */
test('links a valid web app manifest and its icons', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Add a cost' })).toBeVisible();

  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/' });
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
  }
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(appleIcon!)).ok()).toBe(true);

  // Chromium's own reading of the manifest, through its developer tools protocol: it lists
  // any mistake it finds, such as broken JSON. (Its installability check isn't used: a
  // headless browser reports no problems even for a page with no manifest.)
  const devtools = await page.context().newCDPSession(page);
  const read = await devtools.send('Page.getAppManifest');
  expect(read.url).toMatch(/\/manifest\.webmanifest$/);
  expect(read.errors).toEqual([]);
});
