// puzzle-chain.js — the escape logic: one chained room where every clue
// answers another part of the room, and every door lock you open crushes
// the room smaller. Order matters now: open a lock early and the closing
// walls pin the plant pot (then the desk) until you lever them free with a
// crowbar you assemble yourself. The side vault holds a wall brace that
// can hold the walls once — spend it, or keep it for the S rank.

import { makeChamber } from './chamber-catalog.js';
import { sfx } from './audio-synth.js';

export const ITEMS = {
  screwdriver: { label: 'DRIVER', name: 'screwdriver' },
  brassKey: { label: 'BRASS', name: 'brass key' },
  crowbarHead: { label: 'CROW HEAD', name: 'crowbar head' },
  crowbarHandle: { label: 'HANDLE', name: 'oak handle' },
  crowbar: { label: 'CROWBAR', name: 'crowbar' },
  torch: { label: 'TORCH', name: 'dead torch' },
  battery: { label: 'CELL', name: 'battery cell' },
  uvTorch: { label: 'UV LAMP', name: 'ultraviolet lamp' },
  silverKey: { label: 'SILVER', name: 'silver key' },
  gear: { label: 'GEAR', name: 'clock gear' },
  ironKey: { label: 'IRON', name: 'iron key' },
  brace: { label: 'BRACE', name: 'wall brace' },
};

// Two combinations, both visible in the satchel: battery+torch makes the
// ultraviolet lamp; crowbar head+oak handle makes the crowbar.
export const COMBINATIONS = [
  { a: 'battery', b: 'torch', makes: 'uvTorch', message: 'Click — the torch wakes up ultraviolet. Shine it on the wall by the clock.' },
  { a: 'crowbarHead', b: 'crowbarHandle', makes: 'crowbar', message: 'Head meets handle: a proper crowbar. Pinned furniture fears it.' },
];

export const SHRINK_SCALES = [1, 0.82, 0.64, 0.46];
export const SHRINK_LABELS = ['100%', '82%', '64%', '46%'];

export function newGame(chamberNumber) {
  const chamber = makeChamber(chamberNumber);
  return {
    chamber,
    items: [],
    selected: null,
    flags: {
      paintingLooted: false, rugRead: false, booksPulled: [], nicheOpen: false,
      nicheLooted: false, drawerOpen: false, drawerLooted: false,
      clockOpen: false, batteryTaken: false, uvRevealed: false,
      safeOpen: false, safeLooted: false, plantDug: false, plantFreed: false,
      deskFreed: false, gearInstalled: false, codeHeard: false,
      vaultOpen: false, vaultLooted: false, handleTaken: false,
      braceArmed: false, braceUsed: false, gems: [],
    },
    locks: { padlock: false, dial: false, keypad: false },
    shrinkLevel: 0,
    displayedScale: 1,
    targetScale: 1,
    panel: null, // 'safe' | 'keypad' | 'vault' | 'journal'
    safeWheels: [0, 0, 0],
    keypadEntry: [],
    vaultProgress: [],
    vaultWeights: [],
    vaultValves: [0, 0, 0, 0],
    hintsUsed: 0,
    hintTier: 0,
    startedAt: Date.now(),
    elapsedBefore: 0,
    escaped: false,
    stars: 0,
    rank: '',
    message: 'Three locks on the door. Every one you open crushes the room smaller. Loot first — or dare?',
    journal: [],
    shake: 0,
    dust: 0,
    lastActionAt: Date.now(),
  };
}

export function locksOpenCount(state) {
  return (state.locks.padlock ? 1 : 0) + (state.locks.dial ? 1 : 0) + (state.locks.keypad ? 1 : 0);
}

export function pressure(state) {
  return Math.round((1 - SHRINK_SCALES[state.shrinkLevel]) * 100);
}

function say(state, message) {
  state.message = message;
  state.lastActionAt = Date.now();
}

function note(state, text) {
  if (!state.journal.includes(text)) state.journal.push(text);
}

function give(state, itemId, message) {
  if (!state.items.includes(itemId)) state.items.push(itemId);
  sfx.pickup();
  say(state, message);
}

function refuse(state, message) {
  sfx.refuse();
  say(state, message);
}

// Furniture the closing walls pin shut. The plant goes first (one lock),
// the desk second (two locks) — unless the brace held the walls, or the
// crowbar levers them free. This is the price of opening locks early.
export function isPinned(state, spot) {
  if (spot === 'plant') return state.shrinkLevel >= 1 && !state.flags.plantFreed && !state.flags.plantDug;
  if (spot === 'desk') return state.shrinkLevel >= 2 && !state.flags.deskFreed && !state.flags.drawerLooted;
  return false;
}

function openDoorLock(state, lockId, label) {
  state.locks[lockId] = true;
  state.selected = null;
  sfx.lockOpen();
  const opened = locksOpenCount(state);
  if (state.flags.braceArmed) {
    state.flags.braceArmed = false;
    state.flags.braceUsed = true;
    state.items = state.items.filter((i) => i !== 'brace');
    sfx.brace();
    say(state, `${label} open — and the brace GROANS, holding the walls at ${SHRINK_LABELS[state.shrinkLevel]}. It will not hold twice.`);
  } else {
    state.shrinkLevel = Math.min(3, state.shrinkLevel + 1);
    state.targetScale = SHRINK_SCALES[state.shrinkLevel];
    state.shake = 1;
    state.dust = 1;
    setTimeout(() => sfx.wallsClose(), 160);
    say(state, opened >= 3
      ? 'The last lock falls. The room is 46% of itself — and the door swings wide. OUT!'
      : `${label} open — THE WALLS CLOSE IN. The room is ${SHRINK_LABELS[state.shrinkLevel]} of itself. ${3 - opened} lock${opened === 2 ? '' : 's'} left.`);
  }
  if (opened >= 3) finishEscape(state);
}

export function finishEscape(state) {
  state.escaped = true;
  state.panel = null;
  const seconds = Math.floor((Date.now() - state.startedAt) / 1000);
  let score = 3;
  if (state.hintsUsed > 0) score -= 1;
  if (seconds > 600) score -= 1;
  state.stars = Math.max(1, score);
  const gems = state.flags.gems.length;
  state.rank = (state.hintsUsed === 0 && gems === 3 && !state.flags.braceUsed && seconds < 420)
    ? 'S — untouched, unbraced, every gem'
    : (gems >= 2 && state.hintsUsed <= 1 ? 'A — a clean escape' : (state.hintsUsed <= 3 ? 'B — out, breathing hard' : 'C — out is out'));
  say(state, 'Out! The room sighs back to full size behind you.');
  sfx.escape();
}

export function elapsedSeconds(state) {
  return Math.floor((Date.now() - state.startedAt) / 1000);
}

// --- satchel -------------------------------------------------------------
export function clickItem(state, itemId) {
  if (state.escaped) return;
  if (state.selected && state.selected !== itemId) {
    const combo = COMBINATIONS.find((c) =>
      (c.a === state.selected && c.b === itemId) || (c.b === state.selected && c.a === itemId));
    if (combo) {
      state.items = state.items.filter((i) => i !== combo.a && i !== combo.b);
      state.items.push(combo.makes);
      state.selected = combo.makes;
      sfx.combine();
      say(state, combo.message);
      return;
    }
    state.selected = itemId;
    sfx.click();
    say(state, `${ITEMS[itemId].name} in hand. Click where to use it.`);
    return;
  }
  state.selected = state.selected === itemId ? null : itemId;
  sfx.click();
  if (state.selected) {
    say(state, itemId === 'brace'
      ? 'Wall brace in hand. Click the door to arm it: the next lock will not shrink the room.'
      : `${ITEMS[itemId].name} in hand. Click where to use it${itemId === 'battery' || itemId === 'torch' ? ', or click its partner to combine' : ''}.`);
  }
}

// --- room hotspots -------------------------------------------------------
// Each hotspot is one beat of the chain. `selected` item use is checked
// first; a plain click explores.
export function clickHotspot(state, spot) {
  if (state.escaped || state.panel) return;
  const f = state.flags;
  const c = state.chamber;
  const sel = state.selected;

  if (spot.startsWith('book:')) {
    const colour = spot.slice(5);
    if (f.nicheOpen) { say(state, 'The niche behind the books stands open.'); return; }
    if (!f.rugRead) { refuse(state, 'The books are heavy and ordered. Something in the room knows the order… the rug?'); return; }
    sfx.bookSlide();
    const expected = c.bookOrder[f.booksPulled.length];
    if (colour === expected) {
      f.booksPulled.push(colour);
      if (f.booksPulled.length === c.bookOrder.length) {
        f.nicheOpen = true;
        sfx.nicheOpen();
        say(state, 'CLUNK. The bookcase niche swings open — a brass key and a crowbar head inside.');
        note(state, 'Book order from the rug stripes opened the niche.');
      } else {
        say(state, `The ${colour} book slides out and stays. ${f.booksPulled.length} of ${c.bookOrder.length}.`);
      }
    } else {
      f.booksPulled = [];
      refuse(state, `Wrong book — the pulled ones slam back. Rug order: ${c.bookOrder.join(' → ')}.`);
    }
    return;
  }

  switch (spot) {
    case 'painting': {
      if (!f.paintingLooted) {
        f.paintingLooted = true;
        give(state, 'screwdriver', 'Behind the tilted painting: a screwdriver, taped there. And scratched in the plaster — "the moon keeps one number".');
        note(state, `Moon chart: phase ${c.moonPhase} (${c.moonName}). The moon keeps one safe number.`);
      } else if (sel === 'uvTorch' && !f.gems.includes('painting')) {
        f.gems.push('painting'); sfx.gem();
        say(state, 'Ultraviolet light finds a gem glued behind the frame. Pocketed. (' + f.gems.length + '/3 gems)');
      } else say(state, 'A tilted painting of a house with no doors. Cheerful.');
      return;
    }
    case 'rug': {
      if (!f.rugRead) {
        f.rugRead = true;
        sfx.click();
        say(state, `Rug stripes, left to right: ${c.bookOrder.join(' → ')}. The bookcase wants that order.`);
        note(state, `Rug stripes: pull ${c.bookOrder.join(' → ')}.`);
      } else if (!f.gems.includes('rug')) {
        f.gems.push('rug'); sfx.gem();
        say(state, 'Under the rug corner: a gem, warm from the floorboards. (' + f.gems.length + '/3 gems)');
      } else say(state, `Stripes: ${c.bookOrder.join(' → ')}. Already pulled.`);
      return;
    }
    case 'niche': {
      if (!f.nicheOpen) { say(state, 'Four books stand proud of the shelf. A niche hides behind them.'); return; }
      if (!f.nicheLooted) {
        f.nicheLooted = true;
        state.items.push('brassKey', 'crowbarHead');
        sfx.pickup();
        say(state, 'Brass key and a crowbar head. The key smells of desk drawer; the head wants a handle.');
      } else say(state, 'The niche is empty but for dust shaped like a key.');
      return;
    }
    case 'desk': {
      if (isPinned(state, 'desk')) {
        if (sel === 'crowbar') {
          f.deskFreed = true; sfx.brace();
          say(state, 'The crowbar screams against the pinned desk — it lurches free, drawer and all.');
        } else refuse(state, 'The shrunken room has pinned the desk against the wall. Something long and lever-shaped could free it…');
        return;
      }
      if (!f.drawerOpen) {
        if (sel === 'brassKey' || state.items.includes('brassKey')) {
          f.drawerOpen = true; sfx.keyTurn();
          say(state, 'Brass key turns. The drawer sighs open: a dead torch inside.');
        } else refuse(state, 'Locked drawer. A small brass lock, a label: "light, when fed".');
        return;
      }
      if (!f.drawerLooted) {
        f.drawerLooted = true;
        give(state, 'torch', 'A dead torch. It wants a battery — the label said "light, when fed".');
      } else say(state, 'The drawer holds pencil shavings and a bus ticket to nowhere.');
      return;
    }
    case 'clock': {
      if (sel === 'gear' && state.items.includes('gear') && !f.gearInstalled) {
        f.gearInstalled = true; f.codeHeard = true;
        state.items = state.items.filter((i) => i !== 'gear');
        state.selected = null;
        c.keypadCode.forEach((d, i) => setTimeout(() => sfx.chimeDigit(d), i * 420));
        say(state, `The gear seats. The clock CHIMES four notes — the keypad code: ${c.keypadCode.join(' ')}.`);
        note(state, `Clock chime code: ${c.keypadCode.join('')}.`);
        return;
      }
      if (!f.clockOpen) {
        if (sel === 'screwdriver' || state.items.includes('screwdriver')) {
          f.clockOpen = true; sfx.keyTurn();
          say(state, `Screws out. Inside the grandfather clock: a battery cell, and a missing gear. The face reads ${c.clockHour}:${String(c.clockMinute).padStart(2, '0')}.`);
          note(state, `Clock face: ${c.clockHour}:${String(c.clockMinute).padStart(2, '0')} — the hour is a safe number.`);
        } else refuse(state, `A grandfather clock, stopped at ${c.clockHour}:${String(c.clockMinute).padStart(2, '0')}. Its case is screwed shut.`);
        return;
      }
      if (!f.batteryTaken) {
        f.batteryTaken = true;
        give(state, 'battery', 'Battery cell taken. Feed it to the torch: click cell, then torch.');
      } else if (!f.gearInstalled) {
        say(state, `The clock wants its gear back. Then it will chime. Face: ${c.clockHour}:${String(c.clockMinute).padStart(2, '0')}.`);
      } else say(state, `The repaired clock ticks, smug. Code was ${c.keypadCode.join(' ')}.`);
      return;
    }
    case 'uvWall': {
      if (sel === 'uvTorch' || state.items.includes('uvTorch')) {
        if (!f.uvRevealed) {
          f.uvRevealed = true; sfx.vaultOpen();
          say(state, `Ultraviolet ink blooms on the plaster: a huge glowing ${c.uvDigit}. "THE SAFE REMEMBERS THREE NUMBERS."`);
          note(state, `UV ink digit: ${c.uvDigit}. Safe = hour · moon · UV.`);
        } else say(state, `The glowing ${c.uvDigit} still hums on the wall. Safe: ${c.clockHour} · ${c.moonPhase} · ${c.uvDigit}.`);
      } else refuse(state, 'Bare plaster, faintly stained. Something is written here in a light you do not have yet.');
      return;
    }
    case 'safe': {
      if (!f.safeOpen) { state.panel = 'safe'; sfx.click(); return; }
      if (!f.safeLooted) {
        f.safeLooted = true;
        state.items.push('silverKey', 'gear');
        sfx.pickup();
        say(state, 'Silver key and the clock gear. The dial lock wants silver; the clock wants its gear.');
      } else say(state, 'The safe is empty. It remembers three numbers and tells no one.');
      return;
    }
    case 'plant': {
      if (isPinned(state, 'plant')) {
        if (sel === 'crowbar') {
          f.plantFreed = true; sfx.brace();
          say(state, 'Crowbar under the pot, heave — the pinned plant lurches free in a shower of soil.');
        } else refuse(state, 'The closing wall has pinned the plant pot. Digging is impossible until it is levered free…');
        return;
      }
      if (!f.plantDug) {
        f.plantDug = true;
        give(state, 'ironKey', 'Fingers in the soil — an iron key, buried like a seed. The padlock wants iron.');
        note(state, 'Iron key was buried in the plant pot.');
      } else say(state, 'Disturbed soil. The plant pretends nothing happened.');
      return;
    }
    case 'umbrella': {
      if (!f.handleTaken) {
        f.handleTaken = true;
        give(state, 'crowbarHandle', 'An oak handle among the umbrellas. It fits the crowbar head: click one, then the other.');
      } else say(state, 'Umbrellas for a house with no weather. One is missing its handle — yours now.');
      return;
    }
    case 'vault': {
      if (!f.vaultOpen) { state.panel = 'vault'; sfx.click(); return; }
      if (!f.vaultLooted) {
        f.vaultLooted = true;
        if (!f.gems.includes('vault')) f.gems.push('vault');
        give(state, 'brace', `Side vault: a wall brace and a gem (${f.gems.length}/3). Arm the brace on the door and one lock will not shrink the room.`);
      } else say(state, 'The side vault stands open and empty, pleased with itself.');
      return;
    }
    case 'door': {
      if (sel === 'brace' && !f.braceArmed) {
        f.braceArmed = true; state.selected = null; sfx.brace();
        say(state, 'Brace wedged across the door frame. The next lock opens WITHOUT shrinking the room.');
      } else say(state, `The door. Three locks: padlock ${state.locks.padlock ? 'OPEN' : 'shut'}, dial ${state.locks.dial ? 'OPEN' : 'shut'}, keypad ${state.locks.keypad ? 'OPEN' : 'shut'}. Room at ${SHRINK_LABELS[state.shrinkLevel]}.`);
      return;
    }
    case 'padlock': {
      if (state.locks.padlock) { say(state, 'Padlock open. It cost the room a size.'); return; }
      if (sel === 'ironKey' || state.items.includes('ironKey')) openDoorLock(state, 'padlock', 'Padlock');
      else refuse(state, 'A fat padlock. Iron keyhole, tally marks scratched beside it: one per shrink.');
      return;
    }
    case 'dialLock': {
      if (state.locks.dial) { say(state, 'Dial lock open, spinning lazily.'); return; }
      if (sel === 'silverKey' || state.items.includes('silverKey')) openDoorLock(state, 'dial', 'Dial lock');
      else refuse(state, 'A dial lock with a silver keyhole at its heart. The safe probably guards that key.');
      return;
    }
    case 'keypadLock': {
      if (state.locks.keypad) { say(state, 'Keypad lock open.'); return; }
      state.panel = 'keypad'; state.keypadEntry = []; sfx.click();
      return;
    }
    case 'window': {
      say(state, `Moon chart by the window: phase ${c.moonPhase}, the ${c.moonName} moon. "The moon keeps one number" — for the safe.`);
      note(state, `Moon chart: phase ${c.moonPhase} (${c.moonName}).`);
      return;
    }
    default:
      say(state, 'Nothing but wallpaper and pressure.');
  }
}

// --- panels --------------------------------------------------------------
export function clickSafeWheel(state, wheel) {
  state.safeWheels[wheel] = (state.safeWheels[wheel] + 1) % 10;
  sfx.dialTick();
}

export function tryOpenSafe(state) {
  const combo = state.chamber.safeCombo;
  if (state.safeWheels.every((w, i) => w === combo[i])) {
    state.flags.safeOpen = true;
    state.panel = null;
    sfx.safeOpen();
    say(state, 'THUNK. The safe swings open — silver key and clock gear inside. Click the safe to take them.');
  } else {
    sfx.refuse();
    say(state, 'The safe refuses. Three numbers: the clock hour, the moon phase, the ultraviolet digit. (J opens your journal.)');
  }
}

export function pressKeypad(state, label) {
  if (label === 'C') { state.keypadEntry = []; sfx.click(); return; }
  if (label === 'OK') { tryKeypad(state); return; }
  if (state.keypadEntry.length < 4) {
    state.keypadEntry.push(Number(label));
    sfx.keypadBeep();
    if (state.keypadEntry.length === 4) tryKeypad(state);
  }
}

function tryKeypad(state) {
  const code = state.chamber.keypadCode;
  if (state.keypadEntry.length === 4 && state.keypadEntry.every((d, i) => d === code[i])) {
    state.panel = null;
    openDoorLock(state, 'keypad', 'Keypad lock');
  } else {
    sfx.refuse();
    say(state, state.flags.codeHeard
      ? `Wrong. The clock chimed ${code.join(' ')}. Listen to your journal (J).`
      : 'Wrong. Four digits, and the room has not told you them yet. A repaired clock might chime…');
    state.keypadEntry = [];
  }
}

// Side-vault puzzles: four kinds, one reward (brace + gem).
export function vaultClick(state, index) {
  const c = state.chamber;
  const f = state.flags;
  if (f.vaultOpen) return;
  if (c.vaultKind === 'bells') {
    sfx.bell(index);
    state.vaultProgress.push(index);
    const expected = c.bellOrder[state.vaultProgress.length - 1];
    if (index !== expected) {
      state.vaultProgress = [];
      refuse(state, `A sour clang — the bells reset. Chart order: ${c.bellOrder.map((b) => b + 1).join(' → ')}.`);
    } else if (state.vaultProgress.length === c.bellOrder.length) openVault(state);
    else say(state, `Bell ${index + 1} rings true. ${state.vaultProgress.length} of ${c.bellOrder.length}.`);
  } else if (c.vaultKind === 'stars') {
    sfx.bell(index);
    state.vaultProgress.push(index);
    const expected = c.starOrder[state.vaultProgress.length - 1];
    if (index !== expected) {
      state.vaultProgress = [];
      refuse(state, `The constellation dims and resets. Chart order: ${c.starOrder.map((s) => s + 1).join(' → ')}.`);
    } else if (state.vaultProgress.length === c.starOrder.length) openVault(state);
    else say(state, `Star ${index + 1} flares. ${state.vaultProgress.length} of ${c.starOrder.length}.`);
  } else if (c.vaultKind === 'weights') {
    const weights = [1, 2, 3, 5, 8];
    const at = state.vaultWeights.indexOf(index);
    if (at >= 0) state.vaultWeights.splice(at, 1);
    else state.vaultWeights.push(index);
    sfx.dialTick();
    const total = state.vaultWeights.reduce((sum, i) => sum + weights[i], 0);
    if (total === c.weightTarget) openVault(state);
    else say(state, `Balance reads ${total} kg. Target ${c.weightTarget} kg. Weights: 1, 2, 3, 5, 8.`);
  } else if (c.vaultKind === 'valves') {
    state.vaultValves[index] = (state.vaultValves[index] + 1) % 4;
    sfx.dialTick();
    if (state.vaultValves.every((v, i) => v === c.valveTargets[i])) openVault(state);
    else say(state, `Valve ${index + 1} turns. Gauges want: ${c.valveTargets.map((t) => t * 90 + '°').join(' · ')}.`);
  }
}

function openVault(state) {
  state.flags.vaultOpen = true;
  state.panel = null;
  sfx.vaultOpen();
  say(state, 'The side vault clicks open — a wall brace and a gem inside. Click the vault to take them.');
}

// --- hints: tiered, and only worth asking when stalled -------------------
export function nextHint(state) {
  const f = state.flags;
  const c = state.chamber;
  const steps = [
    [!f.paintingLooted, 'Look behind things that hang crooked. The painting first.'],
    [!f.rugRead, 'The rug stripes are a sentence. Read them left to right.'],
    [!f.nicheOpen, `Pull the books in rug order: ${c.bookOrder.join(' → ')}.`],
    [!f.nicheLooted, 'Take what the niche holds: brass key, crowbar head.'],
    [!f.drawerLooted, 'Brass key opens the desk drawer. A dead torch waits.'],
    [!f.batteryTaken, 'Screwdriver opens the clock case. A battery hides inside.'],
    [!state.items.includes('uvTorch') && !f.uvRevealed, 'Combine battery + torch in the satchel, then shine it on the plaster by the clock.'],
    [!f.safeOpen, `Safe = clock hour ${c.clockHour} · moon phase ${c.moonPhase} · UV digit ${c.uvDigit}.`],
    [!f.safeLooted, 'Loot the safe: silver key and clock gear.'],
    [!f.plantDug, isPinned(state, 'plant')
      ? 'The plant is pinned. Assemble the crowbar (head + umbrella-stand handle) and lever it free.'
      : 'Dig in the plant pot. Iron sleeps in soil.'],
    [!f.gearInstalled, 'Put the gear back in the clock. It will chime the keypad code.'],
    [!f.vaultOpen, 'The side vault chart beside it prints its own solution. Its brace can hold the walls once.'],
    [locksOpenCount(state) < 3, 'Iron key → padlock. Silver key → dial. Chimed code → keypad. Arm the brace first if you fear the squeeze.'],
  ];
  const step = steps.find(([needed]) => needed);
  state.hintsUsed += 1;
  state.hintTier += 1;
  sfx.click();
  say(state, 'Hint: ' + (step ? step[1] : 'The door is open. Walk out.'));
}
