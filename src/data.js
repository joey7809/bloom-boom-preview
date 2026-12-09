// Bloom Boom! v10 Vertical Slice — Curated Data Architecture
// 8 Base Allies (4 Plants + 4 Backyard Critters), 6 Cross-Species Superfusions,
// 4 Elemental Chain Reactions, 10 Pest Enemies, 8 Waves + 3-Phase Big Boss + Endless Patio.

export const ALLIES = {
  // --- 4 PLANTS ---
  cactus: {
    id: 'cactus',
    kind: 'plant',
    element: 'physical',
    cost: 18,
    color: '#49B858',
    accent: '#FFD952',
    emoji: '🌵',
    name: { en: 'Sheriff Spines', es: 'Sheriff Espinas' },
    role: { en: 'Piercing Twin Needles', es: 'Agujas Dobles Perforantes' },
    cooldown: 0.68,
    range: 340,
    damage: 14,
    projSpeed: 540,
    pierce: 2,
    shots: 2,
    spread: 0.11,
    sfx: 'needle'
  },
  snapjaw: {
    id: 'snapjaw',
    kind: 'plant',
    element: 'crush',
    cost: 22,
    color: '#32A852',
    accent: '#FF4E6B',
    emoji: '🪴',
    name: { en: 'Sir Snap-Jaw', es: 'Sir Mandíbula' },
    role: { en: 'Heavy Chomp + Heals Bulbo', es: 'Mordida Pesada + Cura a Bulbo' },
    cooldown: 0.85,
    range: 138,
    damage: 34,
    armorBreak: true,
    healEvery: 4,
    healAmount: 4,
    sfx: 'chomp'
  },
  chili: {
    id: 'chili',
    kind: 'plant',
    element: 'fire',
    cost: 20,
    color: '#F24423',
    accent: '#FFBE2E',
    emoji: '🌶️',
    name: { en: 'Chili Popper', es: 'Chili Bomba' },
    role: { en: 'Fiery Splash + BURN', es: 'Explosión Ígnea + QUEMADURA' },
    cooldown: 1.15,
    range: 280,
    damage: 22,
    splash: 66,
    projSpeed: 390,
    status: 'burn',
    sfx: 'fire'
  },
  frostberry: {
    id: 'frostberry',
    kind: 'plant',
    element: 'frost',
    cost: 20,
    color: '#39A7F5',
    accent: '#C4F0FF',
    emoji: '🫐',
    name: { en: 'Frost-Berry', es: 'Arándano Gélido' },
    role: { en: 'Chilling Burst + FROST Slow', es: 'Ráfaga Helada + LENTITUD' },
    cooldown: 0.92,
    range: 290,
    damage: 13,
    splash: 54,
    projSpeed: 440,
    status: 'frost',
    sfx: 'frost'
  },

  // --- 4 ABSURD BACKYARD CRITTERS ---
  hen: {
    id: 'hen',
    kind: 'critter',
    element: 'explosive',
    cost: 20,
    color: '#FFF4DC',
    accent: '#FF6B35',
    emoji: '🐔',
    name: { en: 'Cluck-a-Boom Hen', es: 'Gallina Catapulta' },
    role: { en: 'Boom Eggs + Homing Chicks', es: 'Huevos Bomba + Pollitos Guías' },
    cooldown: 1.05,
    range: 315,
    damage: 20,
    splash: 56,
    projSpeed: 410,
    spawnsChick: true,
    sfx: 'egg'
  },
  squirrel: {
    id: 'squirrel',
    kind: 'critter',
    element: 'ricochet',
    cost: 18,
    color: '#C9753D',
    accent: '#E83845',
    emoji: '🐿️',
    name: { en: 'Acorn-Sensei', es: 'Ardilla Sensei' },
    role: { en: 'Ricochet Shuriken Acorns (3x)', es: 'Bellotas Shuriken Rebote (3x)' },
    cooldown: 0.62,
    range: 330,
    damage: 13,
    projSpeed: 590,
    bounces: 3,
    sfx: 'acorn'
  },
  viper: {
    id: 'viper',
    kind: 'critter',
    element: 'water',
    cost: 22,
    color: '#1CB5E0',
    accent: '#FFC83D',
    emoji: '🐍',
    name: { en: 'Nozzle-Viper', es: 'Culebra Manguera' },
    role: { en: 'Water Jet + WET + Pushback', es: 'Chorro de Agua + MOJADO + Empuje' },
    cooldown: 0.42,
    range: 245,
    damage: 10,
    projSpeed: 520,
    pushback: 26,
    status: 'wet',
    pierce: 2,
    sfx: 'water'
  },
  tortoise: {
    id: 'tortoise',
    kind: 'critter',
    element: 'shield',
    cost: 22,
    color: '#4E8C62',
    accent: '#F6C945',
    emoji: '🐢',
    name: { en: 'Bumper-Tortoise', es: 'Tortuga Escudo' },
    role: { en: 'Blocks 90% Shots & Bounces Foes', es: 'Bloquea 90% Disparos y Rebota Plagas' },
    cooldown: 1.25,
    range: 140,
    damage: 18,
    blocksProjectiles: true,
    blockReduction: 0.9,
    knockbackArc: true,
    sfx: 'boing'
  },

  // --- 6 CROSS-SPECIES SUPERFUSIONS ---
  phoenix_hen: {
    id: 'phoenix_hen',
    isFusion: true,
    recipe: ['hen', 'chili'],
    kind: 'fusion',
    element: 'fire',
    cost: 42,
    color: '#FF5E1A',
    accent: '#FFE047',
    emoji: '🔥🐔',
    name: { en: 'Inferno Phoenix-Hen', es: 'Gallo Fénix Volcánico' },
    role: { en: 'Volcanic Meteor Eggs + Blazing Chicks!', es: '¡Huevos Meteoro + Pollitos en Llamas!' },
    lore: { en: 'Laid one jalapeno egg and achieved enlightenment.', es: 'Puso un huevo con jalapeño y alcanzó la iluminación.' },
    cooldown: 0.78,
    range: 360,
    damage: 38,
    splash: 92,
    projSpeed: 460,
    status: 'burn',
    spawnsFireChick: true,
    sfx: 'fire'
  },
  cryo_hydra: {
    id: 'cryo_hydra',
    isFusion: true,
    recipe: ['viper', 'frostberry'],
    kind: 'fusion',
    element: 'frost',
    cost: 44,
    color: '#1CD2F2',
    accent: '#E0FBFF',
    emoji: '❄️🐍',
    name: { en: 'Cryo-Hydra Hose', es: 'Hidra Manguera Glacial' },
    role: { en: 'Twin Freezing Jets → Instant DEEP FREEZE!', es: '¡Dobles Chorros Helados → CONGELACIÓN INSTANTÁNEA!' },
    lore: { en: 'Forgot to turn off the garden hose in December.', es: 'Olvidó cerrar la llave del jardín en invierno.' },
    cooldown: 0.34,
    range: 285,
    damage: 17,
    projSpeed: 560,
    shots: 2,
    spread: 0.16,
    pierce: 3,
    pushback: 20,
    status: 'wet_frost',
    sfx: 'frost'
  },
  porcupine_tank: {
    id: 'porcupine_tank',
    isFusion: true,
    recipe: ['tortoise', 'cactus'],
    kind: 'fusion',
    element: 'shield',
    cost: 42,
    color: '#3AA357',
    accent: '#FFD84D',
    emoji: '🛡️🌵',
    name: { en: 'Fortress Porcupine-Tank', es: 'Tanque Puercoespín' },
    role: { en: '95% Shield + 360° Quill Nova on Block!', es: '¡Escudo 95% + Nova de Espinas al Bloquear!' },
    lore: { en: 'Zero personal space, maximum backyard armor.', es: 'Cero espacio personal, blindaje máximo de patio.' },
    cooldown: 0.62,
    range: 345,
    damage: 22,
    projSpeed: 570,
    shots: 3,
    spread: 0.14,
    pierce: 3,
    blocksProjectiles: true,
    blockReduction: 0.95,
    counterNova: true,
    sfx: 'needle'
  },
  pyro_ronin: {
    id: 'pyro_ronin',
    isFusion: true,
    recipe: ['squirrel', 'chili'],
    kind: 'fusion',
    element: 'fire',
    cost: 40,
    color: '#F25222',
    accent: '#FFD449',
    emoji: '🔥🐿️',
    name: { en: 'Pyro-Shuriken Ronin', es: 'Ronin Shuriken Ígneo' },
    role: { en: '5x Blazing Ricochet + Firework Chains!', es: '¡5 Rebotes en Llamas + Chispas en Cadena!' },
    lore: { en: 'Roasts his own acorns mid-air for extra crunch.', es: 'Tuesta sus propias bellotas en pleno vuelo.' },
    cooldown: 0.48,
    range: 365,
    damage: 24,
    projSpeed: 640,
    bounces: 5,
    status: 'burn',
    sfx: 'acorn'
  },
  swamp_leviathan: {
    id: 'swamp_leviathan',
    isFusion: true,
    recipe: ['snapjaw', 'viper'],
    kind: 'fusion',
    element: 'crush',
    cost: 44,
    color: '#199E72',
    accent: '#FF4E78',
    emoji: '🌊🪴',
    name: { en: 'Swamp-Hose Leviathan', es: 'Leviatán Pantano-Chorro' },
    role: { en: 'Hydro-Whip + Crushing Chomp + Self-Heal!', es: '¡Látigo de Agua + Mordida Brutal + Curación!' },
    lore: { en: 'Rinses pests clean before eating them whole.', es: 'Lava las plagas antes de comérselas enteras.' },
    cooldown: 0.62,
    range: 220,
    damage: 52,
    armorBreak: true,
    status: 'wet',
    healEvery: 3,
    healAmount: 6,
    sfx: 'chomp'
  },
  blizzard_penguin: {
    id: 'blizzard_penguin',
    isFusion: true,
    recipe: ['hen', 'frostberry'],
    kind: 'fusion',
    element: 'frost',
    cost: 42,
    color: '#42B3FF',
    accent: '#FFE569',
    emoji: '❄️🐔',
    name: { en: 'Blizzard Penguin-Bomber', es: 'Pingüino Bombardero' },
    role: { en: 'Ice-Cream Eggs → 2.5x ICE SHATTER!', es: '¡Huevos Helados → ESTALLIDO 2.5x!' },
    lore: { en: 'Insists he is a tropical backyard bird.', es: 'Insiste en que es un ave tropical de patio.' },
    cooldown: 0.82,
    range: 350,
    damage: 34,
    splash: 86,
    projSpeed: 450,
    status: 'frost',
    shatterBonus: true,
    spawnsIceChick: true,
    sfx: 'egg'
  }
};

export const BASE_ALLY_IDS = ['cactus', 'snapjaw', 'chili', 'frostberry', 'hen', 'squirrel', 'viper', 'tortoise'];
export const FUSION_IDS = ['phoenix_hen', 'cryo_hydra', 'porcupine_tank', 'pyro_ronin', 'swamp_leviathan', 'blizzard_penguin'];

export function findFusionRecipe(idA, idB) {
  if (!idA || !idB || idA === idB) return null;
  for (const fid of FUSION_IDS) {
    const r = ALLIES[fid].recipe;
    if ((r[0] === idA && r[1] === idB) || (r[0] === idB && r[1] === idA)) {
      return fid;
    }
  }
  return null;
}

export const ENEMIES = {
  ant_scout: {
    id: 'ant_scout',
    name: 'Ant Scout',
    hp: 26,
    speed: 62,
    radius: 15,
    damage: 7,
    gold: 4,
    armor: 0,
    color: '#8C2D2D',
    accent: '#D94B43'
  },
  beetle_grunt: {
    id: 'beetle_grunt',
    name: 'Beetle Grunt',
    hp: 54,
    speed: 44,
    radius: 19,
    damage: 11,
    gold: 6,
    armor: 0.2,
    color: '#3B426B',
    accent: '#6E7BC4'
  },
  wasp_bomber: {
    id: 'wasp_bomber',
    name: 'Wasp Spitter',
    hp: 38,
    speed: 52,
    radius: 17,
    damage: 9,
    gold: 7,
    armor: 0,
    ranged: true,
    stopRange: 205,
    fireRate: 2.35,
    projSpeed: 195,
    color: '#F2B824',
    accent: '#2A1D19'
  },
  snail_tank: {
    id: 'snail_tank',
    name: 'Tin-Can Snail',
    hp: 105,
    speed: 28,
    radius: 23,
    damage: 16,
    gold: 10,
    armor: 0.52,
    color: '#8C624A',
    accent: '#B7C7D4'
  },
  hopper_jumper: {
    id: 'hopper_jumper',
    name: 'Spring Hopper',
    hp: 46,
    speed: 54,
    radius: 17,
    damage: 12,
    gold: 7,
    armor: 0,
    hopper: true,
    color: '#73B832',
    accent: '#D9F25A'
  },
  mole_mower: {
    id: 'mole_mower',
    name: 'Mower-Mole',
    hp: 82,
    speed: 74,
    radius: 21,
    damage: 15,
    gold: 9,
    armor: 0.15,
    color: '#6E5042',
    accent: '#E8453C'
  },
  firefly_healer: {
    id: 'firefly_healer',
    name: 'Glow-Medic Bug',
    hp: 58,
    speed: 42,
    radius: 17,
    damage: 7,
    gold: 9,
    armor: 0,
    healer: true,
    stopRange: 215,
    color: '#42D98C',
    accent: '#D8FF6B'
  },
  tick_bomber: {
    id: 'tick_bomber',
    name: 'Pop-Tick Bomber',
    hp: 48,
    speed: 68,
    radius: 18,
    damage: 24,
    gold: 8,
    armor: 0,
    explodesOnHit: true,
    color: '#B82848',
    accent: '#FF9E2C'
  },
  armored_rhino: {
    id: 'armored_rhino',
    name: 'Horned Rhino-Beetle',
    hp: 210,
    speed: 36,
    radius: 28,
    damage: 22,
    gold: 20,
    armor: 0.45,
    elite: true,
    color: '#44355B',
    accent: '#F0A830'
  },
  boss_orugon: {
    id: 'boss_orugon',
    name: 'Don Orugon Mega-Mower',
    hp: 1550,
    speed: 34,
    radius: 56,
    damage: 26,
    gold: 120,
    armor: 0.25,
    boss: true,
    color: '#D9342B',
    accent: '#FFD23F'
  }
};

// 8 Curated Escalating Waves (~12-18 min complete arc) + Endless scaling (Wave 9+)
export const WAVES = [
  {
    wave: 1,
    mood: 'morning',
    durationHint: 24,
    bonusGold: 22,
    spawns: [
      { type: 'ant_scout', count: 10, interval: 1.45, delay: 0.4 },
      { type: 'beetle_grunt', count: 3, interval: 4.0, delay: 5.5 }
    ]
  },
  {
    wave: 2,
    mood: 'morning',
    durationHint: 30,
    bonusGold: 26,
    spawns: [
      { type: 'ant_scout', count: 12, interval: 1.2, delay: 0.4 },
      { type: 'wasp_bomber', count: 4, interval: 4.5, delay: 3.5 },
      { type: 'beetle_grunt', count: 4, interval: 3.8, delay: 5.0 }
    ]
  },
  {
    wave: 3,
    mood: 'morning',
    durationHint: 34,
    bonusGold: 30,
    spawns: [
      { type: 'hopper_jumper', count: 7, interval: 2.8, delay: 0.5 },
      { type: 'snail_tank', count: 4, interval: 5.5, delay: 2.5 },
      { type: 'wasp_bomber', count: 5, interval: 4.0, delay: 4.0 },
      { type: 'ant_scout', count: 10, interval: 1.5, delay: 8.0 }
    ]
  },
  {
    wave: 4,
    mood: 'afternoon',
    durationHint: 38,
    bonusGold: 36,
    spawns: [
      { type: 'armored_rhino', count: 1, interval: 1.0, delay: 3.0 },
      { type: 'mole_mower', count: 6, interval: 3.4, delay: 1.0 },
      { type: 'wasp_bomber', count: 6, interval: 3.6, delay: 3.0 },
      { type: 'firefly_healer', count: 3, interval: 7.0, delay: 5.0 },
      { type: 'ant_scout', count: 14, interval: 1.2, delay: 6.0 }
    ]
  },
  {
    wave: 5,
    mood: 'afternoon',
    durationHint: 40,
    bonusGold: 40,
    spawns: [
      { type: 'tick_bomber', count: 7, interval: 3.1, delay: 1.0 },
      { type: 'snail_tank', count: 5, interval: 5.0, delay: 2.0 },
      { type: 'hopper_jumper', count: 8, interval: 2.5, delay: 3.0 },
      { type: 'wasp_bomber', count: 6, interval: 3.4, delay: 5.0 },
      { type: 'firefly_healer', count: 3, interval: 7.5, delay: 7.0 }
    ]
  },
  {
    wave: 6,
    mood: 'afternoon',
    durationHint: 42,
    bonusGold: 46,
    spawns: [
      { type: 'armored_rhino', count: 2, interval: 12.0, delay: 2.5 },
      { type: 'mole_mower', count: 8, interval: 2.8, delay: 1.0 },
      { type: 'tick_bomber', count: 8, interval: 2.9, delay: 3.0 },
      { type: 'wasp_bomber', count: 7, interval: 3.1, delay: 2.0 },
      { type: 'snail_tank', count: 4, interval: 6.2, delay: 5.0 }
    ]
  },
  {
    wave: 7,
    mood: 'sunset',
    durationHint: 45,
    bonusGold: 54,
    spawns: [
      { type: 'armored_rhino', count: 2, interval: 11.0, delay: 2.0 },
      { type: 'mole_mower', count: 9, interval: 2.6, delay: 1.0 },
      { type: 'tick_bomber', count: 9, interval: 2.7, delay: 2.0 },
      { type: 'hopper_jumper', count: 10, interval: 2.2, delay: 1.5 },
      { type: 'wasp_bomber', count: 8, interval: 2.8, delay: 3.0 },
      { type: 'firefly_healer', count: 4, interval: 6.5, delay: 4.5 }
    ]
  },
  {
    wave: 8,
    mood: 'sunset',
    isBoss: true,
    durationHint: 65,
    bonusGold: 80,
    spawns: [
      { type: 'boss_orugon', count: 1, interval: 1.0, delay: 1.2 },
      { type: 'ant_scout', count: 12, interval: 2.8, delay: 5.0 },
      { type: 'wasp_bomber', count: 5, interval: 7.5, delay: 8.0 },
      { type: 'mole_mower', count: 4, interval: 9.0, delay: 14.0 }
    ]
  }
];

export function buildEndlessWave(waveNum) {
  const tier = waveNum - 8;
  const scale = 1 + tier * 0.28;
  const isBoss = waveNum % 4 === 0;
  const spawns = [
    { type: 'ant_scout', count: 10 + tier * 2, interval: Math.max(0.55, 1.3 - tier * 0.08), delay: 0.4 },
    { type: 'mole_mower', count: 5 + tier, interval: Math.max(1.2, 2.8 - tier * 0.12), delay: 1.5 },
    { type: 'wasp_bomber', count: 5 + tier, interval: Math.max(1.4, 3.0 - tier * 0.12), delay: 2.0 },
    { type: 'tick_bomber', count: 5 + tier, interval: Math.max(1.4, 3.0 - tier * 0.12), delay: 3.0 },
    { type: 'snail_tank', count: 3 + Math.floor(tier / 2), interval: 4.8, delay: 3.5 },
    { type: 'armored_rhino', count: 1 + Math.floor(tier / 2), interval: 8.5, delay: 4.5 },
    { type: 'firefly_healer', count: 2 + Math.floor(tier / 2), interval: 6.0, delay: 5.0 }
  ];
  if (isBoss) {
    spawns.unshift({ type: 'boss_orugon', count: 1, interval: 1.0, delay: 1.5 });
  }
  return {
    wave: waveNum,
    mood: tier % 3 === 0 ? 'sunset' : (tier % 2 === 0 ? 'afternoon' : 'morning'),
    isBoss,
    hpScale: scale,
    bonusGold: 48 + tier * 10,
    spawns
  };
}
