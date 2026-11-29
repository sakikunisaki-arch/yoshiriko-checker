/**
 * card.js — Generates a shareable high-resolution PNG verdict card on an offscreen canvas.
 */

import { isLightColor } from './color.js';

export function buildResultCard({
  sourceCanvas,
  hasPhoto,
  colorA,
  colorB,
  pinA,
  pinB,
  showPins = true,
  result,
  ref,
}) {
  const W = 1080;
  const H = 1350;
  const card = document.createElement('canvas');
  card.width = W;
  card.height = H;
  const ctx = card.getContext('2d');

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#fff9fb');
  bg.addColorStop(0.55, '#fff0f4');
  bg.addColorStop(1, '#f7eef5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Decorative top-right glow
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.08, 30, W * 0.85, H * 0.08, 460);
  glow.addColorStop(0, 'rgba(244, 164, 192, 0.35)');
  glow.addColorStop(1, 'rgba(244, 164, 192, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer frame card
  ctx.save();
  ctx.shadowColor = 'rgba(62, 42, 54, 0.12)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(48, 48, W - 96, H - 96, 40);
  ctx.fill();
  ctx.restore();

  // Header
  ctx.fillStyle = '#e05378';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('YOSHIRIKO PHOTO CHECK', 96, 118);

  ctx.fillStyle = '#33242e';
  ctx.font = '800 44px "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
  ctx.fillText('よしりこ判定機', 94, 174);

  // Rank pill top-right
  const pillW = 210;
  const pillH = 62;
  const pillX = W - 96 - pillW;
  const pillY = 104;
  ctx.fillStyle = result.pass ? '#ff4d73' : '#8a7680';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 31);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`RANK ${result.rank}`, pillX + pillW / 2, pillY + 41);

  // Photo frame
  const photoX = 96;
  const photoY = 214;
  const photoW = W - 192;
  const photoH = 560;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 28);
  ctx.clip();

  if (hasPhoto && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
    // Cover-fit photo
    const imgRatio = sourceCanvas.width / sourceCanvas.height;
    const boxRatio = photoW / photoH;
    let dw = photoW;
    let dh = photoH;
    let dx = photoX;
    let dy = photoY;
    if (imgRatio > boxRatio) {
      dh = photoH;
      dw = photoH * imgRatio;
      dx = photoX - (dw - photoW) / 2;
    } else {
      dw = photoW;
      dh = photoW / imgRatio;
      dy = photoY - (dh - photoH) / 2;
    }
    ctx.drawImage(sourceCanvas, dx, dy, dw, dh);

    if (showPins) {
      const drawPin = (pin, hex, label) => {
        if (!pin) return;
        const px = dx + pin.nx * dw;
        const py = dy + pin.ny * dh;
        if (px < photoX || px > photoX + photoW || py < photoY || py > photoY + photoH) return;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.arc(px, py, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isLightColor(hex) ? '#33242e' : '#ffffff';
        ctx.font = '800 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, px, py + 6);
        ctx.restore();
      };
      drawPin(pinA, colorA, '梨');
      drawPin(pinB, colorB, '善');
    }
  } else {
    // Dual color split preview when no photo is loaded
    const split = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
    split.addColorStop(0, colorA);
    split.addColorStop(0.5, colorA);
    split.addColorStop(0.501, colorB);
    split.addColorStop(1, colorB);
    ctx.fillStyle = split;
    ctx.fillRect(photoX, photoY, photoW, photoH);
  }
  ctx.restore();

  // Photo subtle border
  ctx.strokeStyle = 'rgba(241, 215, 224, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 28);
  ctx.stroke();

  // Certification stamp when passed
  if (result.pass) {
    ctx.save();
    ctx.translate(W - 185, photoY + photoH - 65);
    ctx.rotate(-0.14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = '#ff4d73';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-115, -42, 230, 84, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff4d73';
    ctx.font = '800 30px "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('よしりこ認定', 0, 10);
    ctx.restore();
  }

  // Score & verdict section
  const verdictY = 835;
  ctx.textAlign = 'center';
  ctx.fillStyle = result.pass ? '#e0426a' : '#7b6872';
  ctx.font = '800 40px "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
  ctx.fillText(result.title, W / 2, verdictY);

  ctx.fillStyle = '#7e6a74';
  ctx.font = '600 24px "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
  ctx.fillText(result.subtitle, W / 2, verdictY + 46);

  // Big score number + progress bar
  ctx.fillStyle = '#33242e';
  ctx.font = '800 92px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${result.score}%`, W / 2, verdictY + 150);

  const barX = 140;
  const barY = verdictY + 178;
  const barW = W - 280;
  const barH = 22;
  ctx.fillStyle = '#f3e7ec';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 11);
  ctx.fill();

  const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  barGrad.addColorStop(0, '#f4a4c0');
  barGrad.addColorStop(1, '#ff4d73');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(22, (barW * result.score) / 100), barH, 11);
  ctx.fill();

  // Two swatch cards at bottom
  const drawSwatchCard = (x, y, w, h, title, hex, refHex, de) => {
    ctx.fillStyle = '#fdf8fa';
    ctx.strokeStyle = '#efe0e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 22);
    ctx.fill();
    ctx.stroke();

    // Swatch circle
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.arc(x + 56, y + h / 2, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b7781';
    ctx.font = '700 20px "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
    ctx.fillText(title, x + 108, y + 44);

    ctx.fillStyle = '#33242e';
    ctx.font = '800 30px ui-monospace, Menlo, monospace';
    ctx.fillText(hex, x + 108, y + 84);

    ctx.fillStyle = '#9c8690';
    ctx.font = '600 18px ui-monospace, Menlo, monospace';
    ctx.fillText(`vs ${refHex}  ΔE ${de.toFixed(1)}`, x + 108, y + 114);
  };

  const swY = 1070;
  const swW = (W - 220) / 2;
  drawSwatchCard(96, swY, swW, 136, '🌸 梨子 ・ 桜ピンク', colorA, ref.pink, result.pinkDE);
  drawSwatchCard(96 + swW + 28, swY, swW, 136, '🪶 善子 ・ ホワイト', colorB, ref.white, result.whiteDE);

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b49ea7';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('sakikunisaki-arch.github.io/yoshiriko-checker  |  よしりこ判定機', W / 2, H - 78);

  return card;
}
