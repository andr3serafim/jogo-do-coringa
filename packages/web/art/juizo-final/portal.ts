// O portal (spec 2026-12-09 §5.1): o círculo de runas que os 4 K desenham e o redemoinho que rasga no miolo, escuro com borda violeta e
// faíscas. `update(moment, ms)` é puro: `moment` (de `portalAt`, na coreografia) dá a varredura do anel, o raio do redemoinho e o tempo
// desde o rasgo; `ms` (o relógio do vídeo) gira as faixas e o anel, a 24 quadros por segundo como os outros efeitos.
import * as THREE from 'three';
import type { PortalMoment } from './choreography.ts';
import { mulberry32 } from './random.ts';
import { RUNE_GLYPHS, runeGeometry, taperedTube } from './shapes.ts';

export interface Portal {
  root: THREE.Group;
  update(moment: PortalMoment, ms: number): void;
}

/** O raio do anel de runas, que passa por baixo dos 4 K. */
const RING_RADIUS = 3.75;
const RUNES_ON_RING = 14;
const SPARKS = 90;

const COLOR = {
  core: '#06040c',
  band: '#2a1856',
  edge: '#b48cff',
  runeOff: '#2a1f4d',
  spark: '#e3d6ff',
} as const;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/**
 * O redemoinho: faixas em espiral em dois tons chapados (sem gradiente, como o toon), o miolo escuro e a borda violeta. Os tons vêm em
 * degrau (`step`), não em rampa.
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

/** Um círculo fino (do anel), do alto no sentido horário: o `drawRange` o desenha em varredura, porque os índices do tubo seguem a curva. */
function circle(radius: number): THREE.Mesh {
  const points = Array.from({ length: 128 }, (_, i) => {
    const a = Math.PI / 2 - (i / 128) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
  });
  return new THREE.Mesh(taperedTube(new THREE.CatmullRomCurve3(points, true), () => 0.035, 128, 5));
}

/** As faíscas do rasgo, sorteadas uma vez: o ângulo na borda, quando nascem (ms depois do rasgo), quanto vivem e a velocidade. */
const SPARK_PLAN = (() => {
  const random = mulberry32(113);
  return Array.from({ length: SPARKS }, () => ({
    angle: random() * Math.PI * 2,
    born: random() * 650,
    life: 220 + random() * 260,
    speed: 0.0035 + random() * 0.004,
    swirl: (random() - 0.5) * 0.002,
  }));
})();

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

  // O anel: dois círculos finos e as runas entre eles, desenhados em varredura a partir do alto (onde pousou o primeiro K).
  const off = new THREE.MeshBasicMaterial({ color: COLOR.runeOff });
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.edge).multiplyScalar(1.8) });
  const ring = new THREE.Group();
  const circles = [circle(RING_RADIUS - 0.33), circle(RING_RADIUS + 0.33)];
  for (const mesh of circles) mesh.material = lit;
  ring.add(...circles);
  const runes = Array.from({ length: RUNES_ON_RING }, (_, i) => {
    // De pé para fora do círculo, como letras num selo. `turn`: onde a varredura (do alto, no sentido horário) passa por ela.
    const a = (i / RUNES_ON_RING) * Math.PI * 2;
    const turn = (((Math.PI / 2 - a) / (Math.PI * 2)) % 1 + 1) % 1;
    const center = new THREE.Vector3(Math.cos(a) * RING_RADIUS, Math.sin(a) * RING_RADIUS, 0);
    const mesh = new THREE.Mesh(runeGeometry(RUNE_GLYPHS[i % RUNE_GLYPHS.length]!, center, 0.42, 0.028, a - Math.PI / 2), off);
    ring.add(mesh);
    return { mesh, turn };
  });
  root.add(ring);

  const sparkPositions = new Float32Array(SPARKS * 3);
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparks = new THREE.Points(
    sparkGeometry,
    new THREE.PointsMaterial({ color: new THREE.Color(COLOR.spark).multiplyScalar(2), size: 3, sizeAttenuation: false }),
  );
  sparks.frustumCulled = false;
  root.add(sparks);

  return {
    root,
    update(moment, ms) {
      // A varredura: os círculos crescem no sentido horário a partir do alto; cada runa acende quando a varredura passa por ela.
      ring.visible = moment.ring > 0;
      for (const mesh of circles) {
        // Os 128 trechos do tubo vêm primeiro no índice, em ordem; as tampas, no fim, só entram com o anel inteiro.
        const count = mesh.geometry.getIndex()!.count;
        mesh.geometry.setDrawRange(0, moment.ring >= 1 ? count : Math.floor((count * moment.ring) / 6) * 6);
      }
      for (const { mesh, turn } of runes) mesh.material = moment.ring > turn ? lit : off;
      ring.rotation.z = ms * 0.00012;
      swirl.visible = moment.radius > 0.01;
      swirl.scale.setScalar(Math.max(moment.radius, 1e-3));
      swirlMaterial.uniforms.uTime!.value = ms / 1000;
      // As faíscas: saem da borda do redemoinho e voam para fora, girando um pouco com ele.
      SPARK_PLAN.forEach((spark, i) => {
        const age = moment.tearMs - spark.born;
        const alive = age >= 0 && age < spark.life && moment.radius > 0.01;
        const distance = moment.radius + spark.speed * age * (1 - clamp01(age / spark.life) * 0.4);
        const angle = spark.angle + spark.swirl * age;
        sparkPositions[i * 3] = alive ? Math.cos(angle) * distance : 0;
        sparkPositions[i * 3 + 1] = alive ? Math.sin(angle) * distance : 0;
        sparkPositions[i * 3 + 2] = alive ? 0.05 : -1000;
      });
      sparkGeometry.getAttribute('position').needsUpdate = true;
    },
  };
}
