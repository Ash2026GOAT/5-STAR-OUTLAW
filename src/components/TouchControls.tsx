import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUp,
  CarFront,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Flame,
  Footprints,
  LogOut,
  RefreshCw,
} from 'lucide-react';

export interface TouchDriveState {
  left?: boolean;
  right?: boolean;
  gas?: boolean;
  brake?: boolean;
  nitro?: boolean;
}

interface TouchControlsProps {
  inVehicle: boolean;
  canHijack: boolean;
  nitroPct: number;
  nitroActive: boolean;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onSprintButtonChange: (active: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onFireChange: (firing: boolean) => void;
  onJump: () => void;
  onHijack: () => void;
  onSwapWeapon: () => void;
  onDriveChange: (drive: TouchDriveState) => void;
}

interface HoldButtonProps {
  ariaLabel: string;
  baseClassName: string;
  pressedClassName: string;
  onHoldChange: (active: boolean) => void;
  resetSignal: boolean;
  children: ReactNode;
}

function MultiTouchHoldButton({
  ariaLabel,
  baseClassName,
  pressedClassName,
  onHoldChange,
  resetSignal,
  children,
}: HoldButtonProps) {
  const activeIdsRef = useRef<Set<number>>(new Set());
  const onHoldChangeRef = useRef(onHoldChange);
  onHoldChangeRef.current = onHoldChange;
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    activeIdsRef.current.clear();
    setPressed(false);
    onHoldChangeRef.current(false);
    return () => {
      activeIdsRef.current.clear();
      onHoldChangeRef.current(false);
    };
  }, [resetSignal]);

  const releaseId = (id: number) => {
    if (!activeIdsRef.current.has(id)) return;
    activeIdsRef.current.delete(id);
    if (activeIdsRef.current.size === 0) {
      setPressed(false);
      onHoldChangeRef.current(false);
    }
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={pressed}
      style={{ touchAction: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture errors
        }
        const wasEmpty = activeIdsRef.current.size === 0;
        activeIdsRef.current.add(e.pointerId);
        if (wasEmpty) {
          setPressed(true);
          onHoldChangeRef.current(true);
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        releaseId(e.pointerId);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        releaseId(e.pointerId);
      }}
      onLostPointerCapture={(e) => {
        releaseId(e.pointerId);
      }}
      className={`${baseClassName} transition-transform duration-75 ${
        pressed ? `${pressedClassName} scale-95` : ''
      }`}
    >
      {children}
    </button>
  );
}

interface TapButtonProps {
  ariaLabel: string;
  baseClassName: string;
  pressedClassName: string;
  onTrigger: () => void;
  resetSignal: boolean;
  children: ReactNode;
}

function MultiTouchTapButton({
  ariaLabel,
  baseClassName,
  pressedClassName,
  onTrigger,
  resetSignal,
  children,
}: TapButtonProps) {
  const activeIdsRef = useRef<Set<number>>(new Set());
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    activeIdsRef.current.clear();
    setPressed(false);
  }, [resetSignal]);

  const releaseId = (id: number) => {
    if (!activeIdsRef.current.has(id)) return;
    activeIdsRef.current.delete(id);
    if (activeIdsRef.current.size === 0) {
      setPressed(false);
    }
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      style={{ touchAction: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture errors
        }
        const wasEmpty = activeIdsRef.current.size === 0;
        activeIdsRef.current.add(e.pointerId);
        if (wasEmpty) {
          setPressed(true);
          onTrigger();
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        releaseId(e.pointerId);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        releaseId(e.pointerId);
      }}
      onLostPointerCapture={(e) => {
        releaseId(e.pointerId);
      }}
      className={`${baseClassName} transition-transform duration-75 ${
        pressed ? `${pressedClassName} scale-95` : ''
      }`}
    >
      {children}
    </button>
  );
}

export function TouchControls({
  inVehicle,
  canHijack,
  nitroPct,
  nitroActive,
  onMove,
  onSprintButtonChange,
  onLook,
  onFireChange,
  onJump,
  onHijack,
  onSwapWeapon,
  onDriveChange,
}: TouchControlsProps) {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickSprinting, setStickSprinting] = useState(false);

  const maxRadius = 46;

  const resetStick = () => {
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setStickSprinting(false);
    onMove(0, 0, false);
  };

  // Clear all active touch states cleanly when switching between on-foot and driving
  useEffect(() => {
    stickPointerId.current = null;
    lookPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setStickSprinting(false);
    onMove(0, 0, false);
    onSprintButtonChange(false);
    onFireChange(false);
    onDriveChange({ left: false, right: false, gas: false, brake: false, nitro: false });
  }, [inVehicle, onMove, onSprintButtonChange, onFireChange, onDriveChange]);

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
    setStickSprinting(isOuterSprint);
    onMove(normX, normY, isOuterSprint);
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Upper & Middle Screen Drag-to-Look Surface (multi-touch safe) */}
      <div
        className="pointer-events-auto absolute inset-0"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          if (lookPointerId.current === null) {
            lookPointerId.current = e.pointerId;
            lastLookPos.current = { x: e.clientX, y: e.clientY };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic capture failures
            }
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerId === lookPointerId.current) {
            const dx = e.clientX - lastLookPos.current.x;
            const dy = e.clientY - lastLookPos.current.y;
            lastLookPos.current = { x: e.clientX, y: e.clientY };
            onLook(dx, dy);
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerId === lookPointerId.current) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (e.pointerId === lookPointerId.current) {
            lookPointerId.current = null;
          }
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === lookPointerId.current) {
            lookPointerId.current = null;
          }
        }}
      />

      {inVehicle ? (
        <>
          {/* IN-VEHICLE BOTTOM-LEFT: Tactile LEFT (<) & RIGHT (>) Steering Arrow Buttons */}
          <div
            className="pointer-events-auto absolute bottom-5 left-3.5 sm:left-5 flex items-center gap-2.5 sm:gap-3"
            style={{ touchAction: 'none' }}
          >
            <MultiTouchHoldButton
              ariaLabel="Steer Left"
              resetSignal={inVehicle}
              onHoldChange={(active) => onDriveChange({ left: active })}
              baseClassName="flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 border-cyan-400/70 bg-slate-950/85 text-cyan-200 shadow-xl"
              pressedClassName="!border-cyan-200 !bg-cyan-400/45 !text-white shadow-[0_0_24px_rgba(34,211,238,0.65)]"
            >
              <ChevronLeft className="h-9 w-9 sm:h-11 sm:w-11 stroke-[2.75]" />
              <span className="text-[9px] font-black tracking-widest uppercase">Left</span>
            </MultiTouchHoldButton>

            <MultiTouchHoldButton
              ariaLabel="Steer Right"
              resetSignal={inVehicle}
              onHoldChange={(active) => onDriveChange({ right: active })}
              baseClassName="flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 border-cyan-400/70 bg-slate-950/85 text-cyan-200 shadow-xl"
              pressedClassName="!border-cyan-200 !bg-cyan-400/45 !text-white shadow-[0_0_24px_rgba(34,211,238,0.65)]"
            >
              <ChevronRight className="h-9 w-9 sm:h-11 sm:w-11 stroke-[2.75]" />
              <span className="text-[9px] font-black tracking-widest uppercase">Right</span>
            </MultiTouchHoldButton>
          </div>

          {/* IN-VEHICLE BOTTOM-RIGHT: EXIT CAR, NITRO BOOST, BRAKE/REVERSE (▼), GAS/ACCELERATE (▲) */}
          <div
            className="pointer-events-auto absolute right-3.5 sm:right-5 bottom-5 flex items-end gap-2 sm:gap-2.5"
            style={{ touchAction: 'none' }}
          >
            {/* Secondary stack: EXIT CAR + NITRO BOOST */}
            <div className="flex flex-col items-center gap-2">
              <MultiTouchTapButton
                ariaLabel="Exit Vehicle"
                resetSignal={inVehicle}
                onTrigger={onHijack}
                baseClassName="flex h-11 w-14 sm:h-12 sm:w-16 flex-col items-center justify-center rounded-xl border-2 border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-lg"
                pressedClassName="!border-amber-200 !bg-amber-400/50 !text-white shadow-[0_0_18px_rgba(251,191,36,0.65)]"
              >
                <LogOut className="h-4 w-4" />
                <span className="text-[8px] font-black tracking-wider uppercase">Exit</span>
              </MultiTouchTapButton>

              <MultiTouchHoldButton
                ariaLabel="Nitro Boost"
                resetSignal={inVehicle}
                onHoldChange={(active) => onDriveChange({ nitro: active })}
                baseClassName={`relative flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center overflow-hidden rounded-xl border-2 shadow-lg ${
                  nitroActive
                    ? 'border-cyan-200 bg-sky-400/45 text-white shadow-[0_0_24px_rgba(56,189,248,0.75)]'
                    : 'border-sky-400/75 bg-slate-950/85 text-sky-300'
                }`}
                pressedClassName="!border-cyan-200 !bg-sky-400/55 !text-white shadow-[0_0_26px_rgba(56,189,248,0.85)]"
              >
                <Flame className="h-5 w-5 sm:h-6 sm:w-6" />
                <span className="text-[8px] font-black tracking-wider uppercase">Nitro</span>
                <div className="absolute right-1.5 bottom-1 left-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-cyan-300 transition-[width] duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, nitroPct))}%` }}
                  />
                </div>
              </MultiTouchHoldButton>
            </div>

            {/* BRAKE / REVERSE (▼) */}
            <MultiTouchHoldButton
              ariaLabel="Brake or Reverse"
              resetSignal={inVehicle}
              onHoldChange={(active) => onDriveChange({ brake: active })}
              baseClassName="flex h-16 w-14 sm:h-18 sm:w-16 flex-col items-center justify-center rounded-2xl border-2 border-rose-500/80 bg-rose-500/20 text-rose-200 shadow-xl"
              pressedClassName="!border-rose-200 !bg-rose-500/55 !text-white shadow-[0_0_24px_rgba(244,63,94,0.7)]"
            >
              <ChevronDown className="h-7 w-7 sm:h-8 sm:w-8 stroke-[2.75]" />
              <span className="text-[9px] font-black tracking-wider uppercase">Rev</span>
            </MultiTouchHoldButton>

            {/* GAS / ACCELERATE (▲) */}
            <MultiTouchHoldButton
              ariaLabel="Gas Accelerate"
              resetSignal={inVehicle}
              onHoldChange={(active) => onDriveChange({ gas: active })}
              baseClassName="flex h-20 w-16 sm:h-24 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 border-emerald-400/85 bg-emerald-500/25 text-emerald-200 shadow-xl"
              pressedClassName="!border-emerald-200 !bg-emerald-400/55 !text-white shadow-[0_0_26px_rgba(52,211,153,0.75)]"
            >
              <ChevronUp className="h-9 w-9 sm:h-11 sm:w-11 stroke-[2.75]" />
              <span className="text-[10px] font-black tracking-widest uppercase">Gas</span>
            </MultiTouchHoldButton>
          </div>
        </>
      ) : (
        <>
          {/* ON-FOOT BOTTOM-LEFT: Virtual Movement Thumbstick (push outer ring to sprint) */}
          <div
            ref={stickRef}
            className={`pointer-events-auto absolute bottom-5 left-4 sm:left-5 flex h-32 w-32 items-center justify-center rounded-full border-2 bg-slate-950/70 shadow-xl ${
              stickSprinting ? 'border-amber-400' : 'border-cyan-400/45'
            }`}
            style={{ touchAction: 'none' }}
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (stickPointerId.current === null) {
                stickPointerId.current = e.pointerId;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore synthetic capture failures
                }
                updateStickFromPoint(e.clientX, e.clientY);
              }
            }}
            onPointerMove={(e) => {
              e.stopPropagation();
              if (e.pointerId === stickPointerId.current) {
                updateStickFromPoint(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (e.pointerId === stickPointerId.current) {
                resetStick();
              }
            }}
            onPointerCancel={(e) => {
              e.stopPropagation();
              if (e.pointerId === stickPointerId.current) {
                resetStick();
              }
            }}
            onLostPointerCapture={(e) => {
              if (e.pointerId === stickPointerId.current) {
                resetStick();
              }
            }}
          >
            <div
              className={`h-12 w-12 rounded-full border-2 shadow-lg ${
                stickSprinting
                  ? 'border-amber-300 bg-amber-400/80'
                  : 'border-cyan-300 bg-cyan-400/60'
              }`}
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
            <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-bold tracking-wider text-slate-300 uppercase">
              {stickSprinting ? 'Sprint' : 'Move'}
            </span>
          </div>

          {/* ON-FOOT BOTTOM-RIGHT: Swap, Sprint, Hijack, Jump, Fire */}
          <div
            className="pointer-events-auto absolute right-4 sm:right-5 bottom-5 flex items-end gap-2.5 sm:gap-3"
            style={{ touchAction: 'none' }}
          >
            {/* Left mini column: SWAP WEAPON + SPRINT */}
            <div className="flex flex-col items-center gap-2.5">
              <MultiTouchTapButton
                ariaLabel="Swap Weapon"
                resetSignal={inVehicle}
                onTrigger={onSwapWeapon}
                baseClassName="flex h-11 w-11 items-center justify-center rounded-full border border-purple-400/60 bg-slate-950/85 text-purple-300 shadow-lg"
                pressedClassName="!border-purple-200 !bg-purple-500/45 !text-white shadow-[0_0_16px_rgba(192,132,252,0.65)]"
              >
                <RefreshCw className="h-4 w-4" />
              </MultiTouchTapButton>

              <MultiTouchHoldButton
                ariaLabel="Sprint"
                resetSignal={inVehicle}
                onHoldChange={onSprintButtonChange}
                baseClassName="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-amber-400/60 bg-slate-950/85 text-amber-300 shadow-lg"
                pressedClassName="!border-amber-200 !bg-amber-400/45 !text-white shadow-[0_0_18px_rgba(251,191,36,0.65)]"
              >
                <Footprints className="h-4 w-4" />
                <span className="text-[7px] font-bold uppercase">Run</span>
              </MultiTouchHoldButton>
            </div>

            {/* Middle: HIJACK CAR */}
            <MultiTouchTapButton
              ariaLabel="Hijack Vehicle"
              resetSignal={inVehicle}
              onTrigger={onHijack}
              baseClassName={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg ${
                canHijack
                  ? 'border-amber-400 bg-amber-500/30 text-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
                  : 'border-white/20 bg-slate-950/80 text-slate-400'
              }`}
              pressedClassName="!border-amber-200 !bg-amber-400/50 !text-white"
            >
              <CarFront className="h-5 w-5" />
              <span className="text-[8px] font-bold uppercase">Hijack</span>
            </MultiTouchTapButton>

            {/* Rightmost column: JUMP + FIRE */}
            <div className="flex flex-col items-center gap-2.5">
              <MultiTouchTapButton
                ariaLabel="Jump"
                resetSignal={inVehicle}
                onTrigger={onJump}
                baseClassName="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-cyan-400/60 bg-slate-950/85 text-cyan-300 shadow-lg"
                pressedClassName="!border-cyan-200 !bg-cyan-400/45 !text-white shadow-[0_0_18px_rgba(34,211,238,0.65)]"
              >
                <ArrowUp className="h-4 w-4" />
                <span className="text-[7px] font-bold uppercase">Jump</span>
              </MultiTouchTapButton>

              <MultiTouchHoldButton
                ariaLabel="Fire Weapon"
                resetSignal={inVehicle}
                onHoldChange={onFireChange}
                baseClassName="flex h-16 w-16 sm:h-18 sm:w-18 flex-col items-center justify-center rounded-full border-2 border-rose-500 bg-rose-500/30 text-white shadow-xl"
                pressedClassName="!border-rose-200 !bg-rose-500/65 shadow-[0_0_24px_rgba(244,63,94,0.8)]"
              >
                <Crosshair className="h-6 w-6 sm:h-7 sm:w-7 text-rose-200" />
                <span className="text-[9px] font-bold tracking-wider uppercase">Fire</span>
              </MultiTouchHoldButton>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
