// O Lusacan, dragão da noite (spec 2026-12-09 §5.2): de frente e simétrico como no logo LUSACAN (src/assets/lusacan), modelado em código
// e montado em hierarquia para animar por articulação. Corpo preto-violeta, asas de membrana com borda recortada, veios e runas violeta,
// olhos violeta, chifres em coroa, garras e cauda com espinhos.
//
// `pose(p)` põe tudo no lugar a partir de `p`, sem guardar nada da pose anterior: as asas (ossos e membrana) são refeitas a cada chamada,
// e a geometria velha é descartada.
import * as THREE from 'three';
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
  /** 0 apagados … 1 acesos. */
  eyes: number;
  /** 0 … 1, as runas das asas acendendo em sequência. */
  runes: number;
}

export interface Lusacan {
  root: THREE.Group;
  pose(p: LusacanPose): void;
}

const COLOR = {
  body: '#0d0a17',
  wing: '#1b1432',
  plate: '#2c2250',
  horn: '#211a38',
  bone: '#ddd5ec',
  vein: '#b48cff',
  runeOff: '#3b2b6b',
  membraneGlow: '#120a26',
} as const;

/** O violeta aceso; acima de 1, o bloom pega. */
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

/** O tronco: um torneado achatado na frente e atrás, com as placas do ventre. */
function torso(): THREE.Group {
  const group = new THREE.Group();
  const profile = [
    [0.01, -0.8],
    [0.55, -0.6],
    [0.95, 0],
    [1.22, 1.0],
    [1.15, 1.9],
    [0.78, 2.5],
    [0.5, 2.9],
    [0.01, 3.0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const chest = part(new THREE.LatheGeometry(profile, 32), COLOR.body);
  chest.scale.z = 0.72;
  group.add(chest);
  // As placas do ventre: arcos na frente, mais largos no peito.
  const widthAt = (y: number) => (y < 1 ? lerp(0.95, 1.22, y) : lerp(1.22, 0.78, (y - 1) / 1.5));
  for (let k = 0; k < 7; k++) {
    const y = -0.35 + k * 0.38;
    const r = widthAt(y) * 1.01;
    const points: V3[] = [];
    for (let s = 0; s <= 8; s++) {
      const a = lerp(0.3, 0.7, s / 8) * Math.PI;
      points.push([Math.cos(a) * r * 0.8, y + Math.sin(a) * 0.05, Math.sin(a) * r * 0.72 + 0.02]);
    }
    group.add(part(taperedTube(path(...points), (t) => 0.02 + 0.07 * Math.sin(Math.PI * t), 20, 6), COLOR.plate, 0.02));
  }
  return group;
}

interface Head {
  group: THREE.Group;
  jaw: THREE.Group;
  eyes: THREE.MeshBasicMaterial;
}

/** A cabeça: crânio, focinho, mandíbula articulada, dentes, olhos acesos e a coroa de chifres. */
function head(): Head {
  const group = new THREE.Group();
  const skull = part(new THREE.SphereGeometry(0.62, 28, 18), COLOR.body);
  skull.scale.set(1.05, 0.8, 1.15);
  group.add(skull);
  // O focinho, achatado e comprido, vindo para a câmera.
  const snout = tube(
    [
      [0, 0.0, 0.25],
      [0, -0.06, 0.85],
      [0, -0.14, 1.42],
    ],
    0.46,
    0.2,
    COLOR.body,
  );
  snout.scale.set(1.12, 0.66, 1);
  group.add(snout);
  // As sobrancelhas: duas cristas sobre os olhos, em V.
  for (const side of [1, -1]) {
    group.add(
      tube(
        [
          [0.1, 0.36, 0.72],
          [0.36, 0.32, 0.55],
          [0.6, 0.38, 0.28],
        ],
        0.09,
        0.03,
        COLOR.horn,
        side,
      ),
    );
  }
  // Os olhos: fendas inclinadas, acesas.
  const eyes = new THREE.MeshBasicMaterial({ color: glow(3) });
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), eyes);
    eye.scale.set(0.17, 0.065, 0.06);
    eye.position.set(0.33 * side, 0.2, 0.66);
    eye.rotation.z = -0.38 * side;
    group.add(eye);
  }
  // As narinas: dois filetes violeta na ponta do focinho.
  const nostril = new THREE.MeshBasicMaterial({ color: glow(0.7) });
  for (const side of [1, -1]) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), nostril);
    mesh.scale.set(0.06, 0.025, 0.03);
    mesh.position.set(0.12 * side, -0.02, 1.47);
    mesh.rotation.z = 0.5 * side;
    group.add(mesh);
  }
  // A coroa de chifres: os dois grandes para cima e para trás, os de lado, as pontas do meio e as das bochechas.
  const horns: ReadonlyArray<{ points: V3[]; r: number }> = [
    {
      points: [
        [0.32, 0.38, 0.12],
        [0.7, 1.0, -0.08],
        [0.9, 1.6, -0.42],
        [0.76, 2.15, -0.85],
      ],
      r: 0.17,
    },
    {
      points: [
        [0.55, 0.18, 0.0],
        [1.05, 0.48, -0.2],
        [1.5, 0.98, -0.42],
      ],
      r: 0.11,
    },
    {
      points: [
        [0.2, 0.46, 0.0],
        [0.3, 0.95, -0.22],
      ],
      r: 0.07,
    },
    {
      points: [
        [0.58, -0.18, 0.25],
        [1.0, -0.4, 0.05],
        [1.28, -0.5, -0.15],
      ],
      r: 0.08,
    },
  ];
  for (const side of [1, -1]) for (const { points, r } of horns) group.add(tube(points, r, 0, COLOR.horn, side));
  group.add(
    tube(
      [
        [0, 0.5, 0.02],
        [0, 1.1, -0.28],
      ],
      0.08,
      0,
      COLOR.horn,
    ),
  );
  // Os dentes de cima, na borda do focinho, e as presas.
  for (const side of [1, -1]) {
    for (let k = 0; k < 4; k++) {
      const big = k === 3;
      const tooth = part(new THREE.ConeGeometry(big ? 0.06 : 0.035, big ? 0.26 : 0.13, 8), COLOR.bone, 0.015);
      tooth.rotation.x = Math.PI;
      tooth.position.set((0.3 - k * 0.04) * side, -0.33, 0.65 + k * 0.2);
      group.add(tooth);
    }
  }
  // A mandíbula, articulada atrás da boca.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.28, 0.2);
  const lower = tube(
    [
      [0, -0.06, 0.0],
      [0, -0.16, 0.6],
      [0, -0.2, 1.12],
    ],
    0.34,
    0.15,
    COLOR.body,
  );
  lower.scale.set(1.08, 0.52, 1);
  jaw.add(lower);
  for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const tooth = part(new THREE.ConeGeometry(0.035, 0.12, 8), COLOR.bone, 0.015);
      tooth.position.set((0.25 - k * 0.04) * side, 0.04, 0.5 + k * 0.2);
      jaw.add(tooth);
    }
  }
  group.add(jaw);
  return { group, jaw, eyes };
}

/** Um braço com a mão de quatro garras. */
function arm(side: number): THREE.Group {
  const group = new THREE.Group();
  const shoulder: V3 = [1.0, 1.9, 0.3];
  const elbow: V3 = [1.75, 1.0, 1.05];
  const wrist: V3 = [1.5, 0.45, 1.95];
  group.add(tube([shoulder, [1.45, 1.5, 0.6], elbow], 0.34, 0.24, COLOR.body, side));
  group.add(tube([elbow, [1.7, 0.7, 1.5], wrist], 0.24, 0.17, COLOR.body, side));
  for (let k = 0; k < 4; k++) {
    const spread = (k - 1.5) * 0.22;
    const mid: V3 = [wrist[0] + spread * 0.8, wrist[1] - 0.12, wrist[2] + 0.45];
    const tip: V3 = [wrist[0] + spread, wrist[1] - 0.55, wrist[2] + 0.45];
    group.add(tube([wrist, mid, tip], 0.07, 0, COLOR.bone, side, 0.02));
  }
  return group;
}

/** Os pontos de uma asa (a direita; a esquerda espelha): a raiz nas costas, o cotovelo, o pulso, as pontas dos dedos e o quadril. */
interface WingFrame {
  root: V3;
  elbow: V3;
  wrist: V3;
  tips: readonly V3[];
  hip: V3;
}
const WING_OPEN: WingFrame = {
  root: [0.85, 2.4, -0.3],
  elbow: [3.0, 4.1, -0.65],
  wrist: [5.0, 5.6, -1.0],
  tips: [
    [8.3, 6.6, -1.3],
    [8.7, 4.3, -1.3],
    [7.8, 1.9, -1.2],
    [6.0, 0.2, -0.95],
  ],
  hip: [1.0, -0.1, -0.4],
};
const WING_FOLDED: WingFrame = {
  root: [0.85, 2.4, -0.3],
  elbow: [1.8, 3.6, -0.9],
  wrist: [1.6, 4.6, -1.3],
  tips: [
    [1.9, 1.2, -1.5],
    [1.7, 0.6, -1.45],
    [1.5, 0.1, -1.35],
    [1.3, -0.3, -1.2],
  ],
  hip: [1.0, -0.1, -0.4],
};
const RUNES_PER_WING = 6;

interface Wing {
  group: THREE.Group;
  set(open: number, runes: number): void;
}

/** Uma asa: ossos (úmero, antebraço, dedos), membrana de borda recortada, o contorno da membrana, os veios e as runas. */
function wing(side: number): Wing {
  const group = new THREE.Group();
  const boneMaterial = toonMaterial(COLOR.body);
  const bones = [{ r0: 0.24, r1: 0.18 }, { r0: 0.18, r1: 0.12 }, ...WING_OPEN.tips.map(() => ({ r0: 0.11, r1: 0.025 }))].map(({ r0, r1 }) => {
    const limb = withOutline(new THREE.Mesh(limbGeometry(r0, r1), boneMaterial), 0.035);
    group.add(limb);
    return limb;
  });
  // O polegar: uma garra no pulso, para cima.
  const thumb = tube(
    [
      [0, 0, 0],
      [0.12, 0.45, 0.1],
    ],
    0.08,
    0,
    COLOR.bone,
    side,
    0.02,
  );
  group.add(thumb);
  // A membrana tem um fundo violeta próprio: na contraluz da lua, ela se separa do corpo, que é quase preto.
  const membrane = new THREE.Mesh(new THREE.BufferGeometry(), toonMaterial(COLOR.wing, COLOR.membraneGlow));
  membrane.material.side = THREE.DoubleSide;
  const edge = new THREE.Mesh(new THREE.BufferGeometry(), INK);
  const veins = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: glow(0.75) }));
  group.add(membrane, edge, veins);
  // As runas: duas entre cada par de dedos, com material próprio para acender em sequência (as duas asas juntas, em espelho).
  const runes = Array.from({ length: RUNES_PER_WING }, (_, i) => {
    const material = new THREE.MeshBasicMaterial({ color: COLOR.runeOff });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    group.add(mesh);
    return { mesh, material, glyph: RUNE_GLYPHS[i % RUNE_GLYPHS.length]! };
  });
  const replace = (mesh: THREE.Mesh, geometry: THREE.BufferGeometry) => {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  };

  return {
    group,
    set(open: number, runesLit: number) {
      const at = (key: 'root' | 'elbow' | 'wrist' | 'hip') => v(mix(WING_FOLDED[key], WING_OPEN[key], open), side);
      const root = at('root');
      const elbow = at('elbow');
      const wrist = at('wrist');
      const hip = at('hip');
      const tips = WING_OPEN.tips.map((tip, k) => v(mix(WING_FOLDED.tips[k]!, tip, open), side));
      const joints: Array<[THREE.Vector3, THREE.Vector3]> = [[root, elbow], [elbow, wrist], ...tips.map((tip): [THREE.Vector3, THREE.Vector3] => [wrist, tip])];
      bones.forEach((bone, k) => placeBetween(bone, ...joints[k]!));
      thumb.position.copy(wrist);

      // A borda: do pulso às pontas, com recortes entre elas (puxados para o pulso), e da última ponta de volta ao quadril.
      const dips: THREE.Vector3[] = [];
      const scallop = (a: THREE.Vector3, b: THREE.Vector3, pull: number) => {
        const control = a.clone().add(b).multiplyScalar(0.5).lerp(wrist, pull);
        control.z -= 0.25;
        const points = new THREE.QuadraticBezierCurve3(a, control, b).getPoints(10);
        dips.push(points[5]!);
        return points.slice(1, -1);
      };
      const outline: THREE.Vector3[] = [root, elbow, wrist, tips[0]!];
      for (let k = 0; k + 1 < tips.length; k++) outline.push(...scallop(tips[k]!, tips[k + 1]!, 0.32), tips[k + 1]!);
      outline.push(...scallop(tips[tips.length - 1]!, hip, 0.18), hip);

      // A membrana: triangulada na projeção de frente (x, y), com a profundidade de cada ponto.
      const flat = outline.map((p) => new THREE.Vector2(p.x, p.y));
      const ring = THREE.ShapeUtils.isClockWise(flat) ? [...outline].reverse() : outline;
      const faces = THREE.ShapeUtils.triangulateShape(
        ring.map((p) => new THREE.Vector2(p.x, p.y)),
        [],
      );
      const skin = new THREE.BufferGeometry().setFromPoints(ring);
      skin.setIndex(faces.flat());
      skin.computeVertexNormals();
      replace(membrane, skin);

      // O contorno da membrana: um tubo fino de tinta pela borda toda.
      replace(edge, taperedTube(new THREE.CatmullRomCurve3(outline, true, 'centripetal'), () => 0.045, outline.length * 3, 5));

      // Os veios: de cada dedo (a 40% do pulso) ao fundo do recorte vizinho, logo à frente da membrana.
      const forward = new THREE.Vector3(0, 0, 0.08);
      replace(
        veins,
        mergeGeometries(
          dips.map((dip, k) => {
            const from = wrist.clone().lerp(tips[Math.min(k, tips.length - 1)]!, 0.4);
            const bend = from.clone().lerp(dip, 0.5).lerp(wrist, 0.12);
            return taperedTube(new THREE.QuadraticBezierCurve3(from.add(forward), bend.add(forward), dip.clone().add(forward)), (t) => lerp(0.04, 0.012, t), 10, 4);
          }),
        ),
      );

      // As runas, no meio da membrana entre dois dedos, a 45% e 70% do caminho do pulso.
      runes.forEach((rune, i) => {
        const pair = Math.floor(i / 2) % (tips.length - 1);
        const along = i % 2 === 0 ? 0.45 : 0.7;
        const a = wrist.clone().lerp(tips[pair]!, along);
        const b = wrist.clone().lerp(tips[pair + 1]!, along);
        replace(rune.mesh, runeGeometry(rune.glyph, a.lerp(b, 0.5).add(forward), 0.55 * open, 0.03, 0, side));
        // Acendem em sequência: cada uma no seu pedaço de `runes`.
        const lit = clamp01(runesLit * RUNES_PER_WING - i);
        rune.material.color.set(COLOR.runeOff).lerp(glow(2.6), lit);
      });
    },
  };
}

/** A cauda, que desce por trás e se enrola de um lado, com espinhos. */
function tail(): THREE.Group {
  const group = new THREE.Group();
  const curve = path([0, -0.5, -0.3], [0.5, -1.7, -0.7], [1.8, -2.4, -0.4], [2.7, -2.0, 0.3], [2.9, -1.2, 0.8]);
  group.add(part(taperedTube(curve, (t) => lerp(0.5, 0.02, t)), COLOR.body));
  for (let k = 1; k < 9; k++) {
    const t = k / 10;
    const spike = part(new THREE.ConeGeometry(0.1 * (1 - t) + 0.03, 0.35 * (1 - t) + 0.12, 8), COLOR.horn, 0.02);
    spike.position.copy(curve.getPointAt(t)).add(new THREE.Vector3(0, lerp(0.45, 0.05, t), 0));
    group.add(spike);
  }
  return group;
}

export function buildLusacan(): Lusacan {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  rig.add(torso(), tail(), arm(1), arm(-1));
  // O pescoço curva para a frente: a cabeça fica diante do peito, debruçada sobre a câmera.
  const neck = tube(
    [
      [0, 2.5, 0.0],
      [0, 3.4, 0.5],
      [0, 4.0, 1.3],
    ],
    0.74,
    0.5,
    COLOR.body,
  );
  neck.scale.z = 0.85;
  rig.add(neck);
  const { group: headGroup, jaw, eyes } = head();
  headGroup.position.set(0, 4.15, 1.55);
  headGroup.scale.setScalar(1.4);
  rig.add(headGroup);
  const wings = [wing(1), wing(-1)];
  for (const { group } of wings) rig.add(group);

  return {
    root,
    pose(p) {
      // Sai do portal: vem de trás e de baixo para a frente.
      rig.position.set(0, lerp(-2.5, 0, p.emerge), lerp(-5, 0, p.emerge));
      // Em repouso, a cabeça abaixa e o focinho desce para a câmera baixa (de ponta, ele não lê). O rugido joga a cabeça para trás.
      headGroup.rotation.x = 0.5 - 0.8 * p.headBack;
      jaw.rotation.x = 0.7 * p.jaw;
      eyes.color.copy(glow(lerp(0.15, 3, p.eyes)));
      for (const w of wings) w.set(p.wings, p.runes);
    },
  };
}
