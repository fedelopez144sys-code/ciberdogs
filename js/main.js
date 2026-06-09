// CYBERDOGS://3D — loop principal, estados, input, IA, HUD y tienda.

import * as THREE from 'three';
import { TILE, PLAYER_RADIUS, PLAYER_SPEED, PLAYER_RUN, PLAYER_MAX_HP, WEAPONS, ENEMIES, MISSIONS } from './config.js';
import { generateLevel, collideWithWalls } from './level.js';
import { buildDog, Enemy, Bullet, Particles, Pickup, buildExtractionPad } from './entities.js';
import { sfx } from './audio.js';

// ============ RENDER BÁSICO ============
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050208);
scene.fog = new THREE.Fog(0x050208, 30, 85);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);

scene.add(new THREE.AmbientLight(0x404060, 1.2));
const keyLight = new THREE.DirectionalLight(0x8888ff, 0.8);
keyLight.position.set(20, 40, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -50; keyLight.shadow.camera.right = 50;
keyLight.shadow.camera.top = 50; keyLight.shadow.camera.bottom = -50;
scene.add(keyLight);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ============ ESTADO GLOBAL ============
const S = {
  mode: 'boot',          // boot | title | shop | play | pause | end
  missionIdx: 0,
  cash: 0,
  hp: PLAYER_MAX_HP,
  weaponsOwned: new Set(['pistol']),
  ammo: { smg: 0, shotgun: 0, plasma: 0 },
  weapon: WEAPONS[0],
  kills: 0, totalKills: 0, totalCash: 0,
  level: null,
  enemies: [], bullets: [], pickups: [],
  exitPad: null,
  shootCool: 0,
  shake: 0,
  msgTimer: 0,
};

const dog = buildDog();
scene.add(dog.group);
dog.group.visible = false;

const particles = new Particles(scene);
const muzzleLight = new THREE.PointLight(0xffb000, 0, 10, 2);
scene.add(muzzleLight);

// ============ INPUT ============
const keys = {};
let mouseNDC = new THREE.Vector2();
let mouseDown = false;
const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2);
const aimPoint = new THREE.Vector3();

addEventListener('keydown', e => {
  keys[e.code] = true;
  sfx.unlock();
  handleMenuKeys(e);
  if (e.code === 'Escape' && (S.mode === 'play' || S.mode === 'pause')) togglePause();
  if (S.mode === 'play' && /Digit[1-4]/.test(e.code)) selectWeapon(+e.code.slice(5));
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => {
  mouseNDC.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
});
addEventListener('mousedown', e => { if (e.button === 0) { mouseDown = true; sfx.unlock(); } });
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
addEventListener('contextmenu', e => e.preventDefault());

// ============ UI HELPERS ============
const $ = id => document.getElementById(id);
const screens = ['boot-screen', 'title-screen', 'shop-screen', 'end-screen'];
function showScreen(id) {
  screens.forEach(s => $(s).classList.toggle('active', s === id));
  $('hud').classList.toggle('active', !id);
}
function hudMsg(text, color) {
  const d = document.createElement('div');
  d.textContent = text;
  if (color) d.style.color = color;
  const feed = $('msg-feed');
  feed.appendChild(d);
  while (feed.children.length > 4) feed.removeChild(feed.firstChild);
  setTimeout(() => d.remove(), 3300);
}
function updateHUD() {
  $('cash-val').textContent = S.cash;
  $('weapon-name').textContent = S.weapon.name;
  $('ammo-val').textContent = S.weapon.infinite ? '∞' : S.ammo[S.weapon.id];
  const pct = Math.max(0, S.hp) / PLAYER_MAX_HP * 100;
  const fill = $('hp-fill');
  fill.style.width = pct + '%';
  fill.classList.toggle('low', pct < 35);
  const left = S.enemies.filter(e => e.alive).length;
  $('objective-hud').textContent = left > 0
    ? `OBJETIVO: ELIMINAR ROBOTS [${left} RESTANTES]`
    : '✓ ZONA LIMPIA — DIRIGITE AL PAD DE EXTRACCIÓN';
}

// ============ BOOT (typewriter) ============
const BOOT_TEXT =
`PHOENIX BIOS v4.51PG — 640K OK
C:\\> CD CDOGS
C:\\CDOGS> CDOGS3D.EXE /vga /sb220

Cargando CYBERDOGS://3D ............ OK
Inicializando módulo canino ........ OK
Sintetizador SoundBlaster .......... OK
Contratos disponibles .............. 4

PRESIONÁ CUALQUIER TECLA`;
let bootI = 0;
function typeBoot() {
  if (S.mode !== 'boot') return;
  $('boot-text').textContent = BOOT_TEXT.slice(0, bootI) + '█';
  bootI += 2;
  if (bootI <= BOOT_TEXT.length) setTimeout(typeBoot, 14);
}
typeBoot();

// ============ MENÚ TÍTULO ============
let titleSel = 0;
function handleMenuKeys(e) {
  if (S.mode === 'boot') {
    S.mode = 'title';
    showScreen('title-screen');
    return;
  }
  if (S.mode === 'title') {
    const items = [...$('title-menu').children];
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      titleSel = (titleSel + (e.code === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((li, i) => li.classList.toggle('sel', i === titleSel));
      sfx.menu();
    } else if (e.code === 'Enter') {
      const action = items[titleSel].dataset.action;
      if (action === 'start') { resetCampaign(); openShop(); }
      else $('help-block').style.display = $('help-block').style.display === 'none' ? 'block' : 'none';
      sfx.menu();
    }
  } else if (S.mode === 'shop') {
    handleShopKeys(e);
  } else if (S.mode === 'end' && e.code === 'Enter') {
    S.mode = 'title';
    showScreen('title-screen');
    sfx.menu();
  }
}

function resetCampaign() {
  S.missionIdx = 0; S.cash = 0; S.hp = PLAYER_MAX_HP;
  S.weaponsOwned = new Set(['pistol']);
  S.ammo = { smg: 0, shotgun: 0, plasma: 0 };
  S.weapon = WEAPONS[0];
  S.kills = 0; S.totalKills = 0; S.totalCash = 0;
}

// ============ TIENDA ============
let shopSel = 0;
let shopItems = [];
function buildShopItems() {
  shopItems = [];
  for (const w of WEAPONS) {
    if (w.infinite) continue;
    if (!S.weaponsOwned.has(w.id)) {
      shopItems.push({ kind: 'weapon', w, label: w.name, price: w.price });
    } else {
      shopItems.push({ kind: 'ammo', w, label: `MUNICIÓN ${w.name} (+${w.ammoPack})`, price: w.ammoPrice });
    }
  }
  shopItems.push({ kind: 'med', label: 'BOTIQUÍN (salud completa)', price: 150 });
}
function renderShop() {
  const mission = MISSIONS[S.missionIdx];
  $('briefing-title').textContent = mission.title;
  $('briefing-text').innerHTML = mission.brief;
  $('shop-cash-val').textContent = S.cash;
  const tbody = $('shop-rows');
  tbody.innerHTML = '';
  shopItems.forEach((item, i) => {
    const tr = document.createElement('tr');
    if (i === shopSel) tr.classList.add('sel');
    const owned = item.kind === 'ammo' ? ` [${S.ammo[item.w.id]}]` :
                  item.kind === 'med' ? ` [HP ${Math.ceil(S.hp)}]` : '';
    tr.innerHTML = `<td>${item.label}</td><td class="owned">${owned}</td>` +
                   `<td class="price">$${item.price}</td>`;
    tbody.appendChild(tr);
  });
}
function openShop() {
  S.mode = 'shop';
  shopSel = 0;
  buildShopItems();
  renderShop();
  showScreen('shop-screen');
}
function handleShopKeys(e) {
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
    shopSel = (shopSel + (e.code === 'ArrowDown' ? 1 : -1) + shopItems.length) % shopItems.length;
    sfx.menu(); renderShop();
  } else if (e.code === 'Enter') {
    const item = shopItems[shopSel];
    if (S.cash < item.price) { sfx.deny(); return; }
    if (item.kind === 'weapon') {
      S.cash -= item.price;
      S.weaponsOwned.add(item.w.id);
      S.ammo[item.w.id] = item.w.startAmmo;
      buildShopItems();
    } else if (item.kind === 'ammo') {
      S.cash -= item.price;
      S.ammo[item.w.id] += item.w.ammoPack;
    } else {
      if (S.hp >= PLAYER_MAX_HP) { sfx.deny(); return; }
      S.cash -= item.price;
      S.hp = PLAYER_MAX_HP;
    }
    sfx.buy(); renderShop();
  } else if (e.code === 'Space') {
    startMission();
  }
}

// ============ MISIONES ============
function clearLevel() {
  if (S.level) { scene.remove(S.level.group); }
  if (S.exitPad) { scene.remove(S.exitPad.group); }
  S.enemies.forEach(e => scene.remove(e.mesh));
  S.bullets.forEach(b => scene.remove(b.mesh));
  S.pickups.forEach(p => scene.remove(p.mesh));
  S.enemies = []; S.bullets = []; S.pickups = [];
  particles.clear();
}
function startMission() {
  clearLevel();
  const mission = MISSIONS[S.missionIdx];
  S.level = generateLevel(mission, scene);
  S.exitPad = buildExtractionPad(S.level.exitPos, scene);
  S.level.enemySpots.forEach(({ type, pos }) => S.enemies.push(new Enemy(type, pos, scene)));
  S.level.lootSpots.forEach(pos => S.pickups.push(new Pickup('cash', pos, mission.lootValue, scene)));
  dog.group.position.copy(S.level.playerStart);
  dog.group.visible = true;
  S.kills = 0;
  S.mode = 'play';
  showScreen(null);
  updateHUD();
  hudMsg('>> MISIÓN INICIADA', '#ffb000');
  sfx.menu();
}
function endMission(won) {
  dog.group.visible = false;
  clearLevel();
  if (won && S.missionIdx < MISSIONS.length - 1) {
    S.missionIdx++;
    openShop();
    return;
  }
  // fin de campaña o muerte
  S.mode = 'end';
  const victory = won;
  $('end-title').textContent = victory ? 'MISIÓN CUMPLIDA' : 'K.I.A.';
  $('end-title').classList.toggle('win-title', victory);
  $('end-stats').innerHTML =
    `<div>ROBOTS DESTRUIDOS</div><div class="v">${S.totalKills}</div>` +
    `<div>CRÉDITOS RECAUDADOS</div><div class="v">$${S.totalCash}</div>` +
    `<div>CONTRATOS COMPLETADOS</div><div class="v">${S.missionIdx + (victory ? 1 : 0)}/${MISSIONS.length}</div>`;
  showScreen('end-screen');
  if (victory) sfx.extract(); else sfx.explode();
}
function togglePause() {
  if (S.mode === 'play') {
    S.mode = 'pause';
    $('objective-hud').textContent = '═ PAUSA — ESC PARA SEGUIR ═';
  } else {
    S.mode = 'play';
    updateHUD();
  }
}

// ============ ARMAS ============
function selectWeapon(slot) {
  const w = WEAPONS.find(w => w.slot === slot);
  if (!w || !S.weaponsOwned.has(w.id)) { sfx.deny(); return; }
  S.weapon = w;
  dog.gunMesh.material.emissive.setHex(w.color);
  updateHUD();
  sfx.menu();
}
function shoot() {
  const w = S.weapon;
  if (!w.infinite && S.ammo[w.id] <= 0) { sfx.empty(); S.shootCool = 0.3; return; }
  if (!w.infinite) S.ammo[w.id]--;
  S.shootCool = w.rate;
  const origin = new THREE.Vector3();
  dog.muzzle.getWorldPosition(origin);
  const baseDir = aimPoint.clone().sub(origin); baseDir.y = 0; baseDir.normalize();
  for (let i = 0; i < w.pellets; i++) {
    const a = (Math.random() - 0.5) * 2 * w.spread;
    const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    S.bullets.push(new Bullet(origin, dir, w.speed, w.damage, w.color, true, scene, w.blast || 0));
  }
  muzzleLight.position.copy(origin);
  muzzleLight.color.setHex(w.color);
  muzzleLight.intensity = 60;
  S.shake = Math.max(S.shake, w.pellets > 1 ? 0.5 : 0.22);
  ({ pistol: sfx.shoot, smg: sfx.smg, shotgun: sfx.shotgun, plasma: sfx.plasma })[w.id]();
  updateHUD();
}

// línea de visión por muestreo sobre la grilla
function hasLOS(a, b) {
  const d = b.clone().sub(a); d.y = 0;
  const dist = d.length();
  d.normalize();
  for (let t = 1; t < dist; t += 1.2)
    if (S.level.isSolid(a.x + d.x * t, a.z + d.z * t)) return false;
  return true;
}

function damagePlayer(dmg) {
  S.hp -= dmg;
  S.shake = Math.max(S.shake, 0.45);
  sfx.hurt();
  const v = $('damage-vignette');
  v.style.opacity = 1;
  setTimeout(() => v.style.opacity = 0, 80);
  updateHUD();
  if (S.hp <= 0) endMission(false);
}

function killEnemy(e) {
  e.alive = false;
  scene.remove(e.mesh);
  particles.burst(e.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), e.def.color, 16, 9, 7);
  particles.burst(e.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffb000, 8, 6, 9);
  sfx.explode();
  S.kills++; S.totalKills++;
  // botín al azar
  const r = Math.random();
  const pos = e.mesh.position.clone().setY(0);
  if (r < 0.35) S.pickups.push(new Pickup('cash', pos, e.def.score, scene));
  else if (r < 0.5) S.pickups.push(new Pickup('ammo', pos, 0, scene));
  else if (r < 0.58) S.pickups.push(new Pickup('med', pos, 25, scene));
  updateHUD();
  if (S.enemies.every(en => !en.alive)) {
    hudMsg('>> ZONA LIMPIA. EXTRACCIÓN HABILITADA', '#39ff14');
    sfx.extract();
  }
}

// ============ LOOP ============
const clock = new THREE.Clock();
const tmpV = new THREE.Vector3();

function tickPlay(dt) {
  const pos = dog.group.position;

  // ---- apuntado con mouse ----
  raycaster.setFromCamera(mouseNDC, camera);
  raycaster.ray.intersectPlane(aimPlane, aimPoint);
  if (aimPoint) {
    const dx = aimPoint.x - pos.x, dz = aimPoint.z - pos.z;
    dog.group.rotation.y = Math.atan2(dx, dz);
  }

  // ---- movimiento ----
  const speed = (keys.ShiftLeft || keys.ShiftRight) ? PLAYER_RUN : PLAYER_SPEED;
  const mv = new THREE.Vector3(
    (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), 0,
    (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0));
  const moving = mv.lengthSq() > 0;
  if (moving) {
    mv.normalize().multiplyScalar(speed * dt);
    pos.add(mv);
    collideWithWalls(pos, PLAYER_RADIUS, S.level.isSolid);
  }
  // animación patas/cola
  const t = clock.elapsedTime;
  dog.legs.forEach((leg, i) => {
    leg.rotation.x = moving ? Math.sin(t * 14 + (i % 2) * Math.PI) * 0.7 : 0;
  });
  dog.tail.rotation.z = Math.sin(t * 6) * 0.4;

  // ---- disparo ----
  S.shootCool -= dt;
  if (mouseDown && S.shootCool <= 0) shoot();
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 400);

  // ---- balas ----
  for (let i = S.bullets.length - 1; i >= 0; i--) {
    const b = S.bullets[i];
    b.mesh.position.addScaledVector(b.vel, dt);
    b.life -= dt;
    let dead = b.life <= 0;
    const bp = b.mesh.position;
    if (!dead && S.level.isSolid(bp.x, bp.z)) {
      particles.burst(bp, 0x888899, 4, 4, 3);
      sfx.hit(); dead = true;
    }
    if (!dead && b.fromPlayer) {
      for (const e of S.enemies) {
        if (!e.alive) continue;
        tmpV.copy(e.mesh.position); tmpV.y = bp.y;
        if (bp.distanceToSquared(tmpV) < (e.radius + 0.3) ** 2) {
          if (b.blast > 0) {
            // explosión en área
            particles.burst(bp, 0x39ff14, 20, 12, 10);
            sfx.explode();
            for (const e2 of S.enemies) {
              if (!e2.alive) continue;
              if (e2.mesh.position.distanceTo(bp) < b.blast) {
                e2.hp -= b.damage;
                if (e2.hp <= 0) killEnemy(e2);
              }
            }
          } else {
            e.hp -= b.damage;
            particles.burst(bp, e.def.color, 5, 5, 4);
            sfx.hit();
            if (e.hp <= 0) killEnemy(e);
          }
          dead = true;
          break;
        }
      }
    } else if (!dead && !b.fromPlayer) {
      tmpV.copy(pos); tmpV.y = bp.y;
      if (bp.distanceToSquared(tmpV) < (PLAYER_RADIUS + 0.3) ** 2) {
        damagePlayer(b.damage);
        if (S.mode !== 'play') return;  // murió: el nivel ya se limpió
        dead = true;
      }
    }
    if (dead) {
      scene.remove(b.mesh);
      b.mesh.material.dispose();
      S.bullets.splice(i, 1);
    }
  }

  // ---- enemigos ----
  for (const e of S.enemies) {
    if (!e.alive) continue;
    e.animate(dt);
    const ep = e.mesh.position;
    const toPlayer = tmpV.copy(pos).sub(ep); toPlayer.y = 0;
    const dist = toPlayer.length();
    const los = dist < 40 && hasLOS(ep, pos);
    if (los) {
      e.mesh.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      const minDist = e.def.shoots ? 9 : 0;
      if (dist > minDist) {
        toPlayer.normalize();
        ep.addScaledVector(toPlayer, e.def.speed * dt);
        const flat = new THREE.Vector3(ep.x, 0, ep.z);
        collideWithWalls(flat, e.radius, S.level.isSolid);
        ep.x = flat.x; ep.z = flat.z;
      }
      e.cool -= dt;
      if (e.def.shoots && dist < e.def.range && e.cool <= 0) {
        e.cool = e.def.shootRate;
        const dir = new THREE.Vector3(pos.x - ep.x, 0, pos.z - ep.z).normalize();
        const origin = ep.clone(); origin.y = 1.2;
        S.bullets.push(new Bullet(origin, dir, e.def.bulletSpeed, e.def.damage, e.def.color, false, scene));
        sfx.enemyShoot();
      }
      if (!e.def.shoots) {
        e.touchCool -= dt;
        if (dist < e.radius + PLAYER_RADIUS + 0.3 && e.touchCool <= 0) {
          e.touchCool = e.def.touchRate;
          damagePlayer(e.def.damage);
          if (S.mode !== 'play') return;  // murió: el nivel ya se limpió
          particles.burst(pos.clone().setY(1.2), 0xff2222, 6, 5, 4);
        }
      }
    }
  }

  // ---- pickups ----
  for (let i = S.pickups.length - 1; i >= 0; i--) {
    const p = S.pickups[i];
    p.animate(dt);
    if (p.mesh.position.distanceTo(pos) < 1.6) {
      if (p.kind === 'cash') {
        S.cash += p.value; S.totalCash += p.value;
        hudMsg(`+$${p.value}`, '#39ff14'); sfx.cash();
      } else if (p.kind === 'ammo') {
        const owned = WEAPONS.filter(w => !w.infinite && S.weaponsOwned.has(w.id));
        const w = owned.length ? owned[Math.floor(Math.random() * owned.length)] : null;
        if (w) {
          S.ammo[w.id] += Math.ceil(w.ammoPack / 2);
          hudMsg(`+MUNICIÓN ${w.name}`, '#00e5ff');
        } else {
          S.cash += 40; S.totalCash += 40;
          hudMsg('+$40 (chatarra)', '#39ff14');
        }
        sfx.pickup();
      } else {
        S.hp = Math.min(PLAYER_MAX_HP, S.hp + p.value);
        hudMsg(`+${p.value} SALUD`, '#ff6666'); sfx.pickup();
      }
      scene.remove(p.mesh);
      S.pickups.splice(i, 1);
      updateHUD();
    }
  }

  // ---- pad de extracción ----
  const pad = S.exitPad;
  pad.t += dt;
  pad.ring.scale.setScalar(1 + Math.sin(pad.t * 3) * 0.12);
  pad.beam.rotation.y += dt * 0.8;
  const cleared = S.enemies.every(en => !en.alive);
  pad.beam.visible = cleared;
  pad.ring.material.color.setHex(cleared ? 0x39ff14 : 0x553333);
  if (cleared && pos.distanceTo(pad.group.position) < 2.2) {
    endMission(true);
    return;
  }

  particles.update(dt);

  // ---- cámara con shake ----
  S.shake = Math.max(0, S.shake - dt * 2.2);
  const sx = (Math.random() - 0.5) * S.shake;
  const sz = (Math.random() - 0.5) * S.shake;
  camera.position.lerp(tmpV.set(pos.x + sx, 26, pos.z + 11 + sz), 0.12);
  camera.lookAt(pos.x + sx, 0, pos.z + sz);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (S.mode === 'play') tickPlay(dt);
  renderer.render(scene, camera);
}
animate();

// hook de debug: ?autostart salta directo a la misión 1
if (location.search.includes('autostart')) { resetCampaign(); startMission(); }
