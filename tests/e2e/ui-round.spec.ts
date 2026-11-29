/* eslint-disable @typescript-eslint/no-explicit-any -- גישה לכלי הבדיקה window.__tb בתוך הדפדפן */
import { expect, test, type Page } from '@playwright/test';

// סבב תיקוני ממשק: הודעת שמירה ברוחב קבוע, בר צבע מהיר, פרטי גרסאות, עמודים (שם, גרירה, תפריט).

async function ready(page: Page) {
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
}

async function draw(page: Page, y = 200) {
  const box = (await page.getByTestId('board').boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + y);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + y + 20, { steps: 6 });
  await page.mouse.up();
}

const state = (page: Page) =>
  page.evaluate(() => {
    const s = (window as any).__tb.runtime.board.getState();
    return {
      pages: s.doc.pages.map((p: any) => ({ id: p.id, name: p.name ?? null, n: p.objects.length })),
      pageId: s.pageId,
      pen: s.prefs.pen,
    };
  });

async function closePanel(page: Page) {
  await page.evaluate(() => (window as any).__tb.runtime.app.getState().closePanel());
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?debug=1');
  await ready(page);
});

test('save status keeps a fixed width, so the buttons after it do not move', async ({ page }) => {
  const undo = page.locator('[data-action="edit.undo"]').first();
  const before = (await undo.boundingBox())!.x;
  await draw(page);
  await expect(page.getByTestId('save-status')).not.toHaveAttribute('data-status', 'saved');
  const during = (await undo.boundingBox())!.x;
  await ready(page);
  const after = (await undo.boundingBox())!.x;
  expect(during).toBe(before);
  expect(after).toBe(before);
});

test('quick pen bar appears when the side panel is closed and changes color and width', async ({
  page,
}) => {
  await page.keyboard.press('p');
  await closePanel(page);
  const bar = page.getByTestId('quick-pen-bar');
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'צבע #dc2626' }).click();
  await bar.getByRole('button', { name: 'גודל 8' }).click();
  const { pen } = await state(page);
  expect(pen.color).toBe('#dc2626');
  expect(pen.width).toBe(8);
  // מחק: רק גדלים
  await page.keyboard.press('e');
  await expect(bar).toHaveAttribute('data-tool', 'eraser');
  await expect(bar.getByRole('group', { name: 'גודל המחק' })).toBeVisible();
  // פתיחת חלונית מסתירה את הבר
  await page.getByRole('button', { name: 'תבניות ורקעים' }).click();
  await expect(bar).toHaveCount(0);
});

test('clicking the version opens the release notes', async ({ page }) => {
  await page.getByRole('button', { name: 'הגדרות' }).first().click();
  await page.locator('[data-action="release-notes"]').click();
  const notes = page.getByTestId('release-notes');
  await expect(notes).toBeVisible();
  await expect(notes.getByRole('region', { name: 'גרסה 0.9.2' })).toBeVisible();
  await notes.getByRole('button', { name: 'סגירה' }).click();
  await expect(notes).toHaveCount(0);
});

test('pages: numbered on infinite boards, rename, duplicate and delete from the menu', async ({
  page,
}) => {
  await page.locator('[data-action="page.add"]').click();
  await expect(page.getByRole('tab', { name: 'עמוד 2' })).toBeVisible();
  // שינוי שם בלחצן ימני
  await page.getByRole('tab', { name: 'עמוד 1' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'שינוי שם' }).click();
  await page.getByRole('textbox', { name: 'שם לעמוד 1' }).fill('פתיחה');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tab', { name: 'עמוד 1: פתיחה' })).toBeVisible();
  // לחיצה כפולה – שינוי שם
  await page.getByRole('tab', { name: 'עמוד 2' }).dblclick();
  await page.getByRole('textbox', { name: 'שם לעמוד 2' }).fill('תרגול');
  await page.keyboard.press('Enter');
  // שכפול
  await page.getByRole('tab', { name: 'עמוד 2: תרגול' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'שכפול העמוד' }).click();
  await expect(page.getByRole('tab')).toHaveCount(3);
  let s = await state(page);
  expect(s.pages.map((p: any) => p.name)).toEqual(['פתיחה', 'תרגול', 'תרגול']);
  // השם נשמר
  await ready(page);
  await page.reload();
  await ready(page);
  await expect(page.getByRole('tab', { name: 'עמוד 1: פתיחה' })).toBeVisible();
  // מחיקה
  await page.getByRole('tab', { name: 'עמוד 3: תרגול' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'מחיקת העמוד' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'מחיקת העמוד' }).click();
  await expect(page.getByRole('tab')).toHaveCount(2);
  s = await state(page);
  expect(s.pages).toHaveLength(2);
});

test('pages: drag a page to change the order', async ({ page }) => {
  await page.locator('[data-action="page.add"]').click();
  await page.locator('[data-action="page.add"]').click();
  const ids = (await state(page)).pages.map((p: any) => p.id);
  const first = (await page.getByRole('tab', { name: 'עמוד 1' }).boundingBox())!;
  const third = (await page.getByRole('tab', { name: 'עמוד 3' }).boundingBox())!;
  // בכיוון ימין-לשמאל עמוד 3 משמאל; גוררים את עמוד 1 אל מעבר לו
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(third.x - 4, third.y + third.height / 2, { steps: 8 });
  await page.mouse.up();
  const after = (await state(page)).pages.map((p: any) => p.id);
  expect(after).toEqual([ids[1], ids[2], ids[0]]);
  // לחיצה רגילה עדיין עוברת לעמוד
  await page.getByRole('tab', { name: 'עמוד 1' }).click();
  expect((await state(page)).pageId).toBe(ids[1]);
});

test('when the browser blocks storage the app still works, with a clear warning', async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const deny = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    Object.defineProperty(window, 'indexedDB', { get: deny, configurable: true });
    Object.defineProperty(window, 'localStorage', { get: deny, configurable: true });
  });
  await page.goto('/?debug=1&start=1');
  await expect(page.getByTestId('notice')).toContainText('חוסמים שמירה');
  await page
    .getByRole('button', { name: /משבצות/ })
    .first()
    .click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-memory-only', 'true');
  await draw(page);
  await expect(page.getByTestId('board')).toHaveAttribute('data-object-count', '1');
  await ctx.close();
});
