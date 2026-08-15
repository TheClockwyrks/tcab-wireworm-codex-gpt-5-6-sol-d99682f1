import "./style.css";
import node0 from "../assets/node/0.png";
import node1 from "../assets/node/1.png";
import node2 from "../assets/node/2.png";
import node3 from "../assets/node/3.png";
import node4 from "../assets/node/4.png";
import worm0 from "../assets/worm/0.png";
import worm1 from "../assets/worm/1.png";
import worm2 from "../assets/worm/2.png";
import worm3 from "../assets/worm/3.png";
import worm4 from "../assets/worm/4.png";
import worm5 from "../assets/worm/5.png";
import cursorUrl from "../assets/cursor/0.png";
import glitch0 from "../assets/glitch/0.png";
import glitch1 from "../assets/glitch/1.png";
import glitch2 from "../assets/glitch/2.png";
import glitch3 from "../assets/glitch/3.png";
import dropperUrl from "../assets/dropper/0.png";
import corrupt0 from "../assets/corruptor/0.png";
import corrupt1 from "../assets/corruptor/1.png";
import corrupt2 from "../assets/corruptor/2.png";
import corrupt3 from "../assets/corruptor/3.png";

const canvas = document.querySelector("#game"),
  ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
const urls = {
  nodes: [node0, node1, node2, node3, node4],
  worms: [worm0, worm1, worm2, worm3, worm4, worm5],
  cursor: [cursorUrl],
  glitch: [glitch0, glitch1, glitch2, glitch3],
  dropper: [dropperUrl],
  corruptor: [corrupt0, corrupt1, corrupt2, corrupt3],
};
const imgs = {};
for (const [k, a] of Object.entries(urls))
  imgs[k] = a.map((src) => {
    const i = new Image();
    i.src = src;
    return i;
  });
const DT = 1 / 120,
  tileCenter = (c, r) => ({ x: c * 32 + 16, y: 80 + r * 32 + 16 }),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let seed = 0x51a7e,
  rngState = seed >>> 0;
function rng() {
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const state = {
  screen: "title",
  phase: "active",
  menuIndex: 0,
  score: 0,
  lives: 3,
  level: 1,
  reachedLevel: 1,
  muted: false,
  autoStep: true,
  simTime: 0,
  nodes: new Map(),
  worms: [],
  foes: [],
  bolts: [],
  arcs: [],
  cursor: { x: 640, y: 688, invulnerable: false },
  keys: new Set(),
  wormClock: 0,
  fireClock: 0,
  phaseClock: 0,
  spawnClock: 0,
  dropClock: 0,
  flash: 0,
  overlay: false,
  lastLifeScore: 0,
};
const key = (c, r) => `${c},${r}`;
const valid = (c, r) => c >= 0 && c < 40 && r >= 0 && r < 20;
function scatter() {
  state.nodes.clear();
  for (let r = 1; r <= 17; r++)
    for (let c = 0; c < 40; c++)
      if (rng() < 0.125) state.nodes.set(key(c, r), { c, r, charge: 0 });
}
function interval() {
  return Math.max(0.07, 0.14 * Math.pow(0.95, state.level - 1));
}
function newWorm() {
  const right = rng() > 0.5,
    n = 10 + 2 * (state.level - 1),
    segs = [];
  for (let i = 0; i < n; i++) segs.push({ c: right ? -i : 39 + i, r: 0 });
  state.worms = [{ segments: segs, dh: right ? 1 : -1, dv: 1, diving: false }];
}
function startRun() {
  state.score = 0;
  state.lives = 3;
  state.level = state.reachedLevel = 1;
  state.simTime = 0;
  state.lastLifeScore = 0;
  scatter();
  newWorm();
  state.foes = [];
  state.bolts = [];
  state.screen = "playing";
  state.phase = "banner";
  state.phaseClock = 1.25;
  state.cursor = { x: 640, y: 688, invulnerable: true };
  cue("start");
}
function enterPlay() {
  if (state.screen === "playing") return;
  scatter();
  state.worms = [];
  state.foes = [];
  state.bolts = [];
  state.arcs = [];
  state.cursor = { x: 640, y: 688, invulnerable: false };
  state.screen = "playing";
  state.phase = "active";
  state.phaseClock = 0;
}
function addScore(n) {
  state.score += n;
  const tier = Math.floor(state.score / 12000);
  if (tier > state.lastLifeScore) {
    state.lives += tier - state.lastLifeScore;
    state.lastLifeScore = tier;
    cue("life");
  }
}
let audio;
function cue(type) {
  if (state.muted) return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    const f =
      {
        fire: 700,
        cut: 180,
        arc: 1100,
        critical: 900,
        foe: 420,
        life: 90,
        clear: 620,
        victory: 880,
        gameover: 70,
        start: 330,
      }[type] || 250;
    o.type = type === "arc" ? "sawtooth" : "square";
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.55), t + 0.12);
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.15);
  } catch {}
}
function spawnLevel() {
  newWorm();
  state.foes = [];
  state.bolts = [];
  state.phase = "banner";
  state.phaseClock = 1.1;
  state.cursor.invulnerable = true;
}
function loseLife() {
  if (state.cursor.invulnerable || state.screen !== "playing") return;
  state.lives--;
  cue("life");
  state.worms = [];
  state.foes = [];
  state.bolts = [];
  if (state.lives <= 0) {
    state.screen = "gameover";
    state.menuIndex = 0;
    cue("gameover");
  } else {
    state.phase = "respawn";
    state.phaseClock = 1.25;
    state.cursor = { x: 640, y: 688, invulnerable: true };
  }
}
function finishCheck() {
  if (
    state.screen !== "playing" ||
    state.phase !== "active" ||
    state.worms.some((w) => w.segments.length)
  )
    return;
  addScore(100 * state.level);
  cue("clear");
  if (state.level === 12) {
    addScore(250 * state.lives);
    state.screen = "victory";
    state.menuIndex = 0;
    cue("victory");
  } else {
    state.level++;
    state.reachedLevel = Math.max(state.reachedLevel, state.level);
    spawnLevel();
  }
}
function fire() {
  if (
    state.screen !== "playing" ||
    state.phase !== "active" ||
    state.bolts.length >= 3
  )
    return false;
  state.bolts.push({ x: state.cursor.x, y: state.cursor.y - 17 });
  cue("fire");
  return true;
}
function killSegment(wi, si, clean = false) {
  const w = state.worms[wi],
    dead = w.segments[si],
    isHead = si === 0;
  addScore(clean ? 10 : isHead ? 100 : 10);
  if (!clean && valid(dead.c, dead.r))
    state.nodes.set(key(dead.c, dead.r), { ...dead, charge: 0 });
  if (si === 0) w.segments.shift();
  else if (si === w.segments.length - 1) w.segments.pop();
  else {
    const rear = w.segments.slice(si + 1),
      front = w.segments.slice(0, si);
    w.segments = front;
    state.worms.push({ segments: rear, dh: w.dh, dv: w.dv, diving: false });
  }
  if (!w.segments.length) state.worms.splice(wi, 1);
  cue("cut");
}
function discharge(origin) {
  const found = [],
    queue = [origin],
    seen = new Set([key(origin.c, origin.r)]),
    arcs = [];
  while (queue.length) {
    const a = queue.shift();
    found.push(a);
    for (const n of state.nodes.values()) {
      if (n.charge < 1 || seen.has(key(n.c, n.r))) continue;
      if (Math.max(Math.abs(n.c - a.c), Math.abs(n.r - a.r)) <= 2) {
        seen.add(key(n.c, n.r));
        queue.push(n);
        const p = tileCenter(a.c, a.r),
          q = tileCenter(n.c, n.r);
        arcs.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, life: 0.28 });
      }
    }
  }
  for (const n of found) state.nodes.delete(key(n.c, n.r));
  addScore(found.length * 5);
  const survivors = [];
  let fried = 0;
  for (const worm of state.worms) {
    let run = [];
    const flush = () => {
      if (run.length)
        survivors.push({
          segments: run,
          dh: worm.dh,
          dv: worm.dv,
          diving: false,
        });
      run = [];
    };
    for (const segment of worm.segments) {
      const caught = found.some(
        (n) =>
          Math.max(Math.abs(n.c - segment.c), Math.abs(n.r - segment.r)) <= 2,
      );
      if (caught) {
        fried++;
        flush();
      } else run.push(segment);
    }
    flush();
  }
  state.worms = survivors;
  addScore(fried * 10);
  if (fried) cue("cut");
  state.arcs.push(...arcs);
  state.flash = 0.18;
  cue("arc");
}
function boltHit(b) {
  let best = null;
  for (const n of state.nodes.values()) {
    const p = tileCenter(n.c, n.r);
    if (Math.abs(b.x - p.x) < 14 && p.y < b.y && (!best || p.y > best.y))
      best = { kind: "node", o: n, y: p.y };
  }
  for (let wi = 0; wi < state.worms.length; wi++)
    for (let si = 0; si < state.worms[wi].segments.length; si++) {
      const s = state.worms[wi].segments[si],
        p = tileCenter(s.c, s.r);
      if (Math.abs(b.x - p.x) < 14 && p.y < b.y && (!best || p.y > best.y))
        best = { kind: "worm", wi, si, y: p.y };
    }
  for (let fi = 0; fi < state.foes.length; fi++) {
    const f = state.foes[fi];
    if (Math.abs(b.x - f.x) < 15 && f.y < b.y && (!best || f.y > best.y))
      best = { kind: "foe", fi, y: f.y };
  }
  return best;
}
function updateBolts() {
  for (let i = state.bolts.length - 1; i >= 0; i--) {
    const b = state.bolts[i],
      old = b.y;
    b.y -= 900 * DT;
    const hit = boltHit({ ...b, y: old + 8 });
    if (hit && b.y <= hit.y + 16) {
      state.bolts.splice(i, 1);
      if (hit.kind === "node") {
        const n = hit.o;
        if (n.charge === 3) discharge(n);
        else if (n.charge === 0) {
          state.nodes.delete(key(n.c, n.r));
          addScore(1);
        } else n.charge--;
      } else if (hit.kind === "worm") killSegment(hit.wi, hit.si);
      else {
        const f = state.foes[hit.fi];
        if (f.kind === "dropper" && !f.firstHit) {
          f.firstHit = true;
          f.vy *= 1.8;
        } else {
          addScore({ glitch: 300, dropper: 200, corruptor: 1000 }[f.kind]);
          state.foes.splice(hit.fi, 1);
          cue("foe");
        }
      }
    } else if (b.y < 80) state.bolts.splice(i, 1);
  }
}
function stepWorms() {
  for (const w of state.worms) {
    if (!w.segments.length) continue;
    const h = w.segments[0],
      prev = w.segments.map((s) => ({ ...s }));
    let next;
    if (w.diving) {
      next = { c: h.c, r: h.r + 1 };
      if (next.r >= 18) {
        next.r = Math.min(19, next.r);
        w.diving = false;
      }
    } else {
      next = { c: h.c + w.dh, r: h.r };
      const occupied = state.worms.some((x) =>
        x.segments.some((s) => s.c === next.c && s.r === next.r),
      );
      const n = state.nodes.get(key(next.c, next.r));
      if (next.c < 0 || next.c >= 40 || occupied || n) {
        if (n) {
          const before = n.charge;
          n.charge = Math.min(3, n.charge + 1);
          if (before < 3 && n.charge === 3) cue("critical");
        }
        if (n?.charge === 3) {
          w.diving = true;
          next = { c: h.c, r: Math.min(19, h.r + 1) };
        } else {
          let nr = h.r + w.dv;
          if (nr < 0 || nr > 19) {
            w.dv *= -1;
            nr = h.r + w.dv;
          }
          next = { c: h.c, r: nr };
          w.dh *= -1;
        }
      }
    }
    w.segments[0] = next;
    for (let i = 1; i < w.segments.length; i++) w.segments[i] = prev[i - 1];
    if (next.r >= 18) {
      const p = tileCenter(next.c, next.r);
      if (
        Math.abs(p.x - state.cursor.x) < 28 &&
        Math.abs(p.y - state.cursor.y) < 28
      )
        loseLife();
    }
  }
}
function spawnFoe(kind, opt = {}) {
  let f;
  if (kind === "glitch")
    f = {
      kind,
      x: opt.x ?? (rng() < 0.5 ? -16 : 1296),
      y: opt.y ?? 80 + (8 + Math.floor(rng() * 8)) * 32 + 16,
      vx: opt.vx ?? (rng() < 0.5 ? 190 : -190),
      vy: 75,
      firstHit: false,
      t: 0,
    };
  else if (kind === "dropper")
    f = {
      kind,
      x: opt.x ?? Math.floor(rng() * 40) * 32 + 16,
      y: opt.y ?? 64,
      vx: opt.vx ?? 0,
      vy: 125,
      firstHit: false,
      t: 0,
      lastRow: -1,
    };
  else {
    const row = opt.row ?? 2 + Math.floor(rng() * 5),
      right = (opt.vx ?? (rng() < 0.5 ? 115 : -115)) > 0;
    f = {
      kind,
      x: opt.x ?? (right ? -16 : 1296),
      y: opt.y ?? tileCenter(0, row).y,
      vx: opt.vx ?? (right ? 115 : -115),
      vy: 0,
      firstHit: false,
      t: 0,
    };
  }
  state.foes.push(f);
  return f;
}
function updateFoes() {
  for (let i = state.foes.length - 1; i >= 0; i--) {
    const f = state.foes[i];
    if (!f) continue;
    f.t += DT;
    if (f.kind === "glitch") {
      f.vy = 70 + Math.sin(f.t * 7) * 45;
      f.vx += (rng() - 0.5) * 10;
      f.vx = clamp(f.vx, -240, 240);
      f.x += f.vx * DT;
      f.y += f.vy * DT;
      if (f.x < 16 || f.x > 1264) f.vx *= -1;
      const c = Math.floor(f.x / 32),
        r = Math.floor((f.y - 80) / 32);
      state.nodes.delete(key(c, r));
    } else if (f.kind === "dropper") {
      f.y += f.vy * DT;
      const c = Math.floor(f.x / 32),
        r = Math.floor((f.y - 80) / 32);
      if (r !== f.lastRow && r >= 1 && r <= 17) {
        f.lastRow = r;
        if (!state.nodes.has(key(c, r)))
          state.nodes.set(key(c, r), { c, r, charge: 0 });
      }
    } else {
      f.x += f.vx * DT;
      const c = Math.floor(f.x / 32),
        r = Math.floor((f.y - 80) / 32),
        n = state.nodes.get(key(c, r));
      if (n && n.charge < 3) {
        n.charge = 3;
        cue("critical");
      }
    }
    if (
      Math.abs(f.x - state.cursor.x) < 26 &&
      Math.abs(f.y - state.cursor.y) < 26
    ) {
      loseLife();
      if (state.screen !== "playing" || state.phase !== "active") return;
    }
    if (f.y > 740 || f.x < -48 || f.x > 1328) state.foes.splice(i, 1);
  }
}
function fixedStep() {
  if (state.screen !== "playing") return;
  state.simTime += DT;
  if (state.phase !== "active") {
    state.phaseClock -= DT;
    if (state.phaseClock <= 0) {
      if (state.phase === "respawn") newWorm();
      state.phase = "active";
      state.cursor.invulnerable = false;
    }
    return;
  }
  const s = 260 * DT;
  if (state.keys.has("ArrowLeft") || state.keys.has("KeyA"))
    state.cursor.x -= s;
  if (state.keys.has("ArrowRight") || state.keys.has("KeyD"))
    state.cursor.x += s;
  if (state.keys.has("ArrowUp") || state.keys.has("KeyW")) state.cursor.y -= s;
  if (state.keys.has("ArrowDown") || state.keys.has("KeyS"))
    state.cursor.y += s;
  state.cursor.x = clamp(state.cursor.x, 16, 1264);
  state.cursor.y = clamp(state.cursor.y, 672, 704);
  state.fireClock -= DT;
  if (state.keys.has("Space") && state.fireClock <= 0) {
    if (fire()) state.fireClock = 0.15;
  }
  state.wormClock += DT;
  if (state.wormClock >= interval()) {
    state.wormClock -= interval();
    stepWorms();
  }
  updateBolts();
  updateFoes();
  state.spawnClock += DT;
  state.dropClock += DT;
  if (
    state.level >= 2 &&
    state.spawnClock > Math.max(4, 10 - state.level * 0.35) &&
    state.foes.filter((f) => f.kind === "glitch").length < 2
  ) {
    spawnFoe(state.level >= 5 && rng() < 0.28 ? "corruptor" : "glitch");
    state.spawnClock = 0;
  }
  const lower = [...state.nodes.values()].filter((n) => n.r >= 10).length;
  if (state.level >= 3 && lower < 25 && state.dropClock > 7) {
    spawnFoe("dropper");
    state.dropClock = 0;
  }
  for (const a of state.arcs) a.life -= DT;
  state.arcs = state.arcs.filter((a) => a.life > 0);
  state.flash = Math.max(0, state.flash - DT);
  finishCheck();
}

function text(s, x, y, size = 24, color = "#dfeef0", align = "left") {
  ctx.font = `${size}px ui-monospace, monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function panel(x, y, w, h) {
  ctx.fillStyle = "rgba(8,20,23,.94)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#1c3a40";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
function drawBoard(atmosphere = false) {
  ctx.fillStyle = "#0b1418";
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "#0c191c";
  ctx.fillRect(0, 0, 1280, 80);
  ctx.strokeStyle = "#1c3a40";
  ctx.beginPath();
  ctx.moveTo(0, 79);
  ctx.lineTo(1280, 79);
  ctx.stroke();
  ctx.fillStyle = "#0f1f1c";
  ctx.fillRect(0, 656, 1280, 64);
  ctx.strokeStyle = "#14282e";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1280; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 80);
    ctx.lineTo(x, 720);
    ctx.stroke();
  }
  for (let y = 80; y <= 720; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }
  if (atmosphere) {
    for (let c = 4; c < 38; c += 7) {
      const r = 3 + (c % 11),
        p = tileCenter(c, r);
      ctx.globalAlpha = 0.32;
      ctx.drawImage(imgs.nodes[((c / 7) | 0) % 4], p.x - 16, p.y - 16);
    }
    ctx.globalAlpha = 1;
    return;
  }
  text(String(state.score).padStart(6, "0"), 54, 51, 30, "#54e6bd");
  text("SCORE", 54, 24, 13, "#7f9aa0");
  text(`LEVEL ${state.level} / 12`, 640, 48, 24, "#dfeef0", "center");
  text("LIVES", 1218, 24, 13, "#7f9aa0", "right");
  for (let i = 0; i < state.lives; i++)
    ctx.drawImage(imgs.cursor[0], 1218 - i * 34 - 32, 31, 24, 24);
  for (const n of state.nodes.values()) {
    const p = tileCenter(n.c, n.r),
      fr =
        n.charge === 3 ? (Math.floor(state.simTime * 6) % 2 ? 4 : 3) : n.charge;
    ctx.drawImage(imgs.nodes[fr], p.x - 16, p.y - 16);
  }
  for (const w of state.worms) {
    for (let i = w.segments.length - 1; i >= 0; i--) {
      const s = w.segments[i],
        p = tileCenter(s.c, s.r),
        phase = Math.floor(state.simTime * 6) % 2;
      let fr =
        i === 0
          ? Math.floor(state.simTime * 5) % 2
          : i === w.segments.length - 1
            ? 4 + phase
            : 2 + phase;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(w.dh < 0 ? -1 : 1, 1);
      ctx.drawImage(imgs.worms[fr], -16, -16);
      ctx.restore();
    }
  }
  for (const f of state.foes) {
    let im = imgs[f.kind][0];
    if (f.kind === "glitch")
      im = imgs.glitch[Math.floor(state.simTime * 10) % 4];
    if (f.kind === "corruptor")
      im = imgs.corruptor[Math.floor(state.simTime * 8) % 4];
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.kind === "corruptor" && f.vx < 0) ctx.scale(-1, 1);
    ctx.drawImage(im, -16, -16);
    ctx.restore();
  }
  ctx.fillStyle = "#57e0ff";
  ctx.shadowColor = "#57e0ff";
  ctx.shadowBlur = 8;
  for (const b of state.bolts) ctx.fillRect(b.x - 2, b.y - 10, 4, 18);
  ctx.shadowBlur = 0;
  for (const a of state.arcs) {
    ctx.strokeStyle = `rgba(184,255,230,${clamp(a.life * 5, 0, 1)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1);
    ctx.lineTo(
      (a.x1 + a.x2) / 2 + Math.sin(a.x1 + a.life * 80) * 8,
      (a.y1 + a.y2) / 2 + Math.cos(a.y2) * 8,
    );
    ctx.lineTo(a.x2, a.y2);
    ctx.stroke();
  }
  if (!state.cursor.invulnerable || Math.floor(state.simTime * 12) % 2)
    ctx.drawImage(imgs.cursor[0], state.cursor.x - 16, state.cursor.y - 16);
  if (state.flash) {
    ctx.fillStyle = `rgba(184,255,230,${state.flash * 2})`;
    ctx.fillRect(0, 80, 1280, 640);
  }
}
function menu(items, y) {
  items.forEach((v, i) => {
    if (i === state.menuIndex) {
      ctx.fillStyle = "#142f32";
      ctx.fillRect(470, y + i * 56 - 35, 340, 48);
      text("›", 498, y + i * 56, 26, "#54e6bd");
    }
    text(
      v,
      640,
      y + i * 56,
      25,
      i === state.menuIndex ? "#e6fff7" : "#7f9aa0",
      "center",
    );
  });
}
function render() {
  drawBoard(state.screen === "title" || state.screen === "howto");
  if (state.screen === "title") {
    ctx.fillStyle = "rgba(11,20,24,.72)";
    ctx.fillRect(0, 0, 1280, 720);
    text("WIREWORM", 640, 226, 82, "#dfeef0", "center");
    text("CUT THE CURRENT", 640, 273, 20, "#54e6bd", "center");
    ctx.fillStyle = "#ff3fa4";
    ctx.fillRect(510, 294, 260, 2);
    menu(["DESCEND", "HOW TO PLAY"], 386);
    text(
      "↑ ↓  SELECT     ENTER  CONFIRM     M  MUTE",
      640,
      648,
      15,
      "#4a6068",
      "center",
    );
  }
  if (state.screen === "howto") {
    ctx.fillStyle = "rgba(11,20,24,.82)";
    ctx.fillRect(0, 0, 1280, 720);
    panel(170, 76, 940, 574);
    text("HOW TO PLAY", 640, 128, 34, "#54e6bd", "center");
    const lines = [
      "CUT THE WORM APART BEFORE IT REACHES YOUR BAND.",
      "MOVE  ARROWS / WASD     FIRE  SPACE     PAUSE  P / ESC",
      "WORM IMPACTS CHARGE NODES. SHOOT A CRITICAL NODE TO",
      "CHAIN-ARC THROUGH NEARBY CHARGED NODES AND FRY THE WORM.",
      "DIRECT WORM KILLS LEAVE NEW NODES — THE FIELD THICKENS.",
      "CRITICAL NODES ARE WEAPONS, BUT THEY ALSO MAKE WORMS DIVE.",
      "",
      "GLITCH  eats nodes   •   DROPPER  reseeds empty lanes",
      "CORRUPTOR  slams nodes straight to critical",
    ];
    lines.forEach((l, i) =>
      text(
        l,
        640,
        202 + i * 39,
        i === 0 ? 19 : 17,
        i === 0 ? "#dfeef0" : i >= 7 ? "#ffb43a" : "#7f9aa0",
        "center",
      ),
    );
    text("ENTER / ESC  —  RETURN", 640, 607, 18, "#54e6bd", "center");
  }
  if (state.screen === "playing" && state.phase !== "active") {
    ctx.fillStyle = "rgba(11,20,24,.55)";
    ctx.fillRect(0, 80, 1280, 640);
    text(
      state.phase === "banner" ? `LEVEL ${state.level}` : "SIGNAL LOST",
      640,
      360,
      46,
      "#e6fff7",
      "center",
    );
    text(
      state.phase === "banner" ? "THREAD INCOMING" : "RECOMPILING CURSOR",
      640,
      400,
      18,
      "#54e6bd",
      "center",
    );
  }
  if (state.screen === "paused") {
    ctx.fillStyle = "rgba(3,8,10,.7)";
    ctx.fillRect(0, 0, 1280, 720);
    panel(430, 185, 420, 350);
    text("PAUSED", 640, 248, 42, "#dfeef0", "center");
    menu(["RESUME", "RESTART", "QUIT TO MENU"], 335);
  }
  if (state.screen === "gameover" || state.screen === "victory") {
    ctx.fillStyle = "rgba(3,8,10,.84)";
    ctx.fillRect(0, 0, 1280, 720);
    panel(350, 118, 580, 490);
    text(
      state.screen === "victory" ? "CIRCUIT CLEAN" : "SIGNAL SEVERED",
      640,
      192,
      44,
      state.screen === "victory" ? "#54e6bd" : "#ff5a3c",
      "center",
    );
    text(
      state.screen === "victory" ? "VICTORY" : "GAME OVER",
      640,
      235,
      18,
      "#7f9aa0",
      "center",
    );
    text(
      `FINAL SCORE  ${String(state.score).padStart(6, "0")}`,
      640,
      320,
      26,
      "#dfeef0",
      "center",
    );
    text(
      `LEVEL REACHED  ${state.reachedLevel} / 12`,
      640,
      362,
      18,
      "#7f9aa0",
      "center",
    );
    if (state.screen === "victory")
      text(
        `LIVES REMAINING  ${state.lives}`,
        640,
        398,
        18,
        "#7f9aa0",
        "center",
      );
    menu(["PLAY AGAIN", "MENU"], 480);
  }
  if (state.overlay) drawOverlay();
}
function drawOverlay() {
  const snap = snapshot();
  const wormLines = snap.worms.map((w, i) => {
    const h = w.segments[0],
      head = h ? `${h.c},${h.r}` : "-";
    return `worm${i} len=${w.segments.length} head=${head} dh=${w.dh} dv=${w.dv} dive=${w.diving}`;
  });
  const lines = [
    `${snap.screen} / ${snap.phase}  t=${snap.simTime.toFixed(2)}`,
    `score ${snap.score}  lives ${snap.lives}  level ${snap.level}  nodes ${snap.nodes.length}`,
    `cursor (${snap.cursor.x.toFixed(1)}, ${snap.cursor.y.toFixed(1)}) invuln=${snap.cursor.invulnerable}`,
    ...wormLines,
    ...snap.foes.map((f) => `${f.kind} (${f.x.toFixed(1)},${f.y.toFixed(1)})`),
  ];
  ctx.fillStyle = "rgba(0,0,0,.82)";
  ctx.fillRect(8, 88, 610, 18 + lines.length * 19);
  lines.forEach((l, i) => text(l, 18, 108 + i * 19, 14, "#b8ffe6"));
}

function oneShot(code) {
  if (code === "Backquote") {
    state.overlay = !state.overlay;
    return;
  }
  if (code === "KeyM") {
    state.muted = !state.muted;
    return;
  }
  if (state.screen === "title") {
    if (["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(code))
      state.menuIndex = 1 - state.menuIndex;
    else if (["Enter", "Space"].includes(code))
      state.menuIndex === 0 ? startRun() : (state.screen = "howto");
    return;
  }
  if (state.screen === "howto") {
    if (["Enter", "Space", "Escape"].includes(code)) {
      state.screen = "title";
      state.menuIndex = 0;
    }
    return;
  }
  if (state.screen === "playing" && ["Escape", "KeyP"].includes(code)) {
    state.screen = "paused";
    state.menuIndex = 0;
    return;
  }
  if (state.screen === "paused") {
    if (["ArrowUp", "KeyW"].includes(code))
      state.menuIndex = (state.menuIndex + 2) % 3;
    else if (["ArrowDown", "KeyS"].includes(code))
      state.menuIndex = (state.menuIndex + 1) % 3;
    else if (["Escape", "KeyP"].includes(code)) {
      state.screen = "playing";
    } else if (["Enter", "Space"].includes(code)) {
      if (state.menuIndex === 0) state.screen = "playing";
      else if (state.menuIndex === 1) startRun();
      else {
        state.screen = "title";
        state.menuIndex = 0;
      }
    }
    return;
  }
  if (["gameover", "victory"].includes(state.screen)) {
    if (["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(code))
      state.menuIndex = 1 - state.menuIndex;
    else if (["Enter", "Space"].includes(code))
      state.menuIndex === 0
        ? startRun()
        : ((state.screen = "title"), (state.menuIndex = 0));
  }
}
function down(code) {
  if (!state.keys.has(code)) oneShot(code);
  state.keys.add(code);
  if (
    code === "Space" &&
    state.screen === "playing" &&
    state.phase === "active" &&
    state.fireClock <= 0
  ) {
    if (fire()) state.fireClock = 0.15;
  }
}
addEventListener("keydown", (e) => {
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
      e.code,
    )
  )
    e.preventDefault();
  down(e.code);
});
addEventListener("keyup", (e) => state.keys.delete(e.code));
canvas.focus();
function snapshot() {
  return {
    version: 1,
    screen: state.screen,
    phase: state.phase,
    menuIndex: state.menuIndex,
    score: state.score,
    lives: state.lives,
    level: state.level,
    reachedLevel: state.reachedLevel,
    muted: state.muted,
    wormStepInterval: interval(),
    cursor: { ...state.cursor },
    nodes: [...state.nodes.values()].map((n) => ({ ...n })),
    worms: state.worms.map((w) => ({
      segments: w.segments.map((s) => ({ ...s })),
      dh: w.dh,
      dv: w.dv,
      diving: w.diving,
    })),
    foes: state.foes.map((f) => ({
      kind: f.kind,
      x: f.x,
      y: f.y,
      vx: f.vx,
      vy: f.vy,
      firstHit: f.firstHit,
    })),
    bolts: state.bolts.map((b) => ({ ...b })),
    arcs: state.arcs.map(({ x1, y1, x2, y2 }) => ({ x1, y1, x2, y2 })),
    simTime: state.simTime,
  };
}
function assertInt(n, name) {
  if (!Number.isInteger(n)) throw Error(`${name} must be an integer`);
}
window.__wireworm = {
  version: 1,
  reset(opt = {}) {
    seed = Number(opt.seed ?? 0x51a7e);
    rngState = seed >>> 0;
    Object.assign(state, {
      screen: "title",
      phase: "active",
      menuIndex: 0,
      score: 0,
      lives: 3,
      level: 1,
      reachedLevel: 1,
      simTime: 0,
      autoStep: false,
      nodes: new Map(),
      worms: [],
      foes: [],
      bolts: [],
      arcs: [],
      cursor: { x: 640, y: 688, invulnerable: false },
    });
  },
  step(ticks) {
    assertInt(ticks, "ticks");
    if (ticks < 0) throw Error("ticks must be non-negative");
    state.autoStep = false;
    for (let i = 0; i < ticks; i++) fixedStep();
  },
  snapshot,
  setAutoStep(v) {
    state.autoStep = !!v;
  },
  enterPlay,
  startRun,
  setLevel(n) {
    assertInt(n, "level");
    if (n < 1 || n > 12) throw Error("level must be 1..12");
    state.level = state.reachedLevel = n;
    newWorm();
  },
  setScore(n) {
    state.score = Number(n);
  },
  setLives(n) {
    state.lives = Number(n);
  },
  setCursor(x, y) {
    state.cursor.x = clamp(Number(x), 16, 1264);
    state.cursor.y = clamp(Number(y), 672, 704);
  },
  setNode(c, r, ch) {
    assertInt(c, "c");
    assertInt(r, "r");
    assertInt(ch, "charge");
    if (!valid(c, r) || ch > 3) throw Error("invalid node");
    if (ch < 0) state.nodes.delete(key(c, r));
    else state.nodes.set(key(c, r), { c, r, charge: ch });
  },
  clearField() {
    state.nodes.clear();
  },
  setWorm(spec) {
    state.worms = [
      {
        segments: spec.segments.map((s) => ({ c: s.c, r: s.r })),
        dh: spec.dh ?? 1,
        dv: spec.dv ?? 1,
        diving: false,
      },
    ];
  },
  spawnFoe,
  fire,
  keyDown: down,
  keyUp(code) {
    state.keys.delete(code);
  },
  press(code) {
    down(code);
    state.keys.delete(code);
  },
};
let last = performance.now(),
  acc = 0;
function loop(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.autoStep) {
    acc += elapsed;
    while (acc >= DT) {
      fixedStep();
      acc -= DT;
    }
  }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
