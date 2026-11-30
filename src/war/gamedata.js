// WAR TABLE: reads the game's data out of what a player owns (the disc images, the InstallShield archive on them, a zip, or loose MIX files) into the layout the engine expects; the same in a browser and in Node

/** Files copied straight from the root of a disc. */
const DISC_COMMON = ['CONQUER.MIX', 'DESERT.MIX', 'TEMPERAT.MIX', 'WINTER.MIX', 'SOUNDS.MIX'];
/** Files that differ per disc and are kept per faction. */
const DISC_SPECIFIC = ['GENERAL.MIX', 'SCORES.MIX'];
/** Files taken out of INSTALL/SETUP.Z. */
const SETUP_FILES = ['CCLOCAL.MIX', 'TRANSIT.MIX', 'SPEECH.MIX', 'UPDATE.MIX', 'UPDATEC.MIX',
  'DESEICNH.MIX', 'TEMPICNH.MIX', 'WINTICNH.MIX'];
/** Without these the game cannot start. */
export const REQUIRED = ['CONQUER.MIX', 'GENERAL.MIX', 'CCLOCAL.MIX', 'TRANSIT.MIX', 'SOUNDS.MIX',
  'SPEECH.MIX', 'UPDATEC.MIX', 'TEMPERAT.MIX', 'DESERT.MIX', 'WINTER.MIX'];
const KNOWN = new Set([...DISC_COMMON, ...DISC_SPECIFIC, ...SETUP_FILES, 'UPDATA.MIX', 'ZOUNDS.MIX', 'LOCAL.MIX']);

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const ascii = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));

/* ------------------------------------------------------------------ PKWARE DCL "explode" */

function buildHuffman(packed) {
  const lengths = [];
  for (const b of packed) for (let n = (b >> 4) + 1; n > 0; n--) lengths.push(b & 15);
  const count = new Uint16Array(16);
  for (const l of lengths) count[l]++;
  const offs = new Uint16Array(16);
  for (let l = 1; l < 15; l++) offs[l + 1] = offs[l] + count[l];
  const symbol = new Uint16Array(lengths.length);
  lengths.forEach((l, s) => { if (l) symbol[offs[l]++] = s; });
  return { count, symbol };
}
const LITERAL_CODE = buildHuffman([11, 124, 8, 7, 28, 7, 188, 13, 76, 4, 10, 8, 12, 10, 12, 10, 8, 23, 8, 9, 7, 6,
  7, 8, 7, 6, 55, 8, 23, 24, 12, 11, 7, 9, 11, 12, 6, 7, 22, 5, 7, 24, 6, 11, 9, 6, 7, 22, 7, 11, 38, 7, 9, 8, 25,
  11, 8, 11, 9, 12, 8, 12, 5, 38, 5, 38, 5, 11, 7, 5, 6, 21, 6, 10, 53, 8, 7, 24, 10, 27, 44, 253, 253, 253, 252,
  252, 252, 13, 12, 45, 12, 45, 12, 61, 12, 45, 44, 173]);
const LENGTH_CODE = buildHuffman([2, 35, 36, 53, 38, 23]);
const DISTANCE_CODE = buildHuffman([2, 20, 53, 230, 247, 151, 248]);
const LENGTH_BASE = [3, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 40, 72, 136, 264];
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8];

/** Decompress a PKWARE Data Compression Library stream. */
export function explode(input, expectedSize) {
  let out = new Uint8Array(expectedSize || Math.max(input.length * 4, 65536));
  let outPos = 0, inPos = 0, bitBuf = 0, bitCnt = 0;
  const bits = (need) => {
    let val = bitBuf;
    while (bitCnt < need) {
      if (inPos >= input.length) throw new Error('compressed data is truncated');
      val |= input[inPos++] << bitCnt;
      bitCnt += 8;
    }
    bitBuf = val >> need;
    bitCnt -= need;
    return val & ((1 << need) - 1);
  };
  const decode = (h) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len <= 13; len++) {
      code |= bits(1) ^ 1;
      const count = h.count[len];
      if (code < first + count) return h.symbol[index + (code - first)];
      index += count; first += count; first <<= 1; code <<= 1;
    }
    throw new Error('compressed data is corrupt');
  };
  const put = (byte) => {
    if (outPos === out.length) { const n = new Uint8Array(out.length * 2); n.set(out); out = n; }
    out[outPos++] = byte;
  };
  const codedLiterals = bits(8), dict = bits(8);
  if (codedLiterals > 1 || dict < 4 || dict > 6) throw new Error('not a PKWARE compressed stream');
  for (;;) {
    if (bits(1)) {
      let sym = decode(LENGTH_CODE);
      let len = LENGTH_BASE[sym] + bits(LENGTH_EXTRA[sym]);
      if (len === 519) break;
      sym = len === 2 ? 2 : dict;
      let dist = decode(DISTANCE_CODE) << sym;
      dist += bits(sym) + 1;
      if (dist > outPos) throw new Error('compressed data is corrupt');
      while (len--) put(out[outPos - dist]);
    } else {
      put(codedLiterals ? decode(LITERAL_CODE) : bits(8));
    }
  }
  return out.subarray(0, outPos);
}

/* ------------------------------------------------------------------ InstallShield 3 archive */

/** List the files inside an InstallShield 3 ".Z" archive. */
export function listInstallShield(z) {
  if (u32(z, 0) !== 0x8C655D13) throw new Error('not an InstallShield 3 archive');
  const toc = u32(z, 41), dirCount = u16(z, 49);
  let p = toc;
  const perDir = [];
  for (let i = 0; i < dirCount; i++) {
    perDir.push(u16(z, p));
    p += u16(z, p + 2);
  }
  const files = [];
  let dataPos = 255;
  for (const n of perDir) {
    for (let i = 0; i < n; i++) {
      const size = u32(z, p + 3), packed = u32(z, p + 7), chunk = u16(z, p + 23), nameLen = z[p + 29];
      files.push({ name: ascii(z, p + 30, nameLen), offset: dataPos, packed, size });
      dataPos += packed;
      p += chunk;
    }
  }
  return files;
}

/* ------------------------------------------------------------------ ISO 9660 */

async function listIso(src) {
  const pvd = await src.read(16 * 2048, 2048);
  if (ascii(pvd, 1, 5) !== 'CD001') throw new Error(`${src.name} is not an ISO 9660 disc image`);
  const label = ascii(pvd, 40, 32).trim();
  const files = new Map();
  const walk = async (lba, size, prefix) => {
    const d = await src.read(lba * 2048, size);
    for (let i = 0; i < d.length;) {
      const len = d[i];
      if (!len) { i = (Math.floor(i / 2048) + 1) * 2048; continue; }
      const extent = u32(d, i + 2), fsize = u32(d, i + 10), flags = d[i + 25], nameLen = d[i + 32];
      const raw = ascii(d, i + 33, nameLen);
      i += len;
      if (raw === '\x00' || raw === '\x01') continue;
      const name = raw.split(';')[0].replace(/\.$/, '').toUpperCase();
      if (flags & 2) await walk(extent, fsize, prefix + name + '/');
      else files.set(prefix + name, { offset: extent * 2048, size: fsize });
    }
  };
  await walk(u32(pvd, 158), u32(pvd, 166), '');
  return { label, files };
}

/* ------------------------------------------------------------------ zip (stored / deflate) */

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('this browser cannot read compressed zip files');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function listZip(src) {
  const tailLen = Math.min(src.size, 65557);
  const tail = await src.read(src.size - tailLen, tailLen);
  let e = tail.length - 22;
  while (e >= 0 && u32(tail, e) !== 0x06054b50) e--;
  if (e < 0) throw new Error(`${src.name} is not a zip file`);
  const count = u16(tail, e + 10), cdSize = u32(tail, e + 12), cdOff = u32(tail, e + 16);
  const cd = await src.read(cdOff, cdSize);
  const entries = [];
  for (let p = 0, i = 0; i < count; i++) {
    const method = u16(cd, p + 10), packed = u32(cd, p + 20), size = u32(cd, p + 24);
    const nl = u16(cd, p + 28), xl = u16(cd, p + 30), cl = u16(cd, p + 32), local = u32(cd, p + 42);
    entries.push({ name: ascii(cd, p + 46, nl), method, packed, size, local });
    p += 46 + nl + xl + cl;
  }
  return entries.map((en) => ({
    name: en.name,
    size: en.size,
    async data() {
      const lh = await src.read(en.local, 30);
      const start = en.local + 30 + u16(lh, 26) + u16(lh, 28);
      const raw = await src.read(start, en.packed);
      if (en.method === 0) return raw;
      if (en.method === 8) return inflateRaw(raw);
      throw new Error(`unsupported zip compression in ${en.name}`);
    },
  }));
}

/* ------------------------------------------------------------------ validation */

/** A plain (Tiberian Dawn format) MIX archive has a 6 byte header that must match the file size. */
export function isPlainMix(bytes) {
  if (bytes.length < 6) return false;
  const count = u16(bytes, 0), size = u32(bytes, 2);
  return count > 0 && 6 + 12 * count + size === bytes.length;
}

/* ------------------------------------------------------------------ collection */

/**
 * @param sources array of { name, size, read(offset, length) -> Promise<Uint8Array> }
 * @param log     optional progress callback
 * @param skip    names not worth fetching (the music, when the disc is read over the network)
 * @returns Map of engine path ("CONQUER.MIX", "gdi/GENERAL.MIX", ...) to Uint8Array
 */
export async function collectGameData(sources, log = () => {}, skip = []) {
  const common = new Map();
  const discs = { gdi: new Map(), nod: new Map(), any: new Map() };

  const accept = (name, bytes, disc) => {
    const base = name.split(/[\\/]/).pop().toUpperCase();
    if (!KNOWN.has(base)) return;
    if (!isPlainMix(bytes)) { log(`Skipping ${base}: not an original-format MIX archive`); return; }
    if (DISC_SPECIFIC.includes(base)) {
      const lower = name.toLowerCase();
      const hinted = /(^|[\\/])nod[\\/]/.test(lower) ? 'nod' : /(^|[\\/])gdi[\\/]/.test(lower) ? 'gdi' : null;
      discs[hinted || disc || 'any'].set(base, bytes);
    } else if (!common.has(base)) {
      common.set(base, bytes);
    }
  };

  const takeSetup = (z, disc) => {
    for (const f of listInstallShield(z)) {
      if (!SETUP_FILES.includes(f.name.toUpperCase())) continue;
      log(`Unpacking ${f.name}`);
      accept(f.name, explode(z.subarray(f.offset, f.offset + f.packed), f.size).slice(), disc);
    }
  };

  for (const src of sources) {
    const lower = src.name.toLowerCase();
    if (/\.(iso|bin|img)$/.test(lower)) {
      const iso = await listIso(src);
      const disc = /nod/i.test(iso.label + lower) ? 'nod' : /gdi/i.test(iso.label + lower) ? 'gdi' : 'any';
      log(`Reading disc "${iso.label || src.name}"`);
      for (const name of [...DISC_COMMON, ...DISC_SPECIFIC]) {
        const f = iso.files.get(name);
        if (!f || skip.includes(name)) continue;
        if (common.has(name)) continue;
        log(`Copying ${name}`);
        accept(name, await src.read(f.offset, f.size), disc);
      }
      const setup = iso.files.get('INSTALL/SETUP.Z');
      if (setup && !common.has('TRANSIT.MIX')) takeSetup(await src.read(setup.offset, setup.size), disc);
    } else if (lower.endsWith('.z')) {
      takeSetup(await src.read(0, src.size), null);
    } else if (lower.endsWith('.zip')) {
      for (const en of await listZip(src)) {
        const base = en.name.split('/').pop().toUpperCase();
        if (base === 'SETUP.Z') takeSetup(await en.data(), null);
        else if (KNOWN.has(base)) accept(en.name, await en.data(), null);
      }
    } else if (lower.endsWith('.mix')) {
      accept(src.path || src.name, await src.read(0, src.size), null);
    }
  }

  // Lay the files out. With a single disc its faction specific files go to the root, which the
  // engine accepts for either campaign. With both discs each gets its own folder.
  const out = new Map(common);
  const have = ['gdi', 'nod', 'any'].filter((d) => discs[d].has('GENERAL.MIX'));
  if (have.includes('gdi') && have.includes('nod')) {
    for (const d of ['gdi', 'nod']) for (const [n, b] of discs[d]) out.set(`${d}/${n}`, b);
  } else if (have.length) {
    for (const [n, b] of discs[have[0]]) out.set(n, b);
  }
  return out;
}

export function missingFiles(files) {
  const names = new Set([...files.keys()].map((k) => k.split('/').pop()));
  return REQUIRED.filter((r) => !names.has(r));
}
