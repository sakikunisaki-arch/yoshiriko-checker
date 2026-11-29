/**
 * app.js — Main UI controller for よしりこ判定機
 */

import {
  DEFAULT_REF,
  DEFAULT_CONFIG,
  PINK_PRESETS,
  WHITE_PRESETS,
  normHex,
  judgeColors,
} from './color.js';
import { sampleRegion, detectYoshirikoRegions } from './detector.js';
import { SAMPLE_SCENES, renderSampleScene } from './samples.js';
import { buildResultCard } from './card.js';

const STORAGE_REF_KEY = 'yoshiriko_v2_ref';
const STORAGE_HIST_KEY = 'yoshiriko_v2_history';

const $ = (id) => document.getElementById(id);

const state = {
  ref: { ...DEFAULT_REF },
  config: { ...DEFAULT_CONFIG },
  color: { A: DEFAULT_REF.pink, B: DEFAULT_REF.white },
  pins: { A: null, B: null }, // { nx, ny } normalized 0..1
  activeSlot: 'A',
  sampleRadius: 7,
  hasPhoto: false,
  candidates: { pink: [], white: [] },
  candIndex: { pink: 0, white: 0 },
  lastPass: false,
  history: [],
};

const canvas = $('photoCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const loupeCanvas = $('loupeCanvas');
const loupeCtx = loupeCanvas.getContext('2d');

/* ===== Storage Helpers ===== */
function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_REF_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved?.pink && normHex(saved.pink)) state.ref.pink = normHex(saved.pink);
    if (saved?.white && normHex(saved.white)) state.ref.white = normHex(saved.white);
    if (typeof saved?.pass === 'number' && saved.pass >= 60 && saved.pass <= 95) {
      state.config.pass = saved.pass;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function saveSettings() {
  try {
    localStorage.setItem(
      STORAGE_REF_KEY,
      JSON.stringify({
        pink: state.ref.pink,
        white: state.ref.white,
        pass: state.config.pass,
      })
    );
  } catch {
    // Ignore
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_HIST_KEY);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (Array.isArray(list)) state.history = list.slice(0, 18);
  } catch {
    state.history = [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_HIST_KEY, JSON.stringify(state.history.slice(0, 18)));
  } catch {
    // Quota exceeded: trim older entries
    state.history = state.history.slice(0, 8);
    try {
      localStorage.setItem(STORAGE_HIST_KEY, JSON.stringify(state.history));
    } catch {
      // Ignore
    }
  }
}

/* ===== Toast ===== */
let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

/* ===== Celebratory Sakura Petals ===== */
function burstPetals() {
  const layer = $('petalLayer');
  layer.innerHTML = '';
  for (let i = 0; i < 16; i++) {
    const p = document.createElement('span');
    p.className = 'petal';
    p.style.left = `${8 + Math.random() * 84}%`;
    p.style.animationDelay = `${Math.random() * 0.45}s`;
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
    layer.appendChild(p);
  }
}

/* ===== Render Verdict & UI ===== */
function setStatus(text) {
  $('statusText').textContent = text || '';
}

function setActiveSlot(slot) {
  state.activeSlot = slot;
  $('slotA').classList.toggle('active', slot === 'A');
  $('slotB').classList.toggle('active', slot === 'B');
  $('pinA').classList.toggle('active', slot === 'A');
  $('pinB').classList.toggle('active', slot === 'B');
}

function syncPinPosition(slot) {
  const pinEl = $(slot === 'A' ? 'pinA' : 'pinB');
  const pos = state.pins[slot];
  if (!state.hasPhoto || !pos) {
    pinEl.hidden = true;
    return;
  }
  pinEl.hidden = false;
  pinEl.style.left = `${pos.nx * 100}%`;
  pinEl.style.top = `${pos.ny * 100}%`;
  pinEl.querySelector('.pin-core').style.background = state.color[slot];
}

function setSlotColor(slot, hex, { updatePin = false, nx, ny } = {}) {
  const n = normHex(hex);
  if (!n) return;
  state.color[slot] = n;
  $(`sw${slot}`).style.background = n;
  $(`col${slot}`).value = n.toLowerCase();
  $(`hex${slot}`).value = n;

  if (updatePin && typeof nx === 'number' && typeof ny === 'number') {
    state.pins[slot] = { nx, ny };
  }
  syncPinPosition(slot);
  renderVerdict();
}

function renderVerdict() {
  const r = judgeColors(state.color.A, state.color.B, state.ref, state.config);

  const card = $('verdictCard');
  card.dataset.tone = r.tone;

  $('rankBadge').textContent = `RANK ${r.rank}`;
  $('verdictChip').textContent = r.badge;
  $('verdictEmoji').textContent = r.emoji;
  $('verdictEmoji').style.transform = r.pass ? 'scale(1.12)' : 'scale(1)';
  $('verdictTitle').textContent = r.title;
  $('verdictSub').textContent = r.subtitle;

  $('scoreNum').textContent = r.score;
  $('barFill').style.width = `${r.score}%`;
  $('passCaption').textContent = `認定ライン ${state.config.pass}%`;
  $('meterThreshold').style.left = `${state.config.pass}%`;

  $('harmonyRibbon').style.background = `linear-gradient(90deg, ${state.color.A} 0%, ${state.color.A} 38%, ${state.color.B} 62%, ${state.color.B} 100%)`;

  $('dotPickA').style.background = state.color.A;
  $('dotRefA').style.background = state.ref.pink;
  $('lblPink').textContent = `桜ピンク ${state.ref.pink}`;
  $('pinkPct').textContent = `${r.pinkScore}%`;
  $('pinkDE').textContent = `ΔE ${r.pinkDE.toFixed(1)}`;
  $('pinkBar').style.width = `${r.pinkScore}%`;

  $('dotPickB').style.background = state.color.B;
  $('dotRefB').style.background = state.ref.white;
  $('lblWhite').textContent = `ホワイト ${state.ref.white}`;
  $('whitePct').textContent = `${r.whiteScore}%`;
  $('whiteDE').textContent = `ΔE ${r.whiteDE.toFixed(1)}`;
  $('whiteBar').style.width = `${r.whiteScore}%`;

  if (r.pass && !state.lastPass && state.hasPhoto) {
    burstPetals();
  }
  state.lastPass = r.pass;
}

/* ===== Reference Settings ===== */
function syncRefUI() {
  $('swRefP').style.background = state.ref.pink;
  $('refPcol').value = state.ref.pink.toLowerCase();
  $('refPhex').value = state.ref.pink;

  $('swRefW').style.background = state.ref.white;
  $('refWcol').value = state.ref.white.toLowerCase();
  $('refWhex').value = state.ref.white;

  $('passSlider').value = state.config.pass;
  $('passSliderVal').textContent = `${state.config.pass}%`;
  $('refSummary').textContent = `${state.ref.pink} / ${state.ref.white}`;
}

function setRef(kind, hex) {
  const n = normHex(hex);
  if (!n) return;
  state.ref[kind] = n;
  syncRefUI();
  saveSettings();
  renderVerdict();
}

function initPresetChips() {
  const makeChips = (container, presets, kind) => {
    container.innerHTML = '';
    for (const p of presets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = `<span class="cdot" style="background:${p.hex}"></span>${p.name}`;
      btn.addEventListener('click', () => setRef(kind, p.hex));
      container.appendChild(btn);
    }
  };
  makeChips($('pinkChips'), PINK_PRESETS, 'pink');
  makeChips($('whiteChips'), WHITE_PRESETS, 'white');
}

/* ===== Photo Loading & Auto Detection ===== */
function showStage() {
  state.hasPhoto = true;
  $('dropzone').hidden = true;
  $('stage').hidden = false;
}

function runAutoDetect() {
  if (!state.hasPhoto) return;
  const res = detectYoshirikoRegions(canvas, state.ref);
  state.candidates.pink = res.pinkCandidates;
  state.candidates.white = res.whiteCandidates;
  state.candIndex.pink = 0;
  state.candIndex.white = 0;

  const miss = [];
  if (res.pinkCandidates.length) {
    const p = res.pinkCandidates[0];
    setSlotColor('A', p.hex, { updatePin: true, nx: p.nx, ny: p.ny });
  } else {
    state.pins.A = null;
    syncPinPosition('A');
    miss.push('桜ピンク');
  }

  if (res.whiteCandidates.length) {
    const w = res.whiteCandidates[0];
    setSlotColor('B', w.hex, { updatePin: true, nx: w.nx, ny: w.ny });
  } else {
    state.pins.B = null;
    syncPinPosition('B');
    miss.push('ホワイト');
  }

  const hasAlt = res.pinkCandidates.length > 1 || res.whiteCandidates.length > 1;
  $('nextCandBtn').hidden = !hasAlt;

  const pCov = Math.round(res.pinkRatio * 100);
  const wCov = Math.round(res.whiteRatio * 100);
  $('coverageInfo').textContent = `写真内比率：桜 ${pCov}% / 白 ${wCov}%`;

  if (miss.length) {
    setStatus(`${miss.join('と')}が見つかりにくい写真です。A / B を選んで写真をタップしてください。`);
  } else {
    setStatus('自動で検出しました！ピンをドラッグまたはタップで細かく調整できます。');
  }
  setActiveSlot('A');
}

function cycleCandidate() {
  const slot = state.activeSlot;
  const key = slot === 'A' ? 'pink' : 'white';
  const list = state.candidates[key];
  if (!list.length) {
    showToast('切り替え可能な別候補がありません');
    return;
  }
  state.candIndex[key] = (state.candIndex[key] + 1) % list.length;
  const c = list[state.candIndex[key]];
  setSlotColor(slot, c.hex, { updatePin: true, nx: c.nx, ny: c.ny });
  showToast(`${slot === 'A' ? '🌸 梨子' : '🪶 善子'}の候補 ${state.candIndex[key] + 1}/${list.length}`);
}

function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('画像ファイルを選択してください');
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    showStage();
    state.lastPass = false;
    runAutoDetect();
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    showToast('画像を読み込めませんでした');
  };
  img.src = url;
}

function loadSample(id) {
  renderSampleScene(id, canvas);
  showStage();
  state.lastPass = false;
  runAutoDetect();
}

/* ===== Interactive Canvas Sampling & Magnifier Loupe ===== */
function updateLoupe(nx, ny, hex) {
  const loupe = $('loupe');
  loupe.hidden = false;

  // Keep loupe inside canvas horizontal bounds
  const clampedLeft = Math.max(14, Math.min(86, nx * 100));
  loupe.style.left = `${clampedLeft}%`;
  loupe.style.top = `${ny * 100}%`;
  // Flip loupe below finger if near top edge
  loupe.style.transform = ny < 0.28 ? 'translate(-50%, 30%)' : 'translate(-50%, -125%)';

  const cx = nx * canvas.width;
  const cy = ny * canvas.height;
  const zoomSpan = Math.max(24, Math.round(Math.min(canvas.width, canvas.height) * 0.08));

  loupeCtx.imageSmoothingEnabled = false;
  loupeCtx.clearRect(0, 0, loupeCanvas.width, loupeCanvas.height);
  loupeCtx.drawImage(
    canvas,
    cx - zoomSpan / 2,
    cy - zoomSpan / 2,
    zoomSpan,
    zoomSpan,
    0,
    0,
    loupeCanvas.width,
    loupeCanvas.height
  );

  $('loupeReadout').textContent = hex || '';
}

function hideLoupe() {
  $('loupe').hidden = true;
}

function sampleAtClientPoint(clientX, clientY, slot) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  const hex = sampleRegion(ctx, canvas.width, canvas.height, nx * canvas.width, ny * canvas.height, state.sampleRadius);
  if (!hex) return null;
  setSlotColor(slot, hex, { updatePin: true, nx, ny });
  updateLoupe(nx, ny, hex);
  return { nx, ny, hex };
}

function setupCanvasPointer() {
  let dragSlot = null;
  let moved = false;

  const startDrag = (e, slot) => {
    if (!state.hasPhoto) return;
    dragSlot = slot;
    moved = false;
    setActiveSlot(slot);
    $(slot === 'A' ? 'pinA' : 'pinB').classList.add('dragging');
    sampleAtClientPoint(e.clientX, e.clientY, slot);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const moveDrag = (e) => {
    if (!dragSlot) return;
    moved = true;
    sampleAtClientPoint(e.clientX, e.clientY, dragSlot);
  };

  const endDrag = () => {
    if (!dragSlot) return;
    const finished = dragSlot;
    $(finished === 'A' ? 'pinA' : 'pinB').classList.remove('dragging');
    dragSlot = null;
    hideLoupe();
    // If it was a quick tap on the canvas (not dragging a pin), auto-advance active slot A <-> B
    if (!moved) {
      setActiveSlot(finished === 'A' ? 'B' : 'A');
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    startDrag(e, state.activeSlot);
  });
  canvas.addEventListener('pointermove', moveDrag);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  ['A', 'B'].forEach((slot) => {
    const pinEl = $(slot === 'A' ? 'pinA' : 'pinB');
    pinEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      moved = true; // Dragging a pin keeps that slot active
      startDrag(e, slot);
      moved = true;
    });
    pinEl.addEventListener('pointermove', moveDrag);
    pinEl.addEventListener('pointerup', endDrag);
    pinEl.addEventListener('pointercancel', endDrag);
  });
}

/* ===== Share Card & Collection History ===== */
function getCardCanvas() {
  const result = judgeColors(state.color.A, state.color.B, state.ref, state.config);
  return buildResultCard({
    sourceCanvas: canvas,
    hasPhoto: state.hasPhoto,
    colorA: state.color.A,
    colorB: state.color.B,
    pinA: state.pins.A,
    pinB: state.pins.B,
    showPins: true,
    result,
    ref: state.ref,
  });
}

function downloadResultCard() {
  const card = getCardCanvas();
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.download = `yoshiriko-${stamp}.png`;
  link.href = card.toDataURL('image/png');
  link.click();
  showToast('判定カードをPNGで保存しました');
}

async function shareResult() {
  const r = judgeColors(state.color.A, state.color.B, state.ref, state.config);
  const text = `よしりこ度 ${r.score}%（RANK ${r.rank}・${r.badge}）\n🌸 ${state.color.A} × 🪶 ${state.color.B}\n#よしりこ判定機 #よしりこ`;
  const url = window.location.href;

  if (navigator.share) {
    try {
      const card = getCardCanvas();
      const blob = await new Promise((resolve) => card.toBlob(resolve, 'image/png'));
      const file = blob ? new File([blob], 'yoshiriko-card.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'よしりこ判定機', text, files: [file] });
        return;
      }
      await navigator.share({ title: 'よしりこ判定機', text, url });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  // Fallback: copy share text + open X intent
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    showToast('シェア用テキストをコピーしました！');
  } catch {
    const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    window.open(intent, '_blank', 'noopener');
  }
}

function makeThumbnailDataUrl() {
  const thumb = document.createElement('canvas');
  thumb.width = 200;
  thumb.height = 150;
  const tctx = thumb.getContext('2d');
  if (state.hasPhoto && canvas.width && canvas.height) {
    const ir = canvas.width / canvas.height;
    const tr = thumb.width / thumb.height;
    let dw = thumb.width, dh = thumb.height, dx = 0, dy = 0;
    if (ir > tr) {
      dw = thumb.height * ir;
      dx = -(dw - thumb.width) / 2;
    } else {
      dh = thumb.width / ir;
      dy = -(dh - thumb.height) / 2;
    }
    tctx.drawImage(canvas, dx, dy, dw, dh);
  } else {
    tctx.fillStyle = state.color.A;
    tctx.fillRect(0, 0, 100, 150);
    tctx.fillStyle = state.color.B;
    tctx.fillRect(100, 0, 100, 150);
  }
  return thumb.toDataURL('image/jpeg', 0.72);
}

function renderHistory() {
  const grid = $('historyGrid');
  const empty = $('historyEmpty');
  const clearBtn = $('clearHistoryBtn');
  $('historyCount').textContent = `${state.history.length}件`;

  if (!state.history.length) {
    empty.hidden = false;
    grid.hidden = true;
    clearBtn.hidden = true;
    grid.innerHTML = '';
    return;
  }

  empty.hidden = true;
  grid.hidden = false;
  clearBtn.hidden = false;
  grid.innerHTML = '';

  state.history.forEach((item, idx) => {
    const el = document.createElement('div');
    el.className = 'history-item';
    el.innerHTML = `
      <img class="history-thumb" src="${item.thumb}" alt="よしりこ記録 ${item.score}%">
      <button type="button" class="history-del" aria-label="削除">×</button>
      <div class="history-meta">
        <span class="history-score">${item.score}% <small>${item.rank}</small></span>
        <span class="history-dots">
          <i style="background:${item.colorA}"></i>
          <i style="background:${item.colorB}"></i>
        </span>
      </div>
    `;
    el.querySelector('.history-del').addEventListener('click', (e) => {
      e.stopPropagation();
      state.history.splice(idx, 1);
      saveHistory();
      renderHistory();
    });
    el.addEventListener('click', () => {
      setSlotColor('A', item.colorA);
      setSlotColor('B', item.colorB);
      showToast(`記録の色（${item.score}%）を復元しました`);
    });
    grid.appendChild(el);
  });
}

function addCurrentToHistory() {
  const r = judgeColors(state.color.A, state.color.B, state.ref, state.config);
  state.history.unshift({
    id: Date.now(),
    score: r.score,
    rank: r.rank,
    colorA: state.color.A,
    colorB: state.color.B,
    thumb: makeThumbnailDataUrl(),
  });
  state.history = state.history.slice(0, 18);
  saveHistory();
  renderHistory();
  $('historyAccordion').open = true;
  showToast('よしりこ図鑑に保存しました！');
}

/* ===== Event Bindings & Init ===== */
function init() {
  loadSettings();
  loadHistory();
  initPresetChips();
  syncRefUI();
  renderHistory();

  // Sample scene buttons
  const sampleBtns = $('sampleBtns');
  SAMPLE_SCENES.forEach((sc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sample-chip';
    btn.textContent = sc.label;
    btn.title = sc.desc;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadSample(sc.id);
    });
    sampleBtns.appendChild(btn);
  });

  // File input & Dropzone
  const dropzone = $('dropzone');
  const fileInput = $('fileInput');
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  $('reshootBtn').addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });
  fileInput.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) loadImageFile(f);
  });

  // Drag & drop anywhere on photoCard
  const photoCard = $('photoCard');
  photoCard.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  photoCard.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  photoCard.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const f = e.dataTransfer?.files?.[0];
    if (f) loadImageFile(f);
  });

  // Clipboard image paste
  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) loadImageFile(f);
        break;
      }
    }
  });

  // Stage actions
  $('autoBtn').addEventListener('click', runAutoDetect);
  $('nextCandBtn').addEventListener('click', cycleCandidate);

  // Sample radius selector
  document.querySelectorAll('.pill-btn[data-radius]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sampleRadius = Number(btn.dataset.radius) || 7;
      document.querySelectorAll('.pill-btn[data-radius]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  // Slots
  ['A', 'B'].forEach((s) => {
    $(`slot${s}`).addEventListener('click', (e) => {
      if (e.target.id !== `hex${s}` && e.target.id !== `col${s}`) {
        setActiveSlot(s);
      }
    });
    $(`col${s}`).addEventListener('input', () => {
      setActiveSlot(s);
      setSlotColor(s, $(`col${s}`).value);
    });
    $(`hex${s}`).addEventListener('input', () => {
      const n = normHex($(`hex${s}`).value);
      if (n) {
        setActiveSlot(s);
        setSlotColor(s, n);
      }
    });
    $(`hex${s}`).addEventListener('blur', () => {
      $(`hex${s}`).value = state.color[s];
    });
  });

  // Reference settings
  $('refPcol').addEventListener('input', () => setRef('pink', $('refPcol').value));
  $('refPhex').addEventListener('input', () => {
    const n = normHex($('refPhex').value);
    if (n) setRef('pink', n);
  });
  $('refPhex').addEventListener('blur', () => {
    $('refPhex').value = state.ref.pink;
  });

  $('refWcol').addEventListener('input', () => setRef('white', $('refWcol').value));
  $('refWhex').addEventListener('input', () => {
    const n = normHex($('refWhex').value);
    if (n) setRef('white', n);
  });
  $('refWhex').addEventListener('blur', () => {
    $('refWhex').value = state.ref.white;
  });

  $('passSlider').addEventListener('input', () => {
    state.config.pass = Number($('passSlider').value);
    $('passSliderVal').textContent = `${state.config.pass}%`;
    saveSettings();
    renderVerdict();
  });

  $('resetRefBtn').addEventListener('click', () => {
    state.ref = { ...DEFAULT_REF };
    state.config.pass = DEFAULT_CONFIG.pass;
    syncRefUI();
    saveSettings();
    renderVerdict();
    showToast('基準設定をデフォルトに戻しました');
  });

  // Share & History
  $('downloadCardBtn').addEventListener('click', downloadResultCard);
  $('shareBtn').addEventListener('click', shareResult);
  $('saveHistoryBtn').addEventListener('click', addCurrentToHistory);
  $('clearHistoryBtn').addEventListener('click', () => {
    state.history = [];
    saveHistory();
    renderHistory();
    showToast('図鑑をクリアしました');
  });

  setupCanvasPointer();

  // Initial state
  setSlotColor('A', state.ref.pink);
  setSlotColor('B', state.ref.white);
  setActiveSlot('A');
}

init();
