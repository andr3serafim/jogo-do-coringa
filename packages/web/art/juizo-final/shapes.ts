// As formas de base da modelagem em código do Lusacan e do portal (spec 2026-12-09 §5.2): tubos de raio variável ao longo de curvas
// (pescoço, cauda, chifres, garras, ossos), membros presos entre duas juntas e as runas (das asas e do anel do portal).
import * as THREE from 'three';
import { mergeGeometries as mergeBufferGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Um tubo de raio `radius(t)` (t de 0 a 1) ao longo de `curve`, fechado nas pontas: a ponta de raio zero vira bico, a outra ganha
 * tampa. As normais são as do círculo de cada anel (o bastante para o toon, que só tem 3 tons).
 */
export function taperedTube(curve: THREE.Curve<THREE.Vector3>, radius: (t: number) => number, segments = 32, radial = 12): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const n = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const r = radius(t);
    const N = frames.normals[i]!;
    const B = frames.binormals[i]!;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      n.set(0, 0, 0).addScaledVector(N, -Math.cos(a)).addScaledVector(B, Math.sin(a)).normalize();
      positions.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
      normals.push(n.x, n.y, n.z);
    }
  }
  const ring = radial + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // As tampas: um leque do centro do primeiro e do último anel, com a normal ao longo da curva.
  const cap = (i: number, sign: 1 | -1) => {
    const t = i / segments;
    if (radius(t) <= 1e-4) return;
    const p = curve.getPointAt(t);
    const tangent = frames.tangents[i]!.clone().multiplyScalar(sign);
    const center = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    normals.push(tangent.x, tangent.y, tangent.z);
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j;
      if (sign < 0) indices.push(center, a + 1, a);
      else indices.push(center, a, a + 1);
    }
  };
  cap(0, -1);
  cap(segments, 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Uma curva suave pelos pontos (sem laço nos cantos: centrípeta). */
export const path = (...points: ReadonlyArray<readonly [number, number, number]>) =>
  new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  );

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Um cilindro afunilado de 1 unidade (de `r0` na base a `r1` na ponta), para ser preso entre duas juntas com `placeBetween`: a base
 * fica na origem e a ponta em y = 1.
 */
export function limbGeometry(r0: number, r1: number, radial = 10): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r1, r0, 1, radial, 1).translate(0, 0.5, 0);
}

/**
 * Os glifos das runas (das asas e do anel do portal): inventados para o projeto, não um alfabeto real. Cada um é uma lista de traços
 * `[x0, y0, x1, y1]` num quadrado de 0 a 1.
 */
export const RUNE_GLYPHS: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number]>> = [
  // Haste com um losango no alto.
  [
    [0.5, 0, 0.5, 0.6],
    [0.5, 0.6, 0.78, 0.8],
    [0.78, 0.8, 0.5, 1],
    [0.5, 1, 0.22, 0.8],
    [0.22, 0.8, 0.5, 0.6],
  ],
  // Triângulo com a haste e um gancho.
  [
    [0.2, 0.08, 0.8, 0.08],
    [0.8, 0.08, 0.5, 0.62],
    [0.5, 0.62, 0.2, 0.08],
    [0.5, 0.62, 0.5, 0.95],
    [0.5, 0.95, 0.78, 0.82],
  ],
  // Raio quebrado com um pé.
  [
    [0.25, 1, 0.75, 0.72],
    [0.75, 0.72, 0.3, 0.42],
    [0.3, 0.42, 0.72, 0.12],
    [0.72, 0.12, 0.72, 0],
  ],
  // Meio losango cortado por uma haste e uma lança.
  [
    [0.5, 0, 0.85, 0.5],
    [0.85, 0.5, 0.5, 1],
    [0.5, 0, 0.5, 1],
    [0.12, 0.5, 0.5, 0.5],
  ],
  // Divisa para baixo sobre uma haste, com uma tampa.
  [
    [0.15, 0.85, 0.5, 0.5],
    [0.5, 0.5, 0.85, 0.85],
    [0.5, 0, 0.5, 0.5],
    [0.3, 0.12, 0.7, 0.12],
  ],
];

/**
 * Uma runa em traços finos (tubos de raio `thickness`), centrada em `center`, de lado `size`, no plano da tela (x, y). `axisX` e
 * `axisY` giram o glifo; `mirror` = -1 o espelha (as runas da asa esquerda espelham as da direita).
 */
export function runeGeometry(
  glyph: ReadonlyArray<readonly [number, number, number, number]>,
  center: THREE.Vector3,
  size: number,
  thickness: number,
  angle = 0,
  mirror = 1,
): THREE.BufferGeometry {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const point = (x: number, y: number) => {
    const u = (x - 0.5) * size * mirror;
    const v = (y - 0.5) * size;
    return new THREE.Vector3(center.x + u * cos - v * sin, center.y + u * sin + v * cos, center.z);
  };
  return mergeGeometries(
    glyph.map(([x0, y0, x1, y1]) => taperedTube(new THREE.LineCurve3(point(x0, y0), point(x1, y1)), () => thickness, 2, 4)),
  );
}

/** Junta geometrias de mesmos atributos numa só (um desenho a menos por quadro) e descarta as partes. */
export function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeBufferGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  if (!merged) throw new Error('mergeGeometries: geometrias de atributos diferentes');
  return merged;
}

/** Põe `object` (um `limbGeometry` ou o grupo dele) de `from` a `to`: gira o eixo y para a direção e estica até o comprimento. */
export function placeBetween(object: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
  const direction = to.clone().sub(from);
  const length = direction.length();
  object.position.copy(from);
  object.quaternion.setFromUnitVectors(UP, direction.divideScalar(length || 1));
  object.scale.set(1, length, 1);
}
