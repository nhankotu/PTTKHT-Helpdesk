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
