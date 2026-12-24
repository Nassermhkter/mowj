import * as THREE from "three";

export type PieceTexture = {
  tex: THREE.Texture;
  /** width / height of the picture */
  aspect: number;
  /** Low-res alpha mask for picking (only the visible cloth counts as a hit). */
  alpha: Uint8ClampedArray | null;
  aw: number;
  ah: number;
};

const pieceCache = new Map<string, Promise<PieceTexture | null>>();
const tiledCache = new Map<string, Promise<THREE.Texture | null>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image failed: ${url}`));
    img.src = url;
  });
}

/** Uploaded pictures live in project storage; read them through our own origin so WebGL may use them. */
export function sameOriginUrl(url: string) {
  if (url.startsWith("/manus-storage/")) return `/api/piece-image/${url.slice("/manus-storage/".length)}`;
  return url;
}

export function loadPieceTexture(url: string, maxSize: number): Promise<PieceTexture | null> {
  const key = `${url}@${maxSize}`;
  let p = pieceCache.get(key);
  if (!p) {
    p = loadImage(sameOriginUrl(url))
      .then(img => {
        let source: HTMLImageElement | HTMLCanvasElement = img;
        const big = Math.max(img.naturalWidth, img.naturalHeight);
        if (big > maxSize) {
          const s = maxSize / big;
          const c = document.createElement("canvas");
          c.width = Math.round(img.naturalWidth * s);
          c.height = Math.round(img.naturalHeight * s);
          c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
          source = c;
        }
        const tex = new THREE.Texture(source);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.needsUpdate = true;
        const aspect = img.naturalWidth / img.naturalHeight;
        let alpha: Uint8ClampedArray | null = null;
        const aw = 48;
        const ah = Math.max(8, Math.round(aw / aspect));
        try {
          const c = document.createElement("canvas");
          c.width = aw;
          c.height = ah;
          const ctx = c.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(img, 0, 0, aw, ah);
          const data = ctx.getImageData(0, 0, aw, ah).data;
          alpha = new Uint8ClampedArray(aw * ah);
          for (let i = 0; i < aw * ah; i++) alpha[i] = data[i * 4 + 3];
        } catch {
          alpha = null;
        }
        return { tex, aspect, alpha, aw, ah };
      })
      .catch(err => {
        console.warn("[Showroom]", err);
        return null;
      });
    pieceCache.set(key, p);
  }
  return p;
}

export function loadTiled(url: string, opts: { srgb?: boolean; repeat?: [number, number] } = {}): Promise<THREE.Texture | null> {
  const key = `${url}|${opts.srgb ? 1 : 0}|${opts.repeat?.join("x") ?? ""}`;
  let p = tiledCache.get(key);
  if (!p) {
    p = loadImage(url)
      .then(img => {
        const tex = new THREE.Texture(img);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
        tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        return tex;
      })
      .catch(() => null);
    tiledCache.set(key, p);
  }
  return p;
}

/** Alpha at a uv (0..1, v up) from the low-res mask; 255 when unknown. */
export function alphaAt(t: PieceTexture | null, u: number, v: number) {
  if (!t?.alpha) return 255;
  const x = Math.min(t.aw - 1, Math.max(0, Math.floor(u * t.aw)));
  const y = Math.min(t.ah - 1, Math.max(0, Math.floor((1 - v) * t.ah)));
  return t.alpha[y * t.aw + x];
}

let blobTex: THREE.Texture | null = null;
/** Soft round contact shadow used under pieces that stand on a shelf. */
export function contactShadowTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 32, 2, 64, 32, 62);
  g.addColorStop(0, "rgba(0,0,0,0.75)");
  g.addColorStop(0.45, "rgba(0,0,0,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.save();
  ctx.scale(1, 0.5);
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}
