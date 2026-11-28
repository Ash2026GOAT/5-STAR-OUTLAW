import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { RewardedAdModal, type RewardedAdKind } from './components/RewardedAdModal';
import { ShopModal } from './components/ShopModal';
import { StartScreen } from './components/StartScreen';
import { TouchControls, type TouchDriveState } from './components/TouchControls';
import { GangsterSandboxEngine } from './game/engine';
import { loadSaveData } from './game/storage';
import {
  getRankFromXp,
  type ControlMode,
  type GarageItemId,
  type GearId,
  type HudSnapshot,
  type MissionType,
  type WeaponId,
} from './game/types';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 860
  );
}

const initialSave = loadSaveData();
const initialRank = getRankFromXp(initialSave.xp);

const INITIAL_HUD: HudSnapshot = {
  gameStarted: false,
  health: initialSave.hasExoSuit ? 200 : 100,
  maxHealth: initialSave.hasExoSuit ? 200 : 100,
  armor: initialSave.hasExoSuit ? 150 : 50,
  maxArmor: initialSave.hasExoSuit ? 200 : 100,
  carriedCash: initialSave.carriedCash,
  bankedCash: initialSave.bankedCash,
  cash: initialSave.carriedCash + initialSave.bankedCash,
  totalCashEarned: initialSave.totalCashEarned,
  wantedStars: 0,
  wantedBonusPct: 0,
  currentWantedTime: 0,
  highestWantedTime: initialSave.highestWantedTime,
  comboCount: 0,
  comboMultiplier: 1,
  comboTimer: 0,
  xp: initialSave.xp,
  rankLevel: initialRank.tier.level,
  rankTitle: initialRank.tier.title,
  nextRankXp: initialRank.nextTier ? initialRank.nextTier.minXp : null,
  rankProgressPct: initialRank.progressPct,
  damageBonusPct: initialRank.tier.damageBonusPct,
  activePowerUp: null,
  inSafehouse: false,
  safehouseProgress: 0,
  hitMarker: 'none',
  aimLocked: false,
  inVehicle: false,
  vehicleName: '',
  vehicleSpeedKmh: 0,
  vehicleHealth: 100,
  nitro: 100,
  nitroActive: false,
  nearbyVehicleName: null,
  nearbyVehiclePrompt: null,
  equippedWeapon: 'pistol',
  unlockedWeapons: { ...initialSave.unlockedWeapons },
  ammo: { ...initialSave.ammo },
  hasSprintBoots: initialSave.hasSprintBoots,
  hasExoSuit: initialSave.hasExoSuit,
  hasNitroTurbo: initialSave.hasNitroTurbo,
  hasArmoredChassis: initialSave.hasArmoredChassis,
  hasNeonUnderglow: initialSave.hasNeonUnderglow,
  hasCyberGhostSkin: initialSave.hasCyberGhostSkin,
  cyberGhostEquipped: initialSave.cyberGhostEquipped,
  cashTruckActive: false,
  deathBagTimer: 0,
  deathBagAmount: 0,
  mission: {
    id: 'gang_elimination',
    title: 'Gang Elimination',
    objective: 'Clear 8 marked Syndicate patrols in Neon Market',
    reward: 500,
    color: '#facc15',
    progressText: '0 / 8 Eliminated',
    targetX: 87,
    targetZ: -29,
    completedCount: initialSave.completedMissions,
  },
  missionBanner: null,
  phonkPlaying: false,
  musicVolume: initialSave.musicVolume,
  sfxVolume: initialSave.sfxVolume,
  isWasted: false,
  wastedPenalty: 0,
  paused: false,
  playerX: 11,
  playerZ: 11,
  playerHeading: Math.PI,
  radarEntities: [],
  popups: [],
  kills: initialSave.kills,
  pointerLocked: false,
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GangsterSandboxEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);

  const [controlMode, setControlMode] = useState<ControlMode>('auto');
  const [autoIsMobile, setAutoIsMobile] = useState<boolean>(() => detectTouchDevice());

  const [activeModal, setActiveModal] = useState<'none' | 'shop' | 'leaderboard' | 'pause'>('none');
  const [rewardedAd, setRewardedAd] = useState<RewardedAdKind | null>(null);
  const [nickname, setNickname] = useState<string>(initialSave.nickname);

  const isMobileLayout =
    controlMode === 'mobile' || (controlMode === 'auto' && autoIsMobile);

  useEffect(() => {
    const onResize = () => setAutoIsMobile(detectTouchDevice());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GangsterSandboxEngine(host, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const canvas = host.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync engine pause state whenever a modal or rewarded ad is open
  useEffect(() => {
    engineRef.current?.setPaused(activeModal !== 'none' || rewardedAd !== null);
  }, [activeModal, rewardedAd]);

  // Global keyboard shortcuts for Shop (B), Leaderboard (L), Pause (P / ESC)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hud.gameStarted) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.code === 'Escape') setActiveModal('none');
        return;
      }
      if (rewardedAd !== null) {
        if (e.code === 'Escape') setRewardedAd(null);
        return;
      }
      if (e.code === 'KeyB') {
        setActiveModal((cur) => (cur === 'shop' ? 'none' : 'shop'));
      } else if (e.code === 'KeyL') {
        setActiveModal((cur) => (cur === 'leaderboard' ? 'none' : 'leaderboard'));
      } else if (e.code === 'KeyP') {
        setActiveModal((cur) => (cur === 'pause' ? 'none' : 'pause'));
      } else if (e.code === 'Escape') {
        setActiveModal((cur) => (cur !== 'none' ? 'none' : 'pause'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.gameStarted, rewardedAd]);

  const handlePlay = useCallback((chosenName: string) => {
    setNickname(chosenName);
    engineRef.current?.startGame(chosenName);
  }, []);

  const handleCycleControlMode = useCallback(() => {
    setControlMode((prev) => (prev === 'auto' ? 'mobile' : prev === 'mobile' ? 'desktop' : 'auto'));
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.selectWeapon(id);
  }, []);

  const handleTogglePhonk = useCallback(() => {
    engineRef.current?.togglePhonk();
  }, []);

  const handleSelectMission = useCallback((type: MissionType) => {
    engineRef.current?.selectMission(type);
  }, []);

  const handleBuyWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.buyWeapon(id);
  }, []);

  const handleBuyGear = useCallback((id: GearId) => {
    engineRef.current?.buyGear(id);
  }, []);

  const handleBuyGarage = useCallback((id: GarageItemId) => {
    engineRef.current?.buyGarageItem(id);
  }, []);

  const handleSaveNickname = useCallback((name: string) => {
    engineRef.current?.setNickname(name);
    setNickname(engineRef.current?.getNickname() ?? name);
  }, []);

  const handleClaimRewardedAd = useCallback(() => {
    if (rewardedAd === 'free_armor') {
      engineRef.current?.grantFreeArmorAd();
    } else if (rewardedAd === 'double_deposit') {
      engineRef.current?.bankDoubleCashViaAd();
    }
    setRewardedAd(null);
  }, [rewardedAd]);

  const handleCancelRewardedAd = useCallback(() => {
    setRewardedAd(null);
  }, []);

  const handleTouchMove = useCallback((x: number, y: number, sprint: boolean) => {
    engineRef.current?.setTouchMove(x, y, sprint);
  }, []);

  const handleTouchSprintButton = useCallback((active: boolean) => {
    engineRef.current?.setTouchSprintButton(active);
  }, []);

  const handleTouchLook = useCallback((dx: number, dy: number) => {
    engineRef.current?.addTouchLook(dx, dy);
  }, []);

  const handleTouchFire = useCallback((firing: boolean) => {
    engineRef.current?.setTouchFiring(firing);
  }, []);

  const handleTouchJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleTouchHijack = useCallback(() => {
    engineRef.current?.triggerHijack();
  }, []);

  const handleTouchSwapWeapon = useCallback(() => {
    engineRef.current?.cycleWeapon();
  }, []);

  const handleTouchDrive = useCallback((drive: TouchDriveState) => {
    engineRef.current?.setTouchDrive(drive);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasHostRef} className="h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 text-sm text-slate-200">
          Restoring 3D graphics context...
        </div>
      )}

      {/* Sleek Title & Start Screen over live 3D skyline */}
      {!hud.gameStarted && (
        <StartScreen
          initialNickname={nickname}
          bankedCash={hud.bankedCash}
          rankTitle={hud.rankTitle}
          rankLevel={hud.rankLevel}
          onPlay={handlePlay}
        />
      )}

      {/* Mobile Touch Controls (shown when playing in Mobile Layout & no modal open) */}
      {hud.gameStarted && isMobileLayout && activeModal === 'none' && rewardedAd === null && (
        <TouchControls
          inVehicle={hud.inVehicle}
          canHijack={!!hud.nearbyVehicleName}
          nitroPct={hud.nitro}
          nitroActive={hud.nitroActive}
          onMove={handleTouchMove}
          onSprintButtonChange={handleTouchSprintButton}
          onLook={handleTouchLook}
          onFireChange={handleTouchFire}
          onJump={handleTouchJump}
          onHijack={handleTouchHijack}
          onSwapWeapon={handleTouchSwapWeapon}
          onDriveChange={handleTouchDrive}
        />
      )}

      {/* Sibling React HUD Overlay (shown once gameplay starts) */}
      {hud.gameStarted && (
        <GameHUD
          hud={hud}
          controlMode={controlMode}
          isMobileLayout={isMobileLayout}
          onCycleControlMode={handleCycleControlMode}
          onSelectWeapon={handleSelectWeapon}
          onTogglePhonk={handleTogglePhonk}
          onSelectMission={handleSelectMission}
          onOpenShop={() => setActiveModal((cur) => (cur === 'shop' ? 'none' : 'shop'))}
          onOpenLeaderboard={() => setActiveModal((cur) => (cur === 'leaderboard' ? 'none' : 'leaderboard'))}
          onOpenPause={() => setActiveModal((cur) => (cur === 'pause' ? 'none' : 'pause'))}
          onWatchDoubleDepositAd={() => setRewardedAd('double_deposit')}
        />
      )}

      {/* High-Stakes Gun, Gear & Garage Shop Modal */}
      {activeModal === 'shop' && (
        <ShopModal
          hud={hud}
          onBuyWeapon={handleBuyWeapon}
          onBuyGear={handleBuyGear}
          onBuyGarage={handleBuyGarage}
          onWatchFreeArmorAd={() => setRewardedAd('free_armor')}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* Competitive Leaderboard Modal */}
      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          hud={hud}
          nickname={nickname}
          onSaveNickname={handleSaveNickname}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* Pause Menu Modal */}
      {activeModal === 'pause' && (
        <PauseMenuModal
          musicVolume={hud.musicVolume}
          sfxVolume={hud.sfxVolume}
          onMusicVolumeChange={(v) => engineRef.current?.setMusicVolume(v)}
          onSfxVolumeChange={(v) => engineRef.current?.setSfxVolume(v)}
          onResume={() => setActiveModal('none')}
          onRestart={() => {
            engineRef.current?.restartSession();
            setActiveModal('none');
          }}
          onReturnToTitle={() => {
            engineRef.current?.returnToTitle();
            setActiveModal('none');
          }}
        />
      )}

      {/* CrazyGames-Ready Rewarded Ad Simulation Modal */}
      {rewardedAd !== null && (
        <RewardedAdModal
          kind={rewardedAd}
          rewardLabel={
            rewardedAd === 'free_armor'
              ? `Refills your Kevlar Armor to ${hud.maxArmor}/${hud.maxArmor} for free.`
              : `Instantly banks $${(hud.carriedCash * 2).toLocaleString()} (2x your $${hud.carriedCash.toLocaleString()} carried cash).`
          }
          onClaim={handleClaimRewardedAd}
          onCancel={handleCancelRewardedAd}
        />
      )}
    </main>
  );
}
