// ui-panels.js — header with the pressure gauge, the satchel inventory,
// the message line, and the four panels (safe dial, keypad, side vault,
// clue journal) plus the escape settlement card. Every panel button is a
// real click target; layout constants are exported for the input layer.

import { ITEMS, SHRINK_LABELS, elapsedSeconds, locksOpenCount, pressure } from './puzzle-chain.js';
import { VAULT_TITLES, catalogueTotals } from './chamber-catalog.js';
import { rr, text, drawKeyIcon, drawGearIcon } from './room-render.js';

export const HEADER_BUTTONS = [
  { id: 'hint', label: 'HINT (H)', x: 1012, y: 10, w: 118, h: 42 },
  { id: 'journal', label: 'JOURNAL (J)', x: 1140, y: 10, w: 128, h: 42 },
];
export const SLOT = { w: 112, h: 76, gap: 9, y: 626, count: 9 };
export function slotRect(index) {
  const total = SLOT.count * SLOT.w + (SLOT.count - 1) * SLOT.gap;
  const startX = (1280 - total) / 2 + 52;
  return { x: startX + index * (SLOT.w + SLOT.gap), y: SLOT.y, w: SLOT.w, h: SLOT.h };
}
export const PANEL = { x: 400, y: 118, w: 480, h: 452 };
export const SAFE_WHEELS = [0, 1, 2].map((i) => ({ x: 468 + i * 122, y: 252, w: 96, h: 128 }));
export const SAFE_OPEN_BTN = { x: 520, y: 462, w: 240, h: 56 };
export const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK']
  .map((label, i) => ({ label, x: 492 + (i % 3) * 104, y: 268 + Math.floor(i / 3) * 66, w: 88, h: 54 }));
export const VAULT_TARGETS = {
  bells: [0, 1, 2, 3, 4].map((i) => ({ x: 448 + i * 80, y: 300, w: 68, h: 110 })),
  stars: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 462 + (i % 3) * 128, y: 262 + Math.floor(i / 3) * 118, w: 96, h: 96 })),
  weights: [0, 1, 2, 3, 4].map((i) => ({ x: 448 + i * 80, y: 330, w: 68, h: 92 })),
  valves: [0, 1, 2, 3].map((i) => ({ x: 462 + i * 96, y: 300, w: 84, h: 110 })),
};
export const SETTLEMENT_NEXT = { x: 452, y: 500, w: 176, h: 54 };
export const SETTLEMENT_REPLAY = { x: 652, y: 500, w: 176, h: 54 };

const totals = catalogueTotals();

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHeader(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,26,0.92)';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = '#e8c85c'; ctx.fillRect(0, 62, 1280, 2);
  text(ctx, 'EVERY LOCK CRUSHES THE ROOM', 16, 24, 27, '#ffe9a8', 'left', 900);
  text(ctx, `${totals.locks} locks · ${totals.clues.toLocaleString('en-US')} hidden clues · ${totals.chambers} crushing chambers`, 17, 50, 15.5, '#b8c8de', 'left', 700);
  text(ctx, `CHAMBER ${state.chamber.number}/${totals.chambers}`, 640, 22, 19, '#ffffff', 'center', 900);
  text(ctx, state.chamber.name, 640, 47, 14.5, '#b8c8de', 'center', 700);
  // pressure gauge: the cost of every lock, always visible
  const p = pressure(state);
  text(ctx, `ROOM ${SHRINK_LABELS[state.shrinkLevel]}`, 872, 22, 27, p >= 36 ? '#ff7a5c' : '#ffb45c', 'center', 900);
  ctx.fillStyle = '#26344a'; rr(ctx, 792, 38, 160, 11, 5); ctx.fill();
  ctx.fillStyle = p >= 36 ? '#e84a2e' : '#ffb45c';
  if (p > 0) { rr(ctx, 792, 38, Math.max(11, 160 * p / 54), 11, 5); ctx.fill(); }
  text(ctx, `pressure ${p}% · locks ${locksOpenCount(state)}/3 · ${formatTime(elapsedSeconds(state))}`, 872, 56, 11, '#b8c8de', 'center', 700);
  HEADER_BUTTONS.forEach((btn) => {
    ctx.fillStyle = '#1d2c44'; rr(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 2; rr(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 15, '#ffe9a8', 'center', 900);
  });
}

function drawItemIcon(ctx, itemId, x, y) {
  ctx.save(); ctx.translate(x, y);
  switch (itemId) {
    case 'screwdriver':
      ctx.rotate(-0.7);
      ctx.fillStyle = '#d96c41'; rr(ctx, -9, -4, 26, 12, 5); ctx.fill();
      ctx.fillStyle = '#c8d2de'; ctx.fillRect(16, -2, 20, 5);
      break;
    case 'brassKey': drawKeyIcon(ctx, 0, 0, 0.95, '#e8c85c'); break;
    case 'silverKey': drawKeyIcon(ctx, 0, 0, 0.95, '#e8ecf2'); break;
    case 'ironKey': drawKeyIcon(ctx, 0, 0, 0.95, '#98a4b4'); break;
    case 'crowbarHead':
      ctx.strokeStyle = '#98a4b4'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 14); ctx.quadraticCurveTo(6, -18, 24, -8); ctx.stroke();
      break;
    case 'crowbarHandle':
      ctx.rotate(-0.6); ctx.fillStyle = '#a87848'; rr(ctx, -26, -6, 52, 12, 6); ctx.fill();
      break;
    case 'crowbar':
      ctx.rotate(-0.6);
      ctx.fillStyle = '#a87848'; rr(ctx, -30, -6, 44, 12, 6); ctx.fill();
      ctx.strokeStyle = '#c8d2de'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.quadraticCurveTo(30, -16, 38, -4); ctx.stroke();
      break;
    case 'torch':
      ctx.rotate(-0.7);
      ctx.fillStyle = '#5a6a7a'; rr(ctx, -24, -8, 34, 16, 5); ctx.fill();
      ctx.fillStyle = '#8a9aaa'; ctx.beginPath(); ctx.moveTo(10, -13); ctx.lineTo(26, -7); ctx.lineTo(26, 7); ctx.lineTo(10, 13); ctx.closePath(); ctx.fill();
      break;
    case 'uvTorch': {
      ctx.rotate(-0.7);
      ctx.fillStyle = '#6b4a9a'; rr(ctx, -24, -8, 34, 16, 5); ctx.fill();
      ctx.fillStyle = '#a86bff'; ctx.beginPath(); ctx.moveTo(10, -13); ctx.lineTo(26, -7); ctx.lineTo(26, 7); ctx.lineTo(10, 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(168,107,255,0.35)';
      ctx.beginPath(); ctx.moveTo(26, -7); ctx.lineTo(52, -20); ctx.lineTo(52, 20); ctx.lineTo(26, 7); ctx.closePath(); ctx.fill();
      break;
    }
    case 'battery':
      ctx.fillStyle = '#3f8a4a'; rr(ctx, -13, -22, 26, 44, 5); ctx.fill();
      ctx.fillStyle = '#c8d2de'; ctx.fillRect(-6, -28, 12, 7);
      text(ctx, '+', 0, -6, 22, '#ffffff', 'center', 900);
      break;
    case 'gear': drawGearIcon(ctx, 0, 0, 21, '#e8c85c'); break;
    case 'brace':
      ctx.rotate(-0.35);
      ctx.fillStyle = '#8a6a2e'; rr(ctx, -34, -9, 68, 18, 5); ctx.fill();
      ctx.fillStyle = '#c9a45c'; rr(ctx, -34, -9, 68, 7, 3); ctx.fill();
      break;
    default:
      text(ctx, '?', 0, 0, 30, '#ffe9a8', 'center', 900);
  }
  ctx.restore();
}

export function drawSatchel(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,26,0.94)';
  ctx.fillRect(0, 606, 1280, 114);
  ctx.fillStyle = '#e8c85c'; ctx.fillRect(0, 606, 1280, 2);
  text(ctx, state.message, 640, 618, 16.5, '#c8f0d8', 'center', 800);
  text(ctx, 'SATCHEL', 58, 664, 16, '#ffe9a8', 'center', 900);
  text(ctx, 'click item, then target', 58, 688, 10.5, '#8aa0b8', 'center', 700);
  // gems counter
  for (let i = 0; i < 3; i += 1) {
    const got = i < state.flags.gems.length;
    ctx.fillStyle = got ? '#4ad4e8' : '#26344a';
    ctx.save(); ctx.translate(34 + i * 26, 636); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-7, -7, 14, 14); ctx.restore();
  }
  for (let i = 0; i < SLOT.count; i += 1) {
    const rect = slotRect(i);
    const itemId = state.items[i];
    const selected = itemId && state.selected === itemId;
    ctx.fillStyle = selected ? '#3a2c14' : '#16233a';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 12); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd98a' : '#3a4c68';
    ctx.lineWidth = selected ? 4 : 2;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 12); ctx.stroke();
    if (itemId) {
      ctx.save(); ctx.translate(rect.x + rect.w / 2, rect.y + 31); ctx.scale(0.84, 0.84); ctx.translate(-(rect.x + rect.w / 2), -(rect.y + 31)); drawItemIcon(ctx, itemId, rect.x + rect.w / 2, rect.y + 31); ctx.restore();
      text(ctx, ITEMS[itemId].label, rect.x + rect.w / 2, rect.y + 62, 13.5, selected ? '#ffd98a' : '#d8e2ee', 'center', 900);
    }
  }
}

function panelShell(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(5,9,18,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#16233a'; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.fill();
  ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 3; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.stroke();
  text(ctx, title, 640, PANEL.y + 38, 25, '#ffe9a8', 'center', 900);
  text(ctx, subtitle, 640, PANEL.y + 68, 15, '#b8c8de', 'center', 700);
  text(ctx, 'Esc / click outside to close', 640, PANEL.y + PANEL.h - 20, 12.5, '#7a8ca4', 'center', 700);
}

export function drawSafePanel(ctx, state) {
  panelShell(ctx, 'THE SAFE REMEMBERS THREE NUMBERS', 'clock hour · moon phase · ultraviolet digit — click a wheel to turn it');
  const labels = ['CLOCK HOUR', 'MOON PHASE', 'UV DIGIT'];
  SAFE_WHEELS.forEach((wheel, i) => {
    ctx.fillStyle = '#0e1830'; rr(ctx, wheel.x, wheel.y, wheel.w, wheel.h, 14); ctx.fill();
    ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 3; rr(ctx, wheel.x, wheel.y, wheel.w, wheel.h, 14); ctx.stroke();
    text(ctx, '▲', wheel.x + wheel.w / 2, wheel.y + 20, 17, '#e8c85c', 'center', 900);
    text(ctx, String(state.safeWheels[i]), wheel.x + wheel.w / 2, wheel.y + 66, 58, '#ffffff', 'center', 900);
    text(ctx, labels[i], wheel.x + wheel.w / 2, wheel.y + wheel.h - 16, 12, '#b8c8de', 'center', 900);
  });
  ctx.fillStyle = '#2e9a5a'; rr(ctx, SAFE_OPEN_BTN.x, SAFE_OPEN_BTN.y, SAFE_OPEN_BTN.w, SAFE_OPEN_BTN.h, 12); ctx.fill();
  text(ctx, 'OPEN SAFE', 640, SAFE_OPEN_BTN.y + 29, 21, '#ffffff', 'center', 900);
  text(ctx, state.message, 640, 430, 14.5, '#c8f0d8', 'center', 700);
}

export function drawKeypadPanel(ctx, state) {
  panelShell(ctx, 'KEYPAD LOCK', state.flags.codeHeard
    ? 'the repaired clock chimed four notes — type them'
    : 'four digits. the room has not told you them yet…');
  ctx.fillStyle = '#0e1830'; rr(ctx, 520, 196, 240, 54, 10); ctx.fill();
  ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 3; rr(ctx, 520, 196, 240, 54, 10); ctx.stroke();
  const shown = [0, 1, 2, 3].map((i) => (state.keypadEntry[i] === undefined ? '•' : String(state.keypadEntry[i]))).join('  ');
  text(ctx, shown, 640, 224, 32, '#ffb45c', 'center', 900);
  KEYPAD_KEYS.forEach((key) => {
    ctx.fillStyle = key.label === 'OK' ? '#2e9a5a' : (key.label === 'C' ? '#8a3a3a' : '#26344a');
    rr(ctx, key.x, key.y, key.w, key.h, 10); ctx.fill();
    ctx.strokeStyle = '#4a607e'; ctx.lineWidth = 2; rr(ctx, key.x, key.y, key.w, key.h, 10); ctx.stroke();
    text(ctx, key.label, key.x + key.w / 2, key.y + key.h / 2 + 1, 23, '#ffffff', 'center', 900);
  });
}

export function drawVaultPanel(ctx, state) {
  const c = state.chamber;
  panelShell(ctx, VAULT_TITLES[c.vaultKind], 'reward: a wall brace that holds the walls once, plus a gem');
  const targets = VAULT_TARGETS[c.vaultKind];
  if (c.vaultKind === 'bells') {
    text(ctx, `Chart order: ${c.bellOrder.map((b) => b + 1).join(' → ')}`, 640, 222, 21, '#ffe9a8', 'center', 900);
    targets.forEach((t, i) => {
      const rung = state.vaultProgress.includes(i);
      ctx.fillStyle = rung ? '#3a2c14' : '#0e1830'; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.fill();
      ctx.strokeStyle = rung ? '#ffd98a' : '#8a6a2e'; ctx.lineWidth = 3; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.stroke();
      text(ctx, '🔔', t.x + t.w / 2, t.y + 42, 36, '#ffe9a8', 'center', 900);
      text(ctx, String(i + 1), t.x + t.w / 2, t.y + 86, 22, '#ffffff', 'center', 900);
    });
  } else if (c.vaultKind === 'stars') {
    text(ctx, `Chart order: ${c.starOrder.map((s) => s + 1).join(' → ')}`, 640, 222, 21, '#ffe9a8', 'center', 900);
    targets.forEach((t, i) => {
      const lit = state.vaultProgress.includes(i);
      ctx.fillStyle = lit ? '#3a2c14' : '#0e1830'; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.fill();
      ctx.strokeStyle = lit ? '#ffd98a' : '#4a607e'; ctx.lineWidth = 3; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.stroke();
      text(ctx, '★', t.x + t.w / 2, t.y + 38, 38, lit ? '#ffd98a' : '#b8c8de', 'center', 900);
      text(ctx, String(i + 1), t.x + t.w / 2, t.y + 74, 20, '#ffffff', 'center', 900);
    });
  } else if (c.vaultKind === 'weights') {
    const weights = [1, 2, 3, 5, 8];
    const total = state.vaultWeights.reduce((sum, i) => sum + weights[i], 0);
    text(ctx, `Target ${c.weightTarget} kg · on the pan: ${total} kg`, 640, 222, 22, '#ffe9a8', 'center', 900);
    // balance beam tilts with the error
    const tilt = Math.max(-0.16, Math.min(0.16, (total - c.weightTarget) * 0.03));
    ctx.save(); ctx.translate(640, 268); ctx.rotate(tilt);
    ctx.fillStyle = '#c9a45c'; ctx.fillRect(-190, -4, 380, 8);
    ctx.restore();
    ctx.fillStyle = '#8a6a2e'; ctx.beginPath();
    ctx.moveTo(640, 262); ctx.lineTo(618, 306); ctx.lineTo(662, 306); ctx.closePath(); ctx.fill();
    targets.forEach((t, i) => {
      const on = state.vaultWeights.includes(i);
      ctx.fillStyle = on ? '#3a2c14' : '#0e1830'; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.fill();
      ctx.strokeStyle = on ? '#ffd98a' : '#8a6a2e'; ctx.lineWidth = 3; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.stroke();
      text(ctx, '⚖', t.x + t.w / 2, t.y + 30, 28, '#ffe9a8', 'center', 900);
      text(ctx, weights[i] + ' kg', t.x + t.w / 2, t.y + 66, 19, '#ffffff', 'center', 900);
    });
  } else {
    text(ctx, `Gauges want: ${c.valveTargets.map((t) => t * 90 + '°').join(' · ')}`, 640, 222, 21, '#ffe9a8', 'center', 900);
    targets.forEach((t, i) => {
      const angle = state.vaultValves[i] * Math.PI / 2;
      const right = state.vaultValves[i] === c.valveTargets[i];
      ctx.fillStyle = '#0e1830'; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.fill();
      ctx.strokeStyle = right ? '#7ee8a2' : '#8a6a2e'; ctx.lineWidth = 3; rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.stroke();
      ctx.save(); ctx.translate(t.x + t.w / 2, t.y + 44); ctx.rotate(angle);
      ctx.strokeStyle = '#e8b45c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.stroke();
      ctx.restore();
      text(ctx, `${state.vaultValves[i] * 90}°`, t.x + t.w / 2, t.y + 90, 18, '#ffffff', 'center', 900);
    });
  }
  text(ctx, state.message, 640, 462, 14.5, '#c8f0d8', 'center', 700);
}

export function drawJournalPanel(ctx, state) {
  panelShell(ctx, 'CLUE JOURNAL', 'everything the room has told you, in the order it told you');
  if (state.journal.length === 0) {
    text(ctx, 'Nothing yet. Explore: painting, rug, window, clock…', 640, 300, 17, '#b8c8de', 'center', 700);
  }
  state.journal.slice(-9).forEach((line, i) => {
    text(ctx, '•  ' + line, PANEL.x + 36, 232 + i * 34, 16, '#e8ecf2', 'left', 700);
  });
}

export function drawSettlement(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,18,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#16233a'; rr(ctx, 372, 128, 536, 452, 20); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4; rr(ctx, 372, 128, 536, 452, 20); ctx.stroke();
  text(ctx, '🏆 YOU ESCAPED!', 640, 182, 42, '#ffe9a8', 'center', 900);
  text(ctx, `Chamber ${state.chamber.number} · ${state.chamber.name}`, 640, 222, 18, '#b8c8de', 'center', 700);
  text(ctx, '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), 640, 268, 44, '#ffd98a', 'center', 900);
  text(ctx, 'RANK  ' + state.rank, 640, 312, 20, '#7ee8a2', 'center', 900);
  const rows = [
    ['Time', formatTime(elapsedSeconds(state))],
    ['Room left', SHRINK_LABELS[state.shrinkLevel] + (state.flags.braceUsed ? ' (brace spent)' : '')],
    ['Gems', state.flags.gems.length + ' / 3'],
    ['Hints', String(state.hintsUsed)],
    ['Pressure survived', pressure(state) + '%'],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 492, 352 + i * 30, 16.5, '#8aa0b8', 'left', 700);
    text(ctx, value, 788, 352 + i * 30, 16.5, '#ffffff', 'right', 900);
  });
  ctx.fillStyle = '#2e9a5a'; rr(ctx, SETTLEMENT_NEXT.x, SETTLEMENT_NEXT.y, SETTLEMENT_NEXT.w, SETTLEMENT_NEXT.h, 12); ctx.fill();
  text(ctx, 'NEXT ROOM →', SETTLEMENT_NEXT.x + 88, SETTLEMENT_NEXT.y + 28, 18, '#ffffff', 'center', 900);
  ctx.fillStyle = '#26344a'; rr(ctx, SETTLEMENT_REPLAY.x, SETTLEMENT_REPLAY.y, SETTLEMENT_REPLAY.w, SETTLEMENT_REPLAY.h, 12); ctx.fill();
  ctx.strokeStyle = '#e8c85c'; ctx.lineWidth = 2; rr(ctx, SETTLEMENT_REPLAY.x, SETTLEMENT_REPLAY.y, SETTLEMENT_REPLAY.w, SETTLEMENT_REPLAY.h, 12); ctx.stroke();
  text(ctx, 'REPLAY FOR S', SETTLEMENT_REPLAY.x + 88, SETTLEMENT_REPLAY.y + 28, 18, '#ffe9a8', 'center', 900);
}
