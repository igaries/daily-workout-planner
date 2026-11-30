import { THEME_PRESETS } from "./types";

export function resolveTheme(theme: string): { hue: number; chroma: number } {
  const custom = /^custom:([\d.]+):([\d.]+)$/.exec(theme);
  if (custom) {
    return {
      hue: Number(custom[1]),
      chroma: Math.min(1.5, Math.max(0.2, Number(custom[2]))),
    };
  }
  const preset = THEME_PRESETS.find((p) => p.id === theme);
  return { hue: preset?.hue ?? 147, chroma: 0.12 };
}

export function applyTheme(theme: string): void {
  if (typeof document === "undefined") return;
  const { hue, chroma } = resolveTheme(theme);
  const root = document.documentElement;
  root.style.setProperty("--theme-hue", String(hue));
  root.style.setProperty("--theme-chroma", String(chroma));
  // Drive Tailwind theme tokens via CSS variables already used in index.css
  root.style.setProperty(
    "--color-primary",
    `oklch(0.45 ${chroma} ${hue})`,
  );
  root.style.setProperty(
    "--color-ring",
    `oklch(0.45 ${chroma} ${hue})`,
  );
  root.style.setProperty(
    "--color-background",
    `oklch(0.985 ${chroma * 0.08} ${hue})`,
  );
  root.style.setProperty(
    "--color-border",
    `oklch(0.88 ${chroma * 0.15} ${hue})`,
  );
}
