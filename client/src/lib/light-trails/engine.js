import {
  COMPOSITE_FRAG,
  DIRT_FRAG,
  DOWN_FRAG,
  FULLSCREEN_VERT,
  HDOWN_FRAG,
  HISTORY,
  HUP_FRAG,
  ROWS,
  SIM_HZ,
  STRIP_VERTICES,
  STROKE_FRAG,
  STROKE_VERT,
  UP_FRAG,
  ZERO_FRAG,
} from "./shaders";

export const TRAIL_PATHS = ["ribbon", "flow", "scribble", "spiro", "knot", "vortex", "burst", "aurora", "warp", "traffic"];
export const COLOR_MODES = ["stroke", "tail", "cycle"];
export const MIN_COLOURS = 1;
export const MAX_COLOURS = 5;
export const MAX_STROKES = 120;
export const TAIL_MAX = 4;

const MAX_CANVAS_PIXELS = 4_200_000;
export const MAX_SCENE_PIXELS = 2_600_000;
export const MIN_ADAPT = 0.5;
export const LOOK_OUT_S = 0.25;
export const LOOK_IN_S = 0.35;
const PREROLL_SLICE_MS = 6;
const LOOK_KEYS = 3;
const TAU_KNOB = 0.12;
const SIM_DT = 1 / SIM_HZ;
const MAX_STEPS = 12;
const BLOOM_LEVELS = 6;
const BLOOM_UP_WEIGHT = 0.8;
const STREAK_LEVELS = 5;
const DIRT_SIZE = 256;
const COLOR_INDEX = { stroke: 0, tail: 1, cycle: 2 };

const BUDGET_WINDOW = 45;
const BUDGET_SLOW_GAP_MS = 19;
const BUDGET_CALM_WINDOWS = 10;

class FrameBudget {
  constructor(floor) {
    this.scale = 1;
    this.gaps = new Float32Array(BUDGET_WINDOW);
    this.count = 0;
    this.skip = 30;
    this.ceiling = 1;
    this.calm = 0;
    this.floor = floor;
  }

  sample(gapMs) {
    if (!(gapMs > 0 && gapMs < 1000)) return false;
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.gaps[this.count++] = gapMs;
    if (this.count < BUDGET_WINDOW) return false;
    this.count = 0;
    let slow = 0;
    let sum = 0;
    for (let i = 0; i < BUDGET_WINDOW; i++) {
      const gap = this.gaps[i];
      sum += gap;
      if (gap > BUDGET_SLOW_GAP_MS) slow++;
    }
    const mean = sum / BUDGET_WINDOW;
    let next = this.scale;
    if (slow > BUDGET_WINDOW / 10) {
      this.ceiling = this.scale;
      next = this.scale * Math.max(0.7, Math.min(0.9, Math.sqrt(14 / mean)));
      this.calm = 0;
    } else if (slow <= 1 && this.scale < this.ceiling && ++this.calm >= BUDGET_CALM_WINDOWS) {
      next = Math.min(this.ceiling * 0.95, this.scale * 1.08);
      this.calm = 0;
    }
    next = Math.round(Math.min(1, Math.max(this.floor, next)) * 40) / 40;
    if (next === this.scale) return false;
    this.scale = next;
    this.skip = 10;
    return true;
  }

  reset() {
    this.count = 0;
    this.skip = 30;
    this.calm = 0;
    this.ceiling = 1;
  }
}

const ELASTICA_N = 256;
const ELASTICA_X = new Float32Array(ELASTICA_N);
const ELASTICA_Y = new Float32Array(ELASTICA_N);
{
  const psi0 = 2.404825557695773;
  const sub = 32;
  const dt = (Math.PI * 2) / ELASTICA_N / sub;
  let x = 0;
  let y = 0;
  for (let k = 0; k < ELASTICA_N; k++) {
    ELASTICA_X[k] = y;
    ELASTICA_Y[k] = -x;
    for (let q = 0; q < sub; q++) {
      const ps = psi0 * Math.sin((k * sub + q + 0.5) * dt);
      x += Math.cos(ps) * dt;
      y += Math.sin(ps) * dt;
    }
  }
  let max = 0;
  for (let k = 0; k < ELASTICA_N; k++) max = Math.max(max, ELASTICA_X[k]);
  const c = max / 2;
  for (let k = 0; k < ELASTICA_N; k++) {
    ELASTICA_X[k] = (ELASTICA_X[k] - c) / c;
    ELASTICA_Y[k] = ELASTICA_Y[k] / c;
  }
}

const catmull = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

const SCALARS = [
  "count", "speed", "length", "width", "glow", "bloom", "intensity", "persistence", "turbulence", "curvature",
  "spread", "direction", "drift", "depth", "variance", "fade", "taper", "head", "breathe", "nib", "dispersion", "streak",
  "dirt", "grain", "vignette", "calm",
];
const CROSS_KEYS = ["vignette", "grain"];

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

const writeHex = (hex, out, at) => {
  const n = parseInt(/^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "ffffff", 16);
  out[at] = (((n >> 16) & 255) / 255) ** 2.2;
  out[at + 1] = (((n >> 8) & 255) / 255) ** 2.2;
  out[at + 2] = ((n & 255) / 255) ** 2.2;
};

const newLive = () => {
  const l = { palette: new Float32Array(MAX_COLOURS * 3), ground: new Float32Array(3), ground2: new Float32Array(3) };
  for (const k of SCALARS) l[k] = 0;
  return l;
};

const fin = (v, fallback) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

const writeTarget = (s, out) => {
  for (const k of SCALARS) out[k] = fin(s[k], 0);
  out.count = Math.min(MAX_STROKES, Math.max(1, out.count));
  out.direction = out.direction * DEG;
  const n = Math.max(MIN_COLOURS, Math.min(MAX_COLOURS, s.colors.length));
  for (let i = 0; i < MAX_COLOURS; i++) writeHex(s.colors[i % n] ?? "#ffffff", out.palette, i * 3);
  writeHex(s.background, out.ground, 0);
  writeHex(s.background2 ?? s.background, out.ground2, 0);
};

const copyLive = (from, to) => {
  for (const k of SCALARS) to[k] = from[k];
  to.palette.set(from.palette);
  to.ground.set(from.ground);
  to.ground2.set(from.ground2);
};

const wrapDelta = (from, to) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const hash4 = (a, b, c, d) => {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ Math.imul(c | 0, 0xc2b2ae3d) ^ Math.imul(d | 0, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

export const createTrails = (surface, canvas, initial, options = {}) => {
  const ctx = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
  if (!ctx) return "no-webgl2";
  const gl = ctx;

  const reduced = Boolean(options.reducedMotion);
  let settings = initial;
  let shown = initial;
  const target = newLive();
  writeTarget(initial, target);
  const live = newLive();
  copyLive(target, live);
  let path = initial.path;
  let seed = Math.round(initial.seed);

  let stroke = null;
  let zero = null;
  let down = null;
  let up = null;
  let hdown = null;
  let hup = null;
  let dirtProg = null;
  let composite = null;
  let vao = null;
  let histTex = null;
  let scene = null;
  let dirt = null;
  const pyramid = new Array(BLOOM_LEVELS).fill(null);
  const streaks = new Array(STREAK_LEVELS).fill(null);
  let floatTargets = false;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error("[light-trails]", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const link = (vert, frag) => {
    const vs = compile(gl.VERTEX_SHADER, vert);
    const fs = compile(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return null;
    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error("[light-trails]", gl.getProgramInfoLog(program));
      return null;
    }
    return { program, loc: new Map() };
  };

  const u = (p, name) => {
    let l = p.loc.get(name);
    if (l === undefined) {
      l = gl.getUniformLocation(p.program, name);
      p.loc.set(name, l);
    }
    return l;
  };

  const makeTarget = (w, h, hdr = true) => {
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (hdr && floatTargets) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      return null;
    }
    return { tex, fbo, w, h };
  };

  const dropTarget = (t) => {
    if (!t || gl.isContextLost()) return;
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fbo);
  };

  const dropTargets = () => {
    dropTarget(scene);
    scene = null;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      dropTarget(pyramid[i]);
      pyramid[i] = null;
    }
    for (let i = 0; i < STREAK_LEVELS; i++) {
      dropTarget(streaks[i]);
      streaks[i] = null;
    }
  };

  const hist = new Float32Array(HISTORY * ROWS * 4);
  const column = new Float32Array(ROWS * 4);
  const strokeData = new Float32Array(ROWS * 4);
  let headCol = 0;
  let simAcc = 0;
  let flowClock = 0;
  let bundleClock = 0;
  let active = 0;
  const clockT = new Float32Array(ROWS);
  const age = new Float32Array(ROWS);
  const life = new Float32Array(ROWS);
  const deadFor = new Float32Array(ROWS);
  const spawns = new Uint32Array(ROWS);
  const cyc = new Float64Array(ROWS);
  const slot = new Float32Array(ROWS);
  const depthZ = new Float32Array(ROWS);
  const bx = new Float32Array(ROWS);
  const by = new Float32Array(ROWS);
  const hd = new Float32Array(ROWS);
  const px = new Float32Array(ROWS);
  const py = new Float32Array(ROWS);
  const pe = new Float32Array(ROWS);
  const pw = new Float32Array(ROWS);
  const WAVES = 6;
  const waveDX = new Float32Array(WAVES);
  const waveDY = new Float32Array(WAVES);
  const waveF = new Float32Array(WAVES);
  const waveW = new Float32Array(WAVES);
  const wavePh = new Float32Array(WAVES);
  let rx = 0;
  let ry = 0;
  let re = 1;
  let rw = 1;
  let rz = -1;

  let aspectNow = 1;
  const rnd = (i, k, n = 0) => hash4(seed, i, k, n);
  const paletteSpan = () => Math.max(MIN_COLOURS, Math.min(MAX_COLOURS, shown.colors.length)) - 1;

  const project = (x, y, z) => {
    const persp = 3 / (3 + z);
    rx = x * persp;
    ry = y * persp;
    rw = persp * persp;
    re = Math.min(1.3, 0.35 + 0.65 * persp * persp);
    rz = Math.min(1, Math.max(0, (persp - 0.78) / 0.5));
  };

  const turn = (x, y) => {
    const cs = Math.cos(live.direction);
    const sn = Math.sin(live.direction);
    rx = cs * x - sn * y;
    ry = sn * x + cs * y;
  };

  const elastica = (t) => {
    const f = ((((t / TAU) % 1) + 1) % 1) * ELASTICA_N;
    const k = Math.floor(f);
    const uVal = f - k;
    const a = (k + ELASTICA_N - 1) % ELASTICA_N;
    const b = k % ELASTICA_N;
    const c = (k + 1) % ELASTICA_N;
    const d = (k + 2) % ELASTICA_N;
    rx = catmull(ELASTICA_X[a], ELASTICA_X[b], ELASTICA_X[c], ELASTICA_X[d], uVal);
    ry = catmull(ELASTICA_Y[a], ELASTICA_Y[b], ELASTICA_Y[c], ELASTICA_Y[d], uVal);
  };

  const vortexRim = () => Math.max(0.3, live.spread) * 1.05;

  const flowVel = (x, y) => {
    const base = 0.9 + 2.4 * live.curvature;
    let vx = 0;
    let vy = 0;
    for (let k = 0; k < WAVES; k++) {
      const wgt = k < 2 ? 1 : live.turbulence * 1.25 * Math.pow(0.78, k - 2);
      if (wgt <= 0) continue;
      const f = waveF[k] * base;
      const c = Math.cos(f * (waveDX[k] * x + waveDY[k] * y) + waveW[k] * flowClock + wavePh[k]) * wgt;
      vx += c * waveDY[k];
      vy -= c * waveDX[k];
    }
    const drift = 0.06 + 0.9 * live.drift;
    rx = vx * 0.75 + Math.cos(live.direction) * drift;
    ry = vy * 0.75 + Math.sin(live.direction) * drift;
  };

  const spawn = (i) => {
    spawns[i]++;
    age[i] = 0;
    deadFor[i] = -1;
    cyc[i] = Number.NaN;
    const A = aspectNow;
    if (path === "flow") {
      const sp = Math.min(1, live.spread);
      bx[i] = (rnd(i, 30, spawns[i]) * 2 - 1) * A * 0.95 * sp;
      by[i] = (rnd(i, 31, spawns[i]) * 2 - 1) * 0.95 * sp;
      life[i] = 6 + 8 * rnd(i, 32, spawns[i]);
      const reach = Math.min(2 * A, (0.06 + 0.9 * live.drift) * Math.max(0.1, live.speed) * life[i]) * rnd(i, 34, spawns[i]);
      bx[i] = Math.max(-A - 0.25, Math.min(A + 0.25, bx[i] - Math.cos(live.direction) * reach));
      by[i] = Math.max(-1.25, Math.min(1.25, by[i] - Math.sin(live.direction) * reach));
      flowVel(bx[i], by[i]);
      hd[i] = Math.atan2(ry, rx);
      slot[i] = Math.floor(rnd(i, 16, spawns[i]) * 1000);
      return;
    }
    life[i] = 1e9;
    slot[i] = Math.floor(rnd(i, 16) * 1000);
    if (path === "scribble") {
      const sp = Math.max(0.2, live.spread);
      bx[i] = (rnd(i, 1) * 2 - 1) * A * 0.4 * sp;
      by[i] = (rnd(i, 2) * 2 - 1) * 0.4 * sp;
      hd[i] = rnd(i, 3) * TAU;
    } else if (path === "vortex") {
      const first = spawns[i] === 1;
      bx[i] = vortexRim() * (first ? 0.15 + 0.85 * Math.sqrt(rnd(i, 35)) : 0.85 + 0.15 * rnd(i, 35, spawns[i]));
      by[i] = rnd(i, 36, spawns[i]) * TAU;
      slot[i] = Math.floor(rnd(i, 16, spawns[i]) * 1000);
    }
  };

  const seedWaves = () => {
    for (let k = 0; k < WAVES; k++) {
      const a = rnd(900 + k, 1) * TAU;
      waveDX[k] = Math.cos(a);
      waveDY[k] = Math.sin(a);
      waveF[k] = [1, 1.63, 2.71, 4.1, 5.9, 8.3][k] * (0.85 + 0.3 * rnd(900 + k, 2));
      waveW[k] = (0.25 + 0.45 * rnd(900 + k, 3)) * (rnd(900 + k, 4) < 0.5 ? -1 : 1);
      wavePh[k] = rnd(900 + k, 5) * TAU;
    }
  };

  const bundles = (n, perBundle, most) => {
    const groups = Math.max(1, Math.min(most, Math.round(n / perBundle)));
    return { groups, size: Math.ceil(n / groups) };
  };

  const spine = (g, ph, A, sp, turb) => {
    const ax = Math.min(A, 1.9) * 0.74 * sp;
    const az = 0.25 + 0.55 * live.depth;
    const z = az * Math.cos(ph + rnd(600 + g, 3) * TAU);
    elastica(ph);
    const y = ry * ax * 1.15 + turb * 0.06 * sp * Math.sin(3 * ph + 1.3);
    turn(rx * ax, y);
    const persp = 3 / (3 + 0.35 * z);
    rx *= persp;
    ry *= persp;
    rz = z;
  };

  const rail = (i, s) => {
    const A = aspectNow;
    const sp = Math.max(0.05, live.spread);
    const curv = live.curvature;
    const turb = live.turbulence;
    const n = Math.max(1, Math.ceil(live.count));
    re = 1;
    rw = 1;
    rz = -1;
    if (path === "ribbon") {
      const { groups, size } = bundles(n, 22, 3);
      const g = Math.min(groups - 1, Math.floor(i / size));
      const j = i - g * size;
      const m = Math.min(size, n - g * size);
      const uVal = m > 1 ? (j / (m - 1)) * 2 - 1 : 0;
      const ph = bundleClock * 0.7 + (g / groups) * TAU + rnd(600 + g, 1) * 0.6;
      const h = 0.012;
      spine(g, ph - h, A, sp, turb);
      const ax0 = rx;
      const ay0 = ry;
      spine(g, ph + h, A, sp, turb);
      const ax2 = rx;
      const ay2 = ry;
      spine(g, ph, A, sp, turb);
      const sx = rx;
      const sy = ry;
      const sz = rz;
      const e1x = sx - ax0;
      const e1y = sy - ay0;
      const e2x = ax2 - sx;
      const e2y = ay2 - sy;
      const tx = ax2 - ax0;
      const ty = ay2 - ay0;
      const tl = Math.hypot(tx, ty) || 1e-9;
      const kappa = (2 * (e1x * e2y - e1y * e2x)) / (Math.hypot(e1x, e1y) * Math.hypot(e2x, e2y) * tl + 1e-12);
      const th = ph * (0.5 + 2.5 * curv) + g * 1.7 + bundleClock * 0.13;
      const W = Math.min(0.07 + 0.11 * sp, 0.15 * Math.min(A, 1.9) * 0.74 * sp) * uVal;
      let d = W * Math.cos(th);
      d /= Math.sqrt(1 + ((d * kappa) / 0.5) ** 2);
      const nx = -ty / tl;
      const ny = tx / tl;
      const persp = 3 / (3 + sz + W * Math.sin(th) * 0.8);
      rx = sx + nx * d;
      ry = sy + ny * d;
      rw = persp * persp;
      re = Math.min(1.3, 0.35 + 0.65 * persp * persp);
      rz = Math.min(1, Math.max(0, (persp - 0.78) / 0.5));
      slot[i] = ((uVal + 1) / 2) * paletteSpan() + g * 0.5;
      return;
    }
    if (path === "knot") {
      const PQ = [[2, 3], [2, 5], [3, 4], [3, 5], [2, 7], [3, 7]];
      const [p, q] = PQ[Math.min(PQ.length - 1, Math.round(curv * (PQ.length - 1)))];
      const ph = (bundleClock * 0.42) / p + (i / n) * TAU;
      const R = 0.46 * sp * Math.min(1.1, A * 0.9);
      const a = 0.4 + turb * 0.12 * Math.sin(bundleClock * 0.31);
      const r = R * (1 + a * Math.cos(q * ph));
      let x = r * Math.cos(p * ph);
      let y = r * Math.sin(p * ph);
      let z = R * a * Math.sin(q * ph);
      const t1 = 0.38 + 0.2 * Math.sin(bundleClock * 0.09);
      const t2 = 0.32 * Math.sin(bundleClock * 0.053 + 1.1);
      const t3 = bundleClock * 0.045;
      let c = Math.cos(t1);
      let sn = Math.sin(t1);
      const y1 = c * y - sn * z;
      z = sn * y + c * z;
      y = y1;
      c = Math.cos(t2);
      sn = Math.sin(t2);
      const x1 = c * x + sn * z;
      z = -sn * x + c * z;
      x = x1;
      c = Math.cos(t3);
      sn = Math.sin(t3);
      const x2 = c * x - sn * y;
      y = sn * x + c * y;
      x = x2;
      turn(x, y);
      project(rx, ry, z * (0.6 + 0.8 * live.depth));
      slot[i] = Math.floor((i / n) * (paletteSpan() + 1)) % (paletteSpan() + 1);
      return;
    }
    if (path === "spiro") {
      const rings = Math.min(3, n);
      const ring = i % rings;
      const k = 4 + Math.round(curv * 6) + ring;
      const r = 1 / k;
      const d = r * (2 + 0.6 * turb);
      const norm = 1 - r + d;
      const scale = sp * [0.62, 0.45, 0.3][ring];
      const onRing = Math.floor(i / rings);
      const perRing = Math.ceil(n / rings);
      const t = bundleClock * (0.85 - ring * 0.12) * (ring % 2 ? -1 : 1) + (onRing / perRing) * TAU + rnd(700 + ring, 1) * TAU;
      const x = ((1 - r) * Math.cos(t) + d * Math.cos((k - 1) * t)) / norm;
      const y = ((1 - r) * Math.sin(t) - d * Math.sin((k - 1) * t)) / norm;
      const pre = bundleClock * 0.05 * (ring % 2 ? -1 : 1) + ring * 0.9;
      const cp = Math.cos(pre);
      const spn = Math.sin(pre);
      const X = (cp * x - spn * y) * scale * Math.min(1.35, Math.max(1, A * 0.8));
      const Y0 = (spn * x + cp * y) * scale;
      const tilt = live.depth * (0.5 + 0.35 * ring) + 0.15 * Math.sin(bundleClock * 0.07 + ring);
      turn(X, Y0 * Math.cos(tilt));
      project(rx, ry, Y0 * Math.sin(tilt));
      slot[i] = ring;
      return;
    }
    if (path === "burst") {
      const { groups, size } = bundles(n, 30, 4);
      const g = Math.min(groups - 1, Math.floor(i / size));
      const period = 3.6;
      const cyc0 = bundleClock / period + g / groups + rnd(800 + g, 1) * 0.3;
      const k = Math.floor(cyc0);
      const f = cyc0 - k;
      if (k !== cyc[i]) {
        const first = Number.isNaN(cyc[i]);
        cyc[i] = k;
        if (!first) age[i] = 0;
        slot[i] = Math.floor(rnd(800 + g, 2, k) * 1000);
      }
      const tau = f * period;
      const zc = rnd(i, 50, k) * 2 - 1;
      const az = rnd(i, 51, k) * TAU;
      const rr = Math.sqrt(1 - zc * zc);
      const v0 = 0.95 * sp * (0.9 + 0.2 * rnd(i, 52, k)) * (0.8 + 0.4 * rnd(800 + g, 5, k));
      const drag = 1.5;
      const grav = 0.3;
      const e = (1 - Math.exp(-drag * tau)) / drag;
      const x0 = ((g + 0.5) / groups * 2 - 1 + (rnd(800 + g, 3, k) - 0.5) * 0.5) * Math.min(A, 1.8) * 0.6;
      const y0 = 0.1 + rnd(800 + g, 4, k) * 0.4;
      const x = x0 + v0 * rr * Math.cos(az) * e;
      const y = y0 + (v0 * rr * Math.sin(az) + grav / drag) * e - (grav * tau) / drag;
      project(x, y, v0 * zc * e * 1.2);
      const crackle = tau > 1.1 ? 1 - turb * 0.6 * (0.5 + 0.5 * Math.sin(tau * 47 + i * 2.3)) : 1;
      re *= smooth(0, 0.04, tau) * smooth(2.5, 1.2, tau) * crackle;
      return;
    }
    const rate =
      path === "aurora" ? 0.17 + 0.06 * rnd(i, 0) :
      path === "traffic" ? 0.09 + 0.05 * rnd(i >> 1, 0) :
      0.24 + 0.12 * rnd(i, 0);
    const pair = path === "traffic" ? i >> 1 : i;
    const c = s * rate + rnd(pair, 1);
    const k = Math.floor(c);
    const f = c - k;
    if (k !== cyc[i]) {
      const first = Number.isNaN(cyc[i]);
      cyc[i] = k;
      if (!first) age[i] = 0;
      if (path === "traffic") {
        const oncoming = rnd(pair, 40, k) < 0.5;
        slot[i] = oncoming ? 1 : rnd(pair, 41, k) < 0.12 ? 2 : 0;
      } else if (path !== "aurora") {
        slot[i] = Math.floor(rnd(i, 16, k) * 1000);
      }
    }
    const lane = rnd(pair, 10, k);
    if (path === "warp") {
      const z = 1 - 0.965 * f;
      const r0 = 0.02 + 0.26 * lane * sp;
      let th = rnd(i, 11, k) * TAU;
      th += (curv * 0.08) / z * (rnd(i, 12) < 0.5 ? -1 : 1);
      th += turb * 0.08 * Math.sin(s * 3.1 + lane * 20);
      const r = r0 / z;
      rx = r * Math.cos(th);
      ry = r * Math.sin(th);
      rw = Math.min(2.6, Math.max(0.2, 0.05 / z));
      re = smooth(0, 0.22, f);
      return;
    }
    if (path === "traffic") {
      const oncoming = rnd(pair, 40, k) < 0.5;
      const lanes = 1 + Math.round(sp * 2);
      const laneIdx = Math.floor(rnd(pair, 42, k) * lanes);
      const side = oncoming ? -1 : 1;
      const X = side * (0.9 + laneIdx * 1.7 + 0.15 * (rnd(pair, 43, k) - 0.5)) + ((i & 1) === 0 ? -0.33 : 0.33);
      const Zn = 0.75;
      const Zf = 70;
      const g = oncoming ? f : 1 - f;
      const Z = Zf * Math.pow(Zn / Zf, g);
      const horizon = 0.22;
      const curve = (curv - 0.3) * 0.02 * Z * Z;
      const wob = turb * 0.25 * Math.sin(s * 0.9 + lane * 9);
      rx = ((X + curve + wob) * 1.15) / Z;
      ry = horizon - (1.25 * 1.15) / Z;
      rw = Math.min(3, Math.max(0.18, 2.2 / Z));
      re = smooth(Zf, Zf * 0.55, Z) * Math.min(1.3, 0.55 + 1.2 / Math.sqrt(Z));
      return;
    }
    const D = Math.sqrt(A * A + 1) + 0.4;
    const x = -D + 2 * D * f;
    let y = (lane * 2 - 1) * 0.5 * sp - 0.05;
    const freq = 1.2 + 1.6 * rnd(i, 13);
    y += (0.12 + 0.25 * curv) * Math.sin(x * freq + s * 0.35 + lane * TAU);
    y += turb * 0.06 * Math.sin(x * 5 + s * 1.1 + lane * 9);
    turn(x, y);
    re = smooth(0, 0.06, f) * smooth(1, 0.94, f);
  };

  const steer = (i, goal, dist, kMax, gain) => {
    const d = wrapDelta(hd[i], goal);
    const lim = kMax * dist;
    hd[i] += Math.max(-lim, Math.min(lim, d * gain));
  };

  const simStep = () => {
    const dt = SIM_DT;
    const A = aspectNow;
    const want = Math.min(MAX_STROKES, Math.ceil(live.count));
    for (let i = active; i < want; i++) spawn(i);
    active = want;
    const speed = Math.max(0, live.speed);
    if (path === "flow") flowClock += dt * speed * 0.35;
    bundleClock += dt * speed;
    const tail = live.length * TAIL_MAX;

    for (let i = 0; i < active; i++) {
      let z = 1 - live.depth * 0.88 * rnd(i, 21);
      const rate = (1 + live.variance * (rnd(i, 9) - 0.5) * 1.2) * (0.55 + 0.45 * z);
      const ds = dt * speed * rate;
      clockT[i] += ds;
      age[i] = Math.min(age[i] + dt, 1e4);
      let e = 1;
      let w = 1;
      if (path === "flow") {
        if (deadFor[i] >= 0) {
          deadFor[i] -= dt;
          if (deadFor[i] < 0) spawn(i);
          e = 0;
        } else {
          flowVel(bx[i], by[i]);
          const v = Math.max(0.2, Math.hypot(rx, ry));
          const dist = v * speed * rate * dt;
          steer(i, Math.atan2(ry, rx), dist, 4.5, 0.08);
          bx[i] += Math.cos(hd[i]) * dist;
          by[i] += Math.sin(hd[i]) * dist;
          const out = Math.abs(bx[i]) > A + 0.3 || Math.abs(by[i]) > 1.3;
          if (age[i] > life[i] || out) {
            deadFor[i] = tail * 0.8 + 0.1;
            e = 0;
          } else {
            e = smooth(0, 0.9, age[i]) * smooth(life[i], life[i] - 1.4, age[i]);
          }
        }
        rx = bx[i];
        ry = by[i];
      } else if (path === "scribble") {
        const dist = ds * 0.62;
        const s = clockT[i];
        const kMax = 1.4 + 4.2 * live.curvature;
        let k =
          kMax * (0.62 * Math.sin(s * (0.42 + 0.3 * rnd(i, 3)) + rnd(i, 5) * TAU) + 0.38 * Math.sin(s * (1.1 + 0.5 * rnd(i, 4)) + rnd(i, 6) * TAU));
        k += live.turbulence * 2.2 * Math.sin(s * 3.3 + rnd(i, 7) * TAU);
        const sp = Math.max(0.2, live.spread);
        const hx = (rnd(i, 1) * 2 - 1) * A * 0.38 * sp;
        const hy = (rnd(i, 2) * 2 - 1) * 0.34 * sp;
        const dx = hx - bx[i];
        const dy = hy - by[i];
        const far = smooth(0.35 * sp, 0.95 * sp, Math.hypot(dx / Math.max(1, A * 0.75), dy));
        k += far * 3.2 * Math.sin(wrapDelta(hd[i], Math.atan2(dy, dx)));
        hd[i] += k * dist;
        bx[i] += Math.cos(hd[i]) * dist;
        by[i] += Math.sin(hd[i]) * dist;
        rx = bx[i];
        ry = by[i];
      } else if (path === "vortex") {
        const r = bx[i];
        const inflow = (0.05 + 0.22 * live.curvature) * (0.7 + 0.6 * rnd(i, 37));
        const omega = 0.95 * Math.pow(0.4 / (r + 0.12), 1.25);
        bx[i] = r * Math.exp(-inflow * speed * rate * dt * (1 + 0.5 / (r + 0.2)));
        by[i] += omega * speed * rate * dt;
        if (bx[i] < 0.06) spawn(i);
        const R = bx[i];
        const a = by[i] + live.turbulence * 0.12 * Math.sin(R * 14 + clockT[i] * 0.7);
        const x = R * Math.cos(a) * Math.min(1.4, Math.max(1, A * 0.85));
        const y = R * Math.sin(a);
        const tilt = 0.35 + 0.95 * live.depth;
        turn(x, y * Math.cos(tilt));
        project(rx, ry, y * Math.sin(tilt));
        z = rz;
        e = re * smooth(0, 0.8, age[i]) * smooth(0.06, 0.2, R) * (1 + 1.3 * smooth(0.6, 0.12, R));
        w = rw;
      } else {
        rail(i, path === "ribbon" || path === "knot" || path === "spiro" || path === "burst" ? bundleClock : clockT[i]);
        e = re;
        w = rw;
        if (rz >= 0) z = rz;
      }
      depthZ[i] = z;
      if (path !== "warp" && path !== "traffic" && Math.abs(rx - px[i]) + Math.abs(ry - py[i]) > 0.3) age[i] = 0;
      px[i] = rx;
      py[i] = ry;
      pe[i] = e;
      pw[i] = w;
    }
    for (let i = active; i < ROWS; i++) pe[i] = 0;

    headCol = (headCol + 1) % HISTORY;
    for (let r = 0; r < ROWS; r++) {
      const o = (r * HISTORY + headCol) * 4;
      hist[o] = px[r];
      hist[o + 1] = py[r];
      hist[o + 2] = pe[r];
      hist[o + 3] = pw[r];
      column[r * 4] = px[r];
      column[r * 4 + 1] = py[r];
      column[r * 4 + 2] = pe[r];
      column[r * 4 + 3] = pw[r];
    }
  };

  const uploadColumn = () => {
    if (!histTex || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, histTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, headCol, 0, 1, ROWS, gl.RGBA, gl.FLOAT, column);
  };
  const uploadAll = () => {
    if (!histTex || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, histTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HISTORY, ROWS, gl.RGBA, gl.FLOAT, hist);
  };

  let prerollLeft = 0;
  let prerollSteps = 0;

  const beginReset = () => {
    needsReset = false;
    path = shown.path;
    seed = Math.round(shown.seed);
    seedWaves();
    active = 0;
    headCol = 0;
    simAcc = 0;
    flowClock = rnd(77, 7) * 50;
    bundleClock = rnd(77, 8) * 50;
    hist.fill(0);
    spawns.fill(0);
    for (let i = 0; i < ROWS; i++) {
      clockT[i] = rnd(i, 8) * 97;
      age[i] = 0;
      pe[i] = 0;
      px[i] = 1e6;
      py[i] = 1e6;
    }
    const want = Math.min(MAX_STROKES, Math.ceil(Math.max(live.count, target.count)));
    for (let i = 0; i < want; i++) {
      spawn(i);
      if (path === "flow") age[i] = rnd(i, 33) * life[i] * 0.6;
    }
    active = want;
    prerollSteps = Math.min(HISTORY - 4, Math.ceil(target.length * TAIL_MAX * SIM_HZ) + 8);
    prerollLeft = prerollSteps;
  };

  const prerollSlice = (budgetMs) => {
    const t0 = performance.now();
    while (prerollLeft > 0) {
      simStep();
      prerollLeft--;
      if ((prerollLeft & 15) === 0 && performance.now() - t0 > budgetMs) break;
    }
    if (prerollLeft > 0) return false;
    const warmed = prerollSteps * SIM_DT;
    for (let i = 0; i < ROWS; i++) {
      if (age[i] > warmed) {
        life[i] -= age[i] - warmed;
        age[i] = warmed;
      }
    }
    uploadAll();
    return true;
  };

  const resetSim = () => {
    beginReset();
    prerollSlice(Infinity);
  };

  const advanceSim = (dt) => {
    simAcc += dt;
    let n = 0;
    while (simAcc >= SIM_DT && n < MAX_STEPS) {
      simStep();
      uploadColumn();
      simAcc -= SIM_DT;
      n++;
    }
    if (n === MAX_STEPS) simAcc = 0;
  };

  const makeHistTexture = () => {
    histTex = gl.createTexture();
    if (!histTex) return;
    gl.bindTexture(gl.TEXTURE_2D, histTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, HISTORY, ROWS, 0, gl.RGBA, gl.FLOAT, hist);
  };

  const drawDirt = () => {
    dirt = makeTarget(DIRT_SIZE, DIRT_SIZE, false);
    if (!dirt || !dirtProg) return;
    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dirt.fbo);
    gl.viewport(0, 0, DIRT_SIZE, DIRT_SIZE);
    gl.useProgram(dirtProg.program);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const build = () => {
    stroke = link(STROKE_VERT, STROKE_FRAG);
    zero = link(FULLSCREEN_VERT, ZERO_FRAG);
    down = link(FULLSCREEN_VERT, DOWN_FRAG);
    up = link(FULLSCREEN_VERT, UP_FRAG);
    hdown = link(FULLSCREEN_VERT, HDOWN_FRAG);
    hup = link(FULLSCREEN_VERT, HUP_FRAG);
    dirtProg = link(FULLSCREEN_VERT, DIRT_FRAG);
    composite = link(FULLSCREEN_VERT, COMPOSITE_FRAG);
    vao = gl.createVertexArray();
    floatTargets = Boolean(gl.getExtension("EXT_color_buffer_float"));
    if (floatTargets) {
      const probe = makeTarget(4, 4);
      if (probe) dropTarget(probe);
      else floatTargets = false;
    }
    scene = null;
    pyramid.fill(null);
    streaks.fill(null);
    makeHistTexture();
    drawDirt();
    return Boolean(stroke && zero && down && up && hdown && hup && composite && histTex && dirt);
  };
  if (!build()) return "shader-error";

  const budget = new FrameBudget(MIN_ADAPT);
  let exportSize = null;

  const sizeTargets = (w, h, scale) => {
    let sw = Math.max(8, Math.round(w * scale));
    let sh = Math.max(8, Math.round(h * scale));
    if (sw * sh > MAX_SCENE_PIXELS) {
      const k = Math.sqrt(MAX_SCENE_PIXELS / (sw * sh));
      sw = Math.round(sw * k);
      sh = Math.round(sh * k);
    }
    if (scene && scene.w === sw && scene.h === sh) return;
    dropTargets();
    scene = makeTarget(sw, sh);
    if (scene) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    let lw = sw;
    let lh = sh;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      lw = Math.max(2, Math.round(lw / 2));
      lh = Math.max(2, Math.round(lh / 2));
      pyramid[i] = makeTarget(lw, lh);
    }
    const base = pyramid[0];
    if (base) {
      let sw2 = base.w;
      for (let i = 0; i < STREAK_LEVELS; i++) {
        sw2 = Math.max(2, Math.round(sw2 / 2));
        streaks[i] = makeTarget(sw2, base.h);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  let clock = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  let tabVisible = document.visibilityState !== "hidden";
  let outsidePaused = false;
  let needsFrame = true;
  let needsReset = false;
  let disposed = false;
  let lost = false;
  let exporting = false;
  let emaMs = 16.7;
  let fps = 0;
  let phase = 0;
  let level = 1;
  let freshScene = false;
  let crossT = 1;
  const crossFrom = newLive();

  const resize = () => {
    if (exportSize) return;
    const rect = surface.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    let dpr = Math.min(window.devicePixelRatio || 1, Math.min(2, Math.max(1, settings.maxDpr)));
    if (cssW * cssH * dpr * dpr > MAX_CANVAS_PIXELS) dpr = Math.sqrt(MAX_CANVAS_PIXELS / (cssW * cssH));
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const aspect = cssW / cssH;
    if (Math.abs(Math.log(aspect / aspectNow)) > 0.2) needsReset = true;
    aspectNow = aspect;
    if (!gl.isContextLost()) sizeTargets(w, h, settings.adaptive ? budget.scale : 1);
    needsFrame = true;
  };

  const fillStrokeData = () => {
    const tail = live.length * TAIL_MAX;
    for (let r = 0; r < ROWS; r++) {
      const o = r * 4;
      strokeData[o] = age[r];
      strokeData[o + 1] = slot[r];
      strokeData[o + 2] = depthZ[r];
      strokeData[o + 3] = tail;
    }
  };

  const drawStrokes = (w, h, weight) => {
    if (!stroke) return;
    const p = stroke;
    const l = live;
    gl.useProgram(p.program);
    fillStrokeData();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, histTex);
    gl.uniform1i(u(p, "uHist"), 0);
    gl.uniform1f(u(p, "uHead"), headCol - 1 + Math.min(1, simAcc / SIM_DT));
    gl.uniform4fv(u(p, "uStroke"), strokeData);
    gl.uniform1f(u(p, "uCount"), l.count);
    gl.uniform1f(u(p, "uSeed"), ((seed * 0.6180339887) % 1) * 64);
    gl.uniform1f(u(p, "uTime"), clock);
    gl.uniform1f(u(p, "uAspect"), w / Math.max(1, h));
    gl.uniform1f(u(p, "uWidth"), l.width * 0.002);
    gl.uniform1f(u(p, "uMinWidth"), 1.6 / Math.max(1, h));
    gl.uniform1f(u(p, "uGlow"), l.glow);
    gl.uniform1f(u(p, "uDepth"), l.depth);
    gl.uniform1f(u(p, "uVariance"), l.variance);
    gl.uniform1f(u(p, "uTaper"), l.taper);
    gl.uniform1f(u(p, "uFade"), l.fade);
    gl.uniform1f(u(p, "uHead_"), l.head);
    gl.uniform1f(u(p, "uBreathe"), l.breathe);
    gl.uniform1f(u(p, "uNib"), l.nib);
    const c = Math.min(1, Math.max(0, (l.width - 4) / 6));
    gl.uniform1f(u(p, "uCurtain"), path === "aurora" ? c * c * (3 - 2 * c) : 0);
    gl.uniform1f(u(p, "uRotate"), l.direction);
    gl.uniform1i(u(p, "uColorMode"), COLOR_INDEX[shown.colorMode] ?? 0);
    gl.uniform3fv(u(p, "uPalette"), l.palette);
    gl.uniform1i(u(p, "uPaletteSize"), Math.max(MIN_COLOURS, Math.min(MAX_COLOURS, shown.colors.length)));
    gl.uniform1f(u(p, "uWeight"), weight * (floatTargets ? 1 : 0.25));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, STRIP_VERTICES, Math.max(0, Math.ceil(l.count)));
  };

  const pass = (p, src, out) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo);
    gl.viewport(0, 0, out.w, out.h);
    gl.useProgram(p.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(u(p, "uSrc"), 0);
    gl.uniform2f(u(p, "uTexel"), 0.5 / src.w, 0.5 / src.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const renderScene = (dt, fresh = false) => {
    if (!scene) return;
    gl.bindVertexArray(vao);
    const tau = floatTargets && !fresh ? live.persistence * live.persistence * 1.4 : 0;
    const decay = tau > 0.004 ? Math.exp(-Math.max(0, dt) / tau) : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
    gl.viewport(0, 0, scene.w, scene.h);
    if (decay <= 0) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    } else if (decay < 1 && zero) {
      gl.enable(gl.BLEND);
      gl.blendColor(0, 0, 0, decay);
      gl.blendFunc(gl.ZERO, gl.CONSTANT_ALPHA);
      gl.useProgram(zero.program);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const weight = 1 - decay;
    if (weight > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      drawStrokes(scene.w, scene.h, weight);
    }
    gl.disable(gl.BLEND);
  };

  const lightGain = () => level * level * (3 - 2 * level);

  const renderPost = () => {
    const top = pyramid[0];
    if (!scene || !top || !down || !up || !hdown || !hup || !composite || !dirt) return;
    gl.bindVertexArray(vao);
    let src = scene;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      const t = pyramid[i];
      if (!t) break;
      pass(down, src, t);
      src = t;
    }
    const streakOn = live.streak > 0.001 && streaks[0];
    if (streakOn) {
      let s = top;
      for (let i = 0; i < STREAK_LEVELS; i++) {
        const t = streaks[i];
        if (!t) break;
        gl.useProgram(hdown.program);
        gl.uniform1f(u(hdown, "uKnee"), i === 0 ? 0.25 : 0);
        pass(hdown, s, t);
        s = t;
      }
      gl.enable(gl.BLEND);
      gl.blendColor(0, 0, 0, 0.9);
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE);
      for (let i = STREAK_LEVELS - 1; i > 0; i--) {
        const from = streaks[i];
        const to = streaks[i - 1];
        if (from && to) pass(hup, from, to);
      }
      gl.disable(gl.BLEND);
    }
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, BLOOM_UP_WEIGHT);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE);
    for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
      const from = pyramid[i];
      const to = pyramid[i - 1];
      if (from && to) pass(up, from, to);
    }
    gl.disable(gl.BLEND);

    const c = composite;
    const l = live;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(c.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.tex);
    gl.uniform1i(u(c, "uScene"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, top.tex);
    gl.uniform1i(u(c, "uBloom"), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, (streakOn ? streaks[0] : top).tex);
    gl.uniform1i(u(c, "uStreak"), 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, dirt.tex);
    gl.uniform1i(u(c, "uDirt"), 3);
    gl.uniform3fv(u(c, "uGround"), l.ground);
    gl.uniform3fv(u(c, "uGround2"), l.ground2);
    gl.uniform1f(u(c, "uExposure"), l.intensity * lightGain());
    gl.uniform1f(u(c, "uBloomAmount"), l.bloom * 0.3);
    gl.uniform1f(u(c, "uStreakAmount"), streakOn ? l.streak * 0.55 : 0);
    gl.uniform1f(u(c, "uDirtAmount"), l.dirt);
    gl.uniform1f(u(c, "uDispersion"), l.dispersion);
    gl.uniform1f(u(c, "uVignette"), l.vignette);
    gl.uniform1f(u(c, "uGrain"), l.grain);
    gl.uniform1f(u(c, "uCalm"), l.calm);
    gl.uniform1f(u(c, "uTime"), clock);
    gl.uniform2f(u(c, "uResolution"), canvas.width, canvas.height);
    gl.uniform1f(u(c, "uDecode"), floatTargets ? 1 : 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  };

  const running = () => visible && tabVisible && !outsidePaused && !reduced && !lost && !disposed && !exporting;

  const swapLook = () => {
    shown = settings;
    for (const k of SCALARS) if (!CROSS_KEYS.includes(k)) live[k] = target[k];
    live.palette.set(target.palette);
    level = 0;
    phase = 2;
    beginReset();
  };

  const startLook = () => {
    copyLive(live, crossFrom);
    crossT = 0;
    if (phase === 2) swapLook();
    else phase = 1;
    budget.reset();
  };

  const settle = () => {
    shown = settings;
    copyLive(target, live);
    if (needsReset || phase !== 0) resetSim();
    phase = 0;
    level = 1;
    crossT = 1;
    freshScene = false;
  };

  const easeLive = (k) => {
    for (const key of SCALARS) {
      const d = key === "direction" ? wrapDelta(live[key], target[key]) : target[key] - live[key];
      live[key] = Math.abs(d) < 1e-5 ? target[key] : live[key] + d * k;
    }
    for (let i = 0; i < live.palette.length; i++) live.palette[i] += (target.palette[i] - live.palette[i]) * k;
    for (let i = 0; i < 3; i++) {
      live.ground[i] += (target.ground[i] - live.ground[i]) * k;
      live.ground2[i] += (target.ground2[i] - live.ground2[i]) * k;
    }
  };

  const step = (dt) => {
    clock += dt;
    if (phase === 0 || phase === 3) easeLive(1 - Math.exp(-Math.max(0, dt) / TAU_KNOB));
    if (crossT < 1) {
      crossT = Math.min(1, crossT + dt / (LOOK_OUT_S + LOOK_IN_S));
      const e = smooth(0, 1, crossT);
      for (const k of CROSS_KEYS) live[k] = crossFrom[k] + (target[k] - crossFrom[k]) * e;
      for (let i = 0; i < 3; i++) {
        live.ground[i] = crossFrom.ground[i] + (target.ground[i] - crossFrom.ground[i]) * e;
        live.ground2[i] = crossFrom.ground2[i] + (target.ground2[i] - crossFrom.ground2[i]) * e;
      }
    }
    if (phase === 1) {
      level = Math.max(0, level - dt / LOOK_OUT_S);
      if (level <= 0) swapLook();
    }
    if (phase === 2) {
      if (prerollSlice(PREROLL_SLICE_MS)) {
        phase = 3;
        freshScene = true;
      }
      return;
    }
    if (needsReset && phase === 0) resetSim();
    advanceSim(dt);
    if (phase === 3) {
      level = Math.min(1, level + dt / LOOK_IN_S);
      if (level >= 1) phase = 0;
    }
  };

  const frame = (now) => {
    raf = 0;
    if (!running()) {
      last = 0;
      return;
    }
    const dtMs = last ? Math.min(100, now - last) : 16.7;
    const resumed = last === 0;
    last = now;
    step(dtMs / 1000);
    if (phase !== 2) {
      renderScene(dtMs / 1000, freshScene);
      freshScene = false;
    }
    renderPost();
    emaMs += (dtMs - emaMs) * 0.08;
    fps = 1000 / emaMs;
    if (resumed) budget.reset();
    else if (settings.adaptive && phase === 0 && budget.sample(dtMs)) resize();
    raf = requestAnimationFrame(frame);
  };

  const still = () => {
    settle();
    renderScene(0, true);
    renderPost();
  };

  const kick = () => {
    if (raf || disposed || lost || exporting) return;
    if (running()) {
      raf = requestAnimationFrame(frame);
    } else if (needsFrame) {
      needsFrame = false;
      still();
    }
  };

  const ro = new ResizeObserver(() => {
    resize();
    kick();
  });
  ro.observe(surface);
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (!visible) fps = 0;
      kick();
    },
    { rootMargin: "64px" },
  );
  io.observe(surface);
  const onVisibility = () => {
    tabVisible = document.visibilityState !== "hidden";
    kick();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const onLost = (e) => {
    e.preventDefault();
    lost = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    fps = 0;
  };
  const onRestored = () => {
    lost = false;
    if (!build()) return;
    uploadAll();
    if (exportSize) sizeTargets(exportSize[0], exportSize[1], 1);
    else resize();
    needsFrame = true;
    kick();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  resize();
  resetSim();
  kick();

  const setSettings = (next) => {
    const prev = settings;
    settings = next;
    const changed = Object.keys(next).filter((k) => next[k] !== prev[k]).length;
    writeTarget(next, target);
    const relayout = next.path !== shown.path || Math.round(next.seed) !== Math.round(shown.seed);
    if (relayout || changed > LOOK_KEYS) startLook();
    else if (phase === 0 || phase === 3) shown = next;
    if (next.maxDpr !== prev.maxDpr || next.adaptive !== prev.adaptive) {
      budget.scale = 1;
      budget.reset();
      resize();
    }
    needsFrame = true;
    kick();
  };

  const setPaused = (paused) => {
    outsidePaused = paused;
    needsFrame = true;
    kick();
  };

  const beginExport = (width, height) => {
    exporting = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    settle();
    exportSize = [width, height];
    canvas.width = width;
    canvas.height = height;
    if (gl.isContextLost()) return;
    sizeTargets(width, height, 1);
    const tau = live.persistence * live.persistence * 1.4;
    const pre = tau > 0.004 ? Math.min(150, Math.ceil(tau * 4 * 60)) : 0;
    for (let k = 0; k < pre; k++) {
      step(1 / 60);
      renderScene(1 / 60);
    }
  };
  const exportFrame = (out, dt) => {
    if (dt > 0) step(dt);
    renderScene(dt);
    renderPost();
    const { width, height } = out.canvas;
    out.drawImage(canvas, 0, 0, width, height);
  };
  const endExport = () => {
    exporting = false;
    exportSize = null;
    resize();
    needsFrame = true;
    kick();
  };

  const stats = () => ({
    fps: running() ? Math.round(fps) : 0,
    sceneWidth: scene?.w ?? 0,
    sceneHeight: scene?.h ?? 0,
    adapt: settings.adaptive ? budget.scale : 1,
  });

  const dispose = () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    if (gl.isContextLost()) return;
    dropTargets();
    dropTarget(dirt);
    for (const p of [stroke, zero, down, up, hdown, hup, dirtProg, composite]) if (p) gl.deleteProgram(p.program);
    gl.deleteTexture(histTex);
    gl.deleteVertexArray(vao);
  };

  return {
    setSettings,
    setPaused,
    beginExport,
    exportFrame,
    endExport,
    aspect: () => canvas.width / Math.max(1, canvas.height),
    stats,
    dispose,
  };
};
