import * as THREE from 'three';

/**
 * Colour + lighting script for the landing world.
 * The world travels from golden-hour sunset -> blue hour -> neon night -> data mode.
 */
export interface Palette {
  top: THREE.Color;
  horizon: THREE.Color;
  bottom: THREE.Color;
  sunColor: THREE.Color;
  cloudColor: THREE.Color;
  fogColor: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  windowColor: THREE.Color;
  groundBounce: THREE.Color;
  palmLight: THREE.Color;
  dataA: THREE.Color;
  dataB: THREE.Color;
  night: number;
  sunVis: number;
  fogDensity: number;
  bloom: number;
  cloudCover: number;
  exposure: number;
  sunDir: THREE.Vector3;
}

export interface PaletteKey {
  p: number;
  colors: Record<string, string>;
  numbers: Record<string, number>;
  sunDir: [number, number, number];
}

const COLOR_KEYS = [
  'top',
  'horizon',
  'bottom',
  'sunColor',
  'cloudColor',
  'fogColor',
  'waterDeep',
  'waterShallow',
  'windowColor',
  'groundBounce',
  'palmLight',
  'dataA',
  'dataB',
] as const;

const NUMBER_KEYS = ['night', 'sunVis', 'fogDensity', 'bloom', 'cloudCover', 'exposure'] as const;

export const PALETTE_KEYS: PaletteKey[] = [
  {
    // Golden-hour sunset
    p: 0.0,
    colors: {
      top: '#56328c',
      horizon: '#ff8e4f',
      bottom: '#ff785e',
      sunColor: '#ffd58a',
      cloudColor: '#ff9a8a',
      fogColor: '#f58b68',
      waterDeep: '#143c5c',
      waterShallow: '#2a8a94',
      windowColor: '#ffc27a',
      groundBounce: '#ff7a5a',
      palmLight: '#1f4b3f',
      dataA: '#ff6a55',
      dataB: '#3fd0c9',
    },
    numbers: { night: 0, sunVis: 1, fogDensity: 0.00115, bloom: 0.6, cloudCover: 0.44, exposure: 1.02 },
    sunDir: [0.1, 0.055, -1],
  },
  {
    // Golden dusk
    p: 0.3,
    colors: {
      top: '#4b3488',
      horizon: '#ff7f52',
      bottom: '#ff6c58',
      sunColor: '#ffbe74',
      cloudColor: '#ff8a82',
      fogColor: '#ec8268',
      waterDeep: '#123856',
      waterShallow: '#28778c',
      windowColor: '#ffbe74',
      groundBounce: '#f06a50',
      palmLight: '#1d453d',
      dataA: '#ff6a55',
      dataB: '#3fd0c9',
    },
    numbers: { night: 0.08, sunVis: 0.95, fogDensity: 0.0012, bloom: 0.66, cloudCover: 0.46, exposure: 1.03 },
    sunDir: [0.1, 0.015, -1],
  },
  {
    // Blue hour
    p: 0.46,
    colors: {
      top: '#232a63',
      horizon: '#ee5f7a',
      bottom: '#8a4a72',
      sunColor: '#ff9a78',
      cloudColor: '#a8527a',
      fogColor: '#6a4468',
      waterDeep: '#0f2544',
      waterShallow: '#1f5570',
      windowColor: '#ffb86a',
      groundBounce: '#b04a5a',
      palmLight: '#163634',
      dataA: '#ff6a55',
      dataB: '#3fd0c9',
    },
    numbers: { night: 0.62, sunVis: 0.42, fogDensity: 0.0015, bloom: 0.82, cloudCover: 0.4, exposure: 1.06 },
    sunDir: [0.1, -0.04, -1],
  },
  {
    // Neon night
    p: 0.62,
    colors: {
      top: '#0c0a24',
      horizon: '#87306a',
      bottom: '#26123a',
      sunColor: '#ff7a60',
      cloudColor: '#452150',
      fogColor: '#2a1738',
      waterDeep: '#070f28',
      waterShallow: '#123a55',
      windowColor: '#ffb45c',
      groundBounce: '#7a2a4a',
      palmLight: '#10282a',
      dataA: '#ff6a55',
      dataB: '#3fd0c9',
    },
    numbers: { night: 1.0, sunVis: 0.0, fogDensity: 0.0016, bloom: 0.98, cloudCover: 0.3, exposure: 1.12 },
    sunDir: [0.1, -0.16, -1],
  },
  {
    // Data mode
    p: 0.76,
    colors: {
      top: '#07070f',
      horizon: '#c0435c',
      bottom: '#120a18',
      sunColor: '#ff6a5a',
      cloudColor: '#2a1830',
      fogColor: '#150c1e',
      waterDeep: '#050817',
      waterShallow: '#0f3a4a',
      windowColor: '#ff8a5c',
      groundBounce: '#5a2040',
      palmLight: '#0e2130',
      dataA: '#ff6a55',
      dataB: '#3fd0c9',
    },
    numbers: { night: 1.0, sunVis: 0.0, fogDensity: 0.0012, bloom: 1.0, cloudCover: 0.2, exposure: 1.12 },
    sunDir: [0.1, -0.2, -1],
  },
  {
    // Final hold
    p: 1.0,
    colors: {
      top: '#06060d',
      horizon: '#cc465e',
      bottom: '#100914',
      sunColor: '#ff6a5a',
      cloudColor: '#22142a',
      fogColor: '#150c1e',
      waterDeep: '#040716',
      waterShallow: '#0d3446',
      windowColor: '#ff8a5c',
      groundBounce: '#541d3c',
      palmLight: '#0d2130',
      dataA: '#ff6a55',
      dataB: '#3fd0c9',
    },
    numbers: { night: 1.0, sunVis: 0.0, fogDensity: 0.0011, bloom: 0.96, cloudCover: 0.18, exposure: 1.1 },
    sunDir: [0.1, -0.22, -1],
  },
];

interface ParsedKey {
  p: number;
  colors: Record<string, THREE.Color>;
  numbers: Record<string, number>;
  sunDir: THREE.Vector3;
}

const PARSED: ParsedKey[] = PALETTE_KEYS.map((k) => ({
  p: k.p,
  colors: Object.fromEntries(COLOR_KEYS.map((c) => [c, new THREE.Color(k.colors[c])])),
  numbers: { ...k.numbers },
  sunDir: new THREE.Vector3(...k.sunDir).normalize(),
}));

export function createPalette(): Palette {
  const first = PARSED[0];
  const out: Palette = {
    night: 0,
    sunVis: 1,
    fogDensity: 0.0012,
    bloom: 0.6,
    cloudCover: 0.44,
    exposure: 1,
    sunDir: new THREE.Vector3(0.24, 0.05, -1).normalize(),
  } as Palette;
  for (const c of COLOR_KEYS) out[c] = first.colors[c].clone();
  return out;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Sample the palette at progress p (0..1) into the target palette. */
export function samplePalette(p: number, out: Palette): void {
  const clamped = Math.min(1, Math.max(0, p));
  let i = 0;
  while (i < PARSED.length - 2 && clamped > PARSED[i + 1].p) i++;
  const a = PARSED[i];
  const b = PARSED[i + 1];
  const raw = (clamped - a.p) / (b.p - a.p);
  const t = smooth(Math.min(1, Math.max(0, raw)));
  for (const c of COLOR_KEYS) out[c].copy(a.colors[c]).lerp(b.colors[c], t);
  for (const n of NUMBER_KEYS) out[n] = a.numbers[n] + (b.numbers[n] - a.numbers[n]) * t;
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
}
