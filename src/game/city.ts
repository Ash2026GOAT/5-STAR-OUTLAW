import * as THREE from 'three';
import { createBarrierModel, createDumpsterModel, createTreeModel, type DestructiblePropKind } from './models';
import type { ProceduralTextureSet } from './textures';
import { BLOCK_SIZE, CELL_PITCH, CITY_HALF_EXTENT, GRID_MAX_INDEX, GRID_MIN_INDEX, ROAD_WIDTH } from './types';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface RampZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  direction: 'posX' | 'negX' | 'posZ' | 'negZ';
  maxHeight: number;
}

export interface DestructiblePropSpot {
  kind: DestructiblePropKind;
  x: number;
  z: number;
  rotY: number;
}

export interface CityBuildResult {
  group: THREE.Group;
  colliders: AABB[];
  ramps: RampZone[];
  roadCenters: number[];
  sidewalkSpots: { x: number; z: number }[];
  destructiblePropSpots: DestructiblePropSpot[];
  supercarSpawn: { x: number; z: number; heading: number };
  bankVaultPos: { x: number; z: number };
  safehousePos: { x: number; z: number };
  crewZonePos: { x: number; z: number };
  raceCheckpoints: { x: number; z: number }[];
  roadblockSpots: { x: number; z: number; rotY: number }[];
  playerSpawn: { x: number; z: number };
  getGroundHeight: (x: number, z: number) => number;
}

export function buildNeonCity(textures: ProceduralTextureSet): CityBuildResult {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const ramps: RampZone[] = [];
  const sidewalkSpots: { x: number; z: number }[] = [];
  const destructiblePropSpots: DestructiblePropSpot[] = [];

  const roadCenters: number[] = [];
  for (let i = GRID_MIN_INDEX; i <= GRID_MAX_INDEX; i++) {
    roadCenters.push(i * CELL_PITCH);
  }

  // Outer Waterfront / Extended Horizon Base (prevents empty void edges)
  const oceanGeo = new THREE.PlaneGeometry(1400, 1400);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x060b14,
    roughness: 0.25,
    metalness: 0.65,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.35;
  group.add(ocean);

  // City Island Base Asphalt Slab
  const islandSize = CITY_HALF_EXTENT * 2 + 12;
  const baseAsphalt = new THREE.Mesh(
    new THREE.BoxGeometry(islandSize, 0.4, islandSize),
    new THREE.MeshStandardMaterial({ color: 0x11151f, roughness: 0.85, metalness: 0.1 }),
  );
  baseAsphalt.position.y = -0.2;
  baseAsphalt.receiveShadow = true;
  group.add(baseAsphalt);

  // Perimeter seawall curb
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x273043, roughness: 0.8, metalness: 0.2 });
  const rimThick = 2.0;
  const rimH = 1.1;
  const rimPos = islandSize * 0.5 - rimThick * 0.5;
  const rims: [number, number, number, number][] = [
    [0, -rimPos, islandSize, rimThick],
    [0, rimPos, islandSize, rimThick],
    [-rimPos, 0, rimThick, islandSize],
    [rimPos, 0, rimThick, islandSize],
  ];
  for (const [rx, rz, rw, rd] of rims) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(rw, rimH, rd), wallMat);
    wall.position.set(rx, rimH * 0.5 - 0.1, rz);
    wall.receiveShadow = true;
    group.add(wall);
  }

  // Road Segments & Intersections (placed at y = 0.02 to prevent Z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltRoad,
    roughness: 0.48,
    metalness: 0.22,
  });
  const roadHorizMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltRoadHoriz,
    roughness: 0.48,
    metalness: 0.22,
  });

  const intersectionMat = new THREE.MeshStandardMaterial({
    map: textures.intersection,
    roughness: 0.5,
    metalness: 0.2,
  });

  const roadSegGeo = new THREE.PlaneGeometry(ROAD_WIDTH, BLOCK_SIZE);
  const intGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);

  // Intersections
  for (const rx of roadCenters) {
    for (const rz of roadCenters) {
      const m = new THREE.Mesh(intGeo, intersectionMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(rx, 0.02, rz);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  // North-South & East-West road segments between intersections
  for (let i = GRID_MIN_INDEX; i < GRID_MAX_INDEX; i++) {
    const mid = (i + 0.5) * CELL_PITCH;
    for (const r of roadCenters) {
      // N-S segment
      const ns = new THREE.Mesh(roadSegGeo, roadMat);
      ns.rotation.x = -Math.PI / 2;
      ns.position.set(r, 0.02, mid);
      ns.receiveShadow = true;
      group.add(ns);

      // E-W segment (uses pre-oriented horizontal asphalt texture)
      const ew = new THREE.Mesh(roadSegGeo, roadHorizMat);
      ew.rotation.x = -Math.PI / 2;
      ew.rotation.z = Math.PI / 2;
      ew.position.set(mid, 0.02, r);
      ew.receiveShadow = true;
      group.add(ew);
    }
  }

  // Sidewalk Material & Neon Accent Colors
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.85,
    metalness: 0.08,
  });
  const neonPalette = [0x06b6d4, 0xf59e0b, 0xf43f5e, 0x38bdf8, 0xa855f7, 0x10b981];

  const lampPositions: { x: number; z: number; rotY: number }[] = [];

  const addStuntRamp = (cx: number, cz: number, width: number, length: number, maxHeight: number, direction: RampZone['direction']) => {
    // Build a clean wedge geometry grounded at y=0
    const hw = width * 0.5;
    const hl = length * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hl, 0);
    shape.lineTo(hl, 0);
    shape.lineTo(hl, maxHeight);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    extrude.translate(0, 0, -hw);
    const rampMat = new THREE.MeshStandardMaterial({
      map: textures.rampChevron,
      roughness: 0.45,
      metalness: 0.35,
    });
    const rampMesh = new THREE.Mesh(extrude, rampMat);
    rampMesh.position.set(cx, 0.18, cz);

    if (direction === 'posX') rampMesh.rotation.y = 0;
    else if (direction === 'negX') rampMesh.rotation.y = Math.PI;
    else if (direction === 'negZ') rampMesh.rotation.y = Math.PI / 2;
    else if (direction === 'posZ') rampMesh.rotation.y = -Math.PI / 2;

    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    group.add(rampMesh);

    const swap = direction === 'posZ' || direction === 'negZ';
    const rx = swap ? hw : hl;
    const rz = swap ? hl : hw;
    ramps.push({
      minX: cx - rx,
      maxX: cx + rx,
      minZ: cz - rz,
      maxZ: cz + rz,
      direction,
      maxHeight: maxHeight + 0.18,
    });
  };

  // Build the 4x4 City Blocks
  for (let bx = -2; bx <= 1; bx++) {
    for (let bz = -2; bz <= 1; bz++) {
      const cx = (bx + 0.5) * CELL_PITCH;
      const cz = (bz + 0.5) * CELL_PITCH;

      // Sidewalk slab
      const sw = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, 0.18, BLOCK_SIZE), sidewalkMat);
      sw.position.set(cx, 0.09, cz);
      sw.receiveShadow = true;
      group.add(sw);

      // Register sidewalk patrol & pickup points around block perimeter
      const swEdge = BLOCK_SIZE * 0.5 - 2.2;
      sidewalkSpots.push(
        { x: cx - swEdge, z: cz - swEdge },
        { x: cx + swEdge, z: cz + swEdge },
        { x: cx + swEdge, z: cz - swEdge },
        { x: cx - swEdge, z: cz + swEdge },
      );

      // Destructible Streetlamps, Fire Hydrants & Traffic Cones along sidewalk edges
      const lampOffset = BLOCK_SIZE * 0.5 - 1.5;
      lampPositions.push(
        { x: cx - lampOffset, z: cz - lampOffset, rotY: Math.PI * 0.25 },
        { x: cx + lampOffset, z: cz + lampOffset, rotY: -Math.PI * 0.75 },
      );
      destructiblePropSpots.push(
        { kind: 'lamp', x: cx - lampOffset, z: cz - lampOffset, rotY: Math.PI * 0.25 },
        { kind: 'lamp', x: cx + lampOffset, z: cz + lampOffset, rotY: -Math.PI * 0.75 },
        { kind: 'hydrant', x: cx + lampOffset, z: cz - 10, rotY: 0 },
        { kind: 'hydrant', x: cx - 10, z: cz + lampOffset, rotY: Math.PI / 2 },
        { kind: 'cone', x: cx - lampOffset, z: cz + 9, rotY: 0 },
        { kind: 'cone', x: cx - lampOffset, z: cz + 11.2, rotY: 0 },
        { kind: 'cone', x: cx + 9, z: cz - lampOffset, rotY: 0 },
      );

      // Scatter Explosive Red Hazard Barrels at tactical corners & combat zones
      if ((bx + bz) % 2 === 0 || (bx === 1 && bz === -1) || (bx === -1 && bz === 1)) {
        destructiblePropSpots.push(
          { kind: 'barrel', x: cx + lampOffset - 0.8, z: cz + 4.5, rotY: 0 },
        );
      }
      if (bx === 1 && bz === -1) {
        // Extra barrels in Neon Market rival gang zone
        destructiblePropSpots.push(
          { kind: 'barrel', x: cx - 8, z: cz - 6, rotY: 0 },
          { kind: 'barrel', x: cx + 8, z: cz + 7, rotY: 0 },
        );
      } else if (bx === -1 && bz === 1) {
        // Extra barrels in Bank Vault plaza
        destructiblePropSpots.push(
          { kind: 'barrel', x: cx - 10, z: cz + 5, rotY: 0 },
          { kind: 'barrel', x: cx + 10, z: cz + 5, rotY: 0 },
        );
      }

      // Special District 1: Central Neon Park (bx === 0, bz === 0 -> center 29, 29)
      if (bx === 0 && bz === 0) {
        const lawn = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE - 8, 0.06, BLOCK_SIZE - 8),
          new THREE.MeshStandardMaterial({ map: textures.parkGrass, roughness: 0.9 }),
        );
        lawn.position.set(cx, 0.21, cz);
        lawn.receiveShadow = true;
        group.add(lawn);

        // Central neon fountain monument
        const basin = new THREE.Mesh(
          new THREE.CylinderGeometry(5.2, 5.6, 0.65, 20),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }),
        );
        basin.position.set(cx, 0.52, cz);
        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(4.6, 4.6, 0.15, 20),
          new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.9, roughness: 0.1 }),
        );
        water.position.set(cx, 0.82, cz);
        const spire = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.5, 0),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, metalness: 0.8, roughness: 0.15 }),
        );
        spire.position.set(cx, 2.7, cz);
        group.add(basin, water, spire);
        colliders.push({ minX: cx - 5.2, maxX: cx + 5.2, minZ: cz - 5.2, maxZ: cz + 5.2, maxY: 4 });

        // Park trees
        const treeCoords = [
          [-12, -12], [12, -12], [-12, 12], [12, 12],
          [-13, 0], [13, 0], [0, -13], [0, 13],
        ];
        for (const [tx, tz] of treeCoords) {
          const tree = createTreeModel();
          tree.position.set(cx + tx, 0.22, cz + tz);
          const s = 0.88 + Math.random() * 0.28;
          tree.scale.setScalar(s);
          tree.rotation.y = Math.random() * Math.PI * 2;
          group.add(tree);
          colliders.push({ minX: cx + tx - 0.6, maxX: cx + tx + 0.6, minZ: cz + tz - 0.6, maxZ: cz + tz + 0.6, maxY: 5 });
        }
        continue;
      }

      // Special District 2: Stunt Arena & Ramps (bx === 0, bz === -1 -> center 29, -29)
      if (bx === 0 && bz === -1) {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE - 6, 0.04, BLOCK_SIZE - 6),
          new THREE.MeshStandardMaterial({ color: 0x171c28, roughness: 0.75 }),
        );
        pad.position.set(cx, 0.2, cz);
        group.add(pad);

        addStuntRamp(cx - 8, cz - 7, 7, 13, 3.6, 'posX');
        addStuntRamp(cx + 8, cz + 7, 7, 13, 3.6, 'negX');
        addStuntRamp(cx + 9, cz - 8, 7, 12, 3.2, 'posZ');
        continue;
      }

      // Special District 3: Gold Supercar Courtyard (bx === -1, bz === -1 -> center -29, -29)
      if (bx === -1 && bz === -1) {
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE - 7, 0.05, BLOCK_SIZE - 7),
          new THREE.MeshStandardMaterial({ color: 0x1e2230, roughness: 0.55, metalness: 0.3 }),
        );
        deck.position.set(cx, 0.2, cz);
        group.add(deck);

        // Showroom pavilion on the back half
        const pavMat = new THREE.MeshStandardMaterial({ color: 0x141824, roughness: 0.5, metalness: 0.5 });
        const pav = new THREE.Mesh(new THREE.BoxGeometry(28, 7.5, 11), pavMat);
        pav.position.set(cx, 3.93, cz - 11);
        pav.castShadow = true;
        pav.receiveShadow = true;
        const neonBand = new THREE.Mesh(
          new THREE.BoxGeometry(28.3, 0.45, 11.3),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.6 }),
        );
        neonBand.position.set(cx, 7.4, cz - 11);
        group.add(pav, neonBand);
        colliders.push({ minX: cx - 14, maxX: cx + 14, minZ: cz - 16.5, maxZ: cz - 5.5, maxY: 8.5 });
        continue;
      }

      // Special District 4: Armored Bank & Vault Plaza (bx === -1, bz === 1 -> center -29, 87)
      if (bx === -1 && bz === 1) {
        const yard = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE - 6, 0.05, BLOCK_SIZE - 6),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.25 }),
        );
        yard.position.set(cx, 0.2, cz);
        group.add(yard);

        const bankBuilding = new THREE.Mesh(
          new THREE.BoxGeometry(28, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 }),
        );
        bankBuilding.position.set(cx, 6.18, cz - 11);
        bankBuilding.castShadow = true;
        bankBuilding.receiveShadow = true;

        const vaultDoor = new THREE.Mesh(
          new THREE.CylinderGeometry(2.4, 2.4, 0.7, 20),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.22 }),
        );
        vaultDoor.rotation.x = Math.PI / 2;
        vaultDoor.position.set(cx, 3.2, cz - 5.8);

        const bankSign = new THREE.Mesh(
          new THREE.BoxGeometry(20, 1.2, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.9 }),
        );
        bankSign.position.set(cx, 10.6, cz - 5.7);

        // Vault holding ring marker on courtyard floor
        const vaultRing = new THREE.Mesh(
          new THREE.RingGeometry(8.2, 9.0, 36),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
        );
        vaultRing.rotation.x = -Math.PI / 2;
        vaultRing.position.set(cx, 0.24, cz + 4);

        group.add(bankBuilding, vaultDoor, bankSign, vaultRing);
        colliders.push({ minX: cx - 14, maxX: cx + 14, minZ: cz - 16, maxZ: cz - 6, maxY: 12.5 });
        continue;
      }

      // Special District 4B: Emerald Safehouse Vault Drop-Off (bx === -1, bz === 0 -> center -29, 29)
      if (bx === -1 && bz === 0) {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE - 6, 0.05, BLOCK_SIZE - 6),
          new THREE.MeshStandardMaterial({ color: 0x0b1614, roughness: 0.55, metalness: 0.35 }),
        );
        pad.position.set(cx, 0.2, cz);
        group.add(pad);

        const bunker = new THREE.Mesh(
          new THREE.BoxGeometry(24, 6.2, 10),
          new THREE.MeshStandardMaterial({ color: 0x13201c, roughness: 0.45, metalness: 0.55 }),
        );
        bunker.position.set(cx, 3.28, cz - 11);
        bunker.castShadow = true;
        bunker.receiveShadow = true;

        const safeGlowMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 1.9,
          roughness: 0.2,
        });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(18, 0.9, 0.5), safeGlowMat);
        sign.position.set(cx, 5.6, cz - 5.8);

        const dropRing = new THREE.Mesh(
          new THREE.RingGeometry(5.6, 6.4, 36),
          new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
        );
        dropRing.rotation.x = -Math.PI / 2;
        dropRing.position.set(cx, 0.25, cz + 2);

        const vaultBeacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 5.8, 22, 20, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0x10b981,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        vaultBeacon.position.set(cx, 11.2, cz + 2);

        group.add(bunker, sign, dropRing, vaultBeacon);
        colliders.push({ minX: cx - 12, maxX: cx + 12, minZ: cz - 16, maxZ: cz - 6, maxY: 6.5 });
        continue;
      }

      // Special District 5: Rival Market Block (bx === 1, bz === -1 -> center 87, -29)
      if (bx === 1 && bz === -1) {
        const marketPad = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK_SIZE - 7, 0.05, BLOCK_SIZE - 7),
          new THREE.MeshStandardMaterial({ color: 0x1a1726, roughness: 0.75 }),
        );
        marketPad.position.set(cx, 0.2, cz);
        group.add(marketPad);

        const crateOffsets = [
          [-10, -10, 8, 6, 6, 0x991b1b],
          [10, -9, 9, 5, 7, 0x3b0764],
          [-10, 10, 7, 4.5, 8, 0x1e293b],
          [11, 10, 8, 5.5, 6, 0x831843],
        ];
        for (const [ox, oz, bw, bh, bd, col] of crateOffsets) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(bw, bh, bd),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.2 }),
          );
          box.position.set(cx + ox, bh * 0.5 + 0.18, cz + oz);
          box.castShadow = true;
          box.receiveShadow = true;
          group.add(box);
          colliders.push({
            minX: cx + ox - bw * 0.5,
            maxX: cx + ox + bw * 0.5,
            minZ: cz + oz - bd * 0.5,
            maxZ: cz + oz + bd * 0.5,
            maxY: bh + 0.2,
          });
        }
        continue;
      }

      // Standard Skyscraper Blocks (Multi-part tiered buildings with rooftop details & neon bands)
      const seed = Math.abs((bx + 3) * 7 + (bz + 3) * 13);
      const subLayouts: [number, number, number, number, number][] =
        seed % 2 === 0
          ? [
              [-7.8, -7.8, 13.5, 13.5, 22 + (seed % 4) * 7],
              [8.0, -7.5, 13.0, 13.5, 16 + ((seed + 1) % 3) * 6],
              [-7.5, 8.0, 13.5, 13.0, 14 + ((seed + 2) % 4) * 5],
              [7.8, 7.8, 13.2, 13.2, 26 + ((seed + 3) % 3) * 7],
            ]
          : [
              [0, -7.8, 28, 13.5, 28 + (seed % 3) * 8],
              [-8.0, 8.2, 13.5, 13.0, 18 + (seed % 4) * 5],
              [8.0, 8.2, 13.5, 13.0, 20 + ((seed + 1) % 3) * 6],
            ];

      subLayouts.forEach(([ox, oz, bw, bd, bh], idx) => {
        const facadeTex = textures.buildingFacades[(seed + idx) % textures.buildingFacades.length];
        const neonColor = neonPalette[(seed + idx) % neonPalette.length];

        const towerMat = new THREE.MeshStandardMaterial({
          map: facadeTex,
          roughness: 0.45,
          metalness: 0.3,
        });
        const roofMat = new THREE.MeshStandardMaterial({
          color: 0x111827,
          roughness: 0.8,
          metalness: 0.2,
        });
        const neonMat = new THREE.MeshStandardMaterial({
          color: neonColor,
          emissive: neonColor,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        });

        const bxPos = cx + ox;
        const bzPos = cz + oz;

        // Primary tower
        const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), towerMat);
        tower.position.set(bxPos, bh * 0.5 + 0.18, bzPos);
        tower.castShadow = true;
        tower.receiveShadow = true;
        group.add(tower);

        // Stepped rooftop penthouse & AC chiller units
        const pentH = 2.4;
        const pent = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, pentH, bd * 0.62), roofMat);
        pent.position.set(bxPos, bh + pentH * 0.5 + 0.18, bzPos);
        const acUnit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.8), roofMat);
        acUnit.position.set(bxPos + bw * 0.22, bh + 0.72, bzPos - bd * 0.2);
        group.add(pent, acUnit);

        // Glowing neon crown band
        const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.45, bd + 0.3), neonMat);
        band.position.set(bxPos, bh - 0.6 + 0.18, bzPos);
        group.add(band);

        // Glowing Cyberpunk Billboard mounted on select street-facing towers
        if (idx === 0) {
          const bbTex = textures.neonBillboards[(seed + bx) % textures.neonBillboards.length];
          const bbMat = new THREE.MeshStandardMaterial({
            map: bbTex,
            emissiveMap: bbTex,
            emissive: 0xffffff,
            emissiveIntensity: 0.9,
            roughness: 0.25,
          });
          const billboard = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.8, 0.35), bbMat);
          billboard.position.set(bxPos, Math.min(13, bh * 0.55), bzPos + bd * 0.5 + 0.25);
          group.add(billboard);
        }

        // Tall antenna spire on taller towers
        if (bh >= 24) {
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 6.8, 6), roofMat);
          spire.position.set(bxPos, bh + pentH + 3.4, bzPos);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), neonMat);
          beacon.position.set(bxPos, bh + pentH + 6.8, bzPos);
          group.add(spire, beacon);
        }

        colliders.push({
          minX: bxPos - bw * 0.5,
          maxX: bxPos + bw * 0.5,
          minZ: bzPos - bd * 0.5,
          maxZ: bzPos + bd * 0.5,
          maxY: bh + 0.2,
        });
      });

      // Sidewalk Dumpsters & Traffic Barriers as cyberpunk street props
      const dumpster = createDumpsterModel();
      dumpster.position.set(cx - swEdge + 1.2, 0.18, cz + 1.5);
      dumpster.rotation.y = Math.PI / 2;
      group.add(dumpster);
      colliders.push({
        minX: cx - swEdge + 0.4,
        maxX: cx - swEdge + 2.0,
        minZ: cz + 0.4,
        maxZ: cz + 2.6,
        maxY: 1.5,
      });

      const barrier = createBarrierModel();
      barrier.position.set(cx + swEdge - 0.8, 0.18, cz - 8);
      barrier.rotation.y = Math.PI / 2;
      group.add(barrier);
      colliders.push({
        minX: cx + swEdge - 1.2,
        maxX: cx + swEdge - 0.4,
        minZ: cz - 9.4,
        maxZ: cz - 6.6,
        maxY: 1.1,
      });
    }
  }

  // Also add one intersection-facing ramp near Central Park South edge for fun jump access
  addStuntRamp(29, 10, 6.5, 10, 2.6, 'negZ');

  // Warm/cyan ground light pools at block corners (streetlamps themselves are destructible!)
  const poolGeo = new THREE.PlaneGeometry(9.5, 9.5);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, lampPositions.length);

  const dummy = new THREE.Object3D();
  lampPositions.forEach((lp, i) => {
    dummy.position.set(lp.x + Math.cos(lp.rotY) * 1.1, 0.21, lp.z - Math.sin(lp.rotY) * 1.1);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poolInst.setMatrixAt(i, dummy.matrix);
  });
  poolInst.instanceMatrix.needsUpdate = true;
  poolInst.computeBoundingSphere();
  group.add(poolInst);

  // Distant Skyline Silhouette Towers beyond the bay (gives deep urban horizon with fog)
  const skylineGeo = new THREE.BoxGeometry(1, 1, 1);
  const skylineMat = new THREE.MeshStandardMaterial({ color: 0x0c1220, roughness: 0.7, metalness: 0.3 });
  const skylineCount = 36;
  const skylineInst = new THREE.InstancedMesh(skylineGeo, skylineMat, skylineCount);
  for (let i = 0; i < skylineCount; i++) {
    const angle = (i / skylineCount) * Math.PI * 2;
    const dist = 215 + (i % 3) * 38;
    const h = 35 + ((i * 17) % 55);
    const w = 16 + (i % 4) * 6;
    dummy.position.set(Math.cos(angle) * dist, h * 0.5 - 0.3, Math.sin(angle) * dist);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    skylineInst.setMatrixAt(i, dummy.matrix);
  }
  skylineInst.instanceMatrix.needsUpdate = true;
  skylineInst.computeBoundingSphere();
  group.add(skylineInst);

  // Ground height query (accounts for sidewalks & stunt ramps!)
  const getGroundHeight = (x: number, z: number): number => {
    // Check ramps first
    for (const r of ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        let t = 0;
        if (r.direction === 'posX') t = (x - r.minX) / (r.maxX - r.minX);
        else if (r.direction === 'negX') t = (r.maxX - x) / (r.maxX - r.minX);
        else if (r.direction === 'posZ') t = (z - r.minZ) / (r.maxZ - r.minZ);
        else if (r.direction === 'negZ') t = (r.maxZ - z) / (r.maxZ - r.minZ);
        return Math.max(0.18, t * (r.maxHeight - 0.18) + 0.18);
      }
    }

    // Check if inside any city block sidewalk
    for (let bx = -2; bx <= 1; bx++) {
      const cx = (bx + 0.5) * CELL_PITCH;
      if (Math.abs(x - cx) <= BLOCK_SIZE * 0.5) {
        for (let bz = -2; bz <= 1; bz++) {
          const cz = (bz + 0.5) * CELL_PITCH;
          if (Math.abs(z - cz) <= BLOCK_SIZE * 0.5) {
            return 0.18;
          }
        }
      }
    }
    return 0;
  };

  // 8-checkpoint Midnight Street Race loop along grand avenues
  const raceCheckpoints = [
    { x: 0, z: 58 },
    { x: 58, z: 58 },
    { x: 116, z: 58 },
    { x: 116, z: 0 },
    { x: 116, z: -58 },
    { x: 58, z: -116 },
    { x: 0, z: -58 },
    { x: -58, z: 0 },
  ];

  // 5-Star Police Roadblock coordinates across major avenues
  const roadblockSpots = [
    { x: 0, z: -29, rotY: 0 },
    { x: 58, z: 29, rotY: 0 },
    { x: -29, z: 0, rotY: Math.PI / 2 },
    { x: 29, z: 58, rotY: Math.PI / 2 },
  ];

  return {
    group,
    colliders,
    ramps,
    roadCenters,
    sidewalkSpots,
    destructiblePropSpots,
    supercarSpawn: { x: -29, z: -23, heading: 0 },
    bankVaultPos: { x: -29, z: 91 }, // Armored Bank Vault courtyard
    safehousePos: { x: -29, z: 31 }, // Safehouse Cash Vault Drop-Off
    crewZonePos: { x: 87, z: -29 }, // Rival Market Turf
    raceCheckpoints,
    roadblockSpots,
    playerSpawn: { x: 11, z: 11 },
    getGroundHeight,
  };
}
