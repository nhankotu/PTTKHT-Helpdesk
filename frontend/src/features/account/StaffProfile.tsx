import { useState } from "react";
import { App, Button, Form, Input } from "antd";
import { EditOutlined } from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi, type UserProfile } from "../auth/api/auth.api";
import { apiErrorMessage } from "../../shared/api/client";
import { useAuth } from "../auth/hooks/useAuth";
const roles: Record<string, string> = {
  AGENT: "Nhân viên hỗ trợ",
  DEPARTMENT_SUPERVISOR: "Trưởng phòng",
  SUPERVISOR: "Quản lý",
};
export function StaffProfile({ onCancel }: { onCancel: () => void }) {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="staff-profile">
      <section>
        <h2>{user.fullName}</h2>
        <dl className="account-details">
          <dt>Mã người dùng</dt>
          <dd>#{user.id}</dd>
          <dt>Email đăng nhập</dt>
          <dd>{user.email}</dd>
          <dt>Số điện thoại</dt>
          <dd>
            {user.roles?.includes("AGENT") ? (
              <PhoneEditor phone={user.phone} />
            ) : (
              user.phone || "Chưa cập nhật"
            )}
          </dd>
        </dl>
      </section>
      <section>
        <h2>Phân công hỗ trợ</h2>
        <dl className="account-details">
          <dt>Vai trò</dt>
          <dd>
            {user.roles
              ?.filter((r) => roles[r])
              .map((r) => roles[r])
              .join(", ")}
          </dd>
          <dt>Mã nhóm</dt>
          <dd>
            {user.teamIds?.map((id) => "#" + id).join(", ") ||
              "Chưa thuộc nhóm nào"}
          </dd>
        </dl>
      </section>
      {!user.roles?.includes("AGENT") && (
        <button className="button-link small" type="button" onClick={onCancel}>
          Đóng
        </button>
      )}
    </div>
  );
}

function PhoneEditor({ phone }: { phone?: string | null }) {
  const [editing, setEditing] = useState(false);
  const { message } = App.useApp();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: authApi.updatePhone,
    onSuccess: (profile) => {
      client.setQueryData<UserProfile>(["auth", "me"], (current) =>
        current?.id === profile.id ? profile : current,
      );
      setEditing(false);
      message.success("Đã cập nhật số điện thoại");
    },
    onError: (error) => message.error(apiErrorMessage(error)),
  });

  if (!editing)
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        {phone || "Chưa cập nhật"}
        <Button
          type="link"
          aria-label="Sửa số điện thoại"
          icon={<EditOutlined />}
          onClick={() => setEditing(true)}
        />
      </span>
    );
  return (
    <Form
      initialValues={{ phone }}
      onFinish={({ phone }) => save.mutate(phone.trim())}
    >
      <Form.Item
        name="phone"
        className="mb-2!"
        rules={[
          {
            required: true,
            pattern: /^[+]?[0-9](?:[ .()-]*[0-9]){8,14}$/,
            transform: (value) => value?.trim(),
            message: "Nhập từ 9 đến 15 chữ số",
          },
        ]}
      >
        <Input
          autoFocus
          type="tel"
          autoComplete="tel"
          maxLength={30}
          aria-label="Số điện thoại"
          disabled={save.isPending}
        />
      </Form.Item>
      <div className="flex flex-wrap gap-2">
        <Button htmlType="submit" type="primary" loading={save.isPending}>
          Lưu
        </Button>
        <Button disabled={save.isPending} onClick={() => setEditing(false)}>
          Hủy
        </Button>
      </div>
    </Form>
  );
}
