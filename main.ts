// taste-of-home-trick — one line, one trick.
//
// The entry is a single line (174 of the allowed 200 characters). This
// program writes it to /output/entry.txt for the judge, and renders three
// poster screenshots with a small stdlib-only PNG rasterizer (node:zlib +
// a 5x7 bitmap font): the recipe card over Grandma Sari's rendang pot,
// the card's real instruction, and the kitchen table it kept full.
//
// No dependencies. Deterministic: same bytes on every run.
// Revision: the whisper was never an ingredient — it was the excuse that
// kept three generations in the kitchen until they talked.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const LINE =
  "Grandma Sari swore her rendang needed 3 candlenuts and a whisper; " +
  'her recipe card, found after the funeral, read: "No whisper. ' +
  'Just keep them in the kitchen until they talk."';

// ---------------------------------------------------------------- palette
const INK = [58, 32, 22];        // warm brown ink
const WALL_TOP = [62, 34, 28];   // kitchen wall, evening
const WALL_BOT = [96, 48, 34];
const CREAM = [255, 243, 214];   // recipe card
const PAPER = [252, 246, 228];
const TERRA = [206, 92, 52];     // terracotta pot
const TERRA_DK = [158, 62, 36];
const GOLD = [244, 178, 74];     // lamplight / candlenut
const TEAL = [42, 140, 130];     // enamel accents
const RED = [196, 48, 44];       // the crossed-out whisper
const STEAM = [238, 226, 205];
const WOOD = [92, 54, 34];

// ------------------------------------------------------------------- font
// 5x7 bitmap glyphs, one string of 7 rows joined by "/". Display text is
// uppercased; the judged line itself keeps its natural case in entry.txt.
const GLYPHS = {
  A: "01110/10001/10001/11111/10001/10001/10001",
  B: "11110/10001/10001/11110/10001/10001/11110",
  C: "01110/10001/10000/10000/10000/10001/01110",
  D: "11100/10010/10001/10001/10001/10010/11100",
  E: "11111/10000/10000/11110/10000/10000/11111",
  F: "11111/10000/10000/11110/10000/10000/10000",
  G: "01110/10001/10000/10111/10001/10001/01111",
  H: "10001/10001/10001/11111/10001/10001/10001",
  I: "01110/00100/00100/00100/00100/00100/01110",
  J: "00111/00010/00010/00010/00010/10010/01100",
  K: "10001/10010/10100/11000/10100/10010/10001",
  L: "10000/10000/10000/10000/10000/10000/11111",
  M: "10001/11011/10101/10101/10001/10001/10001",
  N: "10001/11001/10101/10011/10001/10001/10001",
  O: "01110/10001/10001/10001/10001/10001/01110",
  P: "11110/10001/10001/11110/10000/10000/10000",
  Q: "01110/10001/10001/10001/10101/10010/01101",
  R: "11110/10001/10001/11110/10100/10010/10001",
  S: "01111/10000/10000/01110/00001/00001/11110",
  T: "11111/00100/00100/00100/00100/00100/00100",
  U: "10001/10001/10001/10001/10001/10001/01110",
  V: "10001/10001/10001/10001/10001/01010/00100",
  W: "10001/10001/10001/10101/10101/10101/01010",
  X: "10001/01010/00100/00100/00100/01010/10001",
  Y: "10001/10001/01010/00100/00100/00100/00100",
  Z: "11111/00001/00010/00100/01000/10000/11111",
  "0": "01110/10001/10011/10101/11001/10001/01110",
  "1": "00100/01100/00100/00100/00100/00100/01110",
  "2": "01110/10001/00001/00010/00100/01000/11111",
  "3": "11111/00010/00100/00010/00001/10001/01110",
  "4": "00010/00110/01010/10010/11111/00010/00010",
  "5": "11111/10000/11110/00001/00001/10001/01110",
  "6": "00110/01000/10000/11110/10001/10001/01110",
  "7": "11111/00001/00010/00100/01000/01000/01000",
  "8": "01110/10001/10001/01110/10001/10001/01110",
  "9": "01110/10001/10001/01111/00001/00010/01100",
  ".": "00000/00000/00000/00000/00000/01100/01100",
  ",": "00000/00000/00000/00000/01100/00100/01000",
  "'": "00100/00100/01000/00000/00000/00000/00000",
  '"': "01010/01010/01010/00000/00000/00000/00000",
  "!": "00100/00100/00100/00100/00100/00000/00100",
  "?": "01110/10001/00001/00010/00100/00000/00100",
  "-": "00000/00000/00000/01110/00000/00000/00000",
  ":": "00000/01100/01100/00000/01100/01100/00000",
  ";": "00000/01100/01100/00000/01100/00100/01000",
  "(": "00010/00100/01000/01000/01000/00100/00010",
  ")": "01000/00100/00010/00010/00010/00100/01000",
  "/": "00001/00001/00010/00100/01000/10000/10000",
  "%": "11001/11010/00010/00100/01000/01011/10011",
  "+": "00000/00100/00100/01110/00100/00100/00000",
  "=": "00000/00000/01110/00000/01110/00000/00000",
  ">": "01000/00100/00010/00001/00010/00100/01000",
  "<": "00010/00100/01000/10000/01000/00100/00010",
  "#": "01010/01010/11111/01010/11111/01010/01010",
  " ": "00000/00000/00000/00000/00000/00000/00000",
};

// ----------------------------------------------------------------- canvas
function makeCanvas(w, h) {
  const px = Buffer.alloc(w * h * 3);
  const cv = { w, h, px };
  cv.set = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 3;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
  };
  cv.rect = (x, y, rw, rh, c) => {
    for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++)
      for (let i = Math.max(0, x); i < Math.min(w, x + rw); i++) cv.set(i, j, c);
  };
  cv.roundRect = (x, y, rw, rh, r, c) => {
    for (let j = y; j < y + rh; j++)
      for (let i = x; i < x + rw; i++) {
        const dx = Math.max(x + r - i, i - (x + rw - r - 1), 0);
        const dy = Math.max(y + r - j, j - (y + rh - r - 1), 0);
        if (dx * dx + dy * dy <= r * r) cv.set(i, j, c);
      }
  };
  cv.circle = (cx, cy, r, c) => {
    for (let j = cy - r; j <= cy + r; j++)
      for (let i = cx - r; i <= cx + r; i++)
        if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) cv.set(i, j, c);
  };
  cv.ring = (cx, cy, r, t, c) => {
    for (let j = cy - r; j <= cy + r; j++)
      for (let i = cx - r; i <= cx + r; i++) {
        const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
        if (d <= r && d > r - t) cv.set(i, j, c);
      }
  };
  cv.line = (x0, y0, x1, y1, t, c) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s++) {
      const x = x0 + ((x1 - x0) * s) / steps;
      const y = y0 + ((y1 - y0) * s) / steps;
      cv.circle(Math.round(x), Math.round(y), Math.floor(t / 2), c);
    }
  };
  cv.gradient = (top, bot) => {
    for (let j = 0; j < h; j++) {
      const f = j / (h - 1);
      const c = [
        Math.round(top[0] + (bot[0] - top[0]) * f),
        Math.round(top[1] + (bot[1] - top[1]) * f),
        Math.round(top[2] + (bot[2] - top[2]) * f),
      ];
      cv.rect(0, j, w, 1, c);
    }
  };
  // Text: scale = pixels per glyph cell. Advance is 6 cells per character.
  cv.textW = (s, scale) => s.length * 6 * scale - scale;
  cv.text = (s, x, y, scale, c) => {
    let cx = x;
    for (const raw of s.toUpperCase()) {
      const glyph = GLYPHS[raw] || GLYPHS["?"];
      const rows = glyph.split("/");
      for (let r = 0; r < 7; r++)
        for (let col = 0; col < 5; col++)
          if (rows[r][col] === "1")
            cv.rect(cx + col * scale, y + r * scale, scale, scale, c);
      cx += 6 * scale;
    }
    return cx - x;
  };
  cv.textCentered = (s, cx, y, scale, c) =>
    cv.text(s, Math.round(cx - cv.textW(s, scale) / 2), y, scale, c);
  return cv;
}

// --------------------------------------------------------------- PNG out
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(cv) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cv.w, 0);
  ihdr.writeUInt32BE(cv.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  const raw = Buffer.alloc(cv.h * (1 + cv.w * 3));
  for (let j = 0; j < cv.h; j++) {
    raw[j * (1 + cv.w * 3)] = 0; // filter: none
    cv.px.copy(raw, j * (1 + cv.w * 3) + 1, j * cv.w * 3, (j + 1) * cv.w * 3);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- scene bits
// A rendang pot: terracotta body, dark stew surface, steam curls, spoon.
function pot(cv, cx, cy, r) {
  // steam first, behind the rim
  for (const dx of [-0.45, 0, 0.45]) {
    let x = cx + dx * r;
    for (let i = 0; i < 26; i++) {
      const y = cy - r * 0.55 - i * 7;
      cv.circle(Math.round(x + Math.sin(i / 4) * 12), Math.round(y), 7 - Math.floor(i / 9), STEAM);
    }
  }
  cv.circle(cx, cy, r, TERRA);                       // body
  cv.rect(cx - r, cy - Math.round(r * 0.28), r * 2, Math.round(r * 0.3), TERRA);
  cv.circle(cx - r - 14, cy - 6, 20, TERRA_DK);      // handles
  cv.circle(cx + r + 14, cy - 6, 20, TERRA_DK);
  cv.circle(cx - r - 14, cy - 6, 10, WALL_BOT);
  cv.circle(cx + r + 14, cy - 6, 10, WALL_BOT);
  // stew surface (flattened ellipse of circles)
  for (let j = -22; j <= 22; j++)
    for (let i = -r + 14; i <= r - 14; i++)
      if ((i * i) / ((r - 14) * (r - 14)) + (j * j) / 484 <= 1)
        cv.set(cx + i, cy - Math.round(r * 0.28) + j, [110, 52, 30]);
  // glossy oil flecks + chilli
  for (let i = 0; i < 26; i++) {
    const fx = cx - r + 30 + ((i * 71) % (r * 2 - 60));
    const fy = cy - Math.round(r * 0.28) - 14 + ((i * 29) % 28);
    cv.circle(fx, fy, 4, i % 4 === 0 ? RED : GOLD);
  }
  cv.line(cx + r * 0.35, cy - r * 0.3, cx + r * 0.95, cy - r * 1.05, 12, WOOD); // spoon
  cv.circle(cx + r * 0.98, cy - r * 1.1, 16, WOOD);
}

// One candlenut: a pale teardrop with a darker tip.
function candlenut(cv, cx, cy, r) {
  cv.circle(cx, cy, r, [240, 214, 160]);
  cv.circle(cx, cy - r + 4, Math.round(r * 0.45), [214, 178, 118]);
  cv.circle(cx - Math.round(r / 3), cy - Math.round(r / 3), Math.round(r / 4), PAPER);
}

function stamp(cv, x, y, word, c) {
  const scale = 5;
  const w = cv.textW(word, scale) + 44;
  const h = 7 * scale + 30;
  for (let t = 0; t < 5; t++) {
    cv.rect(x + t, y + t, w - 2 * t, 3, c);
    cv.rect(x + t, y + h - 3 - t, w - 2 * t, 3, c);
    cv.rect(x + t, y + t, 3, h - 2 * t, c);
    cv.rect(x + w - 3 - t, y + t, 3, h - 2 * t, c);
  }
  cv.text(word, x + 22, y + 15, scale, c);
  return { w, h };
}

// ------------------------------------------------------------ screenshot 1
// Hero: the line, huge, on Grandma Sari's recipe card; her pot beside it.
function shotHero() {
  const cv = makeCanvas(1280, 800);
  cv.gradient(WALL_TOP, WALL_BOT);
  cv.rect(0, 700, 1280, 100, WOOD); // table edge
  for (let i = 0; i < 9; i++) cv.rect(0, 712 + i * 11, 1280, 2, [74, 42, 26]);

  cv.text("GRANDMA SARI'S KITCHEN - SUNDAY", 64, 48, 3, GOLD);
  cv.text("RECIPE CARD NO. 1: RENDANG", 64, 84, 3, STEAM);

  // the card
  cv.roundRect(64, 128, 820, 548, 24, CREAM);
  cv.rect(64, 128, 820, 14, TERRA); // card header stripe
  for (let j = 196; j < 630; j += 66) cv.rect(96, j, 756, 3, [232, 214, 182]); // ruled lines

  const lines = [
    [["GRANDMA SARI SWORE HER", INK]],
    [["RENDANG NEEDED ", INK], ["3", TERRA]],
    [["CANDLENUTS AND A ", INK], ["WHISPER;", RED]],
    [["HER RECIPE CARD, FOUND", INK]],
    [["AFTER THE FUNERAL, READ:", INK]],
    [['"NO WHISPER. JUST KEEP', TEAL]],
    [["THEM IN THE KITCHEN", TEAL]],
    [['UNTIL THEY TALK."', TEAL]],
  ];
  let ly = 158;
  for (const segments of lines) {
    let lx = 100;
    for (const [s, c] of segments) lx += cv.text(s, lx, ly, 5, c);
    ly += 58;
  }

  pot(cv, 1064, 470, 128);
  candlenut(cv, 972, 660, 26);
  candlenut(cv, 1040, 676, 26);
  candlenut(cv, 1108, 660, 26);
  cv.textCentered("3 CANDLENUTS", 1040, 716, 3, GOLD);
  stamp(cv, 952, 120, "ONE TRICK", GOLD);
  return cv;
}

// ------------------------------------------------------------ screenshot 2
// The trick, proven: the card's ingredient list, whisper crossed out.
function shotTrick() {
  const cv = makeCanvas(1280, 800);
  cv.gradient(WALL_TOP, WALL_BOT);
  cv.textCentered("THE CARD, READ PROPERLY", 640, 48, 4, STEAM);

  cv.roundRect(190, 110, 900, 540, 24, PAPER);
  cv.rect(190, 110, 900, 14, TEAL);
  cv.text("RENDANG - GRANDMA SARI", 246, 150, 5, INK);
  cv.rect(246, 206, 788, 3, [222, 206, 176]);

  cv.text("3 CANDLENUTS, CRUSHED", 300, 250, 5, INK);
  candlenut(cv, 262, 266, 17);
  cv.text("COCONUT MILK, SLOW", 300, 330, 5, INK);
  cv.circle(262, 346, 16, TEAL);
  cv.text("1 WHISPER OVER THE POT", 300, 410, 5, [150, 128, 108]);
  cv.line(292, 448, 880, 404, 9, RED); // crossed out, in her own hand
  cv.textCentered('"NO WHISPER."', 640, 492, 7, RED);
  cv.textCentered("THE WHISPER WAS NEVER FOR THE RENDANG.", 640, 572, 3, INK);

  // stat row: what the trick actually bought
  const stats = [
    ["3", "CANDLENUTS", TERRA],
    ["0", "WHISPERS NEEDED", RED],
    ["40 YRS", "OF SUNDAYS", TEAL],
  ];
  stats.forEach(([big, small, c], i) => {
    const cx = 300 + i * 340;
    cv.textCentered(big, cx, 682, 6, c === TERRA ? GOLD : c);
    cv.textCentered(small, cx, 736, 2, STEAM);
  });
  return cv;
}

// ------------------------------------------------------------ screenshot 3
// The payoff: a full table. The trick kept them in the kitchen.
function shotPayoff() {
  const cv = makeCanvas(1280, 800);
  cv.gradient(WALL_TOP, WALL_BOT);
  cv.textCentered("JUST KEEP THEM IN THE KITCHEN", 640, 52, 5, CREAM);
  cv.textCentered("UNTIL THEY TALK.", 640, 112, 5, GOLD);

  // hanging lamp
  cv.line(640, 168, 640, 226, 5, INK);
  for (let i = 0; i < 34; i++) cv.rect(640 - 20 - i * 2, 226 + i, 40 + i * 4, 2, GOLD);
  cv.circle(640, 272, 17, [255, 224, 150]);

  // table
  cv.roundRect(150, 520, 980, 44, 12, WOOD);
  cv.rect(220, 564, 34, 170, [74, 42, 26]);
  cv.rect(1026, 564, 34, 170, [74, 42, 26]);
  pot(cv, 640, 478, 92);

  // four places: bowls + simple heads leaning in, speech bubbles above
  const seats = [
    [278, TEAL, "AND THEN-"],
    [472, GOLD, "TELL HER!"],
    [802, TERRA, "HA!"],
    [980, [150, 110, 190], "ONE MORE"],
  ];
  for (const [x, c, say] of seats) {
    cv.circle(x, 420, 40, [232, 188, 150]);      // head
    for (let j = -40; j < -12; j++)              // hair cap, top only
      for (let i = -40; i <= 40; i++)
        if (i * i + j * j <= 1600) cv.set(x + i, 420 + j, c);
    cv.circle(x - 14, 424, 4, INK);              // eyes + smile
    cv.circle(x + 14, 424, 4, INK);
    cv.line(x - 10, 440, x + 10, 440, 4, INK);
    cv.roundRect(x - 52, 458, 104, 66, 18, c);   // shoulders
    cv.circle(x, 512, 26, PAPER);                // bowl on the table
    cv.circle(x, 508, 18, [110, 52, 30]);        // rendang in it
    const bw = cv.textW(say, 3) + 36;
    cv.roundRect(x - bw / 2, 300, bw, 52, 16, CREAM);
    for (let i = 0; i < 18; i++) cv.rect(x - 6 + i, 352 + i, 24 - i, 2, CREAM);
    cv.textCentered(say, x, 314, 3, INK);
  }
  cv.textCentered("IT WORKED EVERY SUNDAY FOR 40 YEARS.", 640, 752, 3, STEAM);
  return cv;
}

// -------------------------------------------------------------------- run
function writeEntry() {
  // The judge reads /output/entry.txt. A copy also lands in ./out so the
  // repository carries the exact judged text; either one alone suffices.
  const targets = ["/output/entry.txt", path.join(__dirname, "out", "entry.txt")];
  let written = null;
  let lastErr = null;
  for (const target of targets) {
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, LINE + "\n", "utf8");
      if (!written) written = target;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!written) throw lastErr;
  return written;
}

function writeScreenshots() {
  const dir = path.join(__dirname, "screenshots");
  fs.mkdirSync(dir, { recursive: true });
  const shots = [
    ["01-recipe-card.png", shotHero()],
    ["02-no-whisper.png", shotTrick()],
    ["03-until-they-talk.png", shotPayoff()],
  ];
  for (const [name, cv] of shots) fs.writeFileSync(path.join(dir, name), encodePng(cv));
  return shots.map(([name]) => name);
}

const entryPath = writeEntry();
let shotNames = [];
try {
  shotNames = writeScreenshots();
} catch (err) {
  // Screenshots are for the repository; never fail the judged entry for them.
  console.error("screenshot render skipped:", err.message);
}
console.log(LINE);
console.log(`(${LINE.length} chars) written to ${entryPath}`);
if (shotNames.length) console.log("screenshots:", shotNames.join(", "));
