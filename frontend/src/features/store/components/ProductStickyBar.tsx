import { Link } from "react-router-dom";
import { Button } from "antd";
import { ShoppingCartOutlined } from "@ant-design/icons";
import { price } from "../catalog";
import { createImageFallback } from "../types/product-detail.types";

type ProductStickyBarProps = {
  productName: string;
  colorLabel?: string;
  image: string;
  fallbackImage: string;
  activePrice: number;
  activeOriginalPrice?: number;
  monthlyInstallment: number;
  cartPath: string;
  atLimit: boolean;
  onAdd: () => void;
};

export function ProductStickyBar({
  productName,
  colorLabel,
  image,
  fallbackImage,
  activePrice,
  activeOriginalPrice,
  monthlyInstallment,
  cartPath,
  atLimit,
  onAdd,
}: ProductStickyBarProps) {
  const onError = createImageFallback(fallbackImage);

  return (
    <div
      className="fixed inset-x-0 bottom-3 z-40 px-3 sm:px-6"
      role="region"
      aria-label="Thanh mua hàng nhanh"
    >
      <div className="mx-auto h-20 flex max-w-5xl items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-[0_10px_30px_-5px_rgba(15,23,42,0.16)] sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={image}
            alt={productName}
            referrerPolicy="no-referrer"
            onError={onError}
            className="h-11 w-11 shrink-0 rounded-lg bg-slate-50 object-contain"
          />
          <strong className="truncate text-sm font-bold text-slate-900">
            {productName}
            {colorLabel ? ` - ${colorLabel}` : ""}
          </strong>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3.5">
          <div className="hidden flex-col items-end leading-tight md:flex">
            <strong className="tabular-nums-ui text-base font-extrabold text-rose-600">
              {price(activePrice)}
            </strong>
            {activeOriginalPrice && activeOriginalPrice > activePrice && (
              <del className="tabular-nums-ui text-[11px] text-slate-400">
                {price(activeOriginalPrice)}
              </del>
            )}
          </div>

          <Link
            to={cartPath}
            className="relative flex flex-col items-center justify-center rounded-xl border border-blue-600 bg-white px-3.5 py-1.5 text-center leading-tight transition hover:bg-blue-50/60"
          >
            <span className="absolute -top-2.5 right-2 rounded-md bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
              9 tháng
            </span>
            <strong className="text-xs font-extrabold text-blue-600">
              Trả góp 0%
            </strong>
            <small className="tabular-nums-ui mt-0.5 text-[10px] font-semibold text-blue-600">
              {price(monthlyInstallment)}/tháng
            </small>
          </Link>

          <Button
            type="primary"
            danger
            disabled={atLimit}
            onClick={onAdd}
            className="!h-11 !rounded-xl !border-0 !bg-gradient-to-b !from-rose-500 !to-red-600 !px-5 !text-sm !font-extrabold !shadow-none hover:!brightness-105"
          >
            {atLimit ? "Đã đạt giới hạn" : "Mua Ngay"}
          </Button>

          <Button
            danger
            disabled={atLimit}
            onClick={onAdd}
            aria-label="Thêm vào giỏ hàng"
            icon={<ShoppingCartOutlined className="text-base" />}
            className="!flex !h-11 !w-11 !items-center !justify-center !rounded-xl !border-rose-600 !bg-white !text-rose-600 hover:!bg-rose-50/70"
          />
        </div>
      </div>
    </div>
  );
}
