import crawledData from "./data/crawled-catalog.json";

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

const featuredProducts: Product[] = [
  {
    id: "headphones",
    summary: "Củ loa 40 mm · Jack 3,5 mm",
    image: "/store/headphones.jpg",
    fallbackImage: "/store/headphones.jpg",
    specs: [
      ["Kiểu đeo", "Chụp tai kín"],
      ["Đường kính củ loa", "40 mm"],
      ["Kết nối", "Dây cắm 3,5 mm"],
      ["Chiều dài dây", "1,2 m"],
      ["Khối lượng", "220 g"],
    ],
    box: "Tai nghe, túi đựng và hướng dẫn sử dụng",
    group: "Âm thanh",
    name: "Tai nghe Studio One",
    price: 1490000,
    description:
      "Tai nghe chụp tai với đệm mềm và dây kết nối, dành cho góc nghe nhạc cá nhân.",
  },
  {
    id: "laptop",
    summary: "Màn hình 13,3″ · SSD 512 GB",
    image: "/store/laptop.jpg",
    fallbackImage: "/store/laptop.jpg",
    specs: [
      ["Màn hình", "IPS 13,3 inch, 1920 × 1080"],
      ["Bộ nhớ RAM", "16 GB"],
      ["Ổ lưu trữ", "SSD 512 GB"],
      ["Cổng kết nối", "2 USB-C, 1 jack 3,5 mm"],
      ["Khối lượng", "1,24 kg"],
    ],
    box: "Laptop, bộ sạc USB-C và cáp sạc",
    group: "Laptop",
    name: "Laptop Air 13",
    price: 16990000,
    description:
      "Laptop nhỏ gọn cho những ngày làm việc ở văn phòng hoặc mang theo đến lớp.",
  },
  {
    id: "phone",
    summary: "OLED 6,1″ · Bộ nhớ 128 GB",
    image: "/store/phone.jpg",
    fallbackImage: "/store/phone.jpg",
    specs: [
      ["Màn hình", "OLED 6,1 inch, 90 Hz"],
      ["Bộ nhớ RAM", "8 GB"],
      ["Dung lượng lưu trữ", "128 GB"],
      ["Camera chính", "50 MP"],
      ["Pin và sạc", "4.500 mAh, USB-C 25 W"],
    ],
    box: "Điện thoại, cáp USB-C và que lấy SIM",
    group: "Điện thoại",
    name: "Điện thoại Pocket S",
    price: 7990000,
    description:
      "Điện thoại thông minh cho nhu cầu liên lạc, chụp ảnh và giải trí hằng ngày.",
  },
  {
    id: "watch",
    summary: "Mặt 40 mm · Máy quartz",
    image: "/store/watch.jpg",
    fallbackImage: "/store/watch.jpg",
    specs: [
      ["Đường kính mặt", "40 mm"],
      ["Bộ máy", "Quartz chạy pin"],
      ["Chất liệu vỏ", "Thép không gỉ"],
      ["Mặt kính", "Kính khoáng"],
      ["Chiều rộng dây", "20 mm"],
    ],
    box: "Đồng hồ, hộp đựng và hướng dẫn chỉnh giờ",
    group: "Đồng hồ",
    name: "Đồng hồ đeo tay Classic",
    price: 2490000,
    description:
      "Đồng hồ đeo tay với mặt số tối giản, dễ phối cùng trang phục hằng ngày.",
  },
];

export const products: Product[] = [
  ...featuredProducts,
  ...(crawledData as unknown as Product[]),
];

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

export const productCategories: string[] = ["Tất cả", ...presentGroups];

export function findProductById(id?: string): Product | undefined {
  if (!id) return undefined;
  return products.find((item) => item.id === id);
}

const HERO_SLIDE_IDS = [
  "iphone-18-pro",
  "dien-thoai-samsung-galaxy-s26-ultra",
  "laptop-lenovo-loq-15irh11e-83y9003vvn",
  "ipad-a16-11-inch",
];

export function getHeroSlides(): Product[] {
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
  return picked.slice(0, 4);
}

const HERO_PROMO_IDS = [
  "dong-ho-thong-minh-huawei-watch-gt-runner-2",
  "man-hinh-aoc-gaming-24g50z2-24-inch",
];

export function getHeroPromos(): Product[] {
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

export function getHotDeals(limit = 5): Product[] {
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

export function getDefaultStoreProducts(): Product[] {
  const topStudio = FLAGSHIP_PAGE1_IDS.map((id) => findProductById(id)).filter(
    (item): item is Product => Boolean(item),
  );
  const topIds = new Set(topStudio.map((p) => p.id));
  const seedTail = featuredProducts.filter((p) => !topIds.has(p.id));
  const placedIds = new Set([...topIds, ...seedTail.map((p) => p.id)]);
  const rest = products.filter((p) => !placedIds.has(p.id));
  return [...topStudio, ...seedTail, ...rest];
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

export function getRelatedProducts(product: Product, limit = 4): Product[] {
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

export function discountPercent(
  currentPrice: number,
  originalPrice?: number,
): number | null {
  if (!originalPrice || originalPrice <= currentPrice || originalPrice <= 0) {
    return null;
  }
  const pct = Math.round(((originalPrice - currentPrice) * 100) / originalPrice);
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
