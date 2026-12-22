// room-render.js — draws the one room in a single frame: ghost frames of
// every size it used to be, walls that visibly close, cracks and dust as
// pressure rises, a protagonist getting squeezed, and furniture that
// answers the puzzle chain (open niche, glowing UV digit, pinned plant).

import { BOOK_COLOURS, VAULT_TITLES } from './chamber-catalog.js';
import { SHRINK_LABELS, isPinned, locksOpenCount, pressure } from './puzzle-chain.js';

export const VIEW = { w: 1280, h: 720 };
export const ROOM = { x: 150, y: 76, w: 980, h: 520 };
export const ROOM_CENTRE = { x: ROOM.x + ROOM.w / 2, y: ROOM.y + ROOM.h / 2 };

// Hotspots in unshrunk room coordinates; input maps clicks through the
// current shrink scale, so a 46% room is genuinely harder to poke.
export const HOTSPOTS = [
  { id: 'painting', x: 345, y: 140, w: 132, h: 138 },
  { id: 'window', x: 495, y: 128, w: 118, h: 205 },
  { id: 'clock', x: 632, y: 132, w: 86, h: 350 },
  { id: 'uvWall', x: 732, y: 142, w: 112, h: 150 },
  { id: 'safe', x: 738, y: 368, w: 120, h: 138 },
  { id: 'desk', x: 348, y: 412, w: 198, h: 112 },
  { id: 'rug', x: 372, y: 532, w: 392, h: 52 },
  { id: 'vault', x: 498, y: 362, w: 116, h: 140 },
  { id: 'plant', x: 872, y: 424, w: 76, h: 122 },
  { id: 'umbrella', x: 168, y: 478, w: 56, h: 102 },
  { id: 'niche', x: 238, y: 402, w: 76, h: 84 },
  { id: 'door', x: 962, y: 122, w: 152, h: 442 },
  { id: 'padlock', x: 1002, y: 196, w: 76, h: 92 },
  { id: 'dialLock', x: 1002, y: 306, w: 76, h: 92 },
  { id: 'keypadLock', x: 1002, y: 416, w: 76, h: 104 },
];
export const BOOK_SPOTS = BOOK_COLOURS.slice(0, 4).map((book, i) => ({
  id: 'book:' + book.id, colour: book, x: 186 + i * 34, y: 306, w: 30, h: 86,
}));

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, value, x, y, size, colour, align, weight) {
  ctx.font = `${weight || 700} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

// The dark surround: blueprint grid, ghost frames of former sizes, arrows.
export function drawSurround(ctx, state, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#101c33');
  grad.addColorStop(1, '#0a1220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = 'rgba(120,160,220,0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= VIEW.w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.h); ctx.stroke(); }
  for (let y = 0; y <= VIEW.h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW.w, y); ctx.stroke(); }

  const scales = [1, 0.82, 0.64];
  scales.forEach((scale, i) => {
    if (scale <= state.displayedScale + 0.001 && i > 0) return;
    const w = ROOM.w * scale; const h = ROOM.h * scale;
    const x = ROOM_CENTRE.x - w / 2; const y = ROOM_CENTRE.y - h / 2;
    ctx.strokeStyle = i === 0 ? 'rgba(232,200,92,0.85)' : 'rgba(232,200,92,0.45)';
    ctx.lineWidth = i === 0 ? 3 : 2;
    rr(ctx, x, y, w, h, 14); ctx.stroke();
    text(ctx, SHRINK_LABELS[i], x + 34, y + 20, 19, '#e8c85c', 'center', 800);
    // corner brackets
    ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 4;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 26, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 26);
      ctx.stroke();
    });
  });

  if (state.shrinkLevel > 0) {
    const pulse = 0.75 + Math.sin(time / 240) * 0.25;
    ctx.fillStyle = `rgba(255,170,60,${pulse})`;
    const roomW = ROOM.w * state.displayedScale;
    const left = ROOM_CENTRE.x - roomW / 2; const right = ROOM_CENTRE.x + roomW / 2;
    [[left - 46, 1], [right + 46, -1]].forEach(([x, dir]) => {
      ctx.beginPath();
      ctx.moveTo(x + dir * 30, ROOM_CENTRE.y);
      ctx.lineTo(x - dir * 14, ROOM_CENTRE.y - 34);
      ctx.lineTo(x - dir * 14, ROOM_CENTRE.y + 34);
      ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#7a2418'; rr(ctx, ROOM_CENTRE.x - 150, 576, 300, 26, 13); ctx.fill();
    text(ctx, 'THE WALLS CLOSED IN', ROOM_CENTRE.x, 590, 16, '#ffd9c8', 'center', 900);
  }
  // rubble piles where the walls used to be
  ctx.fillStyle = '#8a6a3a';
  [[120, 612], [1130, 612]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.moveTo(x - 42, y); ctx.lineTo(x - 12, y - 34); ctx.lineTo(x + 8, y - 12);
    ctx.lineTo(x + 30, y - 26); ctx.lineTo(x + 46, y); ctx.closePath(); ctx.fill();
  });
}

function drawBookshelf(ctx, state) {
  const f = state.flags;
  ctx.fillStyle = '#4a2f1d'; rr(ctx, 172, 168, 150, 330, 8); ctx.fill();
  ctx.fillStyle = '#5c3a24'; rr(ctx, 182, 178, 130, 310, 6); ctx.fill();
  // top shelf: decorative spines
  const spineColours = ['#7a4a9a', '#2e7f86', '#b03a48', '#d9a441', '#3f7a5a', '#274b6b', '#8a5a2e'];
  spineColours.forEach((colour, i) => {
    ctx.fillStyle = colour;
    rr(ctx, 188 + i * 17, 196 + (i % 3) * 4, 14, 72 - (i % 3) * 4, 2); ctx.fill();
  });
  ctx.fillStyle = '#3a2415'; ctx.fillRect(182, 274, 130, 8);
  // the four pullable books, labelled so the rug order is playable
  BOOK_SPOTS.forEach((spot) => {
    const pulled = f.booksPulled.includes(spot.colour.id);
    const y = spot.y - (pulled ? 16 : 0);
    ctx.fillStyle = spot.colour.fill;
    rr(ctx, spot.x, y, spot.w, spot.h, 3); ctx.fill();
    ctx.strokeStyle = pulled ? '#ffe9a8' : 'rgba(0,0,0,0.35)';
    ctx.lineWidth = pulled ? 3 : 1;
    rr(ctx, spot.x, y, spot.w, spot.h, 3); ctx.stroke();
    ctx.save();
    ctx.translate(spot.x + 15, y + 44); ctx.rotate(-Math.PI / 2);
    text(ctx, spot.colour.label, 0, 0, 12, '#fff6dd', 'center', 800);
    ctx.restore();
  });
  text(ctx, f.rugRead ? 'PULL IN RUG ORDER' : 'FOUR PROUD BOOKS', 247, 404, 12.5, '#ffe9a8', 'center', 800);
  // secret niche on the bottom shelf, revealed by the book order
  if (f.nicheOpen) {
    ctx.fillStyle = '#120b06'; rr(ctx, 238, 416, 76, 66, 6); ctx.fill();
    ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 3; rr(ctx, 238, 416, 76, 66, 6); ctx.stroke();
    if (!f.nicheLooted) {
      drawKeyIcon(ctx, 262, 442, 0.72, '#e8c85c');
      text(ctx, 'NICHE!', 276, 468, 12.5, '#ffe9a8', 'center', 900);
    } else text(ctx, 'EMPTY', 276, 449, 12, '#a88a5c', 'center', 800);
  } else {
    [196, 232, 268].forEach((x, i) => {
      ctx.fillStyle = ['#2e7f86', '#b03a48', '#d9a441'][i];
      rr(ctx, x, 424, 24, 40, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 4, 430, 5, 26);
    });
  }
}

function drawPainting(ctx, state) {
  const f = state.flags;
  ctx.save();
  ctx.translate(411, 209); ctx.rotate(-0.045);
  ctx.fillStyle = '#8a6a2e'; rr(ctx, -70, -74, 140, 148, 6); ctx.fill();
  const sky = ctx.createLinearGradient(0, -64, 0, 64);
  sky.addColorStop(0, '#f2c879'); sky.addColorStop(0.6, '#d96c41'); sky.addColorStop(1, '#5c3a4d');
  ctx.fillStyle = sky; rr(ctx, -60, -64, 120, 128, 4); ctx.fill();
  ctx.fillStyle = '#fff3c8'; ctx.beginPath(); ctx.arc(28, -30, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a4d';
  ctx.beginPath(); ctx.moveTo(-60, 64); ctx.lineTo(-18, 6); ctx.lineTo(16, 40); ctx.lineTo(38, 12); ctx.lineTo(60, 64); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#241735'; ctx.fillRect(-8, 34, 26, 30);
  ctx.beginPath(); ctx.moveTo(-12, 34); ctx.lineTo(5, 20); ctx.lineTo(22, 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(1, 44, 8, 10); // one lit window, no door
  ctx.restore();
  if (!f.paintingLooted) text(ctx, 'TILTED', 411, 292, 12, '#ffe9a8', 'center', 800);
}

function drawWindow(ctx, state) {
  const c = state.chamber;
  ctx.fillStyle = '#1a2440'; rr(ctx, 495, 128, 118, 205, 8); ctx.fill();
  ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 6; rr(ctx, 495, 128, 118, 205, 8); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,210,255,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(554, 128); ctx.lineTo(554, 333); ctx.moveTo(495, 230); ctx.lineTo(613, 230); ctx.stroke();
  // stars
  ctx.fillStyle = '#e8ecff';
  [[516, 152], [590, 146], [528, 286], [596, 300], [512, 210], [600, 196]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill();
  });
  // the moon, its lit fraction = phase/8, so the chart is readable
  const lit = c.moonPhase / 8;
  ctx.fillStyle = '#f4ecd2'; ctx.beginPath(); ctx.arc(554, 182, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#1a2440';
  ctx.beginPath(); ctx.arc(554 + (0.5 - lit) * 58, 182, 27, 0, 7); ctx.fill();
  ctx.fillStyle = state.chamber.theme.curtain;
  ctx.beginPath(); ctx.moveTo(495, 128); ctx.lineTo(528, 128); ctx.quadraticCurveTo(506, 240, 520, 333); ctx.lineTo(495, 333); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(613, 128); ctx.lineTo(580, 128); ctx.quadraticCurveTo(602, 240, 588, 333); ctx.lineTo(613, 333); ctx.closePath(); ctx.fill();
  // moon chart card
  ctx.fillStyle = '#f2e6c8'; rr(ctx, 502, 292, 104, 52, 5); ctx.fill();
  text(ctx, 'MOON CHART', 554, 306, 12, '#4a3520', 'center', 800);
  text(ctx, `PHASE ${c.moonPhase}`, 554, 328, 19, '#8a2e3f', 'center', 900);
}

function drawClock(ctx, state, time) {
  const c = state.chamber;
  const f = state.flags;
  ctx.fillStyle = '#4a2f1d'; rr(ctx, 632, 132, 86, 350, 10); ctx.fill();
  ctx.fillStyle = '#5c3a24'; rr(ctx, 642, 142, 66, 330, 8); ctx.fill();
  ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.arc(675, 196, 34, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(675, 196, 34, 0, 7); ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillStyle = '#4a3520';
    ctx.beginPath(); ctx.arc(675 + Math.sin(a) * 27, 196 - Math.cos(a) * 27, i % 3 === 0 ? 2.6 : 1.5, 0, 7); ctx.fill();
  }
  const hourAngle = ((c.clockHour % 12) + c.clockMinute / 60) / 12 * Math.PI * 2;
  const minuteAngle = c.clockMinute / 60 * Math.PI * 2;
  ctx.strokeStyle = '#2a1c10'; ctx.lineCap = 'round';
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(675, 196);
  ctx.lineTo(675 + Math.sin(hourAngle) * 19, 196 - Math.cos(hourAngle) * 19); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(675, 196);
  ctx.lineTo(675 + Math.sin(minuteAngle) * 27, 196 - Math.cos(minuteAngle) * 27); ctx.stroke();
  text(ctx, `${c.clockHour}:${String(c.clockMinute).padStart(2, '0')}`, 675, 246, 17, '#ffe9a8', 'center', 900);
  // pendulum case
  ctx.fillStyle = f.clockOpen ? '#241708' : '#3a2415';
  rr(ctx, 650, 268, 50, 150, 6); ctx.fill();
  const swing = f.gearInstalled ? Math.sin(time / 420) * 13 : 0;
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(675, 276); ctx.lineTo(675 + swing, 386); ctx.stroke();
  ctx.fillStyle = '#e8c85c'; ctx.beginPath(); ctx.arc(675 + swing, 394, 13, 0, 7); ctx.fill();
  if (f.clockOpen && !f.batteryTaken) {
    ctx.fillStyle = '#3f8a4a'; rr(ctx, 660, 300, 30, 44, 5); ctx.fill();
    text(ctx, '+', 675, 316, 20, '#ffffff', 'center', 900);
    text(ctx, 'CELL', 675, 334, 11, '#ffffff', 'center', 800);
  }
  text(ctx, f.gearInstalled ? 'TICKING' : (f.clockOpen ? 'GEAR MISSING' : 'SCREWED SHUT'), 675, 452, 11.5, '#ffe9a8', 'center', 800);
}

function drawUvWall(ctx, state) {
  const f = state.flags;
  const c = state.chamber;
  if (f.uvRevealed) {
    const glow = ctx.createRadialGradient(788, 216, 8, 788, 216, 96);
    glow.addColorStop(0, 'rgba(150,90,255,0.55)');
    glow.addColorStop(1, 'rgba(150,90,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(692, 120, 192, 192);
    ctx.save();
    ctx.shadowColor = '#a86bff'; ctx.shadowBlur = 26;
    text(ctx, String(c.uvDigit), 788, 208, 104, '#d8b8ff', 'center', 900);
    ctx.restore();
    text(ctx, 'UV INK', 788, 276, 15, '#c9a0ff', 'center', 900);
  } else {
    ctx.strokeStyle = 'rgba(255,246,221,0.28)'; ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]); rr(ctx, 736, 150, 104, 128, 8); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, '?', 788, 204, 54, 'rgba(255,246,221,0.4)', 'center', 900);
    text(ctx, 'BARE PLASTER', 788, 262, 12, 'rgba(255,246,221,0.65)', 'center', 800);
  }
}

function drawSafe(ctx, state) {
  const f = state.flags;
  ctx.fillStyle = '#2e3440'; rr(ctx, 738, 368, 120, 138, 12); ctx.fill();
  ctx.strokeStyle = '#98a4b4'; ctx.lineWidth = 4; rr(ctx, 738, 368, 120, 138, 12); ctx.stroke();
  if (f.safeOpen) {
    ctx.fillStyle = '#14181f'; rr(ctx, 750, 380, 96, 114, 8); ctx.fill();
    if (!f.safeLooted) {
      drawKeyIcon(ctx, 782, 424, 0.9, '#e8ecf2');
      drawGearIcon(ctx, 822, 424, 20, '#e8c85c');
      text(ctx, 'TAKE THEM', 798, 472, 13, '#ffe9a8', 'center', 900);
    } else text(ctx, 'EMPTY', 798, 436, 15, '#7a8494', 'center', 900);
  } else {
    ctx.fillStyle = '#454f5e'; ctx.beginPath(); ctx.arc(798, 428, 36, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c8d2de'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(798, 428, 36, 0, 7); ctx.stroke();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      ctx.fillStyle = '#e8ecf2';
      ctx.beginPath(); ctx.arc(798 + Math.sin(a) * 28, 428 - Math.cos(a) * 28, 2.4, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(798, 428); ctx.lineTo(798 + 22, 428 - 16); ctx.stroke();
    text(ctx, 'SAFE · 3 NUMBERS', 798, 490, 12.5, '#d8e2ee', 'center', 900);
  }
}

function drawDesk(ctx, state) {
  const f = state.flags;
  const pinned = isPinned(state, 'desk');
  ctx.fillStyle = '#5c3a24'; rr(ctx, 348, 440, 198, 84, 7); ctx.fill();
  ctx.fillStyle = '#6e472c'; rr(ctx, 340, 428, 214, 20, 6); ctx.fill();
  // lamp
  ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(392, 428); ctx.lineTo(392, 386); ctx.stroke();
  ctx.fillStyle = '#2e7f5a';
  ctx.beginPath(); ctx.moveTo(362, 390); ctx.lineTo(422, 390); ctx.lineTo(406, 360); ctx.lineTo(378, 360); ctx.closePath(); ctx.fill();
  const lampGlow = ctx.createRadialGradient(392, 398, 4, 392, 398, 92);
  lampGlow.addColorStop(0, 'rgba(255,217,138,0.5)'); lampGlow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = lampGlow; ctx.fillRect(300, 306, 184, 184);
  // drawer
  ctx.fillStyle = f.drawerOpen ? '#241708' : '#4a2f1d';
  rr(ctx, 412, 456, 122, 52, 6); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3; rr(ctx, 412, 456, 122, 52, 6); ctx.stroke();
  if (!f.drawerOpen) {
    ctx.fillStyle = '#e8c85c'; ctx.beginPath(); ctx.arc(473, 482, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a1c10'; ctx.fillRect(471, 482, 4, 10);
    text(ctx, 'BRASS LOCK', 473, 448, 11, '#ffe9a8', 'center', 800);
  } else if (!f.drawerLooted) {
    text(ctx, 'DEAD TORCH', 473, 482, 15, '#ffe9a8', 'center', 900);
  } else text(ctx, 'DRAWER OPEN', 473, 482, 13, '#a88a5c', 'center', 800);
  if (pinned) drawPinnedBanner(ctx, 447, 404, 'PINNED BY THE WALL');
}

function drawPinnedBanner(ctx, x, y, label) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.06);
  ctx.fillStyle = '#b03a2e'; rr(ctx, -86, -15, 172, 30, 6); ctx.fill();
  text(ctx, '⚠ ' + label, 0, 1, 13.5, '#ffffff', 'center', 900);
  ctx.restore();
}

function drawVault(ctx, state) {
  const f = state.flags;
  const c = state.chamber;
  ctx.fillStyle = '#3a2a4d'; rr(ctx, 498, 362, 116, 140, 10); ctx.fill();
  ctx.strokeStyle = '#a86bff'; ctx.lineWidth = 3; rr(ctx, 498, 362, 116, 140, 10); ctx.stroke();
  text(ctx, 'SIDE VAULT', 556, 382, 13, '#d8b8ff', 'center', 900);
  const kindIcon = { bells: '🔔', weights: '⚖', valves: '◎', stars: '★' }[c.vaultKind];
  text(ctx, kindIcon, 556, 420, 40, '#ffe9a8', 'center', 900);
  text(ctx, f.vaultOpen ? (f.vaultLooted ? 'EMPTY' : 'BRACE + GEM') : c.vaultKind.toUpperCase() + ' PUZZLE', 556, 462, 13, '#ffe9a8', 'center', 900);
  text(ctx, { bells: 'ring chart order', weights: 'match the target', valves: 'align every pipe', stars: 'touch chart order' }[c.vaultKind], 556, 484, 11, '#c9b8e8', 'center', 700);
}

function drawPlantAndUmbrella(ctx, state) {
  const f = state.flags;
  // plant pot
  ctx.fillStyle = '#a85a32';
  ctx.beginPath(); ctx.moveTo(882, 492); ctx.lineTo(938, 492); ctx.lineTo(928, 546); ctx.lineTo(892, 546); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2415'; ctx.fillRect(880, 484, 60, 12);
  ctx.strokeStyle = '#3f8a4a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  [[910, 484, 886, 438], [910, 484, 910, 428], [910, 484, 936, 440], [910, 484, 896, 452], [910, 484, 926, 454]].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, y1 - 24, x2, y2); ctx.stroke();
    ctx.fillStyle = '#4aa85a'; ctx.beginPath(); ctx.ellipse(x2, y2, 11, 6, 0.6, 0, 7); ctx.fill();
  });
  if (isPinned(state, 'plant')) drawPinnedBanner(ctx, 910, 400, 'PINNED!');
  else if (!f.plantDug) text(ctx, 'FRESH SOIL', 910, 562, 11.5, '#ffe9a8', 'center', 800);
  // umbrella stand
  ctx.fillStyle = '#33565c'; rr(ctx, 176, 512, 42, 68, 6); ctx.fill();
  ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(188, 512); ctx.lineTo(178, 452); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(204, 512); ctx.lineTo(216, 458); ctx.stroke();
  ctx.fillStyle = '#b03a48';
  ctx.beginPath(); ctx.moveTo(164, 470); ctx.quadraticCurveTo(180, 436, 196, 470); ctx.closePath(); ctx.fill();
  if (!f.handleTaken) text(ctx, 'HANDLE?', 197, 502, 10.5, '#ffe9a8', 'center', 800);
}

function drawRug(ctx, state) {
  const c = state.chamber;
  const stripes = c.bookOrder.map((id) => BOOK_COLOURS.find((b) => b.id === id).fill);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(392, 584); ctx.lineTo(744, 584); ctx.lineTo(716, 532); ctx.lineTo(420, 532); ctx.closePath();
  ctx.clip();
  stripes.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.fillRect(392 + i * 88, 528, 88, 60);
  });
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(392, 576, 352, 8);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,233,168,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(392, 584); ctx.lineTo(744, 584); ctx.lineTo(716, 532); ctx.lineTo(420, 532); ctx.closePath(); ctx.stroke();
  text(ctx, c.bookOrder.map((id) => id.toUpperCase()).join(' → '), 568, 560, 15, '#ffffff', 'center', 900);
}

export function drawKeyIcon(ctx, x, y, scale, colour) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.strokeStyle = colour; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-16, 0, 13, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(30, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(20, 12); ctx.moveTo(30, 0); ctx.lineTo(30, 15); ctx.stroke();
  ctx.restore();
}

export function drawGearIcon(ctx, x, y, radius, colour) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = colour;
  for (let i = 0; i < 8; i += 1) {
    ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillRect(-radius * 0.22, -radius * 1.25, radius * 0.44, radius * 0.55);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a1c10'; ctx.beginPath(); ctx.arc(0, 0, radius * 0.42, 0, 7); ctx.fill();
  ctx.restore();
}

function drawPadlock(ctx, x, y, open, colour) {
  ctx.strokeStyle = open ? '#7ee8a2' : '#d8dee8'; ctx.lineWidth = 8;
  ctx.beginPath();
  if (open) ctx.arc(x + 6, y - 16, 20, Math.PI * 0.95, Math.PI * 2.05);
  else ctx.arc(x, y - 14, 20, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = colour; rr(ctx, x - 30, y - 14, 60, 52, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; rr(ctx, x - 30, y - 14, 60, 52, 9); ctx.stroke();
  ctx.fillStyle = '#2a1c10'; ctx.beginPath(); ctx.arc(x, y + 6, 7, 0, 7); ctx.fill();
  ctx.fillRect(x - 3, y + 6, 6, 13);
  if (open) drawCheck(ctx, x + 30, y - 30);
}

function drawCheck(ctx, x, y) {
  ctx.fillStyle = '#2e9a5a'; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x - 2, y + 6); ctx.lineTo(x + 8, y - 6); ctx.stroke();
}

function drawDoor(ctx, state) {
  const f = state.flags;
  ctx.fillStyle = '#4a2c18'; rr(ctx, 962, 122, 152, 442, 12); ctx.fill();
  ctx.fillStyle = '#5e3a20'; rr(ctx, 974, 134, 128, 418, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3;
  [986, 1038, 1090].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 140); ctx.lineTo(x, 546); ctx.stroke(); });
  text(ctx, 'EXIT', 1038, 158, 24, '#ffe9a8', 'center', 900);
  // tally marks: one per shrink, scratched beside the locks
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < state.shrinkLevel; i += 1) {
    ctx.beginPath(); ctx.moveTo(982 + i * 12, 176); ctx.lineTo(986 + i * 12, 194); ctx.stroke();
  }
  if (f.braceArmed) {
    ctx.save(); ctx.translate(1038, 343); ctx.rotate(0.5);
    ctx.fillStyle = '#8a6a2e'; rr(ctx, -96, -13, 192, 26, 6); ctx.fill();
    ctx.fillStyle = '#c9a45c'; rr(ctx, -96, -13, 192, 9, 4); ctx.fill();
    text(ctx, 'BRACED', 0, 1, 15, '#2a1c10', 'center', 900);
    ctx.restore();
  }
  // three locks, big enough to read at thumbnail size
  drawPadlock(ctx, 1040, 240, state.locks.padlock, '#e8b45c');
  text(ctx, state.locks.padlock ? 'OPEN' : 'IRON PADLOCK', 1040, 292, 12.5, state.locks.padlock ? '#7ee8a2' : '#ffe9a8', 'center', 900);
  // dial lock
  ctx.fillStyle = '#454f5e'; ctx.beginPath(); ctx.arc(1040, 350, 34, 0, 7); ctx.fill();
  ctx.strokeStyle = state.locks.dial ? '#7ee8a2' : '#c8d2de'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(1040, 350, 34, 0, 7); ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillStyle = '#e8ecf2'; ctx.beginPath();
    ctx.arc(1040 + Math.sin(a) * 26, 350 - Math.cos(a) * 26, 2.2, 0, 7); ctx.fill();
  }
  drawKeyIcon(ctx, 1040, 350, 0.62, '#e8ecf2');
  if (state.locks.dial) drawCheck(ctx, 1072, 320);
  text(ctx, state.locks.dial ? 'OPEN' : 'SILVER DIAL', 1040, 400, 12.5, state.locks.dial ? '#7ee8a2' : '#ffe9a8', 'center', 900);
  // keypad lock
  ctx.fillStyle = '#1d2733'; rr(ctx, 1006, 424, 68, 92, 9); ctx.fill();
  ctx.strokeStyle = state.locks.keypad ? '#7ee8a2' : '#e8c85c'; ctx.lineWidth = 3;
  rr(ctx, 1006, 424, 68, 92, 9); ctx.stroke();
  ctx.fillStyle = state.locks.keypad ? '#7ee8a2' : '#ffb45c';
  rr(ctx, 1014, 432, 52, 18, 4); ctx.fill();
  text(ctx, state.locks.keypad ? 'OPEN' : '• • • •', 1040, 442, 12, '#14202e', 'center', 900);
  for (let r = 0; r < 3; r += 1) for (let col = 0; col < 3; col += 1) {
    ctx.fillStyle = '#33465c'; rr(ctx, 1016 + col * 18, 458 + r * 18, 14, 14, 3); ctx.fill();
    text(ctx, String(r * 3 + col + 1), 1023 + col * 18, 466 + r * 18, 10, '#d8e2ee', 'center', 800);
  }
  if (state.locks.keypad) drawCheck(ctx, 1072, 424);
  text(ctx, 'KEYPAD', 1040, 532, 12.5, '#ffe9a8', 'center', 900);
  if (state.escaped) {
    const light = ctx.createLinearGradient(962, 0, 1114, 0);
    light.addColorStop(0, 'rgba(255,240,190,0.15)');
    light.addColorStop(1, 'rgba(255,240,190,0.85)');
    ctx.fillStyle = light; rr(ctx, 962, 122, 152, 442, 12); ctx.fill();
  }
}

// The protagonist: calm at 100%, squeezed and sweating at 46%.
function drawHero(ctx, state, time) {
  const squeeze = state.shrinkLevel / 3;
  const x = 898; const floorY = 586;
  const bob = Math.sin(time / 380) * 2;
  const h = 118 - squeeze * 26;
  ctx.save();
  ctx.translate(x, floorY + bob);
  ctx.scale(1.28 * (1 - squeeze * 0.22), 1.28);
  // legs / coat
  ctx.fillStyle = '#2a3358';
  ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-11, -h * 0.52); ctx.lineTo(11, -h * 0.52); ctx.lineTo(17, 0); ctx.lineTo(5, 0); ctx.lineTo(0, -h * 0.34); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a2e3f'; rr(ctx, -21, -h * 0.86, 42, h * 0.42, 10); ctx.fill();
  ctx.fillStyle = '#d9a441'; ctx.fillRect(-21, -h * 0.52, 42, 6);
  // arms braced against the closing walls when it gets tight
  ctx.strokeStyle = '#8a2e3f'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  const reach = 26 + squeeze * 30;
  ctx.beginPath(); ctx.moveTo(-18, -h * 0.8); ctx.lineTo(-reach, -h * (0.72 + squeeze * 0.2)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(18, -h * 0.8); ctx.lineTo(reach, -h * (0.72 + squeeze * 0.2)); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(-reach, -h * (0.72 + squeeze * 0.2), 7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(reach, -h * (0.72 + squeeze * 0.2), 7, 0, 7); ctx.fill();
  // head
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(0, -h * 0.97, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(0, -h * 1.0, 17, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(-17, -h * 1.0 - 3, 34, 6);
  // face: determined, then alarmed
  ctx.fillStyle = '#2a1c10';
  ctx.beginPath(); ctx.arc(-6, -h * 0.97, 2.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -h * 0.97, 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (squeeze > 0.5) ctx.arc(0, -h * 0.885, 4.5, 0, 7);
  else { ctx.moveTo(-5, -h * 0.895); ctx.lineTo(5, -h * 0.895); }
  ctx.stroke();
  if (squeeze > 0.3) {
    ctx.fillStyle = '#9ad4ff';
    ctx.beginPath(); ctx.ellipse(19, -h * 0.94 + Math.sin(time / 160) * 2, 3, 5, 0.4, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawCracksAndDust(ctx, state, time) {
  if (state.shrinkLevel === 0) return;
  ctx.strokeStyle = 'rgba(20,12,6,0.55)';
  ctx.lineWidth = 2;
  const cracks = [
    [170, 110, 220, 170, 205, 230], [1090, 100, 1040, 180, 1065, 250],
    [420, 92, 460, 150, 440, 205], [860, 580, 820, 520, 845, 470],
  ];
  cracks.slice(0, state.shrinkLevel + 1).forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  });
  if (state.dust > 0.02) {
    ctx.fillStyle = `rgba(230,210,170,${state.dust * 0.5})`;
    for (let i = 0; i < 46; i += 1) {
      const x = ROOM.x + ((i * 197) % ROOM.w);
      const y = ROOM.y + ((i * 131 + Math.floor(time / 30)) % ROOM.h);
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, 7); ctx.fill();
    }
  }
  // pressure vignette closes with the walls
  const p = pressure(state) / 100;
  if (p > 0) {
    const vig = ctx.createRadialGradient(640, 340, 300, 640, 340, 720);
    vig.addColorStop(0, 'rgba(60,10,10,0)');
    vig.addColorStop(1, `rgba(60,10,10,${p * 0.55})`);
    ctx.fillStyle = vig; ctx.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h);
  }
}

// The room itself, drawn at the current shrink scale around its centre.
export function drawRoom(ctx, state, time) {
  const c = state.chamber;
  const theme = c.theme;
  ctx.save();
  ctx.translate(ROOM_CENTRE.x, ROOM_CENTRE.y);
  const shakeX = state.shake > 0.02 ? (Math.random() - 0.5) * 9 * state.shake : 0;
  const shakeY = state.shake > 0.02 ? (Math.random() - 0.5) * 7 * state.shake : 0;
  ctx.translate(shakeX, shakeY);
  ctx.scale(state.displayedScale, state.displayedScale);
  ctx.translate(-ROOM_CENTRE.x, -ROOM_CENTRE.y);

  // walls and floor
  const wallGrad = ctx.createLinearGradient(0, ROOM.y, 0, ROOM.y + ROOM.h);
  wallGrad.addColorStop(0, shade(theme.wall, 1.18));
  wallGrad.addColorStop(0.72, theme.wall);
  wallGrad.addColorStop(1, theme.wallDark);
  ctx.fillStyle = wallGrad; rr(ctx, ROOM.x, ROOM.y, ROOM.w, ROOM.h, 16); ctx.fill();
  ctx.save(); rr(ctx, ROOM.x, ROOM.y, ROOM.w, ROOM.h, 16); ctx.clip();
  // wallpaper diamonds
  ctx.strokeStyle = 'rgba(255,246,221,0.07)'; ctx.lineWidth = 1.4;
  for (let x = ROOM.x - ROOM.h; x < ROOM.x + ROOM.w; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, ROOM.y); ctx.lineTo(x + ROOM.h, ROOM.y + ROOM.h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + ROOM.h, ROOM.y); ctx.lineTo(x, ROOM.y + ROOM.h); ctx.stroke();
  }
  // floorboards in perspective
  const floorY = 500;
  ctx.fillStyle = theme.floor; ctx.fillRect(ROOM.x, floorY, ROOM.w, ROOM.y + ROOM.h - floorY);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 12; i += 1) {
    const xTop = ROOM.x + (ROOM.w / 12) * i;
    const xBot = ROOM_CENTRE.x + (xTop - ROOM_CENTRE.x) * 1.35;
    ctx.beginPath(); ctx.moveTo(xTop, floorY); ctx.lineTo(xBot, ROOM.y + ROOM.h); ctx.stroke();
  }
  [522, 550, 580].forEach((y) => { ctx.beginPath(); ctx.moveTo(ROOM.x, y); ctx.lineTo(ROOM.x + ROOM.w, y); ctx.stroke(); });
  ctx.fillStyle = 'rgba(255,217,138,0.10)'; ctx.fillRect(ROOM.x, floorY, ROOM.w, 5);

  drawRug(ctx, state);
  drawBookshelf(ctx, state);
  drawPainting(ctx, state);
  drawWindow(ctx, state);
  drawClock(ctx, state, time);
  drawUvWall(ctx, state);
  drawDesk(ctx, state);
  drawVault(ctx, state);
  drawSafe(ctx, state);
  drawPlantAndUmbrella(ctx, state);
  drawDoor(ctx, state);
  drawHero(ctx, state, time);
  drawCracksAndDust(ctx, state, time);
  ctx.restore();

  // heavy frame that is the wall itself
  ctx.strokeStyle = theme.trim; ctx.lineWidth = 7;
  rr(ctx, ROOM.x, ROOM.y, ROOM.w, ROOM.h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
  rr(ctx, ROOM.x + 7, ROOM.y + 7, ROOM.w - 14, ROOM.h - 14, 12); ctx.stroke();
  ctx.restore();

  // room-size badge rides the shrinking frame
  const badgeY = ROOM_CENTRE.y - (ROOM.h * state.displayedScale) / 2 - 2;
  ctx.fillStyle = state.shrinkLevel >= 2 ? '#b03a2e' : '#8a6a2e';
  rr(ctx, ROOM_CENTRE.x - 118, badgeY - 17, 236, 34, 17); ctx.fill();
  text(ctx, `ROOM ${SHRINK_LABELS[state.shrinkLevel]} · LOCKS ${locksOpenCount(state)}/3`, ROOM_CENTRE.x, badgeY + 1, 17, '#ffffff', 'center', 900);
}
