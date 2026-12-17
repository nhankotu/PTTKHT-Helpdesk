import { cartReturnPath } from "../../../shared/utils/navigation";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Button, Input } from "antd";
import { LeftOutlined } from "@ant-design/icons";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { registerSchema } from "../types/auth.schemas";
import type { RegisterValues } from "../types/auth.schemas";
import { authApi } from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { useAuthRequest } from "../hooks/useAuthRequest";
import { AuthField } from "../components/AuthField";
import { apiErrorMessage } from "../../../shared/api/client";

export function RegisterPage() {
  const { restoring } = useAuth();
  const authenticate = useAuthRequest(authApi.register);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const cartPath = cartReturnPath(params);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });
  const mutation = useMutation({
    mutationFn: authenticate,
    onSuccess: () => navigate(cartPath ?? "/", { replace: true }),
    onError: (error) => setSubmitError(apiErrorMessage(error)),
  });
  const busy = restoring || mutation.isPending;

  return (
    <div className="auth-form-container register-form-container">
      <h1>Đăng ký thành viên CellphoneHUST</h1>
      <img src="/member.svg" width="150" height="120" alt="" />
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
        <section>
          <h2>Thông tin cá nhân</h2>
          <div className="member-fields">
            <AuthField
              id="fullName"
              label="Họ và tên"
              error={errors.fullName?.message}
            >
              <Controller
                name="fullName"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id="fullName"
                    autoComplete="name"
                    placeholder="Nhập họ và tên"
                    size="large"
                    status={errors.fullName ? "error" : undefined}
                    aria-invalid={!!errors.fullName}
                    aria-describedby={
                      errors.fullName ? "fullName-help" : undefined
                    }
                    disabled={busy}
                  />
                )}
              />
            </AuthField>
            <AuthField id="email" label="Email" error={errors.email?.message}>
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id="email"
                    type="email"
                    autoComplete="email"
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
              id="phone"
              label="Số điện thoại"
              optional
              error={errors.phone?.message}
            >
              <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="Nhập số điện thoại"
                    size="large"
                    status={errors.phone ? "error" : undefined}
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? "phone-help" : undefined}
                    disabled={busy}
                  />
                )}
              />
            </AuthField>
          </div>
        </section>
        <section>
          <h2>Tạo mật khẩu</h2>
          <div className="member-fields">
            <AuthField
              id="password"
              label="Mật khẩu"
              error={errors.password?.message}
              hint="Sử dụng từ 8 đến 100 ký tự."
            >
              <Controller
                name="password"
                control={control}
                render={({ field }) => (
                  <Input.Password
                    {...field}
                    id="password"
                    autoComplete="new-password"
                    placeholder="Tạo mật khẩu của bạn"
                    size="large"
                    status={errors.password ? "error" : undefined}
                    aria-invalid={!!errors.password}
                    aria-describedby="password-help"
                    disabled={busy}
                  />
                )}
              />
            </AuthField>
            <AuthField
              id="confirmPassword"
              label="Nhập lại mật khẩu"
              error={errors.confirmPassword?.message}
            >
              <Controller
                name="confirmPassword"
                control={control}
                render={({ field }) => (
                  <Input.Password
                    {...field}
                    id="confirmPassword"
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu vừa tạo"
                    size="large"
                    status={errors.confirmPassword ? "error" : undefined}
                    aria-invalid={!!errors.confirmPassword}
                    aria-describedby={
                      errors.confirmPassword
                        ? "confirmPassword-help"
                        : undefined
                    }
                    disabled={busy}
                  />
                )}
              />
            </AuthField>
          </div>
        </section>
        <div className="member-actions">
          <Link to={"/login" + (cartPath ? "?returnTo=" + cartPath : "")}>
            <LeftOutlined aria-hidden="true" /> Quay lại đăng nhập
          </Link>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={mutation.isPending}
            disabled={busy}
            aria-label={restoring ? "Đang kiểm tra phiên..." : "Tạo tài khoản"}
            className="auth-submit"
          >
            {restoring ? "Đang kiểm tra phiên..." : "Tạo tài khoản"}
          </Button>
        </div>
      </form>
    </div>
  );
}
