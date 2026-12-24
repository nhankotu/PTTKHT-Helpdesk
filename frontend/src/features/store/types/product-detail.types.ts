import type { SyntheticEvent } from "react";
import type { Product } from "../catalog";

export type CommentItem = {
  id: number;
  text: string;
  time: string;
  author: string;
};

export type VariantOption = {
  id: string;
  label: string;
  price?: number;
  originalPrice?: number;
};

export type ColorOption = {
  id: string;
  label: string;
  image?: string;
  price?: number;
  originalPrice?: number;
};

export type BranchItem = {
  id: string;
  address: string;
  phone: string;
};

export type AccessoryItem = {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image?: string;
  badge?: string;
};

export type WarrantyItem = {
  id: string;
  title: string;
  price: number;
  featured?: boolean;
};

export type BundleItem = {
  id: string;
  title: string;
  subtitle: string;
  image?: string;
};

export type ExtendedProduct = Product & {
  rating?: number;
  reviewCount?: number;
  videoThumbnail?: string;
  gallery?: string[];
  variants?: VariantOption[];
  colors?: ColorOption[];
  promotions?: string[];
  tradeInPrice?: number;
  tradeInBonus?: number;
  branches?: BranchItem[];
  addOns?: BundleItem[];
  accessories?: AccessoryItem[];
  warrantyPackages?: WarrantyItem[];
};

export function createImageFallback(fallbackSrc: string) {
  return (e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    img.src = fallbackSrc;
  };
}
