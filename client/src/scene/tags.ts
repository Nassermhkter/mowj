import { brand } from "@shared/brand.config";
import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

/** Kraft hang tag with a brass eyelet and one word ("Sold" / "On hold"), drawn once on a canvas. */
export function statusTagTexture(label: string, color: string, kraft: HTMLImageElement | null) {
  const key = `${label}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 320;
  const H = 180;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const cut = 46;
  ctx.beginPath();
  ctx.moveTo(cut, 6);
  ctx.lineTo(W - 14, 6);
  ctx.quadraticCurveTo(W - 6, 6, W - 6, 14);
  ctx.lineTo(W - 6, H - 14);
  ctx.quadraticCurveTo(W - 6, H - 6, W - 14, H - 6);
  ctx.lineTo(cut, H - 6);
  ctx.lineTo(6, H / 2 + 30);
  ctx.lineTo(6, H / 2 - 30);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = brand.theme.colors.kraft;
  ctx.fillRect(0, 0, W, H);
  if (kraft) {
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.9;
    ctx.drawImage(kraft, 0, 0, W * 1.6, W * 1.6);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
  // eyelet
  ctx.beginPath();
  ctx.arc(40, H / 2, 15, 0, Math.PI * 2);
  ctx.fillStyle = brand.theme.colors.brass;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(40, H / 2, 8, 0, Math.PI * 2);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  // word
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const size = label.length > 5 ? 64 : 84;
  ctx.font = `italic 600 ${size}px ${brand.theme.fonts.display}, Georgia, serif`;
  ctx.fillText(label, W / 2 + 22, H / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

export const TAG_ASPECT = 320 / 180;
