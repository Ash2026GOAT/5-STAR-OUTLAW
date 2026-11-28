import { useEffect, useState } from 'react';
import { Play, Sparkles, X } from 'lucide-react';

export type RewardedAdKind = 'free_armor' | 'double_deposit';

interface RewardedAdModalProps {
  kind: RewardedAdKind;
  rewardLabel: string;
  onClaim: () => void;
  onCancel: () => void;
}

interface CrazyGamesWindow extends Window {
  CrazyGames?: {
    SDK?: {
      ad?: {
        requestAd?: (
          type: 'rewarded' | 'midgame',
          callbacks: {
            adStarted?: () => void;
            adFinished?: () => void;
            adError?: () => void;
          },
        ) => void;
      };
    };
  };
}

export function RewardedAdModal({ kind, rewardLabel, onClaim, onCancel }: RewardedAdModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(3);
  const [sdkMode, setSdkMode] = useState(false);

  useEffect(() => {
    const cg = (window as CrazyGamesWindow).CrazyGames?.SDK?.ad;
    if (cg?.requestAd) {
      setSdkMode(true);
      cg.requestAd('rewarded', {
        adFinished: () => onClaim(),
        adError: () => onCancel(),
      });
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onClaim, onCancel]);

  const progressPct = ((3 - secondsLeft) / 3) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-amber-400/40 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950 px-5 py-3.5">
          <div className="flex items-center gap-2 text-amber-300">
            <Play className="h-4 w-4 fill-amber-300" />
            <span className="font-display text-sm font-bold tracking-wider uppercase">
              Syndicate Sponsor Break
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-slate-900 text-slate-400 hover:text-white"
            aria-label="Cancel Ad"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
            <Sparkles className="h-7 w-7" />
          </div>

          <h3 className="mt-3 font-display text-lg font-bold text-white">
            {kind === 'free_armor' ? 'Free Full Kevlar Refill' : '2x Safehouse Vault Deposit'}
          </h3>
          <p className="mt-1 text-xs text-slate-300">{rewardLabel}</p>

          {!sdkMode && (
            <>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="mt-4">
                {secondsLeft > 0 ? (
                  <div className="font-mono-tabular text-xs font-semibold text-amber-300">
                    Reward unlocks in {secondsLeft}s...
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onClaim}
                    className="w-full cursor-pointer rounded-lg bg-emerald-500 px-4 py-2.5 font-display text-sm font-black tracking-wide text-slate-950 uppercase transition-colors hover:bg-emerald-400"
                  >
                    Claim Reward Now
                  </button>
                )}
              </div>
            </>
          )}

          {sdkMode && (
            <p className="mt-4 text-xs text-slate-400">Connecting to CrazyGames rewarded ad...</p>
          )}
        </div>
      </div>
    </div>
  );
}
