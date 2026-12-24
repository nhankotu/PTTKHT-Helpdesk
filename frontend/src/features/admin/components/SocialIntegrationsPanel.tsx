import { ApiOutlined, FacebookFilled, SendOutlined } from "@ant-design/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Skeleton, Tag, Typography } from "antd";
import type { SocialIntegrationStatus } from "../../../shared/api/types";
import { apiErrorMessage } from "../../../shared/api/client";
import { adminApi } from "../api/admin.api";

function IntegrationCard({
  integration,
}: {
  integration: SocialIntegrationStatus;
}) {
  const facebook = integration.provider === "FACEBOOK";
  const check = useMutation({
    mutationFn: () => adminApi.checkSocialIntegration(integration.provider),
  });
  const configured = integration.configured && integration.active;
  return (
    <Card size="small" className="min-w-0">
      <div className="flex items-start gap-3">
        <div
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-2xl ${facebook ? "bg-blue-50 text-blue-600" : "bg-sky-50 text-sky-600"}`}
        >
          {facebook ? <FacebookFilled /> : <SendOutlined />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-base">
              {facebook ? "Facebook Fanpage" : "Telegram Bot"}
            </strong>
            <Tag color={configured ? "processing" : "default"}>
              {!integration.active
                ? "Đang tắt"
                : integration.configured
                  ? "Đã cấu hình"
                  : "Chưa cấu hình"}
            </Tag>
          </div>
          <p className="mb-0 mt-1 text-xs text-slate-500">
            {facebook
              ? "Nhận và trả lời Messenger từ Fanpage."
              : "Nhận và trả lời tin nhắn riêng qua bot."}
          </p>
        </div>
      </div>
      <div className="mt-4 space-y-3">
        <div>
          <div className="mb-1 text-xs font-medium text-slate-600">
            Callback webhook
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
            <Typography.Text
              className="break-all !text-xs"
              copyable={{
                text: integration.callbackUrl ?? integration.callbackPath,
              }}
            >
              {integration.callbackUrl ?? integration.callbackPath}
            </Typography.Text>
          </div>
          {!integration.callbackUrl && (
            <p className="mb-0 mt-1 text-xs text-slate-500">
              Đặt SOCIAL_PUBLIC_BASE_URL (HTTPS) để có URL công khai.
            </p>
          )}
        </div>
        <div className="rounded-md bg-slate-50 px-3 py-2">
          <div className="mb-1 text-xs font-semibold text-slate-700">
            Thiết lập kết nối
          </div>
          <ol className="mb-0 list-decimal space-y-1 pl-4 text-xs text-slate-600">
            {facebook ? (
              <>
                <li>
                  Tạo ứng dụng Meta, chọn Fanpage và cấp Page Access Token.
                </li>
                <li>
                  Cấu hình Page ID, token, App Secret và Verify Token trên
                  backend.
                </li>
                <li>Đăng ký callback và trường messages trong Meta.</li>
              </>
            ) : (
              <>
                <li>Tạo bot với BotFather và lấy Bot Token.</li>
                <li>Cấu hình Bot Token và Webhook Secret trên backend.</li>
                <li>Đăng ký webhook HTTPS bằng Telegram Bot API.</li>
              </>
            )}
          </ol>
        </div>
        <Button
          block
          icon={<ApiOutlined />}
          disabled={!configured}
          loading={check.isPending}
          onClick={() => check.mutate()}
        >
          Kiểm tra kết nối
        </Button>
        {check.data && (
          <Alert
            showIcon
            type={
              check.data.tokenValid
                ? check.data.webhookMatches === false
                  ? "warning"
                  : "success"
                : "error"
            }
            title={check.data.message}
          />
        )}
        {check.error && (
          <Alert type="error" showIcon title={apiErrorMessage(check.error)} />
        )}
      </div>
    </Card>
  );
}

export function SocialIntegrationsPanel() {
  const query = useQuery({
    queryKey: ["admin", "social-integrations"],
    queryFn: ({ signal }) => adminApi.listSocialIntegrations(signal),
  });

  return (
    <section className="space-y-3" aria-label="Tích hợp mạng xã hội">
      <div>
        <h2 className="mb-1 text-base font-semibold text-slate-800">
          Kết nối mạng xã hội
        </h2>
        <p className="mb-0 text-sm text-slate-500">
          Tiếp nhận tin nhắn thành ticket và phản hồi trực tiếp từ Helpdesk.
        </p>
      </div>
      {query.isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : query.error ? (
        <Alert
          type="error"
          showIcon
          title={apiErrorMessage(query.error)}
          action={
            <Button size="small" onClick={() => void query.refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(query.data ?? []).map((integration) => (
            <IntegrationCard
              key={`${integration.provider}:${integration.configured}:${integration.active}:${integration.callbackUrl}`}
              integration={integration}
            />
          ))}
        </div>
      )}
      <p className="mb-0 text-xs text-slate-500">
        Token và secret chỉ lưu ở backend. Các tài khoản mô phỏng hiện có không
        bị thay đổi.
      </p>
    </section>
  );
}
