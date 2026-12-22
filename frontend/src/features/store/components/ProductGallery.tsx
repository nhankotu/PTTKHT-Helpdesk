import { Image } from "antd";
import {
  ExpandOutlined,
  LeftOutlined,
  RightOutlined,
  StarFilled,
} from "@ant-design/icons";
import { createImageFallback } from "../types/product-detail.types";

type ProductGalleryProps = {
  name: string;
  thumbs: string[];
  activeThumbIdx: number;
  fallbackImage: string;
  onSelectThumb: (idx: number) => void;
};

export function ProductGallery({
  name,
  thumbs,
  activeThumbIdx,
  fallbackImage,
  onSelectThumb,
}: ProductGalleryProps) {
  const onError = createImageFallback(fallbackImage);
  const currentSrc = thumbs[activeThumbIdx] || fallbackImage;

  return (
    <>
      <div className="pd-cps-stage">
        <Image
          alt={name}
          src={currentSrc}
          fallback={fallbackImage}
          referrerPolicy="no-referrer"
          preview={{
            cover: (
              <>
                <ExpandOutlined /> Phóng to ảnh
              </>
            ),
          }}
        />
      </div>

      <div className="pd-cps-thumbs-wrap">
        <button
          type="button"
          className="pd-thumb-nav"
          aria-label="Ảnh trước"
          onClick={() =>
            onSelectThumb((activeThumbIdx - 1 + thumbs.length) % thumbs.length)
          }
        >
          <LeftOutlined />
        </button>
        <div className="pd-cps-thumbs">
          <button
            type="button"
            className="pd-thumb-tile pd-thumb-special"
            onClick={() => onSelectThumb(0)}
          >
            <span className="pd-play-badge">▶</span>
            <small>Video</small>
          </button>
          <a
            href="#tong-quan"
            className="pd-thumb-tile pd-thumb-special text-center"
          >
            <StarFilled />
            <small className="px-2">Tính năng nổi bật</small>
          </a>
          {thumbs.map((src, idx) => (
            <button
              type="button"
              key={`${src}-${idx}`}
              className={`pd-thumb-tile ${activeThumbIdx === idx ? "is-selected" : ""}`}
              onClick={() => onSelectThumb(idx)}
            >
              <img
                src={src}
                alt={`${name} ${idx + 1}`}
                referrerPolicy="no-referrer"
                onError={onError}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="pd-thumb-nav"
          aria-label="Ảnh tiếp theo"
          onClick={() => onSelectThumb((activeThumbIdx + 1) % thumbs.length)}
        >
          <RightOutlined />
        </button>
      </div>
    </>
  );
}
