// A cena da cinemática do Juízo Final (spec 2026-12-09 §5): uma função pura do tempo. `update(ms)` põe tudo no lugar a partir de
// `ms` (desde o começo do VÍDEO), sem guardar nada do quadro anterior: dois `update` com o mesmo `ms` dão a mesma imagem, em qualquer
// ordem. Nada de `Math.random`, `Date.now` ou `performance.now`: o aleatório sai de `mulberry32`, com semente fixa.
//
// Até aqui: o céu, a lua, os 4 K que entram girando dos cantos e param em losango diante da lua, o portal e o Lusacan no plano de poder
// (tarefa 6, o quadro de estilo). A saída do portal, as asas abrindo, o rugido e a chama são da tarefa 7; até lá, o que leva ao plano
// de poder é provisório.
import * as THREE from 'three';
import type { Suit } from '@coringa/engine';
import { FINAL_JUDGMENT, type Cut } from '../../src/model/final-judgment.ts';
import { isRedSuit, suitPath } from '../../src/ui/cards/Suit.tsx';
import { buildLusacan } from './lusacan.ts';
import { buildPortal } from './portal.ts';
import { mulberry32 } from './random.ts';

export interface CinematicScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(ms: number): void;
}

/** As cores do jogo (`src/styles.css`) e as do Lusacan (spec §5.2). */
const COLOR = {
  tinta: '#17120f',
  papel: '#f1f0ea',
  vermelho: '#b8261c',
  skyTop: '#07050d',
  skyLow: '#241a40',
  star: '#d9ccff',
  moon: '#ece6f7',
  crater: '#cfc4e6',
  halo: '#b48cff',
} as const;

/** O centro do losango dos K e do portal. */
const CENTER = new THREE.Vector3(0, 1.4, 0);
/** A lua, grande e alta atrás de tudo: o losango fica diante dela, e as asas do Lusacan abrem em contraluz. */
const MOON = new THREE.Vector3(0, 3.6, -14);
const MOON_RADIUS = 8.3;
/** O losango dos K, diante da lua: em cima, à direita, embaixo e à esquerda (a ordem em que chegam). */
const DIAMOND = 4.3;
const KING_SUITS: readonly Suit[] = ['espadas', 'copas', 'paus', 'ouros'];
const KING_TARGETS = [
  new THREE.Vector3(0, CENTER.y + DIAMOND, 0),
  new THREE.Vector3(DIAMOND, CENTER.y, 0),
  new THREE.Vector3(0, CENTER.y - DIAMOND, 0),
  new THREE.Vector3(-DIAMOND, CENTER.y, 0),
];
/** De onde cada K vem: os quatro cantos, longe o bastante para começar fora de quadro nos dois cortes. */
const KING_CORNERS = [
  new THREE.Vector3(-15, 13, 3),
  new THREE.Vector3(15, 13, 3),
  new THREE.Vector3(15, -11, 3),
  new THREE.Vector3(-15, -11, 3),
];
const KING_FLIGHT_MS = 450;
const KING_SPINS = 1.5;
const KING_W = 1.7;
const KING_H = (KING_W * 7) / 5;

/** Os instantes da cena no relógio do vídeo. */
const at = (sceneMs: number) => sceneMs - FINAL_JUDGMENT.videoAt;
/** O plano de poder: o Lusacan fora do portal, asas abertas e olhos acesos (o quadro de estilo e o quadro parado). */
const POWER_MS = at(FINAL_JUDGMENT.emergeAt + 600);
/** O Lusacan diante do portal: um pouco à frente dos K, com a cabeça acima do redemoinho e as asas na área segura do 16:9. */
const LUSACAN_AT = new THREE.Vector3(0, -0.22, 1.2);
const LUSACAN_SCALE = 0.8;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

/** A câmera por corte: o 16:9 em plano aberto; o 9:16 mais afastado em ângulo, para o losango caber na largura. */
const CAMERAS: Record<Cut, { fov: number; z: number }> = {
  '16x9': { fov: 35, z: 20 },
  '9x16': { fov: 54, z: 21 },
};

function sky(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(260, 160, 1, 8);
  const position = geometry.getAttribute('position');
  const top = new THREE.Color(COLOR.skyTop);
  const low = new THREE.Color(COLOR.skyLow);
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const c = low.clone().lerp(top, clamp01((position.getY(i) + 30) / 90));
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.position.z = -70;
  return mesh;
}

function stars(): THREE.Group {
  const random = mulberry32(20261209);
  const group = new THREE.Group();
  for (const [count, size] of [
    [520, 1.6],
    [90, 2.6],
  ] as const) {
    const positions: number[] = [];
    for (let i = 0; i < count; i++) positions.push((random() - 0.5) * 240, (random() - 0.35) * 130, -65);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: COLOR.star, size, sizeAttenuation: false })));
  }
  return group;
}

/** Uma textura de canvas com um brilho radial (o halo da lua): branco no meio, transparente na borda. */
function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A lua cheia toon: o disco chapado, crateras em um tom só e o halo violeta. */
function moon(): THREE.Group {
  const group = new THREE.Group();
  group.position.copy(MOON);
  // As crateras foram desenhadas para uma lua de raio 3,2.
  const craters = new THREE.Group();
  craters.scale.setScalar(MOON_RADIUS / 3.2);
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(MOON_RADIUS * 2.6, MOON_RADIUS * 2.6),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: COLOR.halo, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.position.z = -0.2;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(MOON_RADIUS, 96), new THREE.MeshBasicMaterial({ color: COLOR.moon }));
  group.add(halo, disc, craters);
  const crater = new THREE.MeshBasicMaterial({ color: COLOR.crater });
  for (const [x, y, r] of [
    [-1.1, 0.9, 0.7],
    [0.9, -0.4, 1.0],
    [-0.5, -1.6, 0.45],
    [1.5, 1.4, 0.35],
  ] as const) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 48), crater);
    mesh.position.set(x, y, 0.01);
    craters.add(mesh);
  }
  return group;
}

/** A face do K da aparência padrão (Cordel): papel, a letra em Alfa Slab One e o naipe, desenhada num canvas. */
function kingTexture(suit: Suit): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 500;
  canvas.height = 700;
  const ctx = canvas.getContext('2d')!;
  const tone = isRedSuit(suit) ? COLOR.vermelho : COLOR.tinta;
  ctx.fillStyle = COLOR.papel;
  ctx.fillRect(0, 0, 500, 700);
  ctx.strokeStyle = COLOR.tinta;
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 482, 682);
  ctx.fillStyle = tone;
  ctx.font = '330px "Alfa Slab One"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('K', 250, 400);
  ctx.save();
  ctx.translate(250 - 90, 440);
  ctx.scale(7.5, 7.5);
  ctx.fill(new Path2D(suitPath(suit)));
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Uma placa de K: a face e uma borda de tinta logo atrás (o contorno das placas chapadas). */
function king(suit: Suit): THREE.Group {
  const group = new THREE.Group();
  const border = new THREE.Mesh(new THREE.PlaneGeometry(KING_W + 0.14, KING_H + 0.14), new THREE.MeshBasicMaterial({ color: '#07050c', side: THREE.DoubleSide }));
  border.position.z = -0.01;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(KING_W, KING_H), new THREE.MeshBasicMaterial({ map: kingTexture(suit), side: THREE.DoubleSide }));
  group.add(border, face);
  return group;
}

export function buildScene(cut: Cut): CinematicScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOR.skyTop);
  const { w, h } = { '16x9': { w: 16, h: 9 }, '9x16': { w: 9, h: 16 } }[cut];
  const camera = new THREE.PerspectiveCamera(CAMERAS[cut].fov, w / h, 0.1, 200);
  scene.add(sky(), stars(), moon());
  // Luz para o que é toon (o dragão): ambiente fria e uma luz baixa de frente, que dá os 3 tons. O recorte lavanda da lua mora no
  // material (`toonMaterial`), em degrau seco.
  scene.add(new THREE.AmbientLight('#5a4a8a', 0.9));
  const key = new THREE.DirectionalLight('#b9a6ff', 3);
  key.position.set(3, 2, 10);
  scene.add(key);

  const portal = buildPortal();
  portal.root.position.set(CENTER.x, CENTER.y, -0.4);
  scene.add(portal.root);
  const lusacan = buildLusacan();
  lusacan.root.position.copy(LUSACAN_AT);
  lusacan.root.scale.setScalar(LUSACAN_SCALE);
  scene.add(lusacan.root);
  const emergeMs = at(FINAL_JUDGMENT.emergeAt);

  const kings = KING_SUITS.map((suit) => {
    const plate = king(suit);
    scene.add(plate);
    return plate;
  });
  const landings = FINAL_JUDGMENT.kingsAt.map(at);

  return {
    scene,
    camera,
    update(ms: number) {
      kings.forEach((plate, i) => {
        const land = landings[i]!;
        const t = clamp01((ms - (land - KING_FLIGHT_MS)) / KING_FLIGHT_MS);
        const e = easeOutCubic(t);
        plate.position.lerpVectors(KING_CORNERS[i]!, KING_TARGETS[i]!, e);
        plate.rotation.set(0, (1 - e) * 0.6, (1 - e) * KING_SPINS * Math.PI * 2 * (i % 2 === 0 ? 1 : -1));
        // O baque da chegada: a placa cresce e assenta em 120 ms.
        const thud = clamp01((ms - land) / 120);
        plate.scale.setScalar(ms >= land ? 1 + 0.12 * (1 - thud) : 1);
      });
      // O portal: o anel acende depois do último K e o miolo rasga (provisório até a tarefa 7).
      portal.update(clamp01((ms - landings[3]!) / 500), ms);
      // O Lusacan sai e abre as asas até o plano de poder (provisório até a tarefa 7: sem o recorte do portal nem a animação em dois).
      lusacan.root.visible = ms >= emergeMs;
      const toPower = (from: number) => easeOutCubic(clamp01((ms - from) / (POWER_MS - from)));
      lusacan.pose({ emerge: toPower(emergeMs), wings: toPower(emergeMs + 150), jaw: 0, headBack: 0, eyes: toPower(POWER_MS - 150), runes: 0 });
      lusacan.drift(ms);
      // A câmera baixa avança devagar ao longo do vídeo (o empurrão do portal vem na tarefa 7).
      const { z } = CAMERAS[cut];
      camera.position.set(0, -0.6, z - 1.2 * clamp01(ms / 4_600));
      camera.lookAt(0, CENTER.y + 0.4, 0);
    },
  };
}
