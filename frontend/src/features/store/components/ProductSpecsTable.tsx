import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "antd";
import { PlusOutlined, RightOutlined } from "@ant-design/icons";
import { normalize, price, type Product } from "../catalog";

type SpecPair = [string, string];

type SpecGroup = {
  id: string;
  label: string;
  items: SpecPair[];
};

type ProductSpecsTableProps = {
  specs: readonly (readonly [string, string])[];
  showAll: boolean;
  storeRoot: string;
  productName?: string;
  related?: Product[];
  onToggleAll: () => void;
};

const DEFAULT_SPECS: SpecPair[] = [
  ["Hệ điều hành khi ra mắt", "iOS 27"],
  ["Chipset", "A20 Pro"],
  ["Bộ nhớ trong", "256 GB"],
  ["Loại CPU", "CPU 6 lõi với 2 siêu lõi và 4 lõi hiệu suất"],
  ["GPU", "GPU 7 lõi"],
  ["Kích thước màn hình", "6.3 inches"],
  ["Công nghệ màn hình", "Super Retina XDR"],
  ["Độ phân giải màn hình", "2622 × 1206 pixels"],
  [
    "Tính năng màn hình",
    [
      "Tần số quét 120 Hz",
      "Độ sáng tối đa 3000 nits ngoài trời",
      "Độ sáng 1000 nits tiêu chuẩn",
      "Độ sáng đỉnh 1600 nits HDR",
      "Độ sáng tối thiểu 1 nit",
      "Dynamic Island",
      "Màn hình Luôn Bật",
      "ProMotion",
      "HDR",
      "True Tone",
      "Dải màu rộng P3",
      "Haptic Touch",
    ].join("\n"),
  ],
  [
    "Camera sau",
    [
      "48 MP Fusion Main, f/1,48 / f/1,8 / f/2,8 / f/4,0",
      "48 MP Fusion Ultra Wide, f/2,2",
      "48 MP Fusion Telephoto, f/2,8",
      "Telephoto 2x chất lượng quang học 12 MP",
      "Telephoto 8x chất lượng quang học 12 MP, f/2,8",
    ].join("\n"),
  ],
  [
    "Camera trước",
    ["18 MP Center Stage", "f/1,9 Tự động lấy nét theo pha Focus Pixels"].join(
      "\n",
    ),
  ],
  ["Pin", "Pin lithium-ion tích hợp"],
  ["Hỗ trợ mạng", "5G"],
  ["Thẻ SIM", "Nano-SIM + eSIM"],
  ["Công nghệ NFC", "Có"],
  ["Thời điểm ra mắt", "09/2026"],
];

const SPEC_GROUPS: { id: string; label: string; pattern: RegExp }[] = [
  {
    id: "cau-hinh",
    label: "Cấu hình & Bộ nhớ",
    pattern:
      /he dieu hanh|os|chipset|cpu|gpu|ram|bo nho|dung luong|luu tru|nfc|sim|mang|5g|ra mat/,
  },
  {
    id: "man-hinh",
    label: "Màn hình",
    pattern: /man hinh|do phan giai|tan so quet|do sang|hdr|dynamic island/,
  },
  {
    id: "camera-sau",
    label: "Camera sau",
    pattern: /camera sau|quay video|zoom|chong rung/,
  },
  {
    id: "camera-truoc",
    label: "Camera trước",
    pattern: /camera truoc|selfie/,
  },
  {
    id: "pin-sac",
    label: "Pin & công nghệ sạc",
    pattern: /pin|sac|cong nghe sac|magsafe|usb|type-c/,
  },
];

function mergeSpecs(
  rawSpecs: readonly (readonly [string, string])[],
): SpecPair[] {
  const byKey = new Map<string, SpecPair>();

  for (const pair of DEFAULT_SPECS) {
    byKey.set(normalize(pair[0]), pair);
  }

  for (const pair of rawSpecs) {
    const k = normalize(pair[0]);
    if (!k) continue;
    const mutablePair: SpecPair = [pair[0], pair[1]];
    if (byKey.has(k)) {
      byKey.set(k, mutablePair);
    } else {
      const idx = DEFAULT_SPECS.findIndex(
        (d) => normalize(d[0]).includes(k) || k.includes(normalize(d[0])),
      );
      if (idx >= 0) {
        byKey.set(normalize(DEFAULT_SPECS[idx][0]), mutablePair);
      } else {
        byKey.set(k, mutablePair);
      }
    }
  }

  const ordered: SpecPair[] = DEFAULT_SPECS.map(
    (d) => byKey.get(normalize(d[0])) ?? d,
  );
  const defaultKeys = new Set(DEFAULT_SPECS.map((d) => normalize(d[0])));

  for (const pair of rawSpecs) {
    const k = normalize(pair[0]);
    if (!defaultKeys.has(k) && !ordered.some(([lbl]) => normalize(lbl) === k)) {
      ordered.push([pair[0], pair[1]]);
    }
  }

  return ordered;
}

function groupSpecs(specs: SpecPair[]): SpecGroup[] {
  const buckets = new Map<string, SpecPair[]>(
    SPEC_GROUPS.map((g) => [g.id, []]),
  );

  for (const pair of specs) {
    const key = normalize(pair[0]);
    const matched = SPEC_GROUPS.find((g) => g.pattern.test(key));
    const targetId = matched ? matched.id : "cau-hinh";
    buckets.get(targetId)?.push(pair);
  }

  return SPEC_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    items: buckets.get(g.id) ?? [],
  })).filter((g) => g.items.length > 0);
}

export function ProductSpecsTable({
  specs,
  storeRoot,
  productName = "Sản phẩm",
  related = [],
}: ProductSpecsTableProps) {
  const [specsModalOpen, setSpecsModalOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string>("cau-hinh");

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lockScrollSpyRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);

  const mergedSpecs = useMemo(() => mergeSpecs(specs), [specs]);
  const groups = useMemo(() => groupSpecs(mergedSpecs), [mergedSpecs]);

  useEffect(() => {
    if (!specsModalOpen) return;
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [specsModalOpen]);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  const scrollToGroup = useCallback((id: string) => {
    setActiveGroupId(id);
    const container = scrollBodyRef.current;
    const section = sectionRefs.current[id];
    if (!container || !section) return;

    lockScrollSpyRef.current = true;
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
    }

    const tabHeight = tabBarRef.current?.offsetHeight ?? 44;
    const containerRect = container.getBoundingClientRect();
    const sectionRect = section.getBoundingClientRect();
    const targetTop =
      container.scrollTop +
      (sectionRect.top - containerRect.top) -
      tabHeight -
      8;

    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });

    unlockTimerRef.current = window.setTimeout(() => {
      lockScrollSpyRef.current = false;
    }, 550);
  }, []);

  const handleBodyScroll = useCallback(() => {
    if (lockScrollSpyRef.current) return;
    const container = scrollBodyRef.current;
    if (!container) return;

    const tabHeight = tabBarRef.current?.offsetHeight ?? 44;
    const containerTop = container.getBoundingClientRect().top + tabHeight + 16;

    let currentId = groups[0]?.id ?? "cau-hinh";
    for (const group of groups) {
      const el = sectionRefs.current[group.id];
      if (!el) continue;
      if (el.getBoundingClientRect().top <= containerTop) {
        currentId = group.id;
      }
    }
    setActiveGroupId(currentId);
  }, [groups]);

  return (
    <section className="pd-cps-specs-wrap" id="thong-so">
      <div className="pd-cps-specs-head">
        <h2>Thông số kỹ thuật</h2>
        <button
          type="button"
          onClick={() => {
            setActiveGroupId(groups[0]?.id ?? "cau-hinh");
            setSpecsModalOpen(true);
          }}
        >
          Xem tất cả <RightOutlined />
        </button>
      </div>

      <table className="pd-cps-specs-table">
        <tbody>
          {mergedSpecs.map(([label, value]) => (
            <tr key={label}>
              <th>{label}</th>
              <td className="whitespace-pre-line">
                {label === "Hỗ trợ mạng" ? (
                  <span className="font-medium text-blue-600">{value}</span>
                ) : (
                  value
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="pd-cps-compare-center">
        <button
          type="button"
          className="pd-compare-outline-btn"
          onClick={() => setCompareModalOpen(true)}
        >
          <PlusOutlined /> So sánh các phiên bản sản phẩm
        </button>
      </div>

      <Modal
        title="Thông số kỹ thuật"
        open={specsModalOpen}
        onCancel={() => setSpecsModalOpen(false)}
        footer={null}
        width={720}
        centered
        destroyOnHidden
        className="pd-specs-modal"
        styles={{
          body: { padding: 0 },
        }}
      >
        <div
          ref={scrollBodyRef}
          onScroll={handleBodyScroll}
          className="relative max-h-[72vh] overflow-y-auto px-1 pb-4"
        >
          <div
            ref={tabBarRef}
            role="tablist"
            aria-label="Nhóm thông số kỹ thuật"
            className="sticky top-0 z-20 flex gap-5 overflow-x-auto border-b border-slate-200 bg-white pt-2 pb-2"
          >
            {groups.map((group) => {
              const active = activeGroupId === group.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  key={group.id}
                  onClick={() => scrollToGroup(group.id)}
                  className={`shrink-0 cursor-pointer border-0 border-b-2 bg-transparent pb-2 text-[13px] transition ${
                    active
                      ? "border-rose-600 font-bold text-rose-600"
                      : "border-transparent font-medium text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-6 pt-4">
            {groups.map((group) => (
              <div
                key={group.id}
                ref={(node) => {
                  sectionRefs.current[group.id] = node;
                }}
              >
                <h3 className="mb-2.5 text-[15px] font-bold text-slate-900">
                  {group.label}
                </h3>
                <table className="pd-cps-specs-table">
                  <tbody>
                    {group.items.map(([label, value]) => (
                      <tr key={`${group.id}-${label}`}>
                        <th className="!text-blue-600">{label}</th>
                        <td className="whitespace-pre-line">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal
        title={`So sánh phiên bản - ${productName}`}
        open={compareModalOpen}
        onCancel={() => setCompareModalOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCompareModalOpen(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700"
            >
              Đóng
            </button>
            <Link
              to={storeRoot}
              className="rounded-lg bg-rose-600 px-4 py-1.5 text-sm font-semibold text-white no-underline hover:bg-rose-700"
            >
              Mở trang so sánh
            </Link>
          </div>
        }
        width={760}
        centered
      >
        {related.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {related.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="mb-2.5 h-32 w-full rounded-lg bg-slate-50 object-cover"
                  />
                  <div className="text-[11px] font-medium text-slate-500">
                    {item.group}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {item.name}
                  </div>
                  <div className="mt-1 tabular-nums-ui text-sm font-extrabold text-rose-600">
                    {price(item.price)}
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs">
                  {item.specs.slice(0, 4).map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-2">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="text-right font-medium text-slate-800">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Chưa có sản phẩm tương tự để so sánh trực tiếp. Bạn có thể xem thêm
            tại cửa hàng.
          </p>
        )}
      </Modal>
    </section>
  );
}
