import { expect, test } from "@playwright/test";

test("Customer links an order from PurchaseHistory to SupportCenter and submits orderCode", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "helpdesk.session",
      JSON.stringify({ accessToken: "test", refreshToken: "test" }),
    );
  });

  let submittedBody: Record<string, unknown> | null = null;

  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;

    if (path === "/api/v1/auth/me") {
      return route.fulfill({
        json: {
          id: 4,
          roles: ["CUSTOMER"],
          fullName: "Trần Minh Quân",
          customerId: 1,
          teamIds: [],
          email: "customer@helpdesk.local",
          phone: "0900000004",
          isActive: true,
        },
      });
    }
    if (path === "/api/v1/customer/purchases") {
      return route.fulfill({
        json: {
          items: [
            {
              orderCode: "ORD-2026-88",
              purchasedAt: "2026-12-20T08:00:00Z",
              productSummary: "iPhone 16 Pro 256GB",
              totalVnd: 28990000,
            },
          ],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }
    if (path === "/api/v1/customer/kb/articles") {
      return route.fulfill({
        json: {
          items: [],
          page: 0,
          size: 50,
          totalElements: 0,
          totalPages: 0,
          first: true,
          last: true,
        },
      });
    }
    if (path === "/api/v1/categories") {
      return route.fulfill({
        json: [
          { id: 1, code: "ORDER", name: "Đơn hàng", isActive: true },
          { id: 2, code: "TECHNICAL", name: "Kỹ thuật", isActive: true },
        ],
      });
    }
    if (path === "/api/v1/intake/web-requests" && req.method() === "POST") {
      submittedBody = req.postDataJSON() as Record<string, unknown>;
      return route.fulfill({
        json: {
          requestId: 10,
          idempotencyKey: "key-1",
          processStatus: "PROCESSED",
          ticketId: 99,
          ticketCode: "HD-2026-0099",
          duplicate: false,
          receivedAt: "2026-12-24T05:00:00Z",
        },
      });
    }
    return route.fulfill({ json: { items: [], totalElements: 0, size: 10 } });
  });

  await page.goto("/tai-khoan?tab=orders");
  const supportLink = page.getByRole("link", { name: "Yêu cầu hỗ trợ" });
  await expect(supportLink).toBeVisible();
  await supportLink.click();

  await expect(page).toHaveURL(/\/ho-tro\?orderCode=ORD-2026-88/);
  await expect(page.getByLabel(/Tiêu đề yêu cầu/)).toHaveValue(
    "Hỗ trợ đơn hàng ORD-2026-88",
  );
  await page.getByRole("button", { name: /Gửi yêu cầu hỗ trợ/i }).click();

  await expect(page.getByText("HD-2026-0099")).toBeVisible();
  expect(submittedBody).toMatchObject({
    subject: "Hỗ trợ đơn hàng ORD-2026-88",
    categoryId: 1,
    orderCode: "ORD-2026-88",
  });
});

test("Agent sees ticket orderCode badge and looks up purchase history in Drawer", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "helpdesk.session",
      JSON.stringify({ accessToken: "test", refreshToken: "test" }),
    );
  });

  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path === "/api/v1/auth/me") {
      return route.fulfill({
        json: {
          id: 3,
          roles: ["AGENT"],
          fullName: "Nguyễn Văn An",
          teamIds: [1],
          email: "agent.an@helpdesk.local",
          phone: "0900000003",
          isActive: true,
        },
      });
    }
    if (path === "/api/v1/tickets/77") {
      return route.fulfill({
        json: {
          id: 77,
          ticketCode: "HD-2026-0077",
          conversationId: 12,
          parentTicketId: null,
          subject: "Hỗ trợ đơn hàng ORD-2026-88",
          description: "Mình muốn kiểm tra tình trạng đơn",
          status: "IN_PROGRESS",
          priority: "NORMAL",
          resolutionCode: null,
          cancelReason: null,
          channelId: 1,
          categoryId: 1,
          teamId: 1,
          assignedAgentId: 3,
          customerId: 1,
          allowedTransitions: ["RESOLVED", "CANCELLED"],
          resolvedAt: null,
          closedAt: null,
          createdAt: "2026-12-24T04:00:00Z",
          updatedAt: "2026-12-24T04:05:00Z",
          version: 1,
          orderCode: "ORD-2026-88",
        },
      });
    }
    if (path === "/api/v1/tickets/77/messages") {
      return route.fulfill({ json: [] });
    }
    if (path === "/api/v1/staff/purchases/search") {
      return route.fulfill({
        json: [
          {
            orderCode: "ORD-2026-88",
            purchasedAt: "2026-12-20T08:00:00Z",
            productSummary: "iPhone 16 Pro 256GB",
            totalVnd: 28990000,
            customerName: "Trần Minh Quân",
            customerPhone: "0900000004",
            customerEmail: "customer@helpdesk.local",
          },
        ],
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto("/agent/tickets/77");
  await expect(page.getByText("Đơn: ORD-2026-88")).toBeVisible();
  await page.getByRole("button", { name: "Tra cứu đơn hàng" }).click();

  const drawer = page.getByRole("dialog", {
    name: "Tra cứu đơn hàng khách hàng",
  });
  await expect(drawer.getByText("iPhone 16 Pro 256GB")).toBeVisible();
  await expect(drawer.getByText(/0900000004/)).toBeVisible();
});
