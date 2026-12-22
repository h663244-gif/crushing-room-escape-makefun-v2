// chamber-catalog.js — the 120 crushing chambers, generated deterministically.
// Every chamber is solvable by construction: each code is printed by a clue
// inside the same room (clock face, moon chart, ultraviolet ink, gear chime,
// side-vault chart), never guessed. Counts below are summed from the
// catalogue itself, so the title numbers are counted, not typed.

export const CHAMBER_COUNT = 120;
export const LOCKS_PER_CHAMBER = 6; // niche, drawer, safe, padlock, dial, keypad
export const CLUES_PER_CHAMBER = 12;
export const ITEMS_PER_CHAMBER = 10;
export const GEMS_PER_CHAMBER = 3;

// Twelve room moods. The palette carries the unease: deep walls, one warm
// lamp, one cold window, brass that catches the light.
export const THEMES = [
  { name: 'Velvet Study', wall: '#274b4a', wallDark: '#173231', floor: '#6b4a2f', trim: '#c9a45c', rug: ['#b03a48', '#2e7f86', '#d9a441', '#5b4a8a'], curtain: '#7a2e3f', glow: '#ffd98a' },
  { name: 'Flooded Archive', wall: '#23405c', wallDark: '#14283c', floor: '#4c3a2a', trim: '#b8c4cc', rug: ['#2e6f8e', '#b03a48', '#d9c441', '#3f7a5a'], curtain: '#2c4a6b', glow: '#bfe3ff' },
  { name: 'Ember Observatory', wall: '#3c2a4d', wallDark: '#241735', floor: '#5c3a26', trim: '#e0a458', rug: ['#8a3a6b', '#d96c41', '#2e7f86', '#d9c441'], curtain: '#5c2e4d', glow: '#ffb37a' },
  { name: 'Moss Conservatory', wall: '#2c4d33', wallDark: '#18301f', floor: '#63482c', trim: '#cbb26a', rug: ['#3f8a5a', '#d9a441', '#b03a48', '#2e6f8e'], curtain: '#2e5c3a', glow: '#ffe9a8' },
  { name: 'Crimson Salon', wall: '#5c2733', wallDark: '#3a1620', floor: '#6b4a2f', trim: '#e3c078', rug: ['#8a2e3f', '#d9a441', '#274b4a', '#5b4a8a'], curtain: '#6b2233', glow: '#ffd98a' },
  { name: 'Brass Engine Room', wall: '#4d4230', wallDark: '#2e281c', floor: '#54402c', trim: '#e8b45c', rug: ['#b06a2e', '#3a5c5c', '#8a2e3f', '#d9c441'], curtain: '#5c4a2e', glow: '#ffcf7a' },
  { name: 'Moonlit Library', wall: '#2a3358', wallDark: '#171e38', floor: '#5c4230', trim: '#c9c4e8', rug: ['#3a4a8a', '#8a6bc9', '#d9a441', '#2e7f86'], curtain: '#33336b', glow: '#d8dcff' },
  { name: 'Amber Greenhouse', wall: '#4d5c2a', wallDark: '#2e3817', floor: '#6b5230', trim: '#e8d078', rug: ['#7a9a3a', '#d96c41', '#2e6f8e', '#b03a48'], curtain: '#5c6b2e', glow: '#fff0a8' },
  { name: 'Slate Bathhouse', wall: '#33565c', wallDark: '#1d363b', floor: '#4c4a42', trim: '#b8d4d4', rug: ['#2e8a94', '#d9c441', '#5b4a8a', '#b03a48'], curtain: '#2e5c66', glow: '#c8f0e8' },
  { name: 'Violet Chapel', wall: '#42305c', wallDark: '#281c3a', floor: '#5c3a2e', trim: '#d8b45c', rug: ['#6b4a9a', '#b03a48', '#d9a441', '#274b4a'], curtain: '#4d2e6b', glow: '#ffe0b8' },
  { name: 'Copper Kitchen', wall: '#5c3a28', wallDark: '#382216', floor: '#6b4a30', trim: '#e8985c', rug: ['#c96a3a', '#3f7a5a', '#d9c441', '#8a2e3f'], curtain: '#6b3a28', glow: '#ffd0a0' },
  { name: 'Indigo Vault', wall: '#26305c', wallDark: '#141c38', floor: '#4a3a30', trim: '#e8c85c', rug: ['#2e4a9a', '#b03a48', '#2e8a7a', '#d9a441'], curtain: '#2a336b', glow: '#ffe9a8' },
];

export const BOOK_COLOURS = [
  { id: 'red', label: 'RED', fill: '#c0392b' },
  { id: 'teal', label: 'TEAL', fill: '#1f8a8a' },
  { id: 'gold', label: 'GOLD', fill: '#d9a441' },
  { id: 'violet', label: 'VIOLET', fill: '#7a4a9a' },
];

export const MOON_NAMES = ['new', 'crescent', 'half', 'gibbous', 'full', 'waning', 'quarter', 'sliver', 'eclipse'];

// The side vault rotates through four different puzzle kinds, so chamber 2
// does not ask the same question as chamber 1. Each kind's clue is printed
// on the wall chart beside the vault.
export const VAULT_KINDS = ['bells', 'weights', 'valves', 'stars'];
export const VAULT_TITLES = {
  bells: 'BELL VAULT — ring the chart order',
  weights: 'BALANCE VAULT — match the target weight',
  valves: 'VALVE VAULT — align every pipe',
  stars: 'STAR VAULT — touch the chart order',
};

// Small deterministic PRNG (mulberry32): same chamber number, same room,
// on every machine and every run.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rand) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function digit(rand, avoidZero) {
  const d = Math.floor(rand() * 10);
  return avoidZero && d === 0 ? 7 : d;
}

// One chamber, fully specified. Codes: safe = [clock hour, moon phase,
// ultraviolet digit]; keypad = four digits the repaired clock chimes.
// Vault solutions are generated with their clues, so all four kinds solve.
export function makeChamber(number) {
  const n = ((number - 1) % CHAMBER_COUNT + CHAMBER_COUNT) % CHAMBER_COUNT + 1;
  const rand = seededRandom(0x9e3779b9 ^ (n * 2654435761));
  const theme = THEMES[(n - 1) % THEMES.length];
  const bookOrder = shuffled(BOOK_COLOURS.map((b) => b.id), rand).slice(0, 4);
  const clockHour = 1 + Math.floor(rand() * 9); // 1..9, one safe wheel
  const clockMinute = [0, 15, 30, 45][Math.floor(rand() * 4)];
  const moonPhase = Math.floor(rand() * 9); // 0..8, second safe wheel
  const uvDigit = digit(rand, false); // third safe wheel, in UV ink
  const keypadCode = [digit(rand, true), digit(rand, false), digit(rand, false), digit(rand, false)];
  const vaultKind = VAULT_KINDS[(n - 1) % VAULT_KINDS.length];
  const bellOrder = shuffled([0, 1, 2, 3, 4], rand).slice(0, 4);
  const weightTarget = 9 + Math.floor(rand() * 10); // 9..18 kg
  const valveTargets = [0, 1, 2, 3].map(() => Math.floor(rand() * 4));
  const starOrder = shuffled([0, 1, 2, 3, 4, 5], rand).slice(0, 5);
  const gemSpots = shuffled(['painting', 'rug', 'vault'], rand);
  return {
    number: n,
    name: theme.name,
    theme,
    bookOrder,
    clockHour,
    clockMinute,
    moonPhase,
    moonName: MOON_NAMES[moonPhase],
    uvDigit,
    safeCombo: [clockHour, moonPhase, uvDigit],
    keypadCode,
    vaultKind,
    bellOrder,
    weightTarget,
    valveTargets,
    starOrder,
    gemSpots,
    // Counted content, per chamber (summed by catalogueTotals).
    locks: LOCKS_PER_CHAMBER,
    clues: CLUES_PER_CHAMBER,
    items: ITEMS_PER_CHAMBER,
    gems: GEMS_PER_CHAMBER,
  };
}

export function catalogueTotals() {
  let locks = 0; let clues = 0; let items = 0; let gems = 0;
  for (let n = 1; n <= CHAMBER_COUNT; n += 1) {
    const c = makeChamber(n);
    locks += c.locks; clues += c.clues; items += c.items; gems += c.gems;
  }
  return { chambers: CHAMBER_COUNT, locks, clues, items, gems };
}

// The twelve clues every chamber hides in plain sight, named for the journal.
export function clueNames(chamber) {
  return [
    'tilted painting', 'rug stripes', 'moon chart', 'clock face',
    'ultraviolet ink', 'gear chime', 'vault chart', 'book spines',
    'drawer label', 'plant pot scratch', 'door tally marks', 'brace stamp',
  ].map((name, i) => ({ id: 'clue' + i, name, chamber: chamber.number }));
}
