import * as THREE from 'three';
import type { WeaponId } from './types';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torsoGroup: THREE.Group;
  weaponModels: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  setWeapon: (id: WeaponId) => void;
  setSkin?: (cyberGhost: boolean) => void;
  triggerRecoil: () => void;
  animateWalk: (speedRatio: number, time: number, aimPitch?: number, grounded?: boolean, dt?: number) => void;
}

export interface VehicleRig {
  group: THREE.Group;
  driverDoorPivot: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  customUnderglow: THREE.Mesh;
  policeRedBeacon?: THREE.Mesh;
  policeBlueBeacon?: THREE.Mesh;
  policeLight?: THREE.PointLight;
  bodyMesh: THREE.Mesh;
  halfWidth: number;
  halfLength: number;
}

function createWeaponModel(type: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x222834,
    metalness: 0.85,
    roughness: 0.25,
  });
  const darkGrip = new THREE.MeshStandardMaterial({
    color: 0x111318,
    metalness: 0.1,
    roughness: 0.82,
  });

  if (type === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.3), gunMetal);
    slide.position.set(0, 0.04, 0.12);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.085), darkGrip);
    grip.position.set(0, -0.05, 0.02);
    grip.rotation.x = 0.2;
    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.6 }),
    );
    sight.position.set(0, 0.092, 0.25);
    g.add(slide, grip, sight);
  } else if (type === 'rifle') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.125, 0.56), gunMetal);
    receiver.position.set(0, 0.04, 0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.62);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.085), darkGrip);
    mag.position.set(0, -0.1, 0.26);
    mag.rotation.x = -0.2;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.24), darkGrip);
    stock.position.set(0, 0.02, -0.14);
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.025, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.3 }),
    );
    accent.position.set(0, 0.11, 0.25);
    g.add(receiver, barrel, mag, stock, accent);
  } else if (type === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.13, 0.48), gunMetal);
    body.position.set(0, 0.04, 0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.56);
    const pump = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.09, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.45 }),
    );
    pump.position.set(0, 0.0, 0.52);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.26), darkGrip);
    stock.position.set(0, 0.01, -0.14);
    g.add(body, barrel, pump, stock);
  } else if (type === 'railgun') {
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.3,
    });
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.15, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.2 }),
    );
    hull.position.set(0, 0.05, 0.24);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.038, 0.55), gunMetal);
    topRail.position.set(0, 0.14, 0.54);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.038, 0.55), gunMetal);
    botRail.position.set(0, -0.02, 0.54);
    const plasmaCore = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.048, 0.62), coreMat);
    plasmaCore.position.set(0, 0.06, 0.5);
    g.add(hull, topRail, botRail, plasmaCore);
  } else {
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x2f3b2f, metalness: 0.45, roughness: 0.45 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 1.15, 14), tubeMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.12, 0.22);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.6, roughness: 0.3 }),
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.12, 0.88);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 14), gunMetal);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.12, 0.66);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.09), darkGrip);
    grip.position.set(0, 0.0, 0.22);
    g.add(tube, cone, collar, grip);
  }

  return g;
}

function buildArticulatedLimbLeg(
  xOffset: number,
  pantsMat: THREE.Material,
  padMat: THREE.Material,
  bootMat: THREE.Material,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(xOffset, 0.88, 0);

  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.52, 6, 10), pantsMat);
  leg.position.y = -0.36;
  leg.castShadow = true;

  const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.1), padMat);
  kneePad.position.set(0, -0.38, 0.1);

  const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.14, 6, 8), bootMat);
  boot.rotation.x = Math.PI / 2;
  boot.position.set(0, -0.78, 0.05);
  boot.castShadow = true;

  pivot.add(leg, kneePad, boot);
  return pivot;
}

function buildArticulatedArm(
  xOffset: number,
  sleeveMat: THREE.Material,
  pauldronMat: THREE.Material,
  gloveMat: THREE.Material,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(xOffset, 0.6, 0);

  const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), pauldronMat);
  pauldron.scale.set(1.1, 0.9, 1.1);

  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 6, 10), sleeveMat);
  arm.position.y = -0.27;
  arm.castShadow = true;

  const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.18, 10), pauldronMat);
  gauntlet.position.y = -0.44;

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), gloveMat);
  hand.position.y = -0.56;

  pivot.add(pauldron, arm, gauntlet, hand);
  return pivot;
}

export function createPlayerCharacter(shadowTex: THREE.Texture): CharacterRig {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.68 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x151926, roughness: 0.72, metalness: 0.16 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x273043, roughness: 0.35, metalness: 0.65 });
  const trimNeonMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0d111a, roughness: 0.82, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a383, roughness: 0.6, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.32, metalness: 0.42 });

  const leftLeg = buildArticulatedLimbLeg(-0.17, pantsMat, armorMat, bootMat);
  const rightLeg = buildArticulatedLimbLeg(0.17, pantsMat, armorMat, bootMat);
  group.add(leftLeg, rightLeg);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.9, 0);
  group.add(torsoGroup);

  // Flared trench coat lower skirt
  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.56, 12), coatMat);
  coatSkirt.position.set(0, -0.12, 0);
  coatSkirt.castShadow = true;

  // Sculpted upper torso + tactical chest armor rig
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.62, 12), coatMat);
  chest.scale.set(1.05, 1, 0.72);
  chest.position.set(0, 0.35, 0);
  chest.castShadow = true;

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.38), armorMat);
  vest.position.set(0, 0.38, 0.01);
  vest.castShadow = true;

  const spineLight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.06), trimNeonMat);
  spineLight.position.set(0, 0.38, -0.2);

  // Sculpted high cyberpunk collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.16, 12, 1, true, Math.PI * 0.65, Math.PI * 1.7),
    coatMat,
  );
  collar.position.set(0, 0.68, -0.02);

  // Articulated Head + Cyberpunk Visor & Respirator Mask
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skinMat);
  head.position.set(0, 0.87, 0);
  head.castShadow = true;

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bootMat);
  hair.position.set(0, 0.89, -0.01);

  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.08, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84), trimNeonMat);
  visor.position.set(0, 0.9, 0.02);

  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.14, 10), armorMat);
  mask.position.set(0, 0.79, 0.06);

  torsoGroup.add(coatSkirt, chest, vest, spineLight, collar, head, hair, visor, mask);

  const leftArm = buildArticulatedArm(-0.39, coatMat, armorMat, bootMat);
  const rightArm = buildArticulatedArm(0.39, coatMat, armorMat, bootMat);
  torsoGroup.add(leftArm, rightArm);

  const weaponModels: Record<WeaponId, THREE.Group> = {
    pistol: createWeaponModel('pistol'),
    rifle: createWeaponModel('rifle'),
    shotgun: createWeaponModel('shotgun'),
    rocket: createWeaponModel('rocket'),
    railgun: createWeaponModel('railgun'),
  };
  Object.values(weaponModels).forEach((w) => {
    w.position.set(0, -0.54, 0.06);
    w.rotation.x = Math.PI / 2;
    rightArm.add(w);
  });

  // Bright Muzzle Flash star attached to weapon barrel
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }),
  );
  muzzleFlash.position.set(0, -0.54, 0.75);
  muzzleFlash.visible = false;
  rightArm.add(muzzleFlash);

  let activeWeapon: WeaponId = 'pistol';
  let recoilOffset = 0;

  const setWeapon = (id: WeaponId) => {
    activeWeapon = id;
    (Object.keys(weaponModels) as WeaponId[]).forEach((k) => {
      weaponModels[k].visible = k === id;
    });
  };
  setWeapon('pistol');

  const triggerRecoil = () => {
    recoilOffset = 0.28;
    muzzleFlash.visible = true;
    muzzleFlash.rotation.z = Math.random() * Math.PI;
    muzzleFlash.scale.setScalar(0.85 + Math.random() * 0.5);
  };

  const animateWalk = (speedRatio: number, time: number, aimPitch = 0, grounded = true, dt = 0.016) => {
    if (recoilOffset > 0) {
      recoilOffset = Math.max(0, recoilOffset - dt * 2.2);
      if (recoilOffset < 0.14) muzzleFlash.visible = false;
    } else {
      muzzleFlash.visible = false;
    }

    if (!grounded) {
      // Airborne jump silhouette
      leftLeg.rotation.x = -0.55;
      rightLeg.rotation.x = 0.42;
      leftArm.rotation.x = -0.75;
      torsoGroup.rotation.x = 0.12;
      torsoGroup.position.y = 0.94;
    } else {
      const freq = speedRatio > 1 ? 14 : 10.5;
      const swing = Math.sin(time * freq) * 0.65 * Math.min(1.2, speedRatio);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.68;
      torsoGroup.rotation.x = speedRatio > 1 ? 0.16 : speedRatio * 0.05;
      torsoGroup.position.y = 0.9 + Math.abs(Math.cos(time * freq)) * 0.045 * speedRatio;
    }

    const aimAngle = activeWeapon === 'rocket' ? -Math.PI * 0.48 : -Math.PI * 0.42;
    rightArm.rotation.x = aimAngle + aimPitch * 0.5 - recoilOffset;
  };

  const setSkin = (cyberGhost: boolean) => {
    if (cyberGhost) {
      coatMat.color.setHex(0xe2e8f0);
      coatMat.roughness = 0.28;
      coatMat.metalness = 0.45;
      armorMat.color.setHex(0x94a3b8);
      trimNeonMat.color.setHex(0x67e8f9);
      trimNeonMat.emissive.setHex(0x22d3ee);
      trimNeonMat.emissiveIntensity = 2.4;
      pantsMat.color.setHex(0xcbd5e1);
      bootMat.color.setHex(0x334155);
    } else {
      coatMat.color.setHex(0x151926);
      coatMat.roughness = 0.72;
      coatMat.metalness = 0.16;
      armorMat.color.setHex(0x273043);
      trimNeonMat.color.setHex(0x22d3ee);
      trimNeonMat.emissive.setHex(0x06b6d4);
      trimNeonMat.emissiveIntensity = 1.5;
      pantsMat.color.setHex(0x0d111a);
      bootMat.color.setHex(0x090c12);
    }
  };

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torsoGroup,
    weaponModels,
    muzzleFlash,
    setWeapon,
    setSkin,
    triggerRecoil,
    animateWalk,
  };
}

export type EnemyVariant = 'rival' | 'mission_rival' | 'swat' | 'boss';

export function createRivalNPC(shadowTex: THREE.Texture, variant: EnemyVariant = 'rival'): CharacterRig {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.58 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const isBoss = variant === 'boss';
  const isSwat = variant === 'swat';

  const jacketColor = isBoss ? 0x450a0a : isSwat ? 0x0f172a : variant === 'mission_rival' ? 0x881337 : 0x4c1d95;
  const trimColor = isBoss ? 0xfacc15 : isSwat ? 0x38bdf8 : variant === 'mission_rival' ? 0xf59e0b : 0xe879f9;

  const jacketMat = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: isSwat || isBoss ? 0.35 : 0.65,
    metalness: isSwat || isBoss ? 0.6 : 0.2,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0x7f1d1d : 0x1e293b,
    roughness: 0.4,
    metalness: 0.55,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    emissive: trimColor,
    emissiveIntensity: isBoss ? 1.8 : 1.1,
    roughness: 0.25,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68e68, roughness: 0.6 });

  const leftLeg = buildArticulatedLimbLeg(-0.16, pantsMat, armorMat, armorMat);
  const rightLeg = buildArticulatedLimbLeg(0.16, pantsMat, armorMat, armorMat);
  group.add(leftLeg, rightLeg);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.88, 0);
  group.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.62, 10), jacketMat);
  chest.scale.set(1.05, 1, 0.72);
  chest.position.y = 0.34;
  chest.castShadow = true;

  const armorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.36), armorMat);
  armorPlate.position.y = 0.37;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), isSwat || isBoss ? armorMat : skinMat);
  head.position.y = 0.86;
  head.castShadow = true;

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.198, 0.198, 0.085, 12, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
    trimMat,
  );
  visor.position.set(0, 0.88, 0.02);

  torsoGroup.add(chest, armorPlate, head, visor);

  const leftArm = buildArticulatedArm(-0.37, jacketMat, armorMat, armorMat);
  const rightArm = buildArticulatedArm(0.37, jacketMat, armorMat, armorMat);
  torsoGroup.add(leftArm, rightArm);

  const gun = createWeaponModel(isSwat || isBoss ? 'rifle' : 'pistol');
  gun.position.set(0, -0.5, 0.05);
  gun.rotation.x = Math.PI / 2;
  rightArm.add(gun);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 }),
  );
  muzzleFlash.position.set(0, -0.5, 0.65);
  muzzleFlash.visible = false;
  rightArm.add(muzzleFlash);

  if (isBoss) {
    group.scale.setScalar(1.36);
  }

  const weaponModels: Record<WeaponId, THREE.Group> = {
    pistol: gun,
    rifle: gun,
    shotgun: gun,
    rocket: gun,
    railgun: gun,
  };

  let recoil = 0;
  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torsoGroup,
    weaponModels,
    muzzleFlash,
    setWeapon: () => {},
    triggerRecoil: () => {
      recoil = 0.22;
      muzzleFlash.visible = true;
    },
    animateWalk: (speedRatio: number, time: number, _aimPitch = 0, _grounded = true, dt = 0.016) => {
      if (recoil > 0) {
        recoil = Math.max(0, recoil - dt * 1.8);
        if (recoil < 0.1) muzzleFlash.visible = false;
      } else {
        muzzleFlash.visible = false;
      }
      const swing = Math.sin(time * 9.5) * 0.55 * speedRatio;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.6;
      rightArm.rotation.x = -Math.PI * 0.38 - recoil;
    },
  };
}

export type VehicleStyle = 'sedan' | 'muscle' | 'police' | 'swat' | 'enforcer' | 'supercar' | 'cash_truck';

function createSleekChassisGeometry(length: number, width: number, height: number, isSupercar: boolean, isEnforcer: boolean): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const s = new THREE.Shape();
  if (isEnforcer) {
    s.moveTo(-hl, 0);
    s.lineTo(hl - 0.2, 0);
    s.lineTo(hl, height * 0.55);
    s.lineTo(hl - 0.35, height);
    s.lineTo(-hl + 0.1, height);
    s.lineTo(-hl, height * 0.65);
    s.closePath();
  } else if (isSupercar) {
    // Low aggressive wedge profile with fastback tail
    s.moveTo(-hl, 0.08);
    s.lineTo(hl - 0.12, 0.04);
    s.lineTo(hl, height * 0.52);
    s.lineTo(hl * 0.32, height * 0.92);
    s.lineTo(-hl * 0.35, height);
    s.lineTo(-hl + 0.1, height * 0.72);
    s.lineTo(-hl, 0.2);
    s.closePath();
  } else {
    // Sleek beveled coupe/sedan profile
    s.moveTo(-hl, 0.05);
    s.lineTo(hl - 0.1, 0.05);
    s.lineTo(hl, height * 0.55);
    s.lineTo(hl * 0.42, height * 0.85);
    s.lineTo(hl * 0.18, height);
    s.lineTo(-hl * 0.45, height);
    s.lineTo(-hl + 0.08, height * 0.72);
    s.lineTo(-hl, 0.25);
    s.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  // Rotate so X-profile runs along Z (+Z is front of car!) and extrude depth runs along X
  geo.center();
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createVehicleModel(
  style: VehicleStyle,
  colorHex: number,
  shadowTex: THREE.Texture,
): VehicleRig {
  const group = new THREE.Group();

  const isSupercar = style === 'supercar';
  const isPolice = style === 'police';
  const isSwat = style === 'swat';
  const isCashTruck = style === 'cash_truck';
  const isEnforcer = style === 'enforcer' || isCashTruck;
  const hasSiren = isPolice || isSwat || isEnforcer;

  const width = isEnforcer ? 2.48 : isSupercar ? 2.18 : 2.02;
  const length = isEnforcer ? 5.45 : isSupercar ? 4.65 : 4.35;
  const halfWidth = width * 0.5;
  const halfLength = length * 0.5;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.95, length + 0.95),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const paintMat = isSupercar || isCashTruck
    ? new THREE.MeshPhysicalMaterial({
        color: isCashTruck ? 0xd97706 : 0xf5b82e,
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        anisotropy: 0.8,
      })
    : new THREE.MeshPhysicalMaterial({
        color: isEnforcer ? 0x1e293b : isSwat ? 0x090d16 : isPolice ? 0x0f172a : colorHex,
        metalness: isEnforcer || isSwat ? 0.58 : 0.75,
        roughness: isEnforcer || isSwat ? 0.38 : 0.22,
        clearcoat: isEnforcer ? 0.35 : 0.95,
        clearcoatRoughness: 0.12,
      });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f131a, roughness: 0.72, metalness: 0.3 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x07101f,
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    opacity: 0.88,
    transparent: true,
  });

  // Sculpted beveled chassis silhouette
  const bodyH = isEnforcer ? 1.48 : isSupercar ? 0.96 : 1.08;
  const bodyGeo = createSleekChassisGeometry(length, width, bodyH, isSupercar, isEnforcer);
  const chassis = new THREE.Mesh(bodyGeo, paintMat);
  chassis.position.set(0, isEnforcer ? 0.96 : 0.68, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Curved / raked tinted windshield & side windows overlay
  const cabinW = width - 0.32;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(cabinW, 0.38, 0.9), glassMat);
  windshield.position.set(0, isEnforcer ? 1.56 : 1.06, isEnforcer ? 1.15 : 0.45);
  windshield.rotation.x = isSupercar ? -0.95 : -0.78;

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(cabinW, 0.34, 0.85), glassMat);
  rearGlass.position.set(0, isEnforcer ? 1.54 : 1.04, -0.75);
  rearGlass.rotation.x = isSupercar ? 1.05 : 0.82;

  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.3, length * 0.36), glassMat);
  sideGlass.position.set(0, isEnforcer ? 1.48 : 1.02, -0.15);
  group.add(windshield, rearGlass, sideGlass);

  if (isPolice) {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.25 });
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.56, 1.85), whiteMat);
    midBand.position.set(0, 0.58, 0.05);
    group.add(midBand);
  } else if (isCashTruck) {
    const bullionMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      metalness: 0.85,
      roughness: 0.2,
    });
    const vaultBox = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, 1.05, 2.85),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 }),
    );
    vaultBox.position.set(0, 1.4, -0.75);
    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.22, 2.9), bullionMat);
    goldStripe.position.set(0, 1.38, -0.75);
    const ram = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.55, 0.36), bullionMat);
    ram.position.set(0, 0.52, halfLength + 0.16);
    group.add(vaultBox, goldStripe, ram);
  } else if (isEnforcer) {
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 });
    const ram = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.55, 0.36), armorMat);
    ram.position.set(0, 0.52, halfLength + 0.16);
    group.add(ram);
  }

  // Front splitter & rear diffuser + dual exhaust pipes + Nitro Exhaust Flames
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.12, 0.24), trimMat);
  splitter.position.set(0, 0.28, halfLength + 0.03);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.18, 0.22), trimMat);
  diffuser.position.set(0, 0.32, -halfLength - 0.03);

  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });
  const exL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10), exhaustMat);
  exL.rotation.x = Math.PI / 2;
  exL.position.set(-0.55, 0.28, -halfLength - 0.08);
  const exR = exL.clone();
  exR.position.x = 0.55;

  const flameGeo = new THREE.ConeGeometry(0.14, 0.95, 8);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.48);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.55, 0.28, -halfLength - 0.16);
  flameL.visible = false;
  const flameR = new THREE.Mesh(flameGeo, flameMat);
  flameR.position.set(0.55, 0.28, -halfLength - 0.16);
  flameR.visible = false;
  const nitroFlames = [flameL, flameR];
  group.add(splitter, diffuser, exL, exR, flameL, flameR);

  // Glowing LED Headlights & Taillights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.08), headlightMat);
  hlL.position.set(-halfWidth + 0.36, 0.54, halfLength + 0.02);
  const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.08), headlightMat);
  hlR.position.set(halfWidth - 0.36, 0.54, halfLength + 0.02);

  // Full-width cyberpunk rear LED brake light bar
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.28, 0.09, 0.08), taillightMat);
  tailBar.position.set(0, 0.64, -halfLength - 0.02);
  group.add(hlL, hlR, tailBar);

  if (isSupercar || style === 'muscle') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.06, 0.34), isSupercar ? paintMat : trimMat);
    wing.position.set(0, 1.08, -halfLength + 0.28);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.18), trimMat);
    strutL.position.set(-0.58, 0.94, -halfLength + 0.28);
    const strutR = strutL.clone();
    strutR.position.x = 0.58;
    group.add(wing, strutL, strutR);
  }

  // Cyberpunk Neon Underglow on sports/police + Shop-Unlocked Custom Underglow
  if (isSupercar || style === 'muscle' || hasSiren) {
    const glowHex = isCashTruck ? 0xfacc15 : isSupercar ? 0xf59e0b : hasSiren ? 0x38bdf8 : colorHex;
    const glowBar = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.24, length - 0.5),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
    );
    glowBar.rotation.x = -Math.PI / 2;
    glowBar.position.y = 0.065;
    group.add(glowBar);
  }

  const customUnderglow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.35, length + 0.1),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  customUnderglow.rotation.x = -Math.PI / 2;
  customUnderglow.position.y = 0.07;
  customUnderglow.visible = false;
  group.add(customUnderglow);

  // Hinged Driver-Side Door
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(-halfWidth - 0.01, 0.56, 0.62);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 1.12), paintMat);
  doorPanel.position.set(0, 0, -0.56);
  const doorMirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.14), trimMat);
  doorMirror.position.set(-0.1, 0.28, -0.1);
  driverDoorPivot.add(doorPanel, doorMirror);
  group.add(driverDoorPivot);

  let policeRedBeacon: THREE.Mesh | undefined;
  let policeBlueBeacon: THREE.Mesh | undefined;
  let policeLight: THREE.PointLight | undefined;
  if (hasSiren) {
    const barY = isCashTruck ? 1.98 : isEnforcer ? 1.76 : 1.24;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.26), trimMat);
    base.position.set(0, barY, isEnforcer ? 0.35 : -0.1);
    policeRedBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.11, 0.24),
      new THREE.MeshStandardMaterial({
        color: isCashTruck ? 0xfacc15 : isSwat ? 0xf8fafc : 0xff1133,
        emissive: isCashTruck ? 0xfacc15 : isSwat ? 0xf8fafc : 0xff1133,
        emissiveIntensity: 2.5,
      }),
    );
    policeRedBeacon.position.set(-0.32, barY + 0.02, isEnforcer ? 0.35 : -0.1);
    policeBlueBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.11, 0.24),
      new THREE.MeshStandardMaterial({
        color: isCashTruck ? 0xf59e0b : 0x0ea5e9,
        emissive: isCashTruck ? 0xf59e0b : 0x0ea5e9,
        emissiveIntensity: 2.5,
      }),
    );
    policeBlueBeacon.position.set(0.32, barY + 0.02, isEnforcer ? 0.35 : -0.1);
    policeLight = new THREE.PointLight(isCashTruck ? 0xfacc15 : 0x38bdf8, 0, 16, 2);
    policeLight.position.set(0, barY + 0.35, -0.1);
    group.add(base, policeRedBeacon, policeBlueBeacon, policeLight);
  }

  // Spinning Wheels with Metallic Multi-Spoke Rims
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isSupercar ? 0xfbbf24 : 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const wheelRadius = isEnforcer ? 0.48 : 0.37;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.32, wheelRadius * 1.15, 0.06);

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const zOff = isEnforcer ? 1.65 : 1.36;
  const wheelPositions: [number, number, boolean][] = [
    [-halfWidth + 0.05, zOff, true],
    [halfWidth - 0.05, zOff, true],
    [-halfWidth + 0.05, -zOff, false],
    [halfWidth - 0.05, -zOff, false],
  ];

  for (const [wx, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wheelRadius, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const spokeA = new THREE.Mesh(spokeGeo, trimMat);
    const spokeB = new THREE.Mesh(spokeGeo, trimMat);
    spokeB.rotation.x = Math.PI / 2;
    tire.add(rim, spokeA, spokeB);
    tire.castShadow = true;
    pivot.add(tire);
    group.add(pivot);
    wheels.push(tire);
    if (isFront) frontWheelPivots.push(pivot);
  }

  return {
    group,
    driverDoorPivot,
    wheels,
    frontWheelPivots,
    headlightMat,
    taillightMat,
    nitroFlames,
    customUnderglow,
    policeRedBeacon,
    policeBlueBeacon,
    policeLight,
    bodyMesh: chassis,
    halfWidth,
    halfLength,
  };
}

export function createRoadblockModel(): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.4 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 2.4 });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 0.28), stripeMat);
  bar.position.y = 0.95;
  bar.castShadow = true;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.1, 0.55), frameMat);
  legL.position.set(-2.3, 0.55, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.1, 0.55), frameMat);
  legR.position.set(2.3, 0.55, 0);
  const bL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), beaconMat);
  bL.position.set(-2.3, 1.24, 0);
  const bR = bL.clone();
  bR.position.x = 2.3;

  g.add(bar, legL, legR, bL, bR);
  return g;
}

export function createBarrierModel(): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.1 });
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.52), concreteMat);
  base.position.y = 0.36;
  base.castShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.32), stripMat);
  top.position.y = 0.78;
  g.add(base, top);
  return g;
}

export function createDumpsterModel(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.6, metalness: 0.4 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.2 });
  const bin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 1.25), bodyMat);
  bin.position.y = 0.58;
  bin.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.14, 1.32), lidMat);
  lid.position.set(0, 1.2, 0);
  lid.rotation.x = 0.08;
  g.add(bin, lid);
  return g;
}

export type PickupKind = 'cash' | 'ammo' | 'health' | 'armor' | 'supply_crate' | 'death_bag';

export function createPickupMesh(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();

  const colorMap: Record<PickupKind, number> = {
    cash: 0x10b981,
    ammo: 0xa855f7,
    health: 0xf43f5e,
    armor: 0x38bdf8,
    supply_crate: 0x22d3ee,
    death_bag: 0xef4444,
  };
  const glowColor = colorMap[kind];

  const ringRadius = kind === 'supply_crate' || kind === 'death_bag' ? 0.92 : 0.55;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(ringRadius, ringRadius + 0.22, 24),
    new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  const floatGroup = new THREE.Group();
  floatGroup.position.y = 0.85;
  floatGroup.name = 'floatItem';
  g.add(floatGroup);

  if (kind === 'cash') {
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.26, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.85, roughness: 0.35 }),
    );
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.28, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.35, roughness: 0.25 }),
    );
    floatGroup.add(stack, band);
  } else if (kind === 'death_bag') {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.48, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 1.4, roughness: 0.35 }),
    );
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.54, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.7 }),
    );
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.38, 9, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }),
    );
    beacon.position.y = 4.5;
    floatGroup.add(bag, strap);
    g.add(beacon);
  } else if (kind === 'ammo') {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.4, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x6d28d9, emissive: 0x7c3aed, emissiveIntensity: 0.55, roughness: 0.45 }),
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
    );
    floatGroup.add(crate, stripe);
  } else if (kind === 'health') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
    );
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 0.8 }),
    );
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.32, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 0.8 }),
    );
    floatGroup.add(box, crossH, crossV);
  } else if (kind === 'supply_crate') {
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.72, 0.84),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.28 }),
    );
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.24, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 2.0, roughness: 0.18 }),
    );
    const topCap = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 2.2 }),
    );
    topCap.position.y = 0.62;
    floatGroup.add(hull, core, topCap);
  } else {
    const shard = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x06b6d4, emissiveIntensity: 1.15, metalness: 0.65, roughness: 0.2 }),
    );
    shard.scale.set(0.95, 1.25, 0.55);
    floatGroup.add(shard);
  }

  return g;
}

export type DestructiblePropKind = 'lamp' | 'hydrant' | 'cone' | 'barrel';

export function createDestructiblePropMesh(kind: DestructiblePropKind): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'lamp') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde047,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.35, 8), poleMat);
    base.position.y = 0.17;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.5, 8), poleMat);
    pole.position.y = 2.9;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.42), headMat);
    arm.position.set(0.45, 5.65, 0);
    g.add(base, pole, arm);
  } else if (kind === 'hydrant') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.35 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 10), redMat);
    base.position.y = 0.09;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.68, 10), redMat);
    body.position.y = 0.5;
    body.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), redMat);
    dome.position.y = 0.84;
    const nozzleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.56, 8), metalMat);
    nozzleBar.rotation.z = Math.PI / 2;
    nozzleBar.position.y = 0.64;
    const topNut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 6), metalMat);
    topNut.position.y = 1.05;
    g.add(base, body, dome, nozzleBar, topNut);
  } else if (kind === 'barrel') {
    const drumMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.52 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.72 });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf97316,
      emissiveIntensity: 0.65,
      roughness: 0.32,
    });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.24, 14), drumMat);
    drum.position.y = 0.62;
    drum.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.28, 14), hazardMat);
    band.position.y = 0.64;
    const ribLow = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.032, 6, 14), ribMat);
    ribLow.rotation.x = Math.PI / 2;
    ribLow.position.y = 0.34;
    const ribHigh = ribLow.clone();
    ribHigh.position.y = 0.92;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 1.4 }),
    );
    cap.position.set(0.18, 1.26, 0);
    g.add(drum, band, ribLow, ribHigh, cap);
  } else {
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.08 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.35, roughness: 0.3 });
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }),
    );
    base.position.y = 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.78, 10), orangeMat);
    cone.position.y = 0.45;
    cone.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.175, 0.2, 10), stripeMat);
    collar.position.y = 0.48;
    g.add(base, cone, collar);
  }

  return g;
}

export function createTreeModel(): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.36, 3.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.9, metalness: 0.05 }),
  );
  trunk.position.y = 1.6;
  trunk.castShadow = true;

  const crown1 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.75, 0),
    new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.78, metalness: 0.05 }),
  );
  crown1.position.y = 3.8;
  crown1.castShadow = true;

  const crown2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.25, 0),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75, metalness: 0.05 }),
  );
  crown2.position.set(0.45, 4.7, 0.25);
  crown2.castShadow = true;

  g.add(trunk, crown1, crown2);
  return g;
}
