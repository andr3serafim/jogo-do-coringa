// O portal (spec 2026-12-09 §5.1): o círculo de runas que os 4 K desenham e o redemoinho que rasga no miolo, escuro com borda violeta.
// `update(open, ms)` é puro: `open` (0 fechado … 1 aberto) dá o tamanho do redemoinho e o acender do anel; `ms` (o relógio do vídeo)
// gira as faixas e o anel, a 24 quadros por segundo como os outros efeitos.
import * as THREE from 'three';
import { RUNE_GLYPHS, mergeGeometries, runeGeometry, taperedTube } from './shapes.ts';

export interface Portal {
  root: THREE.Group;
  update(open: number, ms: number): void;
}

/** O raio do redemoinho aberto (menor que o anel: a cabeça do Lusacan sobe acima dele, contra a lua) e o do anel de runas, que passa por baixo dos 4 K. */
export const PORTAL_RADIUS = 1.8;
const RING_RADIUS = 3.75;
const RUNES_ON_RING = 14;

const COLOR = {
  core: '#06040c',
  band: '#2a1856',
  edge: '#b48cff',
  runeOff: '#2a1f4d',
} as const;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/**
 * O redemoinho: faixas em espiral em dois tons chapados (sem gradiente, como o toon), o miolo escuro e a borda violeta acesa acima de 1
 * (o bloom pega). Os tons vêm em degrau (`step`), não em rampa.
 */
const SWIRL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SWIRL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCore;
  uniform vec3 uBand;
  uniform vec3 uEdge;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float arms = sin(a * 3.0 + r * 9.0 - uTime * 4.0);
    float thin = sin(a * 7.0 - r * 15.0 + uTime * 2.5);
    float band = step(0.45, arms) * smoothstep(0.15, 0.35, r);
    vec3 color = mix(uCore, uBand, band);
    color = mix(color, uEdge * 0.6, step(0.8, thin) * step(0.55, r));
    color = mix(color, uEdge, step(0.9, r));
    color = mix(color, uEdge * 2.4, step(0.955, r));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function buildPortal(): Portal {
  const root = new THREE.Group();
  const swirlMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(COLOR.core) },
      uBand: { value: new THREE.Color(COLOR.band) },
      uEdge: { value: new THREE.Color(COLOR.edge) },
    },
    vertexShader: SWIRL_VERTEX,
    fragmentShader: SWIRL_FRAGMENT,
  });
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1, 96), swirlMaterial);
  root.add(swirl);

  // O anel: dois círculos finos e as runas entre eles.
  const ringMaterial = new THREE.MeshBasicMaterial({ color: COLOR.runeOff });
  const circle = (radius: number) => {
    const points = Array.from({ length: 128 }, (_, i) => {
      const a = (i / 128) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    });
    return taperedTube(new THREE.CatmullRomCurve3(points, true), () => 0.035, 128, 5);
  };
  const glyphs = Array.from({ length: RUNES_ON_RING }, (_, i) => {
    const a = (i / RUNES_ON_RING) * Math.PI * 2;
    const center = new THREE.Vector3(Math.cos(a) * RING_RADIUS, Math.sin(a) * RING_RADIUS, 0);
    // De pé para fora do círculo, como letras num selo.
    return runeGeometry(RUNE_GLYPHS[i % RUNE_GLYPHS.length]!, center, 0.42, 0.028, a - Math.PI / 2);
  });
  const ring = new THREE.Mesh(mergeGeometries([circle(RING_RADIUS - 0.33), circle(RING_RADIUS + 0.33), ...glyphs]), ringMaterial);
  root.add(ring);

  const lit = new THREE.Color(COLOR.edge).multiplyScalar(1.8);
  return {
    root,
    update(open, ms) {
      // O anel acende na primeira metade; o redemoinho rasga na segunda.
      ringMaterial.color.set(COLOR.runeOff).lerp(lit, clamp01(open * 2));
      ring.rotation.z = ms * 0.00012;
      const tear = clamp01(open * 2 - 1);
      swirl.visible = tear > 0;
      swirl.scale.setScalar(Math.max(tear, 1e-3) * PORTAL_RADIUS);
      swirlMaterial.uniforms.uTime!.value = ms / 1000;
    },
  };
}
