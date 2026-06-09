// Generación procedural del nivel: grilla de salas + pasillos, muros instanciados,
// piso con grilla neón y colisión por celdas.

import * as THREE from 'three';
import { TILE } from './config.js';

const WALL = 1, FLOOR = 0;

function carveRooms(size, rng) {
  const g = Array.from({ length: size }, () => new Array(size).fill(WALL));
  const rooms = [];
  const tries = Math.floor(size * 1.6);
  for (let i = 0; i < tries; i++) {
    const w = 3 + Math.floor(rng() * 5);
    const h = 3 + Math.floor(rng() * 5);
    const x = 1 + Math.floor(rng() * (size - w - 2));
    const y = 1 + Math.floor(rng() * (size - h - 2));
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) g[yy][xx] = FLOOR;
  }
  // conectar cada sala con la siguiente con pasillos en L
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1], b = rooms[i];
    const x0 = Math.min(a.cx, b.cx), x1 = Math.max(a.cx, b.cx);
    const y0 = Math.min(a.cy, b.cy), y1 = Math.max(a.cy, b.cy);
    for (let x = x0; x <= x1; x++) g[a.cy][x] = FLOOR;
    for (let y = y0; y <= y1; y++) g[y][b.cx] = FLOOR;
  }
  return { grid: g, rooms };
}

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#0a0612'; x.fillRect(0, 0, 256, 256);
  // placas metálicas sucias
  x.strokeStyle = 'rgba(255,41,117,0.20)'; x.lineWidth = 3;
  x.strokeRect(2, 2, 252, 252);
  x.strokeStyle = 'rgba(0,229,255,0.10)'; x.lineWidth = 1;
  for (let i = 32; i < 256; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke();
  }
  // remaches en las esquinas
  x.fillStyle = 'rgba(255,176,0,0.35)';
  [[16, 16], [240, 16], [16, 240], [240, 240]].forEach(([px, py]) => {
    x.beginPath(); x.arc(px, py, 4, 0, 7); x.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;  // pixelado estilo VGA
  t.minFilter = THREE.NearestFilter;
  return t;
}

function wallTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#160b22'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#1f1130';
  for (let y = 0; y < 128; y += 16)
    for (let xx = (y / 16) % 2 ? 16 : 0; xx < 128; xx += 32)
      x.fillRect(xx + 1, y + 1, 30, 14);
  x.fillStyle = 'rgba(255,41,117,0.5)';
  x.fillRect(0, 60, 128, 3);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

export function generateLevel(mission, scene, rng = Math.random) {
  const size = mission.size;
  const { grid, rooms } = carveRooms(size, rng);
  const group = new THREE.Group();

  // ---- piso ----
  const ftex = floorTexture();
  ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping;
  ftex.repeat.set(size, size);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size * TILE, size * TILE),
    new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.85, metalness: 0.3 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(size * TILE / 2, 0, size * TILE / 2);
  floor.receiveShadow = true;
  group.add(floor);

  // ---- muros instanciados ----
  const cells = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (grid[y][x] !== WALL) continue;
      // solo muros que tocan piso (el resto no se ve nunca)
      let touches = false;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < size && ny < size && grid[ny][nx] === FLOOR) { touches = true; break; }
      }
      if (touches) cells.push([x, y]);
    }
  const wallGeo = new THREE.BoxGeometry(TILE, TILE * 1.6, TILE);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTexture(), roughness: 0.9, metalness: 0.2,
  });
  const walls = new THREE.InstancedMesh(wallGeo, wallMat, cells.length);
  const m = new THREE.Matrix4();
  cells.forEach(([x, y], i) => {
    m.setPosition(x * TILE + TILE / 2, TILE * 0.8, y * TILE + TILE / 2);
    walls.setMatrixAt(i, m);
  });
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // ---- luces de neón repartidas en salas ----
  const lightColors = [0xff2975, 0x00e5ff, 0xffb000];
  rooms.slice(0, 10).forEach((r, i) => {
    const col = lightColors[i % lightColors.length];
    const light = new THREE.PointLight(col, 35, TILE * 8, 1.6);
    light.position.set(r.cx * TILE + TILE / 2, TILE * 1.3, r.cy * TILE + TILE / 2);
    group.add(light);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 6, 6),
      new THREE.MeshBasicMaterial({ color: col })
    );
    bulb.position.copy(light.position);
    group.add(bulb);
  });

  scene.add(group);

  // ---- posiciones útiles ----
  const floorCells = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (grid[y][x] === FLOOR) floorCells.push([x, y]);

  const toWorld = ([x, y]) => new THREE.Vector3(x * TILE + TILE / 2, 0, y * TILE + TILE / 2);
  const start = rooms[0];
  const playerStart = toWorld([start.cx, start.cy]);
  // extracción: la sala más lejana del inicio
  let far = rooms[0], fd = -1;
  for (const r of rooms) {
    const d = (r.cx - start.cx) ** 2 + (r.cy - start.cy) ** 2;
    if (d > fd) { fd = d; far = r; }
  }
  const exitPos = toWorld([far.cx, far.cy]);

  // celdas libres lejos del jugador para spawns/botín
  const farCells = floorCells.filter(([x, y]) =>
    (x - start.cx) ** 2 + (y - start.cy) ** 2 > 30);
  const shuffled = farCells.sort(() => rng() - 0.5);
  let idx = 0;
  const take = () => toWorld(shuffled[(idx++) % shuffled.length]);

  const lootSpots = Array.from({ length: mission.loot }, take);
  const enemySpots = [];
  for (const [type, n] of Object.entries(mission.enemies))
    for (let i = 0; i < n; i++) enemySpots.push({ type, pos: take() });

  const isSolid = (wx, wz) => {
    const gx = Math.floor(wx / TILE), gy = Math.floor(wz / TILE);
    if (gx < 0 || gy < 0 || gx >= size || gy >= size) return true;
    return grid[gy][gx] === WALL;
  };

  return { group, grid, size, isSolid, playerStart, exitPos, lootSpots, enemySpots };
}

// Empuja una posición fuera de los muros (colisión círculo vs grilla)
export function collideWithWalls(pos, radius, isSolid) {
  for (let pass = 0; pass < 2; pass++) {
    const gx = Math.floor(pos.x / TILE), gz = Math.floor(pos.z / TILE);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cx = gx + dx, cz = gz + dy;
        if (!isSolid(cx * TILE + 1, cz * TILE + 1)) continue;
        // punto más cercano del AABB de la celda al círculo
        const minX = cx * TILE, maxX = minX + TILE;
        const minZ = cz * TILE, maxZ = minZ + TILE;
        const nx = Math.max(minX, Math.min(pos.x, maxX));
        const nz = Math.max(minZ, Math.min(pos.z, maxZ));
        const ddx = pos.x - nx, ddz = pos.z - nz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < radius * radius && d2 > 0.000001) {
          const d = Math.sqrt(d2);
          pos.x += (ddx / d) * (radius - d);
          pos.z += (ddz / d) * (radius - d);
        } else if (d2 <= 0.000001) {
          pos.x += radius; // caso degenerado: centro dentro del muro
        }
      }
  }
  return pos;
}
