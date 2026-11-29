/**
 * color.js — Color space conversions, CIEDE2000 ΔE, and Yoshiriko scoring.
 */

export const DEFAULT_REF = Object.freeze({
  pink: '#F4A4C0',
  white: '#F5F5F5',
});

export const DEFAULT_CONFIG = Object.freeze({
  d0: 45,    // Tolerance scale (larger = more lenient)
  pass: 80,  // Yoshiriko certification threshold (%)
});

export const PINK_PRESETS = [
  { name: '本命桜', hex: '#F4A4C0' },
  { name: '公式桜', hex: '#FF9EAC' },
  { name: '桜ピンク', hex: '#FF8DA1' },
  { name: 'やわ桜', hex: '#F48FB1' },
  { name: '淡い桜', hex: '#FBC4D0' },
  { name: '朱寄り', hex: '#FF4D5E' },
  { name: 'ローズ', hex: '#F06292' },
];

export const WHITE_PRESETS = [
  { name: 'オフ白', hex: '#F5F5F5' },
  { name: '純白', hex: '#FFFFFF' },
  { name: '温白', hex: '#FBF3EE' },
  { name: '青白', hex: '#F3F6FA' },
  { name: '銀白', hex: '#E8ECF0' },
];

export function normHex(value) {
  let v = String(value || '').trim();
  if (!v) return null;
  if (v[0] !== '#') v = '#' + v;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
  }
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null;
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToLab(r, g, b) {
  const lin = (v) => {
    v /= 255;
    return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92;
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);

  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;

  const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  x = f(x);
  y = f(y);
  z = f(z);

  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function rgbToHsv(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

export function ciede2000(L1, a1, b1, L2, a2, b2) {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const avgLp = (L1 + L2) / 2;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const avgC = (C1 + C2) / 2;
  const avgC7 = Math.pow(avgC, 7);
  const pow25_7 = 6103515625; // 25^7
  const G = 0.5 * (1 - Math.sqrt(avgC7 / (avgC7 + pow25_7)));

  const a1p = a1 * (1 + G);
  const a2p = a2 * (1 + G);
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const avgCp = (C1p + C2p) / 2;

  let h1p = Math.atan2(b1, a1p) * deg;
  if (h1p < 0) h1p += 360;
  let h2p = Math.atan2(b2, a2p) * deg;
  if (h2p < 0) h2p += 360;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);

  let avghp;
  if (C1p * C2p === 0) {
    avghp = h1p + h2p;
  } else {
    avghp = Math.abs(h1p - h2p) > 180 ? (h1p + h2p + 360) / 2 : (h1p + h2p) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((avghp - 30) * rad) +
    0.24 * Math.cos(2 * avghp * rad) +
    0.32 * Math.cos((3 * avghp + 6) * rad) -
    0.2 * Math.cos((4 * avghp - 63) * rad);

  const dTheta = 30 * Math.exp(-Math.pow((avghp - 275) / 25, 2));
  const avgCp7 = Math.pow(avgCp, 7);
  const Rc = 2 * Math.sqrt(avgCp7 / (avgCp7 + pow25_7));
  const lp50sq = Math.pow(avgLp - 50, 2);
  const Sl = 1 + (0.015 * lp50sq) / Math.sqrt(20 + lp50sq);
  const Sc = 1 + 0.045 * avgCp;
  const Sh = 1 + 0.015 * avgCp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;

  const tL = dLp / Sl;
  const tC = dCp / Sc;
  const tH = dHp / Sh;

  return Math.sqrt(tL * tL + tC * tC + tH * tH + Rt * tC * tH);
}

export function deltaE(hex1, hex2) {
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  const [L1, a1, b1_] = rgbToLab(r1, g1, b1);
  const [L2, a2, b2_] = rgbToLab(r2, g2, b2);
  return ciede2000(L1, a1, b1_, L2, a2, b2_);
}

export function similarity(de, d0 = DEFAULT_CONFIG.d0) {
  return Math.max(0, Math.min(1, 1 - de / d0));
}

export function getVerdictMeta(score, pass = DEFAULT_CONFIG.pass) {
  if (score >= 95) {
    return {
      rank: 'SSS',
      pass: true,
      emoji: '🌸',
      badge: '奇跡のよしりこ',
      title: 'これは完璧な『よしりこ』です！',
      subtitle: '桜と堕天使の羽――運命レベルの一致度',
      tone: 'sss',
    };
  }
  if (score >= 88) {
    return {
      rank: 'S',
      pass: true,
      emoji: '🩷',
      badge: '正真正銘よしりこ',
      title: 'これは『よしりこ』です！',
      subtitle: 'ふたりの色が、鮮やかに重なってる',
      tone: 's',
    };
  }
  if (score >= pass) {
    return {
      rank: 'A',
      pass: true,
      emoji: '🩷',
      badge: 'よしりこ認定',
      title: 'これは『よしりこ』です',
      subtitle: 'ふたりの色が、ちゃんと重なってる',
      tone: 'a',
    };
  }
  if (score >= 65) {
    return {
      rank: 'B',
      pass: false,
      emoji: '✨',
      badge: 'よしりこ気配あり',
      title: 'おしい！あと少しで『よしりこ』',
      subtitle: '光の当たり具合や、別のポイントを拾ってみて',
      tone: 'b',
    };
  }
  if (score >= 45) {
    return {
      rank: 'C',
      pass: false,
      emoji: '🫧',
      badge: 'ほのかによしりこ？',
      title: '…『よしりこ』ではない、かも',
      subtitle: '片方は近いけど、もう一色がまだ遠いみたい',
      tone: 'c',
    };
  }
  return {
    rank: 'D',
    pass: false,
    emoji: '🤍',
    badge: '未認定',
    title: '…『よしりこ』ではない、かも',
    subtitle: '2色を桜ピンクとホワイトに近づけてみて',
    tone: 'd',
  };
}

export function judgeColors(hexA, hexB, ref = DEFAULT_REF, config = DEFAULT_CONFIG) {
  const pinkDE = deltaE(hexA, ref.pink);
  const whiteDE = deltaE(hexB, ref.white);
  const pinkSim = similarity(pinkDE, config.d0);
  const whiteSim = similarity(whiteDE, config.d0);
  const score = Math.round(((pinkSim + whiteSim) / 2) * 100);
  const meta = getVerdictMeta(score, config.pass);

  return {
    pinkDE,
    whiteDE,
    pinkScore: Math.round(pinkSim * 100),
    whiteScore: Math.round(whiteSim * 100),
    score,
    pass: score >= config.pass,
    ...meta,
  };
}

export function isLightColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68;
}
