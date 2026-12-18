import { useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Alert, Button, Input, Skeleton } from "antd";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { UserProfile } from "../auth/api/auth.api";
import { AuthField } from "../auth/components/AuthField";
import { api, apiErrorMessage } from "../../shared/api/client";
import type { components } from "../../shared/api/generated/schema";
import { FormActions } from "./FormActions";

type Address = components["schemas"]["ShippingAddress"];
const required = (limit: number) =>
  z
    .string()
    .trim()
    .min(1, "Vui lòng điền thông tin này.")
    .max(limit, "Tối đa " + limit + " ký tự.");
const schema = z.object({
  recipient: required(150),
  phone: required(30).regex(
    /^[+]?[0-9](?:[ .()-]*[0-9]){8,14}$/,
    "Nhập số điện thoại từ 9 đến 15 chữ số.",
  ),
  province: required(100),
  ward: required(100),
  street: required(255),
});
const fields = [
  ["recipient", "Họ tên người nhận", "shipping name", "Nguyễn Văn An"],
  ["phone", "Số điện thoại", "shipping tel", "0901 234 567"],
  ["province", "Tỉnh / Thành phố", "shipping address-level1", "Hà Nội"],
  ["ward", "Phường / Xã", "shipping address-level2", "Bạch Mai"],
  [
    "street",
    "Địa chỉ cụ thể",
    "shipping street-address",
    "Số nhà, tên đường, tòa nhà, số căn hộ",
  ],
] as const;
const addressKey = (id?: number) => ["shipping-address", id] as const;
export function ShippingForm({
  user,
  onCancel,
}: {
  user: UserProfile;
  onCancel: () => void;
}) {
  const query = useQuery({
    queryKey: addressKey(user.id),
    queryFn: async ({ signal }) => {
      const res = await api.get<Address>("/customer/shipping-address", {
        signal,
      });
      return res.status === 204 ? null : res.data;
    },
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  if (query.isPending) return <Skeleton active />;
  if (query.isError)
    return (
      <Alert
        type="error"
        title={apiErrorMessage(query.error)}
        action={<Button onClick={() => void query.refetch()}>Thử lại</Button>}
      />
    );
  return <AddressEditor user={user} initial={query.data} onCancel={onCancel} />;
}

function AddressEditor({
  initial,
  user,
  onCancel,
}: {
  initial: Address | null;
  user: UserProfile;
  onCancel: () => void;
}) {
  const { message } = App.useApp();
  const client = useQueryClient();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Address>({
    resolver: zodResolver(schema),
    defaultValues: initial ?? {
      recipient: user.fullName ?? "",
      phone: user.phone ?? "",
      province: "",
      ward: "",
      street: "",
    },
  });
  return (
    <form
      className="account-edit"
      onSubmit={handleSubmit(async (values) => {
        try {
          await api.put("/customer/shipping-address", values);
          await client.invalidateQueries({
            queryKey: addressKey(user.id),
            refetchType: "none",
          });
          void message.success("Đã lưu thông tin nhận hàng.");
          onCancel();
        } catch (error) {
          setError("root", { message: apiErrorMessage(error) });
        }
      })}
    >
      <p>Địa chỉ nhận hàng mặc định</p>
      <div className="shipping-fields">
        {fields.map(([name, label, autocomplete, placeholder]) => (
          <AuthField
            key={name}
            id={"ship-" + name}
            label={label}
            error={errors[name]?.message}
          >
            <Controller
              name={name}
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  id={"ship-" + name}
                  autoComplete={autocomplete}
                  type={name === "phone" ? "tel" : "text"}
                  placeholder={placeholder}
                  disabled={isSubmitting}
                  status={errors[name] ? "error" : undefined}
                  aria-invalid={!!errors[name]}
                  aria-describedby={
                    errors[name] ? "ship-" + name + "-help" : undefined
                  }
                />
              )}
            />
          </AuthField>
        ))}
      </div>
      {errors.root && (
        <Alert type="error" showIcon title={errors.root.message} />
      )}
      <FormActions pending={isSubmitting} onCancel={onCancel} />
    </form>
  );
}
