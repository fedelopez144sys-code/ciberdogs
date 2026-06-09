// Mallas y entidades: el perro mercenario, robots, balas, partículas y pickups.
// Todos los modelos son low-poly de cajas, estilo "3D de 1994".

import * as THREE from 'three';
import { ENEMIES } from './config.js';

const box = (w, h, d, color, emissive = 0x000000, ei = 0) =>
  new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, roughness: 0.7, metalness: 0.4 })
  );

// ============ JUGADOR: PERRO CIBERNÉTICO ============
// El modelo mira hacia +Z; rotation.y = atan2(dx, dz) lo orienta.
export function buildDog() {
  const g = new THREE.Group();
  const fur = 0x6b4a2a, dark = 0x3a2716, metal = 0x394050;

  const body = box(0.9, 0.75, 1.7, fur);
  body.position.y = 0.95; g.add(body);
  const armor = box(0.98, 0.3, 1.2, metal, 0xff2975, 0.25);
  armor.position.set(0, 1.3, -0.05); g.add(armor);

  const head = box(0.62, 0.6, 0.7, fur);
  head.position.set(0, 1.5, 0.95); g.add(head);
  const snout = box(0.34, 0.3, 0.4, dark);
  snout.position.set(0, 1.38, 1.4); g.add(snout);
  const earL = box(0.14, 0.35, 0.12, dark);
  earL.position.set(-0.22, 1.92, 0.8); earL.rotation.z = 0.18; g.add(earL);
  const earR = earL.clone(); earR.position.x = 0.22; earR.rotation.z = -0.18; g.add(earR);
  // ojo ciborg
  const eye = box(0.12, 0.1, 0.06, 0x000000, 0xff2222, 3);
  eye.position.set(-0.18, 1.58, 1.31); g.add(eye);

  const legs = [];
  [[-0.32, 0.6], [0.32, 0.6], [-0.32, -0.6], [0.32, -0.6]].forEach(([x, z]) => {
    const leg = box(0.2, 0.8, 0.22, dark);
    leg.position.set(x, 0.4, z);
    g.add(leg); legs.push(leg);
  });

  const tail = box(0.12, 0.12, 0.6, fur);
  tail.position.set(0, 1.25, -1.0); tail.rotation.x = -0.6; g.add(tail);

  // arma montada al costado
  const gun = box(0.16, 0.2, 1.1, 0x222831, 0x00e5ff, 0.6);
  gun.position.set(0.45, 1.25, 0.7); g.add(gun);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0.45, 1.25, 1.3); g.add(muzzle);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, legs, tail, muzzle, gunMesh: gun };
}

// ============ ENEMIGOS ============
function buildEnemyMesh(type) {
  const def = ENEMIES[type];
  const g = new THREE.Group();
  const s = def.scale;
  if (type === 'drone') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55 * s),
      new THREE.MeshStandardMaterial({ color: 0x2a2a35, emissive: def.color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.8 }));
    core.position.y = 1.5; g.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.8 * s, 0.07, 6, 14),
      new THREE.MeshBasicMaterial({ color: def.color }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 1.5; g.add(ring);
    g.userData.spin = [core, ring];
  } else {
    const h = type === 'brute' ? 1.4 : 1.0;
    const body = box(0.9 * s, 1.1 * s, 0.7 * s, 0x2a2a35, def.color, 0.35);
    body.position.y = (0.9 + h * 0.5) * s; g.add(body);
    const head = box(0.5 * s, 0.4 * s, 0.5 * s, 0x1a1a22, def.color, 0.2);
    head.position.y = (1.55 + h * 0.5) * s; g.add(head);
    const eye = box(0.36 * s, 0.08 * s, 0.06 * s, 0x000000, def.color, 3);
    eye.position.set(0, (1.58 + h * 0.5) * s, 0.26 * s); g.add(eye);
    const legL = box(0.24 * s, 1.0 * s, 0.3 * s, 0x1a1a22);
    legL.position.set(-0.28 * s, 0.5 * s, 0); g.add(legL);
    const legR = legL.clone(); legR.position.x = 0.28 * s; g.add(legR);
    if (def.shoots) {
      const cannon = box(0.14 * s, 0.14 * s, 0.9 * s, 0x111118, def.color, 1);
      cannon.position.set(0.5 * s, (1.1 + h * 0.5) * s, 0.3 * s); g.add(cannon);
    }
    g.userData.legs = [legL, legR];
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class Enemy {
  constructor(type, pos, scene) {
    this.type = type;
    this.def = ENEMIES[type];
    this.hp = this.def.hp;
    this.mesh = buildEnemyMesh(type);
    this.mesh.position.copy(pos);
    this.radius = 0.8 * this.def.scale;
    this.cool = Math.random() * 1.5;   // desfase para que no disparen en sincro
    this.touchCool = 0;
    this.t = Math.random() * 10;
    this.alive = true;
    scene.add(this.mesh);
  }
  animate(dt) {
    this.t += dt;
    const ud = this.mesh.userData;
    if (ud.spin) {
      ud.spin[0].rotation.y += dt * 3;
      ud.spin[1].rotation.z += dt * 2;
      this.mesh.position.y = Math.sin(this.t * 3) * 0.2;
    } else if (ud.legs) {
      ud.legs[0].rotation.x = Math.sin(this.t * 7) * 0.5;
      ud.legs[1].rotation.x = -Math.sin(this.t * 7) * 0.5;
    }
  }
}

// ============ BALAS ============
const bulletGeo = new THREE.BoxGeometry(0.14, 0.14, 0.7);
export class Bullet {
  constructor(pos, dir, speed, damage, color, fromPlayer, scene, blast = 0) {
    this.mesh = new THREE.Mesh(bulletGeo, new THREE.MeshBasicMaterial({ color }));
    this.mesh.position.copy(pos);
    this.mesh.lookAt(pos.clone().add(dir));
    this.vel = dir.clone().multiplyScalar(speed);
    this.damage = damage;
    this.fromPlayer = fromPlayer;
    this.blast = blast;
    this.life = 2.5;
    this.alive = true;
    scene.add(this.mesh);
  }
}

// ============ PARTÍCULAS ============
const partGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }
  burst(pos, color, n = 10, speed = 7, up = 5) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color }));
      m.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(
        Math.cos(a) * speed * Math.random(),
        Math.random() * up,
        Math.sin(a) * speed * Math.random());
      this.list.push({ m, v, life: 0.5 + Math.random() * 0.4 });
      this.scene.add(m);
    }
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      p.v.y -= 18 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.08) { p.m.position.y = 0.08; p.v.y *= -0.4; p.v.x *= 0.7; p.v.z *= 0.7; }
      p.m.rotation.x += dt * 8; p.m.rotation.y += dt * 6;
      const s = Math.max(p.life, 0.001);
      p.m.scale.setScalar(s * 2);
      if (p.life <= 0) { this.scene.remove(p.m); p.m.material.dispose(); this.list.splice(i, 1); }
    }
  }
  clear() {
    this.list.forEach(p => { this.scene.remove(p.m); p.m.material.dispose(); });
    this.list = [];
  }
}

// ============ PICKUPS ============
export class Pickup {
  // kind: 'cash' | 'ammo' | 'med'
  constructor(kind, pos, value, scene) {
    this.kind = kind; this.value = value; this.alive = true;
    const g = new THREE.Group();
    if (kind === 'cash') {
      const chip = box(0.7, 0.5, 0.18, 0x0b3d0b, 0x39ff14, 1.2);
      chip.position.y = 0.8; g.add(chip);
      const sign = box(0.2, 0.3, 0.22, 0x000000, 0x39ff14, 2.5);
      sign.position.y = 0.8; g.add(sign);
    } else if (kind === 'ammo') {
      const crate = box(0.6, 0.45, 0.45, 0x10333d, 0x00e5ff, 0.9);
      crate.position.y = 0.7; g.add(crate);
    } else {
      const kit = box(0.6, 0.4, 0.6, 0xdddddd, 0xff2222, 0.4);
      kit.position.y = 0.7; g.add(kit);
      const cross = box(0.4, 0.12, 0.12, 0xff2222, 0xff2222, 1.5);
      cross.position.y = 0.92; g.add(cross);
      const cross2 = box(0.12, 0.12, 0.4, 0xff2222, 0xff2222, 1.5);
      cross2.position.y = 0.92; g.add(cross2);
    }
    g.position.copy(pos);
    this.mesh = g;
    this.t = Math.random() * 10;
    scene.add(g);
  }
  animate(dt) {
    this.t += dt;
    this.mesh.rotation.y += dt * 2;
    this.mesh.position.y = Math.sin(this.t * 2.5) * 0.15;
  }
}

// ============ PAD DE EXTRACCIÓN ============
export function buildExtractionPad(pos, scene) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.4, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0x0b2d0b, emissive: 0x39ff14, emissiveIntensity: 0.5 }));
  base.position.y = 0.09; g.add(base);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.1, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0x39ff14 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; g.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.6, 14, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x39ff14, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 7; g.add(beam);
  const light = new THREE.PointLight(0x39ff14, 30, 18, 1.5);
  light.position.y = 2; g.add(light);
  g.position.copy(pos);
  scene.add(g);
  return { group: g, ring, beam, t: 0 };
}
