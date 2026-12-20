import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Alert, Button, Input } from "antd";
import {
  ArrowRightOutlined,
  AuditOutlined,
  CustomerServiceOutlined,
  LockOutlined,
  MailOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { loginSchema } from "../types/auth.schemas";
import type { LoginValues } from "../types/auth.schemas";
import { authApi } from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { PortalAccessError, useAuthRequest } from "../hooks/useAuthRequest";
import { AuthField } from "../components/AuthField";
import { apiErrorMessage } from "../../../shared/api/client";
import { isStaffRole, roleHome } from "../../../shared/utils/navigation";
import { StaffHeader } from "../../../shared/components/StaffHeader";
import "./staff-auth.css";

const staffRoleScopes = [
  {
    icon: <CustomerServiceOutlined aria-hidden="true" />,
    role: "Agent",
    summary:
      "Xử lý hàng đợi ticket đa kênh, phân biệt PUBLIC/INTERNAL và dùng gợi ý AI có dẫn nguồn.",
  },
  {
    icon: <AuditOutlined aria-hidden="true" />,
    role: "Supervisor",
    summary:
      "Theo dõi cảnh báo SLA, điều phối phân công nhóm và đánh giá hiệu suất phản hồi.",
  },
  {
    icon: <SettingOutlined aria-hidden="true" />,
    role: "Admin",
    summary:
      "Cấp tài khoản nhân viên, cấu hình chính sách SLA, luật định tuyến và duyệt kho tri thức.",
  },
];

export function StaffLoginPage() {
  const { user, restoring } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const authenticate = useAuthRequest(authApi.login, (profile) =>
    !isStaffRole(profile.roles)
      ? "Tài khoản khách hàng không có quyền đăng nhập tại cổng nội bộ."
      : null,
  );
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const mutation = useMutation({
    mutationFn: authenticate,
    onSuccess: (profile) =>
      navigate(roleHome(profile?.roles), { replace: true }),
    onError: (error) =>
      setSubmitError(
        error instanceof PortalAccessError
          ? error.message
          : apiErrorMessage(error),
      ),
  });

  if (user) {
    return (
      <Navigate
        to={isStaffRole(user.roles) ? roleHome(user.roles) : "/"}
        replace
      />
    );
  }

  const busy = restoring || mutation.isPending;

  return (
    <div className="staff-auth-page">
      <StaffHeader />
      <div className="staff-auth-shell">
        <aside className="staff-auth-rail">
          <div className="staff-auth-intro">
            <span className="staff-auth-kicker">
              Cổng nhân sự &amp; quản trị
            </span>
            <h2>Không gian điều phối Helpdesk nội bộ.</h2>
            <p>
              Đăng nhập tập trung dành riêng cho đội ngũ Agent, Supervisor và
              Admin vận hành hệ thống chăm sóc khách hàng.
            </p>
          </div>

          <ul className="staff-role-list">
            {staffRoleScopes.map((item) => (
              <li key={item.role} className="staff-role-card">
                <span className="staff-role-icon">{item.icon}</span>
                <div>
                  <strong>{item.role}</strong>
                  <p>{item.summary}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <main id="main-content" className="staff-auth-main">
          <section
            className="staff-auth-card"
            aria-labelledby="staff-login-title"
          >
            <div className="staff-card-top">
              <span className="staff-status-chip">
                Nội bộ · Phân quyền theo vai trò
              </span>
              <h1 id="staff-login-title">Đăng nhập nội bộ</h1>
              <p className="staff-card-subtitle">
                Đăng nhập bằng tài khoản được cấp
              </p>
            </div>

            <form
              noValidate
              onSubmit={handleSubmit((values) => {
                if (!busy) {
                  setSubmitError(null);
                  mutation.mutate(values);
                }
              })}
              className="auth-form staff-auth-form"
              aria-busy={busy}
            >
              {submitError && (
                <Alert
                  type="error"
                  showIcon
                  title={submitError}
                  closable
                  onClose={() => setSubmitError(null)}
                />
              )}

              <AuthField
                id="staff-email"
                label="Email"
                error={errors.email?.message}
              >
                <Controller
                  name="email"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      id="staff-email"
                      type="email"
                      autoComplete="username"
                      placeholder="nhanvien@cellphonehust.vn"
                      prefix={<MailOutlined aria-hidden="true" />}
                      size="large"
                      status={errors.email ? "error" : undefined}
                      aria-invalid={!!errors.email}
                      aria-describedby={
                        errors.email ? "staff-email-help" : undefined
                      }
                      disabled={busy}
                    />
                  )}
                />
              </AuthField>

              <AuthField
                id="staff-password"
                label="Mật khẩu"
                error={errors.password?.message}
              >
                <Controller
                  name="password"
                  control={control}
                  render={({ field }) => (
                    <Input.Password
                      {...field}
                      id="staff-password"
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu được cấp"
                      prefix={<LockOutlined aria-hidden="true" />}
                      size="large"
                      status={errors.password ? "error" : undefined}
                      aria-invalid={!!errors.password}
                      aria-describedby={
                        errors.password ? "staff-password-help" : undefined
                      }
                      disabled={busy}
                    />
                  )}
                />
              </AuthField>

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={mutation.isPending}
                disabled={busy}
                aria-label={restoring ? "Đang kiểm tra phiên..." : "Đăng nhập"}
                className="staff-submit-btn"
              >
                {restoring ? "Đang kiểm tra phiên..." : "Đăng nhập"}{" "}
                <ArrowRightOutlined aria-hidden="true" />
              </Button>
            </form>

            <p className="staff-provision-note">
              <LockOutlined aria-hidden="true" />
              <span>
                Tài khoản nội bộ do Quản trị viên cấp. Liên hệ quản trị viên nếu
                cần cấp mới hoặc mở khóa.
              </span>
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
