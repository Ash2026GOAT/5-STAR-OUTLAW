import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { buildNeonCity, type AABB, type CityBuildResult } from './city';
import {
  createDestructiblePropMesh,
  createPickupMesh,
  createPlayerCharacter,
  createRivalNPC,
  createRoadblockModel,
  createVehicleModel,
  type CharacterRig,
  type DestructiblePropKind,
  type EnemyVariant,
  type PickupKind,
  type VehicleRig,
  type VehicleStyle,
} from './models';
import { loadSaveData, persistSaveData } from './storage';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  CELL_PITCH,
  CITY_HALF_EXTENT,
  GARAGE_ITEMS,
  GEAR_ITEMS,
  WEAPONS,
  getRankFromXp,
  type ActivePowerUp,
  type FloatingPopup,
  type GarageItemId,
  type GearId,
  type HudSnapshot,
  type MissionType,
  type PowerUpKind,
  type RadarEntity,
  type WeaponId,
} from './types';

// Module-level scratch vectors to avoid GC inside render loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

interface VehicleEntity {
  id: number;
  name: string;
  style: VehicleStyle;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number;
  speed: number;
  steerAngle: number;
  health: number;
  maxHealth: number;
  destroyed: boolean;
  policeTier: 0 | 1 | 2 | 3; // 0=civilian, 1=patrol(1-2*), 2=swat(3-4*), 3=enforcer(5*)
  isGoldSupercar: boolean;
  isCashTruck?: boolean;
  cashTruckLooted?: boolean;
  hasDriver: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiLaneOffset: number;
  aiSpeedTarget: number;
  doorOpenTimer: number;
  respawnTimer: number;
  fireCooldown: number;
}

interface RivalEntity {
  id: number;
  rig: CharacterRig;
  variant: EnemyVariant;
  x: number;
  y: number;
  z: number;
  heading: number;
  health: number;
  maxHealth: number;
  isMissionTarget: boolean;
  patrolCenterX: number;
  patrolCenterZ: number;
  patrolAngle: number;
  fireCooldown: number;
  strafeSign: 1 | -1;
  alerted: boolean;
  alive: boolean;
  respawnTimer: number;
  isTransient?: boolean;
}

interface WorldPopup {
  id: number;
  wx: number;
  wy: number;
  wz: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface PickupEntity {
  id: number;
  kind: PickupKind;
  mesh: THREE.Group;
  x: number;
  z: number;
  active: boolean;
  respawnTimer: number;
  amount: number;
  isDrop?: boolean;
  ttl?: number;
}

interface DestructiblePropEntity {
  id: number;
  kind: DestructiblePropKind;
  mesh: THREE.Group;
  homeX: number;
  homeZ: number;
  homeRotY: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotVx: number;
  rotVz: number;
  smashed: boolean;
  respawnTimer: number;
  waterSprayTimer: number;
  waterCooldown: number;
}

interface ProjectileEntity {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  smokeTimer: number;
}

interface TracerEffect {
  mesh: THREE.Object3D;
  life: number;
}

interface ExplosionEffect {
  sphere: THREE.Mesh;
  ring: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ParticleSpark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  isSmoke?: boolean;
}

interface RoadblockEntity {
  mesh: THREE.Group;
  x: number;
  z: number;
  active: boolean;
}

const MISSION_ORDER: MissionType[] = ['gang_elimination', 'bank_heist', 'street_race'];

export class GangsterSandboxEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  public sound: SoundEngine;

  private isSoftwareGl = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private city!: CityBuildResult;

  private frameId = 0;
  private disposed = false;
  private gameStarted = false;
  private paused = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudSyncTimer = 0;
  private saveTimer = 0;

  // Player state (loaded & persisted in localStorage)
  private nickname = 'GhostRunner';
  private playerRig!: CharacterRig;
  private playerX = 11;
  private playerY = 0.18;
  private playerZ = 11;
  private playerVy = 0;
  private playerHeading = Math.PI;
  private playerGrounded = true;
  private health = 100;
  private maxHealth = 100;
  private armor = 50;
  private maxArmor = 100;
  private carriedCash = 250;
  private bankedCash = 400;
  private xp = 0;
  private currentRankLevel = 1;
  private totalCashEarned = 650;
  private kills = 0;
  private hasSprintBoots = false;
  private hasExoSuit = false;
  private hasNitroTurbo = false;
  private hasArmoredChassis = false;
  private hasNeonUnderglow = false;
  private hasCyberGhostSkin = false;
  private cyberGhostEquipped = false;
  private isWasted = false;
  private wastedTimer = 0;
  private wastedPenalty = 0;

  // Nitro, Combo, Power-Ups, Safehouse & Hitmarkers
  private nitro = 100;
  private nitroActive = false;
  private comboCount = 0;
  private comboTimer = 0;
  private activePowerUp: ActivePowerUp | null = null;
  private inSafehouse = false;
  private safehouseHoldTimer = 0;
  private hitMarker: 'none' | 'hit' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private driftXpAccum = 0;

  // Weapons
  private equippedWeapon: WeaponId = 'pistol';
  private unlockedWeapons: Record<WeaponId, boolean> = {
    pistol: true,
    rifle: false,
    shotgun: false,
    rocket: false,
    railgun: false,
  };
  private ammo: Record<WeaponId, number> = {
    pistol: 999,
    rifle: 0,
    shotgun: 0,
    rocket: 0,
    railgun: 0,
  };
  private fireCooldown = 0;
  private isFiring = false;
  private touchFiring = false;

  // Touch input state
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchJumpQueued = false;

  // Vehicle state
  private currentVehicle: VehicleEntity | null = null;
  private nearbyVehicle: VehicleEntity | null = null;
  private vehicles: VehicleEntity[] = [];
  private roadblocks: RoadblockEntity[] = [];
  private destructibleProps: DestructiblePropEntity[] = [];
  private cashTruckSpawnTimer = 150;
  private activeDeathBag: PickupEntity | null = null;
  private nextEntityId = 1;

  // NPCs, Pickups, Projectiles, FX
  private rivals: RivalEntity[] = [];
  private pickups: PickupEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private tracers: TracerEffect[] = [];
  private explosions: ExplosionEffect[] = [];
  private sparks: ParticleSpark[] = [];
  private popups: WorldPopup[] = [];
  private muzzleFlashLight!: THREE.PointLight;

  // Wanted & Police
  private wantedHeat = 0; // 0..500 -> 0..5 stars
  private wantedStars = 0;
  private timeSinceCrime = 0;
  private currentWantedTime = 0;
  private highestWantedTime = 0;

  // Missions & World Beacon
  private missionIndex = 0;
  private activeMission: MissionType = 'gang_elimination';
  private completedMissions = 0;
  private heistTimer = 45;
  private heistWaveSpawned = 0;
  private raceCheckpointIdx = 0;
  private raceTimer = 48;
  private missionBanner: string | null = null;
  private missionBannerTimer = 0;
  private missionBeacon!: THREE.Group;
  private beaconRingMat!: THREE.MeshBasicMaterial;
  private beaconBeamMat!: THREE.MeshBasicMaterial;

  // Camera & Input
  private camYaw = Math.PI;
  private camPitch = 0.24;
  private camLookSmooth = new THREE.Vector3();
  private camShake = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private keys = new Set<string>();
  private pointerLocked = false;
  private isDraggingMouse = false;

  private sparkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private smokeGeo = new THREE.SphereGeometry(0.28, 6, 6);

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.sound = new SoundEngine();

    this.hydrateFromStorage();
    this.initScene();
    this.spawnWorldEntities();
    this.setupMission(MISSION_ORDER[this.missionIndex], false);
    this.bindEvents();
    this.emitHud();
    this.tick();
  }

  private hydrateFromStorage(): void {
    const save = loadSaveData();
    this.nickname = save.nickname;
    this.carriedCash = save.carriedCash;
    this.bankedCash = save.bankedCash;
    this.xp = save.xp;
    this.currentRankLevel = getRankFromXp(this.xp).tier.level;
    this.totalCashEarned = save.totalCashEarned;
    this.kills = save.kills;
    this.highestWantedTime = save.highestWantedTime;
    this.unlockedWeapons = { ...save.unlockedWeapons };
    this.ammo = { ...save.ammo };
    this.hasSprintBoots = save.hasSprintBoots;
    this.hasExoSuit = save.hasExoSuit;
    this.hasNitroTurbo = save.hasNitroTurbo;
    this.hasArmoredChassis = save.hasArmoredChassis;
    this.hasNeonUnderglow = save.hasNeonUnderglow;
    this.hasCyberGhostSkin = save.hasCyberGhostSkin;
    this.cyberGhostEquipped = save.cyberGhostEquipped;
    this.sound.setMusicVolume(save.musicVolume);
    this.sound.setSfxVolume(save.sfxVolume);
    this.completedMissions = save.completedMissions;

    if (this.hasExoSuit) {
      this.maxHealth = 200;
      this.maxArmor = 200;
      this.health = 200;
      this.armor = 150;
    }
  }

  public saveProgress(): void {
    persistSaveData({
      nickname: this.nickname,
      carriedCash: Math.floor(this.carriedCash),
      bankedCash: Math.floor(this.bankedCash),
      xp: Math.floor(this.xp),
      totalCashEarned: Math.floor(this.totalCashEarned),
      kills: this.kills,
      highestWantedTime: Math.round(this.highestWantedTime),
      unlockedWeapons: { ...this.unlockedWeapons },
      ammo: { ...this.ammo },
      hasSprintBoots: this.hasSprintBoots,
      hasExoSuit: this.hasExoSuit,
      hasNitroTurbo: this.hasNitroTurbo,
      hasArmoredChassis: this.hasArmoredChassis,
      hasNeonUnderglow: this.hasNeonUnderglow,
      hasCyberGhostSkin: this.hasCyberGhostSkin,
      cyberGhostEquipped: this.cyberGhostEquipped,
      musicVolume: this.sound.getMusicVolume(),
      sfxVolume: this.sound.getSfxVolume(),
      completedMissions: this.completedMissions,
    });
  }

  public startGame(nickname?: string): void {
    if (nickname && nickname.trim()) {
      this.nickname = nickname.trim().slice(0, 18);
    }
    this.gameStarted = true;
    this.sound.unlock();
    this.camLookSmooth.set(this.playerX, this.playerY + 1.45, this.playerZ);
    this.saveProgress();
    this.emitHud();
  }

  public setNickname(name: string): void {
    this.nickname = name.trim().slice(0, 18) || 'GhostRunner';
    this.saveProgress();
    this.emitHud();
  }

  public getNickname(): string {
    return this.nickname;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.keys.clear();
      this.isFiring = false;
      this.touchFiring = false;
      this.isDraggingMouse = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.clock.getDelta(); // reset delta spike on resume
    this.emitHud();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090e1a);
    this.scene.fog = new THREE.FogExp2(0x090e1a, 0.0044);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.25, 450);

    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x1e1b2e, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe7c2, 1.45);
    keyLight.position.set(70, 115, 55);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    const d = 110;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-80, 45, -70);
    this.scene.add(rimLight);

    this.muzzleFlashLight = new THREE.PointLight(0xfef08a, 0, 12, 2);
    this.scene.add(this.muzzleFlashLight);

    this.textures = createProceduralTextures(this.renderer);
    this.city = buildNeonCity(this.textures);
    this.scene.add(this.city.group);

    this.playerRig = createPlayerCharacter(this.textures.contactShadow);
    this.playerRig.setSkin?.(this.cyberGhostEquipped);
    this.playerX = this.city.playerSpawn.x;
    this.playerZ = this.city.playerSpawn.z;
    this.playerY = this.city.getGroundHeight(this.playerX, this.playerZ);
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerHeading;
    this.scene.add(this.playerRig.group);

    // Color-coded 3D Mission Beacon Pillar (Yellow / Cyan / Magenta)
    this.missionBeacon = new THREE.Group();
    this.beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 32), this.beaconRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.28;

    this.beaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 42, 16, 1, true), this.beaconBeamMat);
    beam.position.y = 21;
    this.missionBeacon.add(ring, beam);
    this.scene.add(this.missionBeacon);

    this.camLookSmooth.set(this.playerX, this.playerY + 1.5, this.playerZ);
    this.camera.position.set(this.playerX, this.playerY + 4, this.playerZ + 6);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private spawnWorldEntities(): void {
    // 1. Parked Vehicles including Gold Supercar
    const parkedConfigs: { x: number; z: number; heading: number; style: VehicleStyle; color: number; name: string; isGold?: boolean }[] = [
      { x: 0, z: 22, heading: 0, style: 'muscle', color: 0xe11d48, name: 'Viper Muscle GT' },
      { x: -12, z: 0, heading: Math.PI / 2, style: 'sedan', color: 0x0ea5e9, name: 'Syndicate Sedan' },
      { x: 58, z: 20, heading: Math.PI, style: 'muscle', color: 0xa855f7, name: 'Nightshade Coupe' },
      { x: -58, z: -20, heading: 0, style: 'sedan', color: 0x10b981, name: 'Emerald Cruiser' },
      {
        x: this.city.supercarSpawn.x,
        z: this.city.supercarSpawn.z,
        heading: this.city.supercarSpawn.heading,
        style: 'supercar',
        color: 0xf5b82e,
        name: 'Gold Syndicate Supercar',
        isGold: true,
      },
    ];

    for (const cfg of parkedConfigs) {
      this.spawnVehicle(cfg.x, cfg.z, cfg.heading, cfg.style, cfg.color, cfg.name, 0, !!cfg.isGold, false);
    }

    // 2. AI Traffic
    const trafficColors = [0x38bdf8, 0xf43f5e, 0xe2e8f0, 0x94a3b8, 0xf97316, 0x8b5cf6, 0x14b8a6];
    const trafficNames = ['Apex Sedan', 'Metro Taxi', 'Obsidian Coupe', 'Neon GT', 'Street Muscle'];
    const roads = this.city.roadCenters;

    for (let i = 0; i < 18; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const roadCoord = roads[i % roads.length];
      const laneOffset = dir === 1 ? 3.8 : -3.8;
      const along = -105 + ((i * 31) % 210);
      const x = axis === 'x' ? along : roadCoord + laneOffset;
      const z = axis === 'z' ? along : roadCoord + laneOffset;
      const heading = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);
      const style: VehicleStyle = i % 3 === 0 ? 'muscle' : 'sedan';
      const v = this.spawnVehicle(
        x,
        z,
        heading,
        style,
        trafficColors[i % trafficColors.length],
        trafficNames[i % trafficNames.length],
        0,
        false,
        true,
      );
      v.aiAxis = axis;
      v.aiDir = dir;
      v.aiLaneOffset = laneOffset;
      v.aiSpeedTarget = 12 + (i % 4) * 2.6;
    }

    // 3. Escalating Police Fleet (Tier 1 Patrols, Tier 2 SWAT Interceptors, Tier 3 Heavy Enforcers)
    const policeSpecs: { tier: 1 | 2 | 3; style: VehicleStyle; name: string }[] = [
      { tier: 1, style: 'police', name: 'Metro Police Interceptor' },
      { tier: 1, style: 'police', name: 'Metro Police Interceptor' },
      { tier: 2, style: 'swat', name: 'SWAT Tactical Cruiser' },
      { tier: 2, style: 'swat', name: 'SWAT Tactical Cruiser' },
      { tier: 3, style: 'enforcer', name: 'Armored Enforcer APC' },
      { tier: 3, style: 'enforcer', name: 'Armored Enforcer APC' },
    ];
    policeSpecs.forEach((ps, i) => {
      const roadCoord = roads[(i + 1) % roads.length];
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneOffset = dir === 1 ? 3.8 : -3.8;
      const along = i < 3 ? -85 : 85;
      const x = axis === 'x' ? along : roadCoord + laneOffset;
      const z = axis === 'z' ? along : roadCoord + laneOffset;
      const heading = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);
      const cop = this.spawnVehicle(x, z, heading, ps.style, 0x0f172a, ps.name, ps.tier, false, true);
      cop.aiAxis = axis;
      cop.aiDir = dir;
      cop.aiLaneOffset = laneOffset;
      cop.aiSpeedTarget = 13;
    });

    // 4. 5-Star Roadblocks (hidden until Wanted === 5)
    for (const rb of this.city.roadblockSpots) {
      const mesh = createRoadblockModel();
      mesh.position.set(rb.x, 0, rb.z);
      mesh.rotation.y = rb.rotY;
      mesh.visible = false;
      this.scene.add(mesh);
      this.roadblocks.push({ mesh, x: rb.x, z: rb.z, active: false });
    }

    // 5. Street Cash Bundles (Hardcore economy), Ammo Crates, Health & Armor Pickups
    const pickupList: { kind: PickupKind; x: number; z: number; amount: number }[] = [
      { kind: 'cash', x: 11, z: 22, amount: 35 },
      { kind: 'ammo', x: 20, z: 11, amount: 1 },
      { kind: 'armor', x: 10, z: -10, amount: 50 },
      { kind: 'cash', x: -11, z: 15, amount: 35 },
      { kind: 'cash', x: 50, z: -10, amount: 45 },
      { kind: 'cash', x: 29, z: 29, amount: 65 }, // Center of Neon Park
      { kind: 'health', x: 42, z: 29, amount: 50 },
      { kind: 'armor', x: -29, z: -12, amount: 50 },
      { kind: 'ammo', x: 70, z: -11, amount: 1 },
      { kind: 'health', x: 87, z: -11, amount: 50 },
      { kind: 'ammo', x: -29, z: 72, amount: 1 },
      { kind: 'health', x: -18, z: 87, amount: 50 },
      { kind: 'cash', x: 29, z: -29, amount: 50 },
      { kind: 'cash', x: 87, z: 46, amount: 50 },
      { kind: 'supply_crate', x: 11, z: -46, amount: 1 },
      { kind: 'supply_crate', x: 46, z: 29, amount: 1 },
      { kind: 'supply_crate', x: -46, z: -11, amount: 1 },
      { kind: 'supply_crate', x: 11, z: 70, amount: 1 },
    ];
    for (const p of pickupList) {
      this.spawnPickup(p.kind, p.x, p.z, p.amount, false);
    }

    // 6. Destructible Sidewalk Props (Streetlamps, Fire Hydrants, Traffic Cones)
    for (const spot of this.city.destructiblePropSpots) {
      const mesh = createDestructiblePropMesh(spot.kind);
      const y = this.city.getGroundHeight(spot.x, spot.z);
      mesh.position.set(spot.x, y, spot.z);
      mesh.rotation.y = spot.rotY;
      this.scene.add(mesh);
      this.destructibleProps.push({
        id: this.nextEntityId++,
        kind: spot.kind,
        mesh,
        homeX: spot.x,
        homeZ: spot.z,
        homeRotY: spot.rotY,
        x: spot.x,
        y,
        z: spot.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rotVx: 0,
        rotVz: 0,
        smashed: false,
        respawnTimer: 0,
        waterSprayTimer: 0,
        waterCooldown: 0,
      });
    }

    // 7. Sidewalk Rival Gang Patrols + 8 Mission Targets
    for (let i = 0; i < 12; i++) {
      const spot = this.city.sidewalkSpots[(i * 3) % this.city.sidewalkSpots.length];
      this.spawnRival(spot.x, spot.z, false, 'rival');
    }

    const crewOffsets = [
      [-15, -5], [15, 5], [0, -15], [0, 15],
      [-6, 6], [7, -7], [-14, 10], [14, -10],
    ];
    for (const [ox, oz] of crewOffsets) {
      this.spawnRival(this.city.crewZonePos.x + ox, this.city.crewZonePos.z + oz, true, 'mission_rival');
    }
  }

  private spawnVehicle(
    x: number,
    z: number,
    heading: number,
    style: VehicleStyle,
    color: number,
    name: string,
    policeTier: 0 | 1 | 2 | 3,
    isGoldSupercar: boolean,
    hasDriver: boolean,
  ): VehicleEntity {
    const rig = createVehicleModel(style, color, this.textures.contactShadow);
    const y = this.city.getGroundHeight(x, z);
    rig.group.position.set(x, y, z);
    rig.group.rotation.y = heading;
    this.scene.add(rig.group);

    const maxHealth = isGoldSupercar ? 280 : policeTier === 3 ? 340 : policeTier === 2 ? 220 : policeTier === 1 ? 170 : 140;
    const entity: VehicleEntity = {
      id: this.nextEntityId++,
      name,
      style,
      rig,
      x,
      y,
      z,
      vy: 0,
      heading,
      speed: 0,
      steerAngle: 0,
      health: maxHealth,
      maxHealth,
      destroyed: false,
      policeTier,
      isGoldSupercar,
      hasDriver,
      aiAxis: 'z',
      aiDir: 1,
      aiLaneOffset: 3.8,
      aiSpeedTarget: 12,
      doorOpenTimer: 0,
      respawnTimer: 0,
      fireCooldown: 1.0,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnRival(
    x: number,
    z: number,
    isMissionTarget: boolean,
    variant: EnemyVariant = 'rival',
    isTransient = false,
  ): RivalEntity {
    const rig = createRivalNPC(this.textures.contactShadow, variant);
    const y = this.city.getGroundHeight(x, z);
    rig.group.position.set(x, y, z);
    this.scene.add(rig.group);

    const maxHp = variant === 'boss' ? 680 : variant === 'swat' ? 190 : isMissionTarget ? 165 : 110;
    const r: RivalEntity = {
      id: this.nextEntityId++,
      rig,
      variant,
      x,
      y,
      z,
      heading: Math.random() * Math.PI * 2,
      health: maxHp,
      maxHealth: maxHp,
      isMissionTarget,
      patrolCenterX: x,
      patrolCenterZ: z,
      patrolAngle: Math.random() * Math.PI * 2,
      fireCooldown: 0.4 + Math.random() * 0.6,
      strafeSign: Math.random() < 0.5 ? 1 : -1,
      alerted: false,
      alive: true,
      respawnTimer: 0,
      isTransient,
    };
    this.rivals.push(r);
    return r;
  }

  private spawnPickup(kind: PickupKind, x: number, z: number, amount: number, isDrop = false, ttl?: number): PickupEntity {
    const mesh = createPickupMesh(kind);
    const y = this.city.getGroundHeight(x, z);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    const ent: PickupEntity = {
      id: this.nextEntityId++,
      kind,
      mesh,
      x,
      z,
      active: true,
      respawnTimer: 0,
      amount,
      isDrop,
      ttl,
    };
    this.pickups.push(ent);
    return ent;
  }

  private getTotalSpendableCash(): number {
    return this.carriedCash + this.bankedCash;
  }

  private spendCash(amount: number): boolean {
    if (this.getTotalSpendableCash() < amount) return false;
    const fromCarried = Math.min(this.carriedCash, amount);
    this.carriedCash -= fromCarried;
    const remainder = amount - fromCarried;
    if (remainder > 0) {
      this.bankedCash = Math.max(0, this.bankedCash - remainder);
    }
    return true;
  }

  // Shop Purchases
  public buyWeapon(id: WeaponId): { ok: boolean; reason?: string } {
    const spec = WEAPONS[id];
    const totalCash = this.getTotalSpendableCash();
    if (this.unlockedWeapons[id]) {
      // Refill ammo for $500 if not infinite
      if (!spec.infiniteAmmo && this.ammo[id] < spec.maxAmmo) {
        const refillCost = 500;
        if (totalCash < refillCost) return { ok: false, reason: `Need $${refillCost - totalCash} more` };
        this.spendCash(refillCost);
        this.ammo[id] = spec.maxAmmo;
        this.sound.playPickup(false);
        this.saveProgress();
        this.emitHud();
        return { ok: true };
      }
      this.selectWeapon(id);
      return { ok: true };
    }

    if (totalCash < spec.price) {
      return { ok: false, reason: `Need $${(spec.price - totalCash).toLocaleString()} more` };
    }

    this.spendCash(spec.price);
    this.unlockedWeapons[id] = true;
    this.ammo[id] = spec.maxAmmo;
    this.selectWeapon(id);
    this.sound.playPickup(true);
    this.saveProgress();
    this.emitHud();
    return { ok: true };
  }

  public buyGear(id: GearId): { ok: boolean; reason?: string } {
    const item = GEAR_ITEMS.find((g) => g.id === id);
    if (!item) return { ok: false, reason: 'Unavailable' };

    if (id === 'sprint_boots' && this.hasSprintBoots) return { ok: false, reason: 'Already Owned' };
    if (id === 'exo_suit' && this.hasExoSuit) return { ok: false, reason: 'Already Owned' };
    if (id === 'medkit' && this.health >= this.maxHealth) return { ok: false, reason: 'HP Full' };
    if (id === 'armor' && this.armor >= this.maxArmor) return { ok: false, reason: 'Armor Full' };

    const totalCash = this.getTotalSpendableCash();
    if (totalCash < item.price) {
      return { ok: false, reason: `Need $${(item.price - totalCash).toLocaleString()} more` };
    }

    this.spendCash(item.price);
    if (id === 'medkit') {
      this.health = this.maxHealth;
    } else if (id === 'armor') {
      this.armor = this.maxArmor;
    } else if (id === 'sprint_boots') {
      this.hasSprintBoots = true;
    } else if (id === 'exo_suit') {
      this.hasExoSuit = true;
      this.maxHealth = 200;
      this.maxArmor = 200;
      this.health = 200;
      this.armor = 200;
    }

    this.sound.playPickup(true);
    this.saveProgress();
    this.emitHud();
    return { ok: true };
  }

  public buyGarageItem(id: GarageItemId): { ok: boolean; reason?: string } {
    const item = GARAGE_ITEMS.find((g) => g.id === id);
    if (!item) return { ok: false, reason: 'Unavailable' };

    if (id === 'nitro_turbo' && this.hasNitroTurbo) return { ok: false, reason: 'Installed' };
    if (id === 'armored_chassis' && this.hasArmoredChassis) return { ok: false, reason: 'Installed' };
    if (id === 'neon_underglow' && this.hasNeonUnderglow) return { ok: false, reason: 'Installed' };
    if (id === 'cyber_ghost_skin' && this.hasCyberGhostSkin) {
      this.toggleCyberGhostSkin();
      return { ok: true };
    }

    const totalCash = this.getTotalSpendableCash();
    if (totalCash < item.price) {
      return { ok: false, reason: `Need $${(item.price - totalCash).toLocaleString()} more` };
    }

    this.spendCash(item.price);
    if (id === 'nitro_turbo') {
      this.hasNitroTurbo = true;
    } else if (id === 'armored_chassis') {
      this.hasArmoredChassis = true;
    } else if (id === 'neon_underglow') {
      this.hasNeonUnderglow = true;
    } else if (id === 'cyber_ghost_skin') {
      this.hasCyberGhostSkin = true;
      this.cyberGhostEquipped = true;
      this.playerRig.setSkin?.(true);
    }

    this.sound.playPickup(true);
    this.saveProgress();
    this.emitHud();
    return { ok: true };
  }

  public toggleCyberGhostSkin(): void {
    if (!this.hasCyberGhostSkin) return;
    this.cyberGhostEquipped = !this.cyberGhostEquipped;
    this.playerRig.setSkin?.(this.cyberGhostEquipped);
    this.sound.playPickup(false);
    this.saveProgress();
    this.emitHud();
  }

  public grantFreeArmorAd(): void {
    this.armor = this.maxArmor;
    this.sound.playPickup(true);
    this.spawnPopup(this.playerX, this.playerY + 2.2, this.playerZ, 'FREE FULL ARMOR!', '#22d3ee');
    this.saveProgress();
    this.emitHud();
  }

  public bankDoubleCashViaAd(): void {
    if (this.carriedCash <= 0) return;
    const doubled = this.carriedCash * 2;
    this.bankedCash += doubled;
    this.totalCashEarned += this.carriedCash;
    this.carriedCash = 0;
    this.safehouseHoldTimer = 0;
    this.sound.playBankVault();
    this.grantXp(45);
    this.spawnPopup(this.playerX, this.playerY + 2.5, this.playerZ, `+$${doubled.toLocaleString()} (2X AD DEPOSIT)`, '#34d399');
    this.triggerBanner(`2X SAFEHOUSE DEPOSIT · +$${doubled.toLocaleString()} BANKED!`);
    this.saveProgress();
    this.emitHud();
  }

  public setMusicVolume(v: number): void {
    this.sound.setMusicVolume(v);
    this.saveProgress();
    this.emitHud();
  }

  public setSfxVolume(v: number): void {
    this.sound.setSfxVolume(v);
    this.saveProgress();
    this.emitHud();
  }

  public restartSession(): void {
    if (this.currentVehicle) {
      this.handleHijackOrExit();
    }
    this.isWasted = false;
    this.wastedTimer = 0;
    this.wastedPenalty = 0;
    this.health = this.maxHealth;
    this.armor = this.hasExoSuit ? 150 : 50;
    this.nitro = 100;
    this.nitroActive = false;
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.currentWantedTime = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.activePowerUp = null;
    this.playerX = this.city.playerSpawn.x;
    this.playerZ = this.city.playerSpawn.z;
    this.playerY = this.city.getGroundHeight(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerGrounded = true;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.setupMission(this.activeMission, true);
    this.setPaused(false);
    this.emitHud();
  }

  public returnToTitle(): void {
    if (this.currentVehicle) {
      this.handleHijackOrExit();
    }
    this.setPaused(false);
    this.gameStarted = false;
    this.saveProgress();
    this.emitHud();
  }

  public selectMission(type: MissionType): void {
    const idx = MISSION_ORDER.indexOf(type);
    this.missionIndex = idx >= 0 ? idx : 0;
    this.setupMission(type, true);
    this.emitHud();
  }

  public cycleMission(): void {
    this.missionIndex = (this.missionIndex + 1) % MISSION_ORDER.length;
    this.setupMission(MISSION_ORDER[this.missionIndex], true);
    this.emitHud();
  }

  private clearTransientEnemies(): void {
    for (let i = this.rivals.length - 1; i >= 0; i--) {
      if (this.rivals[i].isTransient) {
        this.scene.remove(this.rivals[i].rig.group);
        this.rivals.splice(i, 1);
      }
    }
  }

  private setupMission(type: MissionType, showBanner = true): void {
    this.activeMission = type;
    this.clearTransientEnemies();

    if (type === 'gang_elimination') {
      this.beaconRingMat.color.setHex(0xfacc15);
      this.beaconBeamMat.color.setHex(0xfacc15);
      for (const r of this.rivals) {
        if (r.isMissionTarget) {
          r.alive = true;
          r.alerted = false;
          r.health = r.maxHealth;
          r.x = r.patrolCenterX;
          r.z = r.patrolCenterZ;
          r.y = this.city.getGroundHeight(r.x, r.z);
          r.rig.group.visible = true;
        }
      }
      if (showBanner) this.triggerBanner('GANG ELIMINATION · REWARD $500');
    } else if (type === 'bank_heist') {
      this.beaconRingMat.color.setHex(0x22d3ee);
      this.beaconBeamMat.color.setHex(0x22d3ee);
      this.heistTimer = 45;
      this.heistWaveSpawned = 0;
      if (showBanner) this.triggerBanner('ARMORED BANK HEIST · REWARD $1,400');
    } else if (type === 'street_race') {
      this.beaconRingMat.color.setHex(0xe879f9);
      this.beaconBeamMat.color.setHex(0xe879f9);
      this.raceCheckpointIdx = 0;
      this.raceTimer = 48;
      if (showBanner) this.triggerBanner('MIDNIGHT STREET RACE · REWARD $900');
    }
  }

  private triggerBanner(text: string): void {
    this.missionBanner = text;
    this.missionBannerTimer = 3.2;
  }

  private grantCarriedCash(baseAmount: number, applyWantedBonus = true): number {
    const wantedMult = applyWantedBonus ? 1 + Math.min(5, this.wantedStars) * 0.1 : 1;
    const earned = Math.round(baseAmount * wantedMult);
    this.carriedCash += earned;
    this.totalCashEarned += earned;
    return earned;
  }

  private grantXp(amount: number): void {
    this.xp += amount;
    const rank = getRankFromXp(this.xp).tier;
    if (rank.level > this.currentRankLevel) {
      this.currentRankLevel = rank.level;
      this.sound.playRankUp();
      this.triggerBanner(`RANK UP · ${rank.title.toUpperCase()} (+${rank.damageBonusPct}% DMG)`);
      this.spawnPopup(this.playerX, this.playerY + 2.6, this.playerZ, `RANK UP: ${rank.title}`, '#22d3ee');
    }
  }

  private triggerDirectionalShake(intensity: number, dirX = 0, dirY = 1): void {
    this.camShake = Math.min(1.5, this.camShake + intensity);
    this.shakeDirX = dirX;
    this.shakeDirY = dirY;
  }

  private spawnPopup(wx: number, wy: number, wz: number, text: string, color: string): void {
    if (this.popups.length >= 24) {
      this.popups.shift();
    }
    this.popups.push({
      id: this.nextEntityId++,
      wx,
      wy,
      wz,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private completeActiveMission(reward: number, label: string): void {
    const earned = this.grantCarriedCash(reward, true);
    this.grantXp(reward >= 2000 ? 350 : reward >= 1500 ? 220 : 140);
    this.completedMissions++;
    this.sound.playPickup(true);
    this.spawnPopup(this.playerX, this.playerY + 2.4, this.playerZ, `+$${earned.toLocaleString()}`, '#34d399');
    this.triggerBanner(`${label} · +$${earned.toLocaleString()}`);
    this.clearTransientEnemies();
    this.saveProgress();

    this.missionIndex = (this.missionIndex + 1) % MISSION_ORDER.length;
    this.setupMission(MISSION_ORDER[this.missionIndex], false);
  }

  // Mobile Touch Control Hooks
  public setTouchMove(x: number, y: number, sprint: boolean): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
    this.touchSprint = sprint;
  }

  public addTouchLook(dx: number, dy: number): void {
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, -0.18, 0.72);
  }

  public setTouchFiring(firing: boolean): void {
    this.sound.unlock();
    this.touchFiring = firing;
    if (firing && !this.paused && this.gameStarted) {
      this.tryFireWeapon();
    }
  }

  public triggerJump(): void {
    this.sound.unlock();
    this.touchJumpQueued = true;
  }

  public triggerHijack(): void {
    this.sound.unlock();
    this.handleHijackOrExit();
  }

  public cycleWeapon(): void {
    const order: WeaponId[] = ['pistol', 'rifle', 'shotgun', 'rocket', 'railgun'];
    const unlocked = order.filter((w) => this.unlockedWeapons[w]);
    if (unlocked.length <= 1) return;
    const curIdx = unlocked.indexOf(this.equippedWeapon);
    const next = unlocked[(curIdx + 1) % unlocked.length];
    this.selectWeapon(next);
  }

  // Keyboard & Mouse Events
  private onKeyDown = (e: KeyboardEvent) => {
    if (this.paused || !this.gameStarted) return;
    const code = e.code;
    this.keys.add(code);
    this.sound.unlock();

    if (code === 'KeyE' || code === 'KeyF') {
      this.handleHijackOrExit();
    } else if (code === 'Digit1') {
      this.selectWeapon('pistol');
    } else if (code === 'Digit2') {
      this.selectWeapon('rifle');
    } else if (code === 'Digit3') {
      this.selectWeapon('shotgun');
    } else if (code === 'Digit4') {
      this.selectWeapon('rocket');
    } else if (code === 'Digit5') {
      this.selectWeapon('railgun');
    } else if (code === 'KeyM') {
      this.sound.togglePhonk();
      this.emitHud();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.paused || !this.gameStarted || e.button !== 0) return;
    this.sound.unlock();
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement !== canvas && !this.isSoftwareGl) {
      Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    }
    this.isDraggingMouse = true;
    this.isFiring = true;
    this.tryFireWeapon();
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isFiring = false;
      this.isDraggingMouse = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.paused || !this.gameStarted) return;
    if (document.pointerLockElement === this.renderer.domElement || this.isDraggingMouse) {
      this.camYaw -= e.movementX * 0.0028;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0022, -0.18, 0.72);
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
  }

  public selectWeapon(id: WeaponId): void {
    if (!this.unlockedWeapons[id]) return;
    this.equippedWeapon = id;
    this.playerRig.setWeapon(id);
    this.emitHud();
  }

  public togglePhonk(): boolean {
    const active = this.sound.togglePhonk();
    this.emitHud();
    return active;
  }

  private handleHijackOrExit(): void {
    if (this.isWasted || this.paused) return;

    if (this.currentVehicle) {
      const v = this.currentVehicle;
      v.doorOpenTimer = 0.7;
      v.speed *= 0.35;
      const exitAngle = v.heading - Math.PI / 2;
      let ex = v.x + Math.sin(exitAngle) * 2.5;
      let ez = v.z + Math.cos(exitAngle) * 2.5;
      const resolved = this.resolveCircleBuildingCollision(ex, ez, 0.6);
      ex = resolved.x;
      ez = resolved.z;

      this.playerX = ex;
      this.playerZ = ez;
      this.playerY = this.city.getGroundHeight(ex, ez);
      this.playerVy = 0;
      this.playerGrounded = true;
      this.playerHeading = v.heading;
      this.playerRig.group.visible = true;
      this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);

      this.currentVehicle = null;
      this.sound.playHijackDoor();
      this.emitHud();
      return;
    }

    if (this.nearbyVehicle && !this.nearbyVehicle.destroyed) {
      const v = this.nearbyVehicle;
      v.doorOpenTimer = 0.75;
      if (v.hasDriver) {
        v.hasDriver = false;
        this.addWantedHeat(v.policeTier > 0 ? 120 : 55);
      }
      if (v.isGoldSupercar) {
        this.addWantedHeat(70);
      }
      if (v.isCashTruck && !v.cashTruckLooted) {
        this.breachCashTruck(v);
      }
      this.currentVehicle = v;
      this.playerRig.group.visible = false;
      this.camYaw = v.heading + Math.PI;
      this.sound.playHijackDoor();
      this.emitHud();
    }
  }

  private breachCashTruck(v: VehicleEntity): void {
    if (v.cashTruckLooted) return;
    v.cashTruckLooted = true;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      this.spawnPickup('cash', v.x + Math.cos(ang) * 2.2, v.z + Math.sin(ang) * 2.2, 200, true);
    }
    this.wantedHeat = Math.max(this.wantedHeat, 380);
    this.addWantedHeat(0);
    this.sound.playTruckAlert();
    this.triggerBanner('CASH TRUCK BREACHED · $1,200 DROPPED · 4-STAR CHASE!');
  }

  private addWantedHeat(amount: number): void {
    this.wantedHeat = Math.min(500, this.wantedHeat + amount);
    this.timeSinceCrime = 0;
    this.wantedStars = this.wantedHeat <= 0 ? 0 : Math.min(5, Math.ceil(this.wantedHeat / 95));
  }

  private tryFireWeapon(): void {
    if (this.isWasted || this.paused || !this.gameStarted || this.fireCooldown > 0) return;

    const weaponId = this.currentVehicle ? 'pistol' : this.equippedWeapon;
    const spec = WEAPONS[weaponId];

    if (!spec.infiniteAmmo && this.ammo[weaponId] <= 0) {
      this.selectWeapon('pistol');
      return;
    }

    if (!spec.infiniteAmmo) {
      this.ammo[weaponId]--;
    }
    const rateMult = this.activePowerUp?.kind === 'fire_rate' ? 2.0 : 1.0;
    const rankDmgMult = 1 + (this.currentRankLevel - 1) * 0.05;
    this.fireCooldown = 1 / (spec.fireRate * rateMult);
    this.sound.playWeaponFire(weaponId);

    const recoilKick =
      weaponId === 'rocket' ? 0.48 : weaponId === 'railgun' ? 0.42 : weaponId === 'shotgun' ? 0.28 : weaponId === 'rifle' ? 0.09 : 0.13;
    this.triggerDirectionalShake(recoilKick, (Math.random() - 0.5) * 0.45, 1.0);

    if (this.currentVehicle) {
      _rayOrigin.set(this.currentVehicle.x, this.currentVehicle.y + 1.3, this.currentVehicle.z);
    } else {
      _rayOrigin.set(this.playerX, this.playerY + 1.45, this.playerZ);
      this.playerRig.triggerRecoil();
    }

    const baseDir = new THREE.Vector3();
    this.camera.getWorldDirection(baseDir);

    this.muzzleFlashLight.color.setHex(
      weaponId === 'railgun' ? 0x22d3ee : weaponId === 'rocket' ? 0xf97316 : 0xfef08a,
    );
    this.muzzleFlashLight.position.set(
      _rayOrigin.x + baseDir.x * 1.1,
      _rayOrigin.y + baseDir.y * 0.6,
      _rayOrigin.z + baseDir.z * 1.1,
    );
    this.muzzleFlashLight.intensity = 6.5;

    if (!this.currentVehicle) {
      this.playerHeading = Math.atan2(baseDir.x, baseDir.z);
    }

    // RPG-7 Rocket Projectile
    if (weaponId === 'rocket') {
      _rayDir.copy(baseDir).normalize();
      const rocketGroup = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.55, 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xf97316, emissiveIntensity: 1.8 }),
      );
      body.rotation.x = Math.PI / 2;
      rocketGroup.add(body);
      rocketGroup.position.copy(_rayOrigin).addScaledVector(_rayDir, 1.1);
      rocketGroup.lookAt(_v1.copy(rocketGroup.position).add(_rayDir));
      this.scene.add(rocketGroup);

      this.projectiles.push({
        mesh: rocketGroup,
        x: rocketGroup.position.x,
        y: rocketGroup.position.y,
        z: rocketGroup.position.z,
        vx: _rayDir.x * 58,
        vy: _rayDir.y * 58,
        vz: _rayDir.z * 58,
        life: 2.8,
        smokeTimer: 0,
      });
      this.addWantedHeat(45);
      return;
    }

    // Syndicate Plasma Railgun (Piercing neon energy beam!)
    if (weaponId === 'railgun') {
      _rayDir.copy(baseDir).normalize();
      let beamDist = spec.range;
      for (const b of this.city.colliders) {
        const d = this.rayIntersectsAABB(_rayOrigin, _rayDir, b, beamDist);
        if (d !== null && d < beamDist) beamDist = d;
      }
      if (_rayDir.y < -0.01) {
        const gd = -_rayOrigin.y / _rayDir.y;
        if (gd > 0 && gd < beamDist) beamDist = gd;
      }

      // Pierce ALL rivals and vehicles along the beam ray!
      for (const r of this.rivals) {
        if (!r.alive) continue;
        const d = this.rayIntersectsSphere(_rayOrigin, _rayDir, r.x, r.y + 1.1, r.z, 1.15, beamDist);
        if (d !== null) {
          this.damageRival(r, spec.damage * rankDmgMult);
          this.spawnSparks(r.x, r.y + 1.1, r.z, 0x22d3ee, 8);
        }
      }
      for (const v of this.vehicles) {
        if (v === this.currentVehicle || v.destroyed) continue;
        const d = this.rayIntersectsSphere(_rayOrigin, _rayDir, v.x, v.y + 0.85, v.z, 2.4, beamDist);
        if (d !== null) {
          this.damageVehicle(v, spec.damage * rankDmgMult);
          this.spawnSparks(v.x, v.y + 0.9, v.z, 0xe879f9, 10);
        }
      }

      const startPt = _rayOrigin.clone().addScaledVector(_rayDir, 0.85);
      const endPt = _rayOrigin.clone().addScaledVector(_rayDir, beamDist);
      this.spawnRailgunBeam(startPt, endPt);
      this.triggerDirectionalShake(0.32, 0, 1);
      this.addWantedHeat(40);
      return;
    }

    // Hitscan pellets (Pistol = 1, Rifle = 1, Shotgun = 6)
    const pellets = spec.pellets;
    for (let p = 0; p < pellets; p++) {
      _rayDir.copy(baseDir);
      _rayDir.x += (Math.random() - 0.5) * spec.spread;
      _rayDir.y += (Math.random() - 0.5) * spec.spread * 0.65;
      _rayDir.z += (Math.random() - 0.5) * spec.spread;
      _rayDir.normalize();

      let bestDist = spec.range;
      let hitRival: RivalEntity | null = null;
      let hitVehicle: VehicleEntity | null = null;

      for (const b of this.city.colliders) {
        const dist = this.rayIntersectsAABB(_rayOrigin, _rayDir, b, bestDist);
        if (dist !== null && dist < bestDist) bestDist = dist;
      }

      for (const r of this.rivals) {
        if (!r.alive) continue;
        const dist = this.rayIntersectsSphere(_rayOrigin, _rayDir, r.x, r.y + 1.1, r.z, 0.85, bestDist);
        if (dist !== null && dist < bestDist) {
          bestDist = dist;
          hitRival = r;
          hitVehicle = null;
        }
      }

      for (const v of this.vehicles) {
        if (v === this.currentVehicle || v.destroyed) continue;
        const dist = this.rayIntersectsSphere(_rayOrigin, _rayDir, v.x, v.y + 0.8, v.z, 2.2, bestDist);
        if (dist !== null && dist < bestDist) {
          bestDist = dist;
          hitVehicle = v;
          hitRival = null;
        }
      }

      if (_rayDir.y < -0.01) {
        const groundDist = -_rayOrigin.y / _rayDir.y;
        if (groundDist > 0 && groundDist < bestDist) {
          bestDist = groundDist;
          hitRival = null;
          hitVehicle = null;
        }
      }

      const startPt = _rayOrigin.clone().addScaledVector(_rayDir, 0.7);
      const endPt = _rayOrigin.clone().addScaledVector(_rayDir, bestDist);
      const tracerCol = weaponId === 'shotgun' ? 0xc084fc : weaponId === 'rifle' ? 0xf59e0b : 0x38bdf8;
      this.spawnTracer(startPt, endPt, tracerCol);

      if (hitRival) {
        this.damageRival(hitRival, spec.damage * rankDmgMult);
        this.spawnSparks(endPt.x, endPt.y, endPt.z, 0xf43f5e, 4);
        this.addWantedHeat(18);
      } else if (hitVehicle) {
        this.damageVehicle(hitVehicle, spec.damage * rankDmgMult);
        this.spawnSparks(endPt.x, endPt.y, endPt.z, 0xfacc15, 4);
        this.addWantedHeat(hitVehicle.policeTier > 0 ? 40 : 14);
      } else if (bestDist < spec.range) {
        this.spawnSparks(endPt.x, endPt.y, endPt.z, 0xfbbf24, 2);
      }
    }
  }

  private damageRival(r: RivalEntity, dmg: number): void {
    r.health -= dmg;
    r.alerted = true;
    this.spawnPopup(
      r.x + (Math.random() - 0.5) * 0.4,
      r.y + 2.15,
      r.z,
      `-${Math.round(dmg)}`,
      r.variant === 'boss' ? '#facc15' : '#fb7185',
    );
    if (r.health <= 0 && r.alive) {
      r.alive = false;
      r.rig.group.visible = false;
      r.respawnTimer = r.isMissionTarget || r.isTransient ? 9999 : 20;
      this.kills++;
      this.addWantedHeat(38);

      // Combo Streak (6 second window, capped at 2.5x)
      this.comboCount = this.comboTimer > 0 ? Math.min(10, this.comboCount + 1) : 1;
      this.comboTimer = 6.0;
      const comboMult = Math.min(2.5, 1 + Math.max(0, this.comboCount - 1) * 0.5);
      if (this.comboCount >= 2) {
        this.sound.playComboChime(this.comboCount);
        this.spawnPopup(r.x, r.y + 2.55, r.z, `COMBO x${comboMult}!`, '#facc15');
      }

      this.hitMarker = 'kill';
      this.hitMarkerTimer = 0.24;
      this.sound.playHitTick(true);

      this.grantXp(r.variant === 'boss' ? 180 : r.variant === 'swat' ? 75 : 40);

      // Hardcore cash drops: $15-$45 range
      const baseCash =
        r.variant === 'boss'
          ? Math.round(38 + Math.random() * 7)
          : r.variant === 'swat'
            ? Math.round(28 + Math.random() * 10)
            : Math.round(15 + Math.random() * 10);
      this.spawnPickup('cash', r.x + 0.4, r.z, Math.round(baseCash * comboMult), true);
      if (r.variant === 'swat' || r.variant === 'boss' || Math.random() < 0.35) {
        this.spawnPickup('armor', r.x - 0.45, r.z - 0.3, 35, true);
      }
      if (Math.random() < 0.5) {
        this.spawnPickup('ammo', r.x - 0.4, r.z + 0.4, 1, true);
      }
      this.saveProgress();
    } else {
      if (this.hitMarker !== 'kill') {
        this.hitMarker = 'hit';
        this.hitMarkerTimer = 0.13;
      }
      this.sound.playHitTick(false);
    }
  }

  private damageVehicle(v: VehicleEntity, dmg: number): void {
    if (v.destroyed) return;
    const effectiveDmg = v === this.currentVehicle && this.hasArmoredChassis ? dmg * 0.5 : dmg;
    v.health -= effectiveDmg;
    if (this.hitMarker !== 'kill') {
      this.hitMarker = 'hit';
      this.hitMarkerTimer = 0.12;
    }
    if (v.health <= 0) {
      v.health = 0;
      v.destroyed = true;
      v.speed = 0;
      v.hasDriver = false;
      (v.rig.bodyMesh.material as THREE.MeshPhysicalMaterial).color.setHex(0x1f2937);
      v.respawnTimer = v.isCashTruck ? 10 : v.isGoldSupercar ? 12 : 20;
      this.hitMarker = 'kill';
      this.hitMarkerTimer = 0.24;
      this.grantXp(v.isCashTruck ? 180 : v.policeTier >= 2 ? 110 : 60);
      if (v.isCashTruck && !v.cashTruckLooted) {
        this.breachCashTruck(v);
      } else {
        this.spawnPickup('cash', v.x + 1.4, v.z + 0.8, Math.round(20 + Math.random() * 12), true);
        this.spawnPickup('cash', v.x - 1.2, v.z - 0.9, Math.round(20 + Math.random() * 12), true);
      }
      this.spawnPickup('armor', v.x + 0.5, v.z - 1.4, 35, true);
      this.triggerExplosion(v.x, v.y + 0.8, v.z, 10, 120);
      if (v === this.currentVehicle) {
        this.handleHijackOrExit();
        this.damagePlayer(35);
      }
    }
  }

  private smashProp(prop: DestructiblePropEntity, dirX: number, dirZ: number, impactSpeed: number): void {
    if (prop.smashed) return;
    prop.smashed = true;
    prop.respawnTimer = 35;
    const mag = Math.max(0.01, Math.hypot(dirX, dirZ));
    const nx = dirX / mag;
    const nz = dirZ / mag;
    const launch = Math.min(22, Math.max(7, impactSpeed * 0.72));
    prop.vx = nx * launch + (Math.random() - 0.5) * 3;
    prop.vy = prop.kind === 'cone' ? 7 + Math.random() * 4 : 5.5 + Math.random() * 3.5;
    prop.vz = nz * launch + (Math.random() - 0.5) * 3;
    prop.rotVx = (Math.random() - 0.5) * 11;
    prop.rotVz = (Math.random() - 0.5) * 11;

    if (prop.kind === 'hydrant') {
      prop.waterSprayTimer = 2.6;
      prop.waterCooldown = 0;
    }

    this.sound.playPropSmash();
    this.carriedCash += 10;
    this.totalCashEarned += 10;
    this.grantXp(5);
    this.spawnPopup(prop.x, prop.y + 1.4, prop.z, '+$10 Chaos', '#38bdf8');
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, maxDmg: number): void {
    this.sound.playExplosion();
    this.triggerDirectionalShake(0.95, (Math.random() - 0.5) * 1.4, 1.0);
    this.addWantedHeat(90);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 }),
    );
    sphere.position.set(x, y, z);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.3, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.22, z);

    this.scene.add(sphere, ring);
    this.explosions.push({ sphere, ring, life: 0.48, maxLife: 0.48 });
    this.spawnSparks(x, y + 0.4, z, 0xfb923c, 16);

    for (const r of this.rivals) {
      if (!r.alive) continue;
      const dist = Math.hypot(r.x - x, r.z - z);
      if (dist < radius) {
        this.damageRival(r, maxDmg * (1 - dist / radius));
      }
    }

    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dist = Math.hypot(v.x - x, v.z - z);
      if (dist < radius && dist > 0.1) {
        const falloff = 1 - dist / radius;
        v.vy = Math.max(v.vy, 7.5 * falloff);
        this.damageVehicle(v, maxDmg * 0.85 * falloff);
      }
    }

    for (const prop of this.destructibleProps) {
      if (prop.smashed) continue;
      const dx = prop.x - x;
      const dz = prop.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius) {
        this.smashProp(prop, dx, dz, 18);
      }
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const pDist = Math.hypot(px - x, pz - z);
    if (pDist < radius * 0.65) {
      this.damagePlayer(Math.round(32 * (1 - pDist / (radius * 0.65))));
    }
  }

  private damagePlayer(dmg: number): void {
    if (this.isWasted || !this.gameStarted || dmg <= 0) return;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg);
      this.armor -= absorbed;
      dmg -= absorbed;
    }
    this.health = Math.max(0, this.health - dmg);
    if (this.health <= 0) {
      const deathX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      const deathZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

      this.isWasted = true;
      this.wastedTimer = 2.8;
      // 70% Unbanked Carried Cash Penalty; Banked Safehouse Cash stays 100% safe!
      const penalty = Math.floor(this.carriedCash * 0.7);
      this.carriedCash = Math.max(0, this.carriedCash - penalty);
      this.wastedPenalty = penalty;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.safehouseHoldTimer = 0;
      this.nitroActive = false;

      if (this.currentVehicle) {
        this.handleHijackOrExit();
      }

      // Remove old death bag if present and spawn a 45s Death Loot Bag with half the lost cash
      if (this.activeDeathBag) {
        this.scene.remove(this.activeDeathBag.mesh);
        const oldIdx = this.pickups.indexOf(this.activeDeathBag);
        if (oldIdx >= 0) this.pickups.splice(oldIdx, 1);
        this.activeDeathBag = null;
      }
      const bagAmount = Math.floor(penalty * 0.5);
      if (bagAmount > 0) {
        this.activeDeathBag = this.spawnPickup('death_bag', deathX, deathZ, bagAmount, true, 45);
      }

      this.saveProgress();
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ mesh: line, life: 0.08 });
  }

  private spawnRailgunBeam(start: THREE.Vector3, end: THREE.Vector3): void {
    const dist = start.distanceTo(end);
    const geo = new THREE.CylinderGeometry(0.11, 0.11, dist, 8);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.95 });
    const beam = new THREE.Mesh(geo, mat);
    beam.position.copy(start).lerp(end, 0.5);
    beam.lookAt(end);
    this.scene.add(beam);
    this.tracers.push({ mesh: beam, life: 0.22 });
  }

  private spawnSparks(x: number, y: number, z: number, color: number, count: number, isSmoke = false): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: isSmoke,
      opacity: isSmoke ? 0.5 : 1,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(isSmoke ? this.smokeGeo : this.sparkGeo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vx: (Math.random() - 0.5) * (isSmoke ? 2.5 : 14),
        vy: (isSmoke ? 1.5 : 3) + Math.random() * (isSmoke ? 2.5 : 9),
        vz: (Math.random() - 0.5) * (isSmoke ? 2.5 : 14),
        life: isSmoke ? 0.45 : 0.35 + Math.random() * 0.25,
        isSmoke,
      });
    }
  }

  private rayIntersectsSphere(
    ro: THREE.Vector3,
    rd: THREE.Vector3,
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    maxDist: number,
  ): number | null {
    const ocx = ro.x - cx;
    const ocy = ro.y - cy;
    const ocz = ro.z - cz;
    const b = ocx * rd.x + ocy * rd.y + ocz * rd.z;
    const c = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    if (t > 0.2 && t < maxDist) return t;
    return null;
  }

  private rayIntersectsAABB(ro: THREE.Vector3, rd: THREE.Vector3, box: AABB, maxDist: number): number | null {
    let tmin = 0;
    let tmax = maxDist;

    const invX = rd.x !== 0 ? 1 / rd.x : 1e9;
    let t1 = (box.minX - ro.x) * invX;
    let t2 = (box.maxX - ro.x) * invX;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;

    const invY = rd.y !== 0 ? 1 / rd.y : 1e9;
    t1 = (0 - ro.y) * invY;
    t2 = (box.maxY - ro.y) * invY;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;

    const invZ = rd.z !== 0 ? 1 / rd.z : 1e9;
    t1 = (box.minZ - ro.z) * invZ;
    t2 = (box.maxZ - ro.z) * invZ;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;

    return tmin > 0 ? tmin : null;
  }

  private resolveCircleBuildingCollision(x: number, z: number, radius: number): { x: number; z: number; collided: boolean } {
    let nx = THREE.MathUtils.clamp(x, -CITY_HALF_EXTENT + 2, CITY_HALF_EXTENT - 2);
    let nz = THREE.MathUtils.clamp(z, -CITY_HALF_EXTENT + 2, CITY_HALF_EXTENT - 2);
    let collided = nx !== x || nz !== z;

    for (const b of this.city.colliders) {
      const closestX = THREE.MathUtils.clamp(nx, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(nz, b.minZ, b.maxZ);
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          const left = Math.abs(nx - b.minX);
          const right = Math.abs(b.maxX - nx);
          const top = Math.abs(nz - b.minZ);
          const bottom = Math.abs(b.maxZ - nz);
          const m = Math.min(left, right, top, bottom);
          if (m === left) nx = b.minX - radius;
          else if (m === right) nx = b.maxX + radius;
          else if (m === top) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }

    // Collide with active 5-star roadblocks
    for (const rb of this.roadblocks) {
      if (!rb.active) continue;
      const dist = Math.hypot(nx - rb.x, nz - rb.z);
      if (dist < radius + 2.2) {
        collided = true;
        const push = radius + 2.2 - dist;
        if (dist > 0.01) {
          nx += ((nx - rb.x) / dist) * push;
          nz += ((nz - rb.z) / dist) * push;
        }
      }
    }

    return { x: nx, z: nz, collided };
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = this.paused ? 0 : Math.min(rawDt, 0.05);
    if (!this.paused) {
      this.elapsed += dt;
      this.stepSimulation(dt);
    } else {
      this.sound.updateVehicleAndSiren(false, 0, 0, this.elapsed);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.gameStarted && (this.isFiring || this.touchFiring) && this.fireCooldown <= 0) {
      this.tryFireWeapon();
    }
    if (this.muzzleFlashLight.intensity > 0) {
      this.muzzleFlashLight.intensity = Math.max(0, this.muzzleFlashLight.intensity - dt * 55);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.comboCount = 0;
      }
    }
    if (this.activePowerUp) {
      this.activePowerUp.remaining -= dt;
      if (this.activePowerUp.remaining <= 0) {
        this.activePowerUp = null;
      }
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) {
        this.hitMarker = 'none';
      }
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.wy += dt * 1.35;
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) this.missionBanner = null;
    }

    if (!this.gameStarted) {
      this.updateVehiclesAI(dt);
      this.updatePickups(dt);
      this.updateCamera(dt);
      this.sound.updateVehicleAndSiren(false, 0, 0, this.elapsed);
      return;
    }

    if (this.isWasted) {
      this.wastedTimer -= dt;
      if (this.wastedTimer <= 0) {
        this.isWasted = false;
        this.wastedPenalty = 0;
        this.health = this.maxHealth;
        this.armor = Math.min(this.maxArmor, 50);
        this.wantedHeat = 0;
        this.wantedStars = 0;
        this.currentWantedTime = 0;
        this.playerX = this.city.playerSpawn.x;
        this.playerZ = this.city.playerSpawn.z;
        this.playerY = this.city.getGroundHeight(this.playerX, this.playerZ);
        this.playerRig.group.visible = true;
        this.setupMission(this.activeMission, false);
      }
    } else if (this.currentVehicle) {
      this.updatePlayerVehicle(dt);
    } else {
      this.updatePlayerOnFoot(dt);
    }
    this.touchJumpQueued = false;

    this.updateVehiclesAI(dt);
    this.updateRivals(dt);
    this.updatePickups(dt);
    this.updateDestructibleProps(dt);
    this.updateCashTruckEvent(dt);
    this.updateProjectilesAndFx(dt);
    this.updateWantedAndMissions(dt);
    this.updateCamera(dt);

    const vSpeedRatio = this.currentVehicle ? Math.min(1, Math.abs(this.currentVehicle.speed) / 36) : 0;
    this.sound.updateVehicleAndSiren(!!this.currentVehicle, vSpeedRatio, this.wantedStars, this.elapsed);

    this.saveTimer += dt;
    if (this.saveTimer >= 5) {
      this.saveTimer = 0;
      this.saveProgress();
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayerOnFoot(dt: number): void {
    if (this.keys.has('ArrowLeft')) this.camYaw += 2.2 * dt;
    if (this.keys.has('ArrowRight')) this.camYaw -= 2.2 * dt;

    let moveForward = -this.touchMoveY; // up on thumbstick = negative Y
    let moveRight = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD')) moveRight += 1;
    if (this.keys.has('KeyA')) moveRight -= 1;

    const infSprint = this.activePowerUp?.kind === 'inf_sprint';
    const sprinting = infSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const speedMult = (this.hasSprintBoots ? 1.3 : 1.0) * (infSprint ? 1.18 : 1.0);
    const moveSpeed = (sprinting ? 12.2 : 6.8) * speedMult;

    this.camera.getWorldDirection(_v1);
    _v1.y = 0;
    if (_v1.lengthSq() < 0.0001) _v1.set(0, 0, -1);
    _v1.normalize();
    _v2.set(-_v1.z, 0, _v1.x);

    _v3.set(0, 0, 0).addScaledVector(_v1, moveForward).addScaledVector(_v2, moveRight);
    const lenSq = _v3.lengthSq();
    const moving = lenSq > 0.01;
    if (moving) {
      if (lenSq > 1) _v3.normalize();
      this.playerX += _v3.x * moveSpeed * dt;
      this.playerZ += _v3.z * moveSpeed * dt;

      const targetAngle = Math.atan2(_v3.x, _v3.z);
      let diff = targetAngle - this.playerHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerHeading += diff * Math.min(1, 14 * dt);
    }

    const col = this.resolveCircleBuildingCollision(this.playerX, this.playerZ, 0.55);
    this.playerX = col.x;
    this.playerZ = col.z;

    if ((this.keys.has('Space') || this.touchJumpQueued) && this.playerGrounded) {
      this.playerVy = 7.4;
      this.playerGrounded = false;
    }
    this.playerVy -= 20 * dt;
    this.playerY += this.playerVy * dt;
    const floorY = this.city.getGroundHeight(this.playerX, this.playerZ);
    if (this.playerY <= floorY) {
      this.playerY = floorY;
      this.playerVy = 0;
      this.playerGrounded = true;
    }

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerHeading;
    this.playerRig.animateWalk(
      moving ? (sprinting ? 1.25 : 0.8) : 0,
      this.elapsed,
      this.camPitch,
      this.playerGrounded,
      dt,
    );

    let closest: VehicleEntity | null = null;
    let bestDist = 4.6;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        closest = v;
      }
    }
    this.nearbyVehicle = closest;
  }

  private updatePlayerVehicle(dt: number): void {
    const v = this.currentVehicle!;
    this.nearbyVehicle = null;

    let throttle = -this.touchMoveY;
    let steerInput = -this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
    throttle = THREE.MathUtils.clamp(throttle, -1, 1);
    steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);

    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const handbrake = this.keys.has('Space') || this.touchJumpQueued;

    const wantsNitro = boost && Math.abs(throttle) > 0.05 && this.nitro > 2;
    if (wantsNitro) {
      this.nitroActive = true;
      this.nitro = Math.max(0, this.nitro - 28 * dt);
      if (Math.random() < 0.45) {
        const bx = v.x - Math.sin(v.heading) * 2.1;
        const bz = v.z - Math.cos(v.heading) * 2.1;
        this.spawnSparks(bx, v.y + 0.36, bz, 0x38bdf8, 1);
      }
    } else {
      this.nitroActive = false;
      const rechargeRate = this.hasNitroTurbo ? 22 : 14;
      this.nitro = Math.min(100, this.nitro + rechargeRate * dt);
    }

    const maxFwd = v.isGoldSupercar ? 45 : v.isCashTruck ? 28 : v.policeTier >= 2 ? 38 : 32;
    const nitroAccelMult = this.nitroActive ? (this.hasNitroTurbo ? 1.68 : 1.38) : 1;
    const nitroTopMult = this.nitroActive ? (this.hasNitroTurbo ? 1.35 : 1.18) : 1;
    const accel = (v.isGoldSupercar ? 30 : 21) * nitroAccelMult;

    if (throttle > 0.08) {
      v.speed += accel * throttle * dt;
    } else if (throttle < -0.08) {
      v.speed += accel * 0.9 * throttle * dt;
    } else {
      v.speed *= Math.exp(-2.2 * dt);
    }

    if (handbrake) {
      v.speed *= Math.exp(-4.5 * dt);
      if (Math.abs(v.speed) > 10 && Math.abs(steerInput) > 0.35) {
        this.driftXpAccum += dt * 18;
        if (this.driftXpAccum >= 12) {
          const burst = Math.floor(this.driftXpAccum);
          this.driftXpAccum -= burst;
          this.grantXp(burst);
        }
      }
    }

    const capMax = maxFwd * nitroTopMult;
    v.speed = THREE.MathUtils.clamp(v.speed, -14, capMax);

    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerInput * 0.55, 10, dt);
    const turnAuthority = Math.min(1, Math.abs(v.speed) / 4.5);
    const dirSign = v.speed >= -0.2 ? 1 : -1;
    const turnRate = (handbrake ? 3.2 : 2.35) * turnAuthority * dirSign;
    v.heading += steerInput * turnRate * dt;

    if (!this.isDraggingMouse && !this.pointerLocked) {
      const targetYaw = v.heading + Math.PI;
      let yawDiff = targetYaw - this.camYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.camYaw += yawDiff * Math.min(1, 2.8 * dt);
    }

    const prevY = v.y;
    v.x += Math.sin(v.heading) * v.speed * dt;
    v.z += Math.cos(v.heading) * v.speed * dt;

    const col = this.resolveCircleBuildingCollision(v.x, v.z, 1.85);
    if (col.collided) {
      v.x = col.x;
      v.z = col.z;
      if (Math.abs(v.speed) > 10) {
        this.damageVehicle(v, Math.abs(v.speed) * 0.65);
        this.spawnSparks(v.x, v.y + 0.7, v.z, 0xfacc15, 4);
      }
      v.speed *= -0.3;
    }

    const groundY = this.city.getGroundHeight(v.x, v.z);
    const slopeVel = (groundY - prevY) / Math.max(dt, 0.001);
    if (v.y <= groundY + 0.05 && slopeVel > 2.5 && v.speed > 12) {
      v.vy = Math.max(v.vy, Math.min(13, slopeVel * 0.85));
    }
    v.vy -= 22 * dt;
    v.y += v.vy * dt;
    if (v.y <= groundY) {
      v.y = groundY;
      v.vy = 0;
    }

    if (Math.abs(v.speed) > 7) {
      for (const r of this.rivals) {
        if (!r.alive) continue;
        if (Math.hypot(r.x - v.x, r.z - v.z) < 2.2) {
          this.damageRival(r, 120);
          this.spawnSparks(r.x, r.y + 0.8, r.z, 0xf43f5e, 6);
        }
      }
    }

    // Smash sidewalk destructible props when driving through them
    if (Math.abs(v.speed) > 3.2) {
      const fwdX = Math.sin(v.heading) * v.speed;
      const fwdZ = Math.cos(v.heading) * v.speed;
      for (const prop of this.destructibleProps) {
        if (prop.smashed) continue;
        if (Math.hypot(prop.x - v.x, prop.z - v.z) < 2.25) {
          this.smashProp(prop, fwdX + (prop.x - v.x) * 3, fwdZ + (prop.z - v.z) * 3, Math.abs(v.speed));
        }
      }
    }

    for (const other of this.vehicles) {
      if (other === v) continue;
      const dx = v.x - other.x;
      const dz = v.z - other.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.1 && dist > 0.01) {
        const push = (3.1 - dist) * 0.5;
        const nx = dx / dist;
        const nz = dz / dist;
        v.x += nx * push;
        v.z += nz * push;
        other.x -= nx * push;
        other.z -= nz * push;
        if (Math.abs(v.speed) > 9) {
          other.speed += v.speed * 0.4;
          v.speed *= 0.65;
          this.damageVehicle(other, 22);
          this.addWantedHeat(20);
        }
      }
    }

    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerHeading = v.heading;

    this.applyVehicleRigTransforms(v, dt);
  }

  private updateVehiclesAI(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    // Max active police tier based on Wanted Stars:
    // 1-2 stars: tier 1 (patrol)
    // 3-4 stars: tier 1 + tier 2 (SWAT interceptors)
    // 5 stars: tier 1 + tier 2 + tier 3 (Armored Enforcer APCs)
    const maxChasingTier = this.wantedStars >= 5 ? 3 : this.wantedStars >= 3 ? 2 : this.wantedStars >= 1 ? 1 : 0;

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v === this.currentVehicle) continue;

      if (v.destroyed) {
        v.respawnTimer -= dt;
        if (v.isCashTruck) {
          if (v.respawnTimer <= 0) {
            this.scene.remove(v.rig.group);
            this.vehicles.splice(i, 1);
          }
          continue;
        }
        if (v.respawnTimer <= 0 && Math.hypot(v.x - px, v.z - pz) > 45) {
          const resetHex = v.isGoldSupercar ? 0xf5b82e : v.policeTier === 3 ? 0x1e293b : v.policeTier >= 1 ? 0x0f172a : 0x38bdf8;
          v.destroyed = false;
          v.health = v.maxHealth;
          if (v.isGoldSupercar) {
            v.x = this.city.supercarSpawn.x;
            v.z = this.city.supercarSpawn.z;
            v.heading = this.city.supercarSpawn.heading;
          }
          v.y = this.city.getGroundHeight(v.x, v.z);
          v.speed = 0;
          (v.rig.bodyMesh.material as THREE.MeshPhysicalMaterial).color.setHex(resetHex);
        }
        continue;
      }

      if (v.policeTier > 0 && v.policeTier <= maxChasingTier && v.hasDriver) {
        const dx = px - v.x;
        const dz = pz - v.z;
        const dist = Math.hypot(dx, dz);
        const targetHeading = Math.atan2(dx, dz);
        let diff = targetHeading - v.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        v.steerAngle = THREE.MathUtils.clamp(diff, -0.5, 0.5);
        v.heading += THREE.MathUtils.clamp(diff, -2.4 * dt, 2.4 * dt);

        const baseChaseSpd = v.policeTier === 2 ? 27 : v.policeTier === 3 ? 22 : 20;
        const targetSpd = dist > 9 ? baseChaseSpd + this.wantedStars * 1.8 : 9;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 4, dt);

        v.x += Math.sin(v.heading) * v.speed * dt;
        v.z += Math.cos(v.heading) * v.speed * dt;
        const col = this.resolveCircleBuildingCollision(v.x, v.z, 1.85);
        if (col.collided) {
          v.x = col.x;
          v.z = col.z;
          v.heading += Math.PI * 0.35;
          v.speed *= 0.4;
        }

        if (!this.currentVehicle && dist < 2.8 && !this.isWasted) {
          this.damagePlayer((18 + v.policeTier * 6) * dt);
        }

        if (this.wantedStars >= 2 && dist < 26 && !this.isWasted) {
          v.fireCooldown -= dt;
          if (v.fireCooldown <= 0) {
            v.fireCooldown = v.policeTier >= 2 ? 0.65 : 0.95;
            _rayOrigin.set(v.x, v.y + 1.2, v.z);
            _rayDir.set(dx / Math.max(dist, 0.1), 0, dz / Math.max(dist, 0.1)).normalize();
            const endPt = _rayOrigin.clone().addScaledVector(_rayDir, Math.min(dist + 2, 28));
            this.spawnTracer(_rayOrigin.clone(), endPt, 0x38bdf8);
            if (Math.random() < 0.5) {
              const dmg = v.policeTier >= 3 ? 14 : v.policeTier === 2 ? 11 : 8;
              if (this.currentVehicle) this.damageVehicle(this.currentVehicle, dmg);
              else this.damagePlayer(dmg);
            }
          }
        }
      } else if (v.hasDriver) {
        const distToPlayer = Math.hypot(v.x - px, v.z - pz);
        const targetSpd = v.isCashTruck ? v.aiSpeedTarget : distToPlayer < 8 ? 0 : v.aiSpeedTarget;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 5, dt);

        v.x += Math.sin(v.heading) * v.speed * dt;
        v.z += Math.cos(v.heading) * v.speed * dt;

        const limit = 2 * CELL_PITCH + 10;
        if (v.x > limit) v.x = -limit;
        if (v.x < -limit) v.x = limit;
        if (v.z > limit) v.z = -limit;
        if (v.z < -limit) v.z = limit;

        if (Math.random() < 0.008) {
          const nearGridX = Math.round(v.x / CELL_PITCH) * CELL_PITCH;
          const nearGridZ = Math.round(v.z / CELL_PITCH) * CELL_PITCH;
          if (Math.abs(v.x - nearGridX) < 3.5 && Math.abs(v.z - nearGridZ) < 3.5) {
            v.heading += Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
          }
        }
      } else {
        v.speed *= Math.exp(-3.5 * dt);
        v.x += Math.sin(v.heading) * v.speed * dt;
        v.z += Math.cos(v.heading) * v.speed * dt;
      }

      const floorY = this.city.getGroundHeight(v.x, v.z);
      v.vy -= 22 * dt;
      v.y += v.vy * dt;
      if (v.y <= floorY) {
        v.y = floorY;
        v.vy = 0;
      }

      this.applyVehicleRigTransforms(v, dt);
    }
  }

  private applyVehicleRigTransforms(v: VehicleEntity, dt: number): void {
    v.rig.group.position.set(v.x, v.y, v.z);
    v.rig.group.rotation.y = v.heading;

    const wheelRot = v.speed * dt * 2.5;
    for (const w of v.rig.wheels) {
      w.rotation.x += wheelRot;
    }
    for (const fp of v.rig.frontWheelPivots) {
      fp.rotation.y = v.steerAngle;
    }

    if (v.doorOpenTimer > 0) {
      v.doorOpenTimer = Math.max(0, v.doorOpenTimer - dt);
      const openFactor = Math.sin((v.doorOpenTimer / 0.75) * Math.PI);
      v.rig.driverDoorPivot.rotation.y = -openFactor * 1.15;
    } else {
      v.rig.driverDoorPivot.rotation.y = 0;
    }

    const showNitro = v === this.currentVehicle && this.nitroActive && !v.destroyed;
    for (const flame of v.rig.nitroFlames) {
      flame.visible = showNitro;
      if (showNitro) {
        const pulse = 0.85 + Math.random() * 0.45;
        flame.scale.set(1, pulse, 1);
      }
    }
    v.rig.customUnderglow.visible = this.hasNeonUnderglow && v === this.currentVehicle && !v.destroyed;

    if ((v.policeTier > 0 || v.isCashTruck) && v.rig.policeRedBeacon && v.rig.policeBlueBeacon && v.rig.policeLight) {
      const sirenActive = (v.isCashTruck || this.wantedStars > 0) && !v.destroyed;
      const phase = Math.floor(this.elapsed * 9) % 2 === 0;
      const redMat = v.rig.policeRedBeacon.material as THREE.MeshStandardMaterial;
      const blueMat = v.rig.policeBlueBeacon.material as THREE.MeshStandardMaterial;
      if (sirenActive) {
        redMat.emissiveIntensity = phase ? 3.5 : 0.2;
        blueMat.emissiveIntensity = phase ? 0.2 : 3.5;
        v.rig.policeLight.color.setHex(v.isCashTruck ? 0xfacc15 : phase ? 0xff1e42 : 0x0ea5e9);
        v.rig.policeLight.intensity = 2.5;
      } else {
        redMat.emissiveIntensity = 0.25;
        blueMat.emissiveIntensity = 0.25;
        v.rig.policeLight.intensity = 0;
      }
    }
  }

  private updateRivals(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    for (const r of this.rivals) {
      if (!r.alive) {
        if (r.isTransient) continue;
        r.respawnTimer -= dt;
        if (r.respawnTimer <= 0) {
          r.alive = true;
          r.health = r.maxHealth;
          r.x = r.patrolCenterX;
          r.z = r.patrolCenterZ;
          r.y = this.city.getGroundHeight(r.x, r.z);
          r.rig.group.visible = true;
        }
        continue;
      }

      const dx = px - r.x;
      const dz = pz - r.z;
      const dist = Math.hypot(dx, dz);
      const engageRange = r.alerted
        ? 46
        : r.variant === 'boss' || r.variant === 'swat'
          ? 42
          : r.isMissionTarget
            ? 34
            : 24;
      const engaged = dist < engageRange && !this.isWasted;

      if (engaged) {
        r.heading = Math.atan2(dx, dz);
        const moveSpd = r.variant === 'boss' ? 4.8 : r.variant === 'swat' ? 5.6 : 4.2;
        const dirX = dx / Math.max(dist, 0.01);
        const dirZ = dz / Math.max(dist, 0.01);
        const strafeDir = Math.sin(this.elapsed * 1.4 + r.id) * r.strafeSign;
        const perpX = -dirZ * strafeDir;
        const perpZ = dirX * strafeDir;

        let walkSpdRatio = 0.35;
        if (dist > 13) {
          r.x += (dirX * 0.85 + perpX * 0.45) * moveSpd * dt;
          r.z += (dirZ * 0.85 + perpZ * 0.45) * moveSpd * dt;
          walkSpdRatio = 0.95;
        } else if (dist < 6) {
          r.x += (-dirX * 0.6 + perpX * 0.75) * moveSpd * dt;
          r.z += (-dirZ * 0.6 + perpZ * 0.75) * moveSpd * dt;
          walkSpdRatio = 0.75;
        } else {
          r.x += perpX * moveSpd * 0.8 * dt;
          r.z += perpZ * moveSpd * 0.8 * dt;
          walkSpdRatio = 0.65;
        }

        r.fireCooldown -= dt;
        if (r.fireCooldown <= 0) {
          r.fireCooldown =
            r.variant === 'boss'
              ? 0.38
              : r.variant === 'swat'
                ? 0.48
                : r.isMissionTarget
                  ? 0.62
                  : 0.78 + Math.random() * 0.35;
          r.rig.triggerRecoil();
          _rayOrigin.set(r.x, r.y + 1.35, r.z);
          _rayDir
            .set(dirX + (Math.random() - 0.5) * 0.06, 0, dirZ + (Math.random() - 0.5) * 0.06)
            .normalize();
          const endPt = _rayOrigin.clone().addScaledVector(_rayDir, Math.min(dist + 2, 36));
          this.spawnTracer(_rayOrigin.clone(), endPt, r.variant === 'boss' ? 0xfacc15 : 0xf43f5e);
          if (Math.random() < 0.62 && dist < 34) {
            const dmg = r.variant === 'boss' ? 22 : r.variant === 'swat' ? 16 : 12;
            if (this.currentVehicle) this.damageVehicle(this.currentVehicle, dmg * 0.85);
            else this.damagePlayer(dmg);
          }
        }
        r.rig.animateWalk(walkSpdRatio, this.elapsed, 0, true, dt);
      } else {
        r.patrolAngle += dt * 0.65;
        const tx = r.patrolCenterX + Math.cos(r.patrolAngle) * 4.5;
        const tz = r.patrolCenterZ + Math.sin(r.patrolAngle) * 4.5;
        const mx = tx - r.x;
        const mz = tz - r.z;
        const mLen = Math.hypot(mx, mz);
        if (mLen > 0.1) {
          r.x += (mx / mLen) * 2.2 * dt;
          r.z += (mz / mLen) * 2.2 * dt;
          r.heading = Math.atan2(mx, mz);
        }
        r.rig.animateWalk(0.5, this.elapsed, 0, true, dt);
      }

      const col = this.resolveCircleBuildingCollision(r.x, r.z, 0.5);
      r.x = col.x;
      r.z = col.z;
      r.y = this.city.getGroundHeight(r.x, r.z);
      r.rig.group.position.set(r.x, r.y, r.z);
      r.rig.group.rotation.y = r.heading;
    }
  }

  private updateDestructibleProps(dt: number): void {
    for (const prop of this.destructibleProps) {
      if (prop.waterSprayTimer > 0) {
        prop.waterSprayTimer -= dt;
        prop.waterCooldown -= dt;
        if (prop.waterCooldown <= 0) {
          prop.waterCooldown = 0.055;
          this.spawnSparks(prop.homeX, 0.35, prop.homeZ, 0x38bdf8, 3);
        }
      }

      if (!prop.smashed) continue;

      prop.respawnTimer -= dt;
      if (prop.respawnTimer <= 0) {
        prop.smashed = false;
        prop.x = prop.homeX;
        prop.z = prop.homeZ;
        prop.y = this.city.getGroundHeight(prop.homeX, prop.homeZ);
        prop.vx = 0;
        prop.vy = 0;
        prop.vz = 0;
        prop.mesh.position.set(prop.x, prop.y, prop.z);
        prop.mesh.rotation.set(0, prop.homeRotY, 0);
        continue;
      }

      prop.vy -= 22 * dt;
      prop.x += prop.vx * dt;
      prop.y += prop.vy * dt;
      prop.z += prop.vz * dt;
      prop.mesh.rotation.x += prop.rotVx * dt;
      prop.mesh.rotation.z += prop.rotVz * dt;

      const floorY = this.city.getGroundHeight(prop.x, prop.z);
      if (prop.y <= floorY + 0.1) {
        prop.y = floorY + 0.1;
        prop.vy = Math.abs(prop.vy) > 2.5 ? -prop.vy * 0.32 : 0;
        prop.vx *= 0.82;
        prop.vz *= 0.82;
        prop.rotVx *= 0.78;
        prop.rotVz *= 0.78;
      }
      prop.mesh.position.set(prop.x, prop.y, prop.z);
    }
  }

  private updateCashTruckEvent(dt: number): void {
    const existingTruck = this.vehicles.find((v) => v.isCashTruck && !v.destroyed);
    if (existingTruck) return;

    this.cashTruckSpawnTimer -= dt;
    if (this.cashTruckSpawnTimer <= 0) {
      this.cashTruckSpawnTimer = 150;
      const roads = this.city.roadCenters;
      const roadCoord = roads[Math.floor(Math.random() * roads.length)];
      const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const laneOffset = dir === 1 ? 3.8 : -3.8;
      const x = axis === 'x' ? -90 * dir : roadCoord + laneOffset;
      const z = axis === 'z' ? -90 * dir : roadCoord + laneOffset;
      const heading = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);
      const truck = this.spawnVehicle(
        x,
        z,
        heading,
        'cash_truck',
        0xf59e0b,
        'Armored Cash Truck',
        0,
        false,
        true,
      );
      truck.isCashTruck = true;
      truck.cashTruckLooted = false;
      truck.maxHealth = 460;
      truck.health = 460;
      truck.aiAxis = axis;
      truck.aiDir = dir;
      truck.aiLaneOffset = laneOffset;
      truck.aiSpeedTarget = 14;
      this.sound.playTruckAlert();
      this.triggerBanner('ARMORED CASH TRUCK SPOTTED · $1,200 CARGO!');
    }
  }

  private updatePickups(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const magnetRadius = this.activePowerUp?.kind === 'magnet_aura' ? 20 : 8.5;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.ttl !== undefined && p.active) {
        p.ttl -= dt;
        if (p.ttl <= 0) {
          p.active = false;
          if (p === this.activeDeathBag) this.activeDeathBag = null;
          this.scene.remove(p.mesh);
          this.pickups.splice(i, 1);
          continue;
        }
      }
      if (!p.active) {
        if (p.isDrop) {
          if (p === this.activeDeathBag) this.activeDeathBag = null;
          this.scene.remove(p.mesh);
          this.pickups.splice(i, 1);
          continue;
        }
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.mesh.visible = true;
        }
        continue;
      }

      const floatItem = p.mesh.getObjectByName('floatItem');
      if (floatItem) {
        floatItem.rotation.y += dt * 2.1;
        floatItem.position.y = 0.85 + Math.sin(this.elapsed * 3.2 + p.id) * 0.15;
      }

      if (!this.gameStarted) continue;

      const dx = px - p.x;
      const dz = pz - p.z;
      const dist = Math.hypot(dx, dz);

      // Magnetic pull toward player for Cash, Armor, Death Bag, and Ammo drops
      const isMagnetic = p.kind === 'cash' || p.kind === 'armor' || p.kind === 'death_bag' || (p.kind === 'ammo' && p.isDrop);
      if (isMagnetic && dist < magnetRadius && dist > 0.2 && !this.isWasted) {
        const pullSpeed = 15 + (magnetRadius - dist) * 1.4;
        const step = Math.min(dist, pullSpeed * dt);
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
        p.mesh.position.set(p.x, this.city.getGroundHeight(p.x, p.z), p.z);
      }

      const collectRadius = this.currentVehicle ? 2.8 : 1.85;
      if (Math.hypot(p.x - px, p.z - pz) < collectRadius && !this.isWasted) {
        let picked = true;
        if (p.kind === 'cash') {
          const earned = this.grantCarriedCash(p.amount, true);
          this.grantXp(12);
          const heatNote = this.wantedStars > 0 ? ` (+${Math.min(50, this.wantedStars * 10)}% HEAT)` : '';
          this.spawnPopup(p.x, this.city.getGroundHeight(p.x, p.z) + 1.8, p.z, `+$${earned}${heatNote}`, '#34d399');
          this.sound.playPickup(false);
        } else if (p.kind === 'death_bag') {
          this.carriedCash += p.amount;
          this.totalCashEarned += p.amount;
          this.activeDeathBag = null;
          this.sound.playPickup(true);
          this.spawnPopup(p.x, this.city.getGroundHeight(p.x, p.z) + 2.0, p.z, `+$${p.amount.toLocaleString()} RECOVERED`, '#f87171');
          this.triggerBanner(`DEATH LOOT RECOVERED · +$${p.amount.toLocaleString()}`);
          this.saveProgress();
        } else if (p.kind === 'ammo') {
          (Object.keys(WEAPONS) as WeaponId[]).forEach((wId) => {
            if (this.unlockedWeapons[wId] && !WEAPONS[wId].infiniteAmmo) {
              this.ammo[wId] = Math.min(WEAPONS[wId].maxAmmo, this.ammo[wId] + WEAPONS[wId].ammoPackAmount);
            }
          });
          this.spawnPopup(p.x, this.city.getGroundHeight(p.x, p.z) + 1.8, p.z, '+AMMO', '#fbbf24');
          this.sound.playPickup(false);
        } else if (p.kind === 'health') {
          if (this.health >= this.maxHealth) picked = false;
          else {
            this.health = Math.min(this.maxHealth, this.health + p.amount);
            this.spawnPopup(p.x, this.city.getGroundHeight(p.x, p.z) + 1.8, p.z, `+${p.amount} HP`, '#fb7185');
            this.sound.playPickup(false);
          }
        } else if (p.kind === 'armor') {
          if (this.armor >= this.maxArmor) picked = false;
          else {
            this.armor = Math.min(this.maxArmor, this.armor + p.amount);
            this.spawnPopup(p.x, this.city.getGroundHeight(p.x, p.z) + 1.8, p.z, `+${p.amount} ARMOR`, '#22d3ee');
            this.sound.playPickup(false);
          }
        } else if (p.kind === 'supply_crate') {
          const choices: { kind: PowerUpKind; label: string }[] = [
            { kind: 'fire_rate', label: '2X FIRE RATE' },
            { kind: 'inf_sprint', label: 'INFINITE SPRINT' },
            { kind: 'magnet_aura', label: 'MAGNET CASH AURA' },
          ];
          const chosen = choices[Math.floor(Math.random() * choices.length)];
          this.activePowerUp = {
            kind: chosen.kind,
            label: chosen.label,
            remaining: 15,
            duration: 15,
          };
          this.grantXp(35);
          this.sound.playPowerup();
          this.spawnPopup(p.x, this.city.getGroundHeight(p.x, p.z) + 2.1, p.z, `${chosen.label} (15s)`, '#22d3ee');
          this.triggerBanner(`SUPPLY CRATE · ${chosen.label} (15s)`);
        }

        if (picked) {
          p.active = false;
          p.mesh.visible = false;
          p.respawnTimer = p.kind === 'supply_crate' ? 30 : 22;
        }
      }
    }
  }

  private updateProjectilesAndFx(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);

      // Rocket smoke trail
      pr.smokeTimer += dt;
      if (pr.smokeTimer >= 0.025) {
        pr.smokeTimer = 0;
        this.spawnSparks(pr.x, pr.y, pr.z, 0x94a3b8, 1, true);
      }

      let detonated = pr.life <= 0 || pr.y <= 0.15;

      if (!detonated) {
        for (const b of this.city.colliders) {
          if (pr.x >= b.minX && pr.x <= b.maxX && pr.z >= b.minZ && pr.z <= b.maxZ && pr.y <= b.maxY) {
            detonated = true;
            break;
          }
        }
      }

      if (!detonated) {
        for (const v of this.vehicles) {
          if (v === this.currentVehicle || v.destroyed) continue;
          if (Math.hypot(v.x - pr.x, v.z - pr.z) < 2.3 && Math.abs(v.y + 0.8 - pr.y) < 1.5) {
            detonated = true;
            break;
          }
        }
      }
      if (!detonated) {
        for (const r of this.rivals) {
          if (!r.alive) continue;
          if (Math.hypot(r.x - pr.x, r.z - pr.z) < 1.2 && Math.abs(r.y + 1.0 - pr.y) < 1.5) {
            detonated = true;
            break;
          }
        }
      }

      if (detonated) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        this.triggerExplosion(pr.x, Math.max(0.5, pr.y), pr.z, WEAPONS.rocket.splashRadius, WEAPONS.rocket.damage);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        if ((t.mesh as THREE.Mesh).geometry) {
          (t.mesh as THREE.Mesh).geometry.dispose();
          ((t.mesh as THREE.Mesh).material as THREE.Material).dispose();
        }
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      const t = 1 - Math.max(0, ex.life) / ex.maxLife;
      ex.sphere.scale.setScalar(1 + t * 9.5);
      (ex.sphere.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      ex.ring.scale.setScalar(1 + t * 11);
      (ex.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8;
      if (ex.life <= 0) {
        this.scene.remove(ex.sphere, ex.ring);
        ex.sphere.geometry.dispose();
        ex.ring.geometry.dispose();
        (ex.sphere.material as THREE.Material).dispose();
        (ex.ring.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.isSmoke) {
        sp.mesh.scale.addScalar(dt * 2.2);
      } else {
        sp.vy -= 22 * dt;
      }
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      if (sp.life <= 0 || sp.mesh.position.y < 0) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }
  }

  private updateWantedAndMissions(dt: number): void {
    // Wanted Survival Timer & 5-Star Roadblocks
    if (this.wantedStars > 0 && !this.isWasted) {
      this.currentWantedTime += dt;
      if (this.currentWantedTime > this.highestWantedTime) {
        this.highestWantedTime = this.currentWantedTime;
      }

      this.timeSinceCrime += dt;
      if (this.timeSinceCrime > 13 && this.activeMission !== 'bank_heist') {
        this.wantedHeat = Math.max(0, this.wantedHeat - 28 * dt);
        this.wantedStars = this.wantedHeat <= 0 ? 0 : Math.min(5, Math.ceil(this.wantedHeat / 95));
        if (this.wantedStars === 0) {
          this.currentWantedTime = 0;
        }
      }
    } else {
      this.currentWantedTime = 0;
    }

    const roadblockActive = this.wantedStars >= 5;
    for (const rb of this.roadblocks) {
      if (rb.active !== roadblockActive) {
        rb.active = roadblockActive;
        rb.mesh.visible = roadblockActive;
      }
    }

    // Active Mission Logic
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    let targetX = this.city.crewZonePos.x;
    let targetZ = this.city.crewZonePos.z;

    if (this.activeMission === 'gang_elimination') {
      const remaining = this.rivals.filter((r) => r.isMissionTarget && r.alive);
      if (remaining.length === 0) {
        this.completeActiveMission(500, 'GANG ELIMINATED');
        return;
      }
      targetX = remaining[0].x;
      targetZ = remaining[0].z;
    } else if (this.activeMission === 'bank_heist') {
      targetX = this.city.bankVaultPos.x;
      targetZ = this.city.bankVaultPos.z;
      const inVault = Math.hypot(px - targetX, pz - targetZ) < 9.5 && !this.isWasted;

      if (inVault) {
        if (this.wantedStars < 3) this.addWantedHeat(240);
        this.heistTimer -= dt;

        // Spawn SWAT wave at 40s and Syndicate Armored Boss + 2 SWAT at 24s
        if (this.heistWaveSpawned === 0 && this.heistTimer <= 40) {
          this.heistWaveSpawned = 1;
          this.triggerBanner('SWAT BREACH INCOMING');
          this.spawnRival(targetX - 18, targetZ + 12, false, 'swat', true);
          this.spawnRival(targetX + 18, targetZ + 12, false, 'swat', true);
        } else if (this.heistWaveSpawned === 1 && this.heistTimer <= 24) {
          this.heistWaveSpawned = 2;
          this.triggerBanner('SYNDICATE ARMORED BOSS DEPLOYED');
          this.spawnRival(targetX, targetZ + 20, false, 'boss', true);
          this.spawnRival(targetX - 14, targetZ + 18, false, 'swat', true);
          this.spawnRival(targetX + 14, targetZ + 18, false, 'swat', true);
        }

        if (this.heistTimer <= 0) {
          this.completeActiveMission(1400, 'BANK VAULT CLEARED');
          return;
        }
      }
    } else if (this.activeMission === 'street_race') {
      const cp = this.city.raceCheckpoints[this.raceCheckpointIdx];
      targetX = cp.x;
      targetZ = cp.z;
      this.raceTimer -= dt;

      if (this.currentVehicle && Math.hypot(px - targetX, pz - targetZ) < 8.5) {
        this.sound.playPickup(false);
        this.raceCheckpointIdx++;
        if (this.raceCheckpointIdx >= this.city.raceCheckpoints.length) {
          this.completeActiveMission(900, 'MIDNIGHT RACE WON');
          return;
        }
      } else if (this.raceTimer <= 0) {
        this.triggerBanner('RACE EXPIRED · RESETTING CHECKPOINTS');
        this.raceCheckpointIdx = 0;
        this.raceTimer = 48;
      }
    }

    this.missionBeacon.visible = true;
    this.missionBeacon.position.set(targetX, 0, targetZ);
    this.missionBeacon.rotation.y += dt * 1.4;

    // Safehouse Vault Cash Banking (2s hold -> bank carried cash + 10% laundering bonus)
    const distSafe = Math.hypot(px - this.city.safehousePos.x, pz - this.city.safehousePos.z);
    this.inSafehouse = distSafe < 6.8 && !this.isWasted;
    if (this.inSafehouse && this.carriedCash > 0) {
      this.safehouseHoldTimer += dt;
      if (this.safehouseHoldTimer >= 2.0) {
        const bonus = Math.round(this.carriedCash * 0.1);
        const bankedTotal = this.carriedCash + bonus;
        this.bankedCash += bankedTotal;
        this.totalCashEarned += bonus;
        this.carriedCash = 0;
        this.safehouseHoldTimer = 0;
        this.sound.playBankVault();
        this.grantXp(30);
        this.spawnPopup(px, this.playerY + 2.5, pz, `+$${bankedTotal.toLocaleString()} BANKED (+10%)`, '#34d399');
        this.triggerBanner(`SAFEHOUSE BANKED · +$${bankedTotal.toLocaleString()} (+10%)`);
        this.saveProgress();
      }
    } else {
      this.safehouseHoldTimer = 0;
    }
  }

  private updateCamera(dt: number): void {
    if (!this.gameStarted) {
      const orbitAngle = this.elapsed * 0.14;
      const radius = 74;
      this.camera.position.set(
        12 + Math.cos(orbitAngle) * radius,
        30 + Math.sin(this.elapsed * 0.28) * 3.5,
        12 + Math.sin(orbitAngle) * radius,
      );
      this.camera.lookAt(12, 10, 12);
      return;
    }

    const inCar = !!this.currentVehicle;
    const tx = inCar ? this.currentVehicle!.x : this.playerX;
    const ty = inCar ? this.currentVehicle!.y + 1.2 : this.playerY + 1.45;
    const tz = inCar ? this.currentVehicle!.z : this.playerZ;

    this.camLookSmooth.x = THREE.MathUtils.damp(this.camLookSmooth.x, tx, 14, dt);
    this.camLookSmooth.y = THREE.MathUtils.damp(this.camLookSmooth.y, ty, 12, dt);
    this.camLookSmooth.z = THREE.MathUtils.damp(this.camLookSmooth.z, tz, 14, dt);

    const dist = inCar ? 8.8 : 5.4;
    const heightBoost = inCar ? 2.4 : 1.1;

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    _camGoal.set(
      this.camLookSmooth.x - Math.sin(this.camYaw) * dist * cosP,
      this.camLookSmooth.y + dist * sinP + heightBoost,
      this.camLookSmooth.z - Math.cos(this.camYaw) * dist * cosP,
    );
    _camGoal.y = Math.max(0.85, _camGoal.y);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 12, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 12, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 12, dt);

    if (this.camShake > 0) {
      this.camera.position.x += (this.shakeDirX * 0.35 + (Math.random() - 0.5) * 0.65) * this.camShake;
      this.camera.position.y += (this.shakeDirY * 0.35 + (Math.random() - 0.5) * 0.65) * this.camShake;
      this.camShake = Math.max(0, this.camShake - dt * 2.8);
    }

    _lookGoal.set(this.camLookSmooth.x, this.camLookSmooth.y + 0.3, this.camLookSmooth.z);
    this.camera.lookAt(_lookGoal);

    const nitroZoom = inCar && this.nitroActive ? (this.hasNitroTurbo ? 13 : 9) : 0;
    const targetFov = inCar
      ? 64 + Math.min(14, Math.abs(this.currentVehicle!.speed) * 0.34) + nitroZoom
      : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private getMissionSnapshot(): HudSnapshot['mission'] {
    if (this.activeMission === 'gang_elimination') {
      const rem = this.rivals.filter((r) => r.isMissionTarget && r.alive);
      const first = rem[0];
      return {
        id: 'gang_elimination',
        title: 'Gang Elimination',
        objective: 'Clear 8 marked Syndicate patrols in Neon Market',
        reward: 500,
        color: '#facc15',
        progressText: `${8 - rem.length} / 8 Eliminated`,
        targetX: first ? first.x : this.city.crewZonePos.x,
        targetZ: first ? first.z : this.city.crewZonePos.z,
        completedCount: this.completedMissions,
      };
    }
    if (this.activeMission === 'bank_heist') {
      const inVault = Math.hypot(this.playerX - this.city.bankVaultPos.x, this.playerZ - this.city.bankVaultPos.z) < 9.5;
      return {
        id: 'bank_heist',
        title: 'Armored Bank Heist',
        objective: inVault
          ? 'Hold Bank Vault against SWAT & Boss!'
          : 'Enter Cyan Bank Vault zone & hold for 45s',
        reward: 1400,
        color: '#22d3ee',
        progressText: inVault ? `${Math.max(0, Math.ceil(this.heistTimer))}s Hold` : 'Reach Vault',
        targetX: this.city.bankVaultPos.x,
        targetZ: this.city.bankVaultPos.z,
        completedCount: this.completedMissions,
      };
    }
    const cp = this.city.raceCheckpoints[this.raceCheckpointIdx] || this.city.raceCheckpoints[0];
    return {
      id: 'street_race',
      title: 'Midnight Street Race',
      objective: this.currentVehicle
        ? 'Drive through 8 neon Magenta checkpoints'
        : 'Hijack a vehicle & hit checkpoint 1',
      reward: 900,
      color: '#e879f9',
      progressText: `CP ${this.raceCheckpointIdx + 1}/8 · ${Math.max(0, Math.ceil(this.raceTimer))}s`,
      targetX: cp.x,
      targetZ: cp.z,
      completedCount: this.completedMissions,
    };
  }

  private emitHud(): void {
    const mission = this.getMissionSnapshot();
    const radarEntities: RadarEntity[] = [];
    let cashTruckActive = false;

    for (const v of this.vehicles) {
      if (v === this.currentVehicle || v.destroyed) continue;
      if (v.isCashTruck) {
        cashTruckActive = true;
        radarEntities.push({ x: v.x, z: v.z, type: 'cash_truck', heading: v.heading });
      } else if (v.isGoldSupercar) {
        radarEntities.push({ x: v.x, z: v.z, type: 'supercar', heading: v.heading });
      } else if (v.policeTier === 3) {
        radarEntities.push({ x: v.x, z: v.z, type: 'enforcer', heading: v.heading });
      } else if (v.policeTier === 2) {
        radarEntities.push({ x: v.x, z: v.z, type: 'swat', heading: v.heading });
      } else if (v.policeTier === 1) {
        radarEntities.push({ x: v.x, z: v.z, type: 'police', heading: v.heading });
      } else {
        radarEntities.push({ x: v.x, z: v.z, type: 'traffic', heading: v.heading });
      }
    }
    for (const rb of this.roadblocks) {
      if (rb.active) radarEntities.push({ x: rb.x, z: rb.z, type: 'roadblock' });
    }
    for (const r of this.rivals) {
      if (!r.alive) continue;
      radarEntities.push({
        x: r.x,
        z: r.z,
        type: r.variant === 'boss' ? 'boss' : 'rival',
      });
    }
    for (const p of this.pickups) {
      if (!p.active) continue;
      radarEntities.push({
        x: p.x,
        z: p.z,
        type: p.kind === 'death_bag' ? 'death_bag' : p.kind === 'supply_crate' ? 'supply_crate' : 'pickup',
      });
    }
    radarEntities.push({
      x: this.city.safehousePos.x,
      z: this.city.safehousePos.z,
      type: 'safehouse',
    });
    radarEntities.push({
      x: mission.targetX,
      z: mission.targetZ,
      type: 'mission',
      color: mission.color,
    });

    const projectedPopups: FloatingPopup[] = [];
    for (const p of this.popups) {
      _v1.set(p.wx, p.wy, p.wz).project(this.camera);
      if (_v1.z < 1) {
        const sx = (_v1.x * 0.5 + 0.5) * 100;
        const sy = (-_v1.y * 0.5 + 0.5) * 100;
        if (sx >= 4 && sx <= 96 && sy >= 4 && sy <= 96) {
          projectedPopups.push({
            id: p.id,
            x: sx,
            y: sy,
            text: p.text,
            color: p.color,
            alpha: Math.min(1, p.life / p.maxLife),
          });
        }
      }
    }

    const rankInfo = getRankFromXp(this.xp);
    const comboMult =
      this.comboCount >= 2 ? Math.min(2.5, 1 + Math.max(0, this.comboCount - 1) * 0.5) : 1;

    this.onHudUpdate({
      gameStarted: this.gameStarted,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      carriedCash: Math.floor(this.carriedCash),
      bankedCash: Math.floor(this.bankedCash),
      cash: Math.floor(this.getTotalSpendableCash()),
      totalCashEarned: Math.floor(this.totalCashEarned),
      wantedStars: this.wantedStars,
      wantedBonusPct: Math.min(50, this.wantedStars * 10),
      currentWantedTime: this.currentWantedTime,
      highestWantedTime: this.highestWantedTime,
      comboCount: this.comboCount,
      comboMultiplier: comboMult,
      comboTimer: this.comboTimer,
      xp: Math.floor(this.xp),
      rankLevel: rankInfo.tier.level,
      rankTitle: rankInfo.tier.title,
      nextRankXp: rankInfo.nextTier ? rankInfo.nextTier.minXp : null,
      rankProgressPct: rankInfo.progressPct,
      damageBonusPct: rankInfo.tier.damageBonusPct,
      activePowerUp: this.activePowerUp ? { ...this.activePowerUp } : null,
      inSafehouse: this.inSafehouse,
      safehouseProgress: Math.min(1, this.safehouseHoldTimer / 2.0),
      hitMarker: this.hitMarker,
      inVehicle: !!this.currentVehicle,
      vehicleName: this.currentVehicle ? this.currentVehicle.name : '',
      vehicleSpeedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 4.2) : 0,
      vehicleHealth: this.currentVehicle
        ? Math.round((this.currentVehicle.health / this.currentVehicle.maxHealth) * 100)
        : 100,
      nitro: Math.round(this.nitro),
      nitroActive: this.nitroActive,
      nearbyVehicleName: this.nearbyVehicle ? this.nearbyVehicle.name : null,
      equippedWeapon: this.equippedWeapon,
      unlockedWeapons: { ...this.unlockedWeapons },
      ammo: { ...this.ammo },
      hasSprintBoots: this.hasSprintBoots,
      hasExoSuit: this.hasExoSuit,
      hasNitroTurbo: this.hasNitroTurbo,
      hasArmoredChassis: this.hasArmoredChassis,
      hasNeonUnderglow: this.hasNeonUnderglow,
      hasCyberGhostSkin: this.hasCyberGhostSkin,
      cyberGhostEquipped: this.cyberGhostEquipped,
      cashTruckActive,
      deathBagTimer: this.activeDeathBag?.active ? Math.max(0, Math.ceil(this.activeDeathBag.ttl ?? 0)) : 0,
      deathBagAmount: this.activeDeathBag?.active ? this.activeDeathBag.amount : 0,
      mission,
      missionBanner: this.missionBanner,
      phonkPlaying: this.sound.isPhonkActive(),
      musicVolume: this.sound.getMusicVolume(),
      sfxVolume: this.sound.getSfxVolume(),
      isWasted: this.isWasted,
      wastedPenalty: this.wastedPenalty,
      paused: this.paused,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      radarEntities,
      popups: projectedPopups,
      kills: this.kills,
      pointerLocked: this.pointerLocked,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.saveProgress();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);

    this.sound.dispose();
    this.textures.dispose();
    this.sparkGeo.dispose();
    this.smokeGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
