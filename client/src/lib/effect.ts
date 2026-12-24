import { brand } from "@shared/brand.config";

export type StillReason =
  | "config"
  | "query"
  | "reduced-motion"
  | "save-data"
  | "no-webgl2"
  | "error"
  | "context-lost";

/** Decides up front whether the 3D showroom may run. Returns null when it may, or the reason it may not. */
export function stillReason(): StillReason | null {
  if (typeof window === "undefined") return "config";
  if (!brand.effect.enabled) return "config";
  const q = new URLSearchParams(window.location.search);
  if (q.has("still")) return "query";
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "reduced-motion";
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return "save-data";
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return "no-webgl2";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return "no-webgl2";
  }
  return null;
}

export const isPhoneViewport = () =>
  typeof window !== "undefined" && (window.innerWidth < 768 || (window.matchMedia?.("(pointer: coarse)").matches && window.innerWidth < 1024));

let tier: "low" | "normal" | null = null;
/** "low" for software renderers (no GPU): the showroom then draws cheaper shadows at 1× pixels. */
export function gpuTier() {
  if (tier) return tier;
  tier = "normal";
  // ?hq forces full quality (used when rendering the poster pictures on a software GPU)
  if (typeof location !== "undefined" && new URLSearchParams(location.search).has("hq")) return tier;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) tier = "low";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    /* keep normal */
  }
  return tier;
}
