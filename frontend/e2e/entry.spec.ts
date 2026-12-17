import { mockGuestCart } from "./storeMocks";
import { test, expect } from "@playwright/test";
import { products } from "../src/features/store/catalog.fixture";

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.title.startsWith("real registration")) return;
  await mockGuestCart(page);
  await page.route("**/api/v1/products", route => route.fulfill({ json: products }));
  await page.route("**/api/v1/customer/cart", route => route.fulfill({ json: {version: 0, items: {}} }));
});

test("an old login response cannot replace a newer registration session after navigation", async ({
  page,
}) => {
  const authResponse = (name: string, id: number) => ({
    accessToken: `mock-${name}`,
    refreshToken: `mock-refresh-${name}`,
    tokenType: "Bearer",
    expiresInSeconds: 3600,
    user: {
      id,
      fullName: name,
      email: `${name}@example.com`,
      roles: ["CUSTOMER"],
      teamIds: [],
      isActive: true,
      isAvailable: false,
    },
  });
  let releaseFirst!: () => void;
  const firstResponse = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  let loginStarted = false;
  let loginCompleted = false;
  await page.route("**/api/v1/auth/login", async (route) => {
    loginStarted = true;
    await firstResponse;
    try {
      await route.fulfill({ json: authResponse("First", 1) });
    } catch {
      /* Navigation may cancel the old request. */
    } finally {
      loginCompleted = true;
    }
  });
  await page.route("**/api/v1/auth/register", (route) =>
    route.fulfill({ json: authResponse("Second", 2) }),
  );
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("First@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect.poll(() => loginStarted).toBe(true);
  await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
  await page.getByLabel("Họ và tên", { exact: true }).fill("Second");
  await page.getByLabel("Email", { exact: true }).fill("Second@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Password123!");
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Tài khoản Second" }),
  ).toBeVisible();
  releaseFirst();
  await expect.poll(() => loginCompleted).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(sessionStorage.getItem("helpdesk.session")!).accessToken,
      ),
    )
    .toBe("mock-Second");
  await expect(
    page.getByRole("button", { name: "Tài khoản Second" }),
  ).toBeVisible();
});

test("browser offline fails promptly instead of queuing authentication indefinitely", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("offline@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await context.setOffline(true);
  try {
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Không thể kết nối");
    await expect(page.getByLabel("Email", { exact: true })).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "Đăng nhập", exact: true }),
    ).toBeEnabled();
  } finally {
    await context.setOffline(false);
  }
});

test("storefront opens an empty cart and limits the preview to nine products", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const cart = page.getByRole("button", { name: /^Giỏ hàng, / });
  const preview = page.getByRole("region", { name: "Xem nhanh giỏ hàng" });
  await cart.hover();
  await expect(preview).toContainText("0 sản phẩm");
  await cart.click();
  await expect(page).toHaveURL(/\/gio-hang$/);
  await expect(page.getByRole("dialog")).toContainText("Đăng nhập để tiếp tục");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("0 sản phẩm", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tiếp tục mua sắm" }).click();

  const add = page.locator(".ts-card-add");
  for (let i = 0; i < 9; i++) await add.nth(i).click();
  await add.first().click();
  await cart.hover();
  await expect(preview).toContainText("10 sản phẩm");
  await expect(preview.getByRole("listitem")).toHaveCount(9);
  await expect(preview).not.toContainText("++");
  await add.nth(9).click();
  await cart.hover();
  await expect(preview).toContainText("11 sản phẩm");
  await expect(preview.getByRole("listitem")).toHaveCount(9);
  await expect(preview.getByText("++")).toBeVisible();
  await preview.getByRole("link").click();
  await expect(page).toHaveURL(/\/gio-hang$/);
  await expect(page.getByText("11 sản phẩm", { exact: true })).toBeVisible();
});

test("desktop storefront deals, category menu and search results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Sản phẩm nổi bật" });
  const firstDeal = page.locator(".ts-deal-card h3").first();
  await expect(firstDeal).toBeVisible();
  const initialName = await firstDeal.innerText();
  await page.getByRole("button", { name: "Ưu đãi tiếp theo" }).click();
  await expect(firstDeal).not.toHaveText(initialName);
  await page.getByRole("button", { name: "Ưu đãi trước" }).click();
  await expect(firstDeal).toHaveText(initialName);

  await page.getByRole("button", { name: "Danh mục", exact: true }).click();
  await page.getByRole("menuitem", { name: "Laptop" }).click();
  await expect(banner).toBeHidden();
  await expect(page.locator(".ts-card").first()).toContainText(/laptop/i);
  await page.getByRole("link", { name: "CellphoneHUST", exact: true }).click();
  await expect(banner).toBeVisible();

  await page.getByRole("searchbox", { name: "Tìm sản phẩm" }).fill("iphone");
  await expect(banner).toBeHidden();
  await expect(page.locator(".ts-card").first()).toContainText(/iphone/i);
  await page.getByRole("button", { name: "Xóa từ khóa tìm kiếm" }).click();
  await expect(banner).toBeVisible();
});

test("storefront root, quick-add cart, and responsive dual entry pages", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator(".ts-hero-stage h1"),
  ).toHaveText("iPhone 18 Pro 256GB");
  await page.locator(".ts-hero-tab").nth(1).click();
  await expect(
    page.locator(".ts-hero-stage h1"),
  ).toHaveText(/Samsung Galaxy S26 Ultra/);
  await expect(page.locator(".ts-card")).toHaveCount(16);

  await page.locator(".ts-card-add").first().click();
  await expect(
    page.getByRole("button", { name: "Giỏ hàng, 1 sản phẩm" }),
  ).toBeVisible();

  for (const path of ["/", "/login", "/register", "/staff/login"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("Vui lòng nhập email hợp lệ.")).toBeVisible();
  await expect(page.getByText("Vui lòng nhập mật khẩu.")).toBeVisible();
});

test("registration validation, backend unavailable, and retry preserve inputs", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByLabel("Họ và tên", { exact: true }).fill("Nguyễn Minh An");
  await page.getByLabel("Email", { exact: true }).fill("an@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Mismatch123!");
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page.getByText("Mật khẩu nhập lại chưa khớp.")).toBeVisible();
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Password123!");
  await page.route("**/api/v1/auth/register", (route) => route.abort("failed"));
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Không thể kết nối");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "an@example.com",
  );
  await expect(
    page.getByRole("button", { name: "Tạo tài khoản", exact: true }),
  ).toBeEnabled();
});

test("real registration, restored session, logout, duplicate registration and login", async ({
  page,
}) => {
  const email = `fe-check-${Date.now()}@example.com`;
  await page.goto("/register");
  await page
    .getByLabel("Họ và tên", { exact: true })
    .fill("Kiểm thử giao diện");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Password123!");
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Tài khoản Kiểm thử giao diện" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tài khoản Kiểm thử giao diện" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Tài khoản Kiểm thử giao diện" })
    .click();
  await page.getByRole("menuitem", { name: /Đăng xuất/ }).click();
  await expect(
    page.getByRole("link", { name: "Đăng nhập", exact: true }),
  ).toBeVisible();
  await page.goto("/register");
  await page
    .getByLabel("Họ và tên", { exact: true })
    .fill("Kiểm thử giao diện");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Password123!");
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    /đã.*(tồn tại|sử dụng|đăng ký)/i,
  );
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("wrongpassword");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Email hoặc mật khẩu không đúng",
  );
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Tài khoản Kiểm thử giao diện" }),
  ).toBeVisible();
});
