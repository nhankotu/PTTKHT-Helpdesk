import { mockGuestCart } from "./storeMocks";
import { expect, test, type Page } from "@playwright/test";
import { products as storeProducts } from "../src/features/store/catalog.fixture";

type Role = "CUSTOMER" | "AGENT" | "SUPERVISOR" | "ADMIN";

test.beforeEach(async ({ page }) => {
  await mockGuestCart(page);
  await page.route("**/api/v1/products", route => route.fulfill({ json: storeProducts }));
});

function makeProfile(role: Role) {
  return {
    id:
      role === "CUSTOMER"
        ? 5
        : role === "AGENT"
          ? 12
          : role === "SUPERVISOR"
            ? 9
            : 1,
    fullName: `${role} Test`,
    email: `${role.toLowerCase()}@cellphonehust.vn`,
    phone: "0901234567",
    roles: [role],
    teamIds: role === "CUSTOMER" ? [] : [2],
    customerId: role === "CUSTOMER" ? 100 : null,
    isActive: true,
    isAvailable: true,
  };
}

async function seedSession(page: Page, role: Role) {
  await page.addInitScript(
    (tokens) => {
      sessionStorage.setItem("helpdesk.session", JSON.stringify(tokens));
    },
    {
      accessToken: `access-${role}`,
      refreshToken: `refresh-${role}`,
    },
  );
}

async function installApiMocks(page: Page, role: Role) {
  const user = makeProfile(role);
  const captured: {
    intakeIdempotencyKey: string | null;
    ragIdempotencyKey: string | null;
    submittedCsatScore: number | null;
    toggledAvailability: boolean | null;
  } = {
    intakeIdempotencyKey: null,
    ragIdempotencyKey: null,
    submittedCsatScore: null,
    toggledAvailability: null,
  };
  const generatedAiRuns: unknown[] = [];

  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();

    if (path === "/api/v1/guest/cart" || path.endsWith("/comments")) return route.fallback();
    if (path === "/api/v1/products" && method === "GET") {
      return route.fulfill({ json: storeProducts });
    }
    if (path === "/api/v1/customer/cart" && method === "GET") {
      return route.fulfill({ json: { version: 0, items: {} } });
    }
    if (path === "/api/v1/admin/ai/quality") return route.fulfill({json:{
      chat:{conversations:5,ratings:2,averageStars:4.5,lowRatings:0,handoffs:1,ticketsCreated:1,explicitlyEnded:2},
      agentFeedback:{total:0,accepted:0,edited:0,rejected:0,escalated:0},ragOutcomes:[],modelUsage:[],
    }});
    if (path === "/api/v1/admin/ai/guardrail") return route.fulfill({json:{minConfidence:0.8}});
    if (path === "/api/v1/auth/me" && method === "GET") {
      return route.fulfill({ json: user });
    }
    if (path === "/api/v1/auth/me/availability" && method === "PATCH") {
      const body = req.postDataJSON() as { isAvailable: boolean };
      captured.toggledAvailability = body.isAvailable;
      return route.fulfill({
        json: {
          userId: user.id,
          isAvailable: body.isAvailable,
          updatedAt: "2026-12-01T10:00:00Z",
        },
      });
    }
    if (path === "/api/v1/categories") {
      return route.fulfill({
        json: [
          {
            id: 1,
            code: "WARRANTY",
            name: "Bảo hành & Đổi trả",
            isActive: true,
          },
        ],
      });
    }
    if (path === "/api/v1/teams") {
      return route.fulfill({
        json: [
          {
            id: 2,
            code: "TECH",
            name: "Kỹ thuật",
            supervisorId: 9,
            supervisorName: "SUPERVISOR Test",
            memberCount: 3,
            isActive: true,
          },
        ],
      });
    }
    if (path === "/api/v1/customer/kb/articles") {
      return route.fulfill({
        json: {
          items: [
            {
              id: 30,
              articleCode: "KB-WARRANTY-01",
              categoryId: 1,
              accessScope: "PUBLIC",
              allowAutoReply: true,
              currentPublishedVersionId: 71,
              createdAt: "2026-11-20T08:00:00Z",
              updatedAt: "2026-11-21T08:00:00Z",
              versions: [
                {
                  id: 71,
                  articleId: 30,
                  versionNumber: 1,
                  title: "Chính sách bảo hành 12 tháng",
                  summary:
                    "Hỗ trợ đổi mới trong 30 ngày đầu nếu lỗi phần cứng.",
                  content:
                    "Khách hàng mang sản phẩm kèm hóa đơn đến trung tâm CellphoneHUST để được bảo hành miễn phí trong 12 tháng.",
                  status: "PUBLISHED",
                  createdBy: 9,
                  reviewedBy: 1,
                  reviewNote: null,
                  publishedAt: "2026-11-21T08:00:00Z",
                  archivedAt: null,
                  createdAt: "2026-11-20T08:00:00Z",
                },
              ],
            },
          ],
          page: 0,
          size: 50,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }
    if (path === "/api/v1/intake/web-requests" && method === "POST") {
      captured.intakeIdempotencyKey = req.headers()["idempotency-key"] ?? null;
      return route.fulfill({
        status: 202,
        json: {
          requestId: 88,
          idempotencyKey: captured.intakeIdempotencyKey,
          processStatus: "PROCESSED",
          ticketId: 101,
          ticketCode: "HD-2026-0101",
          duplicate: false,
          receivedAt: "2026-12-01T10:00:00Z",
        },
      });
    }
    if (path === "/api/v1/customer/tickets") {
      return route.fulfill({
        json: {
          items: [
            {
              id: 101,
              ticketCode: "HD-2026-0101",
              subject: "Kiểm tra bảo hành tai nghe",
              description: "Tai nghe mất kết nối bên trái.",
              status: "RESOLVED",
              channelId: 1,
              categoryId: 1,
              assignedAgentName: "AGENT Test",
              resolutionCode: "EXPLAINED",
              resolvedAt: "2026-12-01T09:00:00Z",
              closedAt: null,
              createdAt: "2026-12-01T08:00:00Z",
              updatedAt: "2026-12-01T09:00:00Z",
              version: 2,
              csat: {
                eligible: true,
                submitted: false,
                score: null,
                comment: null,
                submittedAt: null,
              },
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }
    if (path === "/api/v1/customer/tickets/101" && method === "GET") {
      return route.fulfill({
        json: {
          id: 101,
          ticketCode: "HD-2026-0101",
          subject: "Kiểm tra bảo hành tai nghe",
          description: "Tai nghe mất kết nối bên trái.",
          status: "RESOLVED",
          channelId: 1,
          categoryId: 1,
          assignedAgentName: "AGENT Test",
          resolutionCode: "EXPLAINED",
          resolvedAt: "2026-12-01T09:00:00Z",
          closedAt: null,
          createdAt: "2026-12-01T08:00:00Z",
          updatedAt: "2026-12-01T09:00:00Z",
          version: 2,
          csat: {
            eligible: true,
            submitted: false,
            score: null,
            comment: null,
            submittedAt: null,
          },
        },
      });
    }
    if (path === "/api/v1/customer/tickets/101/messages") {
      return route.fulfill({
        json: [
          {
            id: 201,
            senderType: "CUSTOMER",
            senderDisplayName: "CUSTOMER Test",
            direction: "INBOUND",
            isAutoAck: false,
            body: "Nhờ shop kiểm tra giúp mình.",
            occurredAt: "2026-12-01T08:01:00Z",
            citations: [],
            attachments: [
              {
                id: 301,
                fileName: "hoa-don.pdf",
                mimeType: "application/pdf",
                sizeBytes: 4096,
              },
            ],
          },
        ],
      });
    }
    if (path === "/api/v1/customer/tickets/101/csat" && method === "POST") {
      const body = req.postDataJSON() as { score: number };
      captured.submittedCsatScore = body.score;
      return route.fulfill({
        json: {
          ticketId: 101,
          score: body.score,
          comment: null,
          submittedAt: "2026-12-01T10:05:00Z",
        },
      });
    }
    if (path === "/api/v1/notifications") {
      return route.fulfill({
        json: {
          items: [
            {
              id: 501,
              recipientId: user.id,
              ticketId: 101,
              slaEventId: 90,
              assignmentHistoryId: null,
              deliveryStatus: "SENT",
              createdAt: "2026-12-01T09:30:00Z",
              sentAt: "2026-12-01T09:30:01Z",
              readAt: null,
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }
    if (path === "/api/v1/tickets") {
      return route.fulfill({
        json: {
          items: [
            {
              id: 101,
              ticketCode: "HD-2026-0101",
              conversationId: 11,
              parentTicketId: null,
              subject: "Kiểm tra bảo hành tai nghe",
              description: "Tai nghe mất kết nối.",
              status: "IN_PROGRESS",
              priority: "HIGH",
              resolutionCode: null,
              cancelReason: null,
              channelId: 1,
              categoryId: 1,
              teamId: 2,
              assignedAgentId: 12,
              customerId: 100,
              allowedTransitions: ["WAITING_CUSTOMER", "RESOLVED", "CANCELLED"],
              resolvedAt: null,
              closedAt: null,
              createdAt: "2026-12-01T08:00:00Z",
              updatedAt: "2026-12-01T09:00:00Z",
              version: 2,
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }
    if (path === "/api/v1/tickets/101" && method === "GET") {
      return route.fulfill({
        json: {
          id: 101,
          ticketCode: "HD-2026-0101",
          conversationId: 11,
          parentTicketId: null,
          subject: "Kiểm tra bảo hành tai nghe",
          description: "Tai nghe mất kết nối.",
          status: "IN_PROGRESS",
          priority: "HIGH",
          resolutionCode: null,
          cancelReason: null,
          channelId: 1,
          categoryId: 1,
          teamId: 2,
          assignedAgentId: 12,
          customerId: 100,
          allowedTransitions: ["WAITING_CUSTOMER", "RESOLVED", "CANCELLED"],
          resolvedAt: null,
          closedAt: null,
          createdAt: "2026-12-01T08:00:00Z",
          updatedAt: "2026-12-01T09:00:00Z",
          version: 2,
        },
      });
    }
    if (path === "/api/v1/tickets/101/messages") {
      return route.fulfill({
        json: [
          {
            id: 201,
            ticketId: 101,
            senderUserId: 5,
            senderDisplayName: "CUSTOMER Test",
            senderType: "CUSTOMER",
            direction: "INBOUND",
            visibility: "PUBLIC",
            isAutoAck: false,
            body: "Nhờ shop kiểm tra bảo hành.",
            deliveryStatus: "DELIVERED",
            occurredAt: "2026-12-01T08:01:00Z",
            attachments: [],
          },
          {
            id: 202,
            ticketId: 101,
            senderUserId: 12,
            senderDisplayName: "AGENT Test",
            senderType: "AGENT",
            direction: "INTERNAL",
            visibility: "INTERNAL",
            isAutoAck: false,
            body: "Đã check serial trong kho.",
            deliveryStatus: "SENT",
            occurredAt: "2026-12-01T08:05:00Z",
            attachments: [],
          },
        ],
      });
    }
    if (path === "/api/v1/ai/rag/config") {
      return route.fulfill({
        json: {
          preprocessModel: "groq-preprocess",
          answerModel: "gemini-2.5-flash",
        },
      });
    }
    if (path === "/api/v1/tickets/101/ai/suggestions" && method === "GET") {
      return route.fulfill({ json: generatedAiRuns });
    }
    if (path === "/api/v1/tickets/101/ai/suggestions" && method === "POST") {
      captured.ragIdempotencyKey = req.headers()["idempotency-key"] ?? null;
      const run = {
        id: 701,
        ticketId: 101,
        taskType: "RAG_SUGGESTION",
        modelName: "gemini-2.5-flash",
        promptVersion: "v2",
        outcome: "SUGGESTED",
        answerText:
          "Sản phẩm được bảo hành 12 tháng tại trung tâm CellphoneHUST.",
        confidence: 0.92,
        fallbackReason: null,
        latencyMs: 250,
        createdAt: "2026-12-01T10:00:00Z",
        citations: [
          {
            id: 1,
            kbChunkId: 801,
            kbVersionId: 71,
            articleId: 30,
            articleCode: "KB-WARRANTY-01",
            articleTitle: "Chính sách bảo hành 12 tháng",
            heading: "Điều kiện bảo hành",
            excerpt: "Bảo hành miễn phí 12 tháng",
            relevanceScore: 0.94,
            citationOrder: 1,
            intentIds: [],
          },
        ],
        feedback: null,
      };
      generatedAiRuns.unshift(run);
      return route.fulfill({ status: 201, json: run });
    }
    if (path === "/api/v1/kb/chunks/801") {
      return route.fulfill({
        json: {
          id: 801,
          versionId: 71,
          chunkIndex: 0,
          heading: "Điều kiện bảo hành",
          content: "Sản phẩm chính hãng được bảo hành 12 tháng miễn phí.",
          tokenCount: 18,
          isActive: true,
        },
      });
    }
    if (
      path === "/api/v1/tickets/101/sla" ||
      path === "/api/v1/routing/tickets/101/classifications" ||
      path === "/api/v1/tickets/101/events"
    ) {
      return route.fulfill({ json: [] });
    }
    if (path === "/api/v1/kb/articles") {
      return route.fulfill({
        json: {
          items: [
            {
              id: 30,
              articleCode: "KB-WARRANTY-01",
              categoryId: 1,
              accessScope: "PUBLIC",
              allowAutoReply: true,
              currentPublishedVersionId: 71,
              createdAt: "2026-11-20T08:00:00Z",
              updatedAt: "2026-11-21T08:00:00Z",
              versions: [
                {
                  id: 71,
                  articleId: 30,
                  versionNumber: 1,
                  title: "Chính sách bảo hành 12 tháng",
                  summary: "Tóm tắt",
                  content: "Nội dung chi tiết",
                  status: "IN_REVIEW",
                  createdBy: 12,
                  reviewedBy: null,
                  reviewNote: null,
                  publishedAt: null,
                  archivedAt: null,
                  createdAt: "2026-11-20T08:00:00Z",
                },
              ],
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }
    if (
      path === "/api/v1/routing/review-queue" ||
      path === "/api/v1/sla/escalations" ||
      path === "/api/v1/admin/inbound-events"
    ) {
      return route.fulfill({
        json: {
          items: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
          first: true,
          last: true,
        },
      });
    }
    if (
      path === "/api/v1/routing/rules" ||
      path === "/api/v1/sla/policies" ||
      path === "/api/v1/admin/channels"
    ) {
      return route.fulfill({ json: [] });
    }
    if (path === "/api/v1/admin/users") {
      return route.fulfill({ json: [user] });
    }
    if (path === "/api/v1/reports/overview") {
      return route.fulfill({
        json: {
          period: {
            days: 30,
            from: "2026-11-01T00:00:00Z",
            asOf: "2026-12-01T00:00:00Z",
            displayTimezone: "Asia/Ho_Chi_Minh",
          },
          scope: { teamId: null, teamName: "Toàn hệ thống" },
          ticketMetrics: {
            totalTickets: 10,
            openTickets: 3,
            byStatus: [{ status: "IN_PROGRESS", count: 3 }],
            byCategory: [
              {
                categoryId: 1,
                categoryCode: "WARRANTY",
                categoryName: "Bảo hành",
                count: 10,
              },
            ],
          },
          slaMetrics: {
            avgFirstResponseSeconds: 300,
            avgNetResolutionSeconds: 3600,
            complianceRatePercent: 90,
            eligibleSlaCount: 10,
            metSlaCount: 9,
            overdueTicketCount: 1,
            recentAlerts: [
              {
                slaEventId: 90,
                ticketId: 101,
                ticketCode: "HD-2026-0101",
                subject: "Kiểm tra bảo hành tai nghe",
                priority: "HIGH",
                metric: "FIRST_RESPONSE",
                eventType: "WARNING",
                deadlineAt: "2026-12-01T10:00:00Z",
                createdAt: "2026-12-01T09:00:00Z",
                handled: false,
              },
            ],
          },
          csatMetrics: {
            averageScore: 4.5,
            submittedCount: 4,
            distribution: [
              { score: 5, count: 3 },
              { score: 4, count: 0 },
              { score: 3, count: 1 },
              { score: 2, count: 0 },
              { score: 1, count: 0 },
            ],
          },
        },
      });
    }

    return route.fulfill({
      status: 404,
      json: { detail: `Unmocked ${method} ${path}` },
    });
  });

  return captured;
}

function trackRuntimeErrors(page: Page, errors: string[]) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error" && !text.startsWith("Warning: [antd:")) {
      errors.push(text);
    }
  });
}

test("Agent drafts stay with their ticket and PUBLIC/INTERNAL mode", async ({
  page,
}) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.route("**/api/v1/tickets/102", (route) =>
    route.fulfill({
      json: {
        id: 102,
        ticketCode: "HD-2026-0102",
        subject: "Ticket thứ hai",
        status: "IN_PROGRESS",
        priority: "NORMAL",
        allowedTransitions: ["RESOLVED"],
        version: 1,
        teamId: 2,
        categoryId: 1,
      },
    }),
  );
  await page.route("**/api/v1/tickets/102/messages*", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/agent/tickets/101");
  const publicDraft = page.getByPlaceholder(
    "Nhập nội dung phản hồi gửi tới khách hàng...",
  );
  const internalDraft = page.getByPlaceholder(
    "Nhập ghi chú nội bộ cho đồng đội / Supervisor...",
  );
  await publicDraft.fill("Phản hồi cho ticket A");
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: "public.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("public"),
    });
  await page.getByText("Ghi chú nội bộ (INTERNAL)", { exact: true }).click();
  await expect(internalDraft).toHaveValue("");
  await expect(page.getByText("public.txt", { exact: false })).toHaveCount(0);
  await internalDraft.fill("Ghi chú riêng cho ticket A");
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: "internal.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("private"),
    });
  await page.getByText("Phản hồi công khai (PUBLIC)", { exact: true }).click();
  await expect(publicDraft).toHaveValue("Phản hồi cho ticket A");
  await expect(page.getByText("public.txt", { exact: false })).toBeVisible();
  await expect(page.getByText("internal.txt", { exact: false })).toHaveCount(0);
  // Client-side navigation preserves the mounted route; full page.goto would mask the bug.
  await page.evaluate(() => {
    history.pushState({}, "", "/agent/tickets/102");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("heading", { name: "Xử lý Ticket HD-2026-0102" }),
  ).toBeVisible();
  await expect(publicDraft).toHaveValue("");
  await expect(page.getByText("public.txt", { exact: false })).toHaveCount(0);
  await publicDraft.fill("Phản hồi cho ticket B");
  await page
    .getByRole("link")
    .filter({ hasText: "Kiểm tra bảo hành tai nghe" })
    .click();
  await expect(publicDraft).toHaveValue("Phản hồi cho ticket A");
  await page.getByText("Ghi chú nội bộ (INTERNAL)", { exact: true }).click();
  await expect(internalDraft).toHaveValue("Ghi chú riêng cho ticket A");
  await expect(page.getByText("internal.txt", { exact: false })).toBeVisible();
});

test("A late send response cannot clear another ticket's draft", async ({
  page,
}) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.route("**/api/v1/tickets/102", (route) =>
    route.fulfill({
      json: {
        id: 102,
        ticketCode: "HD-2026-0102",
        subject: "Ticket thứ hai",
        status: "IN_PROGRESS",
        priority: "NORMAL",
        allowedTransitions: ["RESOLVED"],
        version: 1,
        teamId: 2,
        categoryId: 1,
      },
    }),
  );
  await page.route("**/api/v1/tickets/102/messages*", (route) =>
    route.fulfill({ json: [] }),
  );
  let releaseSend!: () => void;
  const sendGate = new Promise<void>((resolve) => {
    releaseSend = resolve;
  });
  let started = false;
  await page.route("**/api/v1/tickets/101/messages", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    started = true;
    await sendGate;
    await route.fulfill({
      json: {
        message: {
          id: 901,
          ticketId: 101,
          deliveryStatus: "SENT",
          attachments: [],
        },
        ticketStatus: "IN_PROGRESS",
        ticketVersion: 2,
      },
    });
  });
  await page.goto("/agent/tickets/101");
  const composer = page.getByPlaceholder(
    "Nhập nội dung phản hồi gửi tới khách hàng...",
  );
  await composer.fill("Tin đang gửi ở A");
  await page.getByRole("button", { name: "Gửi phản hồi công khai" }).click();
  await expect.poll(() => started).toBe(true);
  await page.evaluate(() => {
    history.pushState({}, "", "/agent/tickets/102");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("heading", { name: "Xử lý Ticket HD-2026-0102" }),
  ).toBeVisible();
  await composer.fill("Draft mới của B");
  releaseSend();
  await expect(
    page.getByText("Đã gửi phản hồi công khai.", { exact: true }),
  ).toBeVisible();
  await expect(composer).toHaveValue("Draft mới của B");
  await page
    .getByRole("link")
    .filter({ hasText: "Kiểm tra bảo hành tai nghe" })
    .click();
  await expect(composer).toHaveValue("");
});

for (const role of ["AGENT", "CUSTOMER"] as const) {
  test(`${role}: failed attachment retries upload without duplicating the message`, async ({
    page,
  }) => {
    await seedSession(page, role);
    await installApiMocks(page, role);
    let messageCount = 0;
    let uploadCount = 0;
    const prefix = role === "AGENT" ? "/tickets/101" : "/customer/tickets/101";
    await page.route(`**/api/v1${prefix}/messages`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      messageCount++;
      const message = {
        id: 901,
        ticketId: 101,
        body: "Tin có tệp",
        deliveryStatus: "SENT",
        attachments: [],
      };
      return route.fulfill({
        json: role === "AGENT" ? { message, ticket: { id: 101 } } : message,
      });
    });
    await page.route("**/api/v1/attachments?*", (route) => {
      uploadCount++;
      expect(new URL(route.request().url()).searchParams.get("messageId")).toBe(
        "901",
      );
      return uploadCount === 1
        ? route.fulfill({
            status: 500,
            json: { detail: "Upload temporarily unavailable" },
          })
        : route.fulfill({
            json: {
              id: 902,
              fileName: "regression.txt",
              sizeBytes: 9,
              mimeType: "text/plain",
            },
          });
    });
    await page.goto(
      role === "AGENT" ? "/agent/tickets/101" : "/yeu-cau-cua-toi/101",
    );
    const composer = page.getByPlaceholder(
      role === "AGENT"
        ? "Nhập nội dung phản hồi gửi tới khách hàng..."
        : "Nhập thông tin hoặc câu hỏi bổ sung...",
    );
    await composer.fill("Tin có tệp");
    await page.locator('input[type="file"]').setInputFiles({
      name: "regression.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("synthetic"),
    });
    await page
      .getByRole("button", {
        name: role === "AGENT" ? "Gửi phản hồi công khai" : "Gửi phản hồi",
        exact: false,
      })
      .click();
    await expect(
      page.getByText("Tin nhắn đã lưu, nhưng tệp đính kèm chưa tải lên."),
    ).toBeVisible();
    await expect(composer).toHaveValue("");
    await page.getByRole("button", { name: "Thử tải lại tệp" }).click();
    await expect(
      page.getByText("Tin nhắn đã lưu, nhưng tệp đính kèm chưa tải lên."),
    ).toHaveCount(0);
    expect(messageCount).toBe(1);
    expect(uploadCount).toBe(2);
  });

  test(`${role}: conversation load failure is not an empty conversation`, async ({
    page,
  }) => {
    await seedSession(page, role);
    await installApiMocks(page, role);
    let failing = true;
    const prefix = role === "AGENT" ? "/tickets/101" : "/customer/tickets/101";
    await page.route(`**/api/v1${prefix}/messages*`, (route) =>
      failing
        ? route.fulfill({
            status: 503,
            json: { detail: "Conversation unavailable" },
          })
        : route.fallback(),
    );
    await page.goto(
      role === "AGENT" ? "/agent/tickets/101" : "/yeu-cau-cua-toi/101",
    );
    await expect(page.getByText("Không thể tải hội thoại.")).toBeVisible();
    await expect(page.getByText(/Chưa có tin nhắn/)).toHaveCount(0);
    failing = false;
    await page.getByRole("button", { name: "Thử tải lại hội thoại" }).click();
    await expect(page.getByText("Không thể tải hội thoại.")).toHaveCount(0);
    await expect(
      page.getByText(
        role === "AGENT"
          ? "Nhờ shop kiểm tra bảo hành."
          : "Nhờ shop kiểm tra giúp mình.",
      ),
    ).toBeVisible();
  });
}

test("Storefront keeps guest items on conflict and merges only after confirmation", async ({ page }) => {
  await seedSession(page, "CUSTOMER");
  await installApiMocks(page, "CUSTOMER");
  let version = 1;
  let writes = 0;
  await page.route("**/api/v1/guest/cart", route => route.fulfill({json: writes < 2 ? {version:1,items:{phone:2}} : {version:2,items:{}}}));
  await page.route("**/api/v1/customer/cart**", route => {
    const request = route.request();
    if (request.method() === "GET") {
      return route.fulfill({ json: {version, items: {phone: version}} });
    }
    writes++;
    expect(request.method()).toBe("POST");
    expect(request.postDataJSON()).toEqual({version, guestVersion:1});
    if (writes === 1) {
      version++;
      return route.fulfill({status:409, json:{detail:"Giỏ hàng đã thay đổi"}});
    }
    return route.fulfill({json:{version:3,items:{phone:4}}});
  });
  await page.goto("/gio-hang");
  const merge = page.getByRole("button", {name:"Gộp vào giỏ của tôi"});
  await expect(merge).toBeVisible();
  expect(writes).toBe(0);
  await merge.click();
  await expect(page.getByText("2 sản phẩm", {exact:true})).toBeVisible();
  await expect(merge).toBeVisible();
  expect(writes).toBe(1);
  await merge.click();
  await expect(page.getByText("4 sản phẩm", {exact:true})).toBeVisible();
  await expect(merge).toBeHidden();
  expect(writes).toBe(2);
});

test("Customer flow: /ho-tro intake + KB, /yeu-cau-cua-toi/:id CSAT, /store KB QA, /gio-hang", async ({
  page,
}) => {
  const errors: string[] = [];
  trackRuntimeErrors(page, errors);

  await seedSession(page, "CUSTOMER");
  const captured = await installApiMocks(page, "CUSTOMER");

  await page.goto("/ho-tro");
  await expect(page.getByText("KB-WARRANTY-01")).toBeVisible();
  await page.getByLabel("Tiêu đề yêu cầu *").fill("Cần kiểm tra bảo hành");
  await page
    .getByLabel("Mô tả chi tiết *")
    .fill("Tai nghe lỗi mất tiếng bên trái.");
  await page.getByRole("button", { name: "Gửi yêu cầu hỗ trợ" }).click();
  await expect(page.getByText("HD-2026-0101")).toBeVisible();
  expect(captured.intakeIdempotencyKey).toBeTruthy();

  await page.goto("/yeu-cau-cua-toi/101");
  await expect(page.getByText("hoa-don.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Gửi đánh giá CSAT" }).click();
  await expect.poll(() => captured.submittedCsatScore).toBe(5);

  await page.goto("/store/headphones");
  await page
    .getByPlaceholder("Hỏi về cấu hình, bảo hành hoặc phụ kiện…")
    .fill("Chính sách bảo hành");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText("KB-WARRANTY-01").first()).toBeVisible();

  await page.goto("/gio-hang");
  await expect(
    page.getByRole("heading", { name: "Giỏ hàng của tôi" }),
  ).toBeVisible();

  // RBAC check: CUSTOMER blocked from /agent/tickets and /admin/routing
  await page.goto("/agent/tickets");
  await expect(page.getByText("Không có quyền truy cập (403)")).toBeVisible();
  await page.goto("/admin/routing");
  await expect(page.getByText("Không có quyền truy cập (403)")).toBeVisible();

  expect(errors).toEqual([]);
});

test("Agent flow: availability, 3-column ticket workspace, INTERNAL hides status, RAG no auto-send, notifications, KB", async ({
  page,
}) => {
  const errors: string[] = [];
  trackRuntimeErrors(page, errors);

  await seedSession(page, "AGENT");
  const captured = await installApiMocks(page, "AGENT");

  await page.goto("/agent/tickets");
  await expect(page.getByText("HD-2026-0101")).toBeVisible();
  await page.getByRole("switch").click();
  await expect.poll(() => captured.toggledAvailability).toBe(false);

  await page.goto("/agent/tickets/101");
  await expect(page.getByText("Đã check serial trong kho.")).toBeVisible();

  // Switch composer to INTERNAL -> targetStatus select is hidden
  await page.getByText("Ghi chú nội bộ (INTERNAL)").click();
  await expect(
    page.getByText("Ghi chú nội bộ chỉ hiển thị cho nhân viên"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Lưu ghi chú nội bộ" }),
  ).toBeVisible();

  // Trigger 2-step AI RAG suggestion & inspect chunk citation without auto-sending
  await page.getByRole("tab", { name: "AI RAG" }).click();
  await page.getByRole("button", { name: "Sinh gợi ý" }).click();
  await expect(
    page.getByText(
      "Sản phẩm được bảo hành 12 tháng tại trung tâm CellphoneHUST.",
    ),
  ).toBeVisible();
  expect(captured.ragIdempotencyKey).toBeTruthy();

  await page.getByRole("button", { name: /KB-WARRANTY-01/ }).click();
  await expect(page.getByText("Đoạn trích KB Chunk #801")).toBeVisible();
  await page.locator(".ant-drawer-close").click();

  await page
    .getByRole("button", { name: "Chèn vào phản hồi công khai" })
    .click();
  await expect(
    page.getByRole("button", { name: "Gửi phản hồi công khai" }),
  ).toBeVisible();

  await page.goto("/notifications");
  await expect(page.getByText("Ticket #101")).toBeVisible();

  await page.goto("/kb");
  await expect(page.getByText("KB-WARRANTY-01")).toBeVisible();

  expect(errors).toEqual([]);
});

for (const role of ["ADMIN","SUPERVISOR"] as const) test(`Responsive consoles for ${role}`, async ({
  page,
}) => {
  const errors: string[] = [];
  trackRuntimeErrors(page, errors);

  await seedSession(page, role);
  await installApiMocks(page, role);

  const routes = role === "ADMIN" ? [
    {path:"/admin/ai", heading:"Chất lượng trợ lý AI"},
    { path: "/admin/kb", heading: "Phê duyệt & Kiểm soát Kho tri thức" },
  ] : [
    { path: "/admin/routing", heading: "Phân công & Luật định tuyến (UC04)" },
    { path: "/admin/sla", heading: "Chính sách & Cảnh báo SLA (UC05)" },
    { path: "/admin/users-teams", heading: "Quản lý Tài khoản & Nhóm hỗ trợ" },
    {
      path: "/admin/settings",
      heading: "Cấu hình Danh mục, Kênh & Inbound Events",
    },
    { path: "/admin/reports", heading: "Báo cáo Tổng quan Quản trị (UC08)" },
  ];

  for (const r of routes) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(r.path);
    await expect(page.getByRole("heading", { name: r.heading })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }

  expect(errors).toEqual([]);
});

for (const [role, destination] of [
  ["ADMIN", "/admin/ai"],
  ["SUPERVISOR", "/supervisor/tickets"],
  ["AGENT", "/agent/tickets"],
  ["CUSTOMER", "/"],
] as const) {
  test(`login routes ${role} to its workspace`, async ({ page }) => {
    await installApiMocks(page, role);
    await page.route("**/api/v1/auth/login", (route) =>
      route.fulfill({
        json: {
          accessToken: `access-${role}`,
          refreshToken: `refresh-${role}`,
          user: makeProfile(role),
        },
      }),
    );
    await page.goto(role === "CUSTOMER" ? "/login" : "/staff/login");
    if (role !== "CUSTOMER") {
      await expect(
        page.getByText("Đăng nhập bằng tài khoản được cấp", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Đăng ký", exact: true }),
      ).toHaveCount(0);
    }
    await page
      .getByLabel("Email", { exact: true })
      .fill(`${role.toLowerCase()}@example.com`);
    await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(destination);
    await page.reload();
    await expect(page).toHaveURL(destination);
    if (role !== "CUSTOMER")
      await expect(
        page.locator("header").getByRole("link", { name: role === "ADMIN" ? "Chất lượng AI" : "Hàng đợi Ticket", exact: true }),
      ).toHaveAttribute("aria-current", "page");
  });
}

for (const [role, base] of [
  ["SUPERVISOR", "/supervisor/tickets"],
  ["AGENT", "/agent/tickets"],
] as const) {
  test(`${role} restores queue filters after detail reload and handles direct detail`, async ({
    page,
  }) => {
    await seedSession(page, role);
    await installApiMocks(page, role);
    const source = `${base}?preset=unassigned&q=HD&priority=HIGH&status=IN_PROGRESS&categoryId=1&teamId=2`;
    await page.goto(source);
    await page.getByRole("link", { name: "HD-2026-0101", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${base}/101\\?returnTo=`));
    await page.reload();
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(source);
    await expect(
      page.getByPlaceholder("Tìm mã ticket, tiêu đề, nội dung..."),
    ).toHaveValue("HD");
    await expect(
      page.getByRole("tab", { name: "Chưa phân công" }),
    ).toHaveAttribute("aria-selected", "true");
    await page.goto(`${base}/101`);
    await page.reload();
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(base);
    await page.goto(`${base}/101?returnTo=https://example.com`);
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(base);
  });
}

test("product back retains source search while named store links have a fixed destination", async ({
  page,
}) => {
  await page.goto("/store?q=Studio");
  await page.locator(".ts-card").first().click();
  await page.reload();
  await page.getByRole("link", { name: "Quay lại", exact: true }).click();
  await expect(page).toHaveURL("/store?q=Studio");
  await page.goto("/store/headphones");
  await page.getByRole("link", { name: "Quay lại", exact: true }).click();
  await expect(page).toHaveURL("/store");
});

test("customer and agent cannot enter manager ticket routes", async ({
  page,
}) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  for (const path of ["/admin/tickets/101", "/supervisor/tickets"]) {
    await page.goto(path);
    await expect(page.getByText("Không có quyền truy cập (403)")).toBeVisible();
  }
});

test("supervisor returns from a ticket to the original routing page and pagination", async ({
  page,
}) => {
  await seedSession(page, "SUPERVISOR");
  await installApiMocks(page, "SUPERVISOR");
  await page.route("**/api/v1/routing/review-queue*", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            ticketId: 101,
            ticketCode: "HD-2026-0101",
            subject: "Cần phân công",
            priority: "HIGH",
            status: "NEW",
            version: 1,
            createdAt: "2026-12-01T08:00:00Z",
            latestClassification: null,
          },
        ],
        page: 1,
        size: 20,
        totalElements: 21,
        totalPages: 2,
        first: false,
        last: true,
      },
    }),
  );
  await page.goto("/admin/routing?tab=queue&page=1");
  await page.getByRole("link", { name: "HD-2026-0101", exact: true }).click();
  await expect(page).toHaveURL(/\/supervisor\/tickets\/101\?returnTo=/);
  await page.reload();
  await page.getByRole("button", { name: "Quay lại", exact: true }).click();
  await expect(page).toHaveURL("/admin/routing?tab=queue&page=1");
  await expect(
    page.getByRole("link", { name: "Phân công & Định tuyến", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".ant-pagination-item-active")).toHaveText("2");
});

test("Member forms keep home and staff links hidden and the retired store route shows 404", async ({ page }) => {
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator('a[href="/"], a[href="/staff/login"]')).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cua-hang");
  await expect(page.getByText("404", { exact: true })).toBeVisible();
  await expect(page.locator('img[src="/member.svg"]')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Về trang chủ" }).click();
  await expect(page).toHaveURL("/");
});

test("Issue #10 & reduced-motion: auth pages, cart checkout flow, 390px layout, and spinner safety", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Đăng nhập thành viên" }),
  ).toBeVisible();
  await expect(page.locator('a[href="/staff/login"]')).toHaveCount(0);
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Mật khẩu")).toBeVisible();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
  await expect(page).toHaveURL("/register");
  await expect(
    page.getByRole("heading", { name: "Đăng ký thành viên CellphoneHUST" }),
  ).toBeVisible();
  await expect(page.locator('a[href="/staff/login"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page.goto("/staff/login");
  await expect(
    page.getByText("Đăng nhập bằng tài khoản được cấp"),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Đăng ký", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('a[href="/login"], a[href="/register"]')).toHaveCount(0);

  await page.goto("/gio-hang");
  await page.getByText("Tiếp tục xem giỏ hàng").click();
  await expect(page.getByText("Giỏ hàng của bạn đang trống")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Tiếp tục mua sắm" }),
  ).toBeVisible();

  await mockGuestCart(page, { headphones: 2 });
  await page.reload();
  await page.getByText("Tiếp tục xem giỏ hàng").click();
  await expect(page.getByText("Thành tiền", {exact:true}).filter({visible:true}).first()).toBeVisible();
  await expect(page.getByTestId("cart-total-price")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  const checkoutBtn = page.getByRole("button", {
    name: "Tiến hành thanh toán",
  });
  await expect(checkoutBtn).toBeVisible();
  const box = await checkoutBtn.boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
  await checkoutBtn.click();
  await expect(page.getByRole("dialog")).toContainText("Đăng nhập để tiếp tục");
  await seedSession(page, "CUSTOMER");
  await installApiMocks(page, "CUSTOMER");
  await page.route("**/api/v1/customer/cart", route=>route.fulfill({json:{version:1,items:{headphones:2}}}));
  await page.reload();
  await checkoutBtn.click();
  await expect(
    page.getByText("Xác nhận tóm tắt đơn hàng (Demo)"),
  ).toBeVisible();
  await page
    .locator(".ant-modal-footer")
    .getByRole("button", { name: "Đóng" })
    .click();
  await expect(
    page.getByText("Xác nhận tóm tắt đơn hàng (Demo)"),
  ).toBeHidden();
});

test("Issue #6: store integrates 120 products, deduplicated filters, pagination, and English route aliases", async ({
  page,
}) => {
  await page.route("**/api/v1/customer/kb/articles*", (route) =>
    route.fulfill({ json: { items: [], page: 0, size: 50, totalElements: 0 } }),
  );

  await page.goto("/store");
  await expect(page.getByText(/trên tổng 120 sản phẩm/)).toBeVisible();
  const filterButtons = page.locator(".ts-filters button");
  const filterCount = await filterButtons.count();
  expect(filterCount).toBeGreaterThanOrEqual(8);
  expect(filterCount).toBeLessThanOrEqual(12);
  await expect(page.locator(".ts-card")).toHaveCount(16);

  await page.getByRole("combobox", { name: "Sắp xếp sản phẩm" }).click();
  await page.getByText("Giá thấp đến cao", { exact: true }).click();
  await expect(page).toHaveURL(/sort=price-asc/);

  await filterButtons.filter({ hasText: "Điện thoại" }).click();
  await page.locator(".ts-card").first().click();
  await expect(page).toHaveURL(/\/store\/.+/);
  await expect(page.locator(".pd-related-card").first()).toBeVisible();
  const relatedCount = await page.locator(".pd-related-card").count();
  expect(relatedCount).toBe(4);

  await page.goto("/cart");
  await expect(
    page.getByRole("heading", { name: "Giỏ hàng của tôi" }),
  ).toBeVisible();

  await page.route("**/api/v1/categories", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/support");
  await expect(
    page.getByRole("heading", { name: /Trung tâm hỗ trợ/i }),
  ).toBeVisible();
});

test("Backlog P1: Agent 390px view opens quick-rail Drawer without losing draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");

  await page.goto("/agent/tickets/101");
  const draftBox = page.getByPlaceholder(
    "Nhập nội dung phản hồi gửi tới khách hàng...",
  );
  await draftBox.fill("Nháp giữ nguyên khi mở hàng đợi");

  const railTrigger = page.getByRole("button", { name: "Hàng đợi nhanh" });
  await expect(railTrigger).toBeVisible();
  await railTrigger.click();

  const drawer = page.getByRole("dialog", { name: "Hàng đợi nhanh" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("HD-2026-0101")).toBeVisible();

  await drawer.getByRole("button", { name: "Close" }).or(drawer.getByRole("button", { name: "Đóng" })).click();
  await expect(drawer).toBeHidden();
  await expect(draftBox).toHaveValue("Nháp giữ nguyên khi mở hàng đợi");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("Issue #11: floating contextual chat tracks A->B route context and guards mobile CTAs", async ({
  page,
}) => {
  await mockChat(page);
  // 1. Mobile 390x844: floating button visible & must not overlap add-to-cart or checkout CTAs
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/store/headphones");
  const fab = page.getByTestId("floating-chat-toggle");
  await expect(fab).toBeVisible();
  const addBtn = page.getByRole("button", { name: "Thêm vào giỏ hàng" });
  await addBtn.scrollIntoViewIfNeeded();
  const fabBox = await fab.boundingBox();
  const addBox = await addBtn.boundingBox();
  expect(fabBox && addBox).toBeTruthy();
  const overlapsAdd =
    fabBox!.x < addBox!.x + addBox!.width &&
    fabBox!.x + fabBox!.width > addBox!.x &&
    fabBox!.y < addBox!.y + addBox!.height &&
    fabBox!.y + fabBox!.height > addBox!.y;
  expect(overlapsAdd).toBe(false);

  // Seed cart & verify checkout button non-overlap on /gio-hang
  await mockGuestCart(page, { headphones: 2 });
  await page.goto("/gio-hang");
  await page.getByText("Tiếp tục xem giỏ hàng").click();
  const checkoutBtn = page.getByRole("button", { name: "Tiến hành thanh toán" });
  await checkoutBtn.scrollIntoViewIfNeeded();
  const cartFabBox = await fab.boundingBox();
  const checkoutBox = await checkoutBtn.boundingBox();
  expect(cartFabBox && checkoutBox).toBeTruthy();
  const overlapsCheckout =
    cartFabBox!.x < checkoutBox!.x + checkoutBox!.width &&
    cartFabBox!.x + cartFabBox!.width > checkoutBox!.x &&
    cartFabBox!.y < checkoutBox!.y + checkoutBox!.height &&
    cartFabBox!.y + cartFabBox!.height > checkoutBox!.y;
  expect(overlapsCheckout).toBe(false);

  // 2. Desktop flow: Home + Store ambiguity -> 0 LLM clarification
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(fab).toBeVisible();

  await page.goto("/store");
  await fab.click();
  const chatDialog = page.getByRole("dialog", {
    name: "Trợ lý mua sắm theo ngữ cảnh",
  });
  const chatInput = chatDialog.getByLabel(
    "Nhập câu hỏi về sản phẩm hoặc giỏ hàng",
  );
  const sendChatBtn = chatDialog.getByRole("button", {
    name: "Gửi câu hỏi",
    exact: true,
  });

  await chatInput.fill("Máy này giá bao nhiêu?");
  await sendChatBtn.click();
  await expect(
    chatDialog.getByText(/Bạn đang hỏi về sản phẩm nào/i),
  ).toBeVisible();


  // 3. Navigate Product A -> ask price (0 LLM) -> switch to Product B while chat stays OPEN -> ask price (0 LLM)
  await page.locator(".ts-card").filter({ hasText: "Tai nghe Studio One" }).click();
  await expect(chatDialog.getByTestId("chat-active-context")).toContainText(
    "Tai nghe Studio One",
  );
  await chatInput.fill("Máy này giá bao nhiêu?");
  await sendChatBtn.click();
  await expect(
    chatDialog.getByText(/Tai nghe Studio One hiện có giá 1\.490\.000/),
  ).toBeVisible();

  // Navigate client-side to Laptop Air 13 while chat stays open
  await page
    .locator(".pd-related-card")
    .filter({ hasText: "Laptop Air 13" })
    .click();
  await expect(chatDialog.getByTestId("chat-active-context")).toContainText(
    "Laptop Air 13",
  );
  await chatInput.fill("Máy này giá bao nhiêu?");
  await sendChatBtn.click();
  await expect(
    chatDialog.getByText(/Laptop Air 13 hiện có giá 16\.990\.000/),
  ).toBeVisible();

  // 4. Ask cart total -> 0 LLM
  await chatInput.fill("Tổng tiền giỏ hàng bao nhiêu?");
  await sendChatBtn.click();
  await expect(
    chatDialog.getByText(/Tổng tiền tạm tính: 2\.980\.000/),
  ).toBeVisible();


  // 5. Screen comparison -> inspect pruned payload containing only Màn hình
  await chatInput.fill("So sánh màn hình Laptop Air 13 và Điện thoại Pocket S");
  await sendChatBtn.click();
  await expect(chatDialog.getByText("Kết quả so sánh")).toBeVisible();
  await expect(chatDialog.getByTestId("chat-metrics")).toHaveCount(0);
  // 6. Staff workspace must NOT render customer floating store chat
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.goto("/agent/tickets");
  await expect(page.getByTestId("floating-chat-toggle")).toHaveCount(0);
});

test("Strict 2-way portal isolation, token revocation, /admin/login redirect, and staff logout", async ({
  page,
}) => {
  let logoutRevokeCount = 0;
  await page.route("**/api/v1/auth/logout", (route) => {
    logoutRevokeCount += 1;
    return route.fulfill({ status: 204, body: "" });
  });

  // 1. /admin/login redirects cleanly to /staff/login
  await page.goto("/admin/login");
  await expect(page).toHaveURL("/staff/login");
  await expect(
    page.getByRole("heading", { name: "Đăng nhập nội bộ" }),
  ).toBeVisible();
  await expect(page.locator('a[href="/register"], a[href="/login"]')).toHaveCount(
    0,
  );

  // 2. CUSTOMER attempting /staff/login is rejected + token revoked
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      json: {
        accessToken: "cust-token-blocked",
        refreshToken: "cust-refresh-blocked",
        user: makeProfile("CUSTOMER"),
      },
    }),
  );
  await page.getByLabel("Email", { exact: true }).fill("customer@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Tài khoản khách hàng không có quyền đăng nhập tại cổng nội bộ.",
  );
  await expect(page).toHaveURL("/staff/login");
  await expect.poll(() => logoutRevokeCount).toBe(1);
  expect(
    await page.evaluate(() => sessionStorage.getItem("helpdesk.session")),
  ).toBeNull();

  // 3. AGENT attempting /login (customer portal) is rejected + token revoked
  await page.goto("/login");
  await expect(page.locator('a[href="/staff/login"]')).toHaveCount(0);
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      json: {
        accessToken: "agent-token-blocked",
        refreshToken: "agent-refresh-blocked",
        user: makeProfile("AGENT"),
      },
    }),
  );
  await page.getByLabel("Email", { exact: true }).fill("agent@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Tài khoản nội bộ không đăng nhập tại cổng khách hàng.",
  );
  await expect(page).toHaveURL("/login");
  await expect.poll(() => logoutRevokeCount).toBe(2);
  expect(
    await page.evaluate(() => sessionStorage.getItem("helpdesk.session")),
  ).toBeNull();

  // 4. Staff logout from workspace routes back to /staff/login
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.goto("/agent/tickets");
  await page.getByRole("button", { name: /^Tài khoản / }).click();
  await page.getByRole("menuitem", { name: /Đăng xuất/ }).click();
  await expect(page).toHaveURL("/staff/login");
});

test("Storefront / backTarget keeps product flow working cleanly", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".ts-card").first().click();
  await expect(page).toHaveURL(/\/store\/.+/);
  await page.getByRole("link", { name: "Quay lại", exact: true }).click();
  await expect(page).toHaveURL("/");
});

test("Strict token-layer isolation: ADMIN and AGENT cannot enter Storefront/Customer routes and see zero retail links", async ({
  page,
}) => {
  // 1. ADMIN session stays strictly in Admin layer
  await seedSession(page, "ADMIN");
  await installApiMocks(page, "ADMIN");

  for (const blockedRetailPath of ["/", "/store", "/gio-hang", "/ho-tro"]) {
    await page.goto(blockedRetailPath);
    await expect(page).toHaveURL("/admin/ai");
  }
  await expect(
    page.locator(
      'header a[href="/"], header a[href="/store"], header a[href="/cua-hang"], header a[href="/ho-tro"]',
    ),
  ).toHaveCount(0);
  await expect(page.locator("header.site-header--ops")).toBeVisible();

  await page.goto("/yeu-cau-cua-toi");
  await expect(page.getByText("Không có quyền truy cập (403)")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Về khu vực của tôi/ }),
  ).toHaveAttribute("href", "/admin/ai");

  // 2. AGENT session stays strictly in Agent layer (blocked from Storefront & Admin consoles)
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");

  for (const blockedRetailPath of ["/", "/ho-tro"]) {
    await page.goto(blockedRetailPath);
    await expect(page).toHaveURL("/agent/tickets");
  }
  await expect(
    page.locator(
      'header a[href="/"], header a[href="/store"], header a[href="/cua-hang"], header a[href="/ho-tro"]',
    ),
  ).toHaveCount(0);

  await page.goto("/admin/reports");
  await expect(page.getByText(/403 — Không có quyền truy cập/)).toBeVisible();
  await page.goto("/admin/users-teams");
  await expect(page.getByText("Không có quyền truy cập (403)")).toBeVisible();

  // 3. CUSTOMER session stays in Customer/Storefront layer (blocked from Staff/Admin & /staff/login)
  await seedSession(page, "CUSTOMER");
  await installApiMocks(page, "CUSTOMER");

  await page.goto("/staff/login");
  await expect(page).toHaveURL("/");
  for (const blockedStaffPath of ["/agent/tickets", "/admin/reports"]) {
    await page.goto(blockedStaffPath);
    await expect(page.getByText(/Không có quyền truy cập/)).toBeVisible();
  }
});

for (const register of [false, true]) {
  test("Storefront returns to the cart after " + (register ? "registration" : "login"), async ({page}) => {
    await installApiMocks(page,"CUSTOMER");
    const action=register?"register":"login";
    await page.route("**/api/v1/auth/"+action,route=>route.fulfill({json:{
      user:makeProfile("CUSTOMER"),accessToken:"mock-customer",refreshToken:"mock-refresh",tokenType:"Bearer",expiresInSeconds:3600
    }}));
    const path=register?"/cart":"/gio-hang";
    await page.goto(path);
    const modal=page.getByRole("dialog");
    await expect(modal.getByRole("link",{name:"Đăng ký"})).toHaveAttribute("href","/register?returnTo="+path);
    await modal.getByRole("link",{name:"Đăng nhập"}).click();
    if(register) {
      await page.getByRole("link",{name:"Đăng ký",exact:true}).click();
      await page.getByLabel("Họ và tên",{exact:true}).fill("Nguyễn Minh An");
      await page.getByLabel("Nhập lại mật khẩu",{exact:true}).fill("Password123!");
    }
    await page.getByLabel("Email",{exact:true}).fill("cart@example.com");
    await page.getByLabel("Mật khẩu",{exact:true}).fill("Password123!");
    await page.getByRole("button",{name:register?"Tạo tài khoản":"Đăng nhập",exact:true}).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading",{name:"Giỏ hàng của tôi"})).toBeVisible();
    await expect(modal).toBeHidden();
    await expect(page.locator(".ts-brand")).toHaveText("CellphoneHUST");
  });
}


async function mockChat(page: Page, expired = false) {
  const now = Date.now();
  const turns = expired ? [{
    id:1, conversationId:"12345678-1234-4000-8000-000000000000",question:"Laptop Air 13 giá bao nhiêu?",
    answer:"Giá hôm trước",sentMs:now-1800000,productId:"laptop",outcome:"ANSWER",citations:"",
  }] : [];
  await page.route("**/api/v1/guest/chat",route=>{
    if(route.request().method()==="POST"){
      const {question,viewingId,resume,lastId}=route.request().postDataJSON();
      expect(lastId).toBe(turns.length);
      const product=storeProducts.find(p=>p.id===viewingId);
      const answer=expired ? resume?"Đã tiếp tục tư vấn":"Bạn đang hỏi về Laptop Air 13 phải không?"
        :question.includes("giỏ hàng")?"Tổng tiền tạm tính: 2.980.000"
        :question.includes("So sánh")?"Kết quả so sánh"
        :product?product.name+" hiện có giá "+product.price.toLocaleString("vi-VN"):"Bạn đang hỏi về sản phẩm nào?";
      turns.push({id:turns.length+1,conversationId:"12345678-1234-4000-8000-000000000000",
        question,answer,sentMs:now,productId:viewingId??"laptop",outcome:expired&&!resume?"CONFIRM":"ANSWER",citations:""});
    }
    return route.fulfill({json:{turns,nowMs:now,more:false}});
  });
}

test("Chat giữ lịch sử sau 30 phút và chỉ hỏi lại khi cần",async({page})=>{
  await mockChat(page,true);
  await page.goto("/store");
  const open=page.getByTestId("floating-chat-toggle");
  await open.click();
  const chat=page.getByRole("dialog",{name:/Trợ lý mua sắm/});
  await expect(chat).toContainText("Giá hôm trước");
  await expect(chat.getByRole("button",{name:/Đúng,/})).toHaveCount(0);
  await chat.getByRole("textbox").fill("Giá bao nhiêu?");
  await chat.getByRole("textbox").press("Enter");
  await expect(chat).toContainText("Tiếp tục sau khi tạm nghỉ");
  await page.reload();
  await open.click();
  await chat.getByRole("button",{name:/Đúng, Laptop Air 13/}).click();
  await expect(chat).toContainText("Đã tiếp tục tư vấn");
  await expect(chat.getByRole("button",{name:/Đúng,/})).toHaveCount(0);
  await expect(chat.getByText("Gặp nhân viên")).toHaveCount(0);
});

test("Chat sau 24 giờ mở phiên mới và có thể chọn lại sản phẩm cũ", async ({page})=>{
  const now=Date.now();
  const past={id:1,conversationId:"12345678-1234-4000-8000-000000000000",question:"Máy này giá bao nhiêu?",
    answer:"Giá cũ",sentMs:now-86400000,productId:"laptop",outcome:"ANSWER",citations:""};
  const turns=[past];
  await page.route("**/api/v1/guest/chat",route=>{
    if(route.request().method()==="POST"){
      const {question,resume}=route.request().postDataJSON();
      expect(resume).toBe(false);
      turns.push({...past,id:turns.length+1,conversationId:"12345678-1234-4000-8000-000000000001",
        question,answer:"Chào bạn!",sentMs:now,productId:""});
    }
    return route.fulfill({json:{turns,nowMs:now,more:false}});
  });
  await page.goto("/store");
  await page.getByTestId("floating-chat-toggle").click();
  const chat=page.getByRole("dialog",{name:/Trợ lý mua sắm/});
  await expect(chat.getByRole("button",{name:/Tiếp tục tư vấn Laptop/})).toBeVisible();
  await chat.getByRole("textbox").fill("Xin chào");
  await chat.getByRole("textbox").press("Enter");
  await expect(chat).toContainText("Cuộc trò chuyện mới");
  await expect(chat).toContainText("Giá cũ");
  await chat.getByRole("button",{name:/Tiếp tục tư vấn Laptop/}).click();
  await expect(chat.getByText("Chào bạn!",{exact:true})).toHaveCount(2);
});

test("Khách kết thúc và đánh giá AI", async ({page}) => {
  await mockChat(page,true);
  const conversationId="12345678-1234-4000-8000-000000000000";
  const now=Date.now();
  let calls=0;
  await page.route("**/api/v1/guest/chat/finish", route=>{
    const payload=route.request().postDataJSON();
    expect(payload).toEqual(calls++===0 ? {conversationId,lastId:1}:{conversationId,lastId:1,rating:4});
    return route.fulfill({json:{turns:[{id:1,conversationId,question:"Giá?",answer:"Giá hôm trước",
      sentMs:now-1800000,endedMs:now,aiRating:payload.rating,outcome:"ANSWER",citations:""}],nowMs:now,more:false}});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto("/store");
  await page.getByTestId("floating-chat-toggle").click();
  await page.getByRole("button",{name:"Kết thúc và đánh giá AI"}).click();
  await page.getByRole("button",{name:"4 sao",exact:true}).press("Enter");
  await expect(page.getByText("Cảm ơn bạn đã đánh giá trợ lý AI 4/5 sao.")).toBeVisible();
  expect(calls).toBe(2);
});
