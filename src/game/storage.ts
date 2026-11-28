import { WEAPONS, type LeaderboardEntry, type RankBadge, type SaveData } from './types';

const STORAGE_KEY = 'five_star_outlaw_save_v4';
const LEGACY_KEYS = ['five_star_outlaw_save_v3', 'neon_syndicate_3d_save_v2'];

export function getDefaultSaveData(): SaveData {
  return {
    nickname: 'GhostRunner',
    carriedCash: 250,
    bankedCash: 400,
    xp: 0,
    totalCashEarned: 650,
    kills: 0,
    highestWantedTime: 0,
    unlockedWeapons: {
      pistol: true,
      rifle: false,
      shotgun: false,
      rocket: false,
      railgun: false,
    },
    ammo: {
      pistol: 999,
      rifle: 0,
      shotgun: 0,
      rocket: 0,
      railgun: 0,
    },
    hasSprintBoots: false,
    hasExoSuit: false,
    hasNitroTurbo: false,
    hasArmoredChassis: false,
    hasNeonUnderglow: false,
    hasCyberGhostSkin: false,
    cyberGhostEquipped: false,
    musicVolume: 0.55,
    sfxVolume: 0.75,
    completedMissions: 0,
  };
}

export function loadSaveData(): SaveData {
  const def = getDefaultSaveData();
  try {
    let raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        raw = window.localStorage.getItem(k);
        if (raw) break;
      }
    }
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<SaveData> & { cash?: number };

    let carriedCash = def.carriedCash;
    let bankedCash = def.bankedCash;
    if (typeof parsed.carriedCash === 'number' && Number.isFinite(parsed.carriedCash)) {
      carriedCash = Math.max(0, Math.floor(parsed.carriedCash));
    } else if (typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)) {
      carriedCash = Math.max(0, Math.floor(parsed.cash));
      bankedCash = 0;
    }
    if (typeof parsed.bankedCash === 'number' && Number.isFinite(parsed.bankedCash)) {
      bankedCash = Math.max(0, Math.floor(parsed.bankedCash));
    }

    return {
      nickname:
        typeof parsed.nickname === 'string' && parsed.nickname.trim()
          ? parsed.nickname.trim().slice(0, 18)
          : def.nickname,
      carriedCash,
      bankedCash,
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0,
      totalCashEarned:
        typeof parsed.totalCashEarned === 'number' && Number.isFinite(parsed.totalCashEarned)
          ? Math.max(0, Math.floor(parsed.totalCashEarned))
          : def.totalCashEarned,
      kills:
        typeof parsed.kills === 'number' && Number.isFinite(parsed.kills)
          ? Math.max(0, Math.floor(parsed.kills))
          : def.kills,
      highestWantedTime:
        typeof parsed.highestWantedTime === 'number' && Number.isFinite(parsed.highestWantedTime)
          ? Math.max(0, parsed.highestWantedTime)
          : def.highestWantedTime,
      unlockedWeapons: {
        pistol: true,
        rifle: !!parsed.unlockedWeapons?.rifle,
        shotgun: !!parsed.unlockedWeapons?.shotgun,
        rocket: !!parsed.unlockedWeapons?.rocket,
        railgun: !!parsed.unlockedWeapons?.railgun,
      },
      ammo: {
        pistol: 999,
        rifle:
          typeof parsed.ammo?.rifle === 'number'
            ? Math.min(WEAPONS.rifle.maxAmmo, Math.max(0, parsed.ammo.rifle))
            : 0,
        shotgun:
          typeof parsed.ammo?.shotgun === 'number'
            ? Math.min(WEAPONS.shotgun.maxAmmo, Math.max(0, parsed.ammo.shotgun))
            : 0,
        rocket:
          typeof parsed.ammo?.rocket === 'number'
            ? Math.min(WEAPONS.rocket.maxAmmo, Math.max(0, parsed.ammo.rocket))
            : 0,
        railgun:
          typeof parsed.ammo?.railgun === 'number'
            ? Math.min(WEAPONS.railgun.maxAmmo, Math.max(0, parsed.ammo.railgun))
            : 0,
      },
      hasSprintBoots: !!parsed.hasSprintBoots,
      hasExoSuit: !!parsed.hasExoSuit,
      hasNitroTurbo: !!parsed.hasNitroTurbo,
      hasArmoredChassis: !!parsed.hasArmoredChassis,
      hasNeonUnderglow: !!parsed.hasNeonUnderglow,
      hasCyberGhostSkin: !!parsed.hasCyberGhostSkin,
      cyberGhostEquipped: !!parsed.cyberGhostEquipped,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : def.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.min(1, Math.max(0, parsed.sfxVolume))
          : def.sfxVolume,
      completedMissions: typeof parsed.completedMissions === 'number' ? Math.max(0, parsed.completedMissions) : 0,
    };
  } catch {
    return def;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function computeBadge(totalCash: number, kills: number, wantedSec: number): RankBadge {
  const score = totalCash + kills * 250 + wantedSec * 120;
  if (score >= 95000) return 'Syndicate King';
  if (score >= 45000) return 'Gold';
  if (score >= 16000) return 'Silver';
  return 'Bronze';
}

const SIMULATED_RIVALS: Omit<LeaderboardEntry, 'isPlayer' | 'badge'>[] = [
  { id: 'npc_1', nickname: 'KobraSilva_BR', totalCashEarned: 112500, kills: 148, highestWantedTime: 215 },
  { id: 'npc_2', nickname: 'VexxProtocol', totalCashEarned: 74200, kills: 94, highestWantedTime: 162 },
  { id: 'npc_3', nickname: 'ValeriaNeon', totalCashEarned: 52800, kills: 68, highestWantedTime: 128 },
  { id: 'npc_4', nickname: 'RicoMontagem', totalCashEarned: 33400, kills: 47, highestWantedTime: 94 },
  { id: 'npc_5', nickname: 'MidnightApex', totalCashEarned: 18900, kills: 29, highestWantedTime: 61 },
  { id: 'npc_6', nickname: 'ChromeJackal', totalCashEarned: 8200, kills: 14, highestWantedTime: 35 },
];

export function buildLeaderboard(
  playerNickname: string,
  totalCashEarned: number,
  kills: number,
  highestWantedTime: number,
  sortBy: 'cash' | 'kills' | 'wanted',
): LeaderboardEntry[] {
  const playerEntry: LeaderboardEntry = {
    id: 'local_player',
    nickname: playerNickname || 'GhostRunner',
    totalCashEarned,
    kills,
    highestWantedTime: Math.round(highestWantedTime),
    isPlayer: true,
    badge: computeBadge(totalCashEarned, kills, highestWantedTime),
  };

  const all: LeaderboardEntry[] = [
    playerEntry,
    ...SIMULATED_RIVALS.map((r) => ({
      ...r,
      isPlayer: false,
      badge: computeBadge(r.totalCashEarned, r.kills, r.highestWantedTime),
    })),
  ];

  all.sort((a, b) => {
    if (sortBy === 'cash') return b.totalCashEarned - a.totalCashEarned;
    if (sortBy === 'kills') return b.kills - a.kills;
    return b.highestWantedTime - a.highestWantedTime;
  });

  return all;
}
