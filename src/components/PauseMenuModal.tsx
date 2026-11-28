import { Home, Music, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';

interface PauseMenuModalProps {
  musicVolume: number;
  sfxVolume: number;
  onMusicVolumeChange: (v: number) => void;
  onSfxVolumeChange: (v: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export function PauseMenuModal({
  musicVolume,
  sfxVolume,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResume,
  onRestart,
  onReturnToTitle,
}: PauseMenuModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Pause className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider text-white uppercase">
                Game Paused
              </h2>
              <p className="text-xs text-slate-400">Press ESC or P to resume</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* Volume Sliders */}
          <div className="space-y-3 rounded-lg border border-white/10 bg-slate-950/75 p-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Music className="h-3.5 w-3.5 text-fuchsia-400" />
                  Music Volume
                </span>
                <span className="font-mono-tabular text-fuchsia-300">{Math.round(musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(musicVolume * 100)}
                onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-fuchsia-400"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
                  SFX Volume
                </span>
                <span className="font-mono-tabular text-cyan-300">{Math.round(sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(sfxVolume * 100)}
                onChange={(e) => onSfxVolumeChange(Number(e.target.value) / 100)}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 font-display text-sm font-black tracking-wide text-slate-950 uppercase transition-colors hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Resume</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold tracking-wide text-cyan-200 uppercase transition-colors hover:bg-cyan-500/25"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart Position & Wanted</span>
            </button>

            <button
              type="button"
              onClick={onReturnToTitle}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-2.5 text-xs font-bold tracking-wide text-slate-200 uppercase transition-colors hover:bg-slate-700"
            >
              <Home className="h-4 w-4" />
              <span>Return to Title Screen</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
