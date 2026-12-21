import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPalette, samplePalette } from './palettes';
import { createPalmGeometry } from './palmGeometry';
import {
  ARC_FRAG,
  ARC_VERT,
  BUILDING_FRAG,
  BUILDING_VERT,
  DECOR_FRAG,
  DECOR_VERT,
  EMBER_FRAG,
  EMBER_VERT,
  FinalShader,
  GROUND_FRAG,
  NODE_FRAG,
  NODE_VERT,
  PALM_FRAG,
  PALM_VERT,
  PLANE_VERT,
  ROAD_FRAG,
  SKY_FRAG,
  SKY_VERT,
  WATER_FRAG,
  WATER_VERT,
} from './shaders';

export type WorldTier = 'high' | 'mid' | 'low';

export interface LandingWorldOptions {
  tier: WorldTier;
}

export interface LandingWorld {
  /** Scroll progress 0..1 of the cinematic stage. */
  setScroll(p: number): void;
  /** Opening dolly: 0 = far start, 1 = hero framing. */
  setIntro(t: number): void;
  /** Normalised pointer (-1..1). */
  setPointer(x: number, y: number): void;
  setPaused(paused: boolean): void;
  pulseCA(amount?: number): void;
  pulseFlash(amount?: number): void;
  getTier(): WorldTier;
  dispose(): void;
}

/* -------------------------------------------------------------------------- */
/*  Quality tiers                                                             */
/* -------------------------------------------------------------------------- */
const QUALITY: Record<WorldTier, { dpr: number; aa: boolean; bloom: boolean; waterSeg: number; palms: number; nodes: number; embers: number }> = {
  high: { dpr: 1.6, aa: true, bloom: true, waterSeg: 110, palms: 92, nodes: 520, embers: 240 },
  mid: { dpr: 1.25, aa: true, bloom: true, waterSeg: 72, palms: 68, nodes: 320, embers: 150 },
  low: { dpr: 1.0, aa: false, bloom: false, waterSeg: 44, palms: 42, nodes: 160, embers: 80 },
};

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mod = (n: number, m: number) => ((n % m) + m) % m;

function withPart<T extends THREE.BufferGeometry>(geo: T, part: number): T {
  const count = geo.getAttribute('position').count;
  const arr = new Float32Array(count).fill(part);
  geo.setAttribute('aPart', new THREE.BufferAttribute(arr, 1));
  return geo;
}

function instancedAttr(count: number, size: number): THREE.InstancedBufferAttribute {
  return new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
}

/* -------------------------------------------------------------------------- */
/*  Camera script                                                             */
/* -------------------------------------------------------------------------- */
interface CamKey {
  p: number;
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}
const CAM_KEYS: CamKey[] = (
  [
    { p: 0.02, pos: [3.6, 3.3, 54], look: [2.4, 8, -40], fov: 40 },
    { p: 0.14, pos: [3.6, 2.8, 4], look: [6.5, 8, -92], fov: 40 },
    { p: 0.4, pos: [3.0, 3.2, -78], look: [0, 12, -180], fov: 42 },
    { p: 0.54, pos: [10, 24, -128], look: [-20, 22, -230], fov: 46 },
    { p: 0.66, pos: [46, 58, -160], look: [-24, 16, -270], fov: 48 },
    { p: 0.82, pos: [108, 100, -150], look: [-24, 4, -262], fov: 50 },
    { p: 0.98, pos: [126, 116, -112], look: [-20, 0, -258], fov: 50 },
  ] as const
).map((k) => ({
  p: k.p,
  pos: new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2]),
  look: new THREE.Vector3(k.look[0], k.look[1], k.look[2]),
  fov: k.fov,
}));

function sampleCamera(p: number, outPos: THREE.Vector3, outLook: THREE.Vector3): number {
  let i = 0;
  while (i < CAM_KEYS.length - 2 && p > CAM_KEYS[i + 1].p) i++;
  const a = CAM_KEYS[i];
  const b = CAM_KEYS[i + 1];
  const raw = clamp01((p - a.p) / (b.p - a.p));
  const t = raw * raw * (3 - 2 * raw);
  outPos.copy(a.pos).lerp(b.pos, t);
  outLook.copy(a.look).lerp(b.look, t);
  return a.fov + (b.fov - a.fov) * t;
}

/* -------------------------------------------------------------------------- */
/*  World                                                                     */
/* -------------------------------------------------------------------------- */
export function createLandingWorld(canvas: HTMLCanvasElement, opts: LandingWorldOptions): LandingWorld {
  const cfg = QUALITY[opts.tier];
  const rng = mulberry32(20261121);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  /* ---------------- Renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: cfg.aa,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x07060a, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 3200);

  /* ---------------- Shared uniforms ---------------- */
  const col = (hex: string) => ({ value: new THREE.Color(hex) });
  const U = {
    uTime: { value: 0 },
    uTop: col('#6b4a86'),
    uHorizon: col('#ff9d5c'),
    uBottom: col('#ff8a6a'),
    uSunColor: col('#ffd08a'),
    uCloudColor: col('#ff9e86'),
    uFogColor: col('#f39a7a'),
    uWaterDeep: col('#17435a'),
    uWaterShallow: col('#2f8790'),
    uWindowColor: col('#ffc27a'),
    uGroundBounce: col('#ff7a5a'),
    uPalmLight: col('#1f4b3f'),
    uDataA: col('#ff6a55'),
    uDataB: col('#3fd0c9'),
    uSunDir: { value: new THREE.Vector3(0.34, 0.075, -1).normalize() },
    uNight: { value: 0 },
    uSunVis: { value: 1 },
    uFogDensity: { value: 0.0019 },
    uData: { value: 0 },
    uCloudCover: { value: 0.52 },
    uWind: { value: 1 },
    uPixelRatio: { value: 1 },
    uEmissiveWarm: col('#ffb46a'),
    uEmissiveRed: col('#ff2a3c'),
    uNeonA: col('#ff5f6d'),
    uNeonB: col('#ffb347'),
  };

  const baseUniforms = {
    uTime: U.uTime,
    uTop: U.uTop,
    uHorizon: U.uHorizon,
    uBottom: U.uBottom,
    uSunColor: U.uSunColor,
    uCloudColor: U.uCloudColor,
    uFogColor: U.uFogColor,
    uWaterDeep: U.uWaterDeep,
    uWaterShallow: U.uWaterShallow,
    uWindowColor: U.uWindowColor,
    uGroundBounce: U.uGroundBounce,
    uPalmLight: U.uPalmLight,
    uDataA: U.uDataA,
    uDataB: U.uDataB,
    uSunDir: U.uSunDir,
    uNight: U.uNight,
    uSunVis: U.uSunVis,
    uFogDensity: U.uFogDensity,
    uData: U.uData,
    uCloudCover: U.uCloudCover,
    uEmissiveWarm: U.uEmissiveWarm,
    uEmissiveRed: U.uEmissiveRed,
    uNeonA: U.uNeonA,
    uNeonB: U.uNeonB,
  };

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeometry = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  /* ---------------- Sky ---------------- */
  const sky = new THREE.Mesh(
    trackGeometry(new THREE.SphereGeometry(1400, 32, 18)),
    new THREE.ShaderMaterial({
      uniforms: baseUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------------- Water ---------------- */
  const waterGeo = trackGeometry(new THREE.PlaneGeometry(1000, 1100, cfg.waterSeg, cfg.waterSeg));
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.ShaderMaterial({
      uniforms: { ...baseUniforms, uTime: U.uTime },
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
    }),
  );
  water.position.set(516, 0, -350);
  scene.add(water);

  /* ---------------- Ground planes ---------------- */
  const planeGeo = trackGeometry(new THREE.PlaneGeometry(1, 1, 1, 1));
  planeGeo.rotateX(-Math.PI / 2);

  const makeGround = (w: number, l: number, x: number, y: number, z: number, base: string, alt: string, scale: number, gloss: number) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uBase: col(base),
        uAlt: col(alt),
        uFogColor: U.uFogColor,
        uHorizon: U.uHorizon,
        uSunColor: U.uSunColor,
        uSunDir: U.uSunDir,
        uDataB: U.uDataB,
        uFogDensity: U.uFogDensity,
        uNight: U.uNight,
        uData: U.uData,
        uSunVis: U.uSunVis,
        uGloss: { value: gloss },
        uScale: { value: scale },
      },
      vertexShader: PLANE_VERT,
      fragmentShader: GROUND_FRAG,
    });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.scale.set(w, 1, l);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mat;
  };

  makeGround(1000, 1400, -300, -0.03, -520, '#2a2630', '#3a3340', 0.35, 0.05); // land base
  makeGround(7.6, 640, -11.3, 0.11, -230, '#c9b193', '#e2cbaa', 0.55, 0.18); // left sidewalk
  makeGround(4.0, 640, 9.5, 0.09, -230, '#b79e86', '#d2b898', 0.6, 0.22); // promenade
  makeGround(9.0, 640, 15.9, -0.02, -230, '#c99f7e', '#e8c39b', 0.22, 0.0); // beach sand
  makeGround(30, 640, 33, -0.95, -230, '#2c7b86', '#3a9a9c', 0.15, 0.3); // seabed tint (kept below the wave troughs so it never pokes through)

  /* ---------------- Road ---------------- */
  const roadGeo = trackGeometry(new THREE.PlaneGeometry(15, 640, 1, 1));
  roadGeo.rotateX(-Math.PI / 2);
  const road = new THREE.Mesh(
    roadGeo,
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime,
        uTop: U.uTop,
        uHorizon: U.uHorizon,
        uSunColor: U.uSunColor,
        uFogColor: U.uFogColor,
        uSunDir: U.uSunDir,
        uDataA: U.uDataA,
        uDataB: U.uDataB,
        uNeonA: U.uNeonA,
        uNeonB: U.uNeonB,
        uNight: U.uNight,
        uData: U.uData,
        uSunVis: U.uSunVis,
        uFogDensity: U.uFogDensity,
      },
      vertexShader: PLANE_VERT,
      fragmentShader: ROAD_FRAG,
    }),
  );
  road.position.set(0, 0.04, -230);
  scene.add(road);

  /* ---------------- Buildings ---------------- */
  const pastel = ['#ff9d8a', '#ffd9b0', '#f7ead2', '#f2b8b0', '#e8c9a8', '#9fd3cc', '#c58b98', '#f3c6a0'].map((c) => new THREE.Color(c));
  const towerTints = ['#5a4a6e', '#7a5a6a', '#3e3a5c', '#8a6a78', '#4a5a78', '#6e5560'].map((c) => new THREE.Color(c));
  const neonCols = ['#ff6a55', '#3fd0c9', '#ff7aa2', '#ffb347', '#ff3b4e', '#ffe3b0'].map((c) => new THREE.Color(c));
  const NO_GLOW = new THREE.Color(0, 0, 0);

  interface BSpec {
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    rot: number;
    tint: THREE.Color;
    glow: THREE.Color;
    seed: number;
  }
  const specs: BSpec[] = [];
  const row1: BSpec[] = [];

  // Row 1 — pastel art-deco frontage along the boulevard
  let z = 66;
  while (z > -214) {
    const w = 12 + rng() * 6;
    const d = 13 + rng() * 8;
    const front = -13.6 - rng() * 1.6;
    const h = 11 + rng() * 18 + (rng() > 0.8 ? 12 : 0);
    const b: BSpec = {
      x: front - w / 2,
      z: z - d / 2,
      w,
      d,
      h,
      rot: 0,
      tint: pick(pastel).clone(),
      glow: rng() > 0.28 ? pick(neonCols).clone() : NO_GLOW,
      seed: rng() * 100,
    };
    specs.push(b);
    row1.push(b);
    z -= d + 2.6 + rng() * 4.2;
  }
  // Row 2 — taller mid-rises behind
  z = 52;
  while (z > -236) {
    const w = 16 + rng() * 10;
    const d = 16 + rng() * 10;
    const h = 26 + rng() * 34;
    specs.push({
      x: -50 - rng() * 16 - w / 2,
      z: z - d / 2,
      w,
      d,
      h,
      rot: (rng() - 0.5) * 0.2,
      tint: pick(pastel).clone().multiplyScalar(0.8),
      glow: rng() > 0.5 ? pick(neonCols).clone() : NO_GLOW,
      seed: rng() * 100,
    });
    z -= d + 7 + rng() * 8;
  }
  // Downtown towers
  for (let i = 0; i < 30; i++) {
    const w = 13 + rng() * 10;
    const d = 13 + rng() * 10;
    specs.push({
      x: -118 + rng() * 96,
      z: -262 - rng() * 150,
      w,
      d,
      h: 52 + rng() * 84,
      rot: (rng() - 0.5) * 0.5,
      tint: pick(towerTints).clone(),
      glow: rng() > 0.35 ? pick(neonCols).clone() : NO_GLOW,
      seed: rng() * 100,
    });
  }
  // Distant skyline across the bay (far right, hazy silhouettes)
  for (let i = 0; i < 50; i++) {
    const x = 165 + rng() * 280;
    const falloff = 1 - (x - 165) / 380;
    specs.push({
      x,
      z: -470 - rng() * 240,
      w: 12 + rng() * 12,
      d: 12 + rng() * 12,
      h: 16 + rng() * 62 * falloff,
      rot: 0,
      tint: pick(towerTints).clone(),
      glow: rng() > 0.55 ? pick(neonCols).clone() : NO_GLOW,
      seed: rng() * 100,
    });
  }

  const bGeo = trackGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const bCount = specs.length;
  const aTint = instancedAttr(bCount, 3);
  const aGlow = instancedAttr(bCount, 3);
  const aSeed = instancedAttr(bCount, 1);
  const dummy = new THREE.Object3D();
  const buildings = new THREE.InstancedMesh(
    bGeo,
    new THREE.ShaderMaterial({
      uniforms: { ...baseUniforms, uFade: { value: 1 } },
      vertexShader: BUILDING_VERT,
      fragmentShader: BUILDING_FRAG,
    }),
    bCount,
  );
  specs.forEach((b, i) => {
    dummy.position.set(b.x, 0, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    buildings.setMatrixAt(i, dummy.matrix);
    aTint.setXYZ(i, b.tint.r, b.tint.g, b.tint.b);
    aGlow.setXYZ(i, b.glow.r, b.glow.g, b.glow.b);
    aSeed.setX(i, b.seed);
  });
  bGeo.setAttribute('aTint', aTint);
  bGeo.setAttribute('aGlow', aGlow);
  bGeo.setAttribute('aSeed', aSeed);
  buildings.instanceMatrix.needsUpdate = true;
  buildings.frustumCulled = false;
  scene.add(buildings);

  /* ---------------- Neon signs ---------------- */
  interface SignSpec {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    tint: THREE.Color;
  }
  const signs: SignSpec[] = [];
  row1.forEach((b, i) => {
    const frontX = b.x + b.w / 2;
    if (i % 2 === 0) {
      signs.push({
        x: frontX + 0.35,
        y: 5.0 + rng() * 2.4,
        z: b.z + (rng() - 0.5) * b.d * 0.45,
        w: 0.3,
        h: 0.85,
        d: Math.min(6.5, b.d * 0.5),
        tint: pick(neonCols).clone(),
      });
    }
    if (i % 3 === 0) {
      signs.push({
        x: frontX + 0.35,
        y: 9 + rng() * 6,
        z: b.z - b.d * 0.32,
        w: 0.3,
        h: 4.0 + rng() * 2.4,
        d: 0.9,
        tint: pick(neonCols).clone(),
      });
    }
  });
  const sGeo = trackGeometry(withPart(new THREE.BoxGeometry(1, 1, 1), 5));
  const sTint = instancedAttr(signs.length, 3);
  const signMesh = new THREE.InstancedMesh(
    sGeo,
    new THREE.ShaderMaterial({ uniforms: baseUniforms, vertexShader: DECOR_VERT, fragmentShader: DECOR_FRAG }),
    signs.length,
  );
  signs.forEach((s, i) => {
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s.w, s.h, s.d);
    dummy.updateMatrix();
    signMesh.setMatrixAt(i, dummy.matrix);
    sTint.setXYZ(i, s.tint.r, s.tint.g, s.tint.b);
  });
  sGeo.setAttribute('aTint', sTint);
  signMesh.instanceMatrix.needsUpdate = true;
  signMesh.frustumCulled = false;
  scene.add(signMesh);

  /* ---------------- Palms ---------------- */
  const palmGeo = trackGeometry(createPalmGeometry());
  interface PalmSpot {
    x: number;
    z: number;
    s: number;
    rot: number;
    phase: number;
  }
  const palmSpots: PalmSpot[] = [];
  for (let zz = 68; zz > -224; zz -= 13 + rng() * 4) {
    palmSpots.push({ x: -12.5 - rng() * 0.8, z: zz, s: 0.88 + rng() * 0.34, rot: rng() * 6.28, phase: rng() * 6.28 });
    if (rng() > 0.35) {
      palmSpots.push({ x: -8.5 - rng() * 0.3, z: zz - 6, s: 0.78 + rng() * 0.3, rot: rng() * 6.28, phase: rng() * 6.28 });
    }
  }
  for (let zz = 70; zz > -232; zz -= 11 + rng() * 5) {
    palmSpots.push({ x: 10.1 + rng() * 0.7, z: zz, s: 0.9 + rng() * 0.42, rot: rng() * 6.28, phase: rng() * 6.28 });
  }
  for (let zz = 44; zz > -210; zz -= 22 + rng() * 10) {
    palmSpots.push({ x: 13.1 + rng() * 1.3, z: zz, s: 0.8 + rng() * 0.36, rot: rng() * 6.28, phase: rng() * 6.28 });
  }
  for (let i = 0; i < 14; i++) {
    palmSpots.push({ x: -20 - rng() * 70, z: -238 - rng() * 60, s: 1.0 + rng() * 0.5, rot: rng() * 6.28, phase: rng() * 6.28 });
  }
  const palmUse = palmSpots.slice(0, cfg.palms);
  const pPhase = instancedAttr(palmUse.length, 1);
  const palmMesh = new THREE.InstancedMesh(
    palmGeo,
    new THREE.ShaderMaterial({
      uniforms: { ...baseUniforms, uWind: U.uWind },
      vertexShader: PALM_VERT,
      fragmentShader: PALM_FRAG,
      side: THREE.DoubleSide,
    }),
    palmUse.length,
  );
  palmUse.forEach((p, i) => {
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.s, p.s * (0.92 + rng() * 0.22), p.s);
    dummy.updateMatrix();
    palmMesh.setMatrixAt(i, dummy.matrix);
    pPhase.setX(i, p.phase);
  });
  palmGeo.setAttribute('aPhase', pPhase);
  palmMesh.instanceMatrix.needsUpdate = true;
  palmMesh.frustumCulled = false;
  scene.add(palmMesh);

  /* ---------------- Street lamps ---------------- */
  const lampGeo = trackGeometry(
    mergeGeometries(
      [
        withPart(new THREE.CylinderGeometry(0.07, 0.11, 6.2, 6).translate(0, 3.1, 0), 0),
        withPart(new THREE.BoxGeometry(1.15, 0.09, 0.09).translate(0.52, 6.2, 0), 0),
        withPart(new THREE.SphereGeometry(0.3, 10, 6).scale(1.5, 0.55, 0.9).translate(1.05, 6.12, 0), 1),
      ],
      false,
    ) as THREE.BufferGeometry,
  );
  interface LampSpot {
    x: number;
    z: number;
    rot: number;
  }
  const lampSpots: LampSpot[] = [];
  for (let zz = 58; zz > -290; zz -= 27) {
    lampSpots.push({ x: -7.95, z: zz, rot: 0 });
    lampSpots.push({ x: 8.6, z: zz - 13.5, rot: Math.PI });
  }
  const lampTint = instancedAttr(lampSpots.length, 3);
  const lampMesh = new THREE.InstancedMesh(
    lampGeo,
    new THREE.ShaderMaterial({ uniforms: baseUniforms, vertexShader: DECOR_VERT, fragmentShader: DECOR_FRAG }),
    lampSpots.length,
  );
  const metal = new THREE.Color('#3a3038');
  lampSpots.forEach((l, i) => {
    dummy.position.set(l.x, 0, l.z);
    dummy.rotation.set(0, l.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampMesh.setMatrixAt(i, dummy.matrix);
    lampTint.setXYZ(i, metal.r, metal.g, metal.b);
  });
  lampGeo.setAttribute('aTint', lampTint);
  lampMesh.instanceMatrix.needsUpdate = true;
  lampMesh.frustumCulled = false;
  scene.add(lampMesh);

  /* ---------------- Cars ---------------- */
  // Wedge-shaped grand tourer built from an extruded side profile.
  const extrudeProfile = (shape: THREE.Shape, depth: number, bevel: number) =>
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    })
      .rotateY(Math.PI / 2)
      .translate(-(depth + bevel * 2) / 2 - 0.02, 0, 0);

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.3, 0.34);
  bodyShape.lineTo(2.3, 0.34);
  bodyShape.lineTo(2.3, 0.66);
  bodyShape.lineTo(1.5, 0.85);
  bodyShape.lineTo(0.95, 0.93);
  bodyShape.lineTo(-1.75, 0.93);
  bodyShape.lineTo(-2.3, 0.82);
  bodyShape.closePath();

  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.62, 0.9);
  glassShape.lineTo(-0.75, 1.28);
  glassShape.lineTo(0.42, 1.28);
  glassShape.lineTo(1.14, 0.9);
  glassShape.closePath();

  const nonIndexed = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  const carGeo = trackGeometry(
    mergeGeometries(
      [
        withPart(nonIndexed(extrudeProfile(bodyShape, 1.72, 0.05)), 0),
        withPart(nonIndexed(extrudeProfile(glassShape, 1.56, 0.02)), 3),
        withPart(nonIndexed(new THREE.BoxGeometry(1.44, 0.07, 1.1).translate(0, 1.3, 0.12)), 0),
        ...[
          [-0.86, -1.42],
          [0.86, -1.42],
          [-0.86, 1.42],
          [0.86, 1.42],
        ].map(([wx, wz]) =>
          withPart(nonIndexed(new THREE.CylinderGeometry(0.37, 0.37, 0.27, 12).rotateZ(Math.PI / 2).translate(wx, 0.37, wz)), 4),
        ),
        withPart(nonIndexed(new THREE.BoxGeometry(0.44, 0.1, 0.08).translate(-0.58, 0.67, -2.3)), 1),
        withPart(nonIndexed(new THREE.BoxGeometry(0.44, 0.1, 0.08).translate(0.58, 0.67, -2.3)), 1),
        withPart(nonIndexed(new THREE.BoxGeometry(0.44, 0.08, 0.08).translate(-0.62, 0.84, 2.3)), 2),
        withPart(nonIndexed(new THREE.BoxGeometry(0.44, 0.08, 0.08).translate(0.62, 0.84, 2.3)), 2),
        withPart(nonIndexed(new THREE.BoxGeometry(1.5, 0.055, 0.07).translate(0, 0.84, 2.3)), 2),
      ],
      false,
    ) as THREE.BufferGeometry,
  );
  const carTints = ['#ff6a55', '#f3e7d3', '#3fd0c9', '#f6c36a', '#c58b98', '#ff9d8a', '#9fd3cc', '#e07a8f'].map((c) => new THREE.Color(c));
  const carData = [
    { x: -5.2, dir: -1, speed: 21, offset: 0 },
    { x: -5.2, dir: -1, speed: 19, offset: 210 },
    { x: -1.8, dir: -1, speed: 24, offset: 90 },
    { x: -1.8, dir: -1, speed: 22, offset: 310 },
    { x: 1.8, dir: 1, speed: 23, offset: 40 },
    { x: 1.8, dir: 1, speed: 20, offset: 250 },
    { x: 5.2, dir: 1, speed: 18, offset: 150 },
    { x: 5.2, dir: 1, speed: 25, offset: 330 },
  ] as const;
  const carTintAttr = instancedAttr(carData.length, 3);
  const carMesh = new THREE.InstancedMesh(
    carGeo,
    new THREE.ShaderMaterial({ uniforms: baseUniforms, vertexShader: DECOR_VERT, fragmentShader: DECOR_FRAG }),
    carData.length,
  );
  carData.forEach((_, i) => {
    const c = carTints[i % carTints.length];
    carTintAttr.setXYZ(i, c.r, c.g, c.b);
  });
  carGeo.setAttribute('aTint', carTintAttr);
  carMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  carMesh.frustumCulled = false;
  scene.add(carMesh);

  const updateCars = (t: number) => {
    for (let i = 0; i < carData.length; i++) {
      const c = carData[i];
      const span = 420;
      const travel = mod(c.offset + t * c.speed, span);
      const zz = c.dir === -1 ? 82 - travel : -338 + travel;
      dummy.position.set(c.x, 0, zz);
      dummy.rotation.set(0, c.dir === 1 ? Math.PI : 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      carMesh.setMatrixAt(i, dummy.matrix);
    }
    carMesh.instanceMatrix.needsUpdate = true;
  };

  /* ---------------- Data arcs ---------------- */
  const arcGeo = trackGeometry(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()), 1, 1, 1, false));
  disposables.push(arcGeo);
  const arcMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uData: U.uData, uDataA: U.uDataA, uDataB: U.uDataB },
    vertexShader: ARC_VERT,
    fragmentShader: ARC_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(arcMat);
  for (let i = 0; i < 11; i++) {
    const a = new THREE.Vector3(-112 + rng() * 106, 22 + rng() * 46, -238 - rng() * 140);
    const b = new THREE.Vector3(-120 + rng() * 126, 26 + rng() * 72, -244 - rng() * 150);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y = Math.max(a.y, b.y) + 24 + rng() * 46;
    const tube = trackGeometry(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 48, 0.36, 5, false));
    const mesh = new THREE.Mesh(tube, arcMat);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  /* ---------------- Data nodes ---------------- */
  const nodeCount = cfg.nodes;
  const nodePos = new Float32Array(nodeCount * 3);
  const nodeSeed = new Float32Array(nodeCount);
  for (let i = 0; i < nodeCount; i++) {
    nodePos[i * 3] = -155 + rng() * 300;
    nodePos[i * 3 + 1] = 6 + rng() * 145;
    nodePos[i * 3 + 2] = -470 + rng() * 430;
    nodeSeed[i] = rng();
  }
  const nodeGeo = trackGeometry(new THREE.BufferGeometry());
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
  nodeGeo.setAttribute('aSeed', new THREE.BufferAttribute(nodeSeed, 1));
  const nodeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uData: U.uData, uDataA: U.uDataA, uDataB: U.uDataB, uPixelRatio: U.uPixelRatio },
    vertexShader: NODE_VERT,
    fragmentShader: NODE_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(nodeMat);
  const nodes = new THREE.Points(nodeGeo, nodeMat);
  nodes.frustumCulled = false;
  scene.add(nodes);

  /* ---------------- Embers ---------------- */
  const emberCount = cfg.embers;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeed = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = -14 + rng() * 29;
    emberPos[i * 3 + 1] = 0.5 + rng() * 8;
    emberPos[i * 3 + 2] = -235 + rng() * 300;
    emberSeed[i] = rng();
  }
  const emberGeo = trackGeometry(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 1));
  const emberMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uData: U.uData, uPixelRatio: U.uPixelRatio, uSunColor: U.uSunColor },
    vertexShader: EMBER_VERT,
    fragmentShader: EMBER_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(emberMat);
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  scene.add(embers);

  /* ---------------- Post-processing ---------------- */
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  let bloomPass: UnrealBloomPass | null = null;
  if (cfg.bloom) {
    bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.72, 0.82);
    composer.addPass(bloomPass);
  }
  composer.addPass(new OutputPass());
  const finalPass = new ShaderPass(FinalShader);
  composer.addPass(finalPass);
  finalPass.uniforms.uCA.value = 0;
  finalPass.uniforms.uTintShadow.value.setRGB(0.2, 0.08, 0.2);

  /* ---------------- Resize + adaptive DPR ---------------- */
  let dprScale = 1;
  let lowTier = opts.tier === 'low';
  const applySize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const base = Math.min(window.devicePixelRatio || 1, cfg.dpr);
    const dpr = Math.max(0.7, base * dprScale);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    U.uPixelRatio.value = dpr;
    finalPass.uniforms.uRes.value.set(w * dpr, h * dpr);
  };
  const onResize = () => applySize();
  window.addEventListener('resize', onResize);
  applySize();

  /* ---------------- State ---------------- */
  const palette = createPalette();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const INTRO_POS = new THREE.Vector3(4.6, 4.0, 82);
  const INTRO_LOOK = new THREE.Vector3(2.2, 8.6, -40);

  let pTarget = 0.02;
  let pCur = 0.02;
  let introT = 0;
  let pxTarget = 0;
  let pyTarget = 0;
  let pxCur = 0;
  let pyCur = 0;
  let paused = false;
  let disposed = false;
  let time = 0;
  let caPulse = 0;
  let flashPulse = 0;

  let fpsAccum = 0;
  let fpsFrames = 0;
  let degradeStep = 0;
  let warmup = 1.5;

  let raf = 0;
  let last = performance.now();

  const tick = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const rawDt = (now - last) / 1000;
    last = now;
    if (paused || document.hidden) {
      warmup = 1.5;
      fpsAccum = 0;
      fpsFrames = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    time += dt;

    // ---- smooth state ----
    pCur += (pTarget - pCur) * (1 - Math.exp(-dt * 4.2));
    pxCur += (pxTarget - pxCur) * (1 - Math.exp(-dt * 3.2));
    pyCur += (pyTarget - pyCur) * (1 - Math.exp(-dt * 3.2));

    // ---- palette ----
    samplePalette(pCur, palette);
    U.uTop.value.copy(palette.top);
    U.uHorizon.value.copy(palette.horizon);
    U.uBottom.value.copy(palette.bottom);
    U.uSunColor.value.copy(palette.sunColor);
    U.uCloudColor.value.copy(palette.cloudColor);
    U.uFogColor.value.copy(palette.fogColor);
    U.uWaterDeep.value.copy(palette.waterDeep);
    U.uWaterShallow.value.copy(palette.waterShallow);
    U.uWindowColor.value.copy(palette.windowColor);
    U.uGroundBounce.value.copy(palette.groundBounce);
    U.uPalmLight.value.copy(palette.palmLight);
    U.uDataA.value.copy(palette.dataA);
    U.uDataB.value.copy(palette.dataB);
    U.uSunDir.value.copy(palette.sunDir);
    U.uNight.value = palette.night;
    U.uSunVis.value = palette.sunVis;
    U.uFogDensity.value = palette.fogDensity;
    U.uCloudCover.value = palette.cloudCover;
    U.uTime.value = time;
    const data = smoothstep(0.66, 0.8, pCur);
    U.uData.value = data;
    renderer.toneMappingExposure = palette.exposure;
    if (bloomPass) bloomPass.strength = bloomPass.enabled ? palette.bloom : 0;

    // ---- camera ----
    const fov = sampleCamera(pCur, camPos, camLook);
    const easeIntro = 1 - Math.pow(1 - clamp01(introT), 3);
    const remain = 1 - easeIntro;
    camPos.lerp(INTRO_POS, remain);
    camLook.lerp(INTRO_LOOK, remain);
    const par = 1 - remain * 0.35;
    camPos.x += pxCur * 1.5 * par + Math.sin(time * 0.21) * 0.35;
    camPos.y += -pyCur * 0.7 * par + Math.sin(time * 0.33) * 0.12;
    camLook.x += pxCur * 3.2 * par;
    camLook.y += -pyCur * 1.5 * par;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    // Widen the vertical FOV on portrait screens so the composition still reads.
    const aspectComp = Math.min(1.45, Math.max(1, Math.pow(1.5 / Math.max(0.4, camera.aspect), 0.5)));
    const fovAdj = fov * aspectComp;
    if (Math.abs(camera.fov - fovAdj) > 0.02) {
      camera.fov = fovAdj;
      camera.updateProjectionMatrix();
    }
    sky.position.copy(camera.position);

    // ---- dynamic scene ----
    updateCars(time);

    // ---- post ----
    const vel = Math.abs(pTarget - pCur);
    caPulse *= Math.exp(-dt * 3.0);
    flashPulse *= Math.exp(-dt * 4.2);
    finalPass.uniforms.uCA.value = Math.min(0.022, caPulse + vel * 0.05);
    finalPass.uniforms.uTime.value = time;
    finalPass.uniforms.uHeat.value = (1 - data) * (1 - palette.night * 0.55);
    finalPass.uniforms.uGrain.value = 0.038 + data * 0.014;
    finalPass.uniforms.uFlash.value = flashPulse;

    composer.render();

    // ---- adaptive quality ----
    if (!lowTier) {
      if (warmup > 0) {
        warmup -= rawDt;
      } else {
        fpsAccum += rawDt;
        fpsFrames++;
        if (fpsAccum > 2.2) {
          const avg = fpsAccum / fpsFrames;
          fpsAccum = 0;
          fpsFrames = 0;
          if (avg > 0.034 && degradeStep < 2) {
            degradeStep++;
            if (degradeStep === 1) {
              dprScale *= 0.8;
              applySize();
            } else {
              if (bloomPass) bloomPass.enabled = false;
              dprScale *= 0.78;
              applySize();
            }
          }
        }
      }
    }
  };
  // Render one frame immediately so the canvas is never blank; tick() schedules the loop.
  tick(performance.now());

  return {
    setScroll(p: number) {
      pTarget = clamp01(p);
    },
    setIntro(t: number) {
      introT = clamp01(t);
    },
    setPointer(x: number, y: number) {
      pxTarget = Math.min(1, Math.max(-1, x));
      pyTarget = Math.min(1, Math.max(-1, y));
    },
    setPaused(p: boolean) {
      paused = p;
    },
    pulseCA(amount = 0.008) {
      caPulse = Math.max(caPulse, amount);
    },
    pulseFlash(amount = 0.4) {
      flashPulse = Math.max(flashPulse, amount);
    },
    getTier() {
      return opts.tier;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      disposables.forEach((d) => d.dispose());
      if (bloomPass) bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
