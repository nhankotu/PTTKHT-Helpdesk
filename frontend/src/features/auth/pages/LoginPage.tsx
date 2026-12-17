import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Alert, Button, Input } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { loginSchema } from "../types/auth.schemas";
import type { LoginValues } from "../types/auth.schemas";
import { authApi } from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { useAuthRequest } from "../hooks/useAuthRequest";
import { AuthField } from "../components/AuthField";
import { apiErrorMessage } from "../../../shared/api/client";
import { roleHome } from "../../../shared/utils/navigation";

export function LoginPage() {
  const { isStaff } = useOutletContext<{ isStaff: boolean }>();
  const { restoring } = useAuth();
  const authenticate = useAuthRequest(authApi.login);
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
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
    onError: (error) => setSubmitError(apiErrorMessage(error)),
  });
  const busy = restoring || mutation.isPending;
  return (
    <div className="auth-form-container">
      <h1>{isStaff ? "Đăng nhập nội bộ" : "Đăng nhập thành viên"}</h1>
      {isStaff && (
        <p className="auth-description">Đăng nhập bằng tài khoản được cấp</p>
      )}
      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          if (!busy) {
            setSubmitError(null);
            mutation.mutate(values);
          }
        })}
        className="auth-form"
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
        <AuthField id="email" label="Email" error={errors.email?.message}>
          <Controller
            name="email"
            control={control}
            render={({ field }) => (
              <Input
                {...field}
                id="email"
                type="email"
                autoComplete="username"
                placeholder="Nhập email của bạn"
                size="large"
                status={errors.email ? "error" : undefined}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-help" : undefined}
                disabled={busy}
              />
            )}
          />
        </AuthField>
        <AuthField
          id="password"
          label="Mật khẩu"
          error={errors.password?.message}
        >
          <Controller
            name="password"
            control={control}
            render={({ field }) => (
              <Input.Password
                {...field}
                id="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu của bạn"
                size="large"
                status={errors.password ? "error" : undefined}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? "password-help" : undefined}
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
          className="auth-submit"
        >
          {restoring ? "Đang kiểm tra phiên..." : "Đăng nhập"}
        </Button>
        <p className="session-note">
          <LockOutlined aria-hidden="true" /> Phiên đăng nhập được lưu trong tab
          trình duyệt này.
        </p>
      </form>
    </div>
  );
}
