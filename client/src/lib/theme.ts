import { brand } from "@shared/brand.config";

/** Writes the brand colours and fonts from shared/brand.config.ts into CSS variables. */
export function applyTheme() {
  const root = document.documentElement.style;
  const c = brand.theme.colors;
  const map: Record<string, string> = {
    "--plaster": c.plaster,
    "--plaster-deep": c.plasterDeep,
    "--paper": c.paper,
    "--oak": c.oak,
    "--oak-deep": c.oakDeep,
    "--brass": c.brass,
    "--ink": c.ink,
    "--ink-soft": c.inkSoft,
    "--rust": c.rust,
    "--kraft": c.kraft,
    "--floor": c.floor,
    "--font-display-family": `"${brand.theme.fonts.display}", Georgia, serif`,
    "--font-ui-family": `"${brand.theme.fonts.ui}", system-ui, sans-serif`,
  };
  for (const [k, v] of Object.entries(map)) root.setProperty(k, v);
}
