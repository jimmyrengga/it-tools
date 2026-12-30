import { type Page, expect, test } from '@playwright/test';

const NIL_UUID = '00000000-0000-0000-0000-000000000000';

function uuidRegex(version: number) {
  return new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`);
}

async function selectVersion(page: Page, version: string) {
  await page.getByRole('button', { name: version, exact: true }).click();
}

async function getUuids(page: Page) {
  const value = await page.getByPlaceholder('Your uuids').inputValue();
  return value.split('\n');
}

test.describe('Tool - UUIDs generator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/uuid-generator');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('UUIDs generator - IT Tools');
  });

  test('generates a v4 uuid by default', async ({ page }) => {
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue(uuidRegex(4));
  });

  test('generates a nil uuid', async ({ page }) => {
    await selectVersion(page, 'NIL');
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue(NIL_UUID);
  });

  for (const version of [1, 3, 4, 5, 7]) {
    test(`generates a valid v${version} uuid`, async ({ page }) => {
      await selectVersion(page, `v${version}`);
      await expect(page.getByPlaceholder('Your uuids')).toHaveValue(uuidRegex(version));
    });
  }

  test('v7 uuids embed the current timestamp', async ({ page }) => {
    const before = Date.now();
    await selectVersion(page, 'v7');
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue(uuidRegex(7));
    const after = Date.now();

    const [uuid] = await getUuids(page);
    const timestamp = Number.parseInt(uuid.replace(/-/g, '').slice(0, 12), 16);

    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  test('the refresh button generates a new v7 uuid', async ({ page }) => {
    await selectVersion(page, 'v7');
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue(uuidRegex(7));
    const [uuid] = await getUuids(page);

    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByPlaceholder('Your uuids')).not.toHaveValue(uuid);
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue(uuidRegex(7));
  });

  test('multiple v7 uuids are unique and sorted', async ({ page }) => {
    await selectVersion(page, 'v7');
    await page.getByPlaceholder('UUID quantity').fill('50');
    await page.getByPlaceholder('UUID quantity').blur();
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue(/^([^\n]+\n){49}[^\n]+$/);

    const uuids = await getUuids(page);

    expect(new Set(uuids).size).toBe(50);
    expect(uuids).toEqual([...uuids].sort());
    for (const uuid of uuids) {
      expect(uuid).toMatch(uuidRegex(7));
    }
  });

  test('a v7 uuid is accepted as a v5 namespace', async ({ page }) => {
    await selectVersion(page, 'v5');
    await page.getByPlaceholder('Namespace').fill('017f22e2-79b0-7cc3-98c4-dc0c0c07398f');

    await expect(page.getByText('Invalid UUID')).toHaveCount(0);
    await expect(page.getByPlaceholder('Your uuids')).toHaveValue('5b575e09-04f1-5e31-bd9e-5f7e6e2b1324');
  });
});
