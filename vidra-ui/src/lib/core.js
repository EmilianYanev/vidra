import React, { createContext, useContext } from "react";

export const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export const C = {
  bgPage: "var(--c-bg-page)", bgMap: "var(--c-bg-map)", bgPanel: "var(--c-bg-panel)",
  bgElevated: "var(--c-bg-elevated)", bgHover: "var(--c-bg-hover)",
  divider: "var(--c-divider)", dividerStrong: "var(--c-divider-strong)",
  textPrimary: "var(--c-text-primary)", textSecondary: "var(--c-text-secondary)",
  textTertiary: "var(--c-text-tertiary)", textQuat: "var(--c-text-quat)",
  accent: "var(--c-accent)", live: "var(--c-live)", warn: "var(--c-warn)",
  critical: "var(--c-critical)", info: "var(--c-info)"
};

export const MAGMA_DARK = ["#1C1044", "#451077", "#721F81", "#9F2F7F", "#CD4071", "#F1605D", "#FD9668"];
export const MAGMA_LIGHT = ["#FCFDBF", "#FEB078", "#F1605D", "#CD4071", "#9F2F7F", "#721F81", "#451077"];

export const FONTS = {
  sans: `"IBM Plex Sans", "Helvetica Neue", -apple-system, sans-serif`,
  mono: `"JetBrains Mono", "IBM Plex Mono", "SF Mono", Consolas, monospace`,
  display: `"IBM Plex Sans", sans-serif`,
};

export const CITIES = [
  {
    key: "Pleven", label: "Pleven", country: "BG", flag: "🇧🇬",
    lng: 24.6151, lat: 43.4170, zoom: 13.2,
    bbox: [[24.55, 43.36], [24.69, 43.46]],
    nrw: 0.61, risk: 0.92, tier: 0,
    reservoir: "Cherni Osam",
    blurb: "60%+ NRW. ILI 7.43 against EU threshold 2.0. Asbestos-cement mains.",
  },
  {
    key: "Sofia", label: "Sofia", country: "BG", flag: "🇧🇬",
    lng: 23.3219, lat: 42.6977, zoom: 12.5,
    bbox: [[23.20, 42.60], [23.50, 42.78]],
    nrw: 0.55, risk: 0.78, tier: 0,
    reservoir: "Iskar Reservoir",
    blurb: "Capital network — Sofiyska voda concession. Mixed eras, large transmission mains.",
  },
  {
    key: "Lovech", label: "Lovech", country: "BG", flag: "🇧🇬",
    lng: 24.7141, lat: 43.1370, zoom: 13.2,
    bbox: [[24.65, 43.10], [24.78, 43.18]],
    nrw: 0.58, risk: 0.86, tier: 0,
    reservoir: "Sopot Reservoir",
    blurb: "1960s–70s asbestos mains. Chronic main-pipe leakage profile.",
  },
  {
    key: "Pernik", label: "Pernik", country: "BG", flag: "🇧🇬",
    lng: 23.0379, lat: 42.6051, zoom: 13.2,
    bbox: [[22.97, 42.57], [23.10, 42.65]],
    nrw: 0.50, risk: 0.84, tier: 0,
    reservoir: "Studena Dam",
    blurb: "2019–2020 Studena Dam crisis. Network losses amplified supply collapse.",
  },
  {
    key: "Dobrich", label: "Dobrich", country: "BG", flag: "🇧🇬",
    lng: 27.8270, lat: 43.5717, zoom: 13.2,
    bbox: [[27.76, 43.54], [27.90, 43.61]],
    nrw: 0.65, risk: 0.89, tier: 0,
    reservoir: "Odartsi Reservoir",
    blurb: "Worst loss rates in BG. Heavy reliance on deep groundwater wells.",
  },
  {
    key: "London", label: "London", country: "GB", flag: "🇬🇧",
    lng: -0.1278, lat: 51.5074, zoom: 11.8,
    bbox: [[-0.25, 51.46], [0.00, 51.56]],
    nrw: 0.24, risk: 0.71, tier: 1,
    reservoir: "Queen Mary Reservoir",
    blurb: "Thames Water — Victorian-era cast iron, billions of litres lost daily.",
  },
  {
    key: "Sicily", label: "Sicily / Catania", country: "IT", flag: "🇮🇹",
    lng: 15.0830, lat: 37.5079, zoom: 11.5,
    bbox: [[14.95, 37.45], [15.20, 37.58]],
    nrw: 0.40, risk: 0.78, tier: 1,
    reservoir: "Pozzillo",
    blurb: "~40% NRW. Recurring drought. Aqueducts bursting into dry farmland.",
  },
  {
    key: "Andalusia", label: "Andalusia / Sevilla", country: "ES", flag: "🇪🇸",
    lng: -5.9845, lat: 37.3891, zoom: 12.0,
    bbox: [[-6.07, 37.32], [-5.88, 37.45]],
    nrw: 0.25, risk: 0.82, tier: 1,
    reservoir: "Melonares",
    blurb: "Historic 2024–2025 drought. Reservoirs at multi-decade lows.",
  },
];

export const findCity = (key) => CITIES.find((c) => c.key === key) || CITIES[0];

export const fmt = {
  int: (n) => n.toLocaleString("en-US").replace(/,/g, "\u202F"),
  euro: (n) => {
    if (n >= 1e6) return `€${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `€${Math.round(n / 1e3)}k`;
    return `€${Math.round(n)}`;
  },
  eu2: (n) => `€${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
  pct: (n) => `${(n * 100).toFixed(1)}%`,
  ms: (n) => `${n.toFixed(2)}`,
  dB: (n) => `${n > 0 ? "+" : ""}${n.toFixed(1)}dB`,
};

export const clsx = (...a) => a.filter(Boolean).join(" ");

export const magmaColor = (v, stops = MAGMA_DARK) => {
  const t = Math.max(0, Math.min(1, v));
  const idx = t * (stops.length - 1);
  const lo = Math.floor(idx), hi = Math.min(stops.length - 1, lo + 1), f = idx - lo;
  const hex2 = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const [r1, g1, b1] = hex2(stops[lo]);
  const [r2, g2, b2] = hex2(stops[hi]);
  return `rgb(${Math.round(r1 + (r2 - r1) * f)}, ${Math.round(g1 + (g2 - g1) * f)}, ${Math.round(b1 + (b2 - b1) * f)})`;
};

export const ThemeContext = createContext({ theme: "dark", magma: MAGMA_DARK, toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);