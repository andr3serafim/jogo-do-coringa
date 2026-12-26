/**
 * Celestial 2, a Borboleta-azul, uma morfo (faixa 1: poeira de luz). De frente, as asas abertas de ponta a ponta da carta, pairando sobre
 * um lírio-d'água aceso num lago à noite. A luz vem do lírio, de baixo, e recorta a borda das asas em ciano. A asa é um relevo: as nervuras
 * levantam a membrana, e o azul muda com a inclinação, como na morfo de verdade; por cima, as escamas em fileiras. Família de cor:
 * azul-cobalto e ciano sobre verde-petróleo. Juncos escuros nos lados, névoa sobre a água e bokeh.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { el, film, mix, move, place, ramp, ribbon, spine } from '../egito/comum.ts';
import { bulk, comb, fur, hexOf, lighting, limb, linearOf, mass, sleek, within, type Vec } from '../pelo.ts';
import { dots } from '../tecido.ts';
import { calmMask } from './ceu.ts';

const P = 'c02';

/** O centro do corpo e a escala das asas. */
const AT: Pt = [150, 214];
const S = 0.88;
/** A fonte de luz: o lírio. */
const LILY: Pt = [126, 352];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** A asa anterior e a posterior da esquerda, com o tórax em (0, 0), por curvas de Bézier; a direita é o espelho. */
const FORE: Pt[] = [[2, -6], [-20, -40], [-70, -86], [-118, -96], [-134, -98], [-142, -88], [-138, -74], [-132, -50], [-116, -24], [-96, -8], [-70, 8], [-30, 8], [2, 2]];
const HIND: Pt[] = [[2, 4], [-24, 4], [-70, 2], [-100, 14], [-118, 22], [-118, 48], [-100, 62], [-80, 78], [-46, 80], [-24, 64], [-10, 52], [-2, 26], [2, 10]];
/** As nervuras: as duas hastes que fecham a célula e os ramos que saem dela até a borda. */
const FORE_VEINS: Pt[][] = [
  [[-2, -6], [-30, -33], [-60, -57], [-92, -80], [-121, -93]],
  [[-60, -57], [-84, -72], [-110, -82], [-136, -82]],
  [[-63, -52], [-90, -62], [-114, -66], [-135, -65]],
  [[-65, -44], [-90, -50], [-110, -50], [-126, -47]],
  [[-2, -2], [-32, -15], [-62, -31], [-90, -34], [-115, -29]],
  [[-60, -57], [-64, -51], [-65, -43], [-62, -31]],
  [[-48, -23], [-70, -21], [-88, -17], [-103, -13]],
  [[-26, -12], [-48, -6], [-70, -3], [-86, -2]],
  [[-2, 0], [-26, 0], [-46, 3], [-60, 4.6]],
];
const HIND_VEINS: Pt[][] = [
  [[-2, 6], [-30, 10], [-62, 14], [-104, 17]],
  [[-34, 12], [-64, 22], [-90, 28], [-113, 31]],
  [[-46, 20], [-72, 32], [-92, 42], [-110, 50]],
  [[-2, 8], [-22, 20], [-46, 34], [-72, 50], [-92, 67]],
  [[-34, 12], [-46, 20], [-50, 27], [-46, 34]],
  [[-34, 27], [-48, 44], [-60, 60], [-66, 74]],
  [[-21, 19.4], [-30, 38], [-38, 56], [-42, 73]],
  [[-4, 12], [-12, 28], [-18, 44], [-22, 60]],
];
/** Pontos na borda de fora, para as pintas brancas da margem negra. */
const EDGE: Pt[] = [[-130, -84], [-133, -70], [-127, -54], [-117, -38], [-104, -22], [-106, 22], [-110, 40], [-100, 58], [-82, 70], [-60, 74]];

/** O azul da morfo, do ângulo escuro ao que devolve a luz inteira. */
const BLUES = (['#02040c', '#060c30', '#0b1f86', '#0f3cc8', '#1a78f0', '#42b4ff', '#97e6ff', '#eafdff'] as const).map(linearOf);
const blueAt = (e: number): Vec => {
  const t = clamp(e, 0, 0.999) * (BLUES.length - 1);
  const i = Math.floor(t);
  const [a, b, k] = [BLUES[i]!, BLUES[i + 1]!, t - i];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const ROOT = ramp([[0, 0.76], [0.2, 0.68], [0.45, 0.57], [0.75, 0.44], [1, 0.32]]);

/** Uma cadeia de Béziers cúbicas em pontos. */
const flat = (c: readonly Pt[], per = 16): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i + 3 < c.length; i += 3) {
    for (let k = 0; k < per; k++) {
      const [t, u] = [k / per, 1 - k / per];
      const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([0, 1].map((q) => w.reduce((s, v, j) => s + v * c[i + j]![q as 0 | 1], 0)) as unknown as Pt);
    }
  }
  out.push(c.at(-1)!);
  return out;
};
const toLine = (line: readonly Pt[], x: number, y: number): number => {
  let d = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
    const t = clamp(((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1));
    d = Math.min(d, (x - a[0] - vx * t) ** 2 + (y - a[1] - vy * t) ** 2);
  }
  return Math.sqrt(d);
};

interface Sheet {
  outline: Pt[];
  veins: Pt[][];
  /** O quanto o ponto está dentro da asa (negativo fora) e o quanto está dentro do azul. */
  inside: (x: number, y: number) => number;
  core: (x: number, y: number) => number;
  /** A distância à nervura mais perto e qual é ela. */
  vein: (x: number, y: number) => [number, number];
}

/** Uma asa: o contorno, com a borda de fora em ondas de nervura a nervura, e as distâncias de que a pintura precisa. */
function sheet(shape: readonly Pt[], veins: readonly Pt[][]): Sheet {
  const lines = veins.map((v) => spine(v, 14).map((k): Pt => k.p));
  // A ponta da asa é lisa: a onda começa na segunda nervura.
  const ends = veins.slice(shape === FORE ? 2 : 0).map((v) => v.at(-1)!);
  const raw = flat(shape);
  const outline = raw.map(([x, y]): Pt => {
    const d = Math.min(...ends.map((e) => Math.hypot(e[0] - x, e[1] - y)));
    const l = Math.hypot(x, y) || 1;
    const dip = d < 15 && l > 58 ? Math.sin((Math.PI * d) / 15) ** 2 * 1.3 : 0;
    return [x - (x / l) * dip, y - (y / l) * dip];
  });
  const loop = [...outline, outline[0]!];
  const inside = (x: number, y: number): number => (within(outline, x, y) ? 1 : -1) * toLine(loop, x, y);
  return {
    outline,
    veins: lines,
    inside,
    core: (x, y) => inside(x / 0.85, y / 0.85) * 0.85,
    vein: (x, y) => {
      let [d, n] = [1e9, 0];
      lines.forEach((line, i) => { const q = toLine(line, x, y); if (q < d) [d, n] = [q, i]; });
      return [d, n];
    },
  };
}
const FORE_SHEET = sheet(FORE, FORE_VEINS);
const HIND_SHEET = sheet(HIND, HIND_VEINS);

function draw() {
  const r = rng(2020);
  const [ax, ay] = AT;
  const dust = film(`${P}-grao`, 22, 0.08);
  let defs0 = '';

  // ---- as asas, cada uma pintada no lugar: a luz do lírio não é a mesma dos dois lados
  const toCard = (s: 1 | -1, [x, y]: Pt): Pt => [ax - s * x * S * -1, ay + y * S];
  const trace = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  const wingAt = (sh: Sheet, s: 1 | -1, hind: boolean): { body: string; rim: string; d: string } => {
    const id = `${P}-${hind ? 'post' : 'ant'}${s > 0 ? 'e' : 'd'}`;
    const d = trace(sh.outline.map((p) => toCard(s, p)));
    defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    // A membrana sobe até a nervura e afunda no meio da célula.
    const height = (x: number, y: number): number => {
      const [q] = sh.vein(x, y);
      return 1.1 * Math.exp(-((q / 1.3) ** 2)) + 2.2 * Math.exp(-q / 6.5) + (hind ? 0.02 : 0.03) * -Math.abs(y + (hind ? -34 : 44));
    };
    /** O brilho do ponto, de 0 (negro) a 1 (o clarão), e o quanto ele é margem. */
    const shine = (x: number, y: number): number => {
      const k = 1.1;
      const [q, n] = sh.vein(x, y);
      const g: Pt = [(height(x + k, y) - height(x - k, y)) / (2 * k), (height(x, y + k) - height(x, y - k)) / (2 * k)];
      const [cx, cy] = toCard(s, [x, y]);
      const to: Vec = [LILY[0] - cx, LILY[1] - 10 - cy, 70];
      const l = Math.hypot(...to);
      const m = Math.hypot(g[0], g[1], 1);
      // A normal, com o x espelhado do lado direito.
      const lift = (-g[0] * s * to[0] - g[1] * to[1] + to[2]) / (m * l) - to[2] / l;
      const rad = Math.hypot(x + 6, y) / 140;
      // O clarão: um arco que atravessa as células e se quebra em cada nervura.
      const step = ((n * 37) % 11) / 11 - 0.5;
      const phase = (hind ? Math.hypot(x + 2, y - 4) / 100 : Math.hypot(x + 4, y + 2) / 150) + step * 0.09;
      const flash = Math.exp(-(((phase - (hind ? 0.62 : 0.44)) / 0.09) ** 2)) * (hind ? 0.1 : 0.25) + Math.exp(-(((phase - 0.8) / 0.07) ** 2)) * 0.06;
      const near = 0.12 * Math.exp(-((l / 150) ** 2));
      const blue = ROOT(rad) + lift * 0.27 + flash + near + step * 0.04 + (hind ? 0.03 : 0) - 0.07 * Math.exp(-((q / 0.9) ** 2));
      // A margem negra entra no azul pelas nervuras, com a beira de escamas soltas.
      const edge = sh.core(x, y) - 2.6 * Math.exp(-((q / 2.2) ** 2)) + Math.sin(x * 1.7 + y * 0.9) * 0.3 + Math.sin(y * 2.1 - x) * 0.25;
      const dark = 1 - smoothstep(-1.6, 2.6, edge);
      const velvet = 0.055 + lift * 0.26 + near * 0.6;
      let e = blue * (1 - dark) + velvet * dark;
      // A anterior faz sombra na posterior.
      if (hind) e *= 1 - 0.8 * Math.exp(-Math.max(0, -FORE_SHEET.inside(x, y)) / 6.5);
      // A sombra do corpo na raiz.
      e *= 1 - 0.7 * Math.exp(-(((Math.abs(x) - 4) / 5) ** 2)) * (x > -14 ? 1 : 0);
      return e;
    };
    // As pintas brancas da margem: ovais lisas, com a beira de escamas azuis.
    const spots = EDGE.map(([px, py], i) => {
      if ((i > 4) !== hind) return '';
      const [cx, cy] = toCard(s, [px * 0.93, py * 0.93]);
      const R = i % 3 === 0 ? 2.7 : 2.1;
      const tilt = (Math.atan2(py, px * s) * 180) / Math.PI;
      const oval = (k: number, fill: string, o: number): string => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(R * 0.84 * k)}" ry="${f(R * k)}" transform="rotate(${f(tilt)} ${f(cx)} ${f(cy)})" fill="${fill}" fill-opacity="${o}"/>`;
      return oval(1.36, '#1746c8', 0.55) + oval(1, '#bfe6f6', 1) + oval(0.62, '#ffffff', 0.9);
    }).join('');
    const box = sh.outline.reduce((b, [x, y]) => [Math.min(b[0]!, x), Math.min(b[1]!, y), Math.max(b[2]!, x), Math.max(b[3]!, y)], [0, 0, 0, 0]);
    const [ca, cb] = [toCard(s, [box[0]!, box[1]!]), toCard(s, [box[2]!, box[3]!])];
    const back = (cx: number, cy: number): Pt => [((cx - ax) * s) / S, (cy - ay) / S];
    const under = dots({
      box: [Math.min(ca[0], cb[0]), ca[1], Math.max(ca[0], cb[0]), cb[1]],
      step: 1.5,
      tones: 5,
      haze: `${P}-membrana`,
      at: (cx, cy) => {
        const [x, y] = back(cx, cy);
        if (sh.inside(x, y) < -2.5) return undefined;
        return blueAt(shine(x, y) * 0.86);
      },
    });
    // As escamas, em fileiras que abrem da raiz: cada uma um traço curto, com a luz dela.
    const q = rng(hind ? 61 : 60 + s);
    const tones = new Map<string, string>();
    for (let rho = 8, row = 0; rho < 168; rho += 1.55, row++) {
      const dt = 1.28 / rho;
      for (let a = Math.PI * 0.5; a < Math.PI * 1.75; a += dt) {
        const t = a + (row % 2) * dt * 0.5;
        const [x, y] = [Math.cos(t) * rho, Math.sin(t) * rho + (hind ? 5 : 0)];
        if (sh.inside(x, y) < 0.7) continue;
        const e = shine(x, y) + between(q, -0.042, 0.042);
        const c = hexOf(blueAt(Math.round(e * 34) / 34));
        const [cx, cy] = toCard(s, [x, y]);
        tones.set(c, (tones.get(c) ?? '') + `M${f(cx)} ${f(cy)}l${f(Math.cos(t) * 0.95 * s)} ${f(Math.sin(t) * 0.95)}`.replace(/ -/g, '-').replace(/(^|[^\d.])0\./g, '$1.'));
      }
    }
    const scales = `<g fill="none" stroke-width=".9" stroke-linecap="round">${[...tones].map(([c, p]) => `<path d="${p}" stroke="${c}"/>`).join('')}</g>`;
    // A nervura: um fio escuro com a luz do lírio do lado de baixo.
    const nerves = sh.veins
      .map((v) => {
        const k = spine(v.map((p) => toCard(s, p)), 16);
        const thick = ramp([[0, 0.28], [0.12, 0.44], [0.6, 0.32], [1, 0.22]]);
        return el(ribbon(k, thick), 'fill="#040a2a" fill-opacity=".85"') + el(ribbon(k.map((n) => ({ ...n, p: [n.p[0], n.p[1] + 0.55] as Pt })), (u) => thick(u) * 0.4), 'fill="#9fe4ff" fill-opacity=".45"');
      })
      .join('');
    // A franja: riscos curtos na beira de fora.
    let fringe = '';
    const out = sh.outline.filter(([x, y]) => (hind ? x < -24 && y > 16 : x < -92 && y > -84));
    out.forEach(([x, y], i) => {
      const n = out[i + 1];
      if (!n) return;
      const l = Math.hypot(x, y);
      const long = Math.hypot(n[0] - x, n[1] - y);
      for (let j = 0; j < long; j += 1.5) {
        const p = toCard(s, [x + ((n[0] - x) * j) / long, y + ((n[1] - y) * j) / long]);
        const m = between(q, 0.5, 1.2);
        fringe += `M${f(p[0])} ${f(p[1])}l${f((x / l) * m * s)} ${f((y / l) * m)}`;
      }
    });
    const lower = sh.outline.filter(([x, y]) => (hind ? x < -24 && y > 14 : x < -94 && y > -76)).map((p) => toCard(s, p));
    return {
      d,
      body: `<path d="${fringe}" fill="none" stroke="#1c2a52" stroke-width=".55" stroke-linecap="round"/><g clip-path="url(#${id})">${under}${scales}${nerves}${spots}</g>`,
      rim: ribbon(spine(lower.filter((_, i) => i % 2 === 0), 60), (u) => 0.58 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 1.1),
    };
  };
  const hl = wingAt(HIND_SHEET, 1, true);
  const hr = wingAt(HIND_SHEET, -1, true);
  const fl = wingAt(FORE_SHEET, 1, false);
  const fr = wingAt(FORE_SHEET, -1, false);

  // ---- o corpo: cabeça, tórax com pelo e abdome em anéis
  const rings = (y: number): number => Math.cos(((y - 214) / 4.6) * Math.PI * 2);
  const body = bulk([mass([150, 203.4, 2], [7, 10.6, 8]), limb([[150, 211, 0, 3.6], [150, 220, 1.6, 5.2], [150, 232, 1.4, 4.9], [150, 243, 0.6, 3.5], [150, 250, 0, 1.9]]), mass([150, 191.4, 3], [4.7, 4.3, 5])], { join: 2, fold: 3 });
  const light = lighting(body, [
    { dir: [-0.5, 0.86, 0.1], color: [1.4, 3.4, 3.6], wrap: 0.05, rim: 4, tight: 1.2, shadow: 0 },
    { dir: [-0.94, 0.1, 0.34], color: [0.2, 0.6, 1.5], wrap: 0.1, shadow: 0 },
    { dir: [0.94, 0.1, 0.34], color: [0.14, 0.42, 1.2], wrap: 0.1, shadow: 0 },
    { dir: [-0.1, -0.7, 0.7], color: [0.5, 0.6, 0.8], wrap: 0.1, gloss: 0.3, shadow: 0.3 },
  ], [0.1, 0.12, 0.2]);
  const down = comb([[[150, 186], [150, 214], [150, 252]], [[146, 192], [142, 206], [145, 220], [147, 250]], [[154, 192], [158, 206], [155, 220], [153, 250]]]);
  const HAIR = linearOf('#39405a');
  const abdomenCoat = sleek({
    seed: 31, body, light, comb: down, haze: `${P}-corpo`, box: [142, 210, 158, 254],
    where: (x, y) => body.edge(x, y) < 0 && y > 211,
    tint: (x, y) => { const k = 0.14 + 0.86 * smoothstep(-0.75, 0.3, rings(y - (x - 150) ** 2 * 0.03)); return [HAIR[0] * k, HAIR[1] * k, HAIR[2] * k]; },
    length: () => 1.5, gap: 0.62, width: 0.34, wild: 0.2, lift: 0.1, vary: 0.24,
  });
  const chestCoat = fur({
    seed: 32, body, light, comb: down, haze: `${P}-corpo`, box: [140, 190, 160, 219],
    where: (x, y) => body.edge(x, y) < 0.2 && y > 194 && y < 214.5,
    tint: () => HAIR, length: () => 4.4, gap: 1.15, slim: 1 / 10, strands: 3, wild: 0.26, lift: 0.5, vary: 0.24, deep: 0.36,
  });
  // As antenas afinam da maça para a cabeça, em anéis.
  const antenna = (s: 1 | -1): string => {
    const k = spine([[150 + s * 1.8, 188], [150 + s * 6.4, 172], [150 + s * 12.4, 158.6], [150 + s * 19.6, 149]], 40);
    const w = ramp([[0, 0.62], [0.78, 0.5], [0.9, 1.1], [0.97, 1.35], [1, 0.7]]);
    return el(ribbon(k, (u) => w(u) + 0.3), 'fill="#01060a" fill-opacity=".8"') + el(ribbon(k, w), 'fill="#3a3a46"') + el(ribbon(k, (u) => w(u) * 0.4, -0.7 * s), 'fill="#7fd6e4" fill-opacity=".75"') + el(k.filter((_, i) => i % 2 && i < 32).map((n) => `M${f(n.p[0] - n.n[0] * 0.6)} ${f(n.p[1] - n.n[1] * 0.6)}L${f(n.p[0] + n.n[0] * 0.6)} ${f(n.p[1] + n.n[1] * 0.6)}`).join(''), 'stroke="#05080c" stroke-width=".35"');
  };
  const eye = (s: 1 | -1): string => {
    const x = 150 + s * 3.3;
    return `<ellipse cx="${f(x)}" cy="190.8" rx="2.5" ry="3" fill="#0a0709"/><ellipse cx="${f(x)}" cy="190.8" rx="2.2" ry="2.7" fill="url(#${P}-olho)"/><ellipse cx="${f(x - 0.6)}" cy="189.5" rx=".6" ry=".5" fill="#e6fbff" fill-opacity=".9"/><path d="M${f(x - 1.4)} 192.6Q${f(x)} 193.9 ${f(x + 1.4)} 192.4" fill="none" stroke="#7fe8ee" stroke-width=".4" stroke-opacity=".8"/>`;
  };
  const headD = 'M150 186.4C153.4 186.4 155.2 188.6 155 191.4C154.8 194.4 152.8 196.4 150 196.4C147.2 196.4 145.2 194.4 145 191.4C144.8 188.6 146.6 186.4 150 186.4Z';
  // Os anéis do abdome: o sulco escuro e, embaixo dele, o fio de luz.
  const belt = (dy: number): string => [219, 223.8, 228.6, 233.4, 238, 242.4, 246.4].map((y) => { const h = Math.max(0.6, -body.edge(150, y)) * 0.94; return `M${f(150 - h)} ${f(y + dy - 0.8)}Q150 ${f(y + dy + 1.7)} ${f(150 + h)} ${f(y + dy - 0.8)}`; }).join('');
  const rungs = el(belt(0), 'fill="none" stroke="#04060e" stroke-width="1.1" stroke-opacity=".75"') + el(belt(0.9), 'fill="none" stroke="#8ab8e0" stroke-width=".35" stroke-opacity=".6"');
  const palps = el('M148.6 187.4C147.4 185.8 147.4 183.8 148.4 182.6C149.6 183.6 150 185.6 149.8 187.2ZM151.4 187.4C152.6 185.8 152.6 183.8 151.6 182.6C150.4 183.6 150 185.6 150.2 187.2Z', 'fill="#39404e"');
  const head = antenna(-1) + antenna(1) + palps + el(headD, `fill="url(#${P}-cabeca)"`) + eye(-1) + eye(1);

  // ---- o lírio: pétalas em concha, uma a uma, com a luz por dentro
  const [lx, ly] = LILY;
  let petals = 0;
  /** Uma pétala de comprimento `len`: a concha, a dobra do meio, os fios e a beira acesa. `near` = as da frente, claras; as de trás, translúcidas. */
  const petal = (base: Pt, deg: number, len: number, w: number, near: number, curl = 0): string => {
    const id = `${P}-t${petals++}`;
    const m = place(base[0], base[1], deg);
    const c = curl;
    const d = move(`M0 0C${f(-w * 0.5)} ${f(-len * 0.08)} ${f(-w * 1.06)} ${f(-len * 0.36)} ${f(-w * 0.94 + c)} ${f(-len * 0.62)}C${f(-w * 0.7 + c)} ${f(-len * 0.84)} ${f(-w * 0.2 + c * 1.6)} ${f(-len * 0.94)} ${f(c * 2)} ${f(-len)}C${f(w * 0.3 + c * 1.6)} ${f(-len * 0.92)} ${f(w * 0.76 + c)} ${f(-len * 0.82)} ${f(w * 0.94 + c)} ${f(-len * 0.6)}C${f(w * 1.04)} ${f(-len * 0.34)} ${f(w * 0.5)} ${f(-len * 0.08)} 0 0Z`, m);
    const tip = move(`M${f(c * 2)} ${f(-len)}L0 0`, m).match(/-?[\d.]+/g)!.map(Number);
    defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath><linearGradient id="${id}-g" gradientUnits="userSpaceOnUse" x1="${f(base[0])}" y1="${f(base[1])}" x2="${f(tip[0]!)}" y2="${f(tip[1]!)}"><stop offset="0" stop-color="${mix('#8ff6ea', '#ffffff', near)}"/><stop offset=".34" stop-color="${mix('#44b8b8', '#f2fffc', near)}"/><stop offset=".72" stop-color="${mix('#23808a', '#bdf6f0', near)}"/><stop offset="1" stop-color="${mix('#86e2de', '#ffffff', near)}"/></linearGradient>`;
    let threads = '';
    for (const k of [-0.72, -0.44, -0.2, 0.2, 0.44, 0.72]) threads += move(`M${f(k * w * 0.2)} ${f(-len * 0.08)}C${f(k * w * 0.9)} ${f(-len * 0.3)} ${f(k * w * 0.9 + c)} ${f(-len * 0.64)} ${f(k * w * 0.24 + c * 1.8)} ${f(-len * 0.95)}`, m);
    const half = move(`M0 0C${f(w * 0.12)} ${f(-len * 0.3)} ${f(w * 0.12 + c)} ${f(-len * 0.7)} ${f(c * 2)} ${f(-len)}C${f(w * 0.3 + c * 1.6)} ${f(-len * 0.92)} ${f(w * 0.76 + c)} ${f(-len * 0.82)} ${f(w * 0.94 + c)} ${f(-len * 0.6)}C${f(w * 1.04)} ${f(-len * 0.34)} ${f(w * 0.5)} ${f(-len * 0.08)} 0 0Z`, m);
    return (
      el(d, `fill="#022024" fill-opacity=".55" filter="url(#${P}-b1)" transform="translate(0 .8)"`) +
      el(d, `fill="url(#${id}-g)"`) +
      `<g clip-path="url(#${id})">${el(half, `fill="${mix('#0c4a58', '#3aa4ac', near)}" fill-opacity="${f(0.34 - 0.06 * near)}" filter="url(#${P}-b1)"`)}` +
      el(threads, `fill="none" stroke="${mix('#8ff0e6', '#58b8bc', near)}" stroke-width=".3" stroke-opacity=".55"`) +
      el(d, `fill="none" stroke="${mix('#8ff4ea', '#ffffff', near)}" stroke-width="1.3" stroke-opacity=".85" filter="url(#${P}-b05)"`) + '</g>'
    );
  };
  const flowerBack = ([[-58, 31, 6.4], [58, 31, 6.4], [-32, 34, 7], [32, 34, 7], [0, 36, 7.2]] as const).map(([a, l, w]) => petal([lx, ly + 2], a, l, w, 0.12, 0)).join('');
  const flowerMid = ([[-72, 31, 6.4], [72, 31, 6.4], [-46, 30, 6.8], [46, 30, 6.8], [-17, 31, 6.6], [17, 31, 6.6]] as const).map(([a, l, w]) => petal([lx, ly + 3.4], a, l, w, 0.62, a < 0 ? -0.6 : 0.6)).join('');
  const flowerFront = ([[-86, 32, 5.6], [86, 32, 5.6], [-58, 24, 6.6], [58, 24, 6.6], [-24, 19, 6.8], [24, 19, 6.8], [0, 15, 6.6]] as const).map(([a, l, w]) => petal([lx, ly + 6], a, l, w, 1, a < 0 ? -1 : a > 0 ? 1 : 0)).join('');
  let stamens = '';
  for (let i = 0; i < 17; i++) {
    const a = ((-46 + i * 5.75) * Math.PI) / 180;
    const l = 12.5 + 3.4 * Math.cos(i * 2.4);
    const [x, y] = [lx + Math.sin(a) * l, ly - 3 - Math.cos(a) * l];
    stamens += `<path d="M${f(lx + Math.sin(a) * 2)} ${f(ly)}Q${f(lx + Math.sin(a) * l * 0.4)} ${f(ly - 3 - l * 0.7)} ${f(x)} ${f(y)}" fill="none" stroke="#e09a30" stroke-width=".9"/><ellipse cx="${f(x)}" cy="${f(y)}" rx=".95" ry="1.5" transform="rotate(${f((a * 180) / Math.PI)} ${f(x)} ${f(y)})" fill="#ffe08a"/><circle cx="${f(x - 0.25)}" cy="${f(y - 0.4)}" r=".4" fill="#fffbe0"/>`;
  }

  /** Uma folha de lírio boiando: o disco com o corte, a espessura, os raios e as gotas. */
  const pad = (cx: number, cy: number, rx: number, ry: number, cut: number, lit: number): string => {
    const id = `${P}-f${petals++}`;
    const at = (a: number, k: number): Pt => [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
    const [a0, a1] = [cut + 0.13, cut + Math.PI * 2 - 0.13];
    const q = rng(Math.round(cx * 7 + cy));
    const wave = between(q, 0, 6);
    const ring = Array.from({ length: 97 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 96; const end = 1 - 0.1 * Math.exp(-Math.min(i, 96 - i) / 2.4); return at(a, end * (1 + Math.sin(a * 5 + wave) * 0.012)); });
    const heart = at(cut, 0.16);
    const d = `M${f(heart[0])} ${f(heart[1])}` + ring.map(([x, y]) => `L${f(x)} ${f(y)}`).join('') + 'Z';
    defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath><radialGradient id="${id}-g" gradientUnits="userSpaceOnUse" cx="${f(lx)}" cy="${f(ly + 14)}" r="96"><stop offset="0" stop-color="${mix('#0a4a4c', '#8ff0dc', lit)}"/><stop offset=".3" stop-color="${mix('#07383c', '#2c9a92', lit)}"/><stop offset=".62" stop-color="${mix('#052a2e', '#0c5054', lit)}"/><stop offset="1" stop-color="#04232a"/></radialGradient>`;
    let rays = '';
    for (let i = 0; i < 15; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / 15; const [p, e] = [at(a, 0.62), at(a, 0.95)]; rays += `M${f(cx)} ${f(cy)}L${f(p[0])} ${f(p[1])}M${f(p[0])} ${f(p[1])}L${f(at(a - 0.09, 0.93)[0])} ${f(at(a - 0.09, 0.93)[1])}M${f(p[0])} ${f(p[1])}L${f(e[0])} ${f(e[1])}`; }
    return (
      el(d, `fill="#000608" fill-opacity=".7" transform="translate(0 3)" filter="url(#${P}-b2)"`) + el(d, `fill="${mix('#03181c', '#0f5a58', lit)}" transform="translate(0 1.5)"`) + el(d, `fill="url(#${id}-g)"`) +
      `<g clip-path="url(#${id})">${el(rays, `fill="none" stroke="#021416" stroke-width=".45" stroke-opacity=".5"`)}${el(rays, `fill="none" stroke="#8ff0dc" stroke-width=".35" stroke-opacity="${f(0.2 + 0.3 * lit)}" transform="translate(0 .6)"`)}</g>` +
      el(d, `fill="none" stroke="#9ff6e6" stroke-width=".45" stroke-opacity="${f(0.2 + 0.4 * lit)}"`)
    );
  };
  const leafMain = pad(lx, ly + 12, 46, 9.4, 1.1, 0.42);
  const leafFar = pad(40, 383, 34, 7.6, -0.5, 0.3) + pad(212, 378, 34, 6.8, 3.4, 0.12);
  const drop = (x: number, y: number, k: number): string => `<ellipse cx="${f(x)}" cy="${f(y + k * 0.5)}" rx="${f(k * 1.2)}" ry="${f(k * 0.6)}" fill="#01181a" fill-opacity=".6"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(k)}" ry="${f(k * 0.72)}" fill="#3fb6ae"/><ellipse cx="${f(x)}" cy="${f(y + k * 0.24)}" rx="${f(k * 0.7)}" ry="${f(k * 0.34)}" fill="#c6fff2"/><circle cx="${f(x - k * 0.3)}" cy="${f(y - k * 0.3)}" r="${f(k * 0.22)}" fill="#fff"/>`;

  // ---- a água: anéis que abrem da folha, com a luz do lírio e um resto do azul das asas
  let waves = '';
  let bright = '';
  const w = rng(2027);
  for (let i = 0; i < 15; i++) {
    const rx = 48 + i * 9.4 + between(w, -2, 2);
    const ry = rx * 0.185;
    for (let a = between(w, 0, 0.4); a < Math.PI * 2; ) {
      const long = between(w, 0.16, 0.62);
      const y0 = 366 + Math.sin(a + long / 2) * ry;
      if (y0 > 358 && y0 < 430 && w() < 0.74) {
        const pts = Array.from({ length: 7 }, (_, j): Pt => { const t = a + (long * j) / 6; return [LILY[0] + Math.cos(t) * rx, 368 + Math.sin(t) * ry]; });
        const thick = (0.35 + (y0 - 358) / 90) * between(w, 0.6, 1.2);
        const d = ribbon(spine(pts, 12), (u) => thick * Math.sin(Math.PI * u) ** 0.8);
        if (rx < 104 && w() < 0.6) bright += d;
        else waves += d;
      }
      a += long + between(w, 0.05, 0.3);
    }
  }

  // ---- os juncos: longe, borrados; perto, lâminas que dobram, com o fio de luz do lado do lírio
  const blade = (x0: number, top: Pt, bend: Pt, wd: number): { d: string; rim: string } => {
    const k = spine([[x0, 432], bend, top], 26);
    const wide = (u: number): number => wd * (1 - u ** 1.6) + 0.12;
    const s = x0 < 150 ? 1 : -1;
    return { d: ribbon(k, wide), rim: ribbon(k.map((n) => ({ ...n, p: [n.p[0] + n.n[0] * wide(n.u) * 0.82 * s, n.p[1] + n.n[1] * wide(n.u) * 0.82 * s] as Pt })), (u) => 0.32 * (1 - u) + 0.08) };
  };
  let far = '';
  for (let i = 0; i < 22; i++) {
    const left = i < 11;
    const x0 = left ? between(r, -6, 50) : between(r, 250, 306);
    const top = left ? between(r, 156, 262) : between(r, 164, 268);
    const lean = between(r, -12, 12);
    far += blade(x0, [x0 + lean, top], [x0 + lean * 0.25, (430 + top) / 2], between(r, 1.1, 2.2)).d;
    if (i % 4 === 1) far += ribbon(spine([[x0 + lean * 0.9, top + 14], [x0 + lean * 1.02, top - 6]], 8), (u) => 2.5 * Math.sin(Math.PI * clamp(u, 0.12, 0.88)) ** 0.4);
  }
  const close = [
    blade(-4, [10, 306], [2, 372], 6), blade(10, [40, 338], [18, 388], 4.6), blade(2, [24, 356], [6, 396], 3.6), blade(30, [54, 372], [38, 404], 3),
    blade(304, [287, 300], [299, 368], 6), blade(290, [257, 350], [280, 392], 4.4), blade(298, [276, 338], [292, 388], 3.4), blade(268, [240, 380], [258, 408], 2.8),
  ];

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${dust.defs}${defs0}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02080b"/><stop offset=".45" stop-color="#04222a"/><stop offset=".8" stop-color="#063038"/><stop offset="1" stop-color="#020e12"/></linearGradient>
<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="${lx}" cy="${ly - 14}" r="240"><stop offset="0" stop-color="#eafffb"/><stop offset=".08" stop-color="#9ff2ea" stop-opacity=".9"/><stop offset=".26" stop-color="#1c9098" stop-opacity=".55"/><stop offset=".55" stop-color="#0a4c58" stop-opacity=".22"/><stop offset="1" stop-color="#0a4c58" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07404a"/><stop offset=".4" stop-color="#042630"/><stop offset="1" stop-color="#010a0d"/></linearGradient>
<radialGradient id="${P}-reflexo" gradientUnits="userSpaceOnUse" cx="${lx}" cy="0" r="118" gradientTransform="translate(0 384) scale(1 .27)"><stop offset="0" stop-color="#d8fff8" stop-opacity=".85"/><stop offset=".4" stop-color="#3ab8b8" stop-opacity=".34"/><stop offset="1" stop-color="#3ab8b8" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-olho" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#6a5440"/><stop offset=".5" stop-color="#2c1e18"/><stop offset="1" stop-color="#0a0608"/></radialGradient>
<radialGradient id="${P}-cabeca" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#4c5468"/><stop offset="1" stop-color="#0c0f18"/></radialGradient>
<filter id="${P}-membrana" filterUnits="userSpaceOnUse" x="10" y="110" width="280" height="190" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-corpo" filterUnits="userSpaceOnUse" x="130" y="180" width="40" height="80" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".5"/></filter>
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="27"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 .95  0 0 0 0 .92  0 0 0 2 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-tremula" filterUnits="userSpaceOnUse" x="0" y="350" width="300" height="80" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .16" numOctaves="1" seed="14" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="20" xChannelSelector="R" yChannelSelector="A"/><feGaussianBlur stdDeviation="3 1"/></filter>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="270" width="300" height="120"><rect y="270" width="300" height="120" fill="url(#${P}-nevoa-g)"/></mask>`;

  // ---- fundo: a noite verde-petróleo, a luz do lírio, juncos e bokeh
  let bok = '';
  for (let i = 0; i < 34; i++) {
    const [x, y] = [between(r, 0, 300), between(r, 130, 372)];
    if (inCalmZone(x, y)) continue;
    const c = r() < 0.5 ? '#3aa6ff' : '#6ff0e0';
    const q = between(r, 2.4, 10);
    const o = between(r, 0.05, 0.2);
    bok += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(q)}" fill="${c}" fill-opacity="${f(o)}"/>`;
  }
  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-luz)"/><g filter="url(#${P}-b2)">${bok}</g>`;
  const fundoMeio =
    `<path d="${far}" fill="#03171b" filter="url(#${P}-b1)" opacity=".85"/>` +
    `<path d="M-10 364Q80 359 150 360.6Q230 362 310 359V430H-10Z" fill="url(#${P}-agua)"/>` +
    // O reflexo das asas e o do lírio, quebrados pela água.
    `<g filter="url(#${P}-tremula)"><ellipse cx="86" cy="392" rx="58" ry="9" fill="#1a62e0" fill-opacity=".34"/><ellipse cx="206" cy="390" rx="52" ry="8" fill="#1a62e0" fill-opacity=".2"/><ellipse cx="${lx}" cy="386" rx="24" ry="24" fill="#bffff2" fill-opacity=".4"/><ellipse cx="${lx}" cy="382" rx="10" ry="18" fill="#ffffff" fill-opacity=".5"/></g>` +
    `<rect y="358" width="300" height="62" fill="url(#${P}-reflexo)" opacity=".7"/>` +
    el(waves, 'fill="#8fe8e0" fill-opacity=".26"') + el(bright, 'fill="#d8fff8" fill-opacity=".62"') +
    leafFar +
    `<rect x="0" y="270" width="300" height="120" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".3"/>` +
    // As zonas do valor e dos naipes, escuras por cima da luz.
    `<rect width="300" height="420" fill="#010a0d" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a borboleta
  const all = hl.d + hr.d + fl.d + fr.d;
  const sombra = `<path d="${all}" transform="translate(0 6)" fill="#000" fill-opacity=".5" filter="url(#${P}-b6)"/><path d="${all}" fill="#2a7cff" fill-opacity=".34" filter="url(#${P}-b6)"/>`;
  const corpo = hl.body + hr.body + fl.body + fr.body + abdomenCoat + rungs + chestCoat;
  const luz =
    `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${hl.rim}${hr.rim}${fl.rim}${fr.rim}" stroke="#4fd8f0" stroke-width="2.2" stroke-opacity=".5" filter="url(#${P}-b1)"/></g><path d="${hl.rim}${hr.rim}${fl.rim}${fr.rim}" fill="#c4fbff" fill-opacity=".9"/>` +
    `<path d="M153.6 243C152.8 251 147.2 251 146.4 243" fill="none" stroke="#9ff8ff" stroke-width=".9" stroke-opacity=".85" filter="url(#${P}-b05)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, head) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o lírio aceso e os juncos de perto
  const primeiroPlano =
    leafMain + drop(96, 361, 1.5) + drop(103, 366.4, 1) + drop(158, 364, 1.3) + drop(150, 368, 0.8) +
    `<circle cx="${lx}" cy="${ly - 6}" r="36" fill="#bffff4" fill-opacity=".35" filter="url(#${P}-b12)"/>` +
    flowerBack + `<ellipse cx="${lx}" cy="${ly - 6}" rx="15" ry="14" fill="#eafff6" fill-opacity=".8" filter="url(#${P}-b3)"/>` + flowerMid + stamens + flowerFront +
    `<circle cx="${lx}" cy="${ly - 5}" r="12" fill="#fffdf0" fill-opacity=".36" filter="url(#${P}-b3)"/><ellipse cx="${lx}" cy="${ly - 4}" rx="30" ry="20" fill="#d6fff6" fill-opacity=".22" filter="url(#${P}-b6)"/>` +
    el(close.map((b) => b.d).join(''), 'fill="#010809"') + el(close.map((b) => b.rim).join(''), 'fill="#5fd8cc" fill-opacity=".6"');

  // ---- efeitos: poeira de luz subindo do lírio
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="#c8fff6">${motes(2021, 70, lx + 10, 270, 120, 110, 0.3, 1)}</g>` +
    `<g fill="#ffffff">${motes(2022, 20, lx, 320, 40, 30, 0.3, 0.9)}</g>` +
    // Vaga-lumes no alto, entre o valor e o naipe.
    `<g fill="#9ff8e8" filter="url(#${P}-b1)">${motes(2023, 14, 168, 150, 40, 34, 0.8, 1.6)}</g></g>` + dust.body;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const borboleta: CardSpec = {
  deck: 'celestial',
  file: '02-borboleta',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Uma borboleta morfo azul, de frente e de asas abertas, pairando sobre um lírio-d’água aceso num lago à noite.',
  draw,
};
