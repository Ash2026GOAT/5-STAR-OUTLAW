import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltRoad: THREE.CanvasTexture;
  asphaltRoadHoriz: THREE.CanvasTexture;
  intersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  rampChevron: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  neonBillboards: THREE.CanvasTexture[];
  dispose: () => void;
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function drawManhole(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.fillStyle = '#0f131b';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#283142';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#151b26';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
  ctx.stroke();

  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(ang) * r * 0.85, cy - Math.sin(ang) * r * 0.85);
    ctx.lineTo(cx + Math.cos(ang) * r * 0.85, cy + Math.sin(ang) * r * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoadCanvas(horizontal: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (horizontal) {
    ctx.translate(256, 256);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-256, -256);
  }

  // Wet asphalt base
  ctx.fillStyle = '#121620';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wet tire-wear tracks & asphalt grain
  ctx.fillStyle = 'rgba(28, 36, 52, 0.35)';
  ctx.fillRect(92, 0, 52, 512);
  ctx.fillRect(368, 0, 52, 512);
  for (let i = 0; i < 4600; i++) {
    const v = 16 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Solid white outer lane edge lines
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(18, 0, 8, 512);
  ctx.fillRect(486, 0, 8, 512);

  // Dashed white secondary lane dividers
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  for (let y = 20; y < 512; y += 84) {
    ctx.fillRect(132, y, 5, 42);
    ctx.fillRect(375, y, 5, 42);
  }

  // Double dashed yellow center divider
  ctx.fillStyle = '#f59e0b';
  for (let y = 12; y < 512; y += 64) {
    ctx.fillRect(247, y, 6, 38);
    ctx.fillRect(259, y, 6, 38);
  }

  // Manhole covers along lane shoulders
  drawManhole(ctx, 84, 150, 14);
  drawManhole(ctx, 428, 380, 14);

  return c;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const asphaltRoad = finalizeColorTex(drawRoadCanvas(false), maxAniso, 1, 1);
  const asphaltRoadHoriz = finalizeColorTex(drawRoadCanvas(true), maxAniso, 1, 1);

  // Intersection with crisp zebra crosswalks, stop bars & manhole
  const intCanvas = document.createElement('canvas');
  intCanvas.width = 512;
  intCanvas.height = 512;
  const iCtx = intCanvas.getContext('2d')!;
  iCtx.fillStyle = '#121620';
  iCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3800; i++) {
    const v = 16 + Math.floor(Math.random() * 18);
    iCtx.fillStyle = `rgb(${v},${v + 2},${v + 8})`;
    iCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Stop bars
  iCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  iCtx.fillRect(58, 66, 396, 6);
  iCtx.fillRect(58, 440, 396, 6);
  iCtx.fillRect(66, 58, 6, 396);
  iCtx.fillRect(440, 58, 6, 396);
  // Zebra crosswalk stripes
  iCtx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  for (let x = 52; x <= 440; x += 34) {
    iCtx.fillRect(x, 12, 18, 44);
    iCtx.fillRect(x, 456, 18, 44);
  }
  for (let y = 52; y <= 440; y += 34) {
    iCtx.fillRect(12, y, 44, 18);
    iCtx.fillRect(456, y, 44, 18);
  }
  drawManhole(iCtx, 256, 256, 16);
  const intersection = finalizeColorTex(intCanvas, maxAniso, 1, 1);

  // Concrete Sidewalk with curbs & stone tiles
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#2d3444';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#181e29';
  sCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    sCtx.beginPath();
    sCtx.moveTo(g, 0);
    sCtx.lineTo(g, 256);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, g);
    sCtx.lineTo(256, g);
    sCtx.stroke();
  }
  sCtx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  sCtx.lineWidth = 1;
  for (let g = 32; g < 256; g += 64) {
    sCtx.beginPath();
    sCtx.moveTo(g, 0);
    sCtx.lineTo(g, 256);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, g);
    sCtx.lineTo(256, g);
    sCtx.stroke();
  }
  for (let i = 0; i < 1400; i++) {
    const c = 38 + Math.floor(Math.random() * 20);
    sCtx.fillStyle = `rgb(${c},${c + 4},${c + 10})`;
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sidewalk = finalizeColorTex(swCanvas, maxAniso, 6, 6);

  // Park Turf
  const parkCanvas = document.createElement('canvas');
  parkCanvas.width = 256;
  parkCanvas.height = 256;
  const pCtx = parkCanvas.getContext('2d')!;
  pCtx.fillStyle = '#112a24';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const g = 34 + Math.floor(Math.random() * 28);
    pCtx.fillStyle = `rgb(14, ${g}, 28)`;
    pCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const parkGrass = finalizeColorTex(parkCanvas, maxAniso, 4, 4);

  // Stunt Ramp Chevrons
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 256;
  rampCanvas.height = 512;
  const rmCtx = rampCanvas.getContext('2d')!;
  rmCtx.fillStyle = '#181e2a';
  rmCtx.fillRect(0, 0, 256, 512);
  rmCtx.fillStyle = '#f59e0b';
  rmCtx.fillRect(0, 0, 14, 512);
  rmCtx.fillRect(242, 0, 14, 512);
  for (let y = 40; y < 480; y += 90) {
    rmCtx.beginPath();
    rmCtx.moveTo(46, y + 40);
    rmCtx.lineTo(128, y);
    rmCtx.lineTo(210, y + 40);
    rmCtx.lineTo(210, y + 66);
    rmCtx.lineTo(128, y + 26);
    rmCtx.lineTo(46, y + 66);
    rmCtx.closePath();
    rmCtx.fillStyle = '#f59e0b';
    rmCtx.fill();
  }
  const rampChevron = finalizeColorTex(rampCanvas, maxAniso, 1, 1);

  // Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeColorTex(shCanvas, maxAniso, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // Warm Streetlamp Pool of Light
  const lpCanvas = document.createElement('canvas');
  lpCanvas.width = 128;
  lpCanvas.height = 128;
  const lpCtx = lpCanvas.getContext('2d')!;
  const lpGrad = lpCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  lpGrad.addColorStop(0, 'rgba(253, 224, 142, 0.34)');
  lpGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.14)');
  lpGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lpCtx.fillStyle = lpGrad;
  lpCtx.fillRect(0, 0, 128, 128);
  const lightPool = finalizeColorTex(lpCanvas, maxAniso, 1, 1);
  lightPool.wrapS = THREE.ClampToEdgeWrapping;
  lightPool.wrapT = THREE.ClampToEdgeWrapping;

  // High-Res Cyberpunk Skyscraper Glass Curtain Wall Facades (512x1024)
  const facadeThemes = [
    { wall: '#101522', mullion: '#1e293b', litA: '#38bdf8', litB: '#e0f2fe', neon: '#06b6d4', darkWin: '#0a0f18' },
    { wall: '#181321', mullion: '#292038', litA: '#f59e0b', litB: '#fef3c7', neon: '#f59e0b', darkWin: '#0d0b14' },
    { wall: '#141720', mullion: '#252b3b', litA: '#fb7185', litB: '#fbcfe8', neon: '#f43f5e', darkWin: '#0a0d14' },
    { wall: '#101d24', mullion: '#1b313d', litA: '#2dd4bf', litB: '#ccfbf1', neon: '#10b981', darkWin: '#091217' },
  ];

  const buildingFacades = facadeThemes.map((theme) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = theme.wall;
    ctx.fillRect(0, 0, 512, 1024);

    // Vertical structural columns
    ctx.fillStyle = theme.mullion;
    for (let x = 0; x < 512; x += 64) {
      ctx.fillRect(x, 0, 6, 1024);
    }

    const cols = 10;
    const rows = 24;
    const padX = 10;
    const padY = 12;
    const cellW = 512 / cols;
    const cellH = 1024 / rows;

    for (let r = 0; r < rows; r++) {
      // Glowing horizontal neon floor band every 6 floors
      if (r > 0 && r % 6 === 0) {
        ctx.fillStyle = theme.neon;
        ctx.fillRect(0, r * cellH - 3, 512, 5);
      }

      const rowLitChance = r >= rows - 2 ? 0.88 : 0.44;
      for (let col = 0; col < cols; col++) {
        const rand = Math.random();
        const wx = col * cellW + padX * 0.5;
        const wy = r * cellH + padY * 0.5;
        const ww = cellW - padX;
        const wh = cellH - padY;

        if (rand < rowLitChance) {
          ctx.fillStyle = rand < rowLitChance * 0.65 ? theme.litA : theme.litB;
          ctx.fillRect(wx, wy, ww, wh);
          // Interior blind/divider line
          ctx.fillStyle = 'rgba(10, 15, 26, 0.35)';
          ctx.fillRect(wx, wy + wh * 0.5, ww, 3);
        } else {
          ctx.fillStyle = theme.darkWin;
          ctx.fillRect(wx, wy, ww, wh);
        }
      }
    }
    return finalizeColorTex(c, maxAniso, 1, 1);
  });

  // Glowing Neon Billboards
  const billboardSpecs = [
    { bg: '#090d1a', border: '#22d3ee', title: 'SYNDICATE', sub: 'CYBER CORP', accent: '#22d3ee' },
    { bg: '#16091c', border: '#e879f9', title: 'MIDNIGHT', sub: 'APEX MOTORS', accent: '#e879f9' },
    { bg: '#180c0d', border: '#f59e0b', title: 'KATANA', sub: 'SYNTH DRINKS', accent: '#f59e0b' },
    { bg: '#091815', border: '#10b981', title: 'BIOTECH', sub: 'EXO-MED LABS', accent: '#10b981' },
  ];

  const neonBillboards = billboardSpecs.map((b) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = b.bg;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = b.border;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 236);

    // Diagonal cyberpunk bars
    ctx.fillStyle = b.accent;
    ctx.globalAlpha = 0.16;
    for (let x = -40; x < 540; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 246);
      ctx.lineTo(x + 24, 246);
      ctx.lineTo(x + 84, 10);
      ctx.lineTo(x + 60, 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.title, 256, 104);

    ctx.fillStyle = b.accent;
    ctx.font = 'bold 34px monospace';
    ctx.fillText(b.sub, 256, 178);

    return finalizeColorTex(c, maxAniso, 1, 1);
  });

  return {
    asphaltRoad,
    asphaltRoadHoriz,
    intersection,
    sidewalk,
    parkGrass,
    rampChevron,
    contactShadow,
    lightPool,
    buildingFacades,
    neonBillboards,
    dispose: () => {
      asphaltRoad.dispose();
      asphaltRoadHoriz.dispose();
      intersection.dispose();
      sidewalk.dispose();
      parkGrass.dispose();
      rampChevron.dispose();
      contactShadow.dispose();
      lightPool.dispose();
      buildingFacades.forEach((t) => t.dispose());
      neonBillboards.forEach((t) => t.dispose());
    },
  };
}
