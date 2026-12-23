import { test, expect } from "@playwright/test";

test("admin expands only the selected department and sees its agents", async ({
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
  const requested: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    switch (url.pathname) {
      case "/api/v1/auth/me":
        return route.fulfill({
          json: {
            id: 1,
            fullName: "Quản lý",
            email: "admin@example.org",
            roles: ["SUPERVISOR"],
            teamIds: [],
            isActive: true,
          },
        });
      case "/api/v1/teams":
        return route.fulfill({
          json: [
            {
              id: 2,
              name: "Kỹ thuật",
              code: "TECH",
              supervisorId: 7,
              supervisorName: "Nguyễn Mai",
              isActive: true,
              memberCount: 2,
            },
            {
              id: 3,
              name: "Bảo hành",
              code: "BH",
              supervisorId: 8,
              supervisorName: "Lê Sơn",
              isActive: false,
              memberCount: 0,
            },
          ],
        });
      case "/api/v1/admin/users": {
        const team = url.searchParams.get("teamId");
        if (url.searchParams.get("role") !== "AGENT" || !team) break;
        requested.push(team);
        return route.fulfill({
          json:
            team === "2"
              ? [
                  {
                    id: 9,
                    fullName: "Trần An",
                    email: "an@example.org",
                    isActive: true,
                    roles: ["AGENT"],
                    teamIds: [2],
                  },
                ]
              : [],
        });
      }
      case "/api/v1/notifications":
        return route.fulfill({
          json: { items: [], totalElements: 0, totalPages: 0 },
        });
      case "/api/v1/guest/cart":
        return route.fulfill({ json: { version: 0, items: {} } });
      case "/api/v1/products":
      case "/api/v1/categories":
        return route.fulfill({ json: [] });
    }
    unexpected.push(url.pathname);
    return route.abort();
  });
  await page.goto("/admin/departments");
  const tech = page.getByRole("button", { name: /Kỹ thuật.*Nguyễn Mai/ });
  await expect(tech).toBeVisible();
  expect(requested).toEqual([]);
  await tech.click();
  await expect(page.getByText("Trần An")).toBeVisible();
  await expect(tech).toHaveAttribute("aria-expanded", "true");
  await tech.click();
  await expect(page.getByText("Trần An")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /Bảo hành.*Lê Sơn/ }).click();
  await expect(
    page.getByText("Phòng ban này chưa có nhân viên."),
  ).toBeVisible();
  expect(requested).toEqual(["2", "3"]);
  expect(unexpected).toEqual([]);
});
