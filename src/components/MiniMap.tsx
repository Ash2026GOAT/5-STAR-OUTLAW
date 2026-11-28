import { useEffect, useRef } from 'react';
import { BLOCK_SIZE, CELL_PITCH, type RadarEntity } from '../game/types';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  entities: RadarEntity[];
  wantedStars: number;
  compact?: boolean;
}

export function MiniMap({ playerX, playerZ, playerHeading, entities, wantedStars, compact = false }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = compact ? 114 : 164;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size * 0.5;
    const scale = compact ? 0.58 : 0.84;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, size, size);

    const toRadar = (wx: number, wz: number) => ({
      x: half + (wx - playerX) * scale,
      y: half + (wz - playerZ) * scale,
    });

    for (let bx = -2; bx <= 1; bx++) {
      for (let bz = -2; bz <= 1; bz++) {
        const cx = (bx + 0.5) * CELL_PITCH;
        const cz = (bz + 0.5) * CELL_PITCH;
        const topLeft = toRadar(cx - BLOCK_SIZE * 0.5, cz - BLOCK_SIZE * 0.5);
        const bw = BLOCK_SIZE * scale;

        if (bx === 0 && bz === 0) {
          ctx.fillStyle = '#14332b';
        } else if (bx === -1 && bz === 0) {
          ctx.fillStyle = '#0f2d24'; // Safehouse Vault
        } else if (bx === -1 && bz === -1) {
          ctx.fillStyle = '#292218';
        } else if (bx === -1 && bz === 1) {
          ctx.fillStyle = '#0f2836'; // Armored Bank
        } else {
          ctx.fillStyle = '#1b2232';
        }
        ctx.fillRect(topLeft.x, topLeft.y, bw, bw);
        ctx.strokeStyle = '#2d3748';
        ctx.lineWidth = 1;
        ctx.strokeRect(topLeft.x, topLeft.y, bw, bw);
      }
    }

    for (const ent of entities) {
      const p = toRadar(ent.x, ent.z);

      if (ent.type === 'mission') {
        const dx = p.x - half;
        const dy = p.y - half;
        const dist = Math.hypot(dx, dy);
        const maxR = half - 9;
        const mx = dist > maxR ? half + (dx / dist) * maxR : p.x;
        const my = dist > maxR ? half + (dy / dist) * maxR : p.y;

        ctx.fillStyle = ent.color || '#facc15';
        ctx.beginPath();
        ctx.arc(mx, my, compact ? 4.5 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        continue;
      }

      if (ent.type === 'safehouse') {
        const dx = p.x - half;
        const dy = p.y - half;
        const dist = Math.hypot(dx, dy);
        const maxR = half - 10;
        const sx = dist > maxR ? half + (dx / dist) * maxR : p.x;
        const sy = dist > maxR ? half + (dy / dist) * maxR : p.y;

        ctx.fillStyle = '#10b981';
        ctx.fillRect(sx - 5, sy - 5, 10, 10);
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 5, sy - 5, 10, 10);
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', sx, sy + 0.5);
        continue;
      }

      if (ent.type === 'cash_truck') {
        const dx = p.x - half;
        const dy = p.y - half;
        const dist = Math.hypot(dx, dy);
        const maxR = half - 9;
        const tx = dist > maxR ? half + (dx / dist) * maxR : p.x;
        const ty = dist > maxR ? half + (dy / dist) * maxR : p.y;
        const flash = Math.floor(Date.now() / 240) % 2 === 0;

        ctx.fillStyle = flash ? '#facc15' : '#ffffff';
        ctx.fillRect(tx - 5, ty - 5, 10, 10);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx - 5, ty - 5, 10, 10);
        ctx.fillStyle = '#090d16';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('T', tx, ty + 0.5);
        continue;
      }

      if (ent.type === 'death_bag') {
        const dx = p.x - half;
        const dy = p.y - half;
        const dist = Math.hypot(dx, dy);
        const maxR = half - 9;
        const bx = dist > maxR ? half + (dx / dist) * maxR : p.x;
        const by = dist > maxR ? half + (dy / dist) * maxR : p.y;

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - 2.5, by - 2.5);
        ctx.lineTo(bx + 2.5, by + 2.5);
        ctx.moveTo(bx + 2.5, by - 2.5);
        ctx.lineTo(bx - 2.5, by + 2.5);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        continue;
      }

      if (Math.hypot(p.x - half, p.y - half) > half - 4) continue;

      if (ent.type === 'supply_crate') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.restore();
      } else if (ent.type === 'supercar') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      } else if (ent.type === 'roadblock') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(p.x - 3.5, p.y - 2, 7, 4);
      } else if (ent.type === 'police' || ent.type === 'swat' || ent.type === 'enforcer') {
        ctx.fillStyle = wantedStars > 0 ? (ent.type === 'enforcer' ? '#f97316' : '#38bdf8') : '#64748b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, ent.type === 'enforcer' ? 3.8 : 3.0, 0, Math.PI * 2);
        ctx.fill();
        if (wantedStars > 0) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      } else if (ent.type === 'boss') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (ent.type === 'rival') {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.type === 'pickup') {
        ctx.fillStyle = '#34d399';
        ctx.fillRect(p.x - 1.6, p.y - 1.6, 3.2, 3.2);
      } else if (ent.type === 'traffic') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
    }

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-playerHeading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, compact ? -5.5 : -7);
    ctx.lineTo(compact ? 4 : 5, compact ? 4 : 5);
    ctx.lineTo(0, compact ? 2 : 2.5);
    ctx.lineTo(compact ? -4 : -5, compact ? 4 : 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    ctx.strokeStyle = wantedStars > 0 ? '#ef4444' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [playerX, playerZ, playerHeading, entities, wantedStars, size, compact]);

  return (
    <div className="relative flex flex-col items-start">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="rounded-full bg-slate-950/95 shadow-xl"
      />
      {!compact && (
        <div className="mt-2 flex max-w-[205px] flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-slate-950/85 px-2.5 py-1.5 text-[10px] font-medium text-slate-300">
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rounded-full bg-yellow-400" />
            Contract
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />
            Hostiles
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
            Police
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rounded-[2px] bg-emerald-400" />
            Safehouse
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-block h-2 w-2 rotate-45 bg-cyan-300" />
            Crate
          </span>
        </div>
      )}
    </div>
  );
}
