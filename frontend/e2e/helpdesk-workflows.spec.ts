import { mockGuestCart } from "./storeMocks";
import { expect, test, type Page } from "@playwright/test";
import { products as storeProducts } from "../src/features/store/catalog.fixture";

type Role = "CUSTOMER" | "AGENT" | "SUPERVISOR";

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
  } = {
    intakeIdempotencyKey: null,
    ragIdempotencyKey: null,
    submittedCsatScore: null,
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
    if (path === "/api/v1/reports/operations") {
      return route.fulfill({json:{
        current:{waiting:8,working:3,late:1},
        days:[{day:"2026-12-01",incoming:5,resolved:3}],
        employees:[{id:4,name:"Nhân viên mẫu",working:3,resolved:3,withDeadline:3,onTime:2,reviews:1,rating:4}]
      }});
    }
    if (path === "/api/v1/auth/me" && method === "GET") {
      return route.fulfill({ json: user });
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
    if (path === "/api/v1/notifications/501/read") return route.fulfill({json: {id:501, readAt:new Date().toISOString()}});
    if (path === "/api/v1/notifications") {
      return route.fulfill({
        json: {
          items: [
            {
              id: 501,
              recipientId: user.id,
              ticketId: 101,
              slaEventId: null,
              customerMessageId: 123,
              customerName: "Trần Văn B",
              ticketCode: "TK-101",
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
    if (path === "/api/v1/tickets/me/performance") {
      return route.fulfill({
        json: { resolvedToday: 2, resolvedMonth: 10, onTime: 8, withDeadline: 10, ratingCount: 5, averageRating: 4.6, daily: [{ day: 1, count: 10 }] },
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
              allowedTransitions: ["RESOLVED", "CANCELLED"],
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
          allowedTransitions: ["RESOLVED", "CANCELLED"],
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
          content: "Sản phẩm chính hãng được bảo hành 12 tháng miễn phí.\nNguồn: https://example.com/bao-hanh",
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
    if (path === "/api/v1/kb/documents") {
      return route.fulfill({ json: {
        items: [{ id: 7, articleCode: "KB-WARRANTY-01", title: "Hướng dẫn bảo hành", summary: "Điều kiện áp dụng", content: "## Thời hạn\nBảo hành trong 12 tháng.", versionNumber: 3, publiclyAvailable: true }],
        page: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true,
      } });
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
  await page.getByRole("radiogroup", { name: "Chế độ soạn tin" }).getByText("Ghi chú nội bộ").click();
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
  await page.getByText("Trả lời khách", { exact: true }).click();
  await expect(publicDraft).toHaveValue("Phản hồi cho ticket A");
  await expect(page.getByText("public.txt", { exact: false })).toBeVisible();
  await expect(page.getByText("internal.txt", { exact: false })).toHaveCount(0);
  // Client-side navigation preserves the mounted route; full page.goto would mask the bug.
  await page.evaluate(() => {
    history.pushState({}, "", "/agent/tickets/102");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByText("HD-2026-0102", { exact: true }),
  ).toBeVisible();
  await expect(publicDraft).toHaveValue("");
  await expect(page.getByText("public.txt", { exact: false })).toHaveCount(0);
  await publicDraft.fill("Phản hồi cho ticket B");
  await page.goBack();
  await expect(page).toHaveURL(/agent\/tickets\/101/);
  await expect(publicDraft).toHaveValue("Phản hồi cho ticket A");
  await page.getByRole("radiogroup", { name: "Chế độ soạn tin" }).getByText("Ghi chú nội bộ").click();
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
    page.getByText("HD-2026-0102", { exact: true }),
  ).toBeVisible();
  await composer.fill("Draft mới của B");
  releaseSend();
  await expect(
    page.getByText("Đã gửi phản hồi công khai.", { exact: true }),
  ).toBeVisible();
  await expect(composer).toHaveValue("Draft mới của B");
  await page.goBack();
  await expect(page).toHaveURL(/agent\/tickets\/101/);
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
  await page.goto("/supervisor/config/routing");
  await expect(page.getByText("Không có quyền truy cập (403)")).toBeVisible();

  expect(errors).toEqual([]);
});

test("Agent handoff renders the whole conversation once, in order", async ({ page }) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  const transcript = "Cần hỗ trợ\nKhách: Chào bạn\nAI: Chào anh";
  await page.route("**/api/v1/tickets/101", route => route.fulfill({ json: {
    id: 101, ticketCode: "HD-101", subject: "[Chat] Cần hỗ trợ", description: transcript,
    status: "IN_PROGRESS", priority: "NORMAL", assignedAgentId: 12, allowedTransitions: ["RESOLVED"], version: 1,
  }}));
  await page.route("**/tickets/101/handoff", route => route.fulfill({ json: [
    {id: 1, customerName: "An", question: "Chào bạn", answer: "Chào anh", sentMs: 1700000000000},
    {id: 2, customerName: "An", question: "Cần hỗ trợ", answer: "Đã chuyển cho nhân viên", sentMs: 1700000001000},
  ]}));
  await page.route("**/tickets/101/messages*", route => route.fulfill({ json: [
    {id: 20, senderType: "CUSTOMER", visibility: "PUBLIC", body: transcript, occurredAt: "2026-01-01T00:00:00Z", attachments: []},
    {id: 21, senderType: "AGENT", senderUserId: 12, visibility: "PUBLIC", body: "Tôi đang kiểm tra", occurredAt: "2026-01-01T00:01:00Z", attachments: []},
  ]}));
  await page.goto("/agent/tickets/101");
  const log = page.getByRole("log");
  await expect(log.locator("article")).toHaveCount(5);
  await expect(log.locator("article")).toContainText(["Chào bạn", "Chào anh", "Cần hỗ trợ", "Đã chuyển cho nhân viên", "Tôi đang kiểm tra"]);
  await expect(log.locator("details")).toHaveCount(0);
});

test("Agent AI explains out-of-scope requests without changing the draft", async ({ page }) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.route("**/tickets/101/ai/suggestions", route =>
    route.fulfill({ json: { outcome: "FALLBACK_TO_AGENT", fallbackReason: "OUT_OF_AUTO_SCOPE", answerText: null } }),
  );
  await page.goto("/agent/tickets/101");
  const draft = page.getByLabel("Nội dung phản hồi công khai");
  await draft.fill("Đang kiểm tra");
  await page.getByRole("button", { name: "Gợi ý AI", exact: true }).click();
  await expect(page.getByText(/Yêu cầu này cần nhân viên kiểm tra trực tiếp/)).toBeVisible();
  await expect(draft).toHaveValue("Đang kiểm tra");
});

test("Agent flow: editable AI draft, no auto-send, notifications, KB", async ({
  page,
}) => {
  const errors: string[] = [];
  trackRuntimeErrors(page, errors);

  await seedSession(page, "AGENT");
  const captured = await installApiMocks(page, "AGENT");

  await page.goto("/agent/tickets");
  await expect(page.getByText("HD-2026-0101")).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Đang xử lý" })).toBeVisible();

  await page.goto("/agent/tickets/101");
  await expect(page.getByText("Đã check serial trong kho.")).toBeVisible();

  await expect(page.getByLabel("Đổi trạng thái kèm phản hồi")).toHaveCount(0);
  let sentMessages = 0;
  page.on("request", request => {
    if (request.method() === "POST" && request.url().endsWith("/tickets/101/messages")) sentMessages++;
  });
  await page.getByRole("radiogroup", { name: "Chế độ soạn tin" }).getByText("Ghi chú nội bộ").click();
  await expect(
    page.getByText("Ghi chú nội bộ chỉ hiển thị cho nhân viên"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Lưu ghi chú nội bộ" }),
  ).toBeVisible();

  await expect(page.getByRole("button", { name: "Gợi ý AI", exact: true })).toHaveCount(0);
  await page.getByRole("radiogroup", { name: "Chế độ soạn tin" }).getByText("Trả lời khách").click();
  const draft = page.getByLabel("Nội dung phản hồi công khai");
  await draft.fill("Chào bạn!");
  await page.getByRole("button", { name: "Gợi ý AI", exact: true }).click();
  await expect(draft).toHaveValue("Chào bạn!\n\nSản phẩm được bảo hành 12 tháng tại trung tâm CellphoneHUST.");
  await draft.fill("Phản hồi đã chỉnh sửa");
  expect(captured.ragIdempotencyKey).toBeTruthy();
  expect(sentMessages).toBe(0);
  const sources = page.getByRole("complementary", { name: "Nguồn AI" });
  await expect(page.getByRole("button", { name: "Nguồn và lịch sử gợi ý AI" })).toHaveCount(0);
  await sources.getByRole("button", { name: /Chính sách bảo hành 12 tháng.*Điều kiện bảo hành/ }).click();
  const evidence = page.getByRole("dialog", { name: "Chính sách bảo hành 12 tháng" });
  await expect(evidence.getByText("Bảo hành miễn phí 12 tháng")).toBeVisible();
  await expect(evidence.getByText(/Mở trang gốc/)).toHaveCount(0);
  const citationLink = evidence.getByRole("link", { name: "Đọc toàn bộ mục trích dẫn" });
  await expect(citationLink).toHaveAttribute("href", "/kb/articles/30/versions/71/chunks/801");
  await expect(citationLink).toHaveAttribute("target", "_blank");
  await page.keyboard.press("Escape");
  await expect(draft).toHaveValue("Phản hồi đã chỉnh sửa");
  expect(sentMessages).toBe(0);
  await page.getByRole("radiogroup", { name: "Chế độ soạn tin" }).getByText("Ghi chú nội bộ").click();
  await expect(sources).toHaveCount(0);
  await page.getByRole("radiogroup", { name: "Chế độ soạn tin" }).getByText("Trả lời khách").click();
  await expect(sources).toBeVisible();
  await page.route("**/api/v1/tickets/101/messages", route => {
    if (route.request().method() !== "POST") return route.fallback();
    expect(route.request().postDataJSON()).toEqual({ visibility: "PUBLIC", body: "Phản hồi đã chỉnh sửa" });
    return route.fulfill({status: 201, json: {message: {id: 303, deliveryStatus: "SENT"}}});
  });
  await page.getByRole("button", { name: "Gửi phản hồi công khai" }).click();
  await expect(sources).toHaveCount(0);
  await expect(draft).toHaveValue("");

  await page.goto("/agent/tickets");
  await expect(page.getByRole("columnheader", {name: "Khách hàng"})).toBeVisible();
  await page.getByRole("button", {name: /Thông báo/}).click();
  await page.getByRole("link", {name: /TK-101.*Trần Văn B đã trả lời/}).click();
  await expect(page).toHaveURL("/agent/tickets/101?returnTo=%2Fagent%2Ftickets");

  await page.goto("/kb");
  await expect(page.getByRole("heading", { name: "Tài liệu sử dụng" })).toBeVisible();
  await expect(page.getByText("KB-WARRANTY-01")).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["Mã tài liệu", "Tên tài liệu", "Phiên bản", "Công bố công khai"]);
  await page.getByRole("button", { name: "Hướng dẫn bảo hành" }).click();
  const reader = page.getByRole("dialog", { name: "Hướng dẫn bảo hành" });
  await expect(reader.getByText("Bảo hành trong 12 tháng.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(reader).not.toBeVisible();

  expect(errors).toEqual([]);
});

for (const role of ["SUPERVISOR"] as const) test(`Responsive consoles for ${role}`, async ({
  page,
}) => {
  const errors: string[] = [];
  trackRuntimeErrors(page, errors);

  await seedSession(page, role);
  await installApiMocks(page, role);

  const routes = [
    {path:"/supervisor/dashboard", heading:"Danh sách nhân viên"},
    { path: "/supervisor/config/documents", heading: "Văn bản" },
    { path: "/supervisor/config/routing", heading: "Luật định tuyến" },
    { path: "/supervisor/config/sla", heading: "Chính sách SLA" },
    {
      path: "/supervisor/config/settings",
      heading: "Loại ticket và kênh tiếp nhận",
    },
    { path: "/admin/reports", heading: "Tổng quan" },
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
  ["SUPERVISOR", "/admin/reports"],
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
        page.locator("header").getByRole("link", { name: role === "SUPERVISOR" ? "Tổng quan" : "Hàng đợi Ticket", exact: true }),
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
    await page.getByRole("link", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(source);
    await expect(
      page.getByPlaceholder("Tìm mã ticket, tiêu đề, nội dung..."),
    ).toHaveValue("HD");
    await expect(
      page.getByRole("tab", { name: /Chưa tiếp nhận/ }),
    ).toHaveAttribute("aria-selected", "true");
    await page.goto(`${base}/101`);
    await page.reload();
    await page.getByRole("link", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(base);
    await page.goto(`${base}/101?returnTo=https://example.com`);
    await page.getByRole("link", { name: "Quay lại", exact: true }).click();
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
  for (const path of ["/supervisor/dashboard", "/supervisor/tickets"]) {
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
  await page.goto("/supervisor/config/routing?tab=queue&page=1");
  await page.getByRole("link", { name: "HD-2026-0101", exact: true }).click();
  await expect(page).toHaveURL(/\/supervisor\/tickets\/101\?returnTo=/);
  await page.reload();
  await page.getByRole("link", { name: "Quay lại", exact: true }).click();
  await expect(page).toHaveURL("/supervisor/config/routing?tab=queue&page=1");
  await expect(
    page.getByRole("link", { name: "Luật định tuyến", exact: true }),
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

test("Agent 390px view opens ticket history without losing the chat draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");

  await page.goto("/agent/tickets/101");
  const draftBox = page.getByPlaceholder(
    "Nhập nội dung phản hồi gửi tới khách hàng...",
  );
  await page.route("**/api/v1/tickets/101/events", route => route.fulfill({ json: [
    { id: 1, actorId: 12, actionType: "ASSIGNMENT_CHANGE", newValue: "team=2,agent=12", reason: "Nhân viên tự tiếp nhận", createdAt: "2026-12-01T10:00:00Z" },
    { id: 2, actorId: 12, actionType: "STATUS_CHANGE", newValue: "RESOLVED", reason: "MANUAL_RESOLUTION", createdAt: "2026-12-01T11:00:00Z" },
  ] }));
  await draftBox.fill("Nháp giữ nguyên khi xem lịch sử");
  await page.getByRole("button", { name: "Đồng bộ", exact: true }).click();
  await expect(draftBox).toHaveValue("Nháp giữ nguyên khi xem lịch sử");
  await expect(page.getByRole("button", { name: "Hàng đợi nhanh" })).toHaveCount(0);
  await expect(page.getByRole("log", { name: "Dòng hội thoại" })).toBeVisible();
  await page.getByRole("button", { name: "Thời hạn & lịch sử" }).click();
  const drawer = page.getByRole("dialog", { name: "Thời hạn & lịch sử" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("Bạn đã tiếp nhận yêu cầu")).toBeVisible();
  await expect(drawer.getByText("Bạn đã giải quyết yêu cầu")).toBeVisible();
  await expect(drawer).not.toContainText("MANUAL_RESOLUTION");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(draftBox).toHaveValue("Nháp giữ nguyên khi xem lịch sử");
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

test("Agent performance switches month independently of the ticket queue", async ({ page }) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.clock.setFixedTime(new Date("2026-02-28T17:05:00Z"));
  await page.route("**/api/v1/tickets/me/performance?month=2026-02", (route) =>
    route.fulfill({
      json: { resolvedToday: 2, resolvedMonth: 0, onTime: 0, withDeadline: 0, ratingCount: 0, averageRating: null, daily: [] },
    }),
  );
  await page.goto("/agent/tickets?preset=in_progress");
  await expect(page.getByRole("region", { name: "Kết quả của tôi" })).toHaveCount(0);
  await page.getByRole("link", { name: "Thống kê", exact: true }).click();
  await expect(page).toHaveURL("/agent/statistics");
  const panel = page.getByRole("region", { name: "Kết quả của tôi" });
  await expect(panel.getByRole("img", { name: "Ngày 1/03: 10 ticket" })).toBeVisible();
  await expect(panel.getByText("Trễ hạn")).toBeVisible();
  const picker = panel.getByLabel("Tháng thống kê");
  await expect(picker).toHaveValue("Tháng 03/2026");
  await expect(panel.getByText("80%")).toBeVisible();
  await expect(panel.getByText("4,6/5")).toBeVisible();
  await picker.click();
  await page.getByText("Th 02", { exact: true }).click();
  await expect(panel.getByText("Chưa có đánh giá")).toBeVisible();
  await expect(panel.getByText("2", { exact: true })).toBeVisible();
  await expect(panel.getByText("Bạn chưa giải quyết ticket nào trong tháng này.")).toBeVisible();
  await panel.getByRole("button", { name: "Tháng này" }).click();
  await expect(panel.getByText("80%")).toBeVisible();
});

test("Agent account edits only the phone and tabs show full totals", async ({ page }) => {
  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.route("**/api/v1/tickets?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const totalElements = params.has("unassignedOnly")
      ? 22
      : params.has("completed")
        ? 0
        : params.has("includePool")
          ? 25
          : 3;
    return route.fulfill({ json: { items: [], totalElements } });
  });
  await page.route("**/api/v1/auth/me/phone", (route) => {
    expect(route.request().method()).toBe("PATCH");
    expect(route.request().postDataJSON()).toEqual({ phone: "0987654321" });
    return route.fulfill({ json: { ...makeProfile("AGENT"), phone: "0987654321" } });
  });
  await page.goto("/agent/tickets");
  await expect(page.getByRole("tab")).toHaveText([
    /Tất cả\s*25/,
    /Chưa tiếp nhận\s*22/,
    /Đang xử lý\s*3/,
    /Hoàn thành\s*0/,
  ]);
  await page.getByRole("button", { name: /^Tài khoản / }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).not.toBeVisible();
  await page.getByRole("menuitem", { name: "Thông tin cá nhân" }).click();
  await expect(dialog).toHaveAccessibleName("Thông tin cá nhân");
  await dialog.getByRole("button", { name: "Sửa số điện thoại" }).click();
  const phone = dialog.getByRole("textbox");
  await phone.fill("123");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(dialog.getByText("Nhập từ 9 đến 15 chữ số")).toBeVisible();
  await phone.fill("0987654321");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(dialog.getByText("0987654321")).toBeVisible();
});

test("Staff header stays internal before login and shows only the brand for agents", async ({
  page,
}) => {
  const header = page.locator("header.site-header");
  const brand = header.locator(".brand");
  await page.goto("/agent/tickets");
  await expect(brand).toHaveAttribute("href", "/staff/login");
  await expect(header.locator("a")).toHaveCount(1);
  await brand.click();
  await expect(page).toHaveURL("/staff/login");
  await expect(header).toContainText("Cổng nội bộ");
  await expect(header.locator("a")).toHaveCount(1);

  await seedSession(page, "AGENT");
  await installApiMocks(page, "AGENT");
  await page.goto("/agent/tickets");
  await expect(brand).toHaveAttribute("href", "/agent/tickets");
  await expect(brand).toHaveText("CellphoneHUST");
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

test("Strict token-layer isolation: SUPERVISOR and AGENT cannot enter Storefront/Customer routes and see zero retail links", async ({
  page,
}) => {
  // 1. SUPERVISOR session stays strictly in Admin layer
  await seedSession(page, "SUPERVISOR");
  await installApiMocks(page, "SUPERVISOR");

  for (const blockedRetailPath of ["/", "/store", "/gio-hang", "/ho-tro"]) {
    await page.goto(blockedRetailPath);
    await expect(page).toHaveURL("/admin/reports");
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
  ).toHaveAttribute("href", "/admin/reports");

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
  await page.goto("/supervisor/config/settings");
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

test("Manager controls both AI budgets and sees guardrail without editing it", async ({page}) => {
  await seedSession(page,"SUPERVISOR");
  await installApiMocks(page,"SUPERVISOR");
  let limits = {model1:2500, model2:4000, monthly1:null as number|null, monthly2:null as number|null};
  await page.route("**/api/v1/admin/ai/**", route=>{
    const request=route.request();
    if(request.url().includes("token-limits")){
      if(request.method()==="PUT") limits=request.postDataJSON();
      return route.fulfill({json:limits});
    }
    if(request.url().includes("guardrail")) return route.fulfill({json:{minConfidence:0.8}});
    return route.fulfill({json:{
      period:"2026-12",models:{model1:"gemini:gemini-3.5-flash-lite",model2:"openai-compatible:openai/gpt-oss-120b"},
      monthly:[{stage:"model1",model:"gemini:gemini-3.5-flash-lite",inputTokens:1000000,outputTokens:0,pendingTokens:0,missing:0}],
      modelUsage:[],ragOutcomes:[],
    }});
  });
  await page.goto("/supervisor/dashboard");
  await page.getByRole("link",{name:"AI", exact:true}).click();
  await expect(page.getByText("80%",{exact:true})).toBeVisible();
  await expect(page.getByText("Chỉ xem",{exact:true})).toBeVisible();
  await expect(page.getByText(/7\.856.*₫/).first()).toBeVisible();
  await page.getByRole("button",{name:"Đặt giới hạn token"}).click();
  await page.getByLabel("Giới hạn model 1").fill("2100");
  await page.getByLabel("Ngân sách model 1").fill("2000000");
  await page.getByLabel("Ngân sách model 2").fill("0");
  await page.getByRole("button",{name:"Lưu giới hạn"}).click();
  await expect(page.getByText("Tạm dừng",{exact:true})).toBeVisible();
  expect(limits).toEqual({model1:2100,model2:4000,monthly1:2000000,monthly2:0});
  await page.reload();
  await expect(page.getByText("Tạm dừng",{exact:true})).toBeVisible();
  await page.getByRole("link",{name:"Nhân viên",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Danh sách nhân viên"})).toBeVisible();
});

test("Supervisor manages document approval, deactivation and deletion in configuration", async ({page})=>{
  await seedSession(page,"SUPERVISOR");
  await installApiMocks(page,"SUPERVISOR");
  const version={id:71,articleId:30,versionNumber:1,title:"Bảo hành",content:"Điều kiện bảo hành",status:"IN_REVIEW",createdAt:"2026-11-20T08:00:00Z"};
  const article={id:30,articleCode:"KB-TEST",accessScope:"PUBLIC",versions:[version],updatedAt:version.createdAt};
  let deleted=false;
  await page.route("**/api/v1/kb/articles?*",route=>route.fulfill({json:{items:deleted?[]:[article],totalElements:deleted?0:1}}));
  await page.route("**/api/v1/kb/articles/30",route=>{
    if(route.request().method()==="DELETE"){deleted=true;return route.fulfill({status:204});}
    return route.fulfill({json:article});
  });
  await page.route("**/api/v1/kb/versions/71/*",route=>{
    const action=route.request().url().split("/").pop();
    if(!["publish","revoke"].includes(action??"")) return route.abort();
    version.status=action==="publish"?"PUBLISHED":"ARCHIVED";
    return route.fulfill({json:version});
  });
  await page.goto("/admin/reports");
  await page.getByRole("link",{name:"Cấu hình",exact:true}).click();
  await expect(page).toHaveURL("/supervisor/config/documents");
  await page.getByRole("button",{name:"Duyệt",exact:true}).click();
  const detail=page.getByRole("dialog",{name:/Lịch sử phiên bản/});
  await detail.getByRole("button",{name:"Duyệt và kích hoạt"}).click();
  await page.getByRole("dialog",{name:"Duyệt và kích hoạt"}).getByRole("button",{name:"Duyệt và kích hoạt"}).click();
  await expect(detail.getByText("Đã xuất bản")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Ngừng dùng"}).click();
  await page.getByRole("dialog",{name:"Ngừng sử dụng"}).getByRole("button",{name:"Ngừng sử dụng"}).click();
  await expect(page.getByText("Đã lưu trữ",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Xóa KB-TEST"}).click();
  await page.getByRole("dialog",{name:"Xóa văn bản"}).getByRole("button",{name:"Xóa văn bản"}).click();
  await expect(page.getByText("Không tìm thấy văn bản")).toBeVisible();
  expect(deleted).toBe(true);
  await page.goto("/admin/kb");
  await expect(page.locator(".nf-code")).toHaveText("404");
});

test("Supervisor sees individual completion and keeps the report period", async ({page}) => {
  await seedSession(page, "SUPERVISOR");
  await installApiMocks(page, "SUPERVISOR");
  await page.route("**/api/v1/admin/users*", route => route.fulfill({json:[
    {id:4,fullName:"Nhân viên mẫu",roles:["AGENT"],teamIds:[2],isActive:true},
    {id:12,fullName:"Nhân viên mới",roles:["AGENT"],teamIds:[2],isActive:true},
  ]}));
  await page.route("**/api/v1/tickets?*", route => {
    const params = new URL(route.request().url()).searchParams;
    const totalElements = params.get("assignedAgentId") !== "4" ? 0 :
      params.get("completed") === "true" ? 6 : params.get("status") === "IN_PROGRESS" ? 3 : 1;
    return route.fulfill({json:{items:[],totalElements}});
  });
  await page.goto("/supervisor/dashboard");
  await expect(page.getByText("Xem chi tiết", {exact:true})).toHaveCount(0);
  await page.getByRole("row",{name:/Nhân viên mẫu/}).getByRole("cell").nth(2).click();
  await expect(page).toHaveURL("/supervisor/dashboard/4?days=30");
  await expect(page.getByText("60%",{exact:true})).toBeVisible();
  await expect(page.getByText("66,7%",{exact:true})).toBeVisible();
  await page.getByText("7 ngày",{exact:true}).click();
  await page.getByRole("link",{name:"Danh sách nhân viên"}).click();
  await expect(page).toHaveURL("/supervisor/dashboard?days=7");
  await page.getByRole("link",{name:"Nhân viên mới",exact:true}).click();
  await expect(page.getByText("Chưa có ticket để tính tỷ lệ")).toBeVisible();
});

test("Supervisor opens the employee workload and reads ticket conversation", async ({page}) => {
 await seedSession(page,"SUPERVISOR");
 await installApiMocks(page,"SUPERVISOR");
 await page.route("**/api/v1/admin/users*",route=>route.fulfill({json:[{id:4,fullName:"Nhân viên mẫu",email:"agent@example.com",roles:["AGENT"],teamIds:[2],isActive:true},{id:12,fullName:"Nguyễn An",roles:["AGENT"],teamIds:[2],isActive:true}]}));
 await page.goto("/supervisor/dashboard");
 await expect(page.locator(".ops-header-left nav a")).toHaveText(["Tổng quan","Ticket","Nhân viên","AI","Cấu hình"]);
 const request=page.waitForRequest(req=>{
   const url=new URL(req.url());
   return url.pathname==="/api/v1/tickets" && url.searchParams.get("assignedAgentId")==="4" && url.searchParams.get("status")==="IN_PROGRESS";
 });
 await page.getByTitle("Xem hiệu suất của Nhân viên mẫu").click();
 await expect(page).toHaveURL("/supervisor/dashboard/4?days=30");
 await request;
 await page.locator("#employee-tickets").getByRole("link",{name:/HD-2026-0101/}).click();
 await expect(page.getByRole("log")).toBeVisible();
 await page.getByRole("link",{name:"Quay lại"}).click();
 await expect(page).toHaveURL("/supervisor/dashboard/4?days=30");
 await page.getByRole("link",{name:"Ticket",exact:true}).click();
 await expect(page).toHaveURL("/supervisor/tickets");
 await expect(page.locator(".ant-spin-spinning")).toHaveCount(0);
 await expect(page.getByRole("link",{name:"HD-2026-0101",exact:true})).toHaveAttribute("href","/supervisor/tickets/101?returnTo=%2Fsupervisor%2Ftickets");
 await page.locator("tr[data-row-key]").filter({hasText:"Nguyễn An"}).first().locator("td").nth(2).click();
 await expect(page.getByRole("log")).toBeVisible();
 await expect(page.getByRole("button",{name:"Đồng bộ"})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Gửi",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"Bỏ phân công",exact:true}).click();
 await expect(page.getByText("Bỏ phân công hiện tại")).toBeVisible();
 await expect(page.getByRole("textbox",{name:"Tìm nhân viên"})).toHaveCount(0);
});

test("Supervisor searches departments and assigns an active member", async ({page}) => {
  await seedSession(page,"SUPERVISOR");
  await installApiMocks(page,"SUPERVISOR");
  await page.route("**/api/v1/teams", route => route.fulfill({json:[
    {id:2,name:"Kỹ thuật",isActive:true},{id:3,name:"Đổi trả",isActive:true}
  ]}));
  await page.route("**/api/v1/admin/users*", route => route.fulfill({json:[
    {id:4,fullName:"Đỗ Bình",email:"binh@example.com",roles:["AGENT"],teamIds:[2,3],isActive:true},
    {id:8,fullName:"Đã khóa",roles:["AGENT"],teamIds:[3],isActive:false},
    {id:12,fullName:"Nguyễn An",roles:["AGENT"],teamIds:[2],isActive:true}
  ]}));
  let ticket = {
    id:101, ticketCode:"HD-2026-0101", subject:"Kiểm tra bảo hành tai nghe",
    status:"IN_PROGRESS", priority:"HIGH", allowedTransitions:[],
    assignedAgentId:12, teamId:2, version:2
  };
  await page.route("**/api/v1/tickets/101", route=>route.fulfill({json:ticket}));
  const transfers: unknown[]=[];
  await page.route("**/api/v1/tickets/101/transfer", route=>{
    const payload=route.request().postDataJSON();
    transfers.push(payload);
    ticket={...ticket,assignedAgentId:payload.assignedAgentId,teamId:payload.teamId,
      version:ticket.version+1,status:payload.assignedAgentId?"IN_PROGRESS":"NEW"};
    return route.fulfill({json:ticket});
  });
  await page.goto("/supervisor/tickets/101");
  await page.getByRole("button",{name:"Bỏ phân công",exact:true}).click();
  await expect(page.getByRole("textbox",{name:"Tìm nhân viên"})).toHaveCount(0);
  const release=page.getByRole("button",{name:"Xác nhận bỏ phân công"});
  await expect(release).toBeDisabled();
  await page.getByRole("textbox",{name:"Lý do bỏ phân công"}).fill("Đổi ca trực");
  await release.click();
  await expect.poll(()=>transfers[0]).toEqual({teamId:2,assignedAgentId:null,reason:"Đổi ca trực",version:2});
  await expect(page.getByText("Chưa tiếp nhận",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Phân công",exact:true}).click();
  const search=page.getByRole("textbox",{name:"Tìm nhân viên"});
  await search.fill("doi tra");
  await expect(page.getByRole("radiogroup",{name:"Người nhận ticket"}).getByRole("radio")).toHaveCount(1);
  await search.clear();
  await page.getByRole("combobox",{name:"Phòng ban"}).fill("doi tra");
  await page.locator(".ant-select-item-option").filter({hasText:"Đổi trả"}).click();
  await expect(page.getByRole("radio",{name:/Giao chung/})).toBeVisible();
  await search.fill("do binh");
  await page.getByRole("radio",{name:/Đỗ Bình.*Đổi trả/}).check();
  const submit=page.getByRole("button",{name:"Xác nhận phân công"});
  await expect(submit).toBeDisabled();
  await page.getByRole("textbox",{name:"Lý do phân công"}).fill("Kiểm tra đổi hàng");
  await submit.click();
  await expect.poll(()=>transfers[1]).toEqual({teamId:3,assignedAgentId:4,reason:"Kiểm tra đổi hàng",version:3});
  await expect(page.getByRole("button",{name:"Bỏ phân công",exact:true})).toBeVisible();
  expect(transfers).toHaveLength(2);
});
