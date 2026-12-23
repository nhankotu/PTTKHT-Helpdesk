import { expect, test } from "@playwright/test";

test("department supervisor reads assigned tickets without management controls", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "helpdesk.session",
      JSON.stringify({
        accessToken: "test-access",
        refreshToken: "test-refresh",
      }),
    ),
  );
  const unexpected: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    switch (url.pathname) {
      case "/api/v1/auth/me":
        return route.fulfill({
          json: {
            id: 8,
            fullName: "Trưởng phòng mẫu",
            email: "lead@example.org",
            roles: ["DEPARTMENT_SUPERVISOR"],
            teamIds: [],
            customerId: null,
            isActive: true,
          },
        });
      case "/api/v1/department/employees":
        return route.fulfill({
          json: [
            {
              teamId: 3,
              team: "Kỹ thuật",
              agentId: 9,
              name: "Nhân viên mẫu",
              open: 1,
              completed: 0,
              cancelled: 0,
              resolvedByAgent: 2,
            },
          ],
        });
      case "/api/v1/department/tickets":
        if (
          url.searchParams.get("teamId") === "3" &&
          url.searchParams.get("agentId") === "9"
        )
          return route.fulfill({
            json: [
              { code: "KT-123", subject: "Bảo hành", status: "IN_PROGRESS" },
            ],
          });
        break;
      case "/api/v1/guest/cart":
        return route.fulfill({ json: { version: 0, items: {} } });
      case "/api/v1/products":
      case "/api/v1/categories":
        return route.fulfill({ json: [] });
    }
    unexpected.push(url.pathname);
    return route.abort();
  });
  await page.goto("/department");
  await page
    .getByRole("button", { name: "Xem ticket của Nhân viên mẫu" })
    .click();
  await expect(page.getByText("KT-123")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cấu hình" })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("KT-123")).toBeVisible();
  expect(unexpected).toEqual([]);
});
