import type { Product } from "./catalog";
export type Cart = Record<string, number>;

export function summarizeCart(cart: Cart, catalog: readonly Product[]) {
  const items = catalog
    .filter((p) => (cart[p.id] ?? 0) > 0)
    .map((product) => ({ product, quantity: cart[product.id] }));
  const totalCount = items.reduce((sum, line) => sum + line.quantity, 0);
  const totalPrice = items.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0,
  );
  return { items, totalCount, totalPrice };
}
