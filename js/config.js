// Constantes de juego y definiciones de armas/enemigos

export const TILE = 4;            // tamaño de celda del mapa en unidades de mundo
export const PLAYER_RADIUS = 0.85;
export const PLAYER_SPEED = 11;
export const PLAYER_RUN = 16.5;
export const PLAYER_MAX_HP = 100;

export const WEAPONS = [
  {
    id: 'pistol', name: 'PISTOLA', slot: 1,
    damage: 12, rate: 0.28, speed: 50, spread: 0.03,
    pellets: 1, infinite: true, color: 0xffb000,
    price: 0, ammoPrice: 0, ammoPack: 0,
  },
  {
    id: 'smg', name: 'SUBFUSIL', slot: 2,
    damage: 9, rate: 0.085, speed: 58, spread: 0.085,
    pellets: 1, infinite: false, color: 0x00e5ff,
    price: 450, ammoPrice: 90, ammoPack: 60, startAmmo: 120,
  },
  {
    id: 'shotgun', name: 'ESCOPETA', slot: 3,
    damage: 10, rate: 0.75, speed: 46, spread: 0.16,
    pellets: 6, infinite: false, color: 0xff2975,
    price: 700, ammoPrice: 110, ammoPack: 16, startAmmo: 24,
  },
  {
    id: 'plasma', name: 'CAÑÓN PLASMA', slot: 4,
    damage: 55, rate: 0.6, speed: 38, spread: 0.01,
    pellets: 1, infinite: false, color: 0x39ff14,
    price: 1600, ammoPrice: 200, ammoPack: 20, startAmmo: 30, blast: 3.2,
  },
];

export const ENEMIES = {
  drone: {   // dron rastreador rápido y débil
    hp: 25, speed: 8.5, damage: 8, touchRate: 0.8,
    shoots: false, score: 60, color: 0xff2975, scale: 0.8,
  },
  walker: {  // robot bípedo, dispara
    hp: 60, speed: 4.2, damage: 10, shootRate: 1.4, bulletSpeed: 22,
    shoots: true, range: 26, score: 140, color: 0x00e5ff, scale: 1.0,
  },
  brute: {   // tanque lento, dispara fuerte
    hp: 180, speed: 2.6, damage: 18, shootRate: 2.2, bulletSpeed: 18,
    shoots: true, range: 30, score: 400, color: 0xffb000, scale: 1.45,
  },
};

// Misiones: tamaño del mapa, mezcla de enemigos, botín
export const MISSIONS = [
  {
    title: 'CONTRATO #01 — DEPÓSITO NAKAGAWA',
    brief: 'La corpo Nakagawa dejó un depósito sin custodia humana. ' +
           'Solo <em>drones</em> baratos. Entrá, vaciá las cajas fuertes y ' +
           'rajá por el pad de extracción.',
    size: 17, enemies: { drone: 7, walker: 2, brute: 0 }, loot: 5, lootValue: 120,
  },
  {
    title: 'CONTRATO #02 — LABORATORIO ZHIRKOV',
    brief: 'Laboratorio de biotecnología en cuarentena. Los <em>walkers</em> de ' +
           'seguridad siguen patrullando. El cliente paga por limpieza total.',
    size: 21, enemies: { drone: 8, walker: 6, brute: 1 }, loot: 7, lootValue: 160,
  },
  {
    title: 'CONTRATO #03 — SERVIDORES HELIX',
    brief: 'Granja de servidores subterránea. Inteligencia reporta unidades ' +
           '<em>brute</em> clase pesada. Llevá fierro grande o volvé en bolsa.',
    size: 25, enemies: { drone: 10, walker: 8, brute: 3 }, loot: 9, lootValue: 200,
  },
  {
    title: 'CONTRATO #04 — NÚCLEO OMEGA',
    brief: 'El último laburo. El núcleo de datos OMEGA, defendido por todo ' +
           'lo que la corpo pudo comprar. Cobrás triple. <em>Si volvés.</em>',
    size: 29, enemies: { drone: 12, walker: 10, brute: 6 }, loot: 12, lootValue: 260,
  },
];
