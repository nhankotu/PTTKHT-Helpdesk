import { products, type Product } from "./catalog";

export const CART_STORAGE_KEY = "tanso.store.cart";
export const CART_CHANGE_EVENT = "cellphonehust:cart-change";

export type Cart = Record<string, number>;

export function loadCart(catalog: readonly Product[] = products): Cart {
  try {
    const raw = JSON.parse(
      localStorage.getItem(CART_STORAGE_KEY) || "{}",
    ) as unknown;
    if (!raw || typeof raw !== "object") return {};
    const record = raw as Record<string, unknown>;
    return Object.fromEntries(
      catalog
        .filter((p) => {
          const val = record[p.id];
          return (
            typeof val === "number" &&
            Number.isSafeInteger(val) &&
            val > 0 &&
            val <= 99
          );
        })
        .map((p) => [p.id, record[p.id] as number]),
    );
  } catch {
    return {};
  }
}

export function saveCart(cart: Cart): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    /* Ignore storage quota errors cleanly */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_CHANGE_EVENT));
  }
}

export function subscribeCart(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === CART_STORAGE_KEY) callback();
  };
  window.addEventListener(CART_CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CART_CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function summarizeCart(
  cart: Cart,
  catalog: readonly Product[] = products,
) {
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
