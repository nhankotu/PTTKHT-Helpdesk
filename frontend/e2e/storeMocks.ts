import type { Page } from "@playwright/test";

export async function mockGuestCart(page: Page, initial: Record<string, number> = {}) {
  let cart = { version: 0, items: initial };
  await page.route("**/api/v1/guest/cart", route => {
    const request = route.request();
    if (request.method() === "PUT") {
      const body = request.postDataJSON();
      if (body.version !== cart.version) return route.fulfill({status:409});
      cart = {version:cart.version + 1, items:body.items};
    }
    return route.fulfill({json:cart});
  });
  await page.route("**/api/v1/products/*/comments", route => route.fulfill({json: []}));
}
