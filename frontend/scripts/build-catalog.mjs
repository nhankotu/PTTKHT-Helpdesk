import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../..");
const rawDir = resolve(repoRoot, "data/cellphones/raw");
const outPath = resolve(
  __dirname,
  "../src/features/store/data/crawled-catalog.json",
);

const SOURCES = [
  { file: "phone.json", group: "Điện thoại", fallbackImage: "/store/phone.jpg" },
  { file: "laptop.json", group: "Laptop", fallbackImage: "/store/laptop.jpg" },
  {
    file: "tablet.json",
    group: "Máy tính bảng",
    fallbackImage: "/store/laptop.jpg",
  },
  { file: "pc.json", group: "PC", fallbackImage: "/store/laptop.jpg" },
  { file: "monitor.json", group: "Màn hình", fallbackImage: "/store/laptop.jpg" },
  { file: "watch.json", group: "Đồng hồ", fallbackImage: "/store/watch.jpg" },
  {
    file: "camera.json",
    group: "Camera",
    fallbackImage: "/store/headphones.jpg",
  },
];

const RESERVED_IDS = new Set(["headphones", "laptop", "phone", "watch"]);

const NAMED_ENTITIES = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  ndash: "–",
  mdash: "—",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  deg: "°",
  times: "×",
  aacute: "á", Aacute: "Á", agrave: "à", Agrave: "À", acirc: "â", Acirc: "Â", atilde: "ã", Atilde: "Ã",
  eacute: "é", Eacute: "É", egrave: "è", Egrave: "È", ecirc: "ê", Ecirc: "Ê",
  iacute: "í", Iacute: "Í", igrave: "ì", Igrave: "Ì", icirc: "î", Icirc: "Î",
  oacute: "ó", Oacute: "Ó", ograve: "ò", Ograve: "Ò", ocirc: "ô", Ocirc: "Ô", otilde: "õ", Otilde: "Õ",
  uacute: "ú", Uacute: "Ú", ugrave: "ù", Ugrave: "Ù", ucirc: "û", Ucirc: "Û",
  yacute: "ý", Yacute: "Ý",
};

function decodeHtmlEntities(input) {
  return input
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&([a-zA-Z0-9]+);/g, (full, name) => NAMED_ENTITIES[name] ?? full);
}

function sanitizeText(value) {
  if (typeof value !== "string") return "";
  const withBreaks = value
    .replace(/<\s*br\s*\/?>/gi, ", ")
    .replace(/<\/\s*(li|p|div|tr|h[1-6])\s*>/gi, " · ")
    .replace(/<[^>]*>/g, " ");
  return decodeHtmlEntities(withBreaks)
    .replace(/[<>]/g, "")
    .replace(/\s*·\s*(·\s*)+/g, " · ")
    .replace(/^[\s·,]+|[\s·,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateClean(text, maxLen) {
  if (!text || text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen).replace(/\s+\S*$/, "").trim();
  return `${sliced || text.slice(0, maxLen)}…`;
}

function toSlug(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/\.html$/i, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function pickAttr(attrs, keys) {
  if (!attrs || typeof attrs !== "object") return "";
  for (const key of keys) {
    const val = attrs[key];
    if (typeof val === "string" && val.trim() && val !== "no_selection") {
      const cleaned = sanitizeText(val);
      if (cleaned && cleaned !== "no_selection") return cleaned;
    }
  }
  return "";
}

function resolveImage(filterable, attrs, fallbackImage) {
  const candidates = [
    filterable?.thumbnail,
    attrs?.image,
    attrs?.thumbnail,
    attrs?.ads_base_image,
  ];
  for (const raw of candidates) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "no_selection") continue;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return `https://cdn2.cellphones.com.vn/insecure/rs:fill:358:358/q:90/plain/https://cellphones.com.vn/media/catalog/product${normalizedPath}`;
  }
  return fallbackImage;
}

function inferBrand(general) {
  const direct = sanitizeText(general?.manufacturer || "");
  if (direct && !/^khác$/i.test(direct)) return direct;
  const cats = Array.isArray(general?.categories) ? general.categories : [];
  const skip = new Set([
    "Phụ kiện",
    "Camera",
    "Màn hình",
    "Đồng hồ thông minh",
    "Điện thoại",
    "Laptop",
    "Máy tính bảng",
    "PC",
  ]);
  const brandCat = cats.find(
    (c) =>
      c &&
      typeof c.name === "string" &&
      c.level >= 3 &&
      c.name.trim().length >= 2 &&
      !skip.has(c.name.trim()),
  );
  return brandCat ? sanitizeText(brandCat.name) : "";
}

function buildSpecs(product, group, brand) {
  const general = product.general || {};
  const attrs = general.attributes || {};
  const filterable = product.filterable || {};
  const specs = [];

  const screenParts = [
    pickAttr(attrs, ["display_type"]),
    pickAttr(attrs, ["display_size"]),
    pickAttr(attrs, ["display_resolution"]),
  ].filter(Boolean);
  if (screenParts.length) {
    specs.push(["Màn hình", truncateClean(screenParts.join(", "), 90)]);
  }

  const cpu = pickAttr(attrs, ["chipset", "cpu", "laptop_cpu"]);
  if (cpu) specs.push(["Vi xử lý", truncateClean(cpu, 80)]);

  const gpu = pickAttr(attrs, ["gpu", "laptop_vga_filter"]);
  if (gpu) specs.push(["Đồ họa", truncateClean(gpu, 80)]);

  const ram = pickAttr(attrs, ["ram", "laptop_ram"]);
  if (ram) specs.push(["RAM", truncateClean(ram, 45)]);

  const storage = pickAttr(attrs, ["storage", "hdd_sdd", "rom"]);
  if (storage) specs.push(["Bộ nhớ", truncateClean(storage, 60)]);

  const rearCam = pickAttr(attrs, ["camera_primary"]);
  if (rearCam) specs.push(["Camera sau", truncateClean(rearCam, 120)]);

  const frontCam = pickAttr(attrs, ["camera_secondary"]);
  if (frontCam) specs.push(["Camera trước", truncateClean(frontCam, 90)]);

  const battery = pickAttr(attrs, ["battery"]);
  if (battery) specs.push(["Pin", truncateClean(battery, 75)]);

  const dimensions = pickAttr(attrs, ["dimensions"]);
  if (dimensions) specs.push(["Kích thước", truncateClean(dimensions, 60)]);

  const conn = [
    pickAttr(attrs, ["os_version"]),
    pickAttr(attrs, ["bluetooth"]),
  ]
    .filter(Boolean)
    .join(" · ");
  if (conn) specs.push(["Kết nối / HĐH", truncateClean(conn, 80)]);

  if (specs.length < 2) {
    if (brand) specs.push(["Thương hiệu", brand]);
    const subCats = (Array.isArray(general.categories) ? general.categories : [])
      .map((c) => sanitizeText(c?.name || ""))
      .filter((name) => name && name !== group && name !== brand);
    if (subCats.length) {
      specs.push(["Phân loại", truncateClean(subCats.slice(0, 2).join(" · "), 75)]);
    }
    const sku = sanitizeText(general.sku || "");
    if (sku) specs.push(["Mã SKU", sku]);
    const delivery = sanitizeText(filterable?.delivery_badge?.label || "");
    if (delivery) specs.push(["Giao hàng", delivery]);
  }

  if (specs.length < 2) {
    specs.push(["Danh mục", group]);
    if (specs.length < 2) specs.push(["Bảo hành", "Chính hãng CellphoneHUST"]);
  }

  return specs.slice(0, 6);
}

const usedIds = new Set(RESERVED_IDS);
const catalog = [];

for (const source of SOURCES) {
  const filePath = resolve(rawDir, source.file);
  const parsed = JSON.parse(readFileSync(filePath, "utf8"));
  const items = Array.isArray(parsed?.data?.products) ? parsed.data.products : [];

  for (const item of items) {
    const general = item?.general ?? {};
    const filterable = item?.filterable ?? {};
    const attrs = general.attributes ?? {};

    const name = sanitizeText(general.name || filterable.name || "");
    if (!name) continue;

    let baseId = toSlug(general.url_key || general.url_path || general.sku || name);
    if (!baseId) baseId = `sp-${general.product_id || catalog.length + 1}`;
    let id = baseId;
    if (usedIds.has(id)) {
      id = `${baseId}-${general.product_id || catalog.length + 1}`;
    }
    while (usedIds.has(id)) {
      id = `${id}-x`;
    }
    usedIds.add(id);

    const rawPrice = Number(
      filterable.display_price || filterable.special_price || filterable.price || 0,
    );
    const rootPrice = Number(
      filterable.display_root_price || filterable.price || 0,
    );
    const price =
      Number.isFinite(rawPrice) && rawPrice > 0
        ? Math.round(rawPrice)
        : Number.isFinite(rootPrice) && rootPrice > 0
          ? Math.round(rootPrice)
          : 990000;
    const originalPrice =
      Number.isFinite(rootPrice) && rootPrice > price
        ? Math.round(rootPrice)
        : undefined;

    const brand = inferBrand(general);
    const specs = buildSpecs(item, source.group, brand);
    const summary = truncateClean(
      specs
        .slice(0, 2)
        .map(([, val]) => val)
        .join(" · ") || `${source.group}${brand ? ` · ${brand}` : ""}`,
      75,
    );

    const ksp = pickAttr(attrs, ["key_selling_points"]);
    const description = ksp
      ? truncateClean(ksp, 240)
      : `${name} thuộc nhóm ${source.group}${brand ? ` (${brand})` : ""}, cấu hình ${specs
          .slice(0, 3)
          .map(([k, v]) => `${k.toLowerCase()} ${v}`)
          .join(", ")}.`;

    const box =
      truncateClean(pickAttr(attrs, ["included_accessories"]), 120) ||
      "Sản phẩm chính hãng, phụ kiện tiêu chuẩn và hướng dẫn sử dụng";

    const reviewCount = Number(general?.review?.total_count || 0);
    const ratingVal = Number(general?.review?.average_rating || 0);

    const entry = {
      id,
      name,
      group: source.group,
      price,
      ...(originalPrice ? { originalPrice } : {}),
      ...(brand ? { brand } : {}),
      image: resolveImage(filterable, attrs, source.fallbackImage),
      fallbackImage: source.fallbackImage,
      summary,
      description,
      specs,
      box,
      ...(reviewCount > 0 && ratingVal > 0
        ? {
            rating: Number(ratingVal.toFixed(1)),
            reviewCount,
          }
        : {}),
    };
    catalog.push(entry);
  }
}

mkdirSync(dirname(outPath), { recursive: true });
const json = `${JSON.stringify(catalog, null, 2)}\n`;
writeFileSync(outPath, json, "utf8");
console.log(
  `Generated ${catalog.length} products -> ${outPath} (${(Buffer.byteLength(json, "utf8") / 1024).toFixed(1)} kB)`,
);
