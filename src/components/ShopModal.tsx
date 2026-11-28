import { useState } from 'react';
import { Car, Check, Flame, Lock, Play, Shield, ShoppingBag, Sparkles, UserCheck, X, Zap } from 'lucide-react';
import {
  GARAGE_ITEMS,
  GEAR_ITEMS,
  WEAPONS,
  type GarageItemId,
  type GearId,
  type HudSnapshot,
  type WeaponId,
} from '../game/types';

interface ShopModalProps {
  hud: HudSnapshot;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyGear: (id: GearId) => void;
  onBuyGarage: (id: GarageItemId) => void;
  onWatchFreeArmorAd: () => void;
  onClose: () => void;
}

const WEAPON_LIST: WeaponId[] = ['pistol', 'rifle', 'shotgun', 'rocket', 'railgun'];

export function ShopModal({
  hud,
  onBuyWeapon,
  onBuyGear,
  onBuyGarage,
  onWatchFreeArmorAd,
  onClose,
}: ShopModalProps) {
  const [tab, setTab] = useState<'weapons' | 'garage'>('weapons');
  const armorFull = hud.armor >= hud.maxArmor;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white uppercase">
                Syndicate Black Market
              </h2>
              <p className="text-xs text-slate-400">Hardcore weapons, garage mods &amp; outlaw skins</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] font-medium text-slate-400">Available Cash</div>
              <div className="font-mono-tabular text-xl font-bold text-emerald-400">
                ${hud.cash.toLocaleString()}
              </div>
              <div className="font-mono-tabular text-[10px] text-slate-400">
                Banked ${hud.bankedCash.toLocaleString()} · Carried ${hud.carriedCash.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition-colors hover:border-white/30 hover:text-white"
              aria-label="Close Shop"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Shop Category Tabs */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-950/60 px-5 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('weapons')}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-bold uppercase transition-colors ${
                tab === 'weapons'
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                  : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Weapons &amp; Gear</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('garage')}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-bold uppercase transition-colors ${
                tab === 'garage'
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-300'
                  : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              <span>Garage &amp; Style</span>
            </button>
          </div>

          <button
            type="button"
            disabled={armorFull}
            onClick={onWatchFreeArmorAd}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
              armorFull
                ? 'cursor-not-allowed border-white/10 bg-slate-900 text-slate-500'
                : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{armorFull ? 'Armor Full' : 'Watch Ad: Free Armor Refill'}</span>
          </button>
        </div>

        {/* Content */}
        {tab === 'weapons' ? (
          <div className="grid gap-5 overflow-y-auto p-5 lg:grid-cols-5">
            {/* Weapons Column */}
            <div className="space-y-3 lg:col-span-3">
              <h3 className="font-display text-xs font-bold tracking-wider text-slate-300 uppercase">
                Arsenal (Slots 1-5)
              </h3>

              <div className="space-y-2.5">
                {WEAPON_LIST.map((wId) => {
                  const spec = WEAPONS[wId];
                  const owned = hud.unlockedWeapons[wId];
                  const equipped = hud.equippedWeapon === wId;
                  const canAfford = hud.cash >= spec.price;
                  const shortage = spec.price - hud.cash;
                  const needsAmmo = owned && !spec.infiniteAmmo && hud.ammo[wId] < spec.maxAmmo;
                  const canRefill = hud.cash >= 500;

                  return (
                    <div
                      key={wId}
                      className={`flex items-center justify-between gap-4 rounded-lg border p-3.5 transition-colors ${
                        equipped
                          ? 'border-amber-400/60 bg-slate-800/90'
                          : 'border-white/10 bg-slate-950/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-mono-tabular text-xs font-bold"
                            style={{ color: spec.color }}
                          >
                            [{spec.slot}]
                          </span>
                          <span className="font-display truncate text-sm font-bold text-white">
                            {spec.name}
                          </span>
                          {owned && (
                            <span className="font-mono-tabular text-[11px] font-semibold text-emerald-400">
                              · Owned ({spec.infiniteAmmo ? 'INF' : `${hud.ammo[wId]}/${spec.maxAmmo}`})
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{spec.description}</p>
                      </div>

                      <div className="shrink-0">
                        {!owned ? (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyWeapon(wId)}
                            className={`flex min-w-[144px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                              canAfford
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'cursor-not-allowed border border-white/10 bg-slate-900 text-slate-400'
                            }`}
                          >
                            {!canAfford && <Lock className="h-3.5 w-3.5 text-rose-400" />}
                            <span className="font-mono-tabular">
                              {canAfford
                                ? `Buy $${spec.price.toLocaleString()}`
                                : `Need $${shortage.toLocaleString()} more`}
                            </span>
                          </button>
                        ) : needsAmmo ? (
                          <button
                            type="button"
                            disabled={!canRefill}
                            onClick={() => onBuyWeapon(wId)}
                            className={`min-w-[144px] cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                              canRefill
                                ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            Refill Ammo · $500
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onBuyWeapon(wId)}
                            className={`flex min-w-[144px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-bold transition-colors ${
                              equipped
                                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                                : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{equipped ? 'Equipped' : 'Equip'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Gear & Cybernetic Upgrades Column */}
            <div className="space-y-3 lg:col-span-2">
              <h3 className="font-display text-xs font-bold tracking-wider text-slate-300 uppercase">
                Gear &amp; Cybernetics
              </h3>

              <div className="space-y-2.5">
                {GEAR_ITEMS.map((item) => {
                  const ownedPerm =
                    (item.id === 'sprint_boots' && hud.hasSprintBoots) ||
                    (item.id === 'exo_suit' && hud.hasExoSuit);
                  const fullConsumable =
                    (item.id === 'medkit' && hud.health >= hud.maxHealth) ||
                    (item.id === 'armor' && hud.armor >= hud.maxArmor);
                  const canAfford = hud.cash >= item.price;
                  const shortage = item.price - hud.cash;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-white/10 bg-slate-950/70 p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display flex items-center gap-1.5 text-sm font-bold text-white">
                            {item.id === 'sprint_boots' ? (
                              <Zap className="h-4 w-4 text-amber-400" />
                            ) : item.id === 'exo_suit' ? (
                              <Shield className="h-4 w-4 text-cyan-400" />
                            ) : null}
                            {item.name}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                            ${item.price.toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                      </div>

                      <button
                        type="button"
                        disabled={ownedPerm || fullConsumable || !canAfford}
                        onClick={() => onBuyGear(item.id)}
                        className={`w-full cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                          ownedPerm
                            ? 'cursor-default border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : fullConsumable
                              ? 'cursor-not-allowed bg-slate-800 text-slate-400'
                              : canAfford
                                ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                                : 'cursor-not-allowed border border-white/10 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {ownedPerm
                          ? 'Installed'
                          : fullConsumable
                            ? item.id === 'medkit'
                              ? 'HP Already Full'
                              : 'Armor Already Full'
                            : canAfford
                              ? `Purchase · $${item.price.toLocaleString()}`
                              : `Need $${shortage.toLocaleString()} more`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-2">
            {GARAGE_ITEMS.map((item) => {
              const owned =
                (item.id === 'nitro_turbo' && hud.hasNitroTurbo) ||
                (item.id === 'armored_chassis' && hud.hasArmoredChassis) ||
                (item.id === 'neon_underglow' && hud.hasNeonUnderglow) ||
                (item.id === 'cyber_ghost_skin' && hud.hasCyberGhostSkin);
              const isSkin = item.id === 'cyber_ghost_skin';
              const skinActive = isSkin && hud.cyberGhostEquipped;
              const canAfford = hud.cash >= item.price;
              const shortage = item.price - hud.cash;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-4 rounded-xl border p-4 transition-colors ${
                    owned
                      ? 'border-cyan-400/50 bg-slate-800/80'
                      : 'border-white/10 bg-slate-950/75'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                        {item.category}
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-emerald-400">
                        ${item.price.toLocaleString()}
                      </span>
                    </div>

                    <h4 className="mt-1.5 flex items-center gap-2 font-display text-base font-bold text-white">
                      {item.id === 'nitro_turbo' && <Flame className="h-4 w-4 text-sky-400" />}
                      {item.id === 'armored_chassis' && <Shield className="h-4 w-4 text-amber-400" />}
                      {item.id === 'neon_underglow' && <Sparkles className="h-4 w-4 text-cyan-400" />}
                      {item.id === 'cyber_ghost_skin' && <UserCheck className="h-4 w-4 text-fuchsia-400" />}
                      <span>{item.name}</span>
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{item.description}</p>
                  </div>

                  {owned ? (
                    isSkin ? (
                      <button
                        type="button"
                        onClick={() => onBuyGarage(item.id)}
                        className={`w-full cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-bold uppercase transition-colors ${
                          skinActive
                            ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
                            : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {skinActive ? 'Equipped (Click to Unequip)' : 'Owned · Equip Skin'}
                      </button>
                    ) : (
                      <div className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        <span>Active on All Hijacked Rides</span>
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyGarage(item.id)}
                      className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                        canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'cursor-not-allowed border border-white/10 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {!canAfford && <Lock className="h-3.5 w-3.5 text-rose-400" />}
                      <span className="font-mono-tabular">
                        {canAfford
                          ? `Unlock · $${item.price.toLocaleString()}`
                          : `Need $${shortage.toLocaleString()} more`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
