// O sopro do Lusacan (spec 2026-12-09 §5.1): uma chama etérea que vem da boca na direção da câmera. Não é um feixe: é um cone que
// ondula e engrossa, com línguas que se enrolam em espiral em volta dele, um miolo branco-quente, o corpo violeta em faixas e
// brasas. Quando a frente passa da câmera, a tela vira o túnel da chama, visto de dentro na direção da boca.
// Depois a chama se desfaz em fumaça e brasas.
//
// O corpo, o miolo e as línguas são instâncias de um mesmo tubo unitário que o shader dobra ao longo do eixo (cada instância com o seu
// afastamento do eixo, largura, fase e torção). As cores vêm em degraus, guiadas por ruído. Tudo é função de `ms` (o relógio do vídeo),
// em 24 quadros por segundo: as brasas saem de sorteios feitos uma vez, com semente fixa.
//
// O túnel é o que a tela mostra durante a inversão: cada pedaço da tela tem de manter a luz média (o portão de flash conta qualquer
// balanço de 0,1 numa célula da grade 3 × 3). Por isso o corpo são faixas finas na volta e longas ao longo do eixo, com tons de luz
// parecida, e a frente passa da câmera antes da inversão.
import * as THREE from 'three';
import { DISSOLVE_MS, VIDEO } from './choreography.ts';
import { mulberry32 } from './random.ts';

export interface Flame {
  root: THREE.Group;
  update(ms: number): void;
}

/** Até onde o eixo vai, em múltiplos da distância da boca à câmera: a boca do cone passa bem além dela. */
const REACH = 1.25;
/** Onde a câmera fica no eixo (0 a boca, 1 o fim do eixo). */
const AT_CAMERA = 1 / REACH;
/** O raio do cone na boca e no fim do eixo. */
const R0 = 0.18;
const R1 = 5;
const TONGUES = 8;
const EMBERS = 320;

/**
 * A frente da chama no eixo, por ms desde o sopro (os pontos caem nos quadros). Sai rápida da boca; depois, a borda do cone varre
 * a tela uns 5° por quadro (de 9° a 35° de abertura, de 58 a 267 ms), para nenhuma célula da grade se cobrir de uma vez, em
 * nenhum dos cortes. Dois quadros antes da inversão a tela já está toda dentro do cone, e a frente passa da câmera (0,8) logo
 * antes dela: dali em diante, o que a câmera vê do túnel não muda de forma.
 */
const FRONT: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [17, 0.22],
  [58, 0.38],
  [100, 0.46],
  [142, 0.515],
  [183, 0.555],
  [225, 0.59],
  [267, 0.625],
  [308, 0.72],
  [345, 0.81],
  [420, 0.95],
  [500, 1.02],
];
const frontAt = (since: number) => {
  if (since <= 0) return 0;
  for (let i = 1; i < FRONT.length; i++) {
    const [t1, s1] = FRONT[i]!;
    const [t0, s0] = FRONT[i - 1]!;
    if (since <= t1) return s0 + ((s1 - s0) * (since - t0)) / (t1 - t0);
  }
  return FRONT[FRONT.length - 1]![1];
};

const radiusAt = (s: number) => R0 + (R1 - R0) * Math.max(s, 0) ** 1.3;
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

const COLOR = {
  dark: '#6a4bb8',
  violet: '#b48cff',
  lavender: '#e3d6ff',
  white: '#ffffff',
  smoke: '#140b26',
  ember: '#efe6ff',
} as const;

/** Os tons de cada parte: 0 o corpo, 1 o miolo, 2 as línguas. */
const TONE = { body: 0, core: 1, tongue: 2 } as const;

const VERTEX = /* glsl */ `
  attribute float aRho;
  attribute float aWidth;
  attribute float aPhase;
  attribute float aTwist;
  attribute float aLag;
  attribute float aTone;
  attribute float aAround;
  uniform vec3 uFrom;
  uniform vec3 uAxis;
  uniform vec3 uU;
  uniform vec3 uV;
  uniform float uFront;
  uniform float uCoreMax;
  uniform float uTime;
  uniform float uSway;
  uniform float uR0;
  uniform float uR1;
  varying float vS;
  varying float vA;
  varying float vAround;
  varying float vY;
  varying float vTone;
  float radiusAt(float s) { return uR0 + (uR1 - uR0) * pow(max(s, 0.0), 1.3); }
  // O meio da instância no ponto s do eixo: o eixo ondula (menos perto da câmera, para o túnel não sair de quadro) e as línguas giram
  // em espiral em volta dele.
  vec3 centerAt(float s) {
    float R = radiusAt(s);
    float sway = uSway * R * 0.14 * (1.0 - 0.75 * s);
    vec3 c = uFrom + uAxis * s + sway * (sin(s * 9.0 - uTime * 7.0 + aPhase) * uU + cos(s * 7.0 - uTime * 6.0 + aPhase * 1.3) * uV);
    float th = aPhase + aTwist * s * 6.2831853 - uTime * 1.4;
    return c + aRho * R * (cos(th) * uU + sin(th) * uV);
  }
  void main() {
    // A volta do tubo, de 0 a 1 sem salto (o atan saltaria de π a −π numa tira inteira de triângulos).
    float a = aAround * 6.2831853;
    float front = max(uFront - aLag, 0.0);
    // O miolo e as línguas param antes da câmera: de perto, cobririam a tela.
    if (aTone >= 1.0) front = min(front, uCoreMax);
    float s = position.y * front;
    float R = radiusAt(s);
    vec3 c = centerAt(s);
    // O anel de cada ponto fica de frente para a direção do próprio caminho (a espiral das línguas anda quase de lado): sem isso, os
    // anéis seguidos se sobrepõem e as faces brigam pela profundidade.
    vec3 tangent = normalize(centerAt(s + 0.004) - centerAt(max(s - 0.004, 0.0)));
    // A referência do anel: para as línguas, a direção do eixo para fora (a face de luz fica sempre do mesmo lado); para o corpo e o
    // miolo, um lado fixo do eixo.
    float th = aPhase + aTwist * s * 6.2831853 - uTime * 1.4;
    vec3 helper = aRho > 0.0 ? cos(th) * uU + sin(th) * uV : uU;
    vec3 n1 = normalize(helper - dot(helper, tangent) * tangent);
    vec3 n2 = cross(tangent, n1);
    float width = aWidth * R;
    if (aTone == 2.0) width *= pow(sin(3.14159265 * position.y), 0.6);
    else width *= 1.0 + 0.1 * sin(a * 5.0 + s * 14.0 - uTime * 9.0);
    vec3 p = c + width * (cos(a) * n1 + sin(a) * n2);
    vS = s;
    vA = a;
    vAround = aAround;
    vY = position.y;
    vTone = aTone;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uDissolve;
  uniform float uAtCamera;
  uniform vec3 uDark;
  uniform vec3 uViolet;
  uniform vec3 uLavender;
  uniform vec3 uWhite;
  uniform vec3 uSmoke;
  varying float vS;
  varying float vA;
  varying float vAround;
  varying float vY;
  varying float vTone;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // Ruído de valor, periódico em x (a volta do tubo): sem costura.
  float noise(vec2 p, float period) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float x0 = mod(i.x, period);
    float x1 = mod(i.x + 1.0, period);
    return mix(mix(hash(vec2(x0, i.y)), hash(vec2(x1, i.y)), u.x), mix(hash(vec2(x0, i.y + 1.0)), hash(vec2(x1, i.y + 1.0)), u.x), u.y);
  }
  void main() {
    float around = vAround;
    // Ao longo do eixo, em escala de perspectiva (o log da distância à câmera): as faixas ficam do mesmo tamanho na tela, de perto e
    // de longe, e correm para a câmera. O ruído é fino na volta e longo no eixo (raios, não manchas) e torcido (a espiral).
    float along = -log(max(uAtCamera + 0.04 - vS, 0.02)) * 1.6 - uTime * 2.4;
    float twist = vS * 12.0 + uTime * 1.2;
    float n = noise(vec2(around * 48.0 + twist, along), 48.0);
    vec3 color;
    if (vTone == 1.0) {
      color = n < 0.3 ? uLavender * 2.0 : uWhite * 3.2;
    } else if (vTone == 2.0) {
      // Duas faces chapadas, como no toon: a de luz e a de sombra.
      color = sin(vA) > 0.2 ? uLavender * 0.75 : uViolet * 0.95;
    } else {
      // Tons próximos em luz (do violeta-fundo ao branco baixo): as faixas correm sem fazer a média de cada pedaço da tela piscar.
      color = n < 0.3 ? uDark * 2.2 : n < 0.62 ? uViolet * 1.05 : n < 0.84 ? uLavender * 0.6 : uLavender * 0.75;
      // O fundo do túnel (perto da boca) é o branco-quente: de longe, as faixas seriam um chuvisco.
      color = mix(uWhite * 1.6, color, smoothstep(0.06, 0.28, vS));
    }
    // A chama se desfaz: os tons escurecem até a fumaça, por igual (um degrau de ruído apagaria pedaços inteiros de uma vez).
    color = mix(color, uSmoke, uDissolve);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** O tubo unitário: (cos a, s, sen a), com s de 0 (a boca) a 1 (a frente), e a volta (`aAround`, de 0 a 1). O shader põe cada instância no lugar. */
function unitTube(radial: number, segments: number): THREE.InstancedBufferGeometry {
  const positions: number[] = [];
  const around: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      positions.push(Math.cos(a), i / segments, Math.sin(a));
      around.push(j / radial);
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
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aAround', new THREE.Float32BufferAttribute(around, 1));
  geometry.setIndex(indices);
  return geometry;
}

/** As instâncias: o corpo, o miolo e as línguas, sorteadas uma vez. */
function instances(): Record<'aRho' | 'aWidth' | 'aPhase' | 'aTwist' | 'aLag' | 'aTone', number[]> {
  const random = mulberry32(211);
  const rows = [
    { aRho: 0, aWidth: 1, aPhase: 0, aTwist: 0, aLag: 0, aTone: TONE.body },
    { aRho: 0, aWidth: 0.07, aPhase: 1.7, aTwist: 0, aLag: 0.04, aTone: TONE.core },
    ...Array.from({ length: TONGUES }, (_, i) => ({
      // Por dentro da parede (afastamento + largura < 0,85): encostadas nela, as duas superfícies brigariam pela profundidade.
      aRho: 0.35 + random() * 0.3,
      aWidth: 0.1 + random() * 0.06,
      aPhase: (i / TONGUES) * Math.PI * 2,
      aTwist: 0.8 + random() * 0.8,
      aLag: random() * 0.1,
      aTone: TONE.tongue,
    })),
  ];
  const keys = ['aRho', 'aWidth', 'aPhase', 'aTwist', 'aLag', 'aTone'] as const;
  return Object.fromEntries(keys.map((key) => [key, rows.map((row) => row[key])])) as Record<(typeof keys)[number], number[]>;
}

/** As brasas, sorteadas uma vez: quando nascem, quanto vivem, de onde saem no eixo, a velocidade, o afastamento e o giro. */
const EMBER_PLAN = (() => {
  const random = mulberry32(307);
  return Array.from({ length: EMBERS }, () => ({
    born: VIDEO.breath + random() * (VIDEO.last - VIDEO.breath),
    life: 350 + random() * 350,
    s0: 0.05 + random() * 0.45,
    speed: 0.0007 + random() * 0.0009,
    rho: 0.2 + random() * 0.75,
    angle: random() * Math.PI * 2,
    spin: (random() - 0.5) * 0.006,
  }));
})();

/**
 * A chama da boca (`from`) na direção de `through` (a câmera no instante da inversão): o eixo passa por ela e segue além, e o cone é
 * largo o bastante ali para a câmera ficar dentro.
 */
export function buildFlame(from: THREE.Vector3, through: THREE.Vector3): Flame {
  const root = new THREE.Group();
  const axis = through.clone().sub(from).multiplyScalar(REACH);
  const direction = axis.clone().normalize();
  const helper = Math.abs(direction.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(direction, helper).normalize();
  const v = new THREE.Vector3().crossVectors(u, direction).normalize();
  const point = (s: number, rho: number, angle: number, out: THREE.Vector3) =>
    out
      .copy(from)
      .addScaledVector(axis, s)
      .addScaledVector(u, Math.cos(angle) * rho * radiusAt(s))
      .addScaledVector(v, Math.sin(angle) * rho * radiusAt(s));

  // O corpo, o miolo e as línguas.
  const geometry = unitTube(40, 96);
  for (const [key, values] of Object.entries(instances())) geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(values), 1));
  geometry.instanceCount = 2 + TONGUES;
  const uniforms = {
    uFrom: { value: from.clone() },
    uAxis: { value: axis },
    uU: { value: u },
    uV: { value: v },
    uFront: { value: 0 },
    uCoreMax: { value: AT_CAMERA - 0.2 },
    uTime: { value: 0 },
    uSway: { value: 1 },
    uR0: { value: R0 },
    uR1: { value: R1 },
    uDissolve: { value: 0 },
    uAtCamera: { value: AT_CAMERA },
    uDark: { value: new THREE.Color(COLOR.dark) },
    uViolet: { value: new THREE.Color(COLOR.violet) },
    uLavender: { value: new THREE.Color(COLOR.lavender) },
    uWhite: { value: new THREE.Color(COLOR.white) },
    uSmoke: { value: new THREE.Color(COLOR.smoke) },
  };
  const fire = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide }));
  fire.frustumCulled = false;
  root.add(fire);

  // As brasas: pontos claros que correm para a câmera, girando com a chama.
  const emberPositions = new Float32Array(EMBERS * 3);
  const emberGeometry = new THREE.BufferGeometry();
  emberGeometry.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const embers = new THREE.Points(
    emberGeometry,
    new THREE.PointsMaterial({ color: new THREE.Color(COLOR.ember).multiplyScalar(2.5), size: 4, sizeAttenuation: false }),
  );
  embers.frustumCulled = false;
  root.add(embers);
  const at = new THREE.Vector3();

  return {
    root,
    update(ms) {
      const since = ms - VIDEO.breath;
      root.visible = since >= 0;
      if (!root.visible) return;
      const front = frontAt(since);
      uniforms.uFront.value = front;
      uniforms.uTime.value = ms / 1000;
      // De dentro do túnel, o balanço do eixo levaria o fundo claro de um pedaço da tela a outro: amaina quando a frente chega.
      uniforms.uSway.value = 1 - 0.85 * clamp01((since - 150) / 200);
      uniforms.uDissolve.value = clamp01((ms - DISSOLVE_MS) / (VIDEO.last - DISSOLVE_MS));
      EMBER_PLAN.forEach((ember, i) => {
        const age = ms - ember.born;
        const s = ember.s0 + ember.speed * age;
        const alive = age >= 0 && age < ember.life && s < Math.min(front, AT_CAMERA - 0.03);
        point(s, ember.rho, ember.angle + ember.spin * age, at);
        emberPositions[i * 3] = alive ? at.x : 0;
        emberPositions[i * 3 + 1] = alive ? at.y : 0;
        emberPositions[i * 3 + 2] = alive ? at.z : -1000;
      });
      emberGeometry.getAttribute('position').needsUpdate = true;
    },
  };
}
