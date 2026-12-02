/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { StoreAppearance } from "../types";

export const DEFAULT_APPEARANCE: StoreAppearance = {
  logo_url: "", // يأتي من قاعدة البيانات (store_appearance) عبر /api/appearance
  theme_mode: "system",
  primary_color: "#0936AD",
  cat_columns_desktop: 4,
  cat_columns_mobile: 3,
  cat_image_ratio: "1:1",
  sub_columns_desktop: 4,
  sub_columns_mobile: 3,
  sub_image_ratio: "1:1",
  subsub_columns_desktop: 4,
  subsub_columns_mobile: 3,
  subsub_image_ratio: "1:1",
  prod_columns_desktop: 4,
  prod_columns_mobile: 1,
  prod_image_ratio: "1:1",
  pay_columns_desktop: 4,
  pay_columns_mobile: 4,
  pay_image_ratio: "1:1",
  checkout_mode: "page",
  default_home_mode: "categories",
  loading_spinner_type: "pixel",
  item_card_style: "card",
  search_enabled: true,
  marquee_enabled: false,
  marquee_text: "",
  font_scale: 100,
  font_size_cat: null,
  font_size_sub: null,
  font_size_subsub: null,
  font_size_prod: null,
  font_size_pay: null,
  element_colors: {},
  category_search_enabled: true,
  floating_support_enabled: true,
  floating_social_enabled: true,
  social_links: [],
  bottom_nav_style: "classic",
  header_style: "classic",
  ui_style: "classic",
  store_name: "",
};

const RATIO_CLASS: Record<string, string> = {
  "1:1": "aspect-square",
  "4:3": "aspect-[4/3]",
  "3:4": "aspect-[3/4]",
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16]",
};

export const ratioToClass = (ratio: string): string => RATIO_CLASS[ratio] || "aspect-square";

/**
 * يُرجع صنوف "بطاقة" العنصر (خلفية بيضاء/سوداء حسب الوضع + حدود + ظل) أو سلسلة فارغة حسب
 * اختيار الأدمن (مع بطاقة / بدون بطاقة) بمظهر المتجر — تُستخدم لبطاقات الأقسام (بكل مستوياتها)
 * وطرق الدفع والمنتجات. الخلفية البيضاء تتحول تلقائياً لسوداء بالوضع الليلي عبر القاعدة
 * العامة `.dark .bg-white { @apply bg-black; }` في index.css، فلا حاجة لتمييز الوضع هنا.
 */
export const itemCardChrome = (appearance: Pick<StoreAppearance, "item_card_style">, chrome: string): string =>
  appearance.item_card_style === "plain" ? "" : chrome;

/**
 * فراغ الشبكة بين العناصر: عند وجود بطاقات يبقى الفراغ المعتاد، وعند «بدون بطاقات» يصير فراغاً
 * قصيراً جداً بين الصور حتى تتقارب وتكبر بصرياً.
 */
export const itemGapClass = (appearance: Pick<StoreAppearance, "item_card_style">, normal = "gap-3"): string =>
  appearance.item_card_style === "plain" ? "gap-1" : normal;

const COLS_CLASS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
};

/** Builds a responsive Tailwind grid class string from mobile/desktop column counts. */
export const gridColsClass = (mobile: number, desktop: number): string =>
  `${COLS_CLASS[mobile] || "grid-cols-3"} sm:${COLS_CLASS[desktop] || "sm:grid-cols-4"}`;

const hexToRgb = (hex: string): string => {
  const clean = hex.replace("#", "");
  const bigint = parseInt(clean, 16);
  if (Number.isNaN(bigint) || clean.length !== 6) return "9 54 173";
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `${r} ${g} ${b}`;
};

const shade = (hex: string, percent: number): string => {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  let r = (num >> 16) + Math.round(255 * percent);
  let g = ((num >> 8) & 0x00ff) + Math.round(255 * percent);
  let b = (num & 0x0000ff) + Math.round(255 * percent);
  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

/** Relative luminance (0 = black, 1 = white) used to pick a readable contrast color. */
const luminance = (hex: string): number => {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 1;
  const num = parseInt(clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

/**
 * Picks black or white — whichever gives better contrast against the given
 * background color. Works for ANY brand color, not just pure black/white.
 */
const contrastColor = (hex: string): string => (luminance(hex) > 0.55 ? "#000000" : "#ffffff");

/**
 * If the admin's chosen brand color would be invisible against the current
 * page background (e.g. white brand on a white light-mode page, or black
 * brand on a black dark-mode page), nudge it to a visible shade instead.
 * Any color that already contrasts fine with the background passes through
 * completely unchanged.
 */
const resolvePrimaryForMode = (hex: string, mode: "light" | "dark"): string => {
  const clean = hex.trim().toLowerCase();
  const isBlack = clean === "#000000" || clean === "#000";
  const isWhite = clean === "#ffffff" || clean === "#fff";

  if (mode === "dark" && isBlack) return "#ffffff"; // black would vanish on black dark bg
  if (mode === "light" && isWhite) return "#000000"; // white would vanish on white light bg
  return hex;
};

/** يحدّث أيقونة التبويب (favicon) و apple-touch-icon من لوغو المتجر المخزّن في قاعدة البيانات. */
const applyLogoToDocument = (logo?: string | null) => {
  if (!logo || typeof document === "undefined") return;
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')
    .forEach((l) => { l.href = logo; });
};

/** Applies theme mode + primary color as CSS variables / class on <html>. */
export const applyThemeToDocument = (appearance: StoreAppearance) => {
  const root = document.documentElement;
  applyLogoToDocument(appearance.logo_url);

  // The user's own choice (saved locally via the UI toggle) always takes
  // priority over the admin's default. Only fall back to the admin's
  // theme_mode when the user has never made a choice.
  const userTheme = localStorage.getItem("theme");
  let resolvedMode: "light" | "dark" = "light";
  if (userTheme === "dark" || userTheme === "light") {
    resolvedMode = userTheme;
  } else if (appearance.theme_mode === "dark") {
    resolvedMode = "dark";
  } else if (appearance.theme_mode === "system") {
    resolvedMode = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  root.classList.toggle("dark", resolvedMode === "dark");
  root.setAttribute("data-ui", appearance.ui_style === "modern" ? "modern" : "classic");

  // If the admin's chosen color is pure black or white, resolve it per the
  // active mode (black -> white in dark mode, white -> black in light mode).
  // Any other color passes through unchanged.
  const resolvedPrimary = resolvePrimaryForMode(appearance.primary_color, resolvedMode);

  // Text/icon color placed ON TOP of a brand-colored surface (buttons,
  // badges, active nav items, etc). Computed from real luminance so it is
  // always readable no matter which color the admin picked.
  const resolvedContrast = contrastColor(resolvedPrimary);

  // "Light/soft" tint backgrounds (bg-brand-light, border-brand-soft, ...) are meant to be
  // paired with text-brand on top of them. The old approach always lightened the brand color
  // toward white — but if the brand color gets nudged to white for dark mode (see
  // resolvePrimaryForMode above), "lightening" white stays white, and text-brand (also white)
  // becomes invisible on it. Mixing a small percentage of the brand color into the CURRENT
  // MODE's neutral background (white in light mode, black in dark mode) instead guarantees the
  // tint always contrasts with the actual brand-colored text sitting on top of it.
  const neutralBase = resolvedMode === "dark" ? "#000000" : "#ffffff";
  const brandLightMix = `color-mix(in srgb, ${resolvedPrimary} 15%, ${neutralBase})`;
  const brandSoftMix = `color-mix(in srgb, ${resolvedPrimary} 25%, ${neutralBase})`;

  // The UI reads --brand / --brand-dark AND Tailwind's --color-brand token
  // (used by utility classes like bg-brand, text-brand, bg-brand-light).
  // All must be updated or the admin's saved color never reaches the UI.
  root.style.setProperty("--brand", resolvedPrimary);
  root.style.setProperty("--brand-dark", shade(resolvedPrimary, -0.15));
  root.style.setProperty("--color-brand", resolvedPrimary);
  root.style.setProperty("--color-brand-light", brandLightMix);
  root.style.setProperty("--color-brand-soft", brandSoftMix);
  root.style.setProperty("--brand-light", brandLightMix);
  root.style.setProperty("--brand-soft", brandSoftMix);
  root.style.setProperty("--color-primary", resolvedPrimary);
  root.style.setProperty("--color-primary-rgb", hexToRgb(resolvedPrimary));
  root.style.setProperty("--brand-contrast", resolvedContrast);

  // Sidebar/drawer header background: must always read as a DARKER version
  // of the site color, identically in light and dark mode (no mode-based
  // flip). If the raw brand color is itself near-black or near-white (so a
  // "darker" version would just be black or invisible), fall back to a
  // neutral dark gray instead of pure black/white.
  const rawPrimary = appearance.primary_color.trim().toLowerCase();
  const rawLum = luminance(rawPrimary.length === 7 || rawPrimary.length === 4 ? rawPrimary : "#000000");
  let drawerHeaderColor: string;
  if (rawLum < 0.06 || rawLum > 0.94) {
    // near-black or near-white brand color -> neutral dark gray
    drawerHeaderColor = "#3f3f46";
  } else {
    drawerHeaderColor = shade(rawPrimary, -0.35);
  }
  root.style.setProperty("--drawer-header", drawerHeaderColor);
  root.style.setProperty("--drawer-header-contrast", contrastColor(drawerHeaderColor));

  // ===== حجم الخط العام + أحجام مخصصة لكل قسم =====
  const scale = Number(appearance.font_scale) || 100;
  root.style.setProperty("--font-scale", `${scale}%`);
  root.style.fontSize = `${scale}%`; // يُطبَّق على كامل الموقع عبر وحدات rem

  const setFontVar = (name: string, val: number | null | undefined) => {
    if (val && Number(val) > 0) root.style.setProperty(name, `${val}px`);
    else root.style.removeProperty(name);
  };
  setFontVar("--font-size-cat", appearance.font_size_cat);
  setFontVar("--font-size-sub", appearance.font_size_sub);
  setFontVar("--font-size-subsub", appearance.font_size_subsub);
  setFontVar("--font-size-prod", appearance.font_size_prod);
  setFontVar("--font-size-pay", appearance.font_size_pay);

  // ===== ألوان مخصصة لعناصر محددة (اسم القسم، السعر، الرصيد...) =====
  const colors = (appearance.element_colors && typeof appearance.element_colors === "object") ? appearance.element_colors : {};
  for (const key of ELEMENT_COLOR_KEYS) {
    const v = typeof colors[key] === "string" ? colors[key].trim() : "";
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
      root.style.setProperty(`--clr-${key}`, v);
      root.setAttribute(`data-clr-${key}`, "1");
    } else {
      root.style.removeProperty(`--clr-${key}`);
      root.removeAttribute(`data-clr-${key}`);
    }
  }
};

/** مفاتيح العناصر القابلة لتخصيص اللون (تقابل قواعد CSS في index.css) */
export const ELEMENT_COLOR_KEYS = ["cat-name", "sub-name", "subsub-name", "prod-name", "pay-name", "prod-price", "balance", "title"] as const;

/**
 * Fetches the storefront appearance settings (logo, theme, colors, grid config)
 * from the public API and applies the theme/color globally. Falls back to safe
 * defaults on failure so the storefront never breaks or flickers.
 */
/**
 * Tracks whether the viewport is below Tailwind's `sm` breakpoint (640px),
 * so admin column settings can be applied per the correct mobile/desktop value.
 */
export function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : true
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 639px)");
    const handler = () => setIsMobile(mq.matches);
    handler();
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isMobile;
}

export function useStoreAppearance(): { appearance: StoreAppearance; loading: boolean } {
  const [appearance, setAppearance] = useState<StoreAppearance>(DEFAULT_APPEARANCE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Apply whatever was cached from the previous visit immediately, before
    // the network request resolves, so there is nothing left to flash.
    try {
      const cachedRaw = localStorage.getItem("saraqib_store_appearance_cache");
      if (cachedRaw) {
        const cached: StoreAppearance = { ...DEFAULT_APPEARANCE, ...JSON.parse(cachedRaw) };
        setAppearance(cached);
        applyThemeToDocument(cached);
      }
    } catch (e) {
      // ignore malformed cache
    }

    const fetchAppearance = async () => {
      try {
        const res = await fetch("/api/appearance");
        if (!res.ok) throw new Error(`Failed to fetch appearance: ${res.status}`);
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          throw new Error("Expected JSON response from appearance API");
        }
        const data = await res.json();
        if (cancelled) return;
        const merged: StoreAppearance = { ...DEFAULT_APPEARANCE, ...data };
        setAppearance(merged);
        applyThemeToDocument(merged);
        try {
          localStorage.setItem("saraqib_store_appearance_cache", JSON.stringify(merged));
        } catch (e) {
          // ignore storage quota / privacy-mode errors
        }
      } catch (e) {
        if (!cancelled) applyThemeToDocument(DEFAULT_APPEARANCE);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchAppearance();

    let mediaQuery: MediaQueryList | null = null;
    const handleSystemChange = () => applyThemeToDocument(appearance);
    if (window.matchMedia) {
      mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      mediaQuery.addEventListener("change", handleSystemChange);
    }

    return () => {
      cancelled = true;
      mediaQuery?.removeEventListener("change", handleSystemChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { appearance, loading };
}
