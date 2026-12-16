import { expect, test, type Page } from "@playwright/test";

const CUSTOMER_PROFILE = {
  id: 4,
  fullName: "Trần Minh Quân (Customer)",
  email: "customer@helpdesk.test",
  phone: "0900000004",
  roles: ["CUSTOMER"],
  teamIds: [],
  customerId: 1,
  isActive: true,
  isAvailable: false,
};

const SUPERVISOR_PROFILE = {
  id: 2,
  fullName: "Lê Quốc Bảo (Supervisor)",
  email: "supervisor@helpdesk.test",
  phone: "0900000002",
  roles: ["SUPERVISOR"],
  teamIds: [1],
  customerId: null,
  isActive: true,
  isAvailable: true,
};

const ADMIN_PROFILE = {
  id: 1,
  fullName: "Quản trị viên Hệ thống",
  email: "admin@helpdesk.test",
  phone: "0900000001",
  roles: ["ADMIN"],
  teamIds: [],
  customerId: null,
  isActive: true,
  isAvailable: false,
};

async function setupLoggedInRole(
  page: Page,
  profile: typeof CUSTOMER_PROFILE | typeof SUPERVISOR_PROFILE | typeof ADMIN_PROFILE,
) {
  await page.addInitScript(
    (tokens) => {
      sessionStorage.setItem("helpdesk.session", JSON.stringify(tokens));
    },
    {
      accessToken: `mock-access-${profile.id}`,
      refreshToken: `mock-refresh-${profile.id}`,
    },
  );

  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (p === "/api/v1/auth/me" && req.method() === "GET") {
      return route.fulfill({ json: profile });
    }
    if (p === "/api/v1/categories") {
      return route.fulfill({
        json: [
          { id: 1, code: "PAYMENT", name: "Thanh toán & Hóa đơn", isActive: true },
        ],
      });
    }
    if (p === "/api/v1/teams" || p === "/api/v1/admin/teams") {
      return route.fulfill({
        json: [
          {
            id: 1,
            code: "SUPPORT_GENERAL",
            name: "Nhóm Hỗ trợ Chung",
            supervisorId: 2,
            supervisorName: "Lê Quốc Bảo",
            memberCount: 5,
            isActive: true,
          },
        ],
      });
    }
    if (p === "/api/v1/notifications") {
      return route.fulfill({
        json: { items: [], page: 0, size: 20, totalElements: 3, totalPages: 1 },
      });
    }
    if (p === "/api/v1/customer/kb/articles") {
      return route.fulfill({
        json: { items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 },
      });
    }
    if (p === "/api/v1/tickets") {
      return route.fulfill({
        json: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
      });
    }
    if (p === "/api/v1/reports/overview") {
      return route.fulfill({
        json: {
          period: {
            days: 30,
            from: "2026-11-16T00:00:00Z",
            asOf: "2026-12-16T00:00:00Z",
            displayTimezone: "Asia/Ho_Chi_Minh",
          },
          scope: { teamId: null, teamName: "Toàn hệ thống" },
          tickets: {
            totalTickets: 0,
            openTickets: 0,
            byStatus: [],
            byCategory: [],
          },
          sla: {
            avgFirstResponseSeconds: null,
            avgNetResolutionSeconds: null,
            complianceRatePercent: null,
            eligibleSlaCount: 0,
            metSlaCount: 0,
            overdueTicketCount: 0,
            recentAlerts: [],
          },
          csat: { averageScore: null, submittedCount: 0, distribution: [] },
        },
      });
    }
    return route.abort("failed");
  });
}

async function setupLoggedInStorefront(page: Page) {
  await setupLoggedInRole(page, CUSTOMER_PROFILE);
}

async function getGridColumnCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const grid = document.querySelector(".ts-grid");
    if (!grid) return 0;
    const cols = getComputedStyle(grid).gridTemplateColumns.trim();
    if (!cols || cols === "none") return 0;
    return cols.split(/\s+/).length;
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return (
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
    );
  });
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("Storefront responsive layout", () => {
  test.beforeEach(async ({ page }) => {
    await setupLoggedInStorefront(page);
  });

  for (const vp of [
    { name: "PC 1440px", width: 1440, height: 900, expectedCols: 4 },
    { name: "Laptop 1280px", width: 1280, height: 800, expectedCols: 4 },
    {
      name: "Compact Laptop 1025px",
      width: 1025,
      height: 768,
      expectedCols: 4,
    },
  ]) {
    test(`${vp.name}: keeps single-row header when logged in and ${vp.expectedCols}-col grid`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      const brand = page.locator(".ts-brand");
      const accountBtn = page.getByRole("button", {
        name: /Tài khoản Trần Minh Quân/,
      });
      const cartBtn = page.locator(".ts-cart-btn");
      const header = page.locator(".ts-header");

      await expect(brand).toBeVisible();
      await expect(accountBtn).toBeVisible();
      await expect(cartBtn).toBeVisible();

      const [headerBox, brandBox, accountBox, cartBox] = await Promise.all([
        header.boundingBox(),
        brand.boundingBox(),
        accountBtn.boundingBox(),
        cartBtn.boundingBox(),
      ]);

      expect(headerBox).not.toBeNull();
      expect(brandBox).not.toBeNull();
      expect(accountBox).not.toBeNull();
      expect(cartBox).not.toBeNull();

      expect(headerBox!.height).toBeLessThanOrEqual(80);
      expect(Math.abs(accountBox!.y - brandBox!.y)).toBeLessThan(16);
      expect(Math.abs(cartBox!.y - brandBox!.y)).toBeLessThan(16);

      expect(await getGridColumnCount(page)).toBe(vp.expectedCols);
      await assertNoHorizontalOverflow(page);
    });
  }

  for (const vp of [
    { name: "Tablet 768px", width: 768, height: 1024, expectedCols: 3 },
    { name: "Small Tablet 600px", width: 600, height: 900, expectedCols: 2 },
    { name: "Mobile 390px", width: 390, height: 844, expectedCols: 1 },
    { name: "Mobile 360px", width: 360, height: 800, expectedCols: 1 },
  ]) {
    test(`${vp.name}: aligns brand/account/cart on row 1 with ${vp.expectedCols}-col grid and no overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      const brand = page.locator(".ts-brand");
      const accountBtn = page.getByRole("button", {
        name: /Tài khoản Trần Minh Quân/,
      });
      const cartBtn = page.locator(".ts-cart-btn");

      await expect(brand).toBeVisible();
      await expect(accountBtn).toBeVisible();
      await expect(cartBtn).toBeVisible();

      const [brandBox, accountBox, cartBox] = await Promise.all([
        brand.boundingBox(),
        accountBtn.boundingBox(),
        cartBtn.boundingBox(),
      ]);

      expect(brandBox).not.toBeNull();
      expect(accountBox).not.toBeNull();
      expect(cartBox).not.toBeNull();

      expect(Math.abs(accountBox!.y - brandBox!.y)).toBeLessThan(16);
      expect(Math.abs(cartBox!.y - brandBox!.y)).toBeLessThan(16);

      expect(await getGridColumnCount(page)).toBe(vp.expectedCols);
      await assertNoHorizontalOverflow(page);
    });
  }

  test("ProductDetail 1280px: sticky nav clears header, related images contain, zero AntD mask deprecation", async ({
    page,
  }) => {
    const warnings: string[] = [];
    page.on("console", (msg) => {
      if (/(mask|deprecated)/i.test(msg.text())) {
        warnings.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/cua-hang/iphone-16-pro-max");

    const pdNav = page.locator(".pd-nav");
    await expect(pdNav).toBeVisible();

    const styles = await page.evaluate(() => {
      const nav = document.querySelector(".pd-nav");
      const relatedImg = document.querySelector(".pd-related-card img");
      return {
        navTop: nav ? getComputedStyle(nav).top : null,
        relatedFit: relatedImg ? getComputedStyle(relatedImg).objectFit : null,
      };
    });

    expect(styles.navTop).toBe("66px");
    expect(styles.relatedFit).toBe("contain");
    expect(warnings).toEqual([]);
    await assertNoHorizontalOverflow(page);
  });

  for (const path of ["/gio-hang", "/ho-tro"]) {
    test(`Customer mobile 390px (${path}): public header does not overflow and keeps logout + menu inside viewport`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);

      const logoutBtn = page.getByRole("button", {
        name: "Đăng xuất",
        exact: true,
      });
      const menuBtn = page.getByRole("button", {
        name: "Mở menu",
        exact: true,
      });

      await expect(logoutBtn).toBeVisible();
      await expect(menuBtn).toBeVisible();

      const headerMetrics = await page.evaluate(() => {
        const h = document.querySelector("header.site-header");
        const shell = h?.parentElement;
        return {
          hOverflow: h ? h.scrollWidth - h.clientWidth : -1,
          shellOverflowX: shell ? getComputedStyle(shell).overflowX : null,
        };
      });

      expect(headerMetrics.hOverflow).toBeLessThanOrEqual(0);
      expect(headerMetrics.shellOverflowX).toBe("clip");

      const [logoutBox, menuBox] = await Promise.all([
        logoutBtn.boundingBox(),
        menuBtn.boundingBox(),
      ]);
      expect(logoutBox).not.toBeNull();
      expect(menuBox).not.toBeNull();
      expect(logoutBox!.x + logoutBox!.width).toBeLessThanOrEqual(390);
      expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(390);
      await assertNoHorizontalOverflow(page);
    });
  }
});

test.describe("Staff header & Reports responsive regressions", () => {
  for (const vp of [
    { name: "Compact Laptop 1025px", width: 1025, height: 768 },
    { name: "Laptop 1280px", width: 1280, height: 800 },
    { name: "Mobile 390px", width: 390, height: 844 },
  ]) {
    test(`SUPERVISOR (${vp.name}) on /agent/tickets: ops header stays within viewport`, async ({
      page,
    }) => {
      await setupLoggedInRole(page, SUPERVISOR_PROFILE);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/agent/tickets");

      const logoutBtn = page.getByRole("button", {
        name: "Đăng xuất",
        exact: true,
      });
      await expect(logoutBtn).toBeVisible();

      const logoutBox = await logoutBtn.boundingBox();
      expect(logoutBox).not.toBeNull();
      expect(logoutBox!.x + logoutBox!.width).toBeLessThanOrEqual(vp.width);

      const hOverflow = await page.evaluate(() => {
        const h = document.querySelector("header.site-header--ops");
        return h ? h.scrollWidth - h.clientWidth : -1;
      });
      expect(hOverflow).toBeLessThanOrEqual(0);
      await assertNoHorizontalOverflow(page);
    });

    test(`ADMIN (${vp.name}) on /admin/reports: ops header stays within viewport and zero AntD addonAfter deprecation`, async ({
      page,
    }) => {
      const warnings: string[] = [];
      page.on("console", (msg) => {
        if (/(addonAfter|deprecated)/i.test(msg.text())) {
          warnings.push(msg.text());
        }
      });

      await setupLoggedInRole(page, ADMIN_PROFILE);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/admin/reports");

      const logoutBtn = page.getByRole("button", {
        name: "Đăng xuất",
        exact: true,
      });
      await expect(logoutBtn).toBeVisible();

      const logoutBox = await logoutBtn.boundingBox();
      expect(logoutBox).not.toBeNull();
      expect(logoutBox!.x + logoutBox!.width).toBeLessThanOrEqual(vp.width);

      const metrics = await page.evaluate(() => {
        const h = document.querySelector("header.site-header--ops");
        const root = h?.parentElement;
        return {
          hOverflow: h ? h.scrollWidth - h.clientWidth : -1,
          overflowX: root ? getComputedStyle(root).overflowX : null,
        };
      });
      expect(metrics.hOverflow).toBeLessThanOrEqual(0);
      expect(metrics.overflowX).toBe("clip");
      expect(warnings).toEqual([]);
      await assertNoHorizontalOverflow(page);
    });
  }
});
