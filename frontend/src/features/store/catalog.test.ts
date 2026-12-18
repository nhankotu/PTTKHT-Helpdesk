import { describe, expect, it } from "vitest";
import { createCatalog, discountPercent, extractSpecChips } from "./catalog";
import { products } from "./catalog.fixture";
const {
  productCategories,
  findProductById,
  getHeroSlides,
  getHeroPromos,
  getHotDeals,
  getDefaultStoreProducts,
  getRelatedProducts,
} = createCatalog(products);

describe("store catalog integrity", () => {
  it("loads all 120 products with unique IDs and preserved featured slugs", () => {
    expect(products.length).toBe(120);
    const ids = new Set(products.map((p) => p.id));
    expect(ids.size).toBe(products.length);

    for (const seedId of ["headphones", "laptop", "phone", "watch"]) {
      expect(findProductById(seedId)).toBeDefined();
    }
  });

  it("sanitizes product text fields and provides valid prices, images, and specs", () => {
    const htmlTagPattern = /<[a-z/][^>]*>/i;
    const entityPattern = /&[a-z0-9#]+;/i;

    for (const item of products) {
      expect(item.name.trim().length).toBeGreaterThan(0);
      expect(item.group.trim().length).toBeGreaterThan(0);
      expect(item.price).toBeGreaterThan(0);
      expect(item.image.length).toBeGreaterThan(0);
      expect(item.fallbackImage.startsWith("/store/")).toBe(true);
      expect(item.specs.length).toBeGreaterThanOrEqual(2);

      const combinedText = [
        item.name,
        item.summary,
        item.description,
        item.box,
        ...item.specs.flat(),
      ].join(" ");
      expect(combinedText).not.toMatch(htmlTagPattern);
      expect(combinedText).not.toMatch(entityPattern);
    }
  });

  it("builds deduplicated category pills and bounded related items", () => {
    expect(productCategories[0]).toBe("Tất cả");
    expect(new Set(productCategories).size).toBe(productCategories.length);

    const related = getRelatedProducts(products[0], 4);
    expect(related.length).toBe(4);
    expect(related.some((item) => item.id === products[0].id)).toBe(false);
    expect(new Set(related.map((item) => item.id)).size).toBe(4);

    expect(discountPercent(1000000, 1250000)).toBe(20);
    expect(discountPercent(1000000, 1000000)).toBeNull();
  });

  it("curates flagship studio storefront shelves while keeping 120 unique products and featured items on page 1", () => {
    const curated = getDefaultStoreProducts();
    expect(curated.length).toBe(120);
    expect(new Set(curated.map((p) => p.id)).size).toBe(120);
    expect(curated[0]?.id).toBe("iphone-18-pro");

    const page1Ids = new Set(curated.slice(0, 16).map((p) => p.id));
    for (const seedId of ["headphones", "laptop", "phone", "watch"]) {
      expect(page1Ids.has(seedId)).toBe(true);
    }

    const slides = getHeroSlides();
    expect(slides.length).toBe(4);
    expect(getHeroPromos().length).toBe(2);

    const deals = getHotDeals(5);
    expect(deals.length).toBe(5);
    expect(
      deals.every((d) => (discountPercent(d.price, d.originalPrice) ?? 0) >= 5),
    ).toBe(true);
    expect(new Set(deals.map((d) => d.group)).size).toBeGreaterThanOrEqual(4);
    expect(extractSpecChips(curated[0]!).length).toBeGreaterThanOrEqual(1);
  });
});
