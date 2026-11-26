import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three/webgpu";

function makeCanvas(
  width: number,
  height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(
      "Could not acquire 2D canvas context for procedural texture.",
    );
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Deterministic PRNG so textures stay crisp and reproducible across renders. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ProceduralTextures {
  birchBark: CanvasTexture;
  mossGround: CanvasTexture;
  woodPlanks: CanvasTexture;
  mossyStone: CanvasTexture;
  earthWall: CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(): ProceduralTextures {
  // 1. Birch bark: pale papery cream with dark horizontal lenticels and mossy base hints
  const [birchCanvas, bCtx] = makeCanvas(256, 256);
  const bRand = mulberry32(101);
  bCtx.fillStyle = "#ded9ce";
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = bRand() * 256;
    const x = bRand() * 256;
    const w = 12 + bRand() * 48;
    const h = 1 + bRand() * 3.5;
    const shade = bRand() > 0.72 ? "#252320" : "#5e5850";
    bCtx.fillStyle = shade;
    bCtx.globalAlpha = 0.25 + bRand() * 0.65;
    bCtx.fillRect(x, y, w, h);
  }
  bCtx.globalAlpha = 1;
  const birchBark = finalizeTexture(birchCanvas, 1, 2);

  // 2. Mossy clearing ground: forest soil + rich layered moss patches + pebbles
  const [mossCanvas, mCtx] = makeCanvas(512, 512);
  const mRand = mulberry32(202);
  mCtx.fillStyle = "#1b281c";
  mCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = mRand() * 512;
    const y = mRand() * 512;
    const r = 4 + mRand() * 24;
    const palette = ["#243a24", "#2e4d2d", "#182419", "#375933", "#2b251c"];
    mCtx.fillStyle = palette[Math.floor(mRand() * palette.length)];
    mCtx.globalAlpha = 0.22 + mRand() * 0.32;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  mCtx.globalAlpha = 1;
  const mossGround = finalizeTexture(mossCanvas, 5, 5);

  // 3. Weathered cottage floorboards
  const [woodCanvas, wCtx] = makeCanvas(512, 512);
  const wRand = mulberry32(303);
  wCtx.fillStyle = "#3c2b1e";
  wCtx.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const baseHue = 26 + (wRand() - 0.5) * 6;
    const baseLight = 18 + wRand() * 7;
    wCtx.fillStyle = `hsl(${baseHue}, 34%, ${baseLight}%)`;
    wCtx.fillRect(0, y0 + 2, 512, plankH - 3);
    // Grain streaks
    for (let g = 0; g < 35; g++) {
      wCtx.fillStyle =
        wRand() > 0.5 ? "rgba(18, 12, 7, 0.25)" : "rgba(110, 82, 54, 0.14)";
      wCtx.fillRect(0, y0 + 2 + wRand() * (plankH - 4), 512, 1 + wRand() * 2);
    }
    // Plank seam
    wCtx.fillStyle = "#140e09";
    wCtx.fillRect(0, y0, 512, 3);
    // Vertical joint
    const jointX = Math.floor(wRand() * 440) + 36;
    wCtx.fillRect(jointX, y0, 3, plankH);
  }
  const woodPlanks = finalizeTexture(woodCanvas, 3, 3);

  // 4. Damp mossy stone (stones, cottage walls, hearth)
  const [stoneCanvas, sCtx] = makeCanvas(256, 256);
  const sRand = mulberry32(404);
  sCtx.fillStyle = "#4c524d";
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = sRand() * 256;
    const y = sRand() * 256;
    const r = 2 + sRand() * 14;
    const shades = ["#5e655f", "#3e443f", "#6e746d", "#334736", "#2c312e"];
    sCtx.fillStyle = shades[Math.floor(sRand() * shades.length)];
    sCtx.globalAlpha = 0.28 + sRand() * 0.35;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  sCtx.globalAlpha = 1;
  const mossyStone = finalizeTexture(stoneCanvas, 2, 2);

  // 5. Earthen cellar walls: packed dark earth with embedded pebbles & strata
  const [earthCanvas, eCtx] = makeCanvas(512, 512);
  const eRand = mulberry32(505);
  eCtx.fillStyle = "#2b1f16";
  eCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 28; row++) {
    eCtx.fillStyle =
      row % 2 === 0 ? "rgba(62, 45, 31, 0.35)" : "rgba(22, 14, 9, 0.35)";
    eCtx.fillRect(0, row * 19, 512, 10 + eRand() * 10);
  }
  for (let i = 0; i < 450; i++) {
    const x = eRand() * 512;
    const y = eRand() * 512;
    const rx = 3 + eRand() * 16;
    const ry = 2 + eRand() * 10;
    const colors = ["#3b2c20", "#4d3c2d", "#211710", "#59534c", "#474139"];
    eCtx.fillStyle = colors[Math.floor(eRand() * colors.length)];
    eCtx.globalAlpha = 0.45 + eRand() * 0.4;
    eCtx.beginPath();
    eCtx.ellipse(x, y, rx, ry, eRand() * Math.PI, 0, Math.PI * 2);
    eCtx.fill();
  }
  eCtx.globalAlpha = 1;
  const earthWall = finalizeTexture(earthCanvas, 2, 2);

  return {
    birchBark,
    mossGround,
    woodPlanks,
    mossyStone,
    earthWall,
    dispose() {
      birchBark.dispose();
      mossGround.dispose();
      woodPlanks.dispose();
      mossyStone.dispose();
      earthWall.dispose();
    },
  };
}
