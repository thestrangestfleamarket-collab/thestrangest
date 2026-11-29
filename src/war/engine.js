// WAR TABLE: the game itself, the 1995 engine built to WebAssembly and run with no screen; this file starts missions, steps the game and reads its state out as plain objects (no drawing; the same in a browser and in Node)

export const LAYER = { GROUND: 0, AIR: 1, TOP: 2 };
export const TYPE = { UNKNOWN: 0, INFANTRY: 1, UNIT: 2, AIRCRAFT: 3, BUILDING: 4, TERRAIN: 5, ANIM: 6, BULLET: 7, OVERLAY: 8, SMUDGE: 9, OBJECT: 10, SPECIAL: 11 };
export const INPUT = { MOVE: 1, LEFT: 2, RIGHT_DOWN: 3, RIGHT: 4, AREA: 5, AREA_ADD: 6, SELL_AT: 7, SELECT_AT: 8, COMMAND_AT: 9, KEYS: 10 };
export const SIDEBAR = { START: 0, HOLD: 1, CANCEL: 2, START_PLACEMENT: 3, PLACE: 4, CANCEL_PLACE: 5, REPAIR: 6 };
export const STRUCTURE = { REPAIR_START: 1, REPAIR: 2, SELL_START: 3, SELL: 4, CANCEL: 5 };
export const UNIT = { SCATTER: 1, NEXT: 2, PREVIOUS: 3, GUARD: 4, STOP: 5 };
// Bits of an object's `flags`, as the engine's shape drawer takes them.
export const DRAW = { FLIP_X: 1, FLIP_Y: 2, CENTER: 0x20, FADING: 0x100, PREDATOR: 0x200, GHOST: 0x1000, SHADOW: 0x2000 };
export const CELL = 24;

const STATE = { MAP: 1, DYNAMIC: 2, LAYERS: 3, SIDEBAR: 4, PLACEMENT: 5, SHROUD: 6, PLAYER: 8 };

export class Engine {
  /**
   * @param factory the Emscripten module factory (TDEngine)
   * @param files   Map of "CONQUER.MIX" style paths to Uint8Array
   * @param options passed to the factory (locateFile, ...)
   */
  static async create(factory, files, options = {}) {
    const log = [];
    const module = await factory({ print: (t) => log.push(t), printErr: (t) => log.push(t), ...options });
    const { FS } = module;
    FS.mkdirTree('/game');
    for (const [path, bytes] of files) {
      const full = `/game/${path}`;
      FS.mkdirTree(full.slice(0, full.lastIndexOf('/')));
      FS.writeFile(full, bytes);
    }
    FS.mkdirTree('/save');
    FS.chdir('/game');
    const engine = new Engine(module, log);
    module._td_init(engine.cstr('-CD/game'));
    return engine;
  }

  constructor(module, log) {
    this.m = module;
    this.log = log;
    this.L = {};
    for (const line of module.UTF8ToString(module._td_layout()).split('\n')) {
      const [k, v] = line.split('=');
      if (k) this.L[k] = +v;
    }
    this.scratch = module._malloc(64);
    this.strings = new Map();
    this.shapes = new Map();
    this.remaps = new Map();
    this.running = false;
  }

  get view() {
    // Memory can grow, which replaces the buffer; never keep this across calls into the engine.
    const b = this.m.HEAPU8.buffer;
    if (!this._dv || this._dv.buffer !== b) this._dv = new DataView(b);
    return this._dv;
  }

  cstr(s) {
    let p = this.strings.get(s);
    if (!p) {
      const n = this.m.lengthBytesUTF8(s) + 1;
      p = this.m._malloc(n);
      this.m.stringToUTF8(s, p, n);
      if (this.strings.size < 4096) this.strings.set(s, p);
    }
    return p;
  }

  text(p, max = 64) {
    const u8 = this.m.HEAPU8;
    let s = '';
    for (let i = 0; i < max && u8[p + i]; i++) s += String.fromCharCode(u8[p + i]);
    return s;
  }

  /* ---------------------------------------------------------------- running */

  /** faction: 'GDI' | 'NOD'. direction: 0 east, 1 west. variation: 0..3 (A..D), 4 = pick. */
  start({ scenario = 1, faction = 'GDI', variation = 0, direction = 0, difficulty = 1, buildLevel } = {}) {
    this.shapes.clear();
    this.remaps.clear();
    const ok = this.m._td_start(scenario, variation, direction, buildLevel ?? Math.max(1, scenario), this.cstr(faction), this.cstr('/game'), difficulty);
    this.running = !!ok;
    this.events();
    return this.running;
  }

  /** One game tick (the game runs 15 a second at normal speed). False when the mission is over. */
  step() {
    if (!this.running) return false;
    this.running = !!this.m._td_advance();
    return this.running;
  }

  /** Events since the last call: [{kind, name, a, b, c, d}] */
  events() {
    const raw = this.m.UTF8ToString(this.m._td_events());
    if (!raw) return [];
    return raw.split('\n').filter(Boolean).map((line) => {
      const [kind, name, a, b, c, d] = line.split('\t');
      return { kind, name, a: +a, b: +b, c: +c, d: +d };
    });
  }

  save(slot) { return !!this.m._td_save_load(1, this.cstr(`/save/${slot}`)); }
  load(slot) {
    this.shapes.clear();
    this.remaps.clear();
    this.running = !!this.m._td_save_load(0, this.cstr(`/save/${slot}`));
    return this.running;
  }

  /* ---------------------------------------------------------------- reading */

  /** Size and place of the map. Pixel positions everywhere are relative to its top left cell. */
  map() {
    const p = this.m._td_state(STATE.MAP);
    if (!p) return null;
    const v = this.view, L = this.L, i = (k) => v.getInt32(p + L[`CNCMapDataStruct.${k}`], true);
    return {
      x: i('OriginalMapCellX'), y: i('OriginalMapCellY'), w: i('OriginalMapCellWidth'), h: i('OriginalMapCellHeight'),
      theater: i('Theater'), name: this.text(p + L['CNCMapDataStruct.ScenarioName'], 32),
    };
  }

  palette() {
    const p = this.m._td_palette();
    const out = new Uint8Array(768), u8 = this.m.HEAPU8;
    for (let i = 0; i < 768; i++) { const c = u8[p + i] & 63; out[i] = (c << 2) | (c >> 4); }
    return out;
  }

  /** The bare ground of the whole map as palette indices. */
  ground() {
    const p = this.m._td_ground(this.scratch);
    const v = this.view, w = v.getInt32(this.scratch, true), h = v.getInt32(this.scratch + 4, true);
    if (!p) return null;
    return { w, h, pixels: this.m.HEAPU8.slice(p, p + w * h) };
  }

  /** What each cell of the map is: 0 clear, 1 road, 2 water, 3 rock, 4 wall, 5 tiberium, 6 beach. */
  land() {
    const p = this.m._td_land(this.scratch), v = this.view, w = v.getInt32(this.scratch, true), h = v.getInt32(this.scratch + 4, true);
    return { w, h, cells: this.m.HEAPU8.slice(p, p + w * h) };
  }

  /** One frame of a sprite as palette indices, or null. Cached. */
  shape(asset, frame, theater = false) {
    const key = `${asset}|${frame}|${theater ? 1 : 0}`;
    let s = this.shapes.get(key);
    if (s !== undefined) return s;
    const p = this.m._td_shape(this.cstr(asset), frame, theater ? 1 : 0, this.scratch);
    if (p) {
      const v = this.view, w = v.getInt32(this.scratch, true), h = v.getInt32(this.scratch + 4, true);
      s = { w, h, frames: v.getInt32(this.scratch + 8, true), pixels: this.m.HEAPU8.slice(p, p + w * h) };
    } else s = null;
    this.shapes.set(key, s);
    return s;
  }

  /** A house's 256 entry colour table (identity when it has none). */
  remap(house) {
    let t = this.remaps.get(house);
    if (t) return t;
    const p = house >= 0 ? this.m._td_remap(house) : 0;
    t = new Uint8Array(256);
    if (p) t.set(this.m.HEAPU8.subarray(p, p + 256));
    else for (let i = 0; i < 256; i++) t[i] = i;
    this.remaps.set(house, t);
    return t;
  }

  /** Every drawn thing this tick, in the engine's back to front order. */
  objects() {
    const p = this.m._td_state(STATE.LAYERS);
    if (!p) return [];
    const v = this.view, L = this.L, u8 = this.m.HEAPU8;
    const n = v.getInt32(p, true), size = L.CNCObjectStruct, base = p + L['CNCObjectListStruct.Objects'];
    const O = (k) => L[`CNCObjectStruct.${k}`];
    const oType = O('Type'), oId = O('ID'), oX = O('PositionX'), oY = O('PositionY'), oW = O('Width'), oH = O('Height');
    const oAlt = O('Altitude'), oSort = O('SortOrder'), oFlags = O('DrawFlags'), oMax = O('MaxStrength'), oStr = O('Strength');
    const oShape = O('ShapeIndex'), oCx = O('CellX'), oCy = O('CellY'), oOwner = O('Owner'), oSub = O('SubObject');
    const oSel = O('IsSelectedMask'), oTheater = O('IsTheaterSpecific'), oCloak = O('Cloak'), oSelectable = O('IsSelectable');
    const oDimX = O('DimensionX'), oDimY = O('DimensionY'), oBaseId = O('BaseObjectID'), oBaseType = O('BaseObjectType');
    const oPips = O('Pips'), oNumPips = O('NumPips'), oMaxPips = O('MaxPips'), oLines = O('Lines'), oNumLines = O('NumLines');
    const oScale = O('Scale'), oFlash = O('FlashingFlags'), oRepair = O('IsRepairing'), oOcc = O('OccupyList'), oOccN = O('OccupyListLength');
    const oType2 = O('TypeName'), oAsset = O('AssetName'), oGroup = O('ControlGroup'), oPrimary = O('IsPrimaryFactory');
    const lineSize = L.CNCObjectLineStruct;
    const out = new Array(n);
    for (let k = 0; k < n; k++) {
      const o = base + k * size;
      const obj = {
        name: this.text(o + oType2, 16), asset: this.text(o + oAsset, 16),
        type: v.getInt32(o + oType, true), id: v.getInt32(o + oId, true),
        baseId: v.getInt32(o + oBaseId, true), baseType: v.getInt32(o + oBaseType, true),
        x: v.getInt32(o + oX, true), y: v.getInt32(o + oY, true), w: v.getInt32(o + oW, true), h: v.getInt32(o + oH, true),
        altitude: v.getInt32(o + oAlt, true), sort: v.getInt32(o + oSort, true), scale: v.getInt32(o + oScale, true),
        flags: v.getInt32(o + oFlags, true), strength: v.getInt16(o + oStr, true), maxStrength: v.getInt16(o + oMax, true),
        frame: v.getUint16(o + oShape, true), cellX: v.getUint16(o + oCx, true), cellY: v.getUint16(o + oCy, true),
        dimX: u8[o + oDimX], dimY: u8[o + oDimY],
        owner: v.getInt8(o + oOwner), sub: v.getInt8(o + oSub), selectable: !!u8[o + oSelectable],
        selected: v.getUint32(o + oSel, true) !== 0, theater: !!u8[o + oTheater], cloak: u8[o + oCloak],
        flash: v.getUint32(o + oFlash, true), repairing: !!u8[o + oRepair], group: u8[o + oGroup], primary: !!u8[o + oPrimary],
        pips: null, maxPips: v.getInt32(o + oMaxPips, true), lines: null, occupy: null,
      };
      const np = v.getInt32(o + oNumPips, true);
      if (np > 0) { obj.pips = []; for (let j = 0; j < np; j++) obj.pips.push(v.getInt32(o + oPips + j * 4, true)); }
      const nl = v.getInt32(o + oNumLines, true);
      if (nl > 0) {
        obj.lines = [];
        for (let j = 0; j < nl; j++) {
          const q = o + oLines + j * lineSize;
          obj.lines.push({ x: v.getInt32(q, true), y: v.getInt32(q + 4, true), x1: v.getInt32(q + 8, true), y1: v.getInt32(q + 12, true), frame: v.getInt32(q + 16, true), color: u8[q + 20] });
        }
      }
      const no = v.getInt32(o + oOccN, true);
      if (no > 0) { obj.occupy = []; for (let j = 0; j < no; j++) obj.occupy.push(v.getInt16(o + oOcc + j * 2, true)); }
      out[k] = obj;
    }
    // which way each faces and what it is doing, for drawing bodies
    const q = this.m._td_poses(), w = this.view;
    for (let k = 0; k < n; k++) { const o = out[k], a = q + k * 16; o.facing = w.getInt32(a, true); o.turret = w.getInt32(a + 4, true); o.doing = w.getInt32(a + 8, true); o.moving = w.getInt32(a + 12, true) === 1; }
    return out;
  }

  /** Things lying on the ground that change: tiberium, walls, craters, crates. */
  dynamic() {
    const p = this.m._td_state(STATE.DYNAMIC);
    if (!p) return [];
    const v = this.view, L = this.L, u8 = this.m.HEAPU8;
    const n = v.getInt32(p + L['CNCDynamicMapStruct.Count'], true), size = L.CNCDynamicMapEntryStruct, base = p + L['CNCDynamicMapStruct.Entries'];
    const D = (k) => L[`CNCDynamicMapEntryStruct.${k}`];
    const out = new Array(n);
    for (let k = 0; k < n; k++) {
      const o = base + k * size;
      out[k] = {
        asset: this.text(o + D('AssetName'), 16), x: v.getInt32(o + D('PositionX'), true), y: v.getInt32(o + D('PositionY'), true),
        w: v.getInt32(o + D('Width'), true), h: v.getInt32(o + D('Height'), true), type: v.getInt16(o + D('Type'), true),
        owner: v.getInt8(o + D('Owner')), flags: v.getInt32(o + D('DrawFlags'), true), cellX: u8[o + D('CellX')], cellY: u8[o + D('CellY')],
        frame: u8[o + D('ShapeIndex')], smudge: !!u8[o + D('IsSmudge')], overlay: !!u8[o + D('IsOverlay')], resource: !!u8[o + D('IsResource')],
        theater: !!u8[o + D('IsTheaterShape')], flag: !!u8[o + D('IsFlag')],
      };
    }
    return out;
  }

  /**
   * What the player has seen, a byte a cell over the map plus a one cell border all round
   * ((w+2) x (h+2), clipped at the edge of the world): 0 never seen, 1 seen.
   */
  shroud() {
    const p = this.m._td_state(STATE.SHROUD);
    if (!p) return null;
    const v = this.view, L = this.L, u8 = this.m.HEAPU8;
    const n = v.getInt32(p, true), size = L.CNCShroudEntryStruct, base = p + L['CNCShroudStruct.Entries'];
    const out = new Uint8Array(n), oMapped = L['CNCShroudEntryStruct.IsMapped'], oVis = L['CNCShroudEntryStruct.IsVisible'];
    for (let k = 0; k < n; k++) out[k] = u8[base + k * size + oMapped] ? (u8[base + k * size + oVis] ? 2 : 1) : 0;
    return out;
  }

  sidebar() {
    const p = this.m._td_state(STATE.SIDEBAR);
    if (!p) return null;
    const v = this.view, L = this.L, u8 = this.m.HEAPU8;
    const S = (k) => L[`CNCSidebarStruct.${k}`], E = (k) => L[`CNCSidebarEntryStruct.${k}`];
    const counts = [v.getInt32(p + S('EntryCount'), true), v.getInt32(p + S('EntryCount') + 4, true)];
    const out = {
      credits: v.getInt32(p + S('CreditsCounter'), true), tiberium: v.getInt32(p + S('Tiberium'), true), maxTiberium: v.getInt32(p + S('MaxTiberium'), true),
      power: v.getInt32(p + S('PowerProduced'), true), drain: v.getInt32(p + S('PowerDrained'), true), timer: v.getInt32(p + S('MissionTimer'), true),
      canRepair: !!u8[p + S('RepairBtnEnabled')], canSell: !!u8[p + S('SellBtnEnabled')], radar: !!u8[p + S('RadarMapActive')],
      columns: [[], []],
    };
    let o = p + S('Entries');
    for (let col = 0; col < 2; col++) {
      for (let k = 0; k < counts[col]; k++, o += L.CNCSidebarEntryStruct) {
        const entry = {
          asset: this.text(o + E('AssetName'), 16), buildType: v.getInt32(o + E('BuildableType'), true), buildId: v.getInt32(o + E('BuildableID'), true),
          type: v.getInt32(o + E('Type'), true), superweapon: v.getInt32(o + E('SuperWeaponType'), true), cost: v.getInt32(o + E('Cost'), true),
          power: v.getInt32(o + E('PowerProvided'), true), progress: v.getFloat32(o + E('Progress'), true),
          completed: !!u8[o + E('Completed')], constructing: !!u8[o + E('Constructing')], onHold: !!u8[o + E('ConstructionOnHold')], busy: !!u8[o + E('Busy')],
          footprint: [],
        };
        const n = v.getInt32(o + E('PlacementListLength'), true);
        for (let j = 0; j < n; j++) entry.footprint.push(v.getInt16(o + E('PlacementList') + j * 2, true));
        out.columns[col].push(entry);
      }
    }
    return out;
  }

  /** While placing a building: per cell (same grid as shroud) bit 1 = clear, bit 2 = near enough to the base. */
  placement() {
    const p = this.m._td_state(STATE.PLACEMENT);
    if (!p) return null;
    const v = this.view, L = this.L, u8 = this.m.HEAPU8;
    const n = v.getInt32(p, true), base = p + L['CNCPlacementInfoStruct.CellInfo'], size = L.CNCPlacementCellInfoStruct;
    const out = new Uint8Array(n);
    for (let k = 0; k < n; k++) out[k] = (u8[base + k * size + 1] ? 1 : 0) | (u8[base + k * size] ? 2 : 0);
    return out;
  }

  /** A sound as 16 bit samples: {rate, samples} or null. */
  sound(file) {
    const p = this.m._td_sound(this.cstr(file), this.scratch);
    const v = this.view, n = v.getInt32(this.scratch, true), rate = v.getInt32(this.scratch + 4, true);
    if (!p || !n) return null;
    return { rate, samples: new Int16Array(this.m.HEAPU8.buffer.slice(p, p + n * 2)) };
  }

  briefing() { return this.m.UTF8ToString(this.m._td_briefing()).replace(/@/g, '\n').trim(); }

  /** A whole file out of the archives, or null. */
  file(name) {
    const p = this.m._td_file(this.cstr(name), this.scratch);
    const n = this.view.getInt32(this.scratch, true);
    return p && n ? this.m.HEAPU8.slice(p, p + n) : null;
  }

  /* ---------------------------------------------------------------- orders (positions in map pixels) */

  input(kind, x1 = 0, y1 = 0, x2 = 0, y2 = 0, keys = 0) { this.m._td_input(kind, keys, x1 | 0, y1 | 0, x2 | 0, y2 | 0); }
  sidebarRequest(kind, entry, cellX = 0, cellY = 0) { this.m._td_sidebar(kind, entry.buildType, entry.buildId, cellX, cellY); }
  structure(kind, id = 0) { this.m._td_structure(kind, id); }
  /** cellX, cellY: map cells from the map's own top left. */
  place(entry, cellX, cellY) { this.m._td_sidebar(SIDEBAR.PLACE, entry.buildType, entry.buildId, cellX + 1, cellY + 1); }
  unit(kind) { this.m._td_unit(kind); }
  superweapon(entry, x, y) { this.m._td_superweapon(entry.buildType, entry.buildId, x | 0, y | 0); }
}
