export type WeaponId = 'pistol' | 'rifle' | 'shotgun' | 'rocket' | 'railgun';

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4 | 5;
  name: string;
  description: string;
  price: number;
  damage: number;
  fireRate: number; // shots per second
  range: number;
  spread: number;
  pellets: number;
  splashRadius: number;
  piercing?: boolean;
  maxAmmo: number;
  ammoPackAmount: number;
  infiniteAmmo?: boolean;
  color: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: '9mm Tactical',
    description: 'Reliable semi-auto sidearm with unlimited reserve.',
    price: 0,
    damage: 34,
    fireRate: 4.5,
    range: 75,
    spread: 0.015,
    pellets: 1,
    splashRadius: 0,
    maxAmmo: 999,
    ammoPackAmount: 0,
    infiniteAmmo: true,
    color: '#38bdf8',
  },
  rifle: {
    id: 'rifle',
    slot: 2,
    name: 'VX-47 Rifle',
    description: 'Rapid automatic fire with balanced medium damage.',
    price: 6500,
    damage: 26,
    fireRate: 10.5,
    range: 95,
    spread: 0.03,
    pellets: 1,
    splashRadius: 0,
    maxAmmo: 240,
    ammoPackAmount: 60,
    color: '#f59e0b',
  },
  shotgun: {
    id: 'shotgun',
    slot: 3,
    name: 'Tactical Shotgun',
    description: 'High close-range 6-pellet burst spread.',
    price: 14000,
    damage: 24,
    fireRate: 1.4,
    range: 42,
    spread: 0.11,
    pellets: 6,
    splashRadius: 0,
    maxAmmo: 48,
    ammoPackAmount: 12,
    color: '#a855f7',
  },
  rocket: {
    id: 'rocket',
    slot: 4,
    name: 'RPG-7 Launcher',
    description: 'Heavy explosive splash damage with smoke trails.',
    price: 30000,
    damage: 210,
    fireRate: 0.85,
    range: 145,
    spread: 0.005,
    pellets: 1,
    splashRadius: 13,
    maxAmmo: 16,
    ammoPackAmount: 3,
    color: '#ef4444',
  },
  railgun: {
    id: 'railgun',
    slot: 5,
    name: 'Plasma Railgun',
    description: 'Ultimate piercing neon energy beam cannon.',
    price: 50000,
    damage: 320,
    fireRate: 1.25,
    range: 170,
    spread: 0,
    pellets: 1,
    splashRadius: 0,
    piercing: true,
    maxAmmo: 30,
    ammoPackAmount: 5,
    color: '#22d3ee',
  },
};

export type GearId = 'medkit' | 'armor' | 'sprint_boots' | 'exo_suit';

export interface GearSpec {
  id: GearId;
  name: string;
  description: string;
  price: number;
  consumable: boolean;
}

export const GEAR_ITEMS: GearSpec[] = [
  {
    id: 'medkit',
    name: 'Medkit',
    description: 'Restores full HP immediately.',
    price: 1200,
    consumable: true,
  },
  {
    id: 'armor',
    name: 'Body Armor',
    description: 'Restores full Kevlar Armor immediately.',
    price: 2000,
    consumable: true,
  },
  {
    id: 'sprint_boots',
    name: 'Cyber Sprint Boots',
    description: 'Permanent +30% movement and sprint speed.',
    price: 12000,
    consumable: false,
  },
  {
    id: 'exo_suit',
    name: 'Titanium Exo-Suit',
    description: 'Permanently boosts Max HP & Max Armor from 100 to 200.',
    price: 25000,
    consumable: false,
  },
];

export type GarageItemId = 'nitro_turbo' | 'armored_chassis' | 'neon_underglow' | 'cyber_ghost_skin';

export interface GarageItemSpec {
  id: GarageItemId;
  name: string;
  category: 'Performance' | 'Defense' | 'Vehicle Style' | 'Outlaw Skin';
  description: string;
  price: number;
}

export const GARAGE_ITEMS: GarageItemSpec[] = [
  {
    id: 'nitro_turbo',
    name: 'Nitro Turbo',
    category: 'Performance',
    description: '+35% Nitro top speed boost and 50% faster Nitro recharge.',
    price: 4000,
  },
  {
    id: 'armored_chassis',
    name: 'Armored Chassis',
    category: 'Defense',
    description: 'Halves incoming collision and bullet damage to any vehicle you drive.',
    price: 8000,
  },
  {
    id: 'neon_underglow',
    name: 'Neon Car Underglow',
    category: 'Vehicle Style',
    description: 'Projects vibrant cyber-cyan underglow beneath every vehicle you hijack.',
    price: 3000,
  },
  {
    id: 'cyber_ghost_skin',
    name: 'Cyber Ghost Skin',
    category: 'Outlaw Skin',
    description: 'Equips holographic phantom white & cyan tactical armor on your outlaw.',
    price: 10000,
  },
];

export type RankTitle = 'Street Rookie' | 'Hustler' | 'Enforcer' | 'Underboss' | 'Syndicate King';

export interface RankTier {
  level: number;
  title: RankTitle;
  minXp: number;
  damageBonusPct: number;
}

export const RANK_TIERS: RankTier[] = [
  { level: 1, title: 'Street Rookie', minXp: 0, damageBonusPct: 0 },
  { level: 2, title: 'Hustler', minXp: 300, damageBonusPct: 5 },
  { level: 3, title: 'Enforcer', minXp: 900, damageBonusPct: 10 },
  { level: 4, title: 'Underboss', minXp: 2000, damageBonusPct: 15 },
  { level: 5, title: 'Syndicate King', minXp: 4000, damageBonusPct: 20 },
];

export function getRankFromXp(xp: number): {
  tier: RankTier;
  nextTier: RankTier | null;
  progressPct: number;
} {
  let current = RANK_TIERS[0];
  let next: RankTier | null = RANK_TIERS[1];
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) {
      current = RANK_TIERS[i];
      next = RANK_TIERS[i + 1] ?? null;
    }
  }
  if (!next) {
    return { tier: current, nextTier: null, progressPct: 100 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = Math.min(100, Math.max(0, ((xp - current.minXp) / span) * 100));
  return { tier: current, nextTier: next, progressPct };
}

export type PowerUpKind = 'fire_rate' | 'inf_sprint' | 'magnet_aura';

export interface ActivePowerUp {
  kind: PowerUpKind;
  label: string;
  remaining: number;
  duration: number;
}

export type ControlMode = 'auto' | 'mobile' | 'desktop';

export type MissionType = 'gang_elimination' | 'bank_heist' | 'street_race';

export interface MissionInfo {
  id: MissionType;
  title: string;
  objective: string;
  reward: number;
  color: string;
  progressText: string;
  targetX: number;
  targetZ: number;
  completedCount: number;
}

export interface RadarEntity {
  x: number;
  z: number;
  type:
    | 'police'
    | 'swat'
    | 'enforcer'
    | 'rival'
    | 'boss'
    | 'traffic'
    | 'supercar'
    | 'cash_truck'
    | 'pickup'
    | 'supply_crate'
    | 'death_bag'
    | 'safehouse'
    | 'mission'
    | 'roadblock';
  heading?: number;
  color?: string;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

export interface HudSnapshot {
  gameStarted: boolean;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  carriedCash: number;
  bankedCash: number;
  cash: number;
  totalCashEarned: number;
  wantedStars: number;
  wantedBonusPct: number;
  currentWantedTime: number;
  highestWantedTime: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  xp: number;
  rankLevel: number;
  rankTitle: RankTitle;
  nextRankXp: number | null;
  rankProgressPct: number;
  damageBonusPct: number;
  activePowerUp: ActivePowerUp | null;
  inSafehouse: boolean;
  safehouseProgress: number;
  hitMarker: 'none' | 'hit' | 'kill';
  aimLocked: boolean;
  inVehicle: boolean;
  vehicleName: string;
  vehicleSpeedKmh: number;
  vehicleHealth: number;
  nitro: number;
  nitroActive: boolean;
  nearbyVehicleName: string | null;
  nearbyVehiclePrompt: { name: string; x: number; y: number; visible: boolean } | null;
  equippedWeapon: WeaponId;
  unlockedWeapons: Record<WeaponId, boolean>;
  ammo: Record<WeaponId, number>;
  hasSprintBoots: boolean;
  hasExoSuit: boolean;
  hasNitroTurbo: boolean;
  hasArmoredChassis: boolean;
  hasNeonUnderglow: boolean;
  hasCyberGhostSkin: boolean;
  cyberGhostEquipped: boolean;
  cashTruckActive: boolean;
  deathBagTimer: number;
  deathBagAmount: number;
  mission: MissionInfo;
  missionBanner: string | null;
  phonkPlaying: boolean;
  musicVolume: number;
  sfxVolume: number;
  isWasted: boolean;
  wastedPenalty: number;
  paused: boolean;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  radarEntities: RadarEntity[];
  popups: FloatingPopup[];
  kills: number;
  pointerLocked: boolean;
}

export interface SaveData {
  nickname: string;
  carriedCash: number;
  bankedCash: number;
  xp: number;
  totalCashEarned: number;
  kills: number;
  highestWantedTime: number;
  unlockedWeapons: Record<WeaponId, boolean>;
  ammo: Record<WeaponId, number>;
  hasSprintBoots: boolean;
  hasExoSuit: boolean;
  hasNitroTurbo: boolean;
  hasArmoredChassis: boolean;
  hasNeonUnderglow: boolean;
  hasCyberGhostSkin: boolean;
  cyberGhostEquipped: boolean;
  musicVolume: number;
  sfxVolume: number;
  completedMissions: number;
}

export type RankBadge = 'Bronze' | 'Silver' | 'Gold' | 'Syndicate King';

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  totalCashEarned: number;
  kills: number;
  highestWantedTime: number;
  isPlayer: boolean;
  badge: RankBadge;
}

export const BLOCK_SIZE = 42;
export const ROAD_WIDTH = 16;
export const CELL_PITCH = BLOCK_SIZE + ROAD_WIDTH; // 58m center-to-center
export const GRID_MIN_INDEX = -2;
export const GRID_MAX_INDEX = 2;
export const CITY_HALF_EXTENT = 2 * CELL_PITCH + ROAD_WIDTH * 0.5 + 14; // ~138m playable core
