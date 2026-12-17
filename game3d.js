(() => {
'use strict';

const WORLD = { w: 2600, h: 1800 };
const GRID_CELL = 48;
const MAX_CROWD = 3000;

const el = id => document.getElementById(id);
const canvas = el('c');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1);
renderer.setSize(innerWidth, innerHeight);
addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0b12);
scene.fog = new THREE.Fog(0x0b0b12, 90, 260);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
const CAM_OFFSET = new THREE.Vector3(0, 46, 34);

scene.add(new THREE.HemisphereLight(0xcfd4ff, 0x1a1420, 1.0));
const sun = new THREE.DirectionalLight(0xfff2d8, 1.1);
sun.position.set(120, 220, 80);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD.w, WORLD.h),
  new THREE.MeshStandardMaterial({ color: 0x14141f, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(WORLD.w / 2, 0, WORLD.h / 2);
scene.add(ground);

const grid = new THREE.GridHelper(Math.max(WORLD.w, WORLD.h), Math.max(WORLD.w, WORLD.h) / 100, 0x23233a, 0x1a1a2c);
grid.position.set(WORLD.w / 2, 0.02, WORLD.h / 2);
scene.add(grid);

const borderMat = new THREE.MeshBasicMaterial({ color: 0x2a2a3e });
[[WORLD.w, 1, 0, -2], [WORLD.w, 1, 0, WORLD.h + 2], [1, WORLD.h, -2, 0], [1, WORLD.h, WORLD.w + 2, 0]].forEach(([w, d, ox, oz]) => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), borderMat);
  wall.position.set(WORLD.w / 2 + ox, 1.5, WORLD.h / 2 + oz);
  scene.add(wall);
});

const player = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffd75e, emissive: 0x574510, roughness: 0.4 });
player.add(new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 2.4, 6, 14), bodyMat));
const swordMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0x6b6248, roughness: 0.3 });
const sword = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 7), swordMat);
sword.position.set(0, 0.6, 4.6);
player.add(sword);
scene.add(player);

const slashMat = new THREE.MeshBasicMaterial({ color: 0xfff0b4, transparent: true, opacity: 0, side: THREE.DoubleSide });
const slash = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.7, 8, 40, 2.3), slashMat);
slash.rotation.x = -Math.PI / 2;
const slashGroup = new THREE.Group();
slashGroup.add(slash);
scene.add(slashGroup);

const ultMat = new THREE.MeshBasicMaterial({ color: 0xffd75e, transparent: true, opacity: 0, side: THREE.DoubleSide });
const ultRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), ultMat);
ultRing.rotation.x = -Math.PI / 2;
scene.add(ultRing);

const soldierMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
const soldiers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.8, 1.1), soldierMat, MAX_CROWD);
soldiers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(soldiers);
const champMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
const champs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 3.4, 1.9), champMat, 200);
champs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(champs);
for (let i = 0; i < MAX_CROWD; i++) soldiers.setColorAt(i, new THREE.Color(0x8f3a34));
for (let i = 0; i < 200; i++) champs.setColorAt(i, new THREE.Color(0xd15b3c));

const MAX_PARTICLES = 1600;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAX_PARTICLES * 3).fill(-9999);
const pCol = new Float32Array(MAX_PARTICLES * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, opacity: 0.95 }));
scene.add(points);
const particles = [];

const state = {
  over: false, time: 0,
  kills: 0, wave: 0, combo: 0, comboTimer: 0, bestCombo: 0,
  ultCharge: 0, ultReady: false, shake: 0,
  attackHeld: false, spawnTimer: 3, intro: 6,
};
let p, enemies, shockwaves, floaters, cam;

function reset() {
  p = { x: WORLD.w / 2, z: WORLD.h / 2, r: 1.8, hp: 100, maxHp: 100, speed: 30,
        aim: 0, atkCd: 0, atkAnim: 0, flash: 0 };
  enemies = [];
  shockwaves = [];
  floaters = [];
  particles.length = 0;
  cam = new THREE.Vector3(p.x, 0, p.z);
  player.position.set(p.x, 2.8, p.z);
  state.over = false; state.time = 0;
  state.kills = 0; state.wave = 0; state.combo = 0; state.comboTimer = 0;
  state.bestCombo = 0; state.ultCharge = 0; state.ultReady = false;
  state.shake = 0; state.spawnTimer = 3; state.intro = 6;
  el('gameover').style.display = 'none';
  spawnWave();
}

const keys = {};
const mouse = { x: 0, y: 0, ndc: new THREE.Vector2() };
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

const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.4);
const aimPoint = new THREE.Vector3();

function spawnEnemy(champ) {
  const a = Math.random() * Math.PI * 2;
  const dist = 75 + Math.random() * 55;
  const x = Math.max(5, Math.min(WORLD.w - 5, p.x + Math.cos(a) * dist));
  const z = Math.max(5, Math.min(WORLD.h - 5, p.z + Math.sin(a) * dist));
  enemies.push({
    x, z, vx: 0, vz: 0,
    r: champ ? 2.6 : 1.4,
    hp: champ ? 14 + state.wave : 2,
    maxHp: champ ? 14 + state.wave : 2,
    speed: champ ? 8.5 + Math.random() * 2 : 11 + Math.random() * 5,
    dmg: champ ? 16 : 6,
    champ: !!champ,
    atkCd: 0, flash: 0, wobble: Math.random() * Math.PI * 2,
  });
}

function spawnWave() {
  state.wave++;
  const count = Math.min(30 + state.wave * 14, 220);
  const champChance = Math.min(0.02 + state.wave * 0.015, 0.12);
  for (let i = 0; i < count; i++) spawnEnemy(Math.random() < champChance);
  floaters.push({ txt: 'VAGUE ' + state.wave, life: 2, color: '#ff8a5c' });
}

function fireUlt() {
  state.ultReady = false; state.ultCharge = 0;
  shockwaves.push({ x: p.x, z: p.z, r: 0, max: 68 });
  state.shake = 2.4;
  floaters.push({ txt: 'FUREUR ZAMPIRI !', life: 1.6, color: '#ffd75e' });
}

function burst(x, z, champ) {
  const n = champ ? 14 : 7;
  for (let i = 0; i < n; i++) {
    if (particles.length >= MAX_PARTICLES) break;
    const a = Math.random() * Math.PI * 2, s = 6 + Math.random() * 22;
    particles.push({ x, y: 1 + Math.random() * 2, z, vx: Math.cos(a) * s, vy: 4 + Math.random() * 10, vz: Math.sin(a) * s,
                     life: 0.5 + Math.random() * 0.45, c: champ ? [0.82, 0.36, 0.24] : [0.56, 0.23, 0.2] });
  }
}

function killEnemy(e, i) {
  enemies.splice(i, 1);
  state.kills++;
  state.combo++;
  state.comboTimer = 2;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  state.ultCharge = Math.min(state.ultCharge + 1, 60);
  if (state.ultCharge >= 60) state.ultReady = true;
  burst(e.x, e.z, e.champ);
  if (state.combo % 25 === 0) floaters.push({ txt: 'COMBO x' + state.combo + ' !', life: 1.4, color: '#7ef0c0' });
}

function hurtPlayer(dmg) {
  if (p.flash > 0) return;
  p.hp -= dmg;
  p.flash = 0.6;
  state.shake = Math.max(state.shake, 1.1);
  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    el('go-kills').textContent = 'Ennemis fauchés : ' + state.kills;
    el('go-combo').textContent = 'Meilleur combo : x' + state.bestCombo;
    el('go-wave').textContent = 'Vagues survécues : ' + (state.wave - 1);
    el('gameover').style.display = 'flex';
  }
}

let sgrid;
function buildGrid() {
  sgrid = new Map();
  const cols = Math.ceil(WORLD.w / GRID_CELL);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const k = Math.floor(e.x / GRID_CELL) + Math.floor(e.z / GRID_CELL) * cols;
    let arr = sgrid.get(k);
    if (!arr) { arr = []; sgrid.set(k, arr); }
    arr.push(i);
  }
}

function neighbors(x, z, cb) {
  const cols = Math.ceil(WORLD.w / GRID_CELL);
  const cx = Math.floor(x / GRID_CELL), cz = Math.floor(z / GRID_CELL);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const arr = sgrid.get(cx + dx + (cz + dz) * cols);
    if (arr) for (const i of arr) cb(enemies[i], i);
  }
}

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const baseSoldier = new THREE.Color(0x8f3a34);
const baseChamp = new THREE.Color(0xd15b3c);
const white = new THREE.Color(0xffffff);

function update(dt) {
  state.time += dt;
  if (state.intro > 0) { state.intro -= dt; if (state.intro <= 0) el('intro').style.display = 'none'; }
  state.shake = Math.max(0, state.shake - dt * 9);
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }

  mouse.ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(mouse.ndc, camera);
  if (raycaster.ray.intersectPlane(aimPlane, aimPoint)) {
    p.aim = Math.atan2(aimPoint.z - p.z, aimPoint.x - p.x);
  }

  p.atkCd = Math.max(0, p.atkCd - dt);
  p.atkAnim = Math.max(0, p.atkAnim - dt * 4);
  p.flash = Math.max(0, p.flash - dt);

  let mx = 0, mz = 0;
  if (keys.KeyW || keys.ArrowUp || keys.KeyZ) mz -= 1;
  if (keys.KeyS || keys.ArrowDown) mz += 1;
  if (keys.KeyA || keys.ArrowLeft || keys.KeyQ) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  const ml = Math.hypot(mx, mz) || 1;
  p.x = Math.max(4, Math.min(WORLD.w - 4, p.x + (mx / ml) * p.speed * dt));
  p.z = Math.max(4, Math.min(WORLD.h - 4, p.z + (mz / ml) * p.speed * dt));
  player.position.set(p.x, 2.8, p.z);
  player.rotation.y = -p.aim + Math.PI / 2;

  if ((state.attackHeld || keys.Space || keys.KeyJ) && p.atkCd <= 0 && !state.over) {
    p.atkCd = 0.32;
    p.atkAnim = 1;
    slashGroup.position.set(p.x, 1.2, p.z);
    slashGroup.rotation.y = p.aim;
    state.shake = Math.max(state.shake, 0.35);
    buildGrid();
    neighbors(p.x, p.z, (e, i) => {
      if (e.hp <= 0) return;
      const dx = e.x - p.x, dz = e.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 11 + e.r) return;
      const da = Math.atan2(dz, dx);
      let diff = da - p.aim;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 1.15) return;
      e.hp -= 3;
      e.flash = 0.15;
      const kb = e.champ ? 16 : 38;
      e.vx += (dx / (d || 1)) * kb;
      e.vz += (dz / (d || 1)) * kb;
      if (e.hp <= 0) killEnemy(e, i);
    });
  }
  slashMat.opacity = p.atkAnim * 0.9;
  slash.scale.setScalar(1 + (1 - p.atkAnim) * 0.35);

  buildGrid();

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.flash = Math.max(0, e.flash - dt);
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.wobble += dt * 6;
    const dx = p.x - e.x, dz = p.z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    e.vx += (dx / d) * e.speed * dt * 4;
    e.vz += (dz / d) * e.speed * dt * 4;
    let sx = 0, sz = 0;
    neighbors(e.x, e.z, o => {
      if (o === e) return;
      const ox = e.x - o.x, oz = e.z - o.z;
      const od = Math.hypot(ox, oz);
      const min = e.r + o.r + 0.4;
      if (od > 0 && od < min) {
        const push = (min - od) / min;
        sx += (ox / od) * push;
        sz += (oz / od) * push;
      }
    });
    e.vx += sx * 60;
    e.vz += sz * 60;
    const damp = Math.pow(0.004, dt);
    e.vx *= damp; e.vz *= damp;
    e.x = Math.max(2, Math.min(WORLD.w - 2, e.x + e.vx * dt));
    e.z = Math.max(2, Math.min(WORLD.h - 2, e.z + e.vz * dt));
    if (d < e.r + p.r && e.atkCd <= 0 && !state.over) {
      e.atkCd = 1;
      hurtPlayer(e.dmg);
      e.vx -= (dx / d) * 22;
      e.vz -= (dz / d) * 22;
    }
  }

  for (let s = shockwaves.length - 1; s >= 0; s--) {
    const w = shockwaves[s];
    w.r += 95 * dt;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const d = Math.hypot(e.x - w.x, e.z - w.z);
      if (d < w.r && d > w.r - 8) {
        e.hp = 0;
        const a = Math.atan2(e.z - w.z, e.x - w.x);
        e.vx += Math.cos(a) * 55;
        e.vz += Math.sin(a) * 55;
        killEnemy(e, i);
      }
    }
    if (w.r > w.max) shockwaves.splice(s, 1);
  }
  const w = shockwaves[shockwaves.length - 1];
  if (w) {
    ultRing.position.set(w.x, 0.3, w.z);
    ultRing.scale.setScalar(w.r);
    ultMat.opacity = 1 - w.r / w.max;
  } else {
    ultMat.opacity = 0;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life -= dt;
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    q.vy -= 30 * dt;
    if (q.y < 0.2) { q.y = 0.2; q.vy = 0; q.vx *= 0.8; q.vz *= 0.8; }
    if (q.life <= 0) { particles[i] = particles[particles.length - 1]; particles.pop(); }
  }
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (i < particles.length) {
      const q = particles[i];
      pPos[i * 3] = q.x; pPos[i * 3 + 1] = q.y; pPos[i * 3 + 2] = q.z;
      pCol[i * 3] = q.c[0]; pCol[i * 3 + 1] = q.c[1]; pCol[i * 3 + 2] = q.c[2];
    } else {
      pPos[i * 3 + 1] = -9999;
    }
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;

  cam.x += (p.x - cam.x) * Math.min(1, dt * 6);
  cam.z += (p.z - cam.z) * Math.min(1, dt * 6);
  camera.position.set(
    cam.x + CAM_OFFSET.x + (Math.random() - 0.5) * state.shake,
    CAM_OFFSET.y + (Math.random() - 0.5) * state.shake,
    cam.z + CAM_OFFSET.z + (Math.random() - 0.5) * state.shake
  );
  camera.lookAt(cam.x, 0, cam.z);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0 && enemies.length < MAX_CROWD - 250) {
    state.spawnTimer = Math.max(3.5, 8 - state.wave * 0.4);
    spawnWave();
  }
}

let ns = 0, nc = 0;
function render() {
  ns = 0; nc = 0;
  for (const e of enemies) {
    const mesh = e.champ ? champs : soldiers;
    const idx = e.champ ? nc++ : ns++;
    dummy.position.set(e.x, e.champ ? 1.7 : 0.9, e.z);
    dummy.rotation.set(0, Math.atan2(e.vx, e.vz), Math.sin(e.wobble) * 0.15);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    tmpColor.copy(e.champ ? baseChamp : baseSoldier);
    if (e.flash > 0) tmpColor.copy(white);
    else if (e.hp < e.maxHp && e.champ) tmpColor.lerp(white, 0.4 * (1 - e.hp / e.maxHp));
    mesh.setColorAt(idx, tmpColor);
  }
  soldiers.count = ns;
  champs.count = nc;
  soldiers.instanceMatrix.needsUpdate = true;
  champs.instanceMatrix.needsUpdate = true;
  if (soldiers.instanceColor) soldiers.instanceColor.needsUpdate = true;
  if (champs.instanceColor) champs.instanceColor.needsUpdate = true;

  renderer.render(scene, camera);

  el('hp').style.width = (100 * p.hp / p.maxHp) + '%';
  el('hp-label').textContent = Math.ceil(p.hp) + ' / ' + p.maxHp;
  const ult = el('ult');
  ult.style.width = (100 * state.ultCharge / 60) + '%';
  ult.classList.toggle('ready', state.ultReady);
  el('ult-label').textContent = state.ultReady ? 'FUREUR PRÊTE — [E]' : 'Fureur ' + state.ultCharge + ' / 60';
  el('kills').textContent = 'Fauchés : ' + state.kills;
  el('wave').textContent = 'Vague ' + state.wave;
  el('combo').style.visibility = state.combo > 1 ? 'visible' : 'hidden';
  if (state.combo > 1) el('combo').textContent = 'COMBO x' + state.combo;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

reset();
el('intro').style.display = 'block';
requestAnimationFrame(loop);

})();
