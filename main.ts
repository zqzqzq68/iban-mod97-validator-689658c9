import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// One pass over the raw bytes. Spaces are dropped and a-z folded to A-Z
// on the fly, so no per-line string is ever built. The first four
// significant bytes become a small integer (the two country letters
// expand to two decimal digits each, then the two check digits); the
// rest of the line feeds a running remainder. Moving the head to the
// end multiplies the remainder by 10^6, and 10^6 mod 97 is 27, so the
// checksum closes with one multiply-add at the newline.
//
// As soon as a line is known invalid (bad byte, bad prefix, or a 35th
// significant byte) the answer is already fixed, so the scanner jumps
// straight to the next newline with the native indexOf instead of
// walking bytes that cannot change the result.
function solve(buf) {
  const n = buf.length;
  let out = Buffer.allocUnsafe((n >> 1) + 64);
  let o = 0;
  let i = 0;
  while (i < n) {
    let len = 0;
    let c0 = 88;
    let c1 = 88;
    let head = 0;
    let rem = 0;
    let ok = true;
    let known = false;
    while (i < n) {
      let b = buf[i++];
      if (b === 10) break;
      if (b === 32) continue;
      if (b >= 97 && b <= 122) b -= 32;
      const pos = len++;
      if (pos === 0) {
        c0 = b;
        if (b < 65 || b > 90) { c0 = 88; known = true; break; }
        head = b - 55;
      } else if (pos === 1) {
        c1 = b;
        if (b < 65 || b > 90) { c0 = 88; c1 = 88; known = true; break; }
        head = head * 100 + b - 55;
      } else if (pos < 4) {
        if (b < 48 || b > 57) { known = true; break; }
        head = head * 10 + b - 48;
      } else if (pos === 34) {
        known = true;
        break;
      } else if (b >= 48 && b <= 57) {
        rem = rem * 10 + b - 48;
        if (rem >= 10000000) rem %= 97;
      } else if (b >= 65 && b <= 90) {
        rem = rem * 100 + b - 55;
        if (rem >= 10000000) rem %= 97;
      } else {
        known = true;
        break;
      }
    }
    if (known) {
      ok = false;
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? n : nl + 1;
    } else if (len < 15 || ((rem % 97) * 27 + head) % 97 !== 1) {
      ok = false;
    }
    if (len < 2) { c0 = 88; c1 = 88; }
    if (o + 11 > out.length) {
      const bigger = Buffer.allocUnsafe(out.length * 2 + 64);
      out.copy(bigger);
      out = bigger;
    }
    out[o++] = c0;
    out[o++] = c1;
    out[o++] = 32;
    if (ok) {
      out[o++] = 86; out[o++] = 65; out[o++] = 76;
      out[o++] = 73; out[o++] = 68; out[o++] = 10;
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    }
  }
  return out.subarray(0, o);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let names = null;
try {
  names = readdirSync(inDir);
} catch {
  names = null;
}
if (names === null) {
  process.stdout.write(solve(readFileSync(0)));
} else {
  for (const name of names) {
    if (!name.endsWith('.in')) continue;
    const answer = solve(readFileSync(inDir + '/' + name));
    const target = outDir + '/' + name.slice(0, -3) + '.out';
    try {
      writeFileSync(target, answer);
    } catch {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(target, answer);
    }
  }
}
