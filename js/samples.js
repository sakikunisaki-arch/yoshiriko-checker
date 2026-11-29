/**
 * samples.js — Procedural sample scenes so users can try the Yoshiriko detector in one tap.
 */

export const SAMPLE_SCENES = [
  { id: 'sakura-feather', label: '🌸 桜と白羽', desc: 'よしりこ定番' },
  { id: 'strawberry-cake', label: '🍰 苺スイーツ', desc: 'カフェ風' },
  { id: 'midnight-neon', label: '🌃 夜ネオン', desc: '判定テスト用' },
];

export function renderSampleScene(id, canvas) {
  const w = 900;
  const h = 640;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (id === 'sakura-feather') {
    // Soft dawn sky gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#2c2233');
    bg.addColorStop(0.55, '#4b344d');
    bg.addColorStop(1, '#7a526e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle starry bokeh
    for (let i = 0; i < 36; i++) {
      const x = ((i * 197) % w);
      const y = ((i * 131) % h);
      const r = 1.5 + (i % 4);
      ctx.fillStyle = `rgba(255, 240, 246, ${0.15 + (i % 5) * 0.08})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left: Sakura blossom cluster (#F4A4C0)
    const drawSakura = (cx, cy, radius, rot) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.fillStyle = '#F4A4C0';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-radius * 0.45, -radius * 0.35, -radius * 0.4, -radius * 1.0, -radius * 0.08, -radius * 0.98);
        ctx.lineTo(0, -radius * 0.8);
        ctx.lineTo(radius * 0.08, -radius * 0.98);
        ctx.bezierCurveTo(radius * 0.4, -radius * 1.0, radius * 0.45, -radius * 0.35, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ffd9e6';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawSakura(270, 310, 128, 0.2);
    drawSakura(170, 445, 76, 0.9);
    drawSakura(385, 190, 68, -0.4);

    // Right: Fallen Angel White Feather (#F5F5F5)
    ctx.save();
    ctx.translate(635, 345);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#F5F5F5';
    ctx.beginPath();
    ctx.moveTo(0, -170);
    ctx.bezierCurveTo(85, -90, 82, 70, 0, 175);
    ctx.bezierCurveTo(-78, 80, -82, -85, 0, -170);
    ctx.fill();

    // Quill spine
    ctx.strokeStyle = '#dcdbe2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -155);
    ctx.lineTo(0, 195);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (id === 'strawberry-cake') {
    // Cozy cafe wooden table
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#e9d7cc');
    bg.addColorStop(1, '#cfa992');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // White porcelain plate (#F7F6F4)
    ctx.fillStyle = 'rgba(60, 40, 35, 0.14)';
    ctx.beginPath();
    ctx.ellipse(450, 468, 285, 92, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F7F6F4';
    ctx.beginPath();
    ctx.ellipse(450, 450, 280, 90, 0, 0, Math.PI * 2);
    ctx.fill();

    // Whipped cream cake base (#F5F4F2)
    ctx.fillStyle = '#F5F4F2';
    ctx.beginPath();
    ctx.roundRect(290, 250, 320, 190, 28);
    ctx.fill();

    // Pink strawberry glaze & macaron (#F29BB8)
    ctx.fillStyle = '#F29BB8';
    ctx.beginPath();
    ctx.roundRect(290, 240, 320, 68, [28, 28, 14, 14]);
    ctx.fill();

    // Drips
    [325, 395, 470, 545].forEach((dx, idx) => {
      ctx.beginPath();
      ctx.roundRect(dx, 290, 32, 34 + (idx % 2) * 26, 16);
      ctx.fill();
    });

    // Top cream dollop
    ctx.fillStyle = '#FAFAFA';
    ctx.beginPath();
    ctx.arc(450, 222, 46, 0, Math.PI * 2);
    ctx.fill();

    // Pink ribbon macaron on side
    ctx.fillStyle = '#F4A2BF';
    ctx.beginPath();
    ctx.ellipse(250, 435, 62, 32, -0.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // midnight-neon (non-Yoshiriko test case: blue & amber neon)
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0d1b2a');
  bg.addColorStop(1, '#1b263b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#2ec4b6';
  ctx.beginPath();
  ctx.roundRect(140, 160, 260, 300, 32);
  ctx.fill();

  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.arc(630, 320, 145, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#415a77';
  ctx.beginPath();
  ctx.roundRect(350, 410, 240, 120, 20);
  ctx.fill();
}
