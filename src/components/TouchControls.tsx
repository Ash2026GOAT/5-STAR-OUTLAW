import { useRef, useState } from 'react';
import { CarFront, Crosshair, RefreshCw, ArrowUp } from 'lucide-react';

interface TouchControlsProps {
  inVehicle: boolean;
  canHijack: boolean;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onFireChange: (firing: boolean) => void;
  onJump: () => void;
  onHijack: () => void;
  onSwapWeapon: () => void;
}

export function TouchControls({
  inVehicle,
  canHijack,
  onMove,
  onLook,
  onFireChange,
  onJump,
  onHijack,
  onSwapWeapon,
}: TouchControlsProps) {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const maxRadius = 46;

  const updateStickFromPoint = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    const normX = dx / maxRadius;
    const normY = dy / maxRadius;
    const isOuterSprint = dist > maxRadius * 0.78;
    setSprinting(isOuterSprint);
    onMove(normX, normY, isOuterSprint);
  };

  const resetStick = () => {
    stickTouchId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setSprinting(false);
    onMove(0, 0, false);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Upper & Right Screen Drag-to-Aim Surface */}
      <div
        className="pointer-events-auto absolute inset-0"
        style={{ touchAction: 'none' }}
        onTouchStart={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (lookTouchId.current === null) {
              lookTouchId.current = t.identifier;
              lastLookPos.current = { x: t.clientX, y: t.clientY };
            }
          }
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchId.current) {
              const dx = t.clientX - lastLookPos.current.x;
              const dy = t.clientY - lastLookPos.current.y;
              lastLookPos.current = { x: t.clientX, y: t.clientY };
              onLook(dx, dy);
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchId.current) {
              lookTouchId.current = null;
            }
          }
        }}
        onTouchCancel={() => {
          lookTouchId.current = null;
        }}
      />

      {/* Bottom-Left: Virtual Movement Thumbstick (push outer ring to sprint) */}
      <div
        ref={stickRef}
        className={`pointer-events-auto absolute bottom-5 left-5 flex h-32 w-32 items-center justify-center rounded-full border-2 bg-slate-950/70 shadow-xl ${
          sprinting ? 'border-amber-400' : 'border-cyan-400/45'
        }`}
        style={{ touchAction: 'none' }}
        onTouchStart={(e) => {
          e.stopPropagation();
          const t = e.changedTouches[0];
          if (t) {
            stickTouchId.current = t.identifier;
            updateStickFromPoint(t.clientX, t.clientY);
          }
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === stickTouchId.current) {
              updateStickFromPoint(t.clientX, t.clientY);
            }
          }
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          resetStick();
        }}
        onTouchCancel={(e) => {
          e.stopPropagation();
          resetStick();
        }}
      >
        <div
          className={`h-12 w-12 rounded-full border-2 shadow-lg ${
            sprinting
              ? 'border-amber-300 bg-amber-400/80'
              : 'border-cyan-300 bg-cyan-400/60'
          }`}
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
        <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-bold tracking-wider text-slate-300 uppercase">
          {sprinting ? (inVehicle ? 'Turbo' : 'Sprint') : 'Move'}
        </span>
      </div>

      {/* Bottom-Right: Circular Neon Action Buttons */}
      <div className="pointer-events-auto absolute right-5 bottom-5 flex items-end gap-3" style={{ touchAction: 'none' }}>
        <div className="flex flex-col items-center gap-3">
          {/* SWAP WEAPON */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onSwapWeapon();
            }}
            onClick={onSwapWeapon}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-purple-400/60 bg-slate-950/85 text-purple-300 shadow-lg active:scale-95"
            aria-label="Swap Weapon"
          >
            <RefreshCw className="h-5 w-5" />
          </button>

          {/* HIJACK / EXIT CAR */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onHijack();
            }}
            onClick={onHijack}
            className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg active:scale-95 ${
              canHijack || inVehicle
                ? 'border-amber-400 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-slate-950/80 text-slate-400'
            }`}
            aria-label="Hijack or Exit Vehicle"
          >
            <CarFront className="h-5 w-5" />
            <span className="text-[8px] font-bold uppercase">{inVehicle ? 'Exit' : 'Car'}</span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-3">
          {/* JUMP / HANDBRAKE */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onJump();
            }}
            onClick={onJump}
            className="flex h-13 w-13 flex-col items-center justify-center rounded-full border border-cyan-400/60 bg-slate-950/85 text-cyan-300 shadow-lg active:scale-95"
            aria-label="Jump or Handbrake"
          >
            <ArrowUp className="h-5 w-5" />
            <span className="text-[8px] font-bold uppercase">{inVehicle ? 'Brake' : 'Jump'}</span>
          </button>

          {/* FIRE */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onFireChange(true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              onFireChange(false);
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              onFireChange(false);
            }}
            className="flex h-18 w-18 flex-col items-center justify-center rounded-full border-2 border-rose-500 bg-rose-500/30 text-white shadow-xl active:scale-95"
            aria-label="Fire Weapon"
          >
            <Crosshair className="h-7 w-7 text-rose-300" />
            <span className="text-[9px] font-bold tracking-wider uppercase">Fire</span>
          </button>
        </div>
      </div>
    </div>
  );
}
