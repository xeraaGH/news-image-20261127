// THE WORLD IN ONE DAY — Friday 27 November 2026.
// A program that draws one 1024x1024 PNG summing up the day's world news:
// 44 verified stories, 12 regions, 22 fields, hero triptych, world map band,
// UTC timeline and an editor's date check. Zero dependencies, stdlib only.
// Output is fully deterministic: no network, no clock, no randomness.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const PAPER: [number, number, number] = [246, 241, 229];
const INK: [number, number, number] = [27, 42, 74];
const NAVY: [number, number, number] = [20, 38, 74];
const RED: [number, number, number] = [179, 38, 30];
const GOLD: [number, number, number] = [201, 162, 39];
const TEAL: [number, number, number] = [14, 124, 123];
const GREEN: [number, number, number] = [96, 145, 96];
const SKY: [number, number, number] = [220, 233, 242];
const WHITE: [number, number, number] = [255, 255, 255];
const GREY: [number, number, number] = [120, 128, 140];
const LIGHT: [number, number, number] = [232, 226, 210];
const DARKGOLD: [number, number, number] = [150, 118, 20];

const img = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  img[i * 3] = PAPER[0];
  img[i * 3 + 1] = PAPER[1];
  img[i * 3 + 2] = PAPER[2];
}

function px(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  img[o] = c[0];
  img[o + 1] = c[1];
  img[o + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c);
}

function hline(x0: number, x1: number, y: number, c: [number, number, number]): void {
  for (let x = x0; x <= x1; x++) px(x, y, c);
}

function vline(x: number, y0: number, y1: number, c: [number, number, number]): void {
  for (let y = y0; y <= y1; y++) px(x, y, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: [number, number, number]): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: [number, number, number]): void {
  for (let d = -Math.floor(t / 2); d <= Math.floor(t / 2); d++) {
    line(x0 + d, y0, x1 + d, y1, c);
    line(x0, y0 + d, x1, y1 + d, c);
  }
}

function circle(cx: number, cy: number, r: number, c: [number, number, number], fill: boolean): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (fill ? d <= r : d <= r && d >= r - 1.5) px(cx + x, cy + y, c);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: [number, number, number]): void {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    for (let x = -w; x <= w; x++) px(cx + x, cy + y, c);
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: [number, number, number]): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: Array<[number, number, number, number]> = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(Math.round(ax + ((y - ay) / (by - ay)) * (bx - ax)));
      }
    }
    if (xs.length >= 2) {
      xs.sort((a, b) => a - b);
      for (let x = xs[0]; x <= xs[xs.length - 1]; x++) px(x, y, c);
    }
  }
}

// 5x7 bitmap font, drawn by hand. Uppercase, digits and punctuation only;
// every string in this program is written in that set.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".....", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "(": ["...#.", "..#..", "..#..", "..#..", "..#..", "..#..", "...#."],
  ")": [".#...", "..#..", "..#..", "..#..", "..#..", "..#..", ".#..."],
  "%": ["#...#", "#..#.", "...#.", "..#..", ".#...", ".#..#", "#...#"],
  "+": [".....", "..#..", "..#..", ".###.", "..#..", "..#..", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  $: ["..#..", ".####", "#.#.#", ".###.", "..#.#", "####.", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  "&": [".###.", "#...#", "#...#", ".#.#.", "#.#..", "#..#.", ".##.#"],
};

function textWidth(s: string, scale: number): number {
  return s.length * (6 * scale - 1) - (scale - 1);
}

function drawText(s: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] || FONT["?"];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "#") {
          for (let dy = 0; dy < scale; dy++) {
            for (let dx = 0; dx < scale; dx++) px(cx + col * scale + dx, y + r * scale + dy, c);
          }
        }
      }
    }
    cx += 6 * scale - 1;
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: [number, number, number]): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

// CRC32 (PNG chunks) and a minimal truecolour PNG writer.
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function writePNG(outPath: string): void {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    img.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, png);
}

// ---- THE DAY'S NEWS: 44 verified stories, 12 regions, 22 fields ----
// Every headline below was first reported on Friday 27 November 2026
// (AP, Reuters, BBC, Xinhua, DW, Al Jazeera, Euronews). Headlines are kept
// short so each fits on one line at the atlas type size.
type IconKind =
  | "burst" // conflict / defence
  | "flag" // politics, elections, diplomacy, society
  | "bars" // markets, economy, finance, trade
  | "bolt" // energy
  | "chip" // technology
  | "orbit" // space
  | "wave" // climate, environment
  | "cross" // health
  | "doc" // justice
  | "arrow" // migration, transport
  | "drop"; // disaster

interface Story {
  h: string;
  icon: IconKind;
}
interface Region {
  label: string;
  stories: Story[];
}

// Left atlas column (regions 1-6, stories 01-24).
const LEFT_REGIONS: Region[] = [
  {
    label: "GULF & MIDDLE EAST (6)",
    stories: [
      { h: "US DISABLES IRAN BLOCKADE SHIP", icon: "burst" },
      { h: "HORMUZ WILL NOT REOPEN: IRAN AIDE", icon: "flag" },
      { h: "DRONE KILLS 2 ITALIANS IN KUWAIT", icon: "burst" },
      { h: "SAUDIS HIT 50 HOUTHI TARGETS", icon: "burst" },
      { h: "IRAQ SEIZES KURDISH OIL EXPORTS", icon: "bolt" },
      { h: "ISRAELI STRIKES KILL 4 IN GAZA", icon: "burst" },
    ],
  },
  {
    label: "EUROPE (5)",
    stories: [
      { h: "EU FAILS TO AGREE $1.7TN BUDGET", icon: "flag" },
      { h: "GERMANY OKS RECORD DEFENCE RISE", icon: "burst" },
      { h: "ESTONIA TO SHUT 5 RUSSIA CROSSINGS", icon: "flag" },
      { h: "DEPARDIEU TO STAND TRIAL FOR RAPE", icon: "doc" },
      { h: "UK NET MIGRATION FALLS TO 77,000", icon: "arrow" },
    ],
  },
  {
    label: "EASTERN EUROPE & RUSSIA (3)",
    stories: [
      { h: "NATO JETS SCRAMBLE OVER LATVIA", icon: "burst" },
      { h: "SPAIN VOTES SUNDAY IN SNAP ELECTION", icon: "flag" },
      { h: "RUSSIA DENIES NUCLEAR SATELLITE PLAN", icon: "orbit" },
    ],
  },
  {
    label: "UKRAINE WAR (4)",
    stories: [
      { h: "RUSSIA HITS UKRAINE POWER AND RAIL", icon: "burst" },
      { h: "KYIV HALTS ALL ELECTRICITY EXPORTS", icon: "bolt" },
      { h: "ZELENSKY: TRUMP-PUTIN TIE STRANGE", icon: "flag" },
      { h: "ELDRIDGE TO BUY LUKOIL ASSETS", icon: "bars" },
    ],
  },
  {
    label: "EAST ASIA (4)",
    stories: [
      { h: "CHINA SHARES SOAR MOST IN 2 YEARS", icon: "bars" },
      { h: "KIM JONG UN WANTS BIGGER ARSENAL", icon: "burst" },
      { h: "TAIWAN LOCAL VOTE TESTS LAI GOVT", icon: "flag" },
      { h: "TOKYO PRICES UP 2.9%; YEN AT 159.5", icon: "bars" },
    ],
  },
  {
    label: "SOUTH ASIA (2)",
    stories: [
      { h: "PAKISTAN HOSTS SAUDI-TURKEY TALKS", icon: "flag" },
      { h: "BANGLADESH WAGE CLASH SHUTS PLANTS", icon: "flag" },
    ],
  },
];

// Right atlas column (regions 7-12, stories 25-44).
const RIGHT_REGIONS: Region[] = [
  {
    label: "SOUTHEAST ASIA (2)",
    stories: [
      { h: "INDONESIA ENDS SEARCH FOR 14 MINERS", icon: "drop" },
      { h: "FAMILIES AWAIT DUTERTE ICC TRIAL", icon: "doc" },
    ],
  },
  {
    label: "OCEANIA (2)",
    stories: [
      { h: "NZ HUNG PARLIAMENT: 65 SEATS, 1 SHORT", icon: "flag" },
      { h: "AUSTRALIA KEEPS 20% OF LNG AT HOME", icon: "bolt" },
    ],
  },
  {
    label: "NORTH AMERICA (5)",
    stories: [
      { h: "STORMS CUT POWER, 400 FLIGHTS AXED", icon: "drop" },
      { h: "MACYS 100TH PARADE MOVES TO SATURDAY", icon: "flag" },
      { h: "FCC OKS SPACEX PLAN FOR 1M SATELLITES", icon: "orbit" },
      { h: "AI SHARES REBOUND AS HUANG RETURNS", icon: "chip" },
      { h: "CANADA UPHOLDS QUEBEC SYMBOLS BAN", icon: "doc" },
    ],
  },
  {
    label: "LATIN AMERICA (4)",
    stories: [
      { h: "LULA NAMES TRABUCO FINANCE MINISTER", icon: "bars" },
      { h: "ARGENTINA BARS BANK FUNDING FOR GOVT", icon: "bars" },
      { h: "VENEZUELA TO REPEAL OPPOSITION BAN", icon: "flag" },
      { h: "IDB PLEDGES $10BN TO PERU OVER 4 YEARS", icon: "bars" },
    ],
  },
  {
    label: "AFRICA (4)",
    stories: [
      { h: "CONGO EBOLA PASSES 12,000 CASES", icon: "cross" },
      { h: "CULT LEADER GUILTY OVER 123 DEATHS", icon: "doc" },
      { h: "GUINEA-BISSAU POLL DELAYED TO 2028", icon: "flag" },
      { h: "NIGERIA VOTE VIOLENCE KILLS 30", icon: "burst" },
    ],
  },
  {
    label: "GLOBAL & SCIENCE (3)",
    stories: [
      { h: "EARTH ABOVE 2C FOR 7 STRAIGHT DAYS", icon: "wave" },
      { h: "HERA FINDS HUGE CRATER ON DIMORPHOS", icon: "orbit" },
      { h: "HIV PREVENTION SHOT REACHES AFRICA", icon: "cross" },
    ],
  },
];

const FIELDS_LINES = [
  "FIELDS: CONFLICT POLITICS ELECTIONS DIPLOMACY DEFENCE ECONOMY MARKETS",
  "FINANCE ENERGY TECHNOLOGY SPACE SCIENCE CLIMATE ENVIRONMENT HEALTH",
  "JUSTICE MIGRATION DISASTER SOCIETY CULTURE TRADE TRANSPORT",
];

// Timeline moments, in the order the day's news broke in the brief.
// No exact hour is claimed for any moment: the bar spans 00:00-24:00 UTC.
const TIMELINE: Array<[string, string]> = [
  ["CHINA SHARES", "SOAR +3.74%"],
  ["US DISABLES", "BLOCKADE SHIP"],
  ["NZ HUNG", "PARLIAMENT"],
  ["EU BUDGET", "TALKS FAIL"],
  ["CONGO EBOLA", "12,000 CASES"],
  ["EARTH ABOVE", "2C FOR 7 DAYS"],
];

// World-map dots: [x, y, story count] per region, placed on the continents.
const MAP_DOTS: Array<[number, number, number]> = [
  [150, 318, 5], // North America
  [255, 338, 4], // Latin America
  [505, 306, 5], // Europe
  [560, 300, 4], // Ukraine War
  [645, 298, 3], // Eastern Europe & Russia
  [610, 326, 6], // Gulf & Middle East
  [690, 326, 2], // South Asia
  [755, 310, 4], // East Asia
  [795, 332, 2], // Southeast Asia
  [880, 338, 2], // Oceania
  [520, 330, 4], // Africa
  [938, 314, 3], // Global & Science
];

// ---- Small field pictograms, drawn in a 14x14 box ----
function drawIcon(kind: IconKind, x: number, y: number): void {
  const cx = x + 7;
  const cy = y + 7;
  if (kind === "burst") {
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      line(cx, cy, Math.round(cx + 7 * Math.cos(ang)), Math.round(cy + 7 * Math.sin(ang)), RED);
    }
    circle(cx, cy, 2, RED, true);
  } else if (kind === "flag") {
    vline(x + 2, y + 1, y + 13, NAVY);
    tri(x + 2, y + 1, x + 13, y + 4, x + 2, y + 7, NAVY);
  } else if (kind === "bars") {
    rect(x + 1, y + 9, 3, 4, TEAL);
    rect(x + 5, y + 6, 3, 7, TEAL);
    rect(x + 9, y + 2, 3, 11, TEAL);
  } else if (kind === "bolt") {
    tri(x + 8, y + 1, x + 3, y + 8, x + 7, y + 8, DARKGOLD);
    tri(x + 6, y + 6, x + 11, y + 13, x + 7, y + 13, DARKGOLD);
  } else if (kind === "chip") {
    rect(x + 3, y + 3, 8, 8, NAVY);
    rect(x + 5, y + 5, 4, 4, PAPER);
    hline(x + 1, x + 12, y + 1, NAVY);
    hline(x + 1, x + 12, y + 12, NAVY);
    vline(x + 1, y + 3, y + 10, NAVY);
    vline(x + 12, y + 3, y + 10, NAVY);
  } else if (kind === "orbit") {
    circle(cx, cy, 5, TEAL, false);
    circle(cx + 5, cy - 3, 2, TEAL, true);
    circle(cx, cy, 1, TEAL, true);
  } else if (kind === "wave") {
    for (let i = 0; i <= 12; i++) {
      px(x + i, y + 4 + Math.round(2 * Math.sin(i / 2)), TEAL);
      px(x + i, y + 9 + Math.round(2 * Math.sin(i / 2 + 1)), TEAL);
    }
  } else if (kind === "cross") {
    rect(x + 5, y + 1, 4, 12, RED);
    rect(x + 1, y + 5, 12, 4, RED);
  } else if (kind === "doc") {
    rect(x + 3, y + 1, 8, 12, NAVY);
    rect(x + 4, y + 2, 6, 10, PAPER);
    hline(x + 5, x + 9, y + 4, NAVY);
    hline(x + 5, x + 9, y + 7, NAVY);
    hline(x + 5, x + 9, y + 10, NAVY);
  } else if (kind === "arrow") {
    hline(x + 1, x + 11, y + 7, TEAL);
    tri(x + 9, y + 3, x + 13, y + 7, x + 9, y + 11, TEAL);
    hline(x + 1, x + 5, y + 3, TEAL);
  } else {
    // drop: disaster — warning triangle with a dot.
    line(x + 7, y + 1, x + 1, y + 12, RED);
    line(x + 7, y + 1, x + 13, y + 12, RED);
    hline(x + 1, x + 13, y + 12, RED);
    circle(cx, cy + 3, 1, RED, true);
  }
}

// ---- Masthead ----
function drawMasthead(): void {
  rect(0, 0, W, 92, NAVY);
  drawTextCentered("THE WORLD IN ONE DAY", 512, 8, 4, WHITE);
  drawTextCentered("FRIDAY 27 NOVEMBER 2026", 512, 44, 5, GOLD);
  rect(0, 90, W, 2, GOLD);
}

// ---- Standfirst: the three hero stories in one line ----
function drawStandfirst(): void {
  hline(12, 1012, 94, INK);
  drawTextCentered(
    "US DISABLES BLOCKADE SHIP - CHINA SHARES SOAR - NZ HUNG PARLIAMENT",
    512,
    101,
    2,
    INK,
  );
  hline(12, 1012, 121, INK);
}

// ---- Hero triptych: three drawn scenes with captions ----
function drawHero(): void {
  const panels: Array<{ x: number; tag: string; lines: string[] }> = [
    {
      x: 12,
      tag: "HERO 1 - GULF OF OMAN",
      lines: ["US DISABLES IRAN SHIP", "BLOCKADE RUNNER STOPPED", "CREW UNHARMED"],
    },
    {
      x: 348,
      tag: "HERO 2 - SHANGHAI",
      lines: ["CHINA SHARES SOAR", "BEST GAIN IN 2 YEARS", "SHANGHAI +3.74%"],
    },
    {
      x: 684,
      tag: "HERO 3 - WELLINGTON",
      lines: ["NZ HUNG PARLIAMENT", "COALITION 65 SEATS", "1 SHORT OF MAJORITY"],
    },
  ];
  for (const p of panels) {
    rect(p.x, 124, 328, 162, PAPER);
    rect(p.x, 124, 328, 16, NAVY);
    drawText(p.tag, p.x + 8, 125, 2, WHITE);
    // Panel border.
    hline(p.x, p.x + 327, 124, NAVY);
    hline(p.x, p.x + 327, 285, NAVY);
    vline(p.x, 124, 285, NAVY);
    vline(p.x + 327, 124, 285, NAVY);
    for (let i = 0; i < p.lines.length; i++) {
      drawTextCentered(p.lines[i], p.x + 164, 236 + i * 15, 2, INK);
    }
  }
  // Scene 1: ship in the Gulf, missile burst at the stern.
  const x1 = 12;
  rect(x1 + 6, 196, 316, 36, [58, 140, 150]);
  hline(x1 + 20, x1 + 300, 206, WHITE);
  hline(x1 + 40, x1 + 280, 218, WHITE);
  rect(x1 + 60, 178, 170, 18, NAVY);
  tri(x1 + 230, 178, x1 + 230, 196, x1 + 262, 196, NAVY);
  rect(x1 + 70, 160, 34, 18, GOLD);
  rect(x1 + 108, 160, 34, 18, RED);
  rect(x1 + 146, 166, 34, 12, TEAL);
  vline(x1 + 200, 150, 178, NAVY);
  tri(x1 + 200, 150, x1 + 216, 155, x1 + 200, 160, RED);
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(x1 + 278, 160, Math.round(x1 + 278 + 20 * Math.cos(ang)), Math.round(160 + 20 * Math.sin(ang)), GOLD);
  }
  circle(x1 + 278, 160, 6, RED, true);
  circle(x1 + 264, 150, 4, GREY, true);
  // Impact flash where the stern was hit.
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(x1 + 250, 186, Math.round(x1 + 250 + 9 * Math.cos(ang)), Math.round(186 + 9 * Math.sin(ang)), RED);
  }
  // Scene 2: Shanghai skyline under a rising market arrow.
  const x2 = 348;
  drawText("+3.74%", x2 + 16, 146, 3, RED);
  const skyline: Array<[number, number, [number, number, number]]> = [
    [20, 34, NAVY],
    [60, 56, TEAL],
    [100, 42, GREY],
    [140, 72, NAVY],
    [180, 48, GOLD],
    [220, 62, TEAL],
    [260, 54, NAVY],
  ];
  for (const [dx, hgt, c] of skyline) rect(x2 + dx, 232 - hgt, 34, hgt, c);
  thickLine(x2 + 30, 218, x2 + 288, 152, 4, RED);
  tri(x2 + 272, 146, x2 + 296, 152, x2 + 276, 164, RED);
  // Scene 3: NZ seats — 65 coalition vs 61 needed for a majority of 121.
  const x3 = 684;
  drawText("65", x3 + 16, 148, 5, RED);
  drawText("COALITION SEATS", x3 + 84, 156, 2, INK);
  drawText("1 SHORT OF MAJORITY", x3 + 84, 174, 2, INK);
  rect(x3 + 16, 202, 129, 12, NAVY);
  rect(x3 + 16, 218, 111, 12, GREY);
  vline(x3 + 16 + 121, 198, 234, GOLD);
  vline(x3 + 17 + 121, 198, 234, GOLD);
  drawText("61 = MAJORITY", x3 + 162, 204, 2, INK);
  drawText("56 OTHERS", x3 + 136, 220, 2, INK);
}

// ---- World-map band: dotted continents, one count dot per region ----
function drawMap(): void {
  rect(12, 288, 1000, 64, SKY);
  ellipse(150, 318, 75, 15, GREEN);
  ellipse(120, 330, 40, 10, GREEN);
  ellipse(255, 336, 26, 13, GREEN);
  ellipse(505, 306, 32, 9, GREEN);
  ellipse(520, 330, 30, 15, GREEN);
  ellipse(700, 312, 115, 15, GREEN);
  ellipse(760, 330, 55, 10, GREEN);
  ellipse(880, 338, 34, 8, GREEN);
  ellipse(250, 302, 12, 6, GREEN);
  for (const [cx, cy, n] of MAP_DOTS) {
    const isGlobal = cx === 938;
    circle(cx, cy, 10, isGlobal ? GOLD : RED, true);
    drawText(String(n), cx - 5, cy - 7, 2, isGlobal ? NAVY : WHITE);
  }
}

// ---- UTC timeline strip ----
function drawTimeline(): void {
  drawTextCentered("THE DAY IN UTC - 00:00 TO 24:00", 512, 358, 2, INK);
  drawText("00:00", 24, 362, 2, INK);
  drawText("24:00", 945, 362, 2, INK);
  rect(24, 378, 976, 4, NAVY);
  for (let i = 0; i < TIMELINE.length; i++) {
    const cx = 90 + i * 165;
    circle(cx, 380, 6, RED, true);
    drawTextCentered(TIMELINE[i][0], cx, 390, 2, INK);
    drawTextCentered(TIMELINE[i][1], cx, 405, 2, RED);
  }
}

// ---- Story atlas: 12 regions, 44 numbered stories, two columns ----
function drawAtlas(): void {
  drawTextCentered(
    "STORY ATLAS - 44 STORIES - 12 REGIONS - 22 FIELDS - MAP DOTS = STORIES PER REGION",
    512,
    422,
    2,
    INK,
  );
  hline(12, 1012, 438, INK);
  let n = 0;
  const columns: Array<{ x: number; regions: Region[] }> = [
    { x: 12, regions: LEFT_REGIONS },
    { x: 519, regions: RIGHT_REGIONS },
  ];
  for (const col of columns) {
    let y = 440;
    for (const region of col.regions) {
      rect(col.x, y, 493, 17, NAVY);
      drawText(region.label, col.x + 6, y + 2, 2, WHITE);
      y += 17;
      for (const s of region.stories) {
        n++;
        const num = String(n).padStart(2, "0");
        drawText(num, col.x + 2, y + 1, 2, RED);
        drawIcon(s.icon, col.x + 30, y + 1);
        drawText(s.h, col.x + 50, y + 1, 2, INK);
        y += 16;
      }
    }
  }
}

// ---- Fields index + editor's date check ----
function drawFooter(): void {
  for (let i = 0; i < FIELDS_LINES.length; i++) {
    drawTextCentered(FIELDS_LINES[i], 512, 936 + i * 14, 2, INK);
  }
  rect(0, 979, W, 45, NAVY);
  drawTextCentered(
    "DATE CHECK: EVERY STORY FIRST REPORTED ON FRIDAY 27 NOVEMBER 2026.",
    512,
    986,
    2,
    WHITE,
  );
  drawTextCentered(
    "SOURCES: AP - REUTERS - BBC - XINHUA - DW - AL JAZEERA - EURONEWS",
    512,
    1002,
    2,
    GOLD,
  );
}

function main(): void {
  drawMasthead();
  drawStandfirst();
  drawHero();
  drawMap();
  drawTimeline();
  drawAtlas();
  drawFooter();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const outPath = path.join(outDir, "entry.png");
  writePNG(outPath);
  const total =
    LEFT_REGIONS.reduce((a, r) => a + r.stories.length, 0) +
    RIGHT_REGIONS.reduce((a, r) => a + r.stories.length, 0);
  console.log(`wrote ${outPath} (${total} stories, ${LEFT_REGIONS.length + RIGHT_REGIONS.length} regions)`);
}

main();
