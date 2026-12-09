/**
 * Bestiário 8, a Hidra (faixa 4: colosso). Cinco cabeças em cinco poses sobem de um corpo meio afundado num pântano bioluminescente:
 * a que dá o bote (esquerda, de boca escancarada), a do chifre quebrado (esquerda, alta), a que urra para o céu (centro), a do pescoço
 * enrolado em S (direita, boca fechada) e a que sibila (direita, baixa, língua bifurcada). Uma lanterna num poste e um escudo partido,
 * meio afundado, dão a escala. O canto do naipe do campo fica nos juncos escuros.
 */
import { between, blurs, f, fadeMask, group, motes, piecesFill, rimMaskPieces, rng, roughFilter, sample, tube, type CardSpec, type Pt } from '../lib.ts';

const P = 'b08';

/** Pontos luminosos ao longo dos dois lados de um pescoço. */
function spots(pts: readonly Pt[], w0: number, w1: number, seed: number): string {
  const c = sample(pts, 8);
  const r = rng(seed);
  let out = '';
  for (let i = 2; i < c.length - 2; i += 2) {
    const a = c[i - 1];
    const b = c[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const w = (w0 + ((w1 - w0) * i) / c.length) * 0.62;
    for (const s of [1, -1]) {
      if (r() < 0.25) continue;
      out += `<circle cx="${f(c[i][0] + nx * w * s)}" cy="${f(c[i][1] + ny * w * s)}" r="${f(between(r, 0.6, 1.3))}"/>`;
    }
  }
  return out;
}

interface HeadPose {
  at: Pt;
  /** Direção do focinho, em graus (0 = para a direita, 90 = para baixo). */
  angle: number;
  scale: number;
  /** Abertura da mandíbula, em graus. */
  open: number;
  hornBroken?: boolean;
  tongue?: boolean;
}

/** Uma cabeça de serpente-dragão desenhada apontando para +x e posta no lugar; a de focinho para a esquerda é espelhada para o alto ficar em cima. */
function head(pose: HeadPose): string {
  const rad = (pose.open * Math.PI) / 180;
  const rot = (x: number, y: number): string => {
    const cx = 4;
    const cy = 4;
    const xx = cx + (x - cx) * Math.cos(rad) - (y - cy) * Math.sin(rad);
    const yy = cy + (x - cx) * Math.sin(rad) + (y - cy) * Math.cos(rad);
    return `${f(xx)} ${f(yy)}`;
  };
  const lowerJaw = `M${rot(2, 4)}L${rot(28, 4)}L${rot(31, 6.5)}L${rot(20, 9.5)}L${rot(2, 10)}Z`;
  const mouth = `M3 3L33 1.6L${rot(31, 5)}L${rot(3, 5)}Z`;
  let upperTeeth = '';
  for (let x = 10; x <= 30; x += 3.4) upperTeeth += `M${f(x)} 2l${x > 26 ? 1.4 : 0.9} ${x > 26 ? 4.2 : 2.6}l${x > 26 ? 1.4 : 0.9} ${x > 26 ? -4.2 : -2.6}z`;
  let lowerTeeth = '';
  if (pose.open > 4) for (let x = 11; x <= 27; x += 3.8) lowerTeeth += `M${rot(x, 4.2)}L${rot(x + 0.9, 1.6)}L${rot(x + 1.8, 4.2)}Z`;
  const horn = pose.hornBroken
    ? 'M4 -8Q-6 -14 -10 -20L-8.4 -21.2L-9.6 -23L-6.6 -22.4L-5 -24.2L-3.4 -20Q0 -14 8 -10Z'
    : 'M4 -8Q-8 -14 -14 -26Q-16 -32 -12 -36Q-12 -28 -6 -20Q0 -14 8 -10Z';
  const horn2 = 'M10 -10Q4 -18 2 -24Q6 -20 14 -12Z';
  const frill = 'M2 -7L-6 -12L-3 -5L-10 -6L-4 -1L-10 2L-2 3Z';
  const tongue = pose.tongue ? `<path d="M30 3Q40 4 46 1M46 1L50 -2M46 1L50 3" fill="none" stroke="#c0304a" stroke-width="1.3" stroke-linecap="round"/>` : '';
  const flip = Math.cos((pose.angle * Math.PI) / 180) < 0;
  const a = flip ? pose.angle - 180 : pose.angle;
  const sx = flip ? -pose.scale : pose.scale;
  const transform = `translate(${f(pose.at[0])} ${f(pose.at[1])}) rotate(${f(a)}) scale(${f(sx)} ${f(pose.scale)})`;
  return (
    `<g transform="${transform}">` +
    `<path d="${frill}" fill="#14261f"/>` +
    `<ellipse cx="0" cy="-1.6" rx="9" ry="8.4" fill="url(#${P}-pele)"/>` +
    `<path d="${horn}${horn2}" fill="url(#${P}-chifre)"/>` +
    `<path d="${mouth}" fill="#2a0a10"/>` +
    tongue +
    `<path d="${lowerJaw}" fill="url(#${P}-pele)"/>` +
    `<path d="${lowerTeeth}" fill="#e8e2c8"/>` +
    `<path d="M0 -9C10 -14 22 -12 30 -6L36 -2.4L34.6 1.6L22 2.2L2 4Q-2 -2 0 -9Z" fill="url(#${P}-pele)"/>` +
    `<path d="${upperTeeth}" fill="#efe9d0"/>` +
    `<path d="M6 -8.6Q16 -12 24 -8" fill="none" stroke="#3a6a52" stroke-width=".7"/>` +
    `<path d="M9 -8Q14 -10 20 -7.6" fill="none" stroke="#08120e" stroke-width="1.4"/>` +
    `<ellipse cx="15" cy="-5.6" rx="2.6" ry="1.5" fill="#d8ff6a" filter="url(#${P}-b1)"/><ellipse cx="15" cy="-5.6" rx="2" ry="1.1" fill="#f4ffb0"/><path d="M15 -6.6V-4.6" stroke="#0a1a08" stroke-width=".7"/>` +
    `<circle cx="32" cy="-3.2" r=".7" fill="#08120e"/>` +
    `</g>`
  );
}

interface Neck {
  pts: Pt[];
  w0: number;
  w1: number;
  pose: HeadPose;
}

const NECKS: Neck[] = [
  // O chifre quebrado: alto, à esquerda, olhando para fora.
  { pts: [[136, 292], [124, 250], [120, 210], [112, 176]], w0: 15, w1: 8, pose: { at: [112, 174], angle: 200, scale: 1.05, open: 6, hornBroken: true } },
  // O enrolado em S: à direita, de boca fechada.
  { pts: [[166, 290], [198, 256], [178, 226], [196, 196], [216, 186]], w0: 15, w1: 8, pose: { at: [216, 186], angle: -12, scale: 1.05, open: 2 } },
  // O que urra para o céu: no centro, abaixo do valor e à direita dele.
  { pts: [[150, 290], [158, 240], [150, 192], [160, 150]], w0: 17, w1: 9, pose: { at: [160, 150], angle: -78, scale: 1.2, open: 34 } },
  // O que sibila: baixo, à direita, com a língua.
  { pts: [[172, 300], [208, 292], [232, 274], [244, 256]], w0: 14, w1: 7.5, pose: { at: [244, 256], angle: 18, scale: 1, open: 16, tongue: true } },
  // O que dá o bote: à esquerda, para a frente e para baixo.
  { pts: [[132, 300], [104, 276], [84, 252], [70, 236]], w0: 16, w1: 8.5, pose: { at: [70, 236], angle: 160, scale: 1.15, open: 40 } },
];

function draw() {
  const r = rng(8080);
  const necks = NECKS.map((n) => tube(n.pts, n.w0, n.w1));
  const bellies = NECKS.map((n) => tube(n.pts, n.w0 * 0.42, n.w1 * 0.42, 1.2));
  const body = 'M62 334Q74 290 112 278Q150 268 192 280Q230 292 242 334Z';
  const pieces = [...necks, body];

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#030806"/><stop offset=".5" stop-color="#0a1a14"/><stop offset=".78" stop-color="#10261c"/><stop offset="1" stop-color="#040a07"/></linearGradient>
<radialGradient id="${P}-aura" gradientUnits="userSpaceOnUse" cx="160" cy="200" r="150"><stop offset="0" stop-color="#3affb0" stop-opacity=".22"/><stop offset=".5" stop-color="#0e6a4a" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pele" gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="330"><stop offset="0" stop-color="#2e5444"/><stop offset=".5" stop-color="#1a362c"/><stop offset="1" stop-color="#0a1612"/></linearGradient>
<linearGradient id="${P}-barriga" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="320"><stop offset="0" stop-color="#8aa870"/><stop offset="1" stop-color="#3a5232"/></linearGradient>
<linearGradient id="${P}-chifre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8ccaa"/><stop offset="1" stop-color="#4a4232"/></linearGradient>
<linearGradient id="${P}-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14302a"/><stop offset=".4" stop-color="#0a1a16"/><stop offset="1" stop-color="#030806"/></linearGradient>
<pattern id="${P}-escamas" patternUnits="userSpaceOnUse" width="6" height="5"><path d="M0 5Q3 1 6 5M-3 2.5Q0 -1.5 3 2.5M3 2.5Q6 -1.5 9 2.5" fill="none" stroke="#06100c" stroke-opacity=".55" stroke-width=".45"/></pattern>
<radialGradient id="${P}-lanterna" gradientUnits="userSpaceOnUse" cx="44" cy="300" r="70"><stop offset="0" stop-color="#ffc060" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
${roughFilter(`${P}-musgo`, 0.08, 3, 18)}
${rimMaskPieces(`${P}-recorte`, pieces, 1.6, 1.2)}
${rimMaskPieces(`${P}-recorte-cima`, pieces, -1.2, 1.6)}
${fadeMask(`${P}-nevoa-m`, 0, 230, 300, 110, 0.35, 0.05)}
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .7  0 0 0 0 .55  0 0 0 2.2 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-ondas" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".02 .25" numOctaves="3" seed="18"/><feColorMatrix type="matrix" values="0 0 0 0 .4  0 0 0 0 .9  0 0 0 0 .7  0 0 0 3 -1.9"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<clipPath id="${P}-agua-c"><rect x="0" y="318" width="300" height="102"/></clipPath>
<linearGradient id="${P}-sem-topo" gradientUnits="userSpaceOnUse" x1="0" y1="112" x2="0" y2="150"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="${P}-abaixo-do-valor" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-topo)"/></mask>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="264" cy="392" r="104"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>`;

  // ---- fundo: árvores mortas com musgo pendurado, a névoa verde, a água
  let trees = '';
  let moss = '';
  for (const [x, w, lean, seed] of [
    [22, 9, -6, 1],
    [70, 6, 4, 2],
    [232, 8, 6, 3],
    [278, 11, -4, 4],
    [196, 5, -3, 5],
  ] as const) {
    const rr = rng(seed);
    trees += `M${x - w} 330L${x - w * 0.5 + lean} 60L${x + w * 0.5 + lean} 60L${x + w} 330Z`;
    for (let k = 0; k < 3; k++) {
      const y = between(rr, 150, 260);
      const s = rr() < 0.5 ? -1 : 1;
      const bx = x + lean * (1 - (y - 60) / 270);
      trees += `M${f(bx)} ${f(y)}L${f(bx + s * between(rr, 24, 40))} ${f(y - between(rr, 20, 40))}L${f(bx + s * 2)} ${f(y + 4)}Z`;
      moss += `M${f(bx + s * 12)} ${f(y - 8)}q${f(between(rr, -2, 2))} ${f(between(rr, 12, 30))} ${f(between(rr, -3, 3))} ${f(between(rr, 24, 46))}`;
    }
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<g mask="url(#${P}-abaixo-do-valor)"><path d="${trees}" fill="#0a1612" opacity=".85"/>` +
    `<path d="${moss}" fill="none" stroke="#1e3a2c" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></g>` +
    `<rect width="300" height="420" fill="url(#${P}-aura)"/>` +
    `<rect x="0" y="230" width="300" height="110" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".6"/>`;
  const fundoMeio =
    `<rect x="0" y="318" width="300" height="102" fill="url(#${P}-agua)"/>` +
    `<g clip-path="url(#${P}-agua-c)"><rect x="0" y="318" width="300" height="102" fill="#fff" filter="url(#${P}-ondas)" opacity=".3"/>` +
    `<path d="${body}" fill="#0e2a20" opacity=".5" transform="translate(0 664) scale(1 -1)" filter="url(#${P}-b3)"/></g>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a hidra: corpo, pescoços na ordem do fundo para a frente, cada cabeça logo depois do seu pescoço
  let corpo = '';
  let detalhe = '';
  const neckLayer = (i: number): string =>
    `<path d="${necks[i]}" fill="url(#${P}-pele)"/>` +
    `<path d="${bellies[i]}" fill="url(#${P}-barriga)" opacity=".55"/>` +
    `<path d="${necks[i]}" fill="url(#${P}-escamas)"/>` +
    `<g fill="#7dffb0" filter="url(#${P}-b05)">${spots(NECKS[i].pts, NECKS[i].w0, NECKS[i].w1, 80 + i)}</g>`;
  corpo += neckLayer(0) + neckLayer(1);
  corpo += `<path d="${body}" fill="url(#${P}-pele)"/><path d="${body}" fill="url(#${P}-escamas)"/>`;
  // As cristas das costas do corpo.
  let ridge = '';
  for (let x = 84; x <= 222; x += 9) {
    const y = 290 - Math.sin(((x - 70) / 170) * Math.PI) * 18;
    ridge += `M${x - 4} ${f(y + 4)}L${x} ${f(y - 6)}L${x + 4} ${f(y + 4)}Z`;
  }
  corpo += `<path d="${ridge}" fill="#14261f"/>`;
  corpo += neckLayer(2) + neckLayer(3) + neckLayer(4);
  detalhe += `<g fill="#7dffb0" filter="url(#${P}-b05)">${motes(8081, 16, 150, 300, 70, 14, 0.5, 1.2)}</g>`;
  const sombra = `<ellipse cx="152" cy="330" rx="100" ry="10" fill="#000" fill-opacity=".5" filter="url(#${P}-b6)"/>`;
  const luz =
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".55">${piecesFill(pieces, '#5affb4')}</g>` +
    `<g mask="url(#${P}-recorte-cima)" opacity=".3">${piecesFill(pieces, '#c8ffe0')}</g>` +
    // As cabeças por cima do recorte, para a ponta do pescoço sumir na nuca.
    NECKS.map((n) => head(n.pose)).join('');
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a água à frente do corpo, nenúfares, juncos, a lanterna e o escudo
  let pads = '';
  for (let i = 0; i < 9; i++) {
    const x = between(r, 20, 220);
    const y = between(r, 340, 400);
    const rx = between(r, 6, 12);
    const a = between(r, 0, 300);
    pads += `<path d="M${f(x)} ${f(y)}m${f(rx)} 0a${f(rx)} ${f(rx * 0.35)} 0 1 1 -1.4 -1.6L${f(x)} ${f(y)}Z" transform="rotate(${f(a * 0.05)} ${f(x)} ${f(y)})"/>`;
  }
  let reeds = '';
  for (let i = 0; i < 34; i++) {
    const left = i < 12;
    const x = left ? between(r, -4, 40) : between(r, 236, 306);
    const h = between(r, 40, 110);
    const b = between(r, -10, 10);
    reeds += `M${f(x - 1.2)} 424Q${f(x + b * 0.5)} ${f(424 - h * 0.6)} ${f(x + b)} ${f(424 - h)}Q${f(x + b * 0.5 + 1)} ${f(424 - h * 0.6)} ${f(x + 1.2)} 424Z`;
  }
  const lantern =
    `<rect width="300" height="420" fill="url(#${P}-lanterna)"/>` +
    `<path d="M14 424L38 282L42 283L19 424Z" fill="#0c0806"/>` +
    `<path d="M38 284Q46 282 48 288" fill="none" stroke="#0c0806" stroke-width="1.6"/>` +
    `<path d="M48 288V292" stroke="#2a2018" stroke-width=".8"/>` +
    `<path d="M43 294H53L52 308H44Z" fill="#ffcf70" stroke="#1a120a" stroke-width="1"/>` +
    `<path d="M42.4 293.4H53.6M43.6 308.6H52.4M48 294V308" stroke="#1a120a" stroke-width="1"/>` +
    `<circle cx="48" cy="301" r="10" fill="#ffb040" fill-opacity=".35" filter="url(#${P}-b3)"/>`;
  // O escudo redondo, deitado e meio afundado, com um pedaço arrancado a dentadas.
  const shield =
    `<g transform="rotate(-14 100 372)">` +
    `<path d="M72 372A28 13 0 0 1 128 372L122 370L118 376L112 371L108 378L100 374Q86 386 72 372Z" fill="#2e2c28"/>` +
    `<path d="M76 371A24 10 0 0 1 124 369" fill="none" stroke="#8a826a" stroke-width="1.6" opacity=".8"/>` +
    `<path d="M82 370A18 7 0 0 1 116 368" fill="none" stroke="#5a5444" stroke-width="1" opacity=".8"/>` +
    `<ellipse cx="98" cy="367" rx="5" ry="2.6" fill="#6a6450"/><ellipse cx="97" cy="366.2" rx="2" ry="1" fill="#c8c0a0" fill-opacity=".6"/>` +
    `<path d="M86 364L90 369L87 374" fill="none" stroke="#14120e" stroke-width=".9"/>` +
    `</g>` +
    `<path d="M66 382Q100 392 134 376" fill="none" stroke="#7dffb0" stroke-opacity=".3" stroke-width="1"/>`;
  const primeiroPlano =
    `<path d="M40 330Q150 322 270 332L270 346Q150 338 40 346Z" fill="#c8ffe0" fill-opacity=".12" filter="url(#${P}-b2)"/>` +
    `<g fill="#14301e">${pads}</g>` +
    shield +
    lantern +
    `<path d="${reeds}" fill="#040a07"/>` +
    `<path d="M310 430V360Q286 368 268 388Q256 406 252 430Z" fill="#020504" filter="url(#${P}-b3)"/>`;

  const efeitos =
    `<g mask="url(#${P}-fora-do-naipe)"><g fill="#7dffb0" filter="url(#${P}-b05)">${motes(8082, 60, 150, 300, 150, 80, 0.4, 1.1)}</g>` +
    `<g fill="#d8ff6a">${motes(8083, 20, 150, 220, 130, 100, 0.3, 0.7)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const hidra: CardSpec = {
  deck: 'bestiario',
  file: '08-hidra',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'A hidra de cinco cabeças em cinco poses sobe de um pântano bioluminescente; uma lanterna num poste e um escudo partido dão a escala.',
  draw,
};
