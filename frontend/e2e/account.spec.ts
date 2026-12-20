import { products } from "../src/features/store/catalog.fixture";
import { test, expect, type Page } from "@playwright/test";

async function session(page: Page, role: string) {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "helpdesk.session",
      JSON.stringify({ accessToken: "test", refreshToken: "test" }),
    ),
  );
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/products")) return route.fulfill({ json: products });
    if (path.endsWith("/cart"))
      return route.fulfill({ json: { version: 0, items: {} } });
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: {
          id: 17,
          roles: [role],
          fullName: "Nguyễn Minh Anh",
          customerId: 4,
          teamIds: [2],
          email: "anh@example.test",
          phone: "0900000000",
        },
      });
    return route.fulfill({ json: { items: [], totalElements: 0, size: 10 } });
  });
}
test("Khách hàng xem hồ sơ và lịch sử mua hàng", async ({ page }) => {
  await session(page, "CUSTOMER");
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /Tài khoản Nguyễn/ });
  const profile = page.getByRole("menuitem", { name: "Thông tin cá nhân" });
  await trigger.hover();
  await page.waitForTimeout(300);
  await expect(profile).toHaveCount(0);
  let address: unknown = null;
  let writes = 0;
  await page.route("**/customer/shipping-address", (route) => {
    if (route.request().method() === "PUT") {
      writes++;
      address = route.request().postDataJSON();
      return route.fulfill({ status: 204 });
    }
    return address
      ? route.fulfill({ json: address })
      : route.fulfill({ status: 204 });
  });
  await trigger.click();
  await profile.click();
  await expect(page.getByLabel("Họ tên người nhận")).toHaveValue(
    "Nguyễn Minh Anh",
  );
  await expect(page.getByText("Đổi mật khẩu")).toHaveCount(0);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(async () => {
        const rect = await page.locator(".account-popover").boundingBox();
        return !!rect && rect.x >= 0 && rect.x + rect.width <= width + 1;
      })
      .toBe(true);
  }
  await page.getByLabel("Tỉnh / Thành phố").fill("Hà Nội");
  await page.getByLabel("Phường / Xã").fill("Bạch Mai");
  await page.getByLabel("Địa chỉ cụ thể").fill("12 Đường Mẫu");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByText(/Đã lưu thông tin/)).toBeVisible();
  await trigger.click();
  await profile.click();
  await expect(page.getByLabel("Địa chỉ cụ thể")).toHaveValue("12 Đường Mẫu");
  await page.getByLabel("Địa chỉ cụ thể").fill("Bỏ thay đổi");
  await page.getByRole("button", { name: "Hủy" }).click();
  expect(writes).toBe(1);
  await expect(page).toHaveURL("/");
  await trigger.click();
  await page.getByRole("menuitem", { name: "Đơn hàng đã mua" }).click();
  await expect(page.getByText(/Chưa có đơn hàng/)).toBeVisible();
  await page.route("**/customer/purchases**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            orderCode: "CH01",
            productSummary: "Điện thoại 256 GB",
            totalVnd: 15000000,
            purchasedAt: "2026-12-16T16:00:00Z",
          },
        ],
        totalElements: 1,
        size: 10,
      },
    }),
  );
  await page.reload();
  await expect(page.getByText("Điện thoại 256 GB")).toBeVisible();
});
test("Nội bộ trên di động", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await session(page, "AGENT");
  await page.goto("/kb");
  await page.getByRole("button", { name: /Tài khoản Nguyễn/ }).click();
  await page.getByRole("menuitem", { name: "Thông tin cá nhân" }).click();
  await expect(page.getByText("Nhân viên hỗ trợ")).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();

  await page.getByRole("button", { name: /Tài khoản Nguyễn/ }).click();
  await expect(
    page.getByRole("menuitem", { name: "Đơn hàng đã mua" }),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("menuitem", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByRole("dialog", { name: "Đổi mật khẩu" })).toBeVisible();
  await expect(page.getByLabel("Mật khẩu hiện tại")).toBeVisible();
  await page.goto("/tai-khoan");
  await expect(page).toHaveURL(/agent\/tickets$/);
});
test("Đổi mật khẩu từ cửa hàng", async ({ page }) => {
  await session(page, "CUSTOMER");
  await page.goto("/store");
  const trigger = page.getByRole("button", { name: /Tài khoản Nguyễn/ });
  await trigger.focus();
  await trigger.press("Enter");
  await page.getByRole("menuitem", { name: "Đổi mật khẩu" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Mật khẩu hiện tại").fill("old-password");
  await page.locator("#newPassword").fill("new-password");
  await page.locator("#confirmation").fill("wrong");
  const submit = page.getByRole("button", { name: "Lưu", exact: true });
  await submit.click();
  await expect(page.getByText(/chưa khớp/)).toBeVisible();
  await page.locator("#confirmation").fill("new-password");
  let calls = 0;
  await page.route("**/auth/me/password", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      currentPassword: "old-password",
      newPassword: "new-password",
    });
    return ++calls === 1
      ? route.fulfill({
          status: 422,
          json: { detail: "Mật khẩu hiện tại không đúng." },
        })
      : route.fulfill({ status: 204 });
  });
  await submit.click();
  await expect(page.getByText(/hiện tại không đúng/)).toBeVisible();
  await submit.click();
  await expect(page).toHaveURL(/\/login$/);
});
