import { test, expect } from "../tests/support/browser.js";
import { seed } from "../src/accounting.js";

test("responsive interface opens a journal page, dismisses menus and drawers, and preserves live journal search", async ({
  page,
}) => {
  const data = seed();
  const titles = [
    "تحصيل رسوم دورة تدريبية",
    "سداد أجور المدربين",
    "تحصيل رسوم ورشة تدريب",
  ];
  const today = new Date();
  data.entries = titles.map((description, i) => ({
    id: `visual-${i}`,
    number: i + 1,
    date: new Date(Date.UTC(today.getFullYear(), today.getMonth() - 2 + i, 1)).toISOString().slice(0, 10),
    description,
    attachments: [],
    lines: [
      {
        accountId: i === 1 ? "teachers" : "cash",
        debit: (i + 1) * 125000,
        credit: 0,
      },
      {
        accountId: i === 1 ? "cash" : "courses",
        debit: 0,
        credit: (i + 1) * 125000,
      },
    ],
  }));
  data.draftEntries = [
    {
      ...data.entries[0],
      id: "draft",
      number: undefined,
      draftNumber: 1,
      description: "مسودة رسوم دورة جديدة",
    },
  ];
  await page.addInitScript(
    (d) => localStorage.setItem("ghc-demo-v1", JSON.stringify(d)),
    data,
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.getByRole("button", { name: "استكشاف النسخة التجريبية" }).click();
  await expect(page.locator(".info-card")).toContainText("لديك 1 مسودة");
  const draft = page
    .locator("tbody tr")
    .filter({ hasText: "مسودة رسوم دورة جديدة" });
  await expect(draft).toContainText("مسودة D-0001");
  await expect(draft.locator(".journal-state")).toHaveText("مسودة");
  await expect(page.locator("main")).not.toContainText("undefined");
  await page.screenshot({
    path: "/workspace/artifacts/ghc-refined-dashboard.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "مراجعة المسودات" }).click();
  await expect(page.getByLabel("حالة القيد", { exact: true })).toHaveValue(
    "مسودة",
  );
  await expect(page.locator(".journal-row")).toHaveCount(1);
  await page.getByRole("button", { name: "إلغاء الفلتر" }).click();
  const search = page.getByLabel("بحث بعنوان القيد");
  await search.pressSequentially("تحصيل");
  await expect(search).toBeFocused();
  await expect(page.locator(".journal-row")).toHaveCount(2);
  await page.getByRole("button", { name: "إلغاء الفلتر" }).click();
  await page.screenshot({
    path: "/workspace/artifacts/ghc-refined-journals.png",
    fullPage: true,
    animations: "disabled",
  });
  const more = page.getByRole("button", { name: "إجراءات #0003", exact: true });
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator(".journal-menu")).toHaveCount(0);
  await more.click();
  await search.click();
  await expect(page.locator(".journal-menu")).toHaveCount(0);
  const add = page.getByRole("button", { name: "أضف قيد", exact: true });
  await search.fill("تحصيل");
  await add.click();
  const heading = page.getByRole("heading", {
    name: "إضافة قيد يومي",
    exact: true,
  });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/#\/entries\/new$/);
  await page.screenshot({
    path: "/workspace/artifacts/ghc-refined-entry-form.png",
    animations: "disabled",
  });
  await page.goBack();
  await expect(search).toHaveValue("تحصيل");
  await expect(page.locator(".journal-row")).toHaveCount(2);
  await page.goForward();
  await expect(heading).toBeVisible();
  await page.getByRole("button", { name: "رجوع", exact: true }).click();
  await expect(search).toHaveValue("تحصيل");
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  await page
    .locator(".journal-row")
    .filter({ hasText: titles[2] })
    .locator(".journal-title")
    .click();
  await expect(
    page
      .getByRole("navigation")
      .getByRole("button", { name: "القيود اليومية", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.screenshot({
    path: "/workspace/artifacts/ghc-refined-journal-detail.png",
    fullPage: true,
    animations: "disabled",
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("aside")).toBeHidden();
  const menu = page.getByRole("button", { name: "فتح قائمة التنقل" });
  await menu.click();
  await expect(page.locator("aside")).toBeVisible();
  await expect(page.locator(".main")).toHaveAttribute("inert", "");
  await page.keyboard.press("Escape");
  await expect(page.locator("aside")).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await page
    .getByRole("button", { name: "إغلاق القائمة", exact: true })
    .click({ position: { x: 20, y: 300 } });
  await expect(page.locator("aside")).toBeHidden();
  await menu.click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "القيود اليومية", exact: true })
    .click();
  await expect(page.locator("aside")).toBeHidden();
  const filters = page.getByRole("button", {
    name: "بحث وتصفية القيود",
    exact: true,
  });
  await expect(filters).toHaveAttribute("aria-expanded", "false");
  await filters.click();
  await search.fill("تحصيل");
  await expect(page.locator(".journal-row")).toHaveCount(2);
  await page.getByRole("button", { name: "إلغاء الفلتر" }).click();
  await filters.click();
  await expect(search).toBeHidden();
  await page.screenshot({
    path: "/workspace/artifacts/ghc-refined-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("main")).toHaveCSS("animation-name", "none");
  expect(errors).toEqual([]);
});

test("desktop rail and report groups keep navigation usable across viewport changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "استكشاف النسخة التجريبية" }).click();
  const nav = page.getByRole("navigation");
  const reports = nav.getByRole("button", {
    name: "التقارير المالية",
    exact: true,
  });
  await reports.click();
  await expect(reports).toHaveAttribute("aria-expanded", "false");
  await expect(nav.getByRole("button", { name: "حساب الأستاذ" })).toHaveCount(
    0,
  );
  await page.getByTitle("طي القائمة الجانبية").click();
  await expect(page.locator("#main-sidebar")).toHaveCSS("width", "74px");
  await nav.getByRole("button", { name: "حساب الأستاذ", exact: true }).click();
  await expect(page.locator(".page-heading h1")).toHaveText("حساب الأستاذ");
  await page.reload();
  await page.getByRole("button", { name: "استكشاف النسخة التجريبية" }).click();
  await expect(page.getByTitle("توسيع القائمة الجانبية")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("فتح قائمة التنقل").click();
  await expect(
    nav.getByRole("button", { name: "التقارير المالية" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("فتح قائمة التنقل")).toBeFocused();
});

test("journal columns stay aligned and keep debit and credit labels on mobile", async ({
  page,
}) => {
  const data = seed();
  data.entries = [
    {
      id: "register-layout",
      number: 46,
      date: "2026-12-05",
      description: "قيد اختبار العرض",
      lines: [
        { accountId: "cash", debit: 25000, credit: 0 },
        { accountId: "courses", debit: 0, credit: 25000 },
      ],
    },
  ];
  await page.addInitScript(
    (d) => localStorage.setItem("ghc-demo-v1", JSON.stringify(d)),
    data,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "استكشاف النسخة التجريبية" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "القيود اليومية" })
    .click();
  const row = page.locator(".journal-row");
  const columns = page.locator(".register-head > span");
  for (const [index, selector] of [
    ".journal-row-main",
    ".debit-side",
    ".credit-side",
    ".entry-files",
    ".journal-row-total",
  ].entries()) {
    const heading = await columns.nth(index).boundingBox();
    const cell = await row.locator(selector).boundingBox();
    expect(Math.abs(heading.x - cell.x)).toBeLessThan(2);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".register-head")).toBeHidden();
  await expect(row.getByText("مدين", { exact: true })).toBeVisible();
  await expect(row.getByText("دائن", { exact: true })).toBeVisible();
  await expect(row.locator(".journal-row-total")).toContainText("250.00");
});

test("direct new-entry link supports refresh, mobile layout and an in-app return", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/entries/new");
  const enter = page.getByRole("button", { name: "استكشاف النسخة التجريبية" });
  await enter.click();
  const title = page.getByRole("heading", {
    name: "إضافة قيد يومي",
    exact: true,
  });
  await expect(title).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "حفظ مسودة", exact: true }),
  ).toBeVisible();
  await page.reload();
  await enter.click();
  await expect(title).toBeVisible();
  await page.getByRole("button", { name: "رجوع", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "القيود اليومية", exact: true }),
  ).toBeVisible();
});
