import { App, Alert, Button, Input } from "antd";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/hooks/useAuth";
import { AuthField } from "../auth/components/AuthField";
import { loginSchema, registerSchema } from "../auth/types/auth.schemas";
import { apiErrorMessage } from "../../shared/api/client";

const schema = z
  .object({
    currentPassword: loginSchema.shape.password,
    newPassword: registerSchema.shape.password.refine(
      (v) => new TextEncoder().encode(v).length <= 72,
      "Mật khẩu mới vượt quá 72 byte.",
    ),
    confirmation: registerSchema.shape.confirmPassword,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Hãy chọn mật khẩu khác mật khẩu hiện tại.",
  })
  .refine((v) => v.newPassword === v.confirmation, {
    path: ["confirmation"],
    message: "Mật khẩu nhập lại chưa khớp.",
  });
const fields = [
  ["currentPassword", "Mật khẩu hiện tại"],
  ["newPassword", "Mật khẩu mới"],
  ["confirmation", "Nhập lại mật khẩu mới"],
] as const;

export function PasswordForm({ loginPath }: { loginPath: string }) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { changePassword } = useAuth();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", confirmation: "" },
  });
  return (
    <form
      className="account-password"
      onSubmit={handleSubmit(async ({ currentPassword, newPassword }) => {
        try {
          if (!(await changePassword(currentPassword, newPassword))) return;
          void message.success(
            "Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.",
          );
          navigate(loginPath, { replace: true });
        } catch (error) {
          setError("root", { message: apiErrorMessage(error) });
        }
      })}
    >
      <p>Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên tất cả thiết bị.</p>
      {fields.map(([name, label]) => (
        <AuthField
          key={name}
          id={name}
          label={label}
          error={errors[name]?.message}
          hint={name === "newPassword" ? "Tối thiểu 8 ký tự." : undefined}
        >
          <Controller
            name={name}
            control={control}
            render={({ field }) => (
              <Input.Password
                {...field}
                id={name}
                size="large"
                disabled={isSubmitting}
                autoComplete={
                  name === "currentPassword"
                    ? "current-password"
                    : "new-password"
                }
                aria-invalid={!!errors[name]}
                aria-describedby={
                  errors[name] || name === "newPassword"
                    ? name + "-help"
                    : undefined
                }
                status={errors[name] ? "error" : undefined}
              />
            )}
          />
        </AuthField>
      ))}
      {errors.root && (
        <Alert type="error" showIcon title={errors.root.message} />
      )}
      <Button
        htmlType="submit"
        type="primary"
        size="large"
        loading={isSubmitting}
      >
        Cập nhật mật khẩu
      </Button>
    </form>
  );
}
