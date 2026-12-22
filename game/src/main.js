// main.js — boot, input routing, animation loop, screenshot poses.
// Clicks are mapped through the room's current shrink scale, so the
// smaller the room gets, the tighter every target becomes — the mechanic
// is felt in the mouse hand, not just seen.

import {
  newGame, clickHotspot, clickItem, clickSafeWheel, tryOpenSafe,
  pressKeypad, vaultClick, nextHint, finishEscape,
} from './puzzle-chain.js';
import { drawSurround, drawRoom, HOTSPOTS, BOOK_SPOTS, ROOM_CENTRE } from './room-render.js';
import {
  drawHeader, drawSatchel, drawSafePanel, drawKeypadPanel, drawVaultPanel,
  drawJournalPanel, drawSettlement, HEADER_BUTTONS, slotRect, PANEL,
  SAFE_WHEELS, SAFE_OPEN_BTN, KEYPAD_KEYS, VAULT_TARGETS,
  SETTLEMENT_NEXT, SETTLEMENT_REPLAY,
} from './ui-panels.js';
import { sfx, setMuted, isMuted } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let state = newGame(Number(params.get('chamber') || 1));

function inside(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// Screen point -> unshrunk room point (inverse of the render transform).
function toRoom(x, y) {
  const s = state.displayedScale;
  return {
    x: ROOM_CENTRE.x + (x - ROOM_CENTRE.x) / s,
    y: ROOM_CENTRE.y + (y - ROOM_CENTRE.y) / s,
  };
}

function handleClick(x, y) {
  if (state.escaped) {
    if (inside(x, y, SETTLEMENT_NEXT)) { state = newGame(state.chamber.number + 1); sfx.click(); }
    else if (inside(x, y, SETTLEMENT_REPLAY)) { state = newGame(state.chamber.number); sfx.click(); }
    return;
  }
  for (const btn of HEADER_BUTTONS) {
    if (inside(x, y, btn)) {
      if (btn.id === 'hint') nextHint(state);
      else state.panel = state.panel === 'journal' ? null : 'journal';
      return;
    }
  }
  if (state.panel) {
    if (!inside(x, y, PANEL)) { state.panel = null; sfx.click(); return; }
    if (state.panel === 'safe') {
      SAFE_WHEELS.forEach((wheel, i) => { if (inside(x, y, wheel)) clickSafeWheel(state, i); });
      if (inside(x, y, SAFE_OPEN_BTN)) tryOpenSafe(state);
    } else if (state.panel === 'keypad') {
      KEYPAD_KEYS.forEach((key) => { if (inside(x, y, key)) pressKeypad(state, key.label); });
    } else if (state.panel === 'vault') {
      VAULT_TARGETS[state.chamber.vaultKind].forEach((target, i) => {
        if (inside(x, y, target)) vaultClick(state, i);
      });
    }
    return;
  }
  for (let i = 0; i < state.items.length; i += 1) {
    if (inside(x, y, slotRect(i))) { clickItem(state, state.items[i]); return; }
  }
  const room = toRoom(x, y);
  // Small targets first: locks before door, books before niche/shelf.
  const ordered = [...HOTSPOTS].sort((a, b) => (a.w * a.h) - (b.w * b.h));
  for (const spot of BOOK_SPOTS) {
    if (inside(room.x, room.y, spot)) { clickHotspot(state, spot.id); return; }
  }
  for (const spot of ordered) {
    if (inside(room.x, room.y, spot)) { clickHotspot(state, spot.id); return; }
  }
}

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (1280 / rect.width);
  const y = (event.clientY - rect.top) * (720 / rect.height);
  handleClick(x, y);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'escape') { state.panel = null; return; }
  if (state.escaped) {
    if (key === 'enter' || key === ' ') state = newGame(state.chamber.number + 1);
    return;
  }
  if (key === 'h') { nextHint(state); return; }
  if (key === 'j') { state.panel = state.panel === 'journal' ? null : 'journal'; return; }
  if (key === 'r') { state = newGame(state.chamber.number); sfx.click(); return; }
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (state.panel === 'keypad' && /^[0-9]$/.test(key)) pressKeypad(state, key);
  if (state.panel === 'keypad' && key === 'backspace') pressKeypad(state, 'C');
});

// Screenshot poses: real game states, reached by setting the same flags
// play would set. ?shot=cover|vault|uv|escape
function pose(name) {
  const f = state.flags;
  if (name === 'cover') {
    // Mid-escape at 64%: two locks open, plant pinned, brace in hand,
    // full satchel, UV digit glowing, hero squeezed.
    Object.assign(f, {
      paintingLooted: true, rugRead: true, nicheOpen: true, nicheLooted: true,
      drawerOpen: true, drawerLooted: true, clockOpen: true, batteryTaken: true,
      uvRevealed: true, safeOpen: true, safeLooted: true, handleTaken: true,
      vaultOpen: true, vaultLooted: true, gearInstalled: true, codeHeard: true,
      gems: ['painting', 'vault'],
    });
    state.items = ['screwdriver', 'brassKey', 'crowbar', 'uvTorch', 'silverKey', 'ironKey', 'brace'];
    state.selected = 'crowbar';
    f.braceArmed = true;
    state.dust = 0.9;
    state.locks.padlock = true;
    state.locks.dial = true;
    state.shrinkLevel = 2;
    state.displayedScale = state.targetScale = 0.64;
    state.journal = ['Rug stripes order', 'Moon phase', 'UV digit', 'Clock chime code'];
    state.message = 'Two locks open — room at 64%, plant pinned, brace armed. One keypad lock left.';
  } else if (name === 'vault') {
    Object.assign(f, { paintingLooted: true, rugRead: true });
    state.items = ['screwdriver'];
    state.panel = 'vault';
    state.message = 'The side vault prints its own solution on the chart.';
  } else if (name === 'keypad') {
    Object.assign(f, {
      paintingLooted: true, rugRead: true, nicheOpen: true, nicheLooted: true,
      drawerOpen: true, drawerLooted: true, clockOpen: true, batteryTaken: true,
      uvRevealed: true, safeOpen: true, safeLooted: true, plantDug: true,
      gearInstalled: true, codeHeard: true,
    });
    state.items = ['screwdriver', 'brassKey', 'uvTorch', 'silverKey', 'ironKey'];
    state.locks.padlock = true;
    state.shrinkLevel = 1;
    state.displayedScale = state.targetScale = 0.82;
    state.panel = 'keypad';
    state.keypadEntry = state.chamber.keypadCode.slice(0, 2);
    state.message = 'The clock chimed four notes. Type them before the walls take another bite.';
  } else if (name === 'uv') {
    Object.assign(f, {
      paintingLooted: true, rugRead: true, nicheOpen: true, nicheLooted: true,
      drawerOpen: true, drawerLooted: true, clockOpen: true, batteryTaken: true,
      uvRevealed: true,
    });
    state.items = ['screwdriver', 'brassKey', 'crowbarHead', 'uvTorch'];
    state.selected = 'uvTorch';
    state.message = 'Ultraviolet ink, hidden in plain sight: the safe\u2019s third number.';
  } else if (name === 'escape') {
    Object.assign(f, {
      paintingLooted: true, rugRead: true, nicheOpen: true, nicheLooted: true,
      drawerOpen: true, drawerLooted: true, clockOpen: true, batteryTaken: true,
      uvRevealed: true, safeOpen: true, safeLooted: true, plantDug: true,
      gearInstalled: true, codeHeard: true, vaultOpen: true, vaultLooted: true,
      gems: ['painting', 'rug', 'vault'],
    });
    state.items = ['screwdriver', 'brassKey', 'crowbar', 'uvTorch', 'silverKey', 'ironKey', 'brace'];
    state.locks = { padlock: true, dial: true, keypad: true };
    state.shrinkLevel = 3;
    state.displayedScale = state.targetScale = 0.46;
    state.startedAt = Date.now() - 214000;
    finishEscape(state);
  }
}
if (params.get('shot')) pose(params.get('shot'));

function frame(time) {
  // Walls grind smoothly to their new size; shake and dust decay.
  state.displayedScale += (state.targetScale - state.displayedScale) * 0.045;
  if (Math.abs(state.targetScale - state.displayedScale) < 0.001) state.displayedScale = state.targetScale;
  state.shake *= 0.94;
  state.dust *= 0.985;
  drawSurround(ctx, state, time);
  drawRoom(ctx, state, time);
  drawHeader(ctx, state);
  drawSatchel(ctx, state);
  if (state.panel === 'safe') drawSafePanel(ctx, state);
  else if (state.panel === 'keypad') drawKeypadPanel(ctx, state);
  else if (state.panel === 'vault') drawVaultPanel(ctx, state);
  else if (state.panel === 'journal') drawJournalPanel(ctx, state);
  if (state.escaped) drawSettlement(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the maker's own playtest driver (real clicks, state readback).
window.__crushingRoom = {
  get state() { return state; },
  click: handleClick,
};
