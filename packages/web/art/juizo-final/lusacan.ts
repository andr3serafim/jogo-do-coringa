// O Lusacan, dragão da noite (spec 2026-12-09 §5.2), com as características do dragão da imagem de referência do autor (inspiração, não
// molde; nada decalcado): de frente e simétrico, agachado com as patas da frente plantadas, ombros com espinhos, cabeça estreita em cunha
// com uma crista de espinhos em leque e dois chifres em lira, pescoço curto e erguido; asas com o pulso no alto (garra em gancho) e os
// dedos descendo para fora, borda de baixo rasgada, membrana cheia de runas e veios em rachadura acesos; um sigilo aceso no peito, com
// rachaduras que saem dele; cauda com espinhos; mechas de fumaça nos ombros. As runas e o sigilo são glifos inventados para o projeto.
//
// `pose(p)` põe o corpo no lugar a partir de `p`, sem guardar nada da pose anterior (as asas são refeitas a cada chamada, e a geometria
// velha é descartada). Os veios e os rasgos saem de sementes fixas: dois `pose` iguais dão a mesma imagem. `drift(ms)` move a fumaça
// (um efeito, a 24 quadros por segundo; o corpo anda em dois).
import * as THREE from 'three';
import { mulberry32 } from './random.ts';
import { RUNE_GLYPHS, limbGeometry, mergeGeometries, path, placeBetween, runeGeometry, taperedTube } from './shapes.ts';
import { INK, toonMaterial, withOutline } from './toon.ts';

export interface LusacanPose {
  /** 0 dentro do portal … 1 fora. */
  emerge: number;
  /** 0 fechadas … 1 abertas. */
  wings: number;
  /** 0 fechada … 1 aberta. */
  jaw: number;
  /** 0 … 1 (o rugido). */
  headBack: number;
  /** 0 apagados … 1 acesos; com os olhos, o sigilo, os veios e as runas acendem a meia força. */
  eyes: number;
  /** 0 … 1, as runas das asas chegando ao máximo em sequência (o rugido). */
  runes: number;
}

export interface Lusacan {
  root: THREE.Group;
  /** Um ponto na boca, que segue a cabeça e a mandíbula: de onde sai a chama. */
  mouth: THREE.Object3D;
  pose(p: LusacanPose): void;
  /** A fumaça dos ombros no instante `ms` do vídeo. */
  drift(ms: number): void;
}

const COLOR = {
  body: '#0d0a17',
  wing: '#1b1432',
  membraneGlow: '#120a26',
  plate: '#2c2250',
  horn: '#211a38',
  claw: '#ddd5ec',
  vein: '#b48cff',
  runeOff: '#3b2b6b',
  smoke: '#4a2d8a',
} as const;

/** O violeta aceso. A luminância dele é cerca de 0,36 × `strength`: o bloom (limiar 1) só pega acima de 2,8. */
const glow = (strength: number) => new THREE.Color(COLOR.vein).multiplyScalar(strength);
const OUTLINE = 0.04;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
type V3 = readonly [number, number, number];
const v = ([x, y, z]: V3, side = 1) => new THREE.Vector3(x * side, y, z);
const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Uma malha toon com contorno. */
function part(geometry: THREE.BufferGeometry, color: string, width = OUTLINE): THREE.Group {
  return withOutline(new THREE.Mesh(geometry, toonMaterial(color)), width);
}

/** Um tubo afunilado toon com contorno, pelos pontos (espelhados em x quando `side` = -1). */
function tube(points: readonly V3[], r0: number, r1: number, color: string, side = 1, width = OUTLINE): THREE.Group {
  const curve = path(...points.map(([x, y, z]) => [x * side, y, z] as const));
  return part(
    taperedTube(curve, (t) => lerp(r0, r1, t)),
    color,
    width,
  );
}

/** Uma linha quebrada (raio, rachadura) em segmentos retos, afinando de `r0` a `r1`: as quinas ficam secas, sem a curva arredondar. */
function brokenLine(points: readonly THREE.Vector3[], r0: number, r1: number): THREE.BufferGeometry {
  const last = points.length - 1;
  return mergeGeometries(
    points.slice(1).map((to, i) => {
      const a = lerp(r0, r1, i / last);
      const b = lerp(r0, r1, (i + 1) / last);
      return taperedTube(new THREE.LineCurve3(points[i]!, to), (t) => lerp(a, b, t), 1, 5);
    }),
  );
}

/** Um espinho: cone toon com contorno, da base `at` na direção dada em graus a partir de cima (no plano da tela). */
function spike(at: V3, length: number, radius: number, degrees: number, side = 1, lean = -0.3): THREE.Group {
  const spikeGroup = part(new THREE.ConeGeometry(radius, length, 8).translate(0, length / 2, 0), COLOR.horn, 0.025);
  spikeGroup.position.set(at[0] * side, at[1], at[2]);
  spikeGroup.rotation.set(lean, 0, (-degrees * side * Math.PI) / 180);
  return spikeGroup;
}

/** O perfil do tronco (raio por altura), largo nos ombros e estreito na cintura. */
const TORSO: ReadonlyArray<readonly [number, number]> = [
  [0.01, -0.7],
  [0.55, -0.55],
  [0.85, 0],
  [1.05, 0.9],
  [1.3, 1.8],
  [1.15, 2.45],
  [0.75, 2.9],
  [0.01, 3.05],
];
const TORSO_DEPTH = 0.75;
const torsoRadius = (y: number) => {
  for (let i = 1; i < TORSO.length; i++) {
    const [r1, y1] = TORSO[i]!;
    const [r0, y0] = TORSO[i - 1]!;
    if (y <= y1) return lerp(r0, r1, clamp01((y - y0) / (y1 - y0)));
  }
  return 0;
};
/** A frente do peito no ponto (x, y): onde o sigilo e as rachaduras se apoiam. */
const chestFront = (x: number, y: number) => Math.sqrt(Math.max(torsoRadius(y) ** 2 - x ** 2, 0)) * TORSO_DEPTH + 0.03;

/** O sigilo do peito (inventado): um losango, como o dos 4 K, com uma ponta de lança por dentro. */
const SIGIL: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.5, 0, 1, 0.5],
  [1, 0.5, 0.5, 1],
  [0.5, 1, 0, 0.5],
  [0, 0.5, 0.5, 0],
  [0.5, 0.12, 0.5, 0.82],
  [0.3, 0.5, 0.5, 0.82],
  [0.5, 0.82, 0.7, 0.5],
];
const SIGIL_AT = new THREE.Vector3(0, 1.75, 0);

interface Torso {
  group: THREE.Group;
  glowing: THREE.MeshBasicMaterial;
}

/** O tronco: o torneado, as placas do ventre, o sigilo e as rachaduras acesas que saem dele. */
function torso(): Torso {
  const group = new THREE.Group();
  const chest = part(
    new THREE.LatheGeometry(
      TORSO.map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    ),
    COLOR.body,
  );
  chest.scale.z = TORSO_DEPTH;
  group.add(chest);
  for (let k = 0; k < 5; k++) {
    const y = -0.3 + k * 0.32;
    const r = torsoRadius(y) * 1.01;
    const points: V3[] = [];
    for (let s = 0; s <= 8; s++) {
      const a = lerp(0.32, 0.68, s / 8) * Math.PI;
      points.push([Math.cos(a) * r * 0.8, y + Math.sin(a) * 0.05, Math.sin(a) * r * TORSO_DEPTH + 0.02]);
    }
    group.add(part(taperedTube(path(...points), (t) => 0.02 + 0.06 * Math.sin(Math.PI * t), 20, 6), COLOR.plate, 0.02));
  }
  const glowing = new THREE.MeshBasicMaterial({ color: glow(1) });
  const sigilCenter = SIGIL_AT.clone().setZ(chestFront(0, SIGIL_AT.y) + 0.02);
  const sigil = new THREE.Mesh(runeGeometry(SIGIL, sigilCenter, 0.8, 0.045), glowing);
  // As rachaduras: do sigilo para os ombros e para baixo, em ziguezague, apoiadas na frente do peito.
  const random = mulberry32(31);
  const cracks: THREE.BufferGeometry[] = [];
  for (const heading of [35, 80, 150]) {
    const steps: number[] = Array.from({ length: 5 }, () => ((heading + (random() - 0.5) * 50) * Math.PI) / 180);
    for (const side of [1, -1]) {
      let x = 0.25;
      let y = SIGIL_AT.y;
      const points = [new THREE.Vector3(x * side, y, chestFront(x, y))];
      for (const a of steps) {
        x += Math.sin(a) * 0.22;
        y += Math.cos(a) * 0.22;
        points.push(new THREE.Vector3(x * side, y, chestFront(x, y)));
      }
      cracks.push(brokenLine(points, 0.035, 0.012));
    }
  }
  group.add(sigil, new THREE.Mesh(mergeGeometries(cracks), glowing));
  return { group, glowing };
}

interface Head {
  group: THREE.Group;
  jaw: THREE.Group;
  eyes: THREE.MeshBasicMaterial;
}

/** A cabeça: crânio estreito, focinho em cunha, mandíbula articulada, olhos acesos, os chifres em lira e a crista em leque. */
function head(): Head {
  const group = new THREE.Group();
  const skull = part(new THREE.SphereGeometry(0.5, 28, 18), COLOR.body);
  skull.scale.set(0.85, 0.8, 1.15);
  group.add(skull);
  const snout = tube(
    [
      [0, -0.02, 0.25],
      [0, -0.1, 0.9],
      [0, -0.2, 1.55],
    ],
    0.34,
    0.1,
    COLOR.body,
  );
  snout.scale.set(1, 0.7, 1);
  group.add(snout);
  for (const side of [1, -1]) {
    // A sobrancelha, em V sobre o olho.
    group.add(
      tube(
        [
          [0.06, 0.28, 0.62],
          [0.27, 0.27, 0.45],
          [0.46, 0.36, 0.2],
        ],
        0.08,
        0.03,
        COLOR.horn,
        side,
      ),
    );
    // O chifre em lira: sobe, abre e volta a ponta para dentro.
    group.add(
      tube(
        [
          [0.2, 0.32, 0.05],
          [0.5, 0.85, -0.15],
          [0.54, 1.3, -0.3],
          [0.3, 1.68, -0.38],
        ],
        0.14,
        0,
        COLOR.horn,
        side,
      ),
    );
    // Os espinhos das bochechas.
    group.add(
      tube(
        [
          [0.36, -0.12, 0.25],
          [0.78, -0.3, 0.0],
        ],
        0.07,
        0,
        COLOR.horn,
        side,
      ),
      tube(
        [
          [0.38, 0.02, 0.05],
          [0.86, 0.06, -0.18],
        ],
        0.06,
        0,
        COLOR.horn,
        side,
      ),
    );
  }
  // A crista: uma coroa de espinhos atrás do crânio, para cima e para trás, mais curtos para os lados.
  for (const degrees of [-62, -44, -26, -9, 9, 26, 44, 62]) {
    const a = (degrees * Math.PI) / 180;
    const length = 0.75 - 0.4 * Math.abs(Math.sin(a));
    const base: V3 = [Math.sin(a) * 0.32, 0.12 + Math.cos(a) * 0.3, -0.3];
    const tip: V3 = [Math.sin(a) * (0.32 + length), 0.12 + Math.cos(a) * (0.3 + length), -0.55];
    group.add(tube([base, tip], 0.08, 0, COLOR.horn));
  }
  // Os olhos: fendas inclinadas, acesas.
  const eyes = new THREE.MeshBasicMaterial({ color: glow(3) });
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), eyes);
    eye.scale.set(0.15, 0.055, 0.05);
    eye.position.set(0.27 * side, 0.16, 0.56);
    eye.rotation.z = -0.4 * side;
    group.add(eye);
  }
  for (const side of [1, -1]) {
    for (let k = 0; k < 4; k++) {
      const big = k === 3;
      const tooth = part(new THREE.ConeGeometry(big ? 0.05 : 0.03, big ? 0.22 : 0.11, 8), COLOR.claw, 0.015);
      tooth.rotation.x = Math.PI;
      tooth.position.set((0.24 - k * 0.035) * side, -0.27, 0.55 + k * 0.17);
      group.add(tooth);
    }
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.18);
  const lower = tube(
    [
      [0, -0.05, 0],
      [0, -0.12, 0.5],
      [0, -0.16, 0.95],
    ],
    0.28,
    0.11,
    COLOR.body,
  );
  lower.scale.set(1, 0.55, 1);
  jaw.add(lower);
  for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const tooth = part(new THREE.ConeGeometry(0.03, 0.1, 8), COLOR.claw, 0.015);
      tooth.position.set((0.2 - k * 0.035) * side, 0.03, 0.42 + k * 0.17);
      jaw.add(tooth);
    }
  }
  group.add(jaw);
  // Na cara, o recorte é mais fino: ela fica escura, com os olhos acesos, e a silhueta se lê contra a lua.
  group.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshToonMaterial) object.material = toonMaterial(object.material.color, object.material.emissive, 0.82);
  });
  return { group, jaw, eyes };
}

/** O veio aceso do antebraço, sorteado uma vez (as duas patas usam o mesmo, em espelho). */
const FORELEG_VEIN: readonly number[] = (() => {
  const random = mulberry32(53);
  return Array.from({ length: 6 }, () => (random() - 0.5) * 0.14);
})();

/** Uma pata da frente, plantada: ombro com espinhos, braço grosso, cotovelo para fora com espinho, mão com quatro garras. */
function foreleg(side: number, glowing: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const shoulder = part(new THREE.SphereGeometry(0.55, 20, 14), COLOR.body);
  shoulder.position.copy(v([1.2, 2.25, 0.25], side));
  group.add(shoulder);
  group.add(spike([1.15, 2.7, 0.1], 0.6, 0.12, 15, side), spike([1.5, 2.55, 0.1], 0.5, 0.1, 45, side), spike([1.7, 2.2, 0.05], 0.4, 0.09, 75, side));
  const elbow: V3 = [2.0, 0.95, 0.55];
  const wrist: V3 = [1.6, -0.25, 1.25];
  group.add(tube([[1.2, 2.1, 0.35], [1.75, 1.6, 0.4], elbow], 0.46, 0.34, COLOR.body, side));
  group.add(tube([elbow, [1.85, 0.3, 0.95], wrist], 0.34, 0.26, COLOR.body, side));
  group.add(spike([2.2, 1.0, 0.4], 0.55, 0.1, 110, side, 0));
  const hand = part(new THREE.SphereGeometry(0.3, 16, 10), COLOR.body);
  hand.position.copy(v(wrist, side));
  group.add(hand);
  for (let k = 0; k < 4; k++) {
    const spread = (k - 1.5) * 0.2;
    const knuckle: V3 = [wrist[0] + spread * 0.8, wrist[1] - 0.05, wrist[2] + 0.35];
    const tip: V3 = [wrist[0] + spread, wrist[1] - 0.55, wrist[2] + 0.5];
    group.add(tube([wrist, knuckle, tip], 0.09, 0, COLOR.claw, side, 0.02));
  }
  const vein = FORELEG_VEIN.map((jitter, i) => {
    const at = mix(elbow, wrist, i / (FORELEG_VEIN.length - 1));
    return v([at[0] + jitter, at[1], at[2] + 0.3], side);
  });
  group.add(new THREE.Mesh(brokenLine(vein, 0.03, 0.012), glowing));
  return group;
}

/** O quarto de trás, agachado ao lado do ventre, com o pé de três garras. */
function haunch(side: number): THREE.Group {
  const group = new THREE.Group();
  const thigh = part(new THREE.SphereGeometry(0.62, 20, 14), COLOR.body);
  thigh.scale.set(0.9, 1.1, 1);
  thigh.position.copy(v([1.15, -0.25, -0.1], side));
  group.add(thigh);
  for (let k = 0; k < 3; k++) {
    const spread = (k - 1) * 0.18;
    group.add(
      tube(
        [
          [1.35 + spread, -0.75, 0.25],
          [1.4 + spread * 1.2, -0.95, 0.65],
        ],
        0.08,
        0,
        COLOR.claw,
        side,
        0.02,
      ),
    );
  }
  return group;
}

/** Os pontos de uma asa (a direita; a esquerda espelha): a raiz nas costas, o cotovelo, o pulso no alto, as pontas dos dedos e o quadril. */
interface WingFrame {
  root: V3;
  elbow: V3;
  wrist: V3;
  tips: readonly V3[];
  hip: V3;
}
const WING_OPEN: WingFrame = {
  root: [1.1, 2.6, -0.3],
  elbow: [2.7, 4.5, -0.6],
  wrist: [4.7, 6.0, -0.9],
  tips: [
    [9.0, 4.5, -1.3],
    [8.1, 1.7, -1.2],
    [6.3, 0.0, -1.05],
    [4.3, -0.8, -0.8],
  ],
  hip: [1.2, 0.3, -0.4],
};
const WING_FOLDED: WingFrame = {
  root: [1.1, 2.6, -0.3],
  elbow: [1.9, 3.7, -0.9],
  wrist: [1.8, 4.9, -1.3],
  tips: [
    [2.3, 1.5, -1.5],
    [2.0, 0.8, -1.45],
    [1.8, 0.2, -1.35],
    [1.5, -0.3, -1.2],
  ],
  hip: [1.1, 0.0, -0.4],
};
/** As runas de cada vão entre dedos (o último vão é o de dentro, entre o último dedo e o quadril), em frações (pulso→borda, dedo→dedo). */
const RUNE_SPOTS: ReadonlyArray<readonly [number, number]> = [
  [0.42, 0.5],
  [0.62, 0.32],
  [0.8, 0.62],
];
const RUNES_PER_WING = WING_OPEN.tips.length * RUNE_SPOTS.length;

/**
 * Os veios em rachadura, em frações do vão (u: do pulso à borda; s: de um dedo ao outro), sorteados uma vez com semente fixa: andam com
 * a asa e saem iguais em todo quadro e nas duas asas.
 */
const CRACKS: ReadonlyArray<{ gap: number; points: ReadonlyArray<readonly [number, number]> }> = (() => {
  const random = mulberry32(97);
  const plan: Array<{ gap: number; points: Array<readonly [number, number]> }> = [];
  for (let gap = 0; gap < WING_OPEN.tips.length; gap++) {
    for (let crack = 0; crack < 2; crack++) {
      let u = 0.22 + random() * 0.4;
      let s = crack === 0 ? 0.04 : 0.96;
      const toward = crack === 0 ? 1 : -1;
      const points: Array<readonly [number, number]> = [[u, s]];
      for (let step = 0; step < 5; step++) {
        u = Math.min(u + 0.04 + random() * 0.09, 0.93);
        s = Math.min(Math.max(s + toward * (0.08 + random() * 0.12), 0.04), 0.96);
        points.push([u, s]);
        // Um galho curto no meio do caminho.
        if (step === 2)
          plan.push({
            gap,
            points: [
              [u, s],
              [Math.min(u + 0.12, 0.93), Math.min(Math.max(s - toward * 0.12, 0.04), 0.96)],
            ],
          });
      }
      plan.push({ gap, points });
    }
  }
  return plan;
})();

/** Os dentes da borda rasgada (um por recorte e por posição), sorteados uma vez. */
const TEETH: readonly number[] = (() => {
  const random = mulberry32(71);
  return Array.from({ length: WING_OPEN.tips.length * 12 }, () => random());
})();

interface Wing {
  group: THREE.Group;
  set(open: number, eyes: number, runes: number): void;
}

/** Uma asa: ossos, a garra do pulso, a membrana de borda rasgada, o contorno, os veios em rachadura e as runas. */
function wing(side: number): Wing {
  const group = new THREE.Group();
  const boneMaterial = toonMaterial(COLOR.body);
  const bones = [{ r0: 0.26, r1: 0.2 }, { r0: 0.2, r1: 0.14 }, ...WING_OPEN.tips.map(() => ({ r0: 0.12, r1: 0.03 }))].map(({ r0, r1 }) => {
    const limb = withOutline(new THREE.Mesh(limbGeometry(r0, r1), boneMaterial), 0.035);
    group.add(limb);
    return limb;
  });
  // A garra do pulso: sobe e entorta para fora, em gancho.
  const thumb = tube(
    [
      [0, 0, 0],
      [0.12, 0.55, 0.05],
      [0.45, 0.88, 0.05],
    ],
    0.11,
    0,
    COLOR.horn,
    side,
    0.025,
  );
  const elbowSpike = spike([0, 0, 0], 0.45, 0.09, 20, side, 0);
  group.add(thumb, elbowSpike);
  // A membrana tem um fundo violeta próprio: na contraluz da lua, ela se separa do corpo, que é quase preto.
  const membrane = new THREE.Mesh(new THREE.BufferGeometry(), toonMaterial(COLOR.wing, COLOR.membraneGlow));
  membrane.name = 'membrana';
  membrane.material.side = THREE.DoubleSide;
  const edge = new THREE.Mesh(new THREE.BufferGeometry(), INK);
  const veinMaterial = new THREE.MeshBasicMaterial();
  const veins = new THREE.Mesh(new THREE.BufferGeometry(), veinMaterial);
  veins.name = 'veios';
  group.add(membrane, edge, veins);
  const runes = Array.from({ length: RUNES_PER_WING }, (_, i) => {
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.name = 'runa';
    group.add(mesh);
    return { mesh, material, glyph: RUNE_GLYPHS[i % RUNE_GLYPHS.length]! };
  });
  const replace = (mesh: THREE.Mesh, geometry: THREE.BufferGeometry) => {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  };
  const forward = new THREE.Vector3(0, 0, 0.08);

  return {
    group,
    set(open, eyes, runesLit) {
      const at = (key: 'root' | 'elbow' | 'wrist' | 'hip') => v(mix(WING_FOLDED[key], WING_OPEN[key], open), side);
      const root = at('root');
      const elbow = at('elbow');
      const wrist = at('wrist');
      const hip = at('hip');
      const tips = WING_OPEN.tips.map((tip, k) => v(mix(WING_FOLDED.tips[k]!, tip, open), side));
      const joints: Array<[THREE.Vector3, THREE.Vector3]> = [[root, elbow], [elbow, wrist], ...tips.map((tip): [THREE.Vector3, THREE.Vector3] => [wrist, tip])];
      bones.forEach((bone, k) => placeBetween(bone, ...joints[k]!));
      thumb.position.copy(wrist);
      elbowSpike.position.copy(elbow);
      /** As bordas de cada vão: os dedos e, no último, o quadril. */
      const ends = [...tips, hip];

      // A borda: um recorte entre cada par de pontas (puxado para o pulso), rasgado em dentes que apontam para fora.
      const tattered = (gap: number, pull: number) => {
        const a = ends[gap]!;
        const b = ends[gap + 1]!;
        const control = a.clone().add(b).multiplyScalar(0.5).lerp(wrist, pull);
        control.z -= 0.25;
        const curve = new THREE.QuadraticBezierCurve3(a, control, b);
        const points: THREE.Vector3[] = [];
        for (let i = 1; i < 12; i++) {
          const t = i / 12;
          const point = curve.getPoint(t);
          if (i % 2 === 0) {
            const out = point.clone().sub(wrist).setZ(0).normalize();
            point.addScaledVector(out, 0.3 * (0.45 + 0.55 * Math.sin(Math.PI * t)) * (0.6 + 0.8 * TEETH[gap * 12 + i]!) * open);
          }
          points.push(point);
        }
        return points;
      };
      const outline: THREE.Vector3[] = [root, elbow, wrist];
      for (let gap = 0; gap < tips.length; gap++) outline.push(ends[gap]!, ...tattered(gap, gap + 1 < tips.length ? 0.3 : 0.15));
      outline.push(hip);

      // A membrana: triangulada na projeção de frente (x, y), com a profundidade de cada ponto.
      const skin = new THREE.BufferGeometry().setFromPoints(outline);
      skin.setIndex(
        THREE.ShapeUtils.triangulateShape(
          outline.map((p) => new THREE.Vector2(p.x, p.y)),
          [],
        ).flat(),
      );
      skin.computeVertexNormals();
      replace(membrane, skin);
      // O contorno: segmentos retos, para os dentes ficarem pontudos.
      replace(edge, brokenLine([...outline, outline[0]!], 0.045, 0.045));

      // Os veios em rachadura e as runas, nas frações de cada vão, logo à frente da membrana.
      const spot = (gap: number, u: number, s: number) => {
        const a = ends[gap]!.clone().sub(wrist);
        const b = ends[gap + 1]!.clone().sub(wrist);
        return wrist.clone().addScaledVector(a.lerp(b, s), u).add(forward);
      };
      replace(
        veins,
        mergeGeometries(
          CRACKS.map(({ gap, points }) =>
            brokenLine(
              points.map(([u, s]) => spot(gap, u, s)),
              0.035,
              0.012,
            ),
          ),
        ),
      );
      veinMaterial.color.copy(glow(0.25)).lerp(glow(0.95), eyes);
      runes.forEach((rune, i) => {
        const gap = Math.floor(i / RUNE_SPOTS.length);
        const [u, s] = RUNE_SPOTS[i % RUNE_SPOTS.length]!;
        replace(rune.mesh, runeGeometry(rune.glyph, spot(gap, u, s), 0.5 * Math.max(open, 0.05), 0.03, 0, side));
        // Com os olhos, todas a meia força; no rugido, chegam ao máximo em sequência.
        const full = clamp01(runesLit * RUNES_PER_WING - i);
        rune.material.color.set(COLOR.runeOff).lerp(glow(1.4), eyes).lerp(glow(3.2), full);
      });
    },
  };
}

/** A cauda, que desce por trás e se enrola de um lado, com espinhos no dorso. */
function tail(): THREE.Group {
  const group = new THREE.Group();
  const curve = path([0, -0.5, -0.4], [0.6, -1.3, -0.8], [2.0, -1.6, -0.5], [2.9, -1.1, 0.2], [3.0, -0.3, 0.6]);
  group.add(part(taperedTube(curve, (t) => lerp(0.5, 0.02, t)), COLOR.body));
  for (let k = 1; k < 10; k++) {
    const t = k / 11;
    const thorn = part(new THREE.ConeGeometry(0.1 * (1 - t) + 0.03, 0.4 * (1 - t) + 0.12, 8), COLOR.horn, 0.02);
    thorn.position.copy(curve.getPointAt(t)).add(new THREE.Vector3(0, lerp(0.45, 0.05, t), 0));
    group.add(thorn);
  }
  return group;
}

/** As mechas de fumaça etérea dos ombros: fitas escuras e translúcidas que sobem ondulando. */
function smoke(): { group: THREE.Group; drift(ms: number): void } {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: COLOR.smoke, transparent: true, opacity: 0.6, depthWrite: false });
  const wisps = [1, -1].flatMap((side) =>
    [0, 1].map((k) => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      group.add(mesh);
      return { mesh, side, k };
    }),
  );
  return {
    group,
    drift(ms) {
      const t = ms / 1000;
      for (const { mesh, side, k } of wisps) {
        const base = new THREE.Vector3((1.35 + 0.35 * k) * side, 2.6 + 0.1 * k, 0.2 - 0.3 * k);
        const points = Array.from({ length: 6 }, (_, i) => {
          const h = i / 5;
          const sway = Math.sin(t * 3 + i * 1.3 + k * 2) * 0.4 * h;
          return base.clone().add(new THREE.Vector3((0.5 * h + sway) * side, 2.4 * h, -0.3 * h));
        });
        mesh.geometry.dispose();
        mesh.geometry = taperedTube(new THREE.CatmullRomCurve3(points), (s) => 0.1 * Math.sin(Math.PI * Math.min(s * 1.3, 1)) + 0.008, 32, 8);
      }
    },
  };
}

export function buildLusacan(): Lusacan {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const { group: body, glowing } = torso();
  rig.add(body, tail(), haunch(1), haunch(-1), foreleg(1, glowing), foreleg(-1, glowing));
  // O pescoço, curto e erguido.
  const neck = tube(
    [
      [0, 2.6, 0.1],
      [0, 3.2, 0.3],
      [0, 3.7, 0.5],
    ],
    0.64,
    0.46,
    COLOR.body,
  );
  neck.scale.z = 0.85;
  rig.add(neck);
  const { group: headGroup, jaw, eyes } = head();
  headGroup.position.set(0, 3.95, 0.65);
  headGroup.scale.setScalar(1.55);
  rig.add(headGroup);
  const mouth = new THREE.Object3D();
  mouth.position.set(0, -0.32, 1.1);
  headGroup.add(mouth);
  const wings = [wing(1), wing(-1)];
  for (const { group } of wings) rig.add(group);
  const wisps = smoke();
  rig.add(wisps.group);

  return {
    root,
    mouth,
    pose(p) {
      // Sai do portal: vem de trás para a frente, inclinado (a cabeça passa primeiro), e se apruma ao sair.
      rig.position.set(0, lerp(-0.5, 0, p.emerge), lerp(-6, 0, p.emerge));
      rig.rotation.x = 0.45 * (1 - p.emerge);
      // Em repouso, a cabeça abaixa e o focinho desce para a câmera baixa (de ponta, ele não lê). O rugido joga a cabeça para trás.
      headGroup.rotation.x = 0.35 - 0.8 * p.headBack;
      jaw.rotation.x = 0.7 * p.jaw;
      eyes.color.copy(glow(lerp(0.15, 3, p.eyes)));
      glowing.color.copy(glow(0.2)).lerp(glow(2), p.eyes);
      for (const w of wings) w.set(p.wings, p.eyes, p.runes);
    },
    drift: wisps.drift,
  };
}
