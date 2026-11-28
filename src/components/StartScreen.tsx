import { useState, type FormEvent } from 'react';
import { Play, Star } from 'lucide-react';
import type { RankTitle } from '../game/types';

interface StartScreenProps {
  initialNickname: string;
  bankedCash: number;
  rankTitle: RankTitle;
  rankLevel: number;
  onPlay: (nickname: string) => void;
}

export function StartScreen({
  initialNickname,
  bankedCash,
  rankTitle,
  rankLevel,
  onPlay,
}: StartScreenProps) {
  const [nameInput, setNameInput] = useState(initialNickname);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onPlay(nameInput.trim() || 'GhostRunner');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/75 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/92 p-7 text-center shadow-2xl"
      >
        <div className="mx-auto mb-3 flex items-center justify-center gap-1.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star key={star} className="h-5 w-5 fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]" />
          ))}
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-black tracking-wider text-white uppercase drop-shadow-[0_0_24px_rgba(34,211,238,0.45)]">
          5-STAR <span className="text-amber-400">OUTLAW</span>
        </h1>

        <p className="mt-2.5 text-xs font-medium tracking-wide text-slate-300">
          Open-World Cyber Crime · Combos · Safehouse Banking · Police Chases
        </p>

        {bankedCash > 0 && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span>Lv.{rankLevel} {rankTitle}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-tabular">Banked ${bankedCash.toLocaleString()}</span>
          </div>
        )}

        <div className="mt-6 text-left">
          <label htmlFor="outlaw-nickname" className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Outlaw Alias
          </label>
          <input
            id="outlaw-nickname"
            type="text"
            maxLength={18}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Enter nickname..."
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-900 px-4 py-3 text-sm font-semibold text-white outline-none transition-colors focus:border-cyan-400"
          />
        </div>

        <button
          type="submit"
          className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-6 py-3.5 font-display text-base font-black tracking-widest text-slate-950 uppercase shadow-[0_0_28px_rgba(245,158,11,0.5)] transition-transform hover:scale-[1.02] active:scale-[0.98] animate-pulse"
        >
          <Play className="h-5 w-5 fill-slate-950" />
          <span>PLAY NOW</span>
        </button>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400">
          <span>WASD Move</span>
          <span>·</span>
          <span>Click Fire</span>
          <span>·</span>
          <span>E Hijack</span>
          <span>·</span>
          <span>B Shop</span>
          <span>·</span>
          <span>M Phonk</span>
        </div>
      </form>
    </div>
  );
}
