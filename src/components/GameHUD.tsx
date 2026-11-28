import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Landmark,
  Monitor,
  Music,
  Pause,
  Play,
  Shield,
  ShoppingBag,
  Skull,
  Smartphone,
  Star,
  Trophy,
  Truck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  WEAPONS,
  type ControlMode,
  type HudSnapshot,
  type MissionType,
  type WeaponId,
} from '../game/types';
import { MiniMap } from './MiniMap';

interface GameHUDProps {
  hud: HudSnapshot;
  controlMode: ControlMode;
  isMobileLayout: boolean;
  onCycleControlMode: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onTogglePhonk: () => void;
  onSelectMission: (type: MissionType) => void;
  onOpenShop: () => void;
  onOpenLeaderboard: () => void;
  onOpenPause: () => void;
  onWatchDoubleDepositAd: () => void;
}

const WEAPON_ORDER: WeaponId[] = ['pistol', 'rifle', 'shotgun', 'rocket', 'railgun'];

const CONTRACT_OPTIONS: { id: MissionType; label: string; colorClass: string }[] = [
  { id: 'gang_elimination', label: 'Gang $500', colorClass: 'text-yellow-300 border-yellow-400/50 bg-yellow-500/15' },
  { id: 'bank_heist', label: 'Heist $1.4k', colorClass: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15' },
  { id: 'street_race', label: 'Race $900', colorClass: 'text-fuchsia-300 border-fuchsia-400/50 bg-fuchsia-500/15' },
];

export function GameHUD({
  hud,
  controlMode,
  isMobileLayout,
  onCycleControlMode,
  onSelectWeapon,
  onTogglePhonk,
  onSelectMission,
  onOpenShop,
  onOpenLeaderboard,
  onOpenPause,
  onWatchDoubleDepositAd,
}: GameHUDProps) {
  const [controlsVisible, setControlsVisible] = useState(true);
  const [missionExpanded, setMissionExpanded] = useState(false);

  // Auto-hide bottom keyboard hints after 8 seconds of active gameplay
  useEffect(() => {
    if (!hud.gameStarted) return;
    const timer = window.setTimeout(() => {
      setControlsVisible(false);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [hud.gameStarted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.paused || !hud.gameStarted) return;
      if (e.code === 'KeyH') {
        setControlsVisible((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.paused, hud.gameStarted]);

  const distToTarget = Math.round(
    Math.hypot(hud.mission.targetX - hud.playerX, hud.mission.targetZ - hud.playerZ),
  );

  const modeLabel =
    controlMode === 'auto'
      ? isMobileLayout
        ? 'Touch'
        : 'PC'
      : controlMode === 'mobile'
        ? 'Mobile'
        : 'Desktop';

  const statusChips = (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      {hud.cashTruckActive && (
        <div className="rounded-lg border border-amber-400/70 bg-slate-950/92 px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wide text-amber-300 uppercase">
            <Truck className="h-3.5 w-3.5 text-amber-400" />
            <span>Cash Truck ($1,200)</span>
          </div>
        </div>
      )}

      {hud.deathBagTimer > 0 && hud.deathBagAmount > 0 && (
        <div className="rounded-lg border border-rose-500/70 bg-slate-950/92 px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-rose-300">
            <Skull className="h-3.5 w-3.5 text-rose-400" />
            <span>
              Death Bag: ${hud.deathBagAmount.toLocaleString()} ({hud.deathBagTimer}s)
            </span>
          </div>
        </div>
      )}

      {hud.comboCount >= 2 && (
        <div className="rounded-lg border border-amber-400/60 bg-slate-950/92 px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-1.5 font-display text-xs font-black tracking-wider text-amber-300">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span>COMBO x{hud.comboMultiplier}</span>
          </div>
          <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-[width] duration-75"
              style={{ width: `${Math.min(100, (hud.comboTimer / 6) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {hud.activePowerUp && (
        <div className="rounded-lg border border-cyan-400/60 bg-slate-950/92 px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-cyan-300">
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            <span>{hud.activePowerUp.label}</span>
            <span className="font-mono-tabular text-white">{Math.ceil(hud.activePowerUp.remaining)}s</span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-cyan-400 transition-[width] duration-100"
              style={{ width: `${Math.min(100, (hud.activePowerUp.remaining / hud.activePowerUp.duration) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {hud.inSafehouse && (
        <div className="flex flex-col items-end gap-1.5 rounded-lg border border-emerald-400/60 bg-slate-950/92 px-3 py-2 shadow-lg">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
            <Landmark className="h-3.5 w-3.5" />
            <span>{hud.carriedCash > 0 ? 'BANKING +10% BONUS...' : 'SAFEHOUSE VAULT SAFE'}</span>
          </div>
          {hud.carriedCash > 0 && (
            <>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-75"
                  style={{ width: `${Math.min(100, hud.safehouseProgress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={onWatchDoubleDepositAd}
                className="flex cursor-pointer items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-slate-950 uppercase transition-colors hover:bg-emerald-400"
              >
                <Play className="h-2.5 w-2.5 fill-slate-950" />
                <span>Watch Ad (2x Deposit)</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* VERY TOP EDGE: Slim Neon Syndicate XP & Rank Bar */}
      <div className="w-full border-b border-white/10 bg-slate-950/90 px-3 py-1 sm:px-5">
        <div className="mx-auto flex max-w-screen-2xl items-center gap-3 text-[11px]">
          <div className="flex items-center gap-1.5 font-display font-bold tracking-wide text-cyan-300 uppercase whitespace-nowrap">
            <span>LV.{hud.rankLevel}</span>
            <span className="text-white">{hud.rankTitle}</span>
          </div>

          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-fuchsia-400 transition-[width] duration-200"
              style={{ width: `${hud.rankProgressPct}%` }}
            />
          </div>

          <div className="flex items-center gap-2.5 font-mono-tabular whitespace-nowrap text-slate-300">
            <span>
              {hud.nextRankXp !== null ? `${hud.xp}/${hud.nextRankXp} XP` : `${hud.xp} XP · MAX`}
            </span>
            {hud.damageBonusPct > 0 && (
              <span className="font-bold text-amber-300">+{hud.damageBonusPct}% DMG</span>
            )}
          </div>
        </div>
      </div>

      {/* MAIN HUD CANVAS FRAME */}
      <div className="flex flex-1 flex-col justify-between px-2.5 pt-2.5 pb-4 sm:px-4 sm:pt-4 sm:pb-4">
        {/* TOP ROW */}
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* Top-Left: Compact Outlaw Status + Collapsible Contract Tracker */}
          <div className={`pointer-events-auto flex flex-col gap-1.5 sm:gap-2 ${isMobileLayout ? 'w-40' : 'w-68'}`}>
            <div className="rounded-lg border border-white/10 bg-slate-950/90 p-2 sm:p-2.5 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-black tracking-wider text-white uppercase drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]">
                  5-STAR <span className="text-amber-400">OUTLAW</span>
                </span>
                <div className="flex items-center gap-0.5" aria-label={`Wanted level ${hud.wantedStars} of 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-3.5 w-3.5 ${
                        star <= hud.wantedStars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Banked & Carried Cash */}
              <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-md bg-slate-900/85 px-2 py-1.5 text-[11px]">
                <div>
                  <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">Banked</div>
                  <div className="font-mono-tabular font-bold text-emerald-400">
                    ${hud.bankedCash.toLocaleString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                    Carried {hud.wantedBonusPct > 0 ? `(+${hud.wantedBonusPct}%)` : ''}
                  </div>
                  <div className="font-mono-tabular font-bold text-amber-300">
                    ${hud.carriedCash.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* HP & Armor Bars */}
              <div className="mt-2 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-5 text-[10px] font-bold text-rose-400">HP</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full bg-rose-500 transition-[width] duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular w-11 text-right text-[10px] text-slate-300">
                    {hud.health}/{hud.maxHealth}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Shield className="h-3 w-3 shrink-0 text-cyan-400" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full bg-cyan-400 transition-[width] duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100))}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular w-11 text-right text-[10px] text-slate-300">
                    {hud.armor}/{hud.maxArmor}
                  </span>
                </div>
              </div>
            </div>

            {/* Collapsible Contract Tracker */}
            <div className="rounded-lg border border-white/10 bg-slate-950/90 px-2.5 py-2 shadow-lg">
              <button
                type="button"
                onClick={() => setMissionExpanded((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: hud.mission.color }}
                    />
                    <span
                      className="font-display truncate text-[11px] font-bold uppercase"
                      style={{ color: hud.mission.color }}
                    >
                      {hud.mission.title}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-300">
                    <span className="font-mono-tabular font-semibold">{hud.mission.progressText}</span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-tabular text-slate-400">{distToTarget}m</span>
                  </div>
                </div>
                {missionExpanded ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </button>

              {missionExpanded && (
                <div className="mt-2 border-t border-white/10 pt-2">
                  <div className="flex items-center gap-1">
                    {CONTRACT_OPTIONS.map((c) => {
                      const active = hud.mission.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectMission(c.id)}
                          className={`flex-1 cursor-pointer truncate rounded border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                            active
                              ? c.colorClass
                              : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-300">{hud.mission.objective}</p>
                </div>
              )}
            </div>
          </div>

          {/* Top-Right: Single Clean Horizontal Action Row (+ Mobile MiniMap strictly below) */}
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <div className={`flex flex-wrap items-center justify-end ${isMobileLayout ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
              <button
                type="button"
                onClick={onOpenShop}
                className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-amber-400/50 bg-amber-500/20 font-bold text-amber-300 transition-colors hover:bg-amber-500/30 ${
                  isMobileLayout ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs sm:px-3'
                }`}
              >
                <ShoppingBag className={isMobileLayout ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
                <span>{isMobileLayout ? 'SHOP' : 'SHOP [B]'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenLeaderboard}
                className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-cyan-400/50 bg-cyan-500/15 font-bold text-cyan-300 transition-colors hover:bg-cyan-500/25 ${
                  isMobileLayout ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs sm:px-3'
                }`}
              >
                <Trophy className={isMobileLayout ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
                <span>{isMobileLayout ? 'RANK' : 'RANK [L]'}</span>
              </button>

              <button
                type="button"
                onClick={onCycleControlMode}
                className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-slate-950/90 font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white ${
                  isMobileLayout ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs'
                }`}
                title="Switch Touch / Desktop Mode"
              >
                {isMobileLayout ? (
                  <Smartphone className="h-3 w-3 text-cyan-400" />
                ) : (
                  <Monitor className="h-3.5 w-3.5 text-cyan-400" />
                )}
                <span>{modeLabel}</span>
              </button>

              <button
                type="button"
                onClick={onTogglePhonk}
                className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border font-semibold transition-colors ${
                  isMobileLayout ? 'px-1.5 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs'
                } ${
                  hud.phonkPlaying
                    ? 'border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-300'
                    : 'border-white/10 bg-slate-950/90 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
                title="Toggle 130 BPM Phonk Beat [M]"
              >
                {hud.phonkPlaying ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {!isMobileLayout && <Music className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{hud.phonkPlaying ? 'ON [M]' : 'AUDIO [M]'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenPause}
                className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-slate-950/90 font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white ${
                  isMobileLayout ? 'px-1.5 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs'
                }`}
                title="Pause Menu [P / ESC]"
                aria-label="Pause Menu"
              >
                <Pause className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">[P]</span>
              </button>
            </div>

            {isMobileLayout && (
              <div className="flex flex-col items-end gap-1.5">
                <MiniMap
                  compact
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerHeading={hud.playerHeading}
                  entities={hud.radarEntities}
                  wantedStars={hud.wantedStars}
                />
                {hud.inVehicle ? (
                  <div className="w-24 rounded-md border border-white/10 bg-slate-950/90 px-2 py-1 text-right">
                    <div className="font-mono-tabular text-xs font-bold text-white">
                      {hud.vehicleSpeedKmh} <span className="text-[9px] text-slate-400">KM/H</span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          hud.nitroActive ? 'bg-cyan-300' : 'bg-sky-500'
                        }`}
                        style={{ width: `${hud.nitro}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border border-white/10 bg-slate-950/90 px-2 py-1 text-[10px] font-semibold text-amber-300">
                    {WEAPONS[hud.equippedWeapon].name} ·{' '}
                    <span className="font-mono-tabular text-white">
                      {WEAPONS[hud.equippedWeapon].infiniteAmmo ? 'INF' : hud.ammo[hud.equippedWeapon]}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Status Chips & COMBO multiplier positioned cleanly above right-side action buttons */}
        {isMobileLayout && (
          <div className="pointer-events-none fixed right-4 bottom-[168px] z-10 flex flex-col items-end gap-1.5">
            {statusChips}
          </div>
        )}

        {/* CENTER VIEWPORT: Popups, Hit-Marker Crosshair, Prompts, Wasted Banner */}
        <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center">
          {hud.popups.map((p) => (
            <div
              key={p.id}
              className="font-mono-tabular absolute -translate-x-1/2 -translate-y-1/2 text-xs sm:text-sm font-extrabold tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                color: p.color,
                opacity: p.alpha,
              }}
            >
              {p.text}
            </div>
          ))}

          {!hud.inVehicle && !hud.isWasted && !hud.paused && (
            <div className="relative flex items-center justify-center">
              <Crosshair
                className={`h-5 w-5 transition-all duration-75 drop-shadow ${
                  hud.hitMarker === 'kill'
                    ? 'scale-125 text-rose-500'
                    : hud.aimLocked
                      ? 'scale-110 text-rose-500 drop-shadow-[0_0_6px_rgba(244,63,94,0.85)]'
                      : hud.hitMarker === 'hit'
                        ? 'scale-110 text-white'
                        : 'text-white/85'
                }`}
              />
              {hud.aimLocked && hud.hitMarker === 'none' && (
                <div className="absolute h-7 w-7 rounded-full border border-rose-500/75" />
              )}
              {hud.hitMarker !== 'none' && (
                <div className="absolute flex h-7 w-7 items-center justify-center">
                  <span
                    className={`absolute h-2.5 w-0.5 rotate-45 -translate-x-2 -translate-y-2 ${
                      hud.hitMarker === 'kill' ? 'bg-rose-500' : 'bg-white'
                    }`}
                  />
                  <span
                    className={`absolute h-2.5 w-0.5 -rotate-45 translate-x-2 -translate-y-2 ${
                      hud.hitMarker === 'kill' ? 'bg-rose-500' : 'bg-white'
                    }`}
                  />
                  <span
                    className={`absolute h-2.5 w-0.5 -rotate-45 -translate-x-2 translate-y-2 ${
                      hud.hitMarker === 'kill' ? 'bg-rose-500' : 'bg-white'
                    }`}
                  />
                  <span
                    className={`absolute h-2.5 w-0.5 rotate-45 translate-x-2 translate-y-2 ${
                      hud.hitMarker === 'kill' ? 'bg-rose-500' : 'bg-white'
                    }`}
                  />
                </div>
              )}
            </div>
          )}

          {hud.missionBanner && (
            <div className="absolute top-12 rounded-md border border-amber-400/50 bg-slate-950/92 px-5 py-1.5 font-display text-xs sm:text-sm font-bold tracking-wider text-amber-300 uppercase shadow-xl">
              {hud.missionBanner}
            </div>
          )}

          {hud.isWasted && (
            <div className="rounded-xl border border-rose-500/60 bg-slate-950/95 px-8 py-5 text-center shadow-2xl">
              <div className="font-display text-3xl sm:text-4xl font-bold tracking-widest text-rose-500">
                WASTED · ARRESTED
              </div>
              <p className="mt-2 font-mono-tabular text-sm font-black tracking-wide text-rose-400">
                UNBANKED CASH LOST (-70%): -${hud.wastedPenalty.toLocaleString()}
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-400">
                Safehouse Banked Cash 100% Safe · Race to Red Death Bag within 45s to recover half!
              </p>
            </div>
          )}

          {!hud.isWasted && !hud.paused && !hud.inVehicle && hud.nearbyVehiclePrompt && hud.nearbyVehiclePrompt.visible && (
            <div
              className="absolute -translate-x-1/2 -translate-y-full rounded-md border border-amber-400/75 bg-slate-950/94 px-3 py-1.5 text-center shadow-xl"
              style={{
                left: `${hud.nearbyVehiclePrompt.x}%`,
                top: `${hud.nearbyVehiclePrompt.y}%`,
              }}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-black tracking-wide text-amber-300 uppercase">
                <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono-tabular text-[10px] font-black text-slate-950">
                  {isMobileLayout ? 'TAP' : 'E'}
                </span>
                <span>HIJACK</span>
                <span className="text-slate-400">·</span>
                <span className="font-semibold text-cyan-200 normal-case">{hud.nearbyVehiclePrompt.name}</span>
              </div>
            </div>
          )}

          {!hud.isWasted && !hud.paused && hud.nearbyVehicleName && !hud.inVehicle && !hud.nearbyVehiclePrompt?.visible && (
            <div className="absolute bottom-36 sm:bottom-32 rounded-md border border-cyan-400/45 bg-slate-950/92 px-4 py-1.5 text-xs font-semibold text-cyan-200 shadow-lg">
              {isMobileLayout ? (
                `Tap HIJACK for ${hud.nearbyVehicleName}`
              ) : (
                <>
                  Press <span className="font-mono-tabular text-amber-300">[E]</span> HIJACK · {hud.nearbyVehicleName}
                </>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM ROW (Desktop): Radar Left, 5-Slot Weapon Bar & Auto-Hiding Hints Center, Status & Speed Right */}
        {!isMobileLayout && (
          <div className="flex items-end justify-between gap-4">
            {/* Bottom-Left: Circular Radar + Spacious Legend */}
            <div className="pointer-events-auto">
              <MiniMap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerHeading={hud.playerHeading}
                entities={hud.radarEntities}
                wantedStars={hud.wantedStars}
              />
            </div>

            {/* Bottom-Center: 5-Slot Weapon Bar + Auto-Hiding Keyboard Strip */}
            <div className="pointer-events-auto mb-1 flex flex-col items-center gap-2">
              <div className="flex gap-1.5 rounded-lg border border-white/10 bg-slate-950/92 p-1.5 shadow-xl">
                {WEAPON_ORDER.map((wId) => {
                  const spec = WEAPONS[wId];
                  const unlocked = hud.unlockedWeapons[wId];
                  const active = hud.equippedWeapon === wId && !hud.inVehicle;
                  const ammoCount = spec.infiniteAmmo ? 'INF' : String(hud.ammo[wId]);
                  return (
                    <button
                      key={wId}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectWeapon(wId)}
                      className={`flex min-w-[78px] cursor-pointer flex-col items-start rounded-md border px-2 py-1 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : unlocked
                            ? 'border-transparent bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                            : 'cursor-not-allowed border-transparent bg-slate-900/40 text-slate-600'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-[10px] font-bold">
                        <span>[{spec.slot}]</span>
                        <span className="font-mono-tabular">{unlocked ? ammoCount : 'LOCKED'}</span>
                      </div>
                      <span className="mt-0.5 max-w-[78px] truncate text-[10px] font-medium">
                        {spec.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col items-center">
                {controlsVisible && (
                  <div className="mb-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-slate-950/92 px-3.5 py-1.5 text-[11px] text-slate-300 shadow-lg">
                    <span>
                      <strong className="text-white">WASD</strong> {hud.inVehicle ? 'Drive' : 'Move'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      <strong className="text-white">Shift</strong> {hud.inVehicle ? 'Nitro' : 'Sprint'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      <strong className="text-amber-300">E</strong> {hud.inVehicle ? 'Exit' : 'Hijack'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      <strong className="text-white">Click</strong> Fire
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      <strong className="text-white">P</strong> Pause
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setControlsVisible((v) => !v)}
                  className="flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-slate-950/85 px-3 py-1 text-[10px] font-medium text-slate-400 hover:text-white"
                >
                  {controlsVisible ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
                  <span>[H] Controls</span>
                </button>
              </div>
            </div>

            {/* Bottom-Right: Combo, Power-Up, Safehouse Progress & Speedometer + Nitro */}
            <div className="flex w-52 flex-col items-end gap-2 text-right">
              {statusChips}

              {hud.inVehicle ? (
                <div className="w-full rounded-lg border border-white/10 bg-slate-950/90 p-3 shadow-lg">
                  <div className="truncate text-xs font-semibold text-amber-300">{hud.vehicleName}</div>
                  <div className="mt-1 flex items-baseline justify-end gap-1">
                    <span className="font-mono-tabular font-display text-3xl font-bold text-white">
                      {hud.vehicleSpeedKmh}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">KM/H</span>
                  </div>

                  {/* Nitro Boost Bar */}
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
                      <span className={hud.nitroActive ? 'text-cyan-300' : 'text-sky-400'}>
                        NITRO [SHIFT]
                      </span>
                      <span className="font-mono-tabular text-slate-300">{hud.nitro}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          hud.nitroActive ? 'bg-cyan-300' : 'bg-sky-500'
                        }`}
                        style={{ width: `${hud.nitro}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-slate-400">
                    <span>Chassis {hud.vehicleHealth}%</span>
                    <span>·</span>
                    <span>[E] Exit</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-white/10 bg-slate-950/85 px-3 py-1.5 text-[11px] text-slate-400">
                  {hud.pointerLocked ? 'Aim Locked (Esc)' : 'Click viewport to aim'}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
