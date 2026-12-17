import { useMemo } from "react";
import { Alert, App, Button, Skeleton, Space } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, apiErrorMessage } from "../../shared/api/client";
import type { components } from "../../shared/api/generated/schema";
import { useAuth } from "../auth/hooks/useAuth";
import { createCatalog, type Product } from "./catalog";
import type { Cart } from "./cartStorage";

const optionalNumber = z
  .number()
  .nullish()
  .transform((value) => value ?? undefined);
const slug = z.string().regex(/^[a-zA-Z0-9-]{1,100}$/);
const productSchema = z.object({
  id: slug,
  name: z.string(),
  group: z.string(),
  price: z.number().int().nonnegative(),
  originalPrice: optionalNumber,
  brand: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined),
  image: z.string(),
  fallbackImage: z.string(),
  summary: z.string(),
  description: z.string(),
  specs: z.array(z.tuple([z.string(), z.string()])),
  box: z.string(),
  rating: optionalNumber,
  reviewCount: optionalNumber,
});
const cartSchema = z.object({
  version: z.number().int().nonnegative(),
  items: z.record(slug, z.number().int().min(1).max(99)),
});
type Snapshot = components["schemas"]["Cart"];
const emptyProducts: Product[] = [];
const emptyCart: Cart = {};

export function useStore(showGuestCart = false) {
  const { user, restoring, restoreError, retryRestore, logout } = useAuth();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const catalog = useQuery({
    queryKey: ["store", "products"],
    queryFn: async ({ signal }) =>
      z
        .array(productSchema)
        .parse((await api.get("/products", { signal })).data),
    staleTime: 60_000,
  });
  const products = catalog.data ?? emptyProducts;
  const data = useMemo(() => createCatalog(products), [products]);
  const userId = user?.id;
  const key = ["store", "cart", userId ?? "guest"] as const;
  const enabled = !restoring && !restoreError && !!catalog.data;
  const guestKey = ["store", "cart", "guest"] as const;
  const guest = useQuery({
    queryKey: guestKey,
    enabled: enabled && (!userId || showGuestCart),
    queryFn: async ({ signal }) =>
      cartSchema.parse(
        (await api.get("/guest/cart", { signal, withCredentials: true })).data,
      ),
    refetchOnWindowFocus: true,
    gcTime: 0,
  });
  const account = useQuery({
    queryKey: ["store", "cart", userId],
    enabled: enabled && !!userId,
    queryFn: async ({ signal }) =>
      cartSchema.parse((await api.get("/customer/cart", { signal })).data),
    refetchOnWindowFocus: true,
    gcTime: 0,
  });
  const cartQuery = userId ? account : guest;
  const write = useMutation({
    mutationKey: key,
    mutationFn: async (
      payload: Snapshot | { version: number; guestVersion: number },
    ) => {
      const response =
        "guestVersion" in payload
          ? await api.post("/customer/cart/merge", payload, {
              withCredentials: true,
            })
          : await api.put(userId ? "/customer/cart" : "/guest/cart", payload, {
              withCredentials: !userId,
            });
      return cartSchema.parse(response.data);
    },
  });
  const snapshot = cartQuery.data;
  async function submit(items: Cart | null) {
    if (!snapshot || restoring || restoreError || cartQuery.isError)
      return false;
    if (cache.isMutating({ mutationKey: key })) {
      message.info("Đang cập nhật giỏ hàng. Vui lòng đợi.");
      return false;
    }
    try {
      const source = guest.data;
      if (items === null && (!userId || !source)) return false;
      const result = await write.mutateAsync(
        items === null
          ? { version: snapshot.version, guestVersion: source!.version }
          : { version: snapshot.version, items },
      );
      if (items === null) await cache.invalidateQueries({ queryKey: guestKey });
      if (!cache.getQueryState(key)) return false;
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData(key, result);
      return true;
    } catch (error) {
      if (items === null) void cache.invalidateQueries({ queryKey: guestKey });
      message.error(apiErrorMessage(error));
      void cache.invalidateQueries({ queryKey: key });
      return false;
    }
  }

  const problem = catalog.error ?? cartQuery.error;
  const retry = () => {
    if (catalog.error) void catalog.refetch();
    else void cartQuery.refetch();
  };
  const status = restoreError ? (
    <Alert
      type="warning"
      showIcon
      title="Chưa thể khôi phục phiên đăng nhập"
      description={apiErrorMessage(restoreError)}
      action={
        <Space>
          <Button onClick={retryRestore}>Thử lại</Button>
          <Button onClick={() => void logout()}>Xóa phiên</Button>
        </Space>
      }
    />
  ) : problem ? (
    <Alert
      type="error"
      showIcon
      title="Không tải được dữ liệu cửa hàng"
      description={apiErrorMessage(problem)}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  ) : restoring || !catalog.data || !snapshot ? (
    <Skeleton active title paragraph={{ rows: 5 }} />
  ) : !products.length ? (
    <Alert type="info" title="Cửa hàng chưa có sản phẩm" />
  ) : null;
  return {
    ...data,
    cart: snapshot?.items ?? emptyCart,
    guestCart: guest.data?.items ?? emptyCart,
    mergeGuest: () => submit(null),
    save: (items: Cart) => submit(items),
    status,
    saving: write.isPending,
  };
}
