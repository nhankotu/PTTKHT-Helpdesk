import { expect, test } from "@playwright/test";

test("Supervisor sees native social channels and can check configured provider", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "helpdesk.session",
      JSON.stringify({
        accessToken: "test-access",
        refreshToken: "test-refresh",
      }),
    );
  });
  let checked = false;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/auth/me")
      return route.fulfill({
        json: {
          id: 9,
          fullName: "Supervisor Test",
          email: "supervisor@example.test",
          phone: "0901234567",
          roles: ["SUPERVISOR"],
          teamIds: [2],
          isActive: true,
        },
      });
    if (path === "/api/v1/admin/social-integrations")
      return route.fulfill({
        json: [
          {
            provider: "FACEBOOK",
            accountCode: "FB_MESSENGER_NATIVE",
            configured: false,
            active: true,
            callbackPath: "/api/v1/webhooks/facebook/messenger",
            callbackUrl: null,
          },
          {
            provider: "TELEGRAM",
            accountCode: "TELEGRAM_BOT_MAIN",
            configured: true,
            active: true,
            callbackPath: "/api/v1/webhooks/telegram/bot",
            callbackUrl: "https://example.test/api/v1/webhooks/telegram/bot",
          },
        ],
      });
    if (path === "/api/v1/admin/social-integrations/TELEGRAM/check") {
      checked = route.request().method() === "POST";
      return route.fulfill({
        json: {
          provider: "TELEGRAM",
          tokenValid: true,
          webhookMatches: true,
          message: "Token hợp lệ, URL webhook Telegram trùng cấu hình.",
        },
      });
    }
    if (path === "/api/v1/admin/channels")
      return route.fulfill({
        json: [
          {
            id: 5,
            code: "TELEGRAM",
            name: "Telegram Bot",
            active: true,
            accounts: [
              {
                id: 9,
                channelId: 5,
                channelCode: "TELEGRAM",
                accountCode: "TELEGRAM_BOT_MAIN",
                displayName: "Telegram Bot",
                active: true,
              },
            ],
          },
        ],
      });
    if (path === "/api/v1/admin/inbound-events")
      return route.fulfill({
        json: { items: [], totalElements: 0, totalPages: 0, page: 0, size: 20 },
      });
    return route.fulfill({ json: [] });
  });
  await page.goto("/supervisor/config/settings?tab=channels");
  const panel = page.getByRole("region", { name: "Tích hợp mạng xã hội" });
  await expect(
    panel.getByText("Facebook Fanpage", { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText("Telegram Bot", { exact: true })).toBeVisible();
  const buttons = panel.getByRole("button", { name: "Kiểm tra kết nối" });
  await expect(buttons.nth(0)).toBeDisabled();
  await expect(buttons.nth(1)).toBeEnabled();
  await buttons.nth(1).click();
  await expect(
    panel.getByText("Token hợp lệ, URL webhook Telegram trùng cấu hình."),
  ).toBeVisible();
  expect(checked).toBe(true);
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(
    page.getByText(
      "Token và secret được cấu hình trên backend, không nhập tại đây.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Metadata cấu hình JSON", { exact: false }),
  ).toHaveCount(0);
});

test("Agent can identify a Telegram ticket and compose text only", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "helpdesk.session",
      JSON.stringify({
        accessToken: "test-access",
        refreshToken: "test-refresh",
      }),
    );
  });
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/auth/me")
      return route.fulfill({
        json: {
          id: 12,
          fullName: "Agent Test",
          email: "agent@example.test",
          phone: "0901234567",
          roles: ["AGENT"],
          teamIds: [2],
          isActive: true,
        },
      });
    if (path === "/api/v1/tickets/101")
      return route.fulfill({
        json: {
          id: 101,
          ticketCode: "HD-TEST-101",
          conversationId: 11,
          parentTicketId: null,
          subject: "[TELEGRAM] Kiểm tra bảo hành",
          description: "Tai nghe mất kết nối.",
          status: "IN_PROGRESS",
          priority: "HIGH",
          resolutionCode: null,
          cancelReason: null,
          channelId: 6,
          categoryId: 1,
          teamId: 2,
          assignedAgentId: 12,
          customerId: 100,
          allowedTransitions: ["RESOLVED", "CANCELLED"],
          resolvedAt: null,
          closedAt: null,
          createdAt: "2026-12-01T08:00:00Z",
          updatedAt: "2026-12-01T09:00:00Z",
          version: 2,
          nativeProvider: "TELEGRAM",
        },
      });
    if (path === "/api/v1/tickets/101/messages")
      return route.fulfill({ json: [] });
    return route.fulfill({ json: [] });
  });
  await page.goto("/agent/tickets/101");
  const conversation = page.getByRole("region", { name: "Hội thoại ticket" });
  await expect(
    conversation.getByText("Telegram", { exact: true }),
  ).toBeVisible();
  await expect(
    conversation.getByText("Gửi trực tiếp qua Telegram · Chỉ hỗ trợ văn bản"),
  ).toBeVisible();
  await expect(
    conversation.getByRole("button", { name: "Đính kèm tệp" }),
  ).toBeDisabled();
  await conversation
    .getByRole("textbox", { name: "Nội dung phản hồi công khai" })
    .fill("a".repeat(4097));
  await expect(
    conversation.getByRole("button", { name: "Gửi phản hồi công khai" }),
  ).toBeDisabled();
  await conversation
    .getByRole("textbox", { name: "Nội dung phản hồi công khai" })
    .fill("Xin chào");
  await expect(
    conversation.getByRole("button", { name: "Gửi phản hồi công khai" }),
  ).toBeEnabled();
});
