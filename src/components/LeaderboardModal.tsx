import { useState } from 'react';
import { Award, Crown, ShieldAlert, Skull, Trophy, X } from 'lucide-react';
import { buildLeaderboard } from '../game/storage';
import type { HudSnapshot, RankBadge } from '../game/types';

interface LeaderboardModalProps {
  hud: HudSnapshot;
  nickname: string;
  onSaveNickname: (name: string) => void;
  onClose: () => void;
}

const BADGE_STYLE: Record<RankBadge, string> = {
  Bronze: 'border-amber-700/50 bg-amber-950/60 text-amber-400',
  Silver: 'border-slate-400/50 bg-slate-800 text-slate-200',
  Gold: 'border-yellow-400/60 bg-yellow-500/15 text-yellow-300',
  'Syndicate King': 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-300',
};

export function LeaderboardModal({ hud, nickname, onSaveNickname, onClose }: LeaderboardModalProps) {
  const [draftName, setDraftName] = useState(nickname);
  const [sortBy, setSortBy] = useState<'cash' | 'kills' | 'wanted'>('cash');
  const [savedNotice, setSavedNotice] = useState(false);

  const entries = buildLeaderboard(
    nickname,
    hud.totalCashEarned,
    hud.kills,
    hud.highestWantedTime,
    sortBy,
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveNickname(draftName);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white uppercase">
                Syndicate Rankings
              </h2>
              <p className="text-xs text-slate-400">
                Lifetime Cash Earned · Eliminations · Wanted Survival
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition-colors hover:border-white/30 hover:text-white"
            aria-label="Close Leaderboard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nickname & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-900 px-5 py-3">
          <form onSubmit={handleSave} className="flex items-center gap-2">
            <label htmlFor="syndicate-nick" className="text-xs font-medium text-slate-400">
              Syndicate Alias
            </label>
            <input
              id="syndicate-nick"
              type="text"
              maxLength={18}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="w-40 rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-cyan-400"
              placeholder="Enter nickname"
            />
            <button
              type="submit"
              className="cursor-pointer whitespace-nowrap rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400"
            >
              {savedNotice ? 'Saved' : 'Save Name'}
            </button>
          </form>

          <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setSortBy('cash')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                sortBy === 'cash' ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              Total Cash
            </button>
            <button
              type="button"
              onClick={() => setSortBy('kills')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                sortBy === 'kills' ? 'bg-slate-800 text-rose-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              Eliminations
            </button>
            <button
              type="button"
              onClick={() => setSortBy('wanted')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                sortBy === 'wanted' ? 'bg-slate-800 text-amber-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              Wanted Time
            </button>
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="overflow-y-auto p-5">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400 uppercase">
                <th className="pb-2.5 pr-3">#</th>
                <th className="pb-2.5 pr-3">Operative</th>
                <th className="pb-2.5 pr-3">Tier</th>
                <th className="pb-2.5 pr-3 text-right">Cash Earned</th>
                <th className="pb-2.5 pr-3 text-right">Elims</th>
                <th className="pb-2.5 text-right">Wanted Best</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {entries.map((row, idx) => (
                <tr
                  key={row.id}
                  className={row.isPlayer ? 'bg-cyan-500/10 font-semibold text-white' : 'text-slate-300'}
                >
                  <td className="font-mono-tabular py-3 pr-3 font-bold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span className={row.isPlayer ? 'text-cyan-300' : 'text-white'}>
                        {row.nickname}
                      </span>
                      {row.isPlayer && (
                        <span className="text-[10px] font-bold text-cyan-400 uppercase">
                          You
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[row.badge]}`}
                    >
                      {row.badge === 'Syndicate King' ? (
                        <Crown className="h-3 w-3" />
                      ) : (
                        <Award className="h-3 w-3" />
                      )}
                      {row.badge}
                    </span>
                  </td>
                  <td className="font-mono-tabular py-3 pr-3 text-right text-emerald-400">
                    ${row.totalCashEarned.toLocaleString()}
                  </td>
                  <td className="font-mono-tabular py-3 pr-3 text-right text-rose-400">
                    <span className="inline-flex items-center justify-end gap-1">
                      <Skull className="h-3 w-3 opacity-70" />
                      {row.kills}
                    </span>
                  </td>
                  <td className="font-mono-tabular py-3 text-right text-amber-300">
                    <span className="inline-flex items-center justify-end gap-1">
                      <ShieldAlert className="h-3 w-3 opacity-70" />
                      {row.highestWantedTime}s
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
