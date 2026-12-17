(() => {
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;
function resize() { W = canvas.width = innerWidth; H = canvas.height = innerHeight; }
addEventListener('resize', resize);
resize();

const WORLD = { w: 2600, h: 1800 };
const GRID_CELL = 48;

const state = {
  over: false, started: false, time: 0,
  kills: 0, wave: 0, combo: 0, comboTimer: 0, bestCombo: 0,
  ultCharge: 0, ultReady: false, shake: 0,
  attackHeld: false, spawnTimer: 4, intro: 6,
};
let player, enemies, particles, floaters, shockwaves, cam;

function reset() {
  player = {
    x: WORLD.w / 2, y: WORLD.h / 2, vx: 0, vy: 0,
    r: 20, hp: 100, maxHp: 100, speed: 270,
    aim: 0, atkCd: 0, atkAnim: 0, flash: 0,
  };
  enemies = [];
  particles = [];
  floaters = [];
  shockwaves = [];
  cam = { x: player.x, y: player.y };
  state.over = false; state.started = true; state.time = 0;
  state.kills = 0; state.wave = 0; state.combo = 0; state.comboTimer = 0;
  state.bestCombo = 0; state.ultCharge = 0; state.ultReady = false;
  state.shake = 0; state.spawnTimer = 3; state.intro = 6;
  spawnWave();
}

const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyR' && state.over) reset();
  if ((e.code === 'KeyE' || e.code === 'KeyK') && state.ultReady && !state.over) fireUlt();
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => { if (state.over) reset(); else state.attackHeld = true; });
addEventListener('mouseup', () => { state.attackHeld = false; });
canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
const mouse = { x: W / 2, y: H / 2 };

function spawnEnemy(champ) {
  const a = Math.random() * Math.PI * 2;
  const dist = 700 + Math.random() * 500;
  const x = Math.max(30, Math.min(WORLD.w - 30, player.x + Math.cos(a) * dist));
  const y = Math.max(30, Math.min(WORLD.h - 30, player.y + Math.sin(a) * dist));
  enemies.push({
    x, y, vx: 0, vy: 0,
    r: champ ? 17 : 10,
    hp: champ ? 14 + state.wave : 2,
    maxHp: champ ? 14 + state.wave : 2,
    speed: champ ? 75 + Math.random() * 20 : 95 + Math.random() * 45,
    dmg: champ ? 16 : 6,
    champ: !!champ,
    atkCd: 0, flash: 0, wobble: Math.random() * Math.PI * 2,
  });
}

function spawnWave() {
  state.wave++;
  const count = Math.min(30 + state.wave * 12, 140);
  const champChance = Math.min(0.02 + state.wave * 0.015, 0.12);
  for (let i = 0; i < count; i++) spawnEnemy(Math.random() < champChance);
  floaters.push({ x: player.x, y: player.y - 70, txt: 'VAGUE ' + state.wave, life: 2, size: 30, color: '#ff8a5c' });
}

function fireUlt() {
  state.ultReady = false; state.ultCharge = 0;
  shockwaves.push({ x: player.x, y: player.y, r: 0, max: 620 });
  state.shake = 22;
  floaters.push({ x: player.x, y: player.y - 80, txt: 'FUREUR ZAMPIRI !', life: 1.6, size: 34, color: '#ffd75e' });
}

function killEnemy(e, i) {
  enemies.splice(i, 1);
  state.kills++;
  state.combo++;
  state.comboTimer = 2;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  state.ultCharge = Math.min(state.ultCharge + 1, 60);
  if (state.ultCharge >= 60) state.ultReady = true;
  for (let p = 0; p < 6; p++) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 220;
    particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, r: 2 + Math.random() * 3, color: e.champ ? '#d15b3c' : '#8f3a34' });
  }
  if (state.combo > 0 && state.combo % 25 === 0) {
    floaters.push({ x: player.x, y: player.y - 60, txt: 'COMBO x' + state.combo + ' !', life: 1.4, size: 26, color: '#7ef0c0' });
  }
}

function hurtPlayer(dmg) {
  if (player.flash > 0) return;
  player.hp -= dmg;
  player.flash = 0.6;
  state.shake = Math.max(state.shake, 10);
  if (player.hp <= 0) {
    player.hp = 0;
    state.over = true;
  }
}

let grid;
function buildGrid() {
  grid = new Map();
  const cols = Math.ceil(WORLD.w / GRID_CELL);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const k = Math.floor(e.x / GRID_CELL) + Math.floor(e.y / GRID_CELL) * cols;
    let arr = grid.get(k);
    if (!arr) { arr = []; grid.set(k, arr); }
    arr.push(i);
  }
}

function neighbors(x, y, cb) {
  const cols = Math.ceil(WORLD.w / GRID_CELL);
  const cx = Math.floor(x / GRID_CELL), cy = Math.floor(y / GRID_CELL);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const arr = grid.get(cx + dx + (cy + dy) * cols);
    if (arr) for (const i of arr) cb(enemies[i], i);
  }
}

function update(dt) {
  state.time += dt;
  if (state.intro > 0) state.intro -= dt;
  state.shake = Math.max(0, state.shake - dt * 40);
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }

  const aim = Math.atan2(mouse.y - H / 2, mouse.x - W / 2);
  player.aim = aim;
  player.atkCd = Math.max(0, player.atkCd - dt);
  player.atkAnim = Math.max(0, player.atkAnim - dt * 4);
  player.flash = Math.max(0, player.flash - dt);

  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp || keys.KeyZ) my -= 1;
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft || keys.KeyQ) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  const ml = Math.hypot(mx, my) || 1;
  player.x = Math.max(30, Math.min(WORLD.w - 30, player.x + (mx / ml) * player.speed * dt));
  player.y = Math.max(30, Math.min(WORLD.h - 30, player.y + (my / ml) * player.speed * dt));

  if ((state.attackHeld || keys.Space || keys.KeyJ) && player.atkCd <= 0 && !state.over) {
    player.atkCd = 0.32;
    player.atkAnim = 1;
    state.shake = Math.max(state.shake, 3);
    buildGrid();
    neighbors(player.x, player.y, (e, i) => {
      if (e.hp <= 0) return;
      const dx = e.x - player.x, dy = e.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 110 + e.r) return;
      const da = Math.atan2(dy, dx);
      let diff = da - aim;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 1.15) return;
      e.hp -= 3;
      e.flash = 0.15;
      const kb = e.champ ? 180 : 420;
      e.vx += (dx / (d || 1)) * kb;
      e.vy += (dy / (d || 1)) * kb;
      if (e.hp <= 0) killEnemy(e, i);
    });
  }

  buildGrid();

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.flash = Math.max(0, e.flash - dt);
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.wobble += dt * 6;
    const dx = player.x - e.x, dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx += (dx / d) * e.speed * dt * 4;
    e.vy += (dy / d) * e.speed * dt * 4;
    let sx = 0, sy = 0;
    neighbors(e.x, e.y, o => {
      if (o === e) return;
      const ox = e.x - o.x, oy = e.y - o.y;
      const od = Math.hypot(ox, oy);
      const min = e.r + o.r + 2;
      if (od > 0 && od < min) {
        const push = (min - od) / min;
        sx += (ox / od) * push;
        sy += (oy / od) * push;
      }
    });
    e.vx += sx * 900;
    e.vy += sy * 900;
    e.vx *= Math.pow(0.0035, dt);
    e.vy *= Math.pow(0.0035, dt);
    e.x = Math.max(10, Math.min(WORLD.w - 10, e.x + e.vx * dt));
    e.y = Math.max(10, Math.min(WORLD.h - 10, e.y + e.vy * dt));
    if (d < e.r + player.r && e.atkCd <= 0 && !state.over) {
      e.atkCd = 1;
      hurtPlayer(e.dmg);
      e.vx -= (dx / d) * 300;
      e.vy -= (dy / d) * 300;
    }
  }

  for (let s = shockwaves.length - 1; s >= 0; s--) {
    const w = shockwaves[s];
    w.r += 950 * dt;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const d = Math.hypot(e.x - w.x, e.y - w.y);
      if (d < w.r && d > w.r - 60) {
        e.hp = 0;
        const a = Math.atan2(e.y - w.y, e.x - w.x);
        e.vx += Math.cos(a) * 700;
        e.vy += Math.sin(a) * 700;
        killEnemy(e, i);
      }
    }
    if (w.r > w.max) shockwaves.splice(s, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }

  cam.x += (player.x - cam.x) * Math.min(1, dt * 6);
  cam.y += (player.y - cam.y) * Math.min(1, dt * 6);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0 && enemies.length < 650) {
    state.spawnTimer = Math.max(3.5, 8 - state.wave * 0.4);
    spawnWave();
  }
}

function draw() {
  ctx.fillStyle = '#0b0b12';
  ctx.fillRect(0, 0, W, H);

  const shx = (Math.random() - 0.5) * state.shake;
  const shy = (Math.random() - 0.5) * state.shake;
  const ox = W / 2 - cam.x + shx;
  const oy = H / 2 - cam.y + shy;

  ctx.save();
  ctx.translate(ox, oy);

  const gs = 100;
  ctx.strokeStyle = '#161622';
  ctx.lineWidth = 1;
  const x0 = Math.max(0, Math.floor((cam.x - W / 2) / gs) * gs);
  const x1 = Math.min(WORLD.w, cam.x + W / 2 + gs);
  const y0 = Math.max(0, Math.floor((cam.y - H / 2) / gs) * gs);
  const y1 = Math.min(WORLD.h, cam.y + H / 2 + gs);
  ctx.beginPath();
  for (let x = x0; x <= x1; x += gs) { ctx.moveTo(x, Math.max(0, y0)); ctx.lineTo(x, y1); }
  for (let y = y0; y <= y1; y += gs) { ctx.moveTo(Math.max(0, x0), y); ctx.lineTo(x1, y); }
  ctx.stroke();
  ctx.strokeStyle = '#2a2a3e';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, WORLD.w, WORLD.h);

  ctx.fillStyle = '#3d2f28';
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;

  for (const w of shockwaves) {
    ctx.strokeStyle = 'rgba(255,215,94,' + (1 - w.r / w.max) + ')';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const e of enemies) {
    if (e.champ) {
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#d15b3c';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a2d1e';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffd75e';
      ctx.fillRect(e.x - e.r * 0.7, e.y - e.r - 8, e.r * 1.4, 4);
    } else {
      const wob = Math.sin(e.wobble) * 0.12;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(Math.atan2(e.vy, e.vx) + wob);
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#8f3a34';
      ctx.fillRect(-e.r * 0.6, -e.r * 0.6, e.r * 1.2, e.r * 1.2);
      ctx.strokeStyle = '#54231d';
      ctx.lineWidth = 2;
      ctx.strokeRect(-e.r * 0.6, -e.r * 0.6, e.r * 1.2, e.r * 1.2);
      ctx.restore();
    }
  }

  if (!state.over) {
    if (player.atkAnim > 0) {
      ctx.strokeStyle = 'rgba(255,240,180,' + player.atkAnim * 0.9 + ')';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 95, player.aim - 1.15, player.aim + 1.15);
      ctx.stroke();
    }
    ctx.fillStyle = player.flash > 0 ? '#ff5050' : '#ffd75e';
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff6d8';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + Math.cos(player.aim) * 34, player.y + Math.sin(player.aim) * 34);
    ctx.stroke();
  }

  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.font = 'bold ' + (f.size || 16) + 'px sans-serif';
    ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  ctx.fillStyle = 'rgba(10,10,18,0.85)';
  ctx.fillRect(20, H - 46, 320, 26);
  ctx.fillStyle = '#ff5e5e';
  ctx.fillRect(22, H - 44, 316 * (player.hp / player.maxHp), 22);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.strokeRect(22, H - 44, 316, 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(Math.ceil(player.hp) + ' / ' + player.maxHp, 30, H - 28);

  ctx.fillStyle = 'rgba(10,10,18,0.85)';
  ctx.fillRect(20, H - 84, 320, 30);
  ctx.fillStyle = state.ultReady ? '#ffd75e' : '#5a5a78';
  ctx.fillRect(22, H - 82, 316 * (state.ultCharge / 60), 26);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(state.ultReady ? 'FUREUR PRÊTE — [E]' : 'Fureur ' + state.ultCharge + ' / 60', 30, H - 63);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Fauchés : ' + state.kills, W - 24, 40);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Vague ' + state.wave, W - 24, 66);
  if (state.combo > 1) {
    ctx.fillStyle = '#7ef0c0';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('COMBO x' + state.combo, W - 24, 100);
  }

  if (state.intro > 0 && !state.over) {
    ctx.globalAlpha = Math.min(1, state.intro);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('LES ZAMPIRI', W / 2, H / 2 - 130);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText('Un contre mille. Ecrase-les tous.', W / 2, H / 2 - 92);
    ctx.fillText('ZQSD / Flèches : se déplacer — Clic / Espace : faucher — E : Fureur Zampiri', W / 2, H / 2 - 62);
    ctx.globalAlpha = 1;
  }

  if (state.over) {
    ctx.fillStyle = 'rgba(5,5,10,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5e5e';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('LES ZAMPIRI SONT TOMBÉS', W / 2, H / 2 - 60);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Ennemis fauchés : ' + state.kills, W / 2, H / 2);
    ctx.fillText('Meilleur combo : x' + state.bestCombo, W / 2, H / 2 + 36);
    ctx.fillText('Vagues survécues : ' + (state.wave - 1), W / 2, H / 2 + 72);
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('[R] pour se relever et recommencer', W / 2, H / 2 + 130);
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;
  if (state.started) update(dt);
  draw();
  requestAnimationFrame(loop);
}
reset();
requestAnimationFrame(loop);

})();
