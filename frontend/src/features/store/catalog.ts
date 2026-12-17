export interface Product {
  id: string;
  name: string;
  group: string;
  price: number;
  originalPrice?: number;
  brand?: string;
  image: string;
  fallbackImage: string;
  summary: string;
  description: string;
  specs: readonly (readonly [string, string])[];
  box: string;
  rating?: number;
  reviewCount?: number;
}

export const SEED_PHOTO_IDS = new Set([
  "headphones",
  "laptop",
  "phone",
  "watch",
]);

const PREFERRED_GROUP_ORDER = [
  "Điện thoại",
  "Laptop",
  "Máy tính bảng",
  "PC",
  "Màn hình",
  "Đồng hồ",
  "Camera",
  "Âm thanh",
];

export function createCatalog(products: Product[]) {
  const presentGroups = Array.from(new Set(products.map((p) => p.group))).sort(
    (a, b) => {
      const ia = PREFERRED_GROUP_ORDER.indexOf(a);
      const ib = PREFERRED_GROUP_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b, "vi");
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    },
  );

  const productCategories: string[] = ["Tất cả", ...presentGroups];

  function findProductById(id?: string): Product | undefined {
    if (!id) return undefined;
    return products.find((item) => item.id === id);
  }

  const HERO_SLIDE_IDS = [
    "iphone-18-pro",
    "dien-thoai-samsung-galaxy-s26-ultra",
    "laptop-lenovo-loq-15irh11e-83y9003vvn",
    "ipad-a16-11-inch",
  ];

  function getHeroSlides(): Product[] {
    const picked = HERO_SLIDE_IDS.map((id) => findProductById(id)).filter(
      (item): item is Product => Boolean(item),
    );
    const pickedIds = new Set(picked.map((p) => p.id));
    for (const item of products) {
      if (picked.length >= 4) break;
      if (!SEED_PHOTO_IDS.has(item.id) && !pickedIds.has(item.id)) {
        picked.push(item);
        pickedIds.add(item.id);
      }
    }
    return picked.length ? picked.slice(0, 4) : products.slice(0, 4);
  }

  const HERO_PROMO_IDS = [
    "dong-ho-thong-minh-huawei-watch-gt-runner-2",
    "man-hinh-aoc-gaming-24g50z2-24-inch",
  ];

  function getHeroPromos(): Product[] {
    const picked = HERO_PROMO_IDS.map((id) => findProductById(id)).filter(
      (item): item is Product => Boolean(item),
    );
    const pickedIds = new Set(picked.map((p) => p.id));
    for (const item of products) {
      if (picked.length >= 2) break;
      if (
        !SEED_PHOTO_IDS.has(item.id) &&
        !pickedIds.has(item.id) &&
        discountPercent(item.price, item.originalPrice)
      ) {
        picked.push(item);
        pickedIds.add(item.id);
      }
    }
    return picked.slice(0, 2);
  }

  function getHotDeals(limit = 5): Product[] {
    const sortedByDiscount = products
      .map((item) => ({
        item,
        pct: discountPercent(item.price, item.originalPrice) ?? 0,
      }))
      .filter((entry) => entry.pct >= 5)
      .sort((a, b) => b.pct - a.pct);

    const result: Product[] = [];
    const usedIds = new Set<string>();
    const usedGroups = new Set<string>();

    for (const { item } of sortedByDiscount) {
      if (result.length >= limit) break;
      if (!usedGroups.has(item.group)) {
        result.push(item);
        usedIds.add(item.id);
        usedGroups.add(item.group);
      }
    }

    for (const { item } of sortedByDiscount) {
      if (result.length >= limit) break;
      if (!usedIds.has(item.id)) {
        result.push(item);
        usedIds.add(item.id);
      }
    }

    return result;
  }

  const FLAGSHIP_PAGE1_IDS = [
    "iphone-18-pro",
    "dien-thoai-samsung-galaxy-s26-ultra",
    "iphone-17-pro-max",
    "laptop-lenovo-loq-15irh11e-83y9003vvn",
    "ipad-a16-11-inch",
    "dien-thoai-samsung-galaxy-z-fold-8",
    "iphone-air-256gb",
    "dong-ho-thong-minh-huawei-watch-gt-runner-2",
    "man-hinh-aoc-gaming-24g50z2-24-inch",
    "dien-thoai-oppo-find-x10",
    "laptop-lenovo-ideapad-slim-3-14ahp10-83k9004rvn",
    "man-hinh-msi-g275-e14-27-inch",
  ];

  function getDefaultStoreProducts(): Product[] {
    const topStudio = FLAGSHIP_PAGE1_IDS.map((id) =>
      findProductById(id),
    ).filter((item): item is Product => Boolean(item));
    const topIds = new Set(topStudio.map((p) => p.id));
    const seedTail = products.filter(
      (p) => SEED_PHOTO_IDS.has(p.id) && !topIds.has(p.id),
    );
    const placedIds = new Set([...topIds, ...seedTail.map((p) => p.id)]);
    const rest = products.filter((p) => !placedIds.has(p.id));
    return [...topStudio, ...seedTail, ...rest];
  }

  function getRelatedProducts(product: Product, limit = 4): Product[] {
    const sameGroup = products.filter(
      (item) => item.id !== product.id && item.group === product.group,
    );
    if (sameGroup.length >= limit) {
      return sameGroup.slice(0, limit);
    }
    const others = products.filter(
      (item) => item.id !== product.id && item.group !== product.group,
    );
    return [...sameGroup, ...others].slice(0, limit);
  }

  return {
    products,
    productCategories,
    findProductById,
    getHeroSlides,
    getHeroPromos,
    getHotDeals,
    getDefaultStoreProducts,
    getRelatedProducts,
  };
}
export function extractSpecChips(product: Product): string[] {
  const parts = product.summary
    .split("·")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part.length <= 28);
  if (parts.length > 0) {
    return parts.slice(0, 2);
  }
  return product.specs
    .slice(0, 2)
    .map(([, val]) => val.trim())
    .filter((val) => val.length > 0 && val.length <= 28);
}

export function discountPercent(
  currentPrice: number,
  originalPrice?: number,
): number | null {
  if (!originalPrice || originalPrice <= currentPrice || originalPrice <= 0) {
    return null;
  }
  const pct = Math.round(
    ((originalPrice - currentPrice) * 100) / originalPrice,
  );
  return pct >= 1 ? pct : null;
}

export const price = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    value,
  );

export const normalize = (value: string) =>
  value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
