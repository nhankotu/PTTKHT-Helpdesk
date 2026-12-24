import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Select } from "antd";
import {
  AimOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  GiftOutlined,
  LeftOutlined,
  MobileOutlined,
  PhoneOutlined,
  PlusOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { price } from "../catalog";
import {
  createImageFallback,
  type AccessoryItem,
  type BranchItem,
  type BundleItem,
  type ColorOption,
  type VariantOption,
  type WarrantyItem,
} from "../types/product-detail.types";

type ProductPurchaseSidebarProps = {
  productName: string;
  fallbackImage: string;
  activeImage: string;
  activePrice: number;
  activeOriginalPrice?: number;
  monthlyInstallment: number;
  pct: number | null;
  tradeInPrice: number;
  tradeInBonus: number;
  promotions: string[];
  variants: VariantOption[];
  activeVariantId?: string;
  onSelectVariant: (id: string) => void;
  colors: ColorOption[];
  activeColorId?: string;
  onSelectColor: (id: string) => void;
  selectedCity: string;
  selectedDistrict: string;
  onChangeCity: (city: string) => void;
  onChangeDistrict: (district: string) => void;
  branches: BranchItem[];
  addOns: BundleItem[];
  accessories: AccessoryItem[];
  addedAccessories: string[];
  onToggleAccessory: (id: string) => void;
  warranties: WarrantyItem[];
  selectedWarrantyIds: string[];
  onToggleWarranty: (id: string) => void;
  atLimit: boolean;
  cartPath: string;
  supportPath: string;
  storeRoot: string;
  onAdd: () => void;
};

const PAYMENT_OFFERS = [
  {
    id: "hsbc",
    brand: "HSBC",
    title: "Hoàn tiền đến 2 triệu khi mở thẻ tín dụng HSBC",
    status: "Đang diễn ra",
  },
  {
    id: "momo",
    brand: "mo mo",
    title: "Giảm 2% tối đa 200K khi thanh toán qua MOMO",
    status: "Kết thúc sau 11 ngày",
  },
  {
    id: "tcb",
    brand: "TECHCOMBANK",
    title: "Giảm ngay 500K khi trả góp qua thẻ tín dụng",
    status: "Kết thúc sau 11 ngày",
  },
  {
    id: "vpbank",
    brand: "VPBank",
    title: "Giảm đến 600K khi mở thẻ đồng thương hiệu",
    status: "Đang diễn ra",
  },
  {
    id: "vnpay",
    brand: "VNPAY",
    title: "Giảm đến 350.000đ cho đơn từ 5 triệu đồng",
    status: "Kết thúc sau 11 ngày",
  },
  {
    id: "tpb",
    brand: "TPBank",
    title: "Giảm đến 500K khi mở thẻ TPBank EVO",
    status: "Kết thúc sau 11 ngày",
  },
];

function chunkItems<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages.length ? pages : [[]];
}

const CITY_DISTRICTS: Record<string, string[]> = {
  "Hồ Chí Minh": [
    "Quận 1",
    "Quận 3",
    "Quận 4",
    "Quận 5",
    "Quận 6",
    "Quận 7",
    "Quận 8",
    "Quận 10",
    "Quận 11",
    "Quận 12",
    "Bình Thạnh",
    "Gò Vấp",
    "Phú Nhuận",
    "Tân Bình",
    "Tân Phú",
    "Thủ Đức",
    "Bình Chánh",
    "Cần Giờ",
    "Củ Chi",
    "Hóc Môn",
    "Nhà Bè",
  ],
  "Hà Nội": [
    "Ba Đình",
    "Hoàn Kiếm",
    "Đống Đa",
    "Cầu Giấy",
    "Hai Bà Trưng",
    "Hoàng Mai",
    "Thanh Xuân",
    "Tây Hồ",
    "Long Biên",
    "Hà Đông",
    "Nam Từ Liêm",
    "Bắc Từ Liêm",
    "Ba Vì",
    "Chương Mỹ",
    "Đan Phượng",
    "Đông Anh",
    "Gia Lâm",
    "Hoài Đức",
    "Mê Linh",
    "Mỹ Đức",
    "Phú Xuyên",
    "Phúc Thọ",
    "Quốc Oai",
    "Sóc Sơn",
    "Thạch Thất",
    "Thanh Oai",
    "Thanh Trì",
    "Thường Tín",
    "Ứng Hòa",
  ],
  "Đà Nẵng": [
    "Hải Châu",
    "Thanh Khê",
    "Sơn Trà",
    "Ngũ Hành Sơn",
    "Liên Chiểu",
    "Cẩm Lệ",
    "Hòa Vang",
    "Hoàng Sa",
  ],
  "Hải Phòng": [
    "Hồng Bàng",
    "Ngô Quyền",
    "Lê Chân",
    "Hải An",
    "Kiến An",
    "Đồ Sơn",
    "Dương Kinh",
    "An Dương",
    "An Lão",
    "Bạch Long Vĩ",
    "Cát Hải",
    "Kiến Thụy",
    "Thủy Nguyên",
    "Tiên Lãng",
    "Vĩnh Bảo",
  ],
  "Cần Thơ": [
    "Ninh Kiều",
    "Bình Thủy",
    "Cái Răng",
    "Ô Môn",
    "Thốt Nốt",
    "Cờ Đỏ",
    "Phong Điền",
    "Thới Lai",
    "Vĩnh Thạnh",
  ],
  "Bình Dương": [
    "Thủ Dầu Một",
    "Dĩ An",
    "Thuận An",
    "Bến Cát",
    "Tân Uyên",
    "Bắc Tân Uyên",
    "Bàu Bàng",
    "Dầu Tiếng",
    "Phú Giáo",
  ],
  "Đồng Nai": [
    "Biên Hòa",
    "Long Khánh",
    "Cẩm Mỹ",
    "Định Quán",
    "Long Thành",
    "Nhơn Trạch",
    "Tân Phú",
    "Thống Nhất",
    "Trảng Bom",
    "Vĩnh Cửu",
    "Xuân Lộc",
  ],
  "Khánh Hòa": [
    "Nha Trang",
    "Cam Ranh",
    "Ninh Hòa",
    "Cam Lâm",
    "Diên Khánh",
    "Khánh Sơn",
    "Khánh Vĩnh",
    "Trường Sa",
    "Vạn Ninh",
  ],
};

export function ProductPurchaseSidebar({
  productName,
  fallbackImage,
  activeImage,
  activePrice,
  activeOriginalPrice,
  monthlyInstallment,
  tradeInPrice,
  tradeInBonus,
  promotions,
  variants,
  activeVariantId,
  onSelectVariant,
  colors,
  activeColorId,
  onSelectColor,
  selectedCity,
  selectedDistrict,
  onChangeCity,
  onChangeDistrict,
  branches,
  addOns,
  accessories,
  addedAccessories,
  onToggleAccessory,
  warranties,
  selectedWarrantyIds,
  onToggleWarranty,
  atLimit,
  cartPath,
  supportPath,
  storeRoot,
  onAdd,
}: ProductPurchaseSidebarProps) {
  const onError = createImageFallback(fallbackImage);

  const paymentRef = useRef<HTMLDivElement | null>(null);
  const [paymentProgress, setPaymentProgress] = useState(0);
  const [paymentPage, setPaymentPage] = useState(0);

  const addonPages = chunkItems(addOns, 4);
  const [addonPage, setAddonPage] = useState(0);

  const accPages = chunkItems(accessories, 4);
  const [accPage, setAccPage] = useState(0);

  const warrantyPages = chunkItems(warranties, 6);
  const [warrantyPage, setWarrantyPage] = useState(0);

  const paymentDotCount = PAYMENT_OFFERS.length;

  useEffect(() => {
    const el = paymentRef.current;
    if (!el) return;
    const syncScroll = () => {
      const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
      const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
      setPaymentProgress(ratio);
      setPaymentPage(
        Math.min(
          paymentDotCount - 1,
          Math.round(ratio * (paymentDotCount - 1)),
        ),
      );
    };
    syncScroll();
    el.addEventListener("scroll", syncScroll, { passive: true });
    return () => el.removeEventListener("scroll", syncScroll);
  }, [paymentDotCount]);

  const scrollPaymentByRatio = (ratio: number) => {
    const el = paymentRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollTo({ left: maxScroll * ratio, behavior: "smooth" });
  };

  const stepPayment = (dir: -1 | 1) => {
    const el = paymentRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: "smooth" });
  };

  const cityOptions = Object.keys(CITY_DISTRICTS).map((city) => ({
    label: city,
    value: city,
  }));

  const districtOptions = useMemo(() => {
    const districts = CITY_DISTRICTS[selectedCity] ?? [];
    return districts.map((district) => ({
      label: district,
      value: district,
    }));
  }, [selectedCity]);

  return (
    <aside className="flex flex-col gap-4 text-slate-900">
      <div className="overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-b from-blue-50/70 to-white shadow-xs">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3.5">
          <div className="flex flex-col items-center text-center">
            <strong className="tabular-nums-ui text-2xl font-extrabold tracking-tight text-slate-950">
              {price(activePrice)}
            </strong>
            {activeOriginalPrice && activeOriginalPrice > activePrice && (
              <del className="tabular-nums-ui text-xs text-slate-400">
                {price(activeOriginalPrice)}
              </del>
            )}
          </div>
          <div className="flex h-10 items-center border-x border-slate-200 px-3 text-xs font-medium text-slate-500">
            Hoặc
          </div>
          <div className="flex flex-col items-center text-center">
            <strong className="tabular-nums-ui text-lg font-bold text-slate-900">
              {price(monthlyInstallment)}/tháng
            </strong>
            <span className="text-xs font-medium text-blue-600">
              9 tháng, lãi suất 0% &raquo;
            </span>
          </div>
        </div>

        <div className="mx-3.5 border-t border-dashed border-blue-200" />

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:text-[13px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-rose-600 text-[11px] font-bold text-white">
              S
            </span>
            <strong className="font-bold text-slate-900">member</strong>
            <span className="text-slate-300">•</span>
            <span className="text-slate-600">Giảm thêm đến</span>
            <strong className="tabular-nums-ui font-bold text-blue-600">
              {price(Math.round(activePrice * 0.01))}
            </strong>
          </div>
          <Link
            to={supportPath}
            className="font-semibold text-rose-600 hover:underline"
          >
            Kiểm tra
          </Link>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Phiên bản</h3>
        <div className="grid grid-cols-3 gap-2.5">
          {variants.map((v) => {
            const selected = activeVariantId === v.id;
            return (
              <Button
                key={v.id}
                onClick={() => onSelectVariant(v.id)}
                className={`relative !h-auto min-h-12 !rounded-xl !px-3 !py-2.5 !text-sm !font-semibold ${
                  selected
                    ? "!border-2 !border-rose-600 !bg-rose-50/40 !text-slate-950"
                    : "!border-slate-200 !bg-white !text-slate-800 hover:!border-slate-300"
                }`}
              >
                {selected && (
                  <span className="absolute top-0 right-0 flex h-5 w-6 items-center justify-center rounded-bl-lg rounded-tr-[9px] bg-rose-600 text-[11px] font-bold text-white">
                    ✓
                  </span>
                )}
                <span>{v.label}</span>
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Màu sắc</h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {colors.map((c) => {
            const selected = activeColorId === c.id;
            return (
              <Button
                key={c.id}
                onClick={() => onSelectColor(c.id)}
                className={`relative !h-auto !justify-start !rounded-xl !p-2 !text-left ${
                  selected
                    ? "!border-2 !border-rose-600 !bg-rose-50/40"
                    : "!border-slate-200 !bg-white hover:!border-slate-300"
                }`}
              >
                {selected && (
                  <span className="absolute top-0 right-0 flex h-5 w-6 items-center justify-center rounded-bl-lg rounded-tr-[9px] bg-rose-600 text-[11px] font-bold text-white">
                    ✓
                  </span>
                )}
                <span className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={c.image || activeImage}
                    alt={c.label}
                    referrerPolicy="no-referrer"
                    onError={onError}
                    className="h-10 w-10 shrink-0 rounded-lg bg-slate-100 object-cover"
                  />
                  <span className="min-w-0 leading-tight">
                    <strong className="block truncate text-xs font-bold text-slate-900">
                      {c.label}
                    </strong>
                    <small className="tabular-nums-ui block truncate text-[11px] text-slate-500">
                      {price(c.price ?? activePrice)}
                    </small>
                  </span>
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-blue-200 bg-blue-50/50">
        <div className="flex items-center gap-2 bg-rose-100/80 px-4 py-2.5 text-sm font-bold text-rose-700">
          <GiftOutlined className="text-base" />
          <span>Khuyến mãi đi kèm</span>
        </div>

        <ol className="flex flex-col gap-2.5 px-4 py-3.5 text-[13px] leading-snug text-slate-700">
          {promotions.map((promo, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[11px] font-bold text-white">
                {i + 1}
              </span>
              <span>
                {promo}{" "}
                <Link
                  to={supportPath}
                  className="font-medium text-blue-600 hover:underline"
                >
                  Xem chi tiết
                </Link>
              </span>
            </li>
          ))}
        </ol>

        <div className="mx-4 border-t border-dashed border-blue-200" />

        <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 text-[13px]">
          <SwapOutlined className="text-rose-600" />
          <span className="text-slate-700">Lên đời chỉ từ</span>
          <strong className="tabular-nums-ui font-bold text-rose-600">
            {price(tradeInPrice)}
          </strong>
          <span className="text-slate-300">|</span>
          <span className="text-slate-700">Trợ giá đến</span>
          <strong className="tabular-nums-ui font-bold text-rose-600">
            {price(tradeInBonus)}
          </strong>
        </div>

        <div className="space-y-2 px-4 pb-4">
          <Link
            to={supportPath}
            className="flex items-center justify-between rounded-xl bg-blue-100/80 px-3.5 py-2.5 transition hover:bg-blue-100"
          >
            <div className="flex items-center gap-2.5">
              <MobileOutlined className="text-lg text-blue-600" />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <strong className="text-[13px] font-bold text-slate-900">
                    Định giá máy chuyên sâu
                  </strong>
                  <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    Mới
                  </span>
                </div>
                <small className="text-[11px] text-slate-600">
                  Miễn phí • Chỉ 2 phút
                </small>
              </div>
            </div>
            <RightOutlined className="text-xs text-slate-500" />
          </Link>

          <Link
            to={supportPath}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition hover:border-blue-300"
          >
            <div className="flex items-center gap-2.5">
              <SwapOutlined className="text-base text-blue-600" />
              <strong className="text-[13px] font-semibold text-slate-800">
                Định giá nhanh theo tình trạng máy
              </strong>
            </div>
            <RightOutlined className="text-xs text-slate-400" />
          </Link>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-rose-700 via-red-600 to-amber-500 px-4 py-3 text-white shadow-xs">
        <div className="leading-tight">
          <div className="text-xs font-extrabold uppercase tracking-wide">
            Xả Kho Hết Cỡ
          </div>
          <div className="text-[11px] text-amber-100">
            FLASH SALE • GIẢM ĐẾN 90%
          </div>
        </div>
        <div className="text-right leading-tight">
          <div className="text-sm font-black">ĐỒNG GIÁ TỪ 39.000đ</div>
          <span className="mt-0.5 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold">
            Mua ngay
          </span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/90 bg-slate-50/70 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-rose-700">
          <GiftOutlined />
          <span>Ưu đãi thanh toán</span>
        </div>

        <div
          ref={paymentRef}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {PAYMENT_OFFERS.map((offer) => (
            <div
              key={offer.id}
              className="flex w-[240px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 rounded-md bg-rose-50 px-2 py-1 text-[11px] font-extrabold text-rose-600">
                  {offer.brand}
                </span>
                <p className="text-[13px] font-semibold leading-snug text-slate-800">
                  {offer.title}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
                  {offer.status}
                </span>
                <Link
                  to={supportPath}
                  className="shrink-0 text-xs font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                >
                  Chi tiết &gt;
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2.5">
          <Button
            type="text"
            shape="circle"
            size="small"
            aria-label="Ưu đãi trước"
            icon={<LeftOutlined className="text-[10px]" />}
            onClick={() => stepPayment(-1)}
            className="!text-slate-500 hover:!bg-slate-200/70 hover:!text-slate-900"
          />

          <div className="relative flex flex-1 items-center">
            <div className="h-2 w-full rounded-full bg-slate-200/90" />
            <div
              className="pointer-events-none absolute left-0 h-2 rounded-full bg-slate-400/80 transition-all duration-150"
              style={{
                width: "68%",
                transform: `translateX(${paymentProgress * 46}%)`,
              }}
            />
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(paymentProgress * 100)}
              aria-label="Thanh trượt ưu đãi thanh toán"
              onChange={(e) =>
                scrollPaymentByRatio(Number(e.target.value) / 100)
              }
              className="absolute inset-0 h-3 w-full cursor-pointer opacity-0"
            />
          </div>

          <Button
            type="text"
            shape="circle"
            size="small"
            aria-label="Ưu đãi tiếp theo"
            icon={<RightOutlined className="text-[10px]" />}
            onClick={() => stepPayment(1)}
            className="!text-slate-500 hover:!bg-slate-200/70 hover:!text-slate-900"
          />
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-1.5">
          {PAYMENT_OFFERS.map((offer, idx) => (
            <Button
              key={offer.id}
              type="text"
              aria-label={`Chuyển tới ưu đãi ${idx + 1}`}
              onClick={() =>
                scrollPaymentByRatio(idx / Math.max(1, paymentDotCount - 1))
              }
              className={`!h-1.5 !min-w-0 !rounded-full !p-0 transition-all ${
                paymentPage === idx
                  ? "!w-6 !bg-rose-600"
                  : "!w-2 !bg-slate-300 hover:!bg-slate-400"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <h3 className="text-sm font-bold text-slate-900">
          Thông tin vận chuyển
        </h3>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 font-bold text-white">
            <ThunderboltOutlined /> 2 Giờ
          </span>
          <span>
            Áp dụng một số khu vực tại <strong>{selectedCity}</strong>
          </span>
        </div>

        <Link
          to={supportPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          <EnvironmentOutlined /> Chọn địa chỉ giao hàng để nhận ưu đãi
        </Link>

        <div className="flex flex-wrap items-center gap-2 pt-1" id="chi-nhanh">
          <div className="mr-auto text-xs leading-tight">
            <div className="font-semibold text-slate-800">
              Có <strong className="text-blue-600">{branches.length}</strong>{" "}
              chi nhánh có hàng
            </div>
            <a
              href="#chi-nhanh"
              className="text-[11px] font-medium text-blue-600 hover:underline"
            >
              Xem tất cả
            </a>
          </div>

          <Select
            value={selectedCity || undefined}
            onChange={(value) => {
              onChangeCity(value);
              onChangeDistrict("");
            }}
            options={cityOptions}
            placeholder="Tỉnh/Thành phố"
            aria-label="Chọn tỉnh thành"
            showSearch
            optionFilterProp="label"
            className="w-40"
            size="middle"
          />

          <Select
            value={selectedDistrict || undefined}
            onChange={(value) => onChangeDistrict(value ?? "")}
            options={districtOptions}
            placeholder="Quận/Huyện"
            aria-label="Chọn quận huyện"
            allowClear
            showSearch
            optionFilterProp="label"
            disabled={!districtOptions.length}
            className="w-44"
            size="middle"
          />

          <Button
            type="link"
            size="small"
            icon={<AimOutlined />}
            onClick={() => onChangeDistrict("Thủ Đức")}
            className="!text-xs !font-semibold !text-blue-600"
          >
            Vị trí của bạn
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {branches.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3"
            >
              <p className="text-xs leading-relaxed text-slate-700">
                {b.address}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600">
                  <PhoneOutlined /> {b.phone}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700">
                  <EnvironmentOutlined /> Bản đồ
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[100px_1fr_104px] items-stretch gap-2">
        <Link
          to={cartPath}
          className="flex flex-col items-center justify-center rounded-xl border border-blue-600 bg-white px-2 py-2 text-center text-sm font-extrabold leading-tight text-blue-600 transition hover:bg-blue-50/60"
        >
          <span>Trả góp 0%</span>
        </Link>

        <Button
          type="primary"
          danger
          disabled={atLimit}
          onClick={onAdd}
          className="!flex !h-auto !flex-col !items-center !justify-center !rounded-xl !border-0 !bg-gradient-to-b !from-rose-500 !to-red-600 !px-3 !py-2 !text-white !shadow-sm hover:!brightness-105"
        >
          <strong className="text-sm font-black tracking-wide">
            {atLimit ? "ĐÃ ĐẠT GIỚI HẠN" : "MUA NGAY"}
          </strong>
          <small className="mt-0.5 text-[11px] font-medium text-rose-50">
            Giao nhanh từ 2 giờ hoặc nhận tại cửa hàng
          </small>
        </Button>

        <Button
          danger
          disabled={atLimit}
          onClick={onAdd}
          className="!flex !h-auto !flex-col !items-center !justify-center !gap-0.5 !rounded-xl !border-rose-600 !bg-white !px-2 !py-2 !text-xs !font-bold !leading-tight !text-rose-600 hover:!bg-rose-50/60"
        >
          <ShoppingCartOutlined className="text-base" />
          <span>Thêm vào giỏ</span>
        </Button>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-xs">
        <div className="flex items-center justify-between bg-gradient-to-r from-amber-100 via-yellow-50 to-amber-100 px-4 py-2.5">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <ThunderboltOutlined className="text-orange-500" />
            <span>Mua kèm giá sốc</span>
          </h3>
          <Link
            to={storeRoot}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Xem tất cả &gt;
          </Link>
        </div>

        <div className="relative p-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(addonPages[addonPage] ?? []).map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5"
              >
                <img
                  src={item.image || fallbackImage}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  onError={onError}
                  className="h-12 w-12 shrink-0 rounded-lg bg-slate-50 object-cover"
                />
                <div className="min-w-0 flex-1 leading-tight">
                  <strong className="block truncate text-xs font-bold text-slate-900">
                    {item.title}
                  </strong>
                  <small className="mt-0.5 block truncate text-[11px] font-semibold text-rose-600">
                    {item.subtitle}
                  </small>
                </div>
                <Button
                  size="small"
                  onClick={onAdd}
                  className="!shrink-0 !rounded-lg !border-blue-100 !bg-blue-50/80 !px-2.5 !text-[11px] !font-semibold !text-blue-600 hover:!bg-blue-100"
                >
                  Chọn thêm
                </Button>
              </div>
            ))}
          </div>

          {addonPages.length > 1 && (
            <Button
              shape="circle"
              aria-label="Trang mua kèm tiếp theo"
              icon={<RightOutlined className="text-xs" />}
              onClick={() => setAddonPage((p) => (p + 1) % addonPages.length)}
              className="!absolute !top-1/2 !right-1.5 !-translate-y-1/2 !border-slate-200 !bg-white/95 !text-slate-700 !shadow-sm hover:!bg-white"
            />
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 pb-3">
          {addonPages.map((_, idx) => (
            <Button
              key={idx}
              type="text"
              aria-label={`Slide mua kèm ${idx + 1}`}
              onClick={() => setAddonPage(idx)}
              className={`!h-1.5 !min-w-0 !rounded-full !p-0 transition-all ${
                addonPage === idx ? "!w-5 !bg-rose-600" : "!w-2 !bg-slate-300"
              }`}
            />
          ))}
        </div>
      </section>

      <section className="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Phụ kiện mua cùng
          </h3>
        </div>

        <div className="relative">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(accPages[accPage] ?? []).map((acc) => {
              const isAdded = addedAccessories.includes(acc.id);
              return (
                <div
                  key={acc.id}
                  className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3"
                >
                  <img
                    src={acc.image || fallbackImage}
                    alt={acc.name || productName}
                    referrerPolicy="no-referrer"
                    onError={onError}
                    className="h-16 w-16 shrink-0 rounded-lg bg-slate-50 object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="line-clamp-2 text-xs font-bold leading-snug text-slate-900">
                      {acc.name}
                    </div>
                    {acc.badge && (
                      <div className="mt-1.5 w-fit rounded-md bg-blue-100/80 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                        {acc.badge}
                      </div>
                    )}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                      <div className="leading-none">
                        <div className="tabular-nums-ui text-xs font-extrabold text-rose-600">
                          {price(acc.price)}
                        </div>
                        {acc.originalPrice && (
                          <del className="tabular-nums-ui text-[11px] text-slate-400">
                            {price(acc.originalPrice)}
                          </del>
                        )}
                      </div>
                      <Button
                        size="small"
                        icon={
                          isAdded ? <CheckCircleOutlined /> : <PlusOutlined />
                        }
                        onClick={() => onToggleAccessory(acc.id)}
                        className={`!rounded-lg !px-2.5 !text-[11px] !font-semibold ${
                          isAdded
                            ? "!border-emerald-200 !bg-emerald-50 !text-emerald-700"
                            : "!border-blue-200 !bg-blue-50/70 !text-blue-600 hover:!bg-blue-100"
                        }`}
                      >
                        <span>{isAdded ? "Đã thêm" : "Thêm vào giỏ"}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {accPages.length > 1 && (
            <Button
              shape="circle"
              aria-label="Trang phụ kiện tiếp theo"
              icon={<RightOutlined className="text-xs" />}
              onClick={() => setAccPage((p) => (p + 1) % accPages.length)}
              className="!absolute !top-1/2 !-right-2 !-translate-y-1/2 !border-slate-200 !bg-white !text-slate-700 !shadow-sm hover:!bg-slate-50"
            />
          )}
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5">
          {accPages.map((_, idx) => (
            <Button
              key={idx}
              type="text"
              aria-label={`Slide phụ kiện ${idx + 1}`}
              onClick={() => setAccPage(idx)}
              className={`!h-1.5 !min-w-0 !rounded-full !p-0 transition-all ${
                accPage === idx ? "!w-5 !bg-rose-600" : "!w-2 !bg-slate-300"
              }`}
            />
          ))}
        </div>
      </section>

      <section
        id="bao-hanh-goi"
        className="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      >
        <div className="mb-3.5 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <SafetyCertificateOutlined className="text-base text-rose-600" />
          <span>Chọn gói dịch vụ bảo hành</span>
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-400 text-[10px] font-semibold text-slate-500">
            i
          </span>
        </div>

        <div className="relative">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(warrantyPages[warrantyPage] ?? []).map((w) => {
              const selected = selectedWarrantyIds.includes(w.id);
              return (
                <Button
                  key={w.id}
                  onClick={() => onToggleWarranty(w.id)}
                  className={`relative !h-auto !items-stretch !rounded-xl !p-3 !text-left ${
                    selected
                      ? "!border-2 !border-rose-600 !bg-rose-50/50"
                      : "!border-slate-200 !bg-white hover:!border-slate-300"
                  }`}
                >
                  <span className="flex h-full w-full flex-col justify-between">
                    {w.featured && (
                      <span className="absolute -top-2.5 left-2 rounded-tr-md rounded-br-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-2xs">
                        Nổi bật
                      </span>
                    )}
                    <strong className="line-clamp-3 whitespace-normal text-xs font-semibold leading-snug text-slate-800">
                      {w.title}
                    </strong>
                    <span className="mt-3 flex items-center justify-between gap-1">
                      <span className="tabular-nums-ui text-xs font-extrabold text-rose-600">
                        {price(w.price)}
                      </span>
                      <span className="text-[11px] font-semibold text-blue-600">
                        Chi tiết &gt;
                      </span>
                    </span>
                  </span>
                </Button>
              );
            })}
          </div>

          {warrantyPages.length > 1 && (
            <Button
              shape="circle"
              aria-label="Trang gói bảo hành tiếp theo"
              icon={<RightOutlined className="text-xs" />}
              onClick={() =>
                setWarrantyPage((p) => (p + 1) % warrantyPages.length)
              }
              className="!absolute !top-1/2 !-right-2 !-translate-y-1/2 !border-slate-200 !bg-white !text-slate-700 !shadow-sm hover:!bg-slate-50"
            />
          )}
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5">
          {warrantyPages.map((_, idx) => (
            <Button
              key={idx}
              type="text"
              aria-label={`Slide bảo hành ${idx + 1}`}
              onClick={() => setWarrantyPage(idx)}
              className={`!h-1.5 !min-w-0 !rounded-full !p-0 transition-all ${
                warrantyPage === idx
                  ? "!w-5 !bg-rose-600"
                  : "!w-2 !bg-slate-300"
              }`}
            />
          ))}
        </div>
      </section>
    </aside>
  );
}
