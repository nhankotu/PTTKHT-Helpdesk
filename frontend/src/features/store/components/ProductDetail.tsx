import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileTextOutlined,
  HeartFilled,
  HeartOutlined,
  HomeOutlined,
  InfoCircleOutlined,
  SafetyCertificateOutlined,
  StarFilled,
  SwapOutlined,
} from "@ant-design/icons";
import "../product-detail.css";
import { discountPercent, type Product } from "../catalog";
import {
  // createImageFallback,
  type AccessoryItem,
  type BranchItem,
  type BundleItem,
  type ColorOption,
  type ExtendedProduct,
  type VariantOption,
  type WarrantyItem,
} from "../types/product-detail.types";
import { ProductGallery } from "./ProductGallery";
import { ProductCommitments } from "./ProductCommitments";
import { ProductSpecsTable } from "./ProductSpecsTable";
import { ProductPurchaseSidebar } from "./ProductPurchaseSidebar";
import { ProductStickyBar } from "./ProductStickyBar";
import { ProductComments } from "./ProductComments";
import { ProductReviews } from "./ProductReviews";
import { ProductQA } from "./ProductQA";

export function ProductDetail({
  // related,
  product,
  atLimit,
  onAdd,
  storeRoot = "/store",
  cartPath = "/gio-hang",
  supportPath = "/ho-tro",
  // backTarget = "/store",
}: {
  related: Product[];
  product: Product;
  atLimit: boolean;
  onAdd: () => void;
  storeRoot?: string;
  cartPath?: string;
  supportPath?: string;
  backTarget?: string;
}) {
  const ext = product as ExtendedProduct;
  // const productBase = "/store";
  // const onError = createImageFallback(product.fallbackImage);

  const variants: VariantOption[] = useMemo(
    () =>
      ext.variants?.length
        ? ext.variants
        : [
            {
              id: "v1",
              label: "256GB",
              price: product.price,
              originalPrice: product.originalPrice,
            },
            { id: "v2", label: "512GB", price: product.price + 4000000 },
            { id: "v3", label: "1TB", price: product.price + 9000000 },
            { id: "v4", label: "2TB", price: product.price + 16000000 },
          ],
    [ext.variants, product.price, product.originalPrice],
  );

  const colors: ColorOption[] = useMemo(
    () =>
      ext.colors?.length
        ? ext.colors
        : [
            {
              id: "c1",
              label: "Đen",
              image: product.image,
              price: product.price,
              originalPrice: product.originalPrice,
            },
            {
              id: "c2",
              label: "Bạc",
              image: product.image,
              price: product.price + 200000,
            },
            {
              id: "c3",
              label: "Đỏ Burgundy",
              image: product.image,
              price: product.price + 200000,
            },
          ],
    [ext.colors, product.image, product.price, product.originalPrice],
  );

  const branches: BranchItem[] = useMemo(
    () =>
      ext.branches?.length
        ? ext.branches
        : [
            {
              id: "b1",
              address: "632A Kha Vạn Cân, P. Linh Đông, TP. Thủ Đức, TP. HCM",
              phone: "02871000632",
            },
            {
              id: "b2",
              address: "Số 71 Tô Ngọc Vân, Khu phố 4, P. Linh Tây, TP. Thủ Đức",
              phone: "02871245071",
            },
          ],
    [ext.branches],
  );

  const addOns: BundleItem[] = useMemo(
    () =>
      ext.addOns?.length
        ? ext.addOns
        : [
            {
              id: "a1",
              title: "Mua kèm đồng hồ",
              subtitle: "Giảm tối đa 500.000đ",
              image: product.fallbackImage,
            },
            {
              id: "a2",
              title: "Mua kèm sim giảm thêm 50K",
              subtitle: "Giảm tối đa 50.000đ",
              image: product.fallbackImage,
            },
            {
              id: "a3",
              title: "Giảm đến 15% mua kèm tai nghe",
              subtitle: "Giảm thêm 15%",
              image: product.fallbackImage,
            },
            {
              id: "a4",
              title: "Giảm 15% khi mua kèm loa",
              subtitle: "Giảm thêm 15%",
              image: product.fallbackImage,
            },
          ],
    [ext.addOns, product.fallbackImage],
  );

  const accessories: AccessoryItem[] = useMemo(
    () =>
      ext.accessories?.length
        ? ext.accessories
        : [
            {
              id: "acc1",
              name: "Sạc nhanh 2C1A 100W PD 3.0",
              price: 675000,
              originalPrice: 962000,
              image: product.fallbackImage,
              badge: "Smember giảm đến 34.000đ",
            },
            {
              id: "acc2",
              name: "Cáp Type-C to Type-C 240W",
              price: 65000,
              originalPrice: 92000,
              image: product.fallbackImage,
              badge: "Smember giảm đến 3.000đ",
            },
            {
              id: "acc3",
              name: "Dán kính cường lực chống nhìn trộm",
              price: 450000,
              image: product.fallbackImage,
              badge: "Smember giảm đến 23.000đ",
            },
            {
              id: "acc4",
              name: "Ốp lưng bảo vệ cao cấp",
              price: 390000,
              image: product.fallbackImage,
              badge: "Smember giảm đến 20.000đ",
            },
          ],
    [ext.accessories, product.fallbackImage],
  );

  const warranties: WarrantyItem[] = useMemo(
    () =>
      ext.warrantyPackages?.length
        ? ext.warrantyPackages
        : [
            {
              id: "w1",
              title: "Gói cam kết giá thu 24 tháng",
              price: 2100000,
              featured: true,
            },
            {
              id: "w2",
              title: "Gói cam kết giá thu 15 tháng",
              price: 1400000,
              featured: true,
            },
            { id: "w3", title: "Rơi vỡ rớt nước 24 tháng", price: 5830000 },
            { id: "w4", title: "1 đổi 1 VIP 12 tháng", price: 1980000 },
            { id: "w5", title: "1 đổi 1 VIP 6 tháng", price: 1430000 },
          ],
    [ext.warrantyPackages],
  );

  const [selectedVariantId, setSelectedVariantId] = useState(
    variants[0]?.id ?? "",
  );
  const [selectedColorId, setSelectedColorId] = useState(colors[0]?.id ?? "");
  const [selectedCity, setSelectedCity] = useState("Hồ Chí Minh");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [liked, setLiked] = useState(false);
  const [showAllSpecs, setShowAllSpecs] = useState(false);
  const [selectedWarrantyIds, setSelectedWarrantyIds] = useState<string[]>([]);
  const [addedAccessories, setAddedAccessories] = useState<string[]>([]);
  const [activeThumbIdx, setActiveThumbIdx] = useState(0);
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowStickyBar(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const activeVariant =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const activeColor = colors.find((c) => c.id === selectedColorId) ?? colors[0];
  const activePrice =
    activeColor?.price ?? activeVariant?.price ?? product.price;
  const activeOriginalPrice =
    activeColor?.originalPrice ??
    activeVariant?.originalPrice ??
    product.originalPrice;
  const monthlyInstallment = Math.round(activePrice / 9);
  const pct = discountPercent(activePrice, activeOriginalPrice);
  const activeImage = activeColor?.image || product.image;

  const thumbs = useMemo(() => {
    const base = ext.gallery?.length
      ? ext.gallery
      : [product.image, product.fallbackImage];
    return Array.from(new Set(base.filter(Boolean)));
  }, [ext.gallery, product.image, product.fallbackImage]);

  const promotions = ext.promotions ?? [
    "Ưu đãi thanh toán qua thẻ ngân hàng / ví điện tử giảm đến 2 triệu đồng.",
    "Trả góp 0% lãi suất, kỳ hạn linh hoạt, thủ tục nhanh gọn.",
    "Hỗ trợ thu cũ đổi mới với mức trợ giá hấp dẫn tại cửa hàng.",
  ];

  return (
    <div className="">
      <nav
        aria-label="Đường dẫn sản phẩm"
        className="pd-crumb pd-cps-crumb -mt-4 text-xs"
      >
        <Link to="/">
          <HomeOutlined /> Trang chủ
        </Link>
        <span>/</span>
        <Link to={storeRoot}>{product.group}</Link>
        <span>/</span>
        {product.brand && (
          <>
            <Link
              to={`${storeRoot}?group=${encodeURIComponent(product.group)}`}
            >
              {product.brand}
            </Link>
            <span>/</span>
          </>
        )}
        <span aria-current="page">{product.name}</span>
        {/* <Link className="pd-back" to={backTarget}>
          <ArrowLeftOutlined aria-hidden /> Quay lại
        </Link> */}
      </nav>

      <div className="pd-cps-page">
        {" "}
        <header className="pd-cps-header">
          <h1>{product.name}</h1>
          <div className="pd-cps-meta-row">
            <div className="pd-cps-rating">
              <StarFilled className="pd-star" />
              <strong>{(ext.rating ?? 5).toFixed(1).replace(".0", "")}</strong>
              <span>({ext.reviewCount ?? 6} đánh giá)</span>
            </div>
            <div className="pd-cps-quick-actions">
              <a href="#tong-quan">
                <InfoCircleOutlined /> Mô tả
              </a>
              <a href="#thong-so">
                <FileTextOutlined /> Thông số
              </a>
              <Link to={storeRoot}>
                <SwapOutlined /> So sánh
              </Link>
              <a href="#bao-hanh-goi">
                <SafetyCertificateOutlined /> Bảo hành
              </a>
              <button
                type="button"
                className={liked ? "is-active" : ""}
                onClick={() => setLiked((prev) => !prev)}
              >
                {liked ? <HeartFilled /> : <HeartOutlined />} Yêu thích
              </button>
            </div>
          </div>
        </header>
        <div className="pd-cps-layout">
          <div className="pd-cps-left">
            <ProductGallery
              name={product.name}
              thumbs={thumbs}
              activeThumbIdx={activeThumbIdx}
              fallbackImage={product.fallbackImage}
              onSelectThumb={setActiveThumbIdx}
            />
            <ProductCommitments box={product.box} />
            <ProductSpecsTable
              specs={product.specs}
              showAll={showAllSpecs}
              storeRoot={storeRoot}
              onToggleAll={() => setShowAllSpecs((v) => !v)}
            />
          </div>

          <ProductPurchaseSidebar
            productName={product.name}
            fallbackImage={product.fallbackImage}
            activeImage={activeImage}
            activePrice={activePrice}
            activeOriginalPrice={activeOriginalPrice}
            monthlyInstallment={monthlyInstallment}
            pct={pct}
            tradeInPrice={
              ext.tradeInPrice ?? Math.max(0, activePrice - 2000000)
            }
            tradeInBonus={ext.tradeInBonus ?? 2000000}
            promotions={promotions}
            variants={variants}
            activeVariantId={activeVariant?.id}
            onSelectVariant={setSelectedVariantId}
            colors={colors}
            activeColorId={activeColor?.id}
            onSelectColor={setSelectedColorId}
            selectedCity={selectedCity}
            selectedDistrict={selectedDistrict}
            onChangeCity={setSelectedCity}
            onChangeDistrict={setSelectedDistrict}
            branches={branches}
            addOns={addOns}
            accessories={accessories}
            addedAccessories={addedAccessories}
            onToggleAccessory={(id) =>
              setAddedAccessories((prev) =>
                prev.includes(id)
                  ? prev.filter((item) => item !== id)
                  : [...prev, id],
              )
            }
            warranties={warranties}
            selectedWarrantyIds={selectedWarrantyIds}
            onToggleWarranty={(id) =>
              setSelectedWarrantyIds((prev) =>
                prev.includes(id)
                  ? prev.filter((item) => item !== id)
                  : [...prev, id],
              )
            }
            atLimit={atLimit}
            cartPath={cartPath}
            supportPath={supportPath}
            storeRoot={storeRoot}
            onAdd={onAdd}
          />
        </div>
        <div className="space-y-4 my-4">
          <ProductComments product={product} />
          <ProductReviews productName={product.name} />
          <ProductQA productName={product.name} />
        </div>
      </div>

      {/* <div className="pd-cps-lower">
        <section id="tong-quan" className="pd-panel pd-overview pd-cps-section">
          <div className="pd-section-heading">
            <span className="pd-heading-icon">
              <InfoCircleOutlined />
            </span>
            <div>
              <h2>Thông tin sản phẩm</h2>
              <p>Khám phá {product.name}</p>
            </div>
          </div>
          <p>{product.description}</p>
          <div className="pd-feature-grid">
            {product.specs.slice(0, 3).map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </section>

        <div className="pd-columns">
          <div className="pd-main-column">
            <ProductComments product={product} />
          </div>
          <aside className="pd-side-column" aria-label="Hỗ trợ sản phẩm">
            <ProductQuestions product={product} supportPath={supportPath} />
          </aside>
        </div>

        <section
          className="pd-related pd-panel pd-cps-section"
          aria-labelledby="pd-related-title"
        >
          <div className="pd-section-heading">
            <div>
              <h2 id="pd-related-title">Có thể bạn cũng thích</h2>
              <p>Các sản phẩm khác tại CellphoneHUST</p>
            </div>
            <Link to={storeRoot} className="pd-all-products">
              Xem tất cả <ArrowRightOutlined />
            </Link>
          </div>
          <div className="pd-related-grid">
            {related.map((item) => (
              <ContextLink
                key={item.id}
                to={`${productBase}/${item.id}`}
                className="pd-related-card"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={onError}
                />
                <div>
                  <small>{item.group}</small>
                  <h3>{item.name}</h3>
                  <p>{item.summary}</p>
                  <strong className="tabular-nums-ui">
                    {price(item.price)}
                  </strong>
                </div>
              </ContextLink>
            ))}
          </div>
        </section>
      </div> */}

      {showStickyBar && (
        <ProductStickyBar
          productName={product.name}
          colorLabel={activeColor?.label}
          image={activeImage}
          fallbackImage={product.fallbackImage}
          activePrice={activePrice}
          activeOriginalPrice={activeOriginalPrice}
          monthlyInstallment={monthlyInstallment}
          cartPath={cartPath}
          atLimit={atLimit}
          onAdd={onAdd}
        />
      )}
    </div>
  );
}
