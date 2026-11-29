/**
 * detector.js — Spatial patch-based CIEDE2000 auto-detection for Pink (Riko) & White (Yoshiko)
 * Finds coherent regions in the photo and returns ranked candidate coordinates + hex colors.
 */

import { hexToRgb, rgbToHex, rgbToLab, ciede2000 } from './color.js';

/**
 * Sample average RGB inside a square window centered at (cx, cy).
 */
export function sampleRegion(ctx, width, height, cx, cy, radius = 7) {
  const x0 = Math.max(0, Math.round(cx) - radius);
  const y0 = Math.max(0, Math.round(cy) - radius);
  const x1 = Math.min(width - 1, Math.round(cx) + radius);
  const y1 = Math.min(height - 1, Math.round(cy) + radius);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  if (w <= 0 || h <= 0) return null;

  const data = ctx.getImageData(x0, y0, w, h).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n++;
  }
  if (!n) return null;
  return rgbToHex(r / n, g / n, b / n);
}

/**
 * Spatial patch-based auto-detector.
 * Evaluates overlapping patches across a downsampled version of the canvas
 * and returns top spatially-separated candidates for both Pink and White,
 * plus coverage percentages.
 */
export function detectYoshirikoRegions(sourceCanvas, ref) {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  if (!sw || !sh) return { pinkCandidates: [], whiteCandidates: [], pinkRatio: 0, whiteRatio: 0 };

  const maxDim = 180;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const aw = Math.max(12, Math.round(sw * scale));
  const ah = Math.max(12, Math.round(sh * scale));

  const off = document.createElement('canvas');
  off.width = aw;
  off.height = ah;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(sourceCanvas, 0, 0, aw, ah);
  const img = octx.getImageData(0, 0, aw, ah).data;

  const refPinkLab = rgbToLab(...hexToRgb(ref.pink));
  const refWhiteLab = rgbToLab(...hexToRgb(ref.white));

  const step = Math.max(3, Math.round(Math.min(aw, ah) / 36));
  const half = Math.max(2, Math.floor(step * 0.85));

  const pinkScored = [];
  const whiteScored = [];
  let totalPatches = 0;
  let pinkLikeCount = 0;
  let whiteLikeCount = 0;

  for (let py = half; py < ah - half; py += step) {
    for (let px = half; px < aw - half; px += step) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -half; dy <= half; dy++) {
        const row = (py + dy) * aw;
        for (let dx = -half; dx <= half; dx++) {
          const idx = (row + px + dx) * 4;
          if (img[idx + 3] < 128) continue;
          r += img[idx];
          g += img[idx + 1];
          b += img[idx + 2];
          n++;
        }
      }
      if (!n) continue;
      totalPatches++;

      const mr = r / n;
      const mg = g / n;
      const mb = b / n;
      const lab = rgbToLab(mr, mg, mb);

      const dPink = ciede2000(lab[0], lab[1], lab[2], refPinkLab[0], refPinkLab[1], refPinkLab[2]);
      const dWhite = ciede2000(lab[0], lab[1], lab[2], refWhiteLab[0], refWhiteLab[1], refWhiteLab[2]);

      if (dPink < 26) pinkLikeCount++;
      if (dWhite < 18) whiteLikeCount++;

      const nx = (px + 0.5) / aw;
      const ny = (py + 0.5) / ah;
      const hex = rgbToHex(mr, mg, mb);

      // Keep promising candidates
      if (dPink < 42) {
        pinkScored.push({ nx, ny, hex, de: dPink });
      }
      if (dWhite < 34) {
        whiteScored.push({ nx, ny, hex, de: dWhite });
      }
    }
  }

  pinkScored.sort((a, b) => a.de - b.de);
  whiteScored.sort((a, b) => a.de - b.de);

  const pickDistinct = (list, limit = 5, minDist = 0.12) => {
    const out = [];
    for (const item of list) {
      const tooClose = out.some((p) => Math.hypot(p.nx - item.nx, p.ny - item.ny) < minDist);
      if (!tooClose) {
        out.push(item);
        if (out.length >= limit) break;
      }
    }
    return out;
  };

  const pinkCandidates = pickDistinct(pinkScored, 5, 0.12);
  let whiteCandidates = pickDistinct(whiteScored, 6, 0.12);

  // Prefer white candidates that don't sit directly on top of the best pink pin
  if (pinkCandidates.length && whiteCandidates.length > 1) {
    const p0 = pinkCandidates[0];
    const separated = whiteCandidates.filter((w) => Math.hypot(w.nx - p0.nx, w.ny - p0.ny) >= 0.08);
    if (separated.length) {
      whiteCandidates = separated.slice(0, 5);
    }
  }

  return {
    pinkCandidates,
    whiteCandidates,
    pinkRatio: totalPatches ? pinkLikeCount / totalPatches : 0,
    whiteRatio: totalPatches ? whiteLikeCount / totalPatches : 0,
  };
}
