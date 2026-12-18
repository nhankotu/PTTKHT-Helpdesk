import type { ReactNode } from "react";
import {
  MobileOutlined,
  AudioOutlined,
  CameraOutlined,
  ClockCircleOutlined,
  DesktopOutlined,
  LaptopOutlined,
  TabletOutlined,
} from "@ant-design/icons";
export const CATEGORY_ICONS: Record<string, ReactNode> = {
  "Điện thoại": <MobileOutlined aria-hidden="true" />,
  Laptop: <LaptopOutlined aria-hidden="true" />,
  "Máy tính bảng": <TabletOutlined aria-hidden="true" />,
  PC: <DesktopOutlined aria-hidden="true" />,
  "Màn hình": <DesktopOutlined aria-hidden="true" />,
  "Đồng hồ": <ClockCircleOutlined aria-hidden="true" />,
  Camera: <CameraOutlined aria-hidden="true" />,
  "Âm thanh": <AudioOutlined aria-hidden="true" />,
};

export function handleImgError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallback: string,
) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = "1";
  img.src = fallback;
}
